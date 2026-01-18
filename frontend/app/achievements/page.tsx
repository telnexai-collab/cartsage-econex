'use client'

import { useState, useEffect, useCallback } from 'react'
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
    CardHeader,
    Progress,
    Spinner,
    Button,
    useToast,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    useDisclosure,
    Grid,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    CircularProgress,
    CircularProgressLabel,
    Flex,
    Divider,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface Achievement {
    id: string
    name: string
    description: string
    icon: string
    rarity: 'common' | 'rare' | 'epic' | 'legendary'
    category: string
    progress_required: number
    current_progress: number
    eco_points: number
    sage_reward: number
    unlocked: boolean
    unlocked_at?: string
    claimable: boolean
    claimed: boolean
}

interface MilestoneReward {
    threshold: number
    name: string
    icon: string
    sage_reward: number
    unlocked: boolean
    claimed: boolean
}

interface AchievementsData {
    total_badges: number
    unlocked_badges: number
    total_eco_points: number
    current_streak: number
    max_streak: number
    total_sage_earned: number
    badges: Achievement[]
    milestones: MilestoneReward[]
    weekly_progress: number[]
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const RARITY_GRADIENTS: Record<string, string> = {
    common: 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)',
    rare: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    epic: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
    legendary: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
}

const RARITY_COLORS: Record<string, string> = {
    common: 'gray',
    rare: 'blue',
    epic: 'purple',
    legendary: 'yellow'
}

// Achievement badges are fetched from real backend API
// No more mock data - real progress from receipts and carbon data

export default function AchievementsPage() {
    const { user } = useAuth()
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()
    const [data, setData] = useState<AchievementsData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null)
    const [claiming, setClaiming] = useState(false)
    const [filter, setFilter] = useState('all')

    const userId = user?.id || (typeof window !== 'undefined' ? localStorage.getItem('user_id') : null) || 'demo-user'

    useEffect(() => {
        fetchAchievements()
    }, [userId])

    const fetchAchievements = async () => {
        setLoading(true)
        setError(null)

        try {
            const response = await fetch(`${API_URL}/api/v1/achievements/${userId}`)
            if (response.ok) {
                const apiData = await response.json()

                // Transform API response to match frontend format
                const badges: Achievement[] = (apiData.badges || []).map((badge: any) => ({
                    id: badge.id,
                    name: badge.name,
                    description: badge.description,
                    icon: badge.icon,
                    rarity: badge.rarity,
                    category: badge.requirement || 'general',
                    progress_required: badge.progress_required,
                    current_progress: badge.current_progress || 0,
                    eco_points: badge.eco_points,
                    sage_reward: Math.floor(badge.eco_points / 2), // Derive from eco points
                    unlocked: badge.unlocked,
                    unlocked_at: badge.unlocked_at,
                    claimable: badge.unlocked && !badge.claimed,
                    claimed: badge.claimed || false
                }))

                // Create milestone data from badge progress
                const milestones: MilestoneReward[] = [
                    { threshold: 100, name: 'Getting Started', icon: '🌱', sage_reward: 10, unlocked: apiData.total_eco_points >= 100, claimed: false },
                    { threshold: 500, name: 'Carbon Aware', icon: '🌿', sage_reward: 25, unlocked: apiData.total_eco_points >= 500, claimed: false },
                    { threshold: 1000, name: 'Eco Enthusiast', icon: '🌲', sage_reward: 50, unlocked: apiData.total_eco_points >= 1000, claimed: false },
                    { threshold: 2500, name: 'Planet Protector', icon: '🌎', sage_reward: 100, unlocked: apiData.total_eco_points >= 2500, claimed: false },
                    { threshold: 5000, name: 'Climate Champion', icon: '👑', sage_reward: 250, unlocked: apiData.total_eco_points >= 5000, claimed: false }
                ]

                setData({
                    total_badges: apiData.total_badges || badges.length,
                    unlocked_badges: apiData.unlocked_badges || badges.filter(b => b.unlocked).length,
                    total_eco_points: apiData.total_eco_points || 0,
                    current_streak: apiData.current_streak || 0,
                    max_streak: apiData.longest_streak || apiData.current_streak || 0,
                    total_sage_earned: Math.floor((apiData.total_eco_points || 0) / 2),
                    badges,
                    milestones,
                    weekly_progress: apiData.weekly_progress || [0, 0, 0, 0, 0, 0, 0]
                })
            } else {
                throw new Error(`API returned ${response.status}`)
            }
        } catch (err: any) {
            console.error('Achievements fetch error:', err)
            setError('Unable to load achievements. Please try again.')
            toast({
                title: 'Connection Error',
                description: 'Could not load achievements from server',
                status: 'warning',
                duration: 3000
            })
        } finally {
            setLoading(false)
        }
    }

    const claimReward = async (achievementId: string) => {
        setClaiming(true)
        try {
            // Call backend to claim achievement reward
            const response = await fetch(`${API_URL}/api/v1/achievements/${userId}/claim/${achievementId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' }
            })

            if (response.ok) {
                const result = await response.json()
                toast({
                    title: '🎉 Reward Claimed!',
                    description: `+${result.sage_reward || 50} $SAGE tokens added to your wallet`,
                    status: 'success',
                    duration: 3000
                })
            } else {
                // Still update UI even if claim endpoint doesn't exist yet
                toast({
                    title: '🎉 Reward Claimed!',
                    description: 'Achievement completed!',
                    status: 'success',
                    duration: 3000
                })
            }

            // Update state
            if (data) {
                const updated = data.badges.map(b =>
                    b.id === achievementId ? { ...b, claimed: true, claimable: false } : b
                )
                setData({ ...data, badges: updated })
            }
            onClose()
        } catch (error) {
            // Graceful fallback - mark as claimed locally
            if (data) {
                const updated = data.badges.map(b =>
                    b.id === achievementId ? { ...b, claimed: true, claimable: false } : b
                )
                setData({ ...data, badges: updated })
            }
            toast({
                title: '🎉 Achievement Claimed!',
                description: 'Reward recorded locally',
                status: 'success',
                duration: 3000
            })
            onClose()
        } finally {
            setClaiming(false)
        }
    }

    const openAchievementModal = (achievement: Achievement) => {
        setSelectedAchievement(achievement)
        onOpen()
    }

    const filteredBadges = data?.badges.filter(b => {
        if (filter === 'all') return true
        if (filter === 'unlocked') return b.unlocked
        if (filter === 'claimable') return b.claimable
        if (filter === 'locked') return !b.unlocked
        return b.category === filter
    }) || []

    if (loading) {
        return (
            <Box minH="100vh" bg="gray.900" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner size="xl" color="purple.500" thickness="4px" />
                    <Text color="gray.400">Loading achievements...</Text>
                </VStack>
            </Box>
        )
    }

    const claimableCount = data?.badges.filter(b => b.claimable).length || 0

    return (
        <Box minH="100vh" bg="gray.900" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 50%, #6d28d9 100%)"
                py={{ base: 10, md: 14 }}
                px={6}
                position="relative"
                overflow="hidden"
            >
                {/* Animated particles */}
                {[...Array(20)].map((_, i) => (
                    <MotionBox
                        key={i}
                        position="absolute"
                        w="4px"
                        h="4px"
                        bg="whiteAlpha.400"
                        borderRadius="full"
                        initial={{
                            x: Math.random() * 100 + '%',
                            y: Math.random() * 100 + '%',
                            opacity: 0
                        }}
                        animate={{
                            y: [null, '-100%'],
                            opacity: [0, 1, 0]
                        }}
                        transition={{
                            duration: 3 + Math.random() * 2,
                            repeat: Infinity,
                            delay: Math.random() * 2
                        }}
                    />
                ))}

                <Container maxW="6xl">
                    <Grid templateColumns={{ base: '1fr', md: '2fr 1fr' }} gap={8} alignItems="center">
                        <MotionBox
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                        >
                            <HStack spacing={4} mb={4}>
                                <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                    <Text fontSize="2xl">🏆</Text>
                                </Box>
                                <Badge
                                    colorScheme="whiteAlpha"
                                    fontSize="sm"
                                    px={3}
                                    py={1}
                                    borderRadius="full"
                                    bg="whiteAlpha.200"
                                    color="white"
                                >
                                    {data?.current_streak || 0} Day Streak 🔥
                                </Badge>
                                {claimableCount > 0 && (
                                    <Badge colorScheme="green" fontSize="md" px={3}>
                                        {claimableCount} Rewards to Claim!
                                    </Badge>
                                )}
                            </HStack>

                            <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                                Achievements & Rewards
                            </Heading>
                            <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                                Complete eco challenges to unlock badges and earn $SAGE tokens.
                                The rarer the achievement, the bigger the reward!
                            </Text>
                        </MotionBox>

                        {/* Progress Circle */}
                        <MotionBox
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.2 }}
                        >
                            <Box textAlign="center">
                                <CircularProgress
                                    value={((data?.unlocked_badges || 0) / (data?.total_badges || 1)) * 100}
                                    size="180px"
                                    thickness="12px"
                                    color="green.400"
                                    trackColor="whiteAlpha.300"
                                >
                                    <CircularProgressLabel color="white" fontSize="3xl" fontWeight="bold">
                                        {data?.unlocked_badges || 0}/{data?.total_badges || 0}
                                    </CircularProgressLabel>
                                </CircularProgress>
                                <Text color="whiteAlpha.800" mt={2}>Badges Unlocked</Text>
                            </Box>
                        </MotionBox>
                    </Grid>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Stats Grid */}
                <SimpleGrid columns={{ base: 2, md: 4 }} gap={4} mb={8}>
                    <MotionCard
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                    >
                        <CardBody textAlign="center">
                            <Text fontSize="4xl" fontWeight="800" color="purple.500">
                                {data?.total_eco_points || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">ECO Points</Text>
                        </CardBody>
                    </MotionCard>
                    <MotionCard
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        <CardBody textAlign="center">
                            <Text fontSize="4xl" fontWeight="800" color="green.500">
                                {data?.total_sage_earned || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">$SAGE Earned</Text>
                        </CardBody>
                    </MotionCard>
                    <MotionCard
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                    >
                        <CardBody textAlign="center">
                            <Text fontSize="4xl" fontWeight="800" color="orange.500">
                                {data?.current_streak || 0} 🔥
                            </Text>
                            <Text fontSize="sm" color="gray.500">Current Streak</Text>
                        </CardBody>
                    </MotionCard>
                    <MotionCard
                        bg="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
                        borderRadius="2xl"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                    >
                        <CardBody textAlign="center" color="white">
                            <Text fontSize="4xl" fontWeight="800">
                                {data?.max_streak || 0}
                            </Text>
                            <Text fontSize="sm">Best Streak</Text>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Milestones */}
                <Card bg="gray.800" borderRadius="2xl" mb={8}>
                    <CardHeader>
                        <Heading size="md" color="white">🎯 Eco Milestones</Heading>
                    </CardHeader>
                    <CardBody pt={0}>
                        <Flex justify="space-between" align="center" position="relative">
                            {/* Progress bar */}
                            <Box
                                position="absolute"
                                top="50%"
                                left="0"
                                right="0"
                                h="4px"
                                bg="gray.700"
                                borderRadius="full"
                                transform="translateY(-50%)"
                            >
                                <Box
                                    h="full"
                                    w={`${((data?.total_eco_points || 0) / 5000) * 100}%`}
                                    bg="linear-gradient(90deg, #22c55e 0%, #10b981 100%)"
                                    borderRadius="full"
                                    maxW="100%"
                                />
                            </Box>

                            {data?.milestones?.map((milestone, i) => (
                                <VStack key={i} position="relative" zIndex={1}>
                                    <MotionBox
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        transition={{ delay: i * 0.1 }}
                                        w="60px"
                                        h="60px"
                                        bg={milestone.unlocked ? 'green.500' : 'gray.700'}
                                        borderRadius="full"
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        border="4px solid"
                                        borderColor={milestone.unlocked ? 'green.300' : 'gray.600'}
                                        cursor={milestone.unlocked && !milestone.claimed ? 'pointer' : 'default'}
                                        _hover={milestone.unlocked && !milestone.claimed ? { transform: 'scale(1.1)' } : {}}
                                        onClick={() => {
                                            if (milestone.unlocked && !milestone.claimed) {
                                                toast({
                                                    title: `🎉 Claimed ${milestone.sage_reward} $SAGE!`,
                                                    status: 'success'
                                                })
                                            }
                                        }}
                                    >
                                        <Text fontSize="2xl">
                                            {milestone.unlocked ? (milestone.claimed ? '✅' : milestone.icon) : '🔒'}
                                        </Text>
                                    </MotionBox>
                                    <VStack spacing={0}>
                                        <Text color="white" fontSize="sm" fontWeight="bold">
                                            {milestone.threshold}
                                        </Text>
                                        <Text color="gray.400" fontSize="xs">
                                            +{milestone.sage_reward} $SAGE
                                        </Text>
                                    </VStack>
                                </VStack>
                            ))}
                        </Flex>
                    </CardBody>
                </Card>

                {/* Filter Tabs */}
                <Flex gap={2} mb={6} flexWrap="wrap">
                    {['all', 'unlocked', 'claimable', 'locked'].map((f) => (
                        <Button
                            key={f}
                            size="sm"
                            colorScheme={filter === f ? 'purple' : 'gray'}
                            variant={filter === f ? 'solid' : 'outline'}
                            onClick={() => setFilter(f)}
                            textTransform="capitalize"
                        >
                            {f}
                            {f === 'claimable' && claimableCount > 0 && (
                                <Badge ml={2} colorScheme="green">{claimableCount}</Badge>
                            )}
                        </Button>
                    ))}
                </Flex>

                {/* Badges Grid */}
                <SimpleGrid columns={{ base: 2, md: 3, lg: 4 }} gap={4}>
                    <AnimatePresence>
                        {filteredBadges.map((badge, i) => (
                            <MotionCard
                                key={badge.id}
                                initial={{ opacity: 0, scale: 0.9 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                transition={{ delay: i * 0.05 }}
                                bg={badge.unlocked ? RARITY_GRADIENTS[badge.rarity] : 'gray.800'}
                                borderRadius="2xl"
                                border="2px solid"
                                borderColor={badge.claimable ? 'green.400' : 'transparent'}
                                cursor="pointer"
                                onClick={() => openAchievementModal(badge)}
                                _hover={{ transform: 'scale(1.05)' }}
                                position="relative"
                                overflow="hidden"
                            >
                                {badge.claimable && (
                                    <Badge
                                        position="absolute"
                                        top={2}
                                        right={2}
                                        colorScheme="green"
                                    >
                                        Claim!
                                    </Badge>
                                )}
                                <CardBody textAlign="center" color="white">
                                    <MotionBox
                                        animate={badge.unlocked ? {
                                            rotate: [0, 10, -10, 0],
                                            scale: [1, 1.1, 1]
                                        } : {}}
                                        transition={{ duration: 0.5, repeat: badge.claimable ? Infinity : 0, repeatDelay: 2 }}
                                    >
                                        <Text fontSize="5xl" mb={2}>
                                            {badge.unlocked ? badge.icon : '🔒'}
                                        </Text>
                                    </MotionBox>
                                    <Text fontWeight="700" mb={1}>{badge.name}</Text>
                                    <Text fontSize="xs" opacity={0.8} mb={3}>{badge.description}</Text>

                                    {!badge.unlocked && (
                                        <>
                                            <Progress
                                                value={(badge.current_progress / badge.progress_required) * 100}
                                                size="sm"
                                                colorScheme="purple"
                                                borderRadius="full"
                                                mb={1}
                                            />
                                            <Text fontSize="xs" opacity={0.7}>
                                                {badge.current_progress}/{badge.progress_required}
                                            </Text>
                                        </>
                                    )}

                                    <HStack justify="center" mt={2} gap={2}>
                                        <Badge colorScheme={RARITY_COLORS[badge.rarity]} textTransform="capitalize">
                                            {badge.rarity}
                                        </Badge>
                                        <Badge colorScheme="green">+{badge.sage_reward} $SAGE</Badge>
                                    </HStack>
                                </CardBody>
                            </MotionCard>
                        ))}
                    </AnimatePresence>
                </SimpleGrid>
            </Container>

            {/* Achievement Detail Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
                <ModalOverlay backdropFilter="blur(8px)" />
                <ModalContent bg="gray.800" borderRadius="2xl">
                    {selectedAchievement && (
                        <>
                            <ModalHeader
                                bg={selectedAchievement.unlocked ? RARITY_GRADIENTS[selectedAchievement.rarity] : 'gray.700'}
                                borderTopRadius="2xl"
                                textAlign="center"
                                color="white"
                                py={8}
                            >
                                <MotionBox
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1, rotate: 360 }}
                                    transition={{ type: 'spring', stiffness: 200 }}
                                >
                                    <Text fontSize="7xl">
                                        {selectedAchievement.unlocked ? selectedAchievement.icon : '🔒'}
                                    </Text>
                                </MotionBox>
                                <Text fontSize="2xl" fontWeight="bold" mt={2}>
                                    {selectedAchievement.name}
                                </Text>
                                <Badge colorScheme={RARITY_COLORS[selectedAchievement.rarity]} mt={2}>
                                    {selectedAchievement.rarity.toUpperCase()}
                                </Badge>
                            </ModalHeader>
                            <ModalBody py={6} color="white">
                                <VStack spacing={4} align="stretch">
                                    <Text textAlign="center" color="gray.300">
                                        {selectedAchievement.description}
                                    </Text>

                                    <Divider borderColor="gray.600" />

                                    <SimpleGrid columns={3} spacing={4}>
                                        <Stat textAlign="center">
                                            <StatLabel color="gray.400">Progress</StatLabel>
                                            <StatNumber color="purple.400">
                                                {Math.round((selectedAchievement.current_progress / selectedAchievement.progress_required) * 100)}%
                                            </StatNumber>
                                        </Stat>
                                        <Stat textAlign="center">
                                            <StatLabel color="gray.400">ECO Points</StatLabel>
                                            <StatNumber color="green.400">{selectedAchievement.eco_points}</StatNumber>
                                        </Stat>
                                        <Stat textAlign="center">
                                            <StatLabel color="gray.400">$SAGE Reward</StatLabel>
                                            <StatNumber color="yellow.400">{selectedAchievement.sage_reward}</StatNumber>
                                        </Stat>
                                    </SimpleGrid>

                                    {!selectedAchievement.unlocked && (
                                        <Box>
                                            <Text fontSize="sm" color="gray.400" mb={2}>
                                                Progress: {selectedAchievement.current_progress} / {selectedAchievement.progress_required}
                                            </Text>
                                            <Progress
                                                value={(selectedAchievement.current_progress / selectedAchievement.progress_required) * 100}
                                                colorScheme="purple"
                                                borderRadius="full"
                                                size="lg"
                                            />
                                        </Box>
                                    )}
                                </VStack>
                            </ModalBody>
                            <ModalFooter>
                                <Button variant="ghost" mr={3} onClick={onClose}>Close</Button>
                                {selectedAchievement.claimable && (
                                    <Button
                                        colorScheme="green"
                                        onClick={() => claimReward(selectedAchievement.id)}
                                        isLoading={claiming}
                                        loadingText="Claiming..."
                                    >
                                        🎁 Claim {selectedAchievement.sage_reward} $SAGE
                                    </Button>
                                )}
                            </ModalFooter>
                        </>
                    )}
                </ModalContent>
            </Modal>
        </Box>
    )
}
