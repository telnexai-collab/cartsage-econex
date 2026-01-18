'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Box,
    Flex,
    Heading,
    Text,
    VStack,
    HStack,
    Button,
    Card,
    CardBody,
    CardHeader,
    Badge,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    useToast,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    Spinner,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    SimpleGrid,
    Input,
    Divider,
    Link,
    Image,
    Grid,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Phantom wallet type - use any for window.solana since it varies
interface PhantomProvider {
    isPhantom?: boolean
    connect: () => Promise<{ publicKey: { toString: () => string } }>
    disconnect: () => Promise<void>
    signMessage: (message: Uint8Array, encoding: string) => Promise<{ signature: Uint8Array }>
    signTransaction?: (tx: any) => Promise<any>
    publicKey?: { toString: () => string } | null
    isConnected?: boolean
    on: (event: string, callback: () => void) => void
    off?: (event: string, callback: () => void) => void
}

// Use type assertion pattern - don't redeclare global Window

interface WalletInfo {
    address: string
    sol_balance: number
    sage_balance: number
    verified: boolean
}

interface NFT {
    mint_address: string
    name: string
    tier: string
    co2_saved_kg: number
    image_url: string
    explorer_url: string
}

interface Transaction {
    signature: string
    slot: number
    block_time: number
    explorer_url: string
}

export default function WalletPage() {
    const [provider, setProvider] = useState<PhantomProvider | null>(null)
    const [walletAddress, setWalletAddress] = useState<string | null>(null)
    const [walletInfo, setWalletInfo] = useState<WalletInfo | null>(null)
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [nfts, setNfts] = useState<NFT[]>([])
    const [loading, setLoading] = useState(false)
    const [networkStatus, setNetworkStatus] = useState<any>(null)
    const { isOpen, onOpen, onClose } = useDisclosure()
    const { isOpen: isNftOpen, onOpen: onNftOpen, onClose: onNftClose } = useDisclosure()
    const [nftName, setNftName] = useState('')
    const [nftTier, setNftTier] = useState('bronze')
    const [co2Saved, setCo2Saved] = useState(10)
    const toast = useToast()

    // Check for Phantom wallet on mount - with retry mechanism
    useEffect(() => {
        const getPhantomProvider = () => {
            // Check both possible locations for Phantom
            return (window as any).phantom?.solana || (window as any).solana
        }

        const checkPhantom = () => {
            const solana = getPhantomProvider()
            console.log('Checking for Phantom...', {
                'window.phantom?.solana': !!(window as any).phantom?.solana,
                'window.solana': !!(window as any).solana,
                'isPhantom': solana?.isPhantom
            })

            if (solana?.isPhantom) {
                console.log('Phantom detected!')
                setProvider(solana as PhantomProvider)

                // Check if already connected
                if (solana.isConnected && solana.publicKey) {
                    setWalletAddress(solana.publicKey.toString())
                }

                // Listen for account changes
                solana.on('accountChanged', () => {
                    if (solana?.publicKey) {
                        setWalletAddress(solana.publicKey.toString())
                    } else {
                        setWalletAddress(null)
                    }
                })
                return true
            }
            return false
        }

        // Try immediately
        if (typeof window !== 'undefined') {
            if (checkPhantom()) return

            // Retry with polling since 'load' event may have already fired
            let attempts = 0
            const maxAttempts = 10
            const interval = setInterval(() => {
                attempts++
                console.log(`Phantom detection attempt ${attempts}/${maxAttempts}`)
                if (checkPhantom() || attempts >= maxAttempts) {
                    clearInterval(interval)
                }
            }, 200) // Check every 200ms for 2 seconds total

            return () => clearInterval(interval)
        }
    }, [])

    // Fetch network status
    useEffect(() => {
        fetchNetworkStatus()
    }, [])

    // Fetch wallet info when connected
    useEffect(() => {
        if (walletAddress) {
            fetchWalletInfo()
            fetchTransactions()
        }
    }, [walletAddress])

    const fetchNetworkStatus = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/status`)
            if (res.ok) {
                const data = await res.json()
                setNetworkStatus(data)
            }
        } catch (error) {
            console.error('Error fetching network status:', error)
        }
    }

    const fetchWalletInfo = async () => {
        if (!walletAddress) return
        try {
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/wallet/${walletAddress}`)
            if (res.ok) {
                const data = await res.json()
                setWalletInfo(data)
            }
        } catch (error) {
            console.error('Error fetching wallet info:', error)
        }
    }

    const fetchTransactions = async () => {
        if (!walletAddress) return
        try {
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/transactions/${walletAddress}?limit=10`)
            if (res.ok) {
                const data = await res.json()
                setTransactions(data.transactions || [])
            }
        } catch (error) {
            console.error('Error fetching transactions:', error)
        }
    }

    const connectWallet = async () => {
        console.log('Connect clicked - trying simple connection')
        setLoading(true)

        try {
            // Direct detection
            const phantom = (window as any).phantom?.solana
            const solana = phantom || (window as any).solana

            // Detect Brave Wallet interference
            if ((window as any).solana?.isBraveWallet && !phantom) {
                toast({
                    title: 'Brave Wallet Conflict',
                    description: 'Brave Wallet is blocking Phantom. In Brave settings, set "Default Solana wallet" to "Phantom".',
                    status: 'warning',
                    duration: 10000,
                    isClosable: true,
                })
            }

            if (!solana?.isPhantom && !phantom) {
                toast({
                    title: 'Phantom Not Found',
                    description: 'Could not detect Phantom wallet. If using Brave, set "Default Solana Wallet" to "Phantom" in settings.',
                    status: 'error',
                    duration: 7000,
                })
                setLoading(false)
                return
            }

            // Connect
            const response = await solana.connect()
            const address = response.publicKey.toString()

            setWalletAddress(address)
            setProvider(solana)

            toast({
                title: '🎉 Connected!',
                description: `Wallet: ${address.slice(0, 4)}...${address.slice(-4)}`,
                status: 'success',
                duration: 3000,
            })
        } catch (error: any) {
            console.error('Connect error:', error)

            if (error?.message?.includes('User rejected') || error?.code === 4001) {
                toast({
                    title: 'Cancelled',
                    status: 'info',
                    duration: 2000
                })
            } else {
                toast({
                    title: 'Connection Failed',
                    description: error?.message || 'Unknown error',
                    status: 'error',
                    duration: 5000
                })
            }
        } finally {
            setLoading(false)
        }
    }

    const disconnectWallet = async () => {
        if (provider) {
            await provider.disconnect()
            setWalletAddress(null)
            setWalletInfo(null)
            toast({
                title: 'Wallet Disconnected',
                status: 'info',
                duration: 2000,
            })
        }
    }

    const signAndVerify = async () => {
        if (!provider || !walletAddress) return

        try {
            setLoading(true)
            const message = `Verify wallet ownership for CartSage\nTimestamp: ${Date.now()}`
            const encodedMessage = new TextEncoder().encode(message)

            const { signature } = await provider.signMessage(encodedMessage, 'utf8')

            // Convert signature to base58
            const signatureBase58 = btoa(String.fromCharCode(...signature))

            // Verify on backend
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/wallet/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wallet_address: walletAddress,
                    signature: signatureBase58,
                    message: message,
                })
            })

            if (res.ok) {
                const data = await res.json()
                if (data.verified) {
                    toast({
                        title: '✅ Wallet Verified!',
                        description: 'Your wallet ownership has been cryptographically verified',
                        status: 'success',
                        duration: 4000,
                    })
                    fetchWalletInfo()
                }
            }
        } catch (error) {
            console.error('Verification error:', error)
            toast({
                title: 'Verification Failed',
                description: 'User rejected the signature request',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setLoading(false)
        }
    }

    const requestAirdrop = async () => {
        if (!walletAddress) return

        try {
            setLoading(true)
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/airdrop?wallet_address=${walletAddress}&amount_sol=1`, {
                method: 'POST',
            })

            if (res.ok) {
                const data = await res.json()
                toast({
                    title: '💰 Airdrop Received!',
                    description: `1 SOL added. TX: ${data.tx_signature?.slice(0, 8)}...`,
                    status: 'success',
                    duration: 4000,
                })
                setTimeout(fetchWalletInfo, 2000)
            }
        } catch (error) {
            toast({
                title: 'Airdrop Failed',
                description: 'Rate limited. Try again in a minute.',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setLoading(false)
        }
    }

    const claimSageTokens = async () => {
        if (!walletAddress) return

        try {
            setLoading(true)
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/token/mint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recipient_wallet: walletAddress,
                    amount: 100,
                    reason: 'wallet_connection_bonus',
                })
            })

            if (res.ok) {
                const data = await res.json()
                toast({
                    title: '🌿 $SAGE Tokens Claimed!',
                    description: `100 $SAGE tokens minted to your wallet`,
                    status: 'success',
                    duration: 4000,
                })
                setTimeout(fetchWalletInfo, 2000)
            }
        } catch (error) {
            toast({
                title: 'Claim Failed',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setLoading(false)
        }
    }

    const mintNFT = async () => {
        if (!walletAddress || !nftName) return

        try {
            setLoading(true)
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/nft/mint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recipient_wallet: walletAddress,
                    name: nftName,
                    symbol: 'CSCO',
                    uri: `https://arweave.net/cartsage-nft-${nftTier}`,
                    tier: nftTier,
                    co2_saved_kg: co2Saved,
                })
            })

            if (res.ok) {
                const data = await res.json()
                toast({
                    title: '🎨 NFT Minted!',
                    description: `${nftName} Carbon Offset NFT created on Devnet`,
                    status: 'success',
                    duration: 4000,
                })
                onNftClose()
                setNftName('')
            }
        } catch (error) {
            toast({
                title: 'NFT Minting Failed',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setLoading(false)
        }
    }

    const formatAddress = (addr: string) => `${addr.slice(0, 4)}...${addr.slice(-4)}`
    const formatTime = (timestamp: number) => new Date(timestamp * 1000).toLocaleString()

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Flex justify="space-between" align="center">
                    <Box>
                        <Heading size="xl" mb={2}>
                            👛 Solana Wallet
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Connect Phantom to earn $SAGE tokens and mint Carbon Offset NFTs
                        </Text>
                    </Box>
                    <HStack spacing={3}>
                        {walletAddress ? (
                            <>
                                <Badge colorScheme="green" fontSize="md" px={4} py={2}>
                                    🟢 {formatAddress(walletAddress)}
                                </Badge>
                                <Button variant="outline" colorScheme="red" onClick={disconnectWallet}>
                                    Disconnect
                                </Button>
                            </>
                        ) : (
                            <Button
                                colorScheme="purple"
                                size="lg"
                                onClick={connectWallet}
                                isLoading={loading}
                                leftIcon={<Text>👻</Text>}
                            >
                                Connect Phantom
                            </Button>
                        )}
                    </HStack>
                </Flex>

                {/* Network Status - Only show connected when wallet is ACTUALLY connected */}
                {networkStatus && (
                    <Alert
                        status={walletAddress ? "success" : "info"}
                        borderRadius="xl"
                        bg={walletAddress ? "green.50" : "blue.50"}
                    >
                        <AlertIcon />
                        <Box>
                            <AlertTitle>
                                {walletAddress
                                    ? "✅ Wallet Connected to Solana Devnet"
                                    : "Solana Devnet Available"}
                            </AlertTitle>
                            <AlertDescription>
                                {walletAddress ? (
                                    <>
                                        Slot: {networkStatus.current_slot?.toLocaleString()} |
                                        {' '}$SAGE Token: {networkStatus.sage_token?.mint ? 'Active ✅' : 'Pending'}
                                    </>
                                ) : (
                                    "Connect your Phantom wallet to interact with Solana Devnet"
                                )}
                            </AlertDescription>
                        </Box>
                    </Alert>
                )}

                {/* Not Connected State */}
                {!walletAddress && (
                    <MotionCard
                        bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                        color="white"
                        borderRadius="2xl"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <CardBody p={12} textAlign="center">
                            <VStack spacing={6}>
                                <Text fontSize="6xl">👻</Text>
                                <Heading size="lg">Connect Your Phantom Wallet</Heading>
                                <Text fontSize="lg" opacity={0.9} maxW="500px">
                                    Link your Solana wallet to earn $SAGE tokens for carbon reductions,
                                    mint Carbon Offset NFTs, and participate in the ecosystem.
                                </Text>
                                <Button
                                    size="lg"
                                    colorScheme="whiteAlpha"
                                    onClick={connectWallet}
                                    isLoading={loading}
                                    px={8}
                                >
                                    Connect Wallet
                                </Button>
                            </VStack>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Connected State */}
                {walletAddress && walletInfo && (
                    <>
                        {/* Balance Cards */}
                        <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                            <MotionCard
                                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                                color="white"
                                whileHover={{ scale: 1.02 }}
                            >
                                <CardBody>
                                    <Stat>
                                        <StatLabel opacity={0.9}>SOL Balance</StatLabel>
                                        <StatNumber fontSize="2xl">
                                            {walletInfo.sol_balance?.toFixed(4)} SOL
                                        </StatNumber>
                                        <StatHelpText opacity={0.8}>Devnet</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </MotionCard>

                            <MotionCard
                                bg="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
                                color="white"
                                whileHover={{ scale: 1.02 }}
                            >
                                <CardBody>
                                    <Stat>
                                        <StatLabel opacity={0.9}>$SAGE Balance</StatLabel>
                                        <StatNumber fontSize="2xl">
                                            {walletInfo.sage_balance?.toFixed(2) || 0} SAGE
                                        </StatNumber>
                                        <StatHelpText opacity={0.8}>Carbon Tokens</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </MotionCard>

                            <MotionCard
                                bg="linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
                                color="white"
                                whileHover={{ scale: 1.02 }}
                            >
                                <CardBody>
                                    <Stat>
                                        <StatLabel opacity={0.9}>Verification</StatLabel>
                                        <StatNumber fontSize="2xl">
                                            {walletInfo.verified ? '✅ Verified' : '❌ Not Verified'}
                                        </StatNumber>
                                        <StatHelpText opacity={0.8}>Wallet Signature</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </MotionCard>

                            <MotionCard
                                bg="linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
                                color="white"
                                whileHover={{ scale: 1.02 }}
                            >
                                <CardBody>
                                    <Stat>
                                        <StatLabel opacity={0.9}>Carbon NFTs</StatLabel>
                                        <StatNumber fontSize="2xl">{nfts.length}</StatNumber>
                                        <StatHelpText opacity={0.8}>Offset Certificates</StatHelpText>
                                    </Stat>
                                </CardBody>
                            </MotionCard>
                        </Grid>

                        {/* Action Buttons */}
                        <Card bg="white" borderRadius="xl">
                            <CardBody>
                                <SimpleGrid columns={4} spacing={4}>
                                    <Button
                                        colorScheme="blue"
                                        onClick={requestAirdrop}
                                        isLoading={loading}
                                        size="lg"
                                    >
                                        💰 Get Devnet SOL
                                    </Button>
                                    <Button
                                        colorScheme="green"
                                        onClick={claimSageTokens}
                                        isLoading={loading}
                                        size="lg"
                                    >
                                        🌿 Claim $SAGE
                                    </Button>
                                    <Button
                                        colorScheme="purple"
                                        onClick={signAndVerify}
                                        isLoading={loading}
                                        size="lg"
                                        isDisabled={walletInfo?.verified}
                                    >
                                        ✍️ Verify Wallet
                                    </Button>
                                    <Button
                                        colorScheme="pink"
                                        onClick={onNftOpen}
                                        size="lg"
                                    >
                                        🎨 Mint NFT
                                    </Button>
                                </SimpleGrid>
                            </CardBody>
                        </Card>

                        {/* Transactions */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">📋 Recent Transactions</Heading>
                            </CardHeader>
                            <CardBody>
                                {transactions.length === 0 ? (
                                    <Text color="gray.500" textAlign="center">No transactions yet</Text>
                                ) : (
                                    <Table variant="simple" size="sm">
                                        <Thead>
                                            <Tr>
                                                <Th>Signature</Th>
                                                <Th>Slot</Th>
                                                <Th>Time</Th>
                                                <Th>Explorer</Th>
                                            </Tr>
                                        </Thead>
                                        <Tbody>
                                            {transactions.map((tx) => (
                                                <Tr key={tx.signature}>
                                                    <Td fontFamily="mono" fontSize="sm">
                                                        {tx.signature?.slice(0, 16)}...
                                                    </Td>
                                                    <Td>{tx.slot?.toLocaleString()}</Td>
                                                    <Td>{tx.block_time ? formatTime(tx.block_time) : '-'}</Td>
                                                    <Td>
                                                        <Link
                                                            href={tx.explorer_url}
                                                            isExternal
                                                            color="blue.500"
                                                        >
                                                            View →
                                                        </Link>
                                                    </Td>
                                                </Tr>
                                            ))}
                                        </Tbody>
                                    </Table>
                                )}
                            </CardBody>
                        </Card>

                        {/* Explorer Link */}
                        <Card bg="gray.800" color="white" borderRadius="xl">
                            <CardBody>
                                <HStack justify="center" spacing={8}>
                                    <Link
                                        href={`https://explorer.solana.com/address/${walletAddress}?cluster=devnet`}
                                        isExternal
                                        color="blue.300"
                                    >
                                        🔍 View Wallet on Explorer
                                    </Link>
                                    {networkStatus?.sage_token?.mint && (
                                        <Link
                                            href={`https://explorer.solana.com/address/${networkStatus.sage_token.mint}?cluster=devnet`}
                                            isExternal
                                            color="green.300"
                                        >
                                            🪙 View $SAGE Token
                                        </Link>
                                    )}
                                </HStack>
                            </CardBody>
                        </Card>
                    </>
                )}
            </VStack>

            {/* Mint NFT Modal */}
            <Modal isOpen={isNftOpen} onClose={onNftClose} size="lg">
                <ModalOverlay backdropFilter="blur(4px)" />
                <ModalContent borderRadius="xl">
                    <ModalHeader>🎨 Mint Carbon Offset NFT</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody pb={6}>
                        <VStack spacing={4}>
                            <Box w="full">
                                <Text mb={2} fontWeight="medium">NFT Name</Text>
                                <Input
                                    placeholder="My Carbon Offset"
                                    value={nftName}
                                    onChange={(e) => setNftName(e.target.value)}
                                />
                            </Box>
                            <Box w="full">
                                <Text mb={2} fontWeight="medium">Tier</Text>
                                <SimpleGrid columns={5} spacing={2}>
                                    {['bronze', 'silver', 'gold', 'platinum', 'diamond'].map((tier) => (
                                        <Button
                                            key={tier}
                                            variant={nftTier === tier ? 'solid' : 'outline'}
                                            colorScheme={nftTier === tier ? 'green' : 'gray'}
                                            onClick={() => setNftTier(tier)}
                                            size="sm"
                                            textTransform="capitalize"
                                        >
                                            {tier}
                                        </Button>
                                    ))}
                                </SimpleGrid>
                            </Box>
                            <Box w="full">
                                <Text mb={2} fontWeight="medium">CO₂ Saved (kg)</Text>
                                <Input
                                    type="number"
                                    value={co2Saved}
                                    onChange={(e) => setCo2Saved(Number(e.target.value))}
                                />
                            </Box>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onNftClose}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="green"
                            onClick={mintNFT}
                            isLoading={loading}
                            isDisabled={!nftName}
                        >
                            Mint NFT on Devnet
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
