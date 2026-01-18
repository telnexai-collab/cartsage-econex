'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Container,
    Heading,
    Text,
    VStack,
    HStack,
    SimpleGrid,
    Badge,
    Card,
    CardBody,
    Button,
    Spinner,
    Progress,
    Alert,
    AlertIcon,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    useToast,
    Stat,
    StatLabel,
    StatNumber,
    Divider,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface PhantomProvider {
    isPhantom?: boolean
    connect: () => Promise<{ publicKey: { toString: () => string } }>
    disconnect: () => Promise<void>
    signMessage: (message: Uint8Array, encoding: string) => Promise<{ signature: Uint8Array }>
    publicKey?: { toString: () => string } | null
    isConnected?: boolean
    on: (event: string, callback: () => void) => void
}

interface NFT {
    id: string
    mint_address: string
    tier: string
    name: string
    description: string
    co2_saved_kg: number
    minted_at: string
    tx_signature: string
    metadata: {
        color: string
        rarity: string
        eco_points: number
    }
}

interface NFTCollection {
    total_nfts: number
    total_co2_saved: number
    nfts: NFT[]
    next_milestone: {
        tier: string
        name: string
        threshold: number
        remaining: number
        progress: number
    } | null
    eligible_to_mint: boolean
}

// Tier configurations
const TIERS = {
    bronze: { threshold: 5, name: 'Bronze Carbon Saver', color: '#CD7F32', bg: 'linear-gradient(135deg, #CD7F32 0%, #8B4513 100%)', rarity: 'Common', eco_points: 100 },
    silver: { threshold: 25, name: 'Silver Eco Warrior', color: '#C0C0C0', bg: 'linear-gradient(135deg, #C0C0C0 0%, #808080 100%)', rarity: 'Uncommon', eco_points: 250 },
    gold: { threshold: 100, name: 'Gold Earth Guardian', color: '#FFD700', bg: 'linear-gradient(135deg, #FFD700 0%, #DAA520 100%)', rarity: 'Rare', eco_points: 500 },
    platinum: { threshold: 500, name: 'Platinum Climate Champion', color: '#E5E4E2', bg: 'linear-gradient(135deg, #E5E4E2 0%, #BCC0C4 100%)', rarity: 'Epic', eco_points: 1000 },
    diamond: { threshold: 1000, name: 'Diamond Planet Protector', color: '#B9F2FF', bg: 'linear-gradient(135deg, #B9F2FF 0%, #89CFF0 100%)', rarity: 'Legendary', eco_points: 2500 },
}

export default function NFTGalleryPage() {
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()

    // Wallet state
    const [provider, setProvider] = useState<PhantomProvider | null>(null)
    const [walletAddress, setWalletAddress] = useState<string | null>(null)
    const [walletConnecting, setWalletConnecting] = useState(false)

    // NFT state
    const [collection, setCollection] = useState<NFTCollection | null>(null)
    const [loading, setLoading] = useState(true)
    const [minting, setMinting] = useState(false)
    const [mintTx, setMintTx] = useState<string | null>(null)
    const [selectedTier, setSelectedTier] = useState<string | null>(null)

    // Check for Phantom wallet
    useEffect(() => {
        const checkPhantom = () => {
            const solana = (window as any).solana
            if (solana?.isPhantom) {
                setProvider(solana as PhantomProvider)

                if (solana.isConnected && solana.publicKey) {
                    setWalletAddress(solana.publicKey.toString())
                }

                solana.on('accountChanged', () => {
                    if (solana?.publicKey) {
                        setWalletAddress(solana.publicKey.toString())
                    } else {
                        setWalletAddress(null)
                    }
                })
            }
        }

        if (typeof window !== 'undefined') {
            if ((window as any).solana) {
                checkPhantom()
            } else {
                window.addEventListener('load', checkPhantom)
                return () => window.removeEventListener('load', checkPhantom)
            }
        }
    }, [])

    // Fetch collection when wallet connected
    useEffect(() => {
        fetchCollection()
    }, [walletAddress])

    const fetchCollection = async () => {
        setLoading(true)
        try {
            const wallet = walletAddress || ''
            const response = await fetch(`${API_URL}/api/v1/nft/collection/user?wallet_address=${wallet}`)
            if (response.ok) {
                const data = await response.json()
                setCollection(data)
            }
        } catch (error) {
            console.error('Fetch NFT collection error:', error)
        } finally {
            setLoading(false)
        }
    }

    const connectWallet = async () => {
        if (!provider) {
            window.open('https://phantom.app/', '_blank')
            return
        }

        try {
            setWalletConnecting(true)
            const response = await provider.connect()
            const address = response.publicKey.toString()
            setWalletAddress(address)

            toast({
                title: '🎉 Wallet Connected!',
                description: `Connected to ${address.slice(0, 4)}...${address.slice(-4)}`,
                status: 'success',
                duration: 3000,
            })
        } catch (error) {
            toast({
                title: 'Connection Failed',
                description: 'Please approve the connection in Phantom',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setWalletConnecting(false)
        }
    }

    const disconnectWallet = async () => {
        if (provider) {
            await provider.disconnect()
            setWalletAddress(null)
        }
    }

    const startMint = (tier: string) => {
        setSelectedTier(tier)
        onOpen()
    }

    const mintNFT = async () => {
        if (!walletAddress || !provider || !selectedTier) return

        const tierInfo = TIERS[selectedTier as keyof typeof TIERS]

        setMinting(true)
        setMintTx(null)

        try {
            // Sign mint authorization message
            const message = `Mint Carbon Offset NFT\nTier: ${tierInfo.name}\nWallet: ${walletAddress}\nCO2 Saved: ${tierInfo.threshold} kg\nTimestamp: ${Date.now()}`
            const encodedMessage = new TextEncoder().encode(message)

            const { signature } = await provider.signMessage(encodedMessage, 'utf8')
            const signatureBase58 = btoa(String.fromCharCode(...signature))

            // Submit to backend for on-chain minting
            const response = await fetch(`${API_URL}/api/v1/nft/mint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wallet_address: walletAddress,
                    tier: selectedTier,
                    co2_saved: tierInfo.threshold,
                    signature: signatureBase58
                })
            })

            if (response.ok) {
                const data = await response.json()
                setMintTx(data.tx_signature || data.mint_address || `mint_${Date.now()}`)

                toast({
                    title: '🎨 NFT Minted!',
                    description: `${tierInfo.name} minted on Solana Devnet`,
                    status: 'success',
                    duration: 5000,
                })

                // Refresh collection
                setTimeout(() => {
                    fetchCollection()
                    onClose()
                    setMintTx(null)
                }, 2000)
            } else {
                throw new Error('Mint failed')
            }
        } catch (error: any) {
            if (error.message?.includes('User rejected')) {
                toast({ title: 'Mint cancelled', status: 'info' })
            } else {
                toast({ title: 'Minting failed', description: 'Please try again', status: 'error' })
            }
            onClose()
        } finally {
            setMinting(false)
        }
    }

    const getTierColors = (tier: string) => {
        const tierInfo = TIERS[tier as keyof typeof TIERS]
        return tierInfo ? { bg: tierInfo.bg, text: tier === 'silver' || tier === 'gold' || tier === 'platinum' ? 'gray.800' : 'white' } : { bg: 'gray.200', text: 'gray.800' }
    }

    if (loading) {
        return (
            <Box minH="100vh" bg="gray.900" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner size="xl" color="cyan.500" thickness="4px" />
                    <Text color="gray.400">Loading your NFT collection...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <Box minH="100vh" bg="gray.900" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #0ea5e9 0%, #0284c7 50%, #0369a1 100%)"
                py={{ base: 10, md: 14 }}
                px={6}
            >
                <Container maxW="6xl">
                    <MotionBox initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Text fontSize="2xl">🎨</Text>
                            </Box>
                            <Badge colorScheme="whiteAlpha" fontSize="sm" px={3} py={1} borderRadius="full" bg="whiteAlpha.200" color="white">
                                Solana Devnet NFTs
                            </Badge>
                        </HStack>
                        <Heading color="white" size="xl" mb={2}>Carbon Offset NFT Gallery</Heading>
                        <Text color="whiteAlpha.800" maxW="xl" fontSize="lg">
                            Mint unique NFTs representing your carbon savings. Each NFT is minted on Solana Devnet!
                        </Text>

                        {/* Wallet Connection */}
                        <HStack mt={6}>
                            {walletAddress ? (
                                <>
                                    <Badge colorScheme="green" fontSize="md" px={4} py={2}>
                                        🟢 {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                                    </Badge>
                                    <Button size="sm" variant="outline" color="white" borderColor="white" onClick={disconnectWallet}>
                                        Disconnect
                                    </Button>
                                </>
                            ) : (
                                <Button
                                    colorScheme="purple"
                                    size="lg"
                                    onClick={connectWallet}
                                    isLoading={walletConnecting}
                                    leftIcon={<Text>👻</Text>}
                                >
                                    {provider ? 'Connect Phantom to Mint' : 'Install Phantom'}
                                </Button>
                            )}
                        </HStack>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Stats */}
                <SimpleGrid columns={{ base: 1, md: 3 }} gap={4} mb={8}>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="whiteAlpha.100" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.400">Total NFTs Minted</StatLabel>
                                <StatNumber color="white" fontSize="3xl">{collection?.total_nfts || 0}</StatNumber>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} bg="whiteAlpha.100" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.400">Total CO₂ Saved</StatLabel>
                                <StatNumber color="green.400" fontSize="3xl">{collection?.total_co2_saved || 0} kg</StatNumber>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} bg="whiteAlpha.100" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.400">Network</StatLabel>
                                <StatNumber color="cyan.400" fontSize="xl">Solana Devnet</StatNumber>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Wallet Required Alert */}
                {!walletAddress && (
                    <Alert status="warning" borderRadius="xl" mb={6}>
                        <AlertIcon />
                        <strong>Connect your Phantom wallet</strong>&nbsp;to mint and view your NFTs
                    </Alert>
                )}

                {/* Available Tiers to Mint */}
                <Box mb={8}>
                    <Heading size="md" color="white" mb={4}>🏆 Available NFT Tiers</Heading>
                    <SimpleGrid columns={{ base: 2, md: 5 }} gap={4}>
                        {Object.entries(TIERS).map(([tier, info]) => {
                            const owned = collection?.nfts?.some(nft => nft.tier === tier)

                            return (
                                <MotionCard
                                    key={tier}
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    whileHover={{ scale: 1.03 }}
                                    bg={info.bg}
                                    borderRadius="xl"
                                    overflow="hidden"
                                    position="relative"
                                >
                                    {owned && (
                                        <Badge position="absolute" top={2} right={2} colorScheme="green">
                                            ✓ Owned
                                        </Badge>
                                    )}
                                    <CardBody textAlign="center" py={6}>
                                        <Text fontSize="4xl" mb={2}>
                                            {tier === 'bronze' ? '🥉' : tier === 'silver' ? '🥈' : tier === 'gold' ? '🥇' : tier === 'platinum' ? '💠' : '💎'}
                                        </Text>
                                        <Text fontWeight="bold" fontSize="lg" color={tier === 'silver' || tier === 'gold' || tier === 'platinum' ? 'gray.800' : 'white'} textTransform="capitalize">
                                            {tier}
                                        </Text>
                                        <Text fontSize="sm" color={tier === 'silver' || tier === 'gold' || tier === 'platinum' ? 'gray.600' : 'whiteAlpha.800'}>
                                            {info.threshold} kg CO₂
                                        </Text>
                                        <Badge mt={2} colorScheme={tier === 'diamond' ? 'purple' : tier === 'platinum' ? 'cyan' : tier === 'gold' ? 'yellow' : 'gray'}>
                                            {info.rarity}
                                        </Badge>
                                        <Button
                                            mt={4}
                                            size="sm"
                                            colorScheme="blackAlpha"
                                            bg="blackAlpha.600"
                                            color="white"
                                            onClick={() => startMint(tier)}
                                            isDisabled={!walletAddress || owned}
                                        >
                                            {owned ? 'Owned' : 'Mint NFT'}
                                        </Button>
                                    </CardBody>
                                </MotionCard>
                            )
                        })}
                    </SimpleGrid>
                </Box>

                {/* Your NFT Collection */}
                <Box>
                    <Heading size="md" color="white" mb={4}>🎨 Your NFT Collection</Heading>
                    {collection?.nfts && collection.nfts.length > 0 ? (
                        <SimpleGrid columns={{ base: 1, md: 3 }} gap={6}>
                            {collection.nfts.map((nft) => {
                                const colors = getTierColors(nft.tier)
                                const tierInfo = TIERS[nft.tier as keyof typeof TIERS]

                                return (
                                    <MotionCard
                                        key={nft.id}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        bg={colors.bg}
                                        borderRadius="xl"
                                        overflow="hidden"
                                    >
                                        <CardBody>
                                            <VStack spacing={4}>
                                                <Text fontSize="5xl">
                                                    {nft.tier === 'bronze' ? '🥉' : nft.tier === 'silver' ? '🥈' : nft.tier === 'gold' ? '🥇' : nft.tier === 'platinum' ? '💠' : '💎'}
                                                </Text>
                                                <VStack spacing={1}>
                                                    <Text fontWeight="bold" fontSize="lg" color={colors.text}>
                                                        {nft.name}
                                                    </Text>
                                                    <Badge colorScheme="whiteAlpha">{nft.metadata?.rarity || tierInfo?.rarity}</Badge>
                                                </VStack>
                                                <Divider borderColor="whiteAlpha.300" />
                                                <SimpleGrid columns={2} gap={4} w="full">
                                                    <VStack spacing={0}>
                                                        <Text fontSize="sm" color="whiteAlpha.700">CO₂ Saved</Text>
                                                        <Text fontWeight="bold" color={colors.text}>{nft.co2_saved_kg} kg</Text>
                                                    </VStack>
                                                    <VStack spacing={0}>
                                                        <Text fontSize="sm" color="whiteAlpha.700">Eco Points</Text>
                                                        <Text fontWeight="bold" color={colors.text}>{nft.metadata?.eco_points || tierInfo?.eco_points}</Text>
                                                    </VStack>
                                                </SimpleGrid>
                                                {nft.tx_signature && (
                                                    <Button
                                                        size="xs"
                                                        variant="ghost"
                                                        color="whiteAlpha.700"
                                                        onClick={() => window.open(`https://explorer.solana.com/tx/${nft.tx_signature}?cluster=devnet`, '_blank')}
                                                    >
                                                        View on Solana Explorer →
                                                    </Button>
                                                )}
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>
                                )
                            })}
                        </SimpleGrid>
                    ) : (
                        <Box textAlign="center" py={12} bg="whiteAlpha.50" borderRadius="xl">
                            <Text fontSize="4xl" mb={4}>🎨</Text>
                            <Heading size="md" color="gray.400" mb={2}>No NFTs Yet</Heading>
                            <Text color="gray.500">
                                {walletAddress ? 'Mint your first Carbon Offset NFT above!' : 'Connect your wallet to start minting'}
                            </Text>
                        </Box>
                    )}
                </Box>
            </Container>

            {/* Mint Modal */}
            <Modal isOpen={isOpen} onClose={onClose} isCentered>
                <ModalOverlay bg="blackAlpha.800" />
                <ModalContent bg="gray.800">
                    <ModalHeader color="white">
                        <HStack>
                            <Text>🎨</Text>
                            <Text>Mint {selectedTier?.toUpperCase()} NFT</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton color="white" />
                    <ModalBody>
                        {minting ? (
                            <VStack py={8}>
                                <Spinner size="xl" color="cyan.400" />
                                {mintTx ? (
                                    <VStack>
                                        <Text color="green.400" fontWeight="bold">✅ NFT Minted!</Text>
                                        <Text fontSize="sm" color="gray.400">TX: {mintTx.slice(0, 20)}...</Text>
                                    </VStack>
                                ) : (
                                    <Text color="gray.400">Sign transaction in Phantom...</Text>
                                )}
                            </VStack>
                        ) : selectedTier ? (
                            <VStack spacing={4}>
                                <Box
                                    w="full"
                                    p={6}
                                    bg={TIERS[selectedTier as keyof typeof TIERS]?.bg}
                                    borderRadius="xl"
                                    textAlign="center"
                                >
                                    <Text fontSize="5xl">
                                        {selectedTier === 'bronze' ? '🥉' : selectedTier === 'silver' ? '🥈' : selectedTier === 'gold' ? '🥇' : selectedTier === 'platinum' ? '💠' : '💎'}
                                    </Text>
                                    <Text fontWeight="bold" fontSize="xl" color="white" mt={2}>
                                        {TIERS[selectedTier as keyof typeof TIERS]?.name}
                                    </Text>
                                </Box>
                                <SimpleGrid columns={2} gap={4} w="full">
                                    <Box p={3} bg="whiteAlpha.100" borderRadius="lg" textAlign="center">
                                        <Text fontSize="sm" color="gray.400">CO₂ Threshold</Text>
                                        <Text fontWeight="bold" color="green.400">{TIERS[selectedTier as keyof typeof TIERS]?.threshold} kg</Text>
                                    </Box>
                                    <Box p={3} bg="whiteAlpha.100" borderRadius="lg" textAlign="center">
                                        <Text fontSize="sm" color="gray.400">Eco Points</Text>
                                        <Text fontWeight="bold" color="cyan.400">{TIERS[selectedTier as keyof typeof TIERS]?.eco_points}</Text>
                                    </Box>
                                </SimpleGrid>
                                <Alert status="info" borderRadius="lg" bg="blue.900">
                                    <AlertIcon />
                                    <Text fontSize="sm" color="blue.100">
                                        NFT will be minted on Solana Devnet to your connected wallet
                                    </Text>
                                </Alert>
                            </VStack>
                        ) : null}
                    </ModalBody>
                    {!minting && (
                        <ModalFooter>
                            <Button variant="ghost" color="gray.400" mr={3} onClick={onClose}>Cancel</Button>
                            <Button colorScheme="cyan" onClick={mintNFT}>
                                Sign & Mint NFT
                            </Button>
                        </ModalFooter>
                    )}
                </ModalContent>
            </Modal>
        </Box>
    )
}
