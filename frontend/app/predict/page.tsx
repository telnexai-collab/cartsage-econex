'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Flex,
    Heading,
    Text,
    VStack,
    HStack,
    Grid,
    Card,
    CardBody,
    CardHeader,
    Button,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Badge,
    Progress,
    NumberInput,
    NumberInputField,
    NumberInputStepper,
    NumberIncrementStepper,
    NumberDecrementStepper,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    useToast,
    Spinner,
    Avatar,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionCard = motion.create(Card)

export default function PredictPage() {
    const toast = useToast()
    const [loading, setLoading] = useState(false)
    const [predictedCO2, setPredictedCO2] = useState(20)
    const [stakeTokens, setStakeTokens] = useState(50)
    const [activePrediction, setActivePrediction] = useState<any>(null)
    const [stats, setStats] = useState<any>(null)
    const [leaderboard, setLeaderboard] = useState<any[]>([])

    useEffect(() => {
        fetchData()
    }, [])

    const fetchData = async () => {
        // Demo data
        setStats({
            total_predictions: 8,
            avg_accuracy: 78.5,
            best_accuracy: 96.2,
            total_tokens_earned: 485,
            current_streak: 3,
            rank: 42,
            percentile: 85
        })

        setLeaderboard([
            { rank: 1, username: 'EcoChampion', avg_accuracy: 94.5, predictions: 12, total_earned: 580, badges: ['🎯 Precision Master'] },
            { rank: 2, username: 'GreenMaster', avg_accuracy: 91.2, predictions: 8, total_earned: 420, badges: ['⭐ Accuracy Elite'] },
            { rank: 3, username: 'CarbonPro', avg_accuracy: 88.7, predictions: 15, total_earned: 650, badges: ['🔥 Sharp Predictor'] },
            { rank: 4, username: 'EcoWarrior', avg_accuracy: 85.3, predictions: 6, total_earned: 280, badges: [] },
            { rank: 5, username: 'SustainHero', avg_accuracy: 82.1, predictions: 10, total_earned: 350, badges: [] },
        ])
    }

    const handleCreatePrediction = async () => {
        setLoading(true)
        try {
            await new Promise(r => setTimeout(r, 1000))

            const potentialReward = (25 + stakeTokens * 2) * 3

            setActivePrediction({
                prediction_id: 'PRED-' + Math.random().toString(36).substr(2, 6).toUpperCase(),
                predicted_co2: predictedCO2,
                stake_tokens: stakeTokens,
                potential_reward: potentialReward,
                days_remaining: 7
            })

            toast({
                title: '🎯 Prediction Created!',
                description: `You predicted ${predictedCO2} kg CO₂ for this week. Good luck!`,
                status: 'success',
                duration: 5000
            })
        } catch (err) {
            toast({ title: 'Error creating prediction', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    const potentialReward = (25 + stakeTokens * 2) * 3

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Box>
                    <Heading size="xl" mb={2}>
                        🎯 Predict-to-Earn
                    </Heading>
                    <Text color="gray.600" fontSize="lg">
                        Predict your weekly carbon footprint and earn 2x tokens if you're accurate!
                    </Text>
                </Box>

                {/* Stats Cards */}
                <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} bg="white" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel>Your Predictions</StatLabel>
                                <StatNumber>{stats?.total_predictions || 0}</StatNumber>
                                <StatHelpText>Total</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} bg="white" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel>Avg Accuracy</StatLabel>
                                <StatNumber color="green.500">{stats?.avg_accuracy || 0}%</StatNumber>
                                <StatHelpText>Best: {stats?.best_accuracy || 0}%</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} bg="white" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel>Tokens Earned</StatLabel>
                                <StatNumber color="purple.500">{stats?.total_tokens_earned || 0}</StatNumber>
                                <StatHelpText>🔥 {stats?.current_streak || 0} streak</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} bg="linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)" color="white" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="whiteAlpha.800">Your Rank</StatLabel>
                                <StatNumber>#{stats?.rank || '-'}</StatNumber>
                                <StatHelpText color="whiteAlpha.800">Top {100 - (stats?.percentile || 0)}%</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </Grid>

                <Grid templateColumns="1fr 1fr" gap={8}>
                    {/* Create Prediction */}
                    <Card bg="white" borderRadius="xl">
                        <CardHeader>
                            <Heading size="md">Create Weekly Prediction</Heading>
                        </CardHeader>
                        <CardBody>
                            {activePrediction ? (
                                <VStack spacing={6} align="stretch">
                                    <Box p={6} bg="green.50" borderRadius="xl" border="2px" borderColor="green.200">
                                        <VStack spacing={4}>
                                            <Badge colorScheme="green" fontSize="lg" px={4} py={1}>
                                                Active Prediction
                                            </Badge>
                                            <Text fontSize="3xl" fontWeight="bold" color="green.600">
                                                {activePrediction.predicted_co2} kg CO₂
                                            </Text>
                                            <Text color="gray.600">
                                                Staked: {activePrediction.stake_tokens} tokens
                                            </Text>
                                            <HStack>
                                                <Text>⏰</Text>
                                                <Text fontWeight="medium">{activePrediction.days_remaining} days remaining</Text>
                                            </HStack>
                                            <Text fontSize="lg" color="purple.600" fontWeight="bold">
                                                Potential Reward: {activePrediction.potential_reward} tokens
                                            </Text>
                                        </VStack>
                                    </Box>
                                    <Text fontSize="sm" color="gray.500" textAlign="center">
                                        Scan your shopping receipts to track actual CO₂!
                                    </Text>
                                </VStack>
                            ) : (
                                <VStack spacing={6} align="stretch">
                                    <Box>
                                        <Text fontWeight="medium" mb={2}>Predicted CO₂ (kg) for this week:</Text>
                                        <HStack>
                                            <Slider value={predictedCO2} onChange={setPredictedCO2} min={5} max={100} step={1}>
                                                <SliderTrack bg="gray.100">
                                                    <SliderFilledTrack bg="green.400" />
                                                </SliderTrack>
                                                <SliderThumb boxSize={6} />
                                            </Slider>
                                            <Text fontWeight="bold" minW="60px" textAlign="right">{predictedCO2} kg</Text>
                                        </HStack>
                                    </Box>

                                    <Box>
                                        <Text fontWeight="medium" mb={2}>Stake Tokens (optional):</Text>
                                        <HStack>
                                            <Slider value={stakeTokens} onChange={setStakeTokens} min={0} max={200} step={10}>
                                                <SliderTrack bg="gray.100">
                                                    <SliderFilledTrack bg="purple.400" />
                                                </SliderTrack>
                                                <SliderThumb boxSize={6} />
                                            </Slider>
                                            <Text fontWeight="bold" minW="60px" textAlign="right">{stakeTokens}</Text>
                                        </HStack>
                                        <Text fontSize="sm" color="gray.500" mt={1}>
                                            Stake more to earn more! 2x stake if accurate.
                                        </Text>
                                    </Box>

                                    <Box p={4} bg="purple.50" borderRadius="lg">
                                        <HStack justify="space-between">
                                            <Text>Potential Reward:</Text>
                                            <Text fontSize="xl" fontWeight="bold" color="purple.600">
                                                Up to {potentialReward} tokens
                                            </Text>
                                        </HStack>
                                        <Text fontSize="xs" color="gray.500" mt={1}>
                                            Base: 25 + Stake bonus: {stakeTokens * 2} × Max multiplier: 3x
                                        </Text>
                                    </Box>

                                    <Button
                                        colorScheme="green"
                                        size="lg"
                                        onClick={handleCreatePrediction}
                                        isLoading={loading}
                                    >
                                        🎯 Create Prediction
                                    </Button>
                                </VStack>
                            )}
                        </CardBody>
                    </Card>

                    {/* Leaderboard */}
                    <Card bg="white" borderRadius="xl">
                        <CardHeader>
                            <Heading size="md">🏆 Prediction Leaderboard</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={3} align="stretch">
                                {leaderboard.map((entry, i) => (
                                    <HStack
                                        key={entry.rank}
                                        p={3}
                                        bg={i === 0 ? 'yellow.50' : 'gray.50'}
                                        borderRadius="lg"
                                        border="1px"
                                        borderColor={i === 0 ? 'yellow.200' : 'gray.100'}
                                    >
                                        <Text fontWeight="bold" color={i === 0 ? 'yellow.600' : i === 1 ? 'gray.500' : i === 2 ? 'orange.500' : 'gray.400'} w="30px">
                                            #{entry.rank}
                                        </Text>
                                        <Avatar size="sm" name={entry.username} bg="green.400" color="white" />
                                        <VStack align="start" spacing={0} flex={1}>
                                            <HStack>
                                                <Text fontWeight="medium" fontSize="sm">{entry.username}</Text>
                                                {entry.badges.map((badge: string) => (
                                                    <Badge key={badge} colorScheme="purple" fontSize="xs">{badge}</Badge>
                                                ))}
                                            </HStack>
                                            <Text fontSize="xs" color="gray.500">{entry.predictions} predictions</Text>
                                        </VStack>
                                        <VStack align="end" spacing={0}>
                                            <Text fontWeight="bold" color="green.600" fontSize="sm">
                                                {entry.avg_accuracy}%
                                            </Text>
                                            <Text fontSize="xs" color="gray.400">
                                                {entry.total_earned} tokens
                                            </Text>
                                        </VStack>
                                    </HStack>
                                ))}
                            </VStack>
                        </CardBody>
                    </Card>
                </Grid>

                {/* How it works */}
                <Card bg="white" borderRadius="xl">
                    <CardBody>
                        <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                            <VStack textAlign="center">
                                <Box fontSize="3xl">🎯</Box>
                                <Text fontWeight="bold">1. Predict</Text>
                                <Text fontSize="sm" color="gray.500">
                                    Estimate your weekly CO₂ from shopping
                                </Text>
                            </VStack>
                            <VStack textAlign="center">
                                <Box fontSize="3xl">💎</Box>
                                <Text fontWeight="bold">2. Stake (Optional)</Text>
                                <Text fontSize="sm" color="gray.500">
                                    Stake tokens for higher potential rewards
                                </Text>
                            </VStack>
                            <VStack textAlign="center">
                                <Box fontSize="3xl">📱</Box>
                                <Text fontWeight="bold">3. Shop & Scan</Text>
                                <Text fontSize="sm" color="gray.500">
                                    Scan your receipts throughout the week
                                </Text>
                            </VStack>
                            <VStack textAlign="center">
                                <Box fontSize="3xl">🏆</Box>
                                <Text fontWeight="bold">4. Earn Rewards</Text>
                                <Text fontSize="sm" color="gray.500">
                                    Get 2-3x tokens if your prediction is accurate!
                                </Text>
                            </VStack>
                        </Grid>
                    </CardBody>
                </Card>
            </VStack>
        </Box>
    )
}
