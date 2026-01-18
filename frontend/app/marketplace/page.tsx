'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    SimpleGrid,
    Badge,
    Progress,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Image,
    useToast,
    Divider,
    Input,
    InputGroup,
    InputLeftElement,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAppContext, useWallet, useUser } from '@/lib/context/AppContext'
import { Connection, PublicKey, Transaction, LAMPORTS_PER_SOL } from '@solana/web3.js'
import { createBurnInstruction, getAssociatedTokenAddress, TOKEN_PROGRAM_ID } from '@solana/spl-token'

const MotionBox = motion.create(Box)
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
// Devnet Connection
const connection = new Connection('https://api.devnet.solana.com', 'confirmed')

interface CarbonCredit {
    id: string
    credit_type: string
    project_name: string
    project_location: string
    vintage_year: number
    co2_tonnes: number
    price_sage: number
    available: number
    retired: number
    verified: boolean
    project_image?: string
    description?: string
}

interface UserImpact {
    total_co2_offset_tonnes: number
    total_sage_spent: number
    projects_supported: number
    impact_equivalents: {
        trees_planted_equivalent: number
        flights_offset: number
        car_years_offset: number
    }
}

const SearchIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
)

const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const VerifiedIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
)

export default function MarketplacePage() {
    const user = useUser()
    const { publicKey } = useWallet()
    const { signTransaction, refreshBalance } = useAppContext()
    const toast = useToast()
    const [purchasing, setPurchasing] = useState<string | null>(null)
    const [credits, setCredits] = useState<CarbonCredit[]>([])
    const [loading, setLoading] = useState(true)
    const [impact, setImpact] = useState<any>(null)
    const [searchQuery, setSearchQuery] = useState('')
    const [sageMint, setSageMint] = useState<PublicKey | null>(null)

    useEffect(() => {
        fetchData()
        fetchMintAddress()
    }, [user?.id])

    const fetchMintAddress = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/status`)
            if (res.ok) {
                const data = await res.json()
                if (data.config && data.config.mint_address) {
                    setSageMint(new PublicKey(data.config.mint_address))
                }
            }
        } catch (e) {
            console.error("Failed to fetch mint address", e)
        }
    }

    const fetchData = async () => {
        setLoading(true)
        try {
            await fetchCredits()
            await fetchUserImpact()
        } catch (err) {
            console.error('Fetch error:', err)
        } finally {
            setLoading(false)
        }
    }

    const fetchCredits = async () => {
        const creditsRes = await fetch(`${API_URL}/api/v1/marketplace/credits`)
        if (creditsRes.ok) {
            const data = await creditsRes.json()
            setCredits(data)
        }
    }

    const fetchUserImpact = async () => {
        if (user?.id) {
            const impactRes = await fetch(`${API_URL}/api/v1/marketplace/impact/${user.id}`)
            if (impactRes.ok) {
                const data = await impactRes.json()
                setImpact(data)
            }
        }
    }

    const handlePurchase = async (credit: CarbonCredit, amount: number) => {
        if (!user || !publicKey) {
            toast({ title: 'Please connect your wallet first', status: 'warning' })
            return
        }

        setPurchasing(credit.id)
        try {
            const totalCost = credit.price_sage * amount

            if (!sageMint) {
                toast({ title: 'System loading token config...', status: 'info' })
                return
            }

            // 1. Prepare On-Chain Burn Transaction
            const walletPublicKey = new PublicKey(publicKey)
            const userSageAccount = await getAssociatedTokenAddress(sageMint, walletPublicKey)

            // Fetch recent blockhash
            const { blockhash } = await connection.getLatestBlockhash('finalized')

            const transaction = new Transaction({
                recentBlockhash: blockhash,
                feePayer: walletPublicKey
            })

            // Add Burn Instruction (9 decimals)
            // Amount * 10^9
            const burnAmount = BigInt(Math.floor(totalCost * 1_000_000_000))

            transaction.add(
                createBurnInstruction(
                    userSageAccount, // Account to burn from
                    sageMint,       // Mint
                    walletPublicKey, // Owner
                    burnAmount       // Amount
                )
            )

            // 2. Sign Transaction with Phantom
            if (!signTransaction) throw new Error("Wallet doesn't support signing")

            const signedTx = await signTransaction(transaction)

            // 3. Send Transaction
            const signature = await connection.sendRawTransaction(signedTx.serialize())

            // Wait for confirmation (optional but good UI)
            await connection.confirmTransaction(signature, 'confirmed')

            // 4. Verify on Backend
            const res = await fetch(`${API_URL}/api/v1/marketplace/purchase`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.id,
                    credit_id: credit.id,
                    co2_tonnes: amount,
                    tx_signature: signature // Send proof of burn
                })
            })

            if (res.ok) {
                const data = await res.json()
                toast({
                    title: 'Purchase Successful!',
                    description: `You bought ${amount} tonnes of carbon offset. TX: ${signature.slice(0, 8)}...`,
                    status: 'success',
                })
                // Refresh credits, impact AND balance
                fetchCredits()
                fetchUserImpact()
                if (refreshBalance) refreshBalance() // Trigger navbar update
            } else {
                const err = await res.json()
                throw new Error(err.detail || 'Purchase verification failed')
            }
        } catch (error: any) {
            console.error('Purchase error:', error)
            toast({
                title: 'Purchase Failed',
                description: error.message || 'Transaction was rejected or failed.',
                status: 'error',
            })
        } finally {
            setPurchasing(null)
        }
    }

    const filteredCredits = credits.filter(c =>
        c.project_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.project_location.toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <Box p={6} minH="100vh" bg="gray.50">
            <VStack spacing={8} align="stretch" maxW="1400px" mx="auto">
                {/* Header */}
                <MotionBox
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    bg="linear-gradient(135deg, #065f46 0%, #047857 50%, #10b981 100%)"
                    borderRadius="2xl"
                    p={8}
                    color="white"
                    position="relative"
                    overflow="hidden"
                >
                    <Box position="absolute" right={-20} top={-20} opacity={0.1}>
                        <svg width="200" height="200" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                        </svg>
                    </Box>

                    <HStack spacing={4} mb={4}>
                        <Box p={3} bg="whiteAlpha.200" borderRadius="xl">
                            <LeafIcon />
                        </Box>
                        <Badge colorScheme="whiteAlpha" fontSize="sm" px={3} py={1} borderRadius="full">
                            VERIFIED CARBON CREDITS
                        </Badge>
                    </HStack>

                    <Text fontSize="3xl" fontWeight="700" mb={2}>
                        Carbon Credit Marketplace
                    </Text>
                    <Text fontSize="lg" opacity={0.9} maxW="600px">
                        Offset your carbon footprint by purchasing verified credits from real climate projects.
                        Pay with $SAGE tokens you've earned from eco-shopping!
                    </Text>
                </MotionBox>

                {/* User Impact Stats */}
                {impact && (
                    <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                        <MotionBox
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="white"
                            p={5}
                            borderRadius="xl"
                            boxShadow="sm"
                            border="1px solid"
                            borderColor="emerald.100"
                        >
                            <Stat>
                                <StatLabel color="gray.500">Total Offset</StatLabel>
                                <StatNumber color="emerald.600" fontSize="2xl">
                                    {impact.total_co2_offset_tonnes} tonnes
                                </StatNumber>
                                <StatHelpText color="emerald.500">CO₂ removed</StatHelpText>
                            </Stat>
                        </MotionBox>

                        <MotionBox
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            bg="white"
                            p={5}
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <Stat>
                                <StatLabel color="gray.500">Trees Equivalent</StatLabel>
                                <StatNumber fontSize="2xl">
                                    🌳 {impact.impact_equivalents.trees_planted_equivalent}
                                </StatNumber>
                                <StatHelpText>planted per year</StatHelpText>
                            </Stat>
                        </MotionBox>

                        <MotionBox
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            bg="white"
                            p={5}
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <Stat>
                                <StatLabel color="gray.500">Flights Offset</StatLabel>
                                <StatNumber fontSize="2xl">
                                    ✈️ {impact.impact_equivalents.flights_offset}
                                </StatNumber>
                                <StatHelpText>domestic flights</StatHelpText>
                            </Stat>
                        </MotionBox>

                        <MotionBox
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.3 }}
                            bg="white"
                            p={5}
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <Stat>
                                <StatLabel color="gray.500">$SAGE Invested</StatLabel>
                                <StatNumber fontSize="2xl" color="teal.600">
                                    {impact.total_sage_spent}
                                </StatNumber>
                                <StatHelpText>in climate action</StatHelpText>
                            </Stat>
                        </MotionBox>
                    </SimpleGrid>
                )}

                {/* Search */}
                <InputGroup maxW="400px">
                    <InputLeftElement pointerEvents="none" color="gray.400">
                        <SearchIcon />
                    </InputLeftElement>
                    <Input
                        placeholder="Search projects..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        bg="white"
                        borderRadius="xl"
                    />
                </InputGroup>

                {/* Credit Projects */}
                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                    {filteredCredits.map((credit, idx) => (
                        <MotionBox
                            key={credit.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.1 }}
                            bg="white"
                            borderRadius="2xl"
                            overflow="hidden"
                            boxShadow="sm"
                            border="1px solid"
                            borderColor="gray.100"
                            _hover={{
                                boxShadow: 'lg',
                                transform: 'translateY(-4px)',
                                borderColor: 'emerald.200'
                            }}
                        >
                            {/* Project Image */}
                            <Box h="160px" bg="gray.100" position="relative">
                                {credit.project_image && (
                                    <Image
                                        src={credit.project_image}
                                        alt={credit.project_name}
                                        objectFit="cover"
                                        w="full"
                                        h="full"
                                    />
                                )}
                                {credit.verified && (
                                    <Badge
                                        position="absolute"
                                        top={3}
                                        right={3}
                                        colorScheme="green"
                                        display="flex"
                                        alignItems="center"
                                        gap={1}
                                        px={2}
                                        py={1}
                                    >
                                        <VerifiedIcon /> Verified
                                    </Badge>
                                )}
                            </Box>

                            <VStack p={5} align="stretch" spacing={3}>
                                <Badge
                                    colorScheme="teal"
                                    alignSelf="flex-start"
                                    fontSize="xs"
                                    borderRadius="full"
                                >
                                    {credit.credit_type}
                                </Badge>

                                <Text fontWeight="700" fontSize="lg" color="gray.800">
                                    {credit.project_name}
                                </Text>

                                <Text fontSize="sm" color="gray.500">
                                    📍 {credit.project_location}
                                </Text>

                                {credit.description && (
                                    <Text fontSize="sm" color="gray.600" noOfLines={2}>
                                        {credit.description}
                                    </Text>
                                )}

                                <Divider />

                                {/* Availability */}
                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="xs" color="gray.500">
                                            Available: {credit.available.toLocaleString()} tonnes
                                        </Text>
                                        <Text fontSize="xs" color="emerald.500">
                                            {((credit.retired / credit.co2_tonnes) * 100).toFixed(0)}% retired
                                        </Text>
                                    </HStack>
                                    <Progress
                                        value={(credit.retired / credit.co2_tonnes) * 100}
                                        colorScheme="emerald"
                                        size="sm"
                                        borderRadius="full"
                                    />
                                </Box>

                                {/* Price & Action */}
                                <HStack justify="space-between" pt={2}>
                                    <VStack align="flex-start" spacing={0}>
                                        <Text fontSize="xs" color="gray.500">Price per tonne</Text>
                                        <HStack>
                                            <Text fontWeight="700" fontSize="xl" color="emerald.600">
                                                {credit.price_sage}
                                            </Text>
                                            <Badge colorScheme="emerald" fontSize="xs">$SAGE</Badge>
                                        </HStack>
                                    </VStack>

                                    <Button
                                        size="sm"
                                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                        color="white"
                                        borderRadius="xl"
                                        px={6}
                                        _hover={{ opacity: 0.9 }}
                                        isLoading={purchasing === credit.id}
                                        onClick={() => handlePurchase(credit, 1)}
                                    >
                                        Offset 1 tonne
                                    </Button>
                                </HStack>
                            </VStack>
                        </MotionBox>
                    ))}
                </SimpleGrid>

                {loading && (
                    <Text textAlign="center" color="gray.500">Loading projects...</Text>
                )}

                {!loading && filteredCredits.length === 0 && (
                    <Box textAlign="center" py={10}>
                        <Text fontSize="xl" color="gray.500">No projects found</Text>
                        <Text color="gray.400">Try a different search</Text>
                    </Box>
                )}
            </VStack>
        </Box>
    )
}
