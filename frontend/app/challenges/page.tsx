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
    Progress,
    Spinner,
    Button,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Card,
    CardBody,
    useToast,
    Alert,
    AlertIcon,
    Divider,
    Stat,
    StatLabel,
    StatNumber,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAppContext, useWallet, useCarbon, useUser } from '@/lib/context/AppContext'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Challenge {
    id: string
    title: string
    description: string
    type: 'daily' | 'weekly' | 'special'
    category: 'receipts' | 'carbon' | 'streak' | 'social'
    target_value: number
    current_value: number
    unit: string
    reward_tokens: number
    reward_eco_points: number
    start_date: string
    end_date: string
    status: 'active' | 'completed' | 'claimed' | 'expired'
    icon: string
    difficulty: 'easy' | 'medium' | 'hard'
    connected_to: string[] // Which modules this challenge connects to
}

// Daily challenges that connect to real user actions
const DAILY_CHALLENGES: Challenge[] = [
    {
        id: 'daily-scan-1',
        title: 'Receipt Scanner',
        description: 'Scan 1 receipt today to track your carbon footprint',
        type: 'daily',
        category: 'receipts',
        target_value: 1,
        current_value: 0,
        unit: 'receipts',
        reward_tokens: 5,
        reward_eco_points: 10,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: 'active' as Challenge['status'],
        icon: '📱',
        difficulty: 'easy',
        connected_to: ['scan', 'insights']
    },
    {
        id: 'daily-carbon-5',
        title: 'Green Shopper',
        description: 'Keep your daily carbon under 5 kg through eco-friendly choices',
        type: 'daily',
        category: 'carbon',
        target_value: 5,
        current_value: 0,
        unit: 'kg CO₂',
        reward_tokens: 10,
        reward_eco_points: 20,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: 'active' as Challenge['status'],
        icon: '🌿',
        difficulty: 'medium',
        connected_to: ['insights', 'nft']
    },
    {
        id: 'daily-streak',
        title: 'Streak Keeper',
        description: 'Maintain your eco streak by scanning today',
        type: 'daily',
        category: 'streak',
        target_value: 1,
        current_value: 0,
        unit: 'day',
        reward_tokens: 15,
        reward_eco_points: 30,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        icon: '🔥',
        difficulty: 'easy',
        connected_to: ['insights', 'leaderboard']
    }
]

const WEEKLY_CHALLENGES: Challenge[] = [
    {
        id: 'weekly-carbon-25',
        title: 'Carbon Reducer',
        description: 'Save 25 kg CO₂ this week compared to average',
        type: 'weekly',
        category: 'carbon',
        target_value: 25,
        current_value: 0,
        unit: 'kg CO₂',
        reward_tokens: 50,
        reward_eco_points: 100,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        icon: '🎯',
        difficulty: 'medium',
        connected_to: ['insights', 'staking', 'nft']
    },
    {
        id: 'weekly-receipts-7',
        title: 'Tracking Master',
        description: 'Scan 7 receipts this week to unlock insights',
        type: 'weekly',
        category: 'receipts',
        target_value: 7,
        current_value: 0,
        unit: 'receipts',
        reward_tokens: 35,
        reward_eco_points: 70,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        icon: '📊',
        difficulty: 'easy',
        connected_to: ['scan', 'insights', 'achievements']
    },
    {
        id: 'weekly-nft-tier',
        title: 'NFT Collector',
        description: 'Reach Silver tier (25 kg CO₂) to unlock your first NFT',
        type: 'weekly',
        category: 'carbon',
        target_value: 25,
        current_value: 0,
        unit: 'kg CO₂ total',
        reward_tokens: 75,
        reward_eco_points: 150,
        start_date: new Date().toISOString(),
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'active',
        icon: '🎨',
        difficulty: 'hard',
        connected_to: ['nft', 'wallet', 'staking']
    }
]

export default function ChallengesPage() {
    const toast = useToast()
    const { loading: appLoading } = useAppContext()
    const { connected, publicKey, connect } = useWallet()
    const { totalCO2Saved, receiptsScanned, currentStreak, ecoScore, nftTierUnlocked } = useCarbon()
    const { id: userId, ecoPoints, sageBalance } = useUser()

    const [dailyChallenges, setDailyChallenges] = useState<Challenge[]>([])
    const [weeklyChallenges, setWeeklyChallenges] = useState<Challenge[]>([])
    const [completedChallenges, setCompletedChallenges] = useState<Challenge[]>([])
    const [loading, setLoading] = useState(true)
    const [claiming, setClaiming] = useState<string | null>(null)

    const [stats, setStats] = useState({
        totalTokensEarned: 0,
        challengesCompleted: 0,
        streakDays: 0,
        ecoPoints: 0
    })

    useEffect(() => {
        if (!appLoading) {
            initializeChallenges()
        }
    }, [appLoading, totalCO2Saved, receiptsScanned, currentStreak])

    const initializeChallenges = () => {
        // Update challenges based on REAL user data from carbon context
        const updatedDaily = DAILY_CHALLENGES.map(ch => {
            let currentValue = 0
            let status: Challenge['status'] = 'active'

            if (ch.category === 'receipts') {
                currentValue = Math.min(receiptsScanned, ch.target_value)
            } else if (ch.category === 'carbon') {
                // For "keep under" challenges, invert logic
                currentValue = Math.min(totalCO2Saved, ch.target_value)
            } else if (ch.category === 'streak') {
                currentValue = currentStreak > 0 ? 1 : 0
            }

            if (currentValue >= ch.target_value) {
                status = 'completed'
            }

            return { ...ch, current_value: currentValue, status }
        })

        const updatedWeekly = WEEKLY_CHALLENGES.map(ch => {
            let currentValue = 0
            let status: Challenge['status'] = 'active'

            if (ch.category === 'receipts') {
                currentValue = Math.min(receiptsScanned, ch.target_value)
            } else if (ch.category === 'carbon') {
                currentValue = Math.min(totalCO2Saved, ch.target_value)
            }

            if (currentValue >= ch.target_value) {
                status = 'completed'
            }

            return { ...ch, current_value: currentValue, status }
        })

        setDailyChallenges(updatedDaily)
        setWeeklyChallenges(updatedWeekly)

        // Calculate stats
        const allChallenges = [...updatedDaily, ...updatedWeekly] as Challenge[]
        const completed = allChallenges.filter(c => c.status === 'completed' || c.status === 'claimed')
        setStats({
            totalTokensEarned: allChallenges.filter(c => c.status === 'claimed').reduce((sum, c) => sum + c.reward_tokens, 0),
            challengesCompleted: completed.length,
            streakDays: currentStreak,
            ecoPoints: ecoPoints
        })

        setLoading(false)
    }

    const claimReward = async (challengeId: string) => {
        if (!connected) {
            toast({
                title: 'Connect Wallet',
                description: 'Connect your Phantom wallet to claim rewards',
                status: 'warning',
                duration: 3000
            })
            return
        }

        setClaiming(challengeId)

        try {
            // Find the challenge
            const challenge = [...dailyChallenges, ...weeklyChallenges].find(c => c.id === challengeId)
            if (!challenge) return

            // Call backend to claim (or simulate)
            const res = await fetch(`${API_URL}/api/v1/challenges/${challengeId}/claim`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    wallet_address: publicKey,
                    challenge_id: challengeId
                })
            })

            // Update local state
            const updateChallenge = (challenges: Challenge[]) =>
                challenges.map(c => c.id === challengeId ? { ...c, status: 'claimed' as const } : c)

            setDailyChallenges(updateChallenge)
            setWeeklyChallenges(updateChallenge)

            toast({
                title: '🎉 Reward Claimed!',
                description: `+${challenge.reward_tokens} $SAGE, +${challenge.reward_eco_points} Eco Points`,
                status: 'success',
                duration: 4000
            })

            setStats(s => ({
                ...s,
                totalTokensEarned: s.totalTokensEarned + challenge.reward_tokens,
                ecoPoints: s.ecoPoints + challenge.reward_eco_points
            }))
        } catch (error) {
            toast({ title: 'Claim failed', status: 'error' })
        } finally {
            setClaiming(null)
        }
    }

    const getDifficultyColor = (d: string) => d === 'easy' ? 'green' : d === 'medium' ? 'yellow' : 'red'
    const getTimeRemaining = (endDate: string) => {
        const remaining = new Date(endDate).getTime() - Date.now()
        const hours = Math.floor(remaining / (1000 * 60 * 60))
        if (hours <= 0) return 'Expired'
        if (hours < 24) return `${hours}h left`
        return `${Math.floor(hours / 24)}d left`
    }

    if (loading || appLoading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack gap={4}>
                    <Spinner size="xl" color="emerald.500" />
                    <Text color="gray.600">Loading challenges...</Text>
                </VStack>
            </Box>
        )
    }

    const ChallengeCard = ({ challenge }: { challenge: Challenge }) => {
        const progress = (challenge.current_value / challenge.target_value) * 100
        const isComplete = challenge.status === 'completed'
        const isClaimed = challenge.status === 'claimed'

        return (
            <MotionCard
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                bg={isClaimed ? 'green.50' : 'white'}
                borderRadius="xl"
                border="2px solid"
                borderColor={isClaimed ? 'green.200' : isComplete ? 'emerald.300' : 'gray.100'}
                _hover={{ boxShadow: 'md' }}
            >
                <CardBody>
                    <HStack justify="space-between" mb={3}>
                        <HStack>
                            <Text fontSize="2xl">{challenge.icon}</Text>
                            <VStack align="start" gap={0}>
                                <Text fontWeight="600" color="gray.800">{challenge.title}</Text>
                                <HStack>
                                    <Badge colorScheme={getDifficultyColor(challenge.difficulty)} size="sm">
                                        {challenge.difficulty}
                                    </Badge>
                                    <Badge colorScheme="gray" size="sm">
                                        {getTimeRemaining(challenge.end_date)}
                                    </Badge>
                                </HStack>
                            </VStack>
                        </HStack>
                        <VStack align="end" gap={0}>
                            <Badge bg="emerald.50" color="emerald.600" fontSize="sm" px={2}>
                                +{challenge.reward_tokens} $SAGE
                            </Badge>
                            <Text fontSize="xs" color="gray.400">+{challenge.reward_eco_points} EP</Text>
                        </VStack>
                    </HStack>

                    <Text color="gray.600" fontSize="sm" mb={4}>{challenge.description}</Text>

                    <Box mb={3}>
                        <HStack justify="space-between" mb={1}>
                            <Text fontSize="xs" color="gray.500">Progress</Text>
                            <Text fontSize="xs" color="gray.600" fontWeight="500">
                                {challenge.current_value}/{challenge.target_value} {challenge.unit}
                            </Text>
                        </HStack>
                        <Progress
                            value={Math.min(progress, 100)}
                            colorScheme={isClaimed ? 'gray' : isComplete ? 'green' : 'emerald'}
                            size="sm"
                            borderRadius="full"
                        />
                    </Box>

                    {/* Connected modules */}
                    <HStack mb={3} flexWrap="wrap">
                        {challenge.connected_to.map(module => (
                            <Badge key={module} variant="subtle" colorScheme="blue" fontSize="xs">
                                🔗 {module}
                            </Badge>
                        ))}
                    </HStack>

                    {isClaimed ? (
                        <Button w="full" size="sm" colorScheme="gray" isDisabled>
                            ✓ Claimed
                        </Button>
                    ) : isComplete ? (
                        <Button
                            w="full"
                            size="sm"
                            colorScheme="green"
                            onClick={() => claimReward(challenge.id)}
                            isLoading={claiming === challenge.id}
                        >
                            Claim Reward 🎉
                        </Button>
                    ) : null}
                </CardBody>
            </MotionCard>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero */}
            <Box bg="linear-gradient(135deg, #10b981 0%, #059669 50%, #047857 100%)" py={12} px={6}>
                <Container maxW="6xl">
                    <MotionBox initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Text fontSize="xl">🏆</Text>
                            </Box>
                            <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full" bg="whiteAlpha.200" color="white">
                                Integrated Challenges
                            </Badge>
                        </HStack>
                        <Heading color="white" size="xl" mb={2}>Eco Challenges</Heading>
                        <Text color="whiteAlpha.900" maxW="xl">
                            Complete challenges to earn $SAGE tokens. Progress syncs with your receipts, insights, and NFT eligibility!
                        </Text>

                        {!connected && (
                            <Button mt={4} colorScheme="purple" onClick={connect} leftIcon={<Text>👻</Text>}>
                                Connect Wallet to Claim
                            </Button>
                        )}
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Stats */}
                <SimpleGrid columns={{ base: 2, md: 4 }} gap={4} mb={8}>
                    <Card bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">$SAGE Earned</StatLabel>
                                <StatNumber color="emerald.500">{stats.totalTokensEarned}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Completed</StatLabel>
                                <StatNumber>{stats.challengesCompleted}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="white" opacity={0.9}>🔥 Streak</StatLabel>
                                <StatNumber color="white">{stats.streakDays} days</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">CO₂ Saved</StatLabel>
                                <StatNumber color="blue.500">{totalCO2Saved.toFixed(1)} kg</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                </SimpleGrid>

                {/* NFT Tier Progress */}
                {nftTierUnlocked !== 'diamond' && (
                    <Alert status="info" borderRadius="xl" mb={6} bg="purple.50">
                        <AlertIcon color="purple.500" />
                        <Box>
                            <Text fontWeight="bold" color="purple.700">
                                🎨 NFT Tier Progress: {nftTierUnlocked.toUpperCase()}
                            </Text>
                            <Text fontSize="sm" color="purple.600">
                                Save more CO₂ to unlock higher NFT tiers and staking bonuses!
                            </Text>
                        </Box>
                    </Alert>
                )}

                {/* Challenges */}
                <Tabs colorScheme="green">
                    <TabList>
                        <Tab>Daily ({dailyChallenges.filter(c => c.status !== 'expired').length})</Tab>
                        <Tab>Weekly ({weeklyChallenges.length})</Tab>
                    </TabList>

                    <TabPanels>
                        <TabPanel px={0}>
                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                                {dailyChallenges.map(ch => (
                                    <ChallengeCard key={ch.id} challenge={ch} />
                                ))}
                            </SimpleGrid>
                        </TabPanel>
                        <TabPanel px={0}>
                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                                {weeklyChallenges.map(ch => (
                                    <ChallengeCard key={ch.id} challenge={ch} />
                                ))}
                            </SimpleGrid>
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </Container>
        </Box>
    )
}
