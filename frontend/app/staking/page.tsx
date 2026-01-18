'use client'

import { useState, useEffect, useCallback } from 'react'
import {
    Box, Container, Heading, Text, VStack, HStack, SimpleGrid,
    Card, CardBody, CardHeader, Button, Input, Stat, StatLabel, StatNumber, StatHelpText,
    Badge, Progress, useToast, Tabs, TabList, Tab, TabPanels, TabPanel,
    Divider, Alert, AlertIcon, Spinner, Modal, ModalOverlay, ModalContent,
    ModalHeader, ModalBody, ModalFooter, ModalCloseButton, useDisclosure
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

import { useAppContext, useWallet, useUser } from '@/lib/context/AppContext'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Staking tier configuration 
const TIER_CONFIG = {
    bronze: { minStake: 0, maxStake: 999, apy: 8, bonus: 1.0, icon: '🥉', color: 'orange' },
    silver: { minStake: 1000, maxStake: 4999, apy: 12, bonus: 1.5, icon: '🥈', color: 'gray' },
    gold: { minStake: 5000, maxStake: 9999, apy: 18, bonus: 2.0, icon: '🥇', color: 'yellow' },
    diamond: { minStake: 10000, maxStake: Infinity, apy: 25, bonus: 3.0, icon: '💎', color: 'cyan' }
}


interface StakingPosition {
    id: string
    amount: number
    staked_at: string
    lock_period_days: number
    unlock_date: string
    rewards_earned: number
    apy: number
    status: 'active' | 'unlocking' | 'completed'
}

export default function StakingPage() {
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()

    // Use global context variables
    const { connected, publicKey, connect, disconnect, signMessage, phantomInstalled, connecting } = useWallet()
    const user = useUser()
    const walletAddress = publicKey

    // Staking state
    const [stakeAmount, setStakeAmount] = useState('')
    const [lockPeriod, setLockPeriod] = useState(30)
    const [loading, setLoading] = useState(false)
    const [stakingTx, setStakingTx] = useState<string | null>(null)

    // User stats (fetched from backend)
    const [userStats, setUserStats] = useState({
        totalStaked: 0,
        pendingRewards: 0,
        carbonCreditsEarned: 0,
        currentTier: 'bronze',
        currentApy: 8,
        positions: [] as StakingPosition[]
    })

    // Global stats
    const [globalStats, setGlobalStats] = useState({
        totalStaked: 0,
        totalParticipants: 0,
        totalCarbonOffset: 0,
        averageApy: 0
    })

    // Wallet connection local state for UI loading
    const [walletConnecting, setWalletConnecting] = useState(false)

    // Handlers use global context
    const handleConnect = useCallback(async () => {
        setWalletConnecting(true)
        try {
            await connect()
        } catch (error) {
            toast({ title: 'Connection failed', status: 'error' })
        } finally {
            setWalletConnecting(false)
        }
    }, [connect, toast])

    const handleDisconnect = useCallback(async () => {
        await disconnect()
        setUserStats({
            totalStaked: 0,
            pendingRewards: 0,
            carbonCreditsEarned: 0,
            currentTier: 'bronze',
            currentApy: 8,
            positions: []
        })
    }, [disconnect])

    // Fetch stats when wallet connected
    useEffect(() => {
        if (walletAddress) {
            fetchUserStats()
        }
        fetchGlobalStats()
    }, [walletAddress])

    const fetchUserStats = async () => {
        if (!walletAddress) return

        try {
            const res = await fetch(`${API_URL}/api/v1/staking/stats/${walletAddress}`)
            if (res.ok) {
                const data = await res.json()
                setUserStats(data)
            } else {
                // Initialize if no data
                setUserStats({
                    totalStaked: 0,
                    pendingRewards: 0,
                    carbonCreditsEarned: 0,
                    currentTier: 'bronze',
                    currentApy: 8,
                    positions: []
                })
            }
        } catch (error) {
            console.error('Failed to fetch user staking stats', error)
        }
    }

    const fetchGlobalStats = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/blinks/global-stats`)
            if (res.ok) {
                const data = await res.json()
                setGlobalStats({
                    totalStaked: data.total_sage_staked || 2500000,
                    totalParticipants: data.total_participants || 1847,
                    totalCarbonOffset: data.total_co2_offset_kg || 125750,
                    averageApy: data.average_apy || 12
                })
            }
        } catch (error) {
            console.log('Using default global stats')
        }
    }

    const handleStake = async () => {
        if (!walletAddress) {
            toast({ title: 'Connect wallet first', status: 'warning' })
            return
        }

        const amount = parseInt(stakeAmount)
        if (!amount || amount <= 0) {
            toast({ title: 'Enter a valid amount', status: 'warning' })
            return
        }

        // Open confirmation modal
        onOpen()
    }

    const executeStake = async () => {
        if (!walletAddress) return

        const amount = parseInt(stakeAmount)
        setLoading(true)
        setStakingTx(null)

        try {
            // Sign a message to authorize the stake
            const message = `Stake ${amount} $SAGE tokens\nWallet: ${walletAddress}\nLock Period: ${lockPeriod} days\nTimestamp: ${Date.now()}`

            const signature = await signMessage(message)

            if (!signature) throw new Error("Failed to sign")

            const signatureBase58 = signature // signMessage returns string/base58/base64 depending on impl. context returns ? string | null

            // Submit to backend
            const res = await fetch(`${API_URL}/api/v1/staking/stake`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wallet_address: walletAddress,
                    user_id: user.id || 'demo-user',
                    amount_sage: amount,
                    lock_period_days: lockPeriod,
                    signature: signatureBase58
                })
            })

            if (res.ok) {
                const data = await res.json()
                setStakingTx(data.tx_signature || 'pending')
                toast({
                    title: 'Staking Successful!',
                    description: `You staked ${amount} $SAGE. Rewards are accruing!`,
                    status: 'success',
                    duration: 5000,
                })
                fetchUserStats()
                onClose()
                setStakeAmount('')
            } else {
                throw new Error('Staking failed')
            }
        } catch (error: any) {
            if (error.message?.includes('User rejected')) {
                toast({ title: 'Transaction cancelled', status: 'info' })
            } else {
                toast({ title: 'Staking failed', description: 'Please try again', status: 'error' })
            }
            onClose()
        } finally {
            setLoading(false)
        }
    }

    const handleClaim = async () => {
        if (!walletAddress) return

        setLoading(true)
        try {
            // Sign claim message
            const message = `Claim staking rewards\nWallet: ${walletAddress}\nTimestamp: ${Date.now()}`
            const signature = await signMessage(message)

            if (!signature) throw new Error("Failed to sign")

            const res = await fetch(`${API_URL}/api/v1/staking/claim`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wallet_address: walletAddress,
                    user_id: user.id || 'demo-user',
                    signature: signature
                })
            })
            if (res.ok) {
                const data = await res.json()
                toast({
                    title: '🎉 Rewards Claimed!',
                    description: `Minted ${data.amount} $SAGE to your wallet.`,
                    status: 'success',
                })
                // Refresh stats immediately to clear pending rewards
                await fetchUserStats()
            } else {
                toast({ title: 'Claim failed', description: 'No rewards pending or error occurred', status: 'error' })
            }
        } catch (error) {
            toast({ title: 'Claim failed', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    const getCurrentTierInfo = () => TIER_CONFIG[userStats.currentTier as keyof typeof TIER_CONFIG]
    const getNextTierInfo = () => {
        const tiers = ['bronze', 'silver', 'gold', 'diamond']
        const currentIdx = tiers.indexOf(userStats.currentTier)
        return currentIdx < 3 ? TIER_CONFIG[tiers[currentIdx + 1] as keyof typeof TIER_CONFIG] : null
    }

    const formatNumber = (n: number) => n.toLocaleString()

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #1a365d 0%, #2c5282 50%, #3182ce 100%)"
                py={12}
                px={6}
            >
                <Container maxW="6xl">
                    <VStack align="start" gap={4}>
                        <HStack>
                            <Text fontSize="3xl">💎</Text>
                            <Heading color="white" size="xl">Carbon Staking</Heading>
                            <Badge colorScheme="cyan" fontSize="sm">DeFi + Climate</Badge>
                        </HStack>
                        <Text color="whiteAlpha.800" maxW="xl">
                            Stake $SAGE tokens to earn yield while funding verified carbon offset projects.
                            Higher stakes = higher APY + more carbon credits!
                        </Text>

                        {/* Wallet Connection */}
                        <HStack mt={4}>
                            {walletAddress ? (
                                <>
                                    <Badge colorScheme="green" fontSize="md" px={4} py={2}>
                                        🟢 {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                                    </Badge>
                                    <Button size="sm" variant="outline" color="white" borderColor="white" onClick={disconnect}>
                                        Disconnect
                                    </Button>
                                </>
                            ) : (
                                <Button
                                    colorScheme="purple"
                                    size="lg"
                                    onClick={connect}
                                    isLoading={connecting}
                                    leftIcon={<Text>👻</Text>}
                                >
                                    {phantomInstalled ? 'Connect Phantom Wallet' : 'Install Phantom'}
                                </Button>
                            )}
                        </HStack>
                    </VStack>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Global Stats */}
                <SimpleGrid columns={{ base: 1, md: 3 }} gap={4} mb={8}>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.600">Total Value Staked</StatLabel>
                                <StatNumber color="blue.600" fontSize="2xl">
                                    ${formatNumber(globalStats.totalStaked)}
                                </StatNumber>
                                <StatHelpText color="green.500">+12.5% this week</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.600">Active Stakers</StatLabel>
                                <StatNumber color="purple.600" fontSize="2xl">
                                    {formatNumber(globalStats.totalParticipants)}
                                </StatNumber>
                                <StatHelpText color="green.500">+87 new this week</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.600">CO₂ Offset via Staking</StatLabel>
                                <StatNumber color="green.600" fontSize="2xl">
                                    {formatNumber(globalStats.totalCarbonOffset)} kg
                                </StatNumber>
                                <StatHelpText>≈ {Math.round(globalStats.totalCarbonOffset / 21)} trees/year</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Wallet Required Alert */}
                {!walletAddress && (
                    <Alert status="warning" borderRadius="xl" mb={6}>
                        <AlertIcon />
                        <Box>
                            <strong>Connect your Phantom wallet</strong> to stake $SAGE tokens and earn rewards
                        </Box>
                    </Alert>
                )}

                {/* Main Content */}
                <SimpleGrid columns={{ base: 1, lg: 2 }} gap={6}>
                    {/* Stake Card */}
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} bg="white" borderRadius="xl" boxShadow="lg">
                        <CardHeader>
                            <Heading size="md">🌿 Stake $SAGE</Heading>
                        </CardHeader>
                        <CardBody>
                            <VStack spacing={6} align="stretch">
                                <Box>
                                    <Text mb={2} fontWeight="medium">Amount to Stake</Text>
                                    <Input
                                        type="number"
                                        placeholder="Enter $SAGE amount"
                                        value={stakeAmount}
                                        onChange={(e) => setStakeAmount(e.target.value)}
                                        size="lg"
                                        isDisabled={!walletAddress}
                                    />
                                </Box>

                                <Box>
                                    <Text mb={2} fontWeight="medium">Lock Period</Text>
                                    <HStack spacing={2}>
                                        {[30, 90, 180, 365].map(days => (
                                            <Button
                                                key={days}
                                                size="sm"
                                                variant={lockPeriod === days ? 'solid' : 'outline'}
                                                colorScheme={lockPeriod === days ? 'blue' : 'gray'}
                                                onClick={() => setLockPeriod(days)}
                                                isDisabled={!walletAddress}
                                            >
                                                {days}d {days === 365 && '🔥'}
                                            </Button>
                                        ))}
                                    </HStack>
                                    <Text fontSize="xs" color="gray.500" mt={2}>
                                        Longer lock = higher APY bonus
                                    </Text>
                                </Box>

                                <Divider />

                                <Box bg="gray.50" p={4} borderRadius="lg">
                                    <HStack justify="space-between" mb={2}>
                                        <Text color="gray.600">Base APY</Text>
                                        <Text fontWeight="bold">{userStats.currentApy}%</Text>
                                    </HStack>
                                    <HStack justify="space-between" mb={2}>
                                        <Text color="gray.600">Lock Bonus</Text>
                                        <Text fontWeight="bold" color="green.500">
                                            +{lockPeriod === 365 ? 8 : lockPeriod === 180 ? 4 : lockPeriod === 90 ? 2 : 0}%
                                        </Text>
                                    </HStack>
                                    <Divider my={2} />
                                    <HStack justify="space-between">
                                        <Text fontWeight="bold">Total APY</Text>
                                        <Text fontWeight="bold" color="blue.600" fontSize="xl">
                                            {userStats.currentApy + (lockPeriod === 365 ? 8 : lockPeriod === 180 ? 4 : lockPeriod === 90 ? 2 : 0)}%
                                        </Text>
                                    </HStack>
                                </Box>

                                <Button
                                    colorScheme="green"
                                    size="lg"
                                    onClick={handleStake}
                                    isDisabled={!walletAddress || !stakeAmount}
                                    isLoading={loading}
                                >
                                    {walletAddress ? 'Stake $SAGE' : 'Connect Wallet to Stake'}
                                </Button>
                            </VStack>
                        </CardBody>
                    </MotionCard>

                    {/* Your Position Card */}
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} bg="white" borderRadius="xl" boxShadow="lg">
                        <CardHeader>
                            <HStack justify="space-between">
                                <Heading size="md">📊 Your Position</Heading>
                                <Badge colorScheme={getCurrentTierInfo()?.color || 'gray'} fontSize="md" px={3}>
                                    {getCurrentTierInfo()?.icon} {userStats.currentTier.toUpperCase()}
                                </Badge>
                            </HStack>
                        </CardHeader>
                        <CardBody>
                            <VStack spacing={6} align="stretch">
                                <SimpleGrid columns={2} gap={4}>
                                    <Stat>
                                        <StatLabel>Total Staked</StatLabel>
                                        <StatNumber>{formatNumber(userStats.totalStaked)} $SAGE</StatNumber>
                                    </Stat>
                                    <Stat>
                                        <StatLabel>Current APY</StatLabel>
                                        <StatNumber color="green.500">{userStats.currentApy}%</StatNumber>
                                    </Stat>
                                </SimpleGrid>

                                <Divider />

                                <Box>
                                    <HStack justify="space-between" mb={2}>
                                        <Text fontWeight="medium">Pending Rewards</Text>
                                        <Text fontWeight="bold" color="green.500" fontSize="xl">
                                            {userStats.pendingRewards.toFixed(2)} $SAGE
                                        </Text>
                                    </HStack>
                                    <Button
                                        colorScheme="green"
                                        variant="outline"
                                        w="full"
                                        onClick={handleClaim}
                                        isDisabled={!walletAddress || userStats.pendingRewards <= 0}
                                        isLoading={loading}
                                    >
                                        Claim Rewards
                                    </Button>
                                </Box>

                                <Divider />

                                <Box>
                                    <HStack justify="space-between" mb={2}>
                                        <Text fontWeight="medium">Carbon Credits Earned</Text>
                                        <Badge colorScheme="green" fontSize="md">
                                            🌱 {userStats.carbonCreditsEarned}
                                        </Badge>
                                    </HStack>
                                    <Text fontSize="sm" color="gray.500">
                                        ≈ {Math.round(userStats.carbonCreditsEarned * 0.5)} kg CO₂ offset
                                    </Text>
                                </Box>

                                {/* Tier Progress */}
                                {getNextTierInfo() && (
                                    <Box>
                                        <HStack justify="space-between" mb={1}>
                                            <Text fontSize="sm" color="gray.500">
                                                Next tier: {getNextTierInfo()?.icon}
                                            </Text>
                                            <Text fontSize="sm" color="gray.500">
                                                {getNextTierInfo()?.minStake} $SAGE required
                                            </Text>
                                        </HStack>
                                        <Progress
                                            value={(userStats.totalStaked / (getNextTierInfo()?.minStake || 1)) * 100}
                                            colorScheme="blue"
                                            borderRadius="full"
                                            size="sm"
                                        />
                                    </Box>
                                )}
                            </VStack>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Tier Rewards */}
                <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }} bg="white" borderRadius="xl" boxShadow="lg" mt={6}>
                    <CardHeader>
                        <Heading size="md">🏆 Staking Tiers</Heading>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={{ base: 2, md: 4 }} gap={4}>
                            {Object.entries(TIER_CONFIG).map(([tier, config]) => (
                                <Box
                                    key={tier}
                                    p={4}
                                    borderRadius="xl"
                                    border="2px solid"
                                    borderColor={userStats.currentTier === tier ? `${config.color}.400` : 'gray.200'}
                                    bg={userStats.currentTier === tier ? `${config.color}.50` : 'white'}
                                    textAlign="center"
                                >
                                    <Text fontSize="3xl">{config.icon}</Text>
                                    <Text fontWeight="bold" textTransform="capitalize">{tier}</Text>
                                    <Text fontSize="sm" color="gray.500">{config.minStake}+ $SAGE</Text>
                                    <Badge colorScheme={config.color} mt={2}>{config.apy}% APY</Badge>
                                    <Text fontSize="xs" color="gray.400" mt={1}>
                                        {config.bonus}x Carbon Bonus
                                    </Text>
                                </Box>
                            ))}
                        </SimpleGrid>
                    </CardBody>
                </MotionCard>
            </Container>

            {/* Staking Confirmation Modal */}
            <Modal isOpen={isOpen} onClose={onClose} isCentered>
                <ModalOverlay bg="blackAlpha.700" />
                <ModalContent>
                    <ModalHeader>
                        <HStack>
                            <Text>🌿</Text>
                            <Text>Confirm Stake</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {loading ? (
                            <VStack py={8}>
                                <Spinner size="xl" color="green.400" />
                                {stakingTx ? (
                                    <VStack>
                                        <Text color="green.500" fontWeight="bold">✅ Staking Complete!</Text>
                                        <Text fontSize="sm" color="gray.500">TX: {stakingTx.slice(0, 16)}...</Text>
                                    </VStack>
                                ) : (
                                    <Text color="gray.500">Sign transaction in Phantom...</Text>
                                )}
                            </VStack>
                        ) : (
                            <VStack align="stretch" spacing={4}>
                                <Box bg="gray.50" p={4} borderRadius="lg">
                                    <VStack align="stretch" spacing={2}>
                                        <HStack justify="space-between">
                                            <Text color="gray.600">Amount</Text>
                                            <Text fontWeight="bold">{stakeAmount} $SAGE</Text>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text color="gray.600">Lock Period</Text>
                                            <Text fontWeight="bold">{lockPeriod} days</Text>
                                        </HStack>
                                        <HStack justify="space-between">
                                            <Text color="gray.600">APY</Text>
                                            <Text fontWeight="bold" color="green.500">
                                                {userStats.currentApy + (lockPeriod === 365 ? 8 : lockPeriod === 180 ? 4 : lockPeriod === 90 ? 2 : 0)}%
                                            </Text>
                                        </HStack>
                                    </VStack>
                                </Box>
                                <Alert status="info" borderRadius="lg">
                                    <AlertIcon />
                                    <Text fontSize="sm">
                                        You'll sign a message in Phantom to authorize this stake
                                    </Text>
                                </Alert>
                            </VStack>
                        )}
                    </ModalBody>
                    {!loading && (
                        <ModalFooter>
                            <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
                            <Button colorScheme="green" onClick={executeStake}>
                                Sign & Stake
                            </Button>
                        </ModalFooter>
                    )}
                </ModalContent>
            </Modal>
        </Box>
    )
}
