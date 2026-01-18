'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Heading,
    Text,
    Card,
    CardBody,
    CardHeader,
    Button,
    Badge,
    SimpleGrid,
    Progress,
    Spinner,
    Alert,
    AlertIcon,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    CircularProgress,
    CircularProgressLabel,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Divider,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface CategoryBreakdown {
    carbon_kg: number
    percentage: number
    trend: string
    insight: string
    order_count?: number
}

interface Observation {
    type: string
    icon: string
    title: string
    description: string
    action: string
}

interface InsightsData {
    user_id: string
    period: string
    generated_at: string
    data_source: string
    receipts_analyzed: number
    summary: {
        total_carbon_kg: number
        vs_last_period: number
        trend: string
        eco_score: number
    }
    category_breakdown: {
        food_delivery: CategoryBreakdown
        grocery: CategoryBreakdown
        transport: CategoryBreakdown
        other: CategoryBreakdown
    }
    ai_observations: Observation[]
    top_carbon_sources: Array<{ name: string; carbon_kg: number; orders?: number; trips?: number }>
    prediction_next_week: {
        predicted_carbon_kg: number
        confidence: number
        factors: string[]
    }
    goals: {
        weekly_target_kg: number
        current_progress: number
        days_on_track: number
        suggested_actions: string[]
    }
}

interface ForecastData {
    forecast: {
        daily_forecast: number[]
        weekly_totals: number[]
        total_predicted_kg: number
        trend: string
        seasonal_pattern: {
            peak_day: string
            trough_day: string
        }
    }
    analysis: {
        forecast_vs_historical: number
        best_day: string
        worst_day: string
    }
    confidence: number
}

interface PersonaData {
    persona: {
        name: string
        emoji: string
        description: string
        color: string
        tips: string[]
        confidence: number
    }
    growth_path: {
        current_level: string
        next_level: string
        requirements: string[]
        progress: number
    }
}

export default function InsightsPage() {
    const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly')
    const [insights, setInsights] = useState<InsightsData | null>(null)
    const [forecast, setForecast] = useState<ForecastData | null>(null)
    const [persona, setPersona] = useState<PersonaData | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    const userId = typeof window !== 'undefined'
        ? localStorage.getItem('user_id') || 'demo-user'
        : 'demo-user'

    useEffect(() => {
        fetchAllData()
    }, [period])

    const fetchAllData = async () => {
        setLoading(true)
        setError(null)

        try {
            // Fetch insights, forecast, and persona in parallel
            const [insightsRes, forecastRes, personaRes] = await Promise.all([
                fetch(`${API_URL}/api/v1/ml/insights/${userId}?period=${period}`),
                fetch(`${API_URL}/api/v1/ml/forecast/${userId}?days=30`),
                fetch(`${API_URL}/api/v1/ml/segment/${userId}`)
            ])

            if (insightsRes.ok) {
                const insightsData = await insightsRes.json()
                setInsights(insightsData)
            }

            if (forecastRes.ok) {
                const forecastData = await forecastRes.json()
                setForecast(forecastData)
            }

            if (personaRes.ok) {
                const personaData = await personaRes.json()
                setPersona(personaData)
            }
        } catch (err) {
            setError('Could not load insights. Please try again.')
            console.error('Insights fetch error:', err)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack spacing={4}>
                    <Spinner size="xl" color="green.500" thickness="4px" />
                    <Text color="gray.600">Analyzing your carbon data...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" p={6}>
            <VStack spacing={6} maxW="1200px" mx="auto">
                {/* Header */}
                <HStack w="full" justify="space-between" align="start">
                    <VStack align="start" spacing={1}>
                        <Heading color="gray.800" size="xl">🧠 AI-Powered Insights</Heading>
                        <Text color="gray.600">
                            {insights?.data_source === 'real'
                                ? `Based on ${insights.receipts_analyzed} scanned receipts`
                                : 'Scan receipts to unlock personalized insights'}
                        </Text>
                    </VStack>

                    <HStack>
                        <Button
                            size="sm"
                            variant={period === 'weekly' ? 'solid' : 'outline'}
                            colorScheme="green"
                            onClick={() => setPeriod('weekly')}
                        >
                            Weekly
                        </Button>
                        <Button
                            size="sm"
                            variant={period === 'monthly' ? 'solid' : 'outline'}
                            colorScheme="green"
                            onClick={() => setPeriod('monthly')}
                        >
                            Monthly
                        </Button>
                    </HStack>
                </HStack>

                {error && (
                    <Alert status="error" borderRadius="xl">
                        <AlertIcon />
                        {error}
                    </Alert>
                )}

                {/* Main Stats */}
                {insights && (
                    <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4} w="full">
                        <MotionCard
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="linear-gradient(135deg, rgba(74,222,128,0.15) 0%, rgba(34,197,94,0.1) 100%)"
                            borderRadius="xl"
                            border="1px solid"
                            borderColor="green.500"
                        >
                            <CardBody>
                                <Stat>
                                    <StatLabel color="gray.600">Total Carbon</StatLabel>
                                    <StatNumber color="gray.800" fontSize="3xl">
                                        {insights.summary.total_carbon_kg} kg
                                    </StatNumber>
                                    <StatHelpText color={insights.summary.vs_last_period < 0 ? "green.400" : "red.400"}>
                                        <StatArrow type={insights.summary.vs_last_period < 0 ? "decrease" : "increase"} />
                                        {Math.abs(insights.summary.vs_last_period)}% vs avg
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </MotionCard>

                        <MotionCard
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="white"
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <CardBody>
                                <Stat>
                                    <StatLabel color="gray.600">Eco Score</StatLabel>
                                    <StatNumber color="green.500" fontSize="3xl">
                                        {insights.summary.eco_score}/100
                                    </StatNumber>
                                    <StatHelpText color="gray.500">
                                        {insights.summary.eco_score > 70 ? "Great job!" : "Room to improve"}
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </MotionCard>

                        <MotionCard
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="white"
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <CardBody>
                                <Stat>
                                    <StatLabel color="gray.600">Trend</StatLabel>
                                    <StatNumber color="gray.800" fontSize="xl" textTransform="capitalize">
                                        {insights.summary.trend === 'improving' ? '📈' : insights.summary.trend === 'stable' ? '→' : '📉'} {insights.summary.trend}
                                    </StatNumber>
                                    <StatHelpText color="gray.500">
                                        {insights.goals.days_on_track}/7 days on track
                                    </StatHelpText>
                                </Stat>
                            </CardBody>
                        </MotionCard>

                        <MotionCard
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="white"
                            borderRadius="xl"
                            boxShadow="sm"
                        >
                            <CardBody>
                                <Stat>
                                    <StatLabel color="gray.600">Goal Progress</StatLabel>
                                    <StatNumber color="gray.800" fontSize="3xl">
                                        {insights.goals.current_progress}%
                                    </StatNumber>
                                    <Progress
                                        value={insights.goals.current_progress}
                                        size="sm"
                                        colorScheme="green"
                                        borderRadius="full"
                                        mt={2}
                                    />
                                </Stat>
                            </CardBody>
                        </MotionCard>
                    </SimpleGrid>
                )}

                {/* AI Observations */}
                {insights && insights.ai_observations.length > 0 && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                        w="full"
                    >
                        <CardHeader pb={0}>
                            <Heading size="md" color="gray.800">💡 AI Observations</Heading>
                        </CardHeader>
                        <CardBody>
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                {insights.ai_observations.map((obs, idx) => (
                                    <Box
                                        key={idx}
                                        p={4}
                                        bg={obs.type === 'achievement' ? 'rgba(74,222,128,0.1)' : 'rgba(255,255,255,0.05)'}
                                        borderRadius="xl"
                                        border="1px solid"
                                        borderColor={obs.type === 'achievement' ? 'green.500' : 'gray.700'}
                                    >
                                        <HStack mb={2}>
                                            <Text fontSize="xl">{obs.icon}</Text>
                                            <Text color="gray.800" fontWeight="bold" fontSize="sm">{obs.title}</Text>
                                        </HStack>
                                        <Text color="gray.600" fontSize="sm" mb={2}>
                                            {obs.description}
                                        </Text>
                                        <Button size="xs" colorScheme="green" variant="outline">
                                            {obs.action}
                                        </Button>
                                    </Box>
                                ))}
                            </SimpleGrid>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Category Breakdown */}
                {insights && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                        w="full"
                    >
                        <CardHeader pb={0}>
                            <Heading size="md" color="gray.800">📊 Carbon by Category</Heading>
                        </CardHeader>
                        <CardBody>
                            <SimpleGrid columns={{ base: 1, md: 4 }} spacing={4}>
                                {Object.entries(insights.category_breakdown).map(([cat, data]) => (
                                    <Box
                                        key={cat}
                                        p={4}
                                        bg="gray.50"
                                        borderRadius="xl"
                                    >
                                        <HStack justify="space-between" mb={2}>
                                            <Text color="gray.800" fontWeight="bold" textTransform="capitalize">
                                                {cat === 'food_delivery' ? '🍔 Food Delivery' :
                                                    cat === 'grocery' ? '🛒 Grocery' :
                                                        cat === 'transport' ? '🚗 Transport' : '📦 Other'}
                                            </Text>
                                            <Badge colorScheme={data.trend.includes('↓') ? 'green' : data.trend.includes('↑') ? 'red' : 'gray'}>
                                                {data.trend}
                                            </Badge>
                                        </HStack>
                                        <Text color="green.600" fontSize="2xl" fontWeight="bold">
                                            {data.carbon_kg} kg
                                        </Text>
                                        <Progress
                                            value={data.percentage}
                                            size="sm"
                                            colorScheme="green"
                                            borderRadius="full"
                                            my={2}
                                        />
                                        <Text color="gray.500" fontSize="xs">
                                            {data.insight}
                                        </Text>
                                        {data.order_count !== undefined && (
                                            <Text color="gray.600" fontSize="xs" mt={1}>
                                                {data.order_count} orders
                                            </Text>
                                        )}
                                    </Box>
                                ))}
                            </SimpleGrid>
                        </CardBody>
                    </MotionCard>
                )}

                {/* 7-Day Forecast */}
                {forecast && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                        w="full"
                    >
                        <CardHeader pb={0}>
                            <HStack justify="space-between">
                                <Heading size="md" color="gray.800">📈 7-Day Forecast</Heading>
                                <Badge colorScheme="blue">{Math.round(forecast.confidence * 100)}% confidence</Badge>
                            </HStack>
                        </CardHeader>
                        <CardBody>
                            <HStack spacing={4} overflowX="auto" pb={2}>
                                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, idx) => {
                                    const value = forecast.forecast.daily_forecast[idx] || 0
                                    const maxValue = Math.max(...forecast.forecast.daily_forecast)
                                    const height = maxValue > 0 ? (value / maxValue) * 100 : 50

                                    return (
                                        <VStack key={day} spacing={2}>
                                            <Box
                                                w="40px"
                                                h="100px"
                                                bg="gray.100"
                                                borderRadius="lg"
                                                position="relative"
                                                overflow="hidden"
                                            >
                                                <Box
                                                    position="absolute"
                                                    bottom={0}
                                                    w="full"
                                                    h={`${height}%`}
                                                    bg={day === forecast.analysis.worst_day?.slice(0, 3) ? 'red.500' :
                                                        day === forecast.analysis.best_day?.slice(0, 3) ? 'green.500' : 'green.400'}
                                                    borderRadius="lg"
                                                />
                                            </Box>
                                            <Text color="gray.600" fontSize="xs">{day}</Text>
                                            <Text color="gray.800" fontSize="xs" fontWeight="bold">{value.toFixed(1)}</Text>
                                        </VStack>
                                    )
                                })}
                            </HStack>
                            <Divider my={4} borderColor="gray.700" />
                            <HStack spacing={6}>
                                <VStack align="start">
                                    <Text color="gray.500" fontSize="xs">Best Day</Text>
                                    <Text color="green.400" fontWeight="bold">{forecast.analysis.best_day}</Text>
                                </VStack>
                                <VStack align="start">
                                    <Text color="gray.500" fontSize="xs">Focus Day</Text>
                                    <Text color="orange.400" fontWeight="bold">{forecast.analysis.worst_day}</Text>
                                </VStack>
                                <VStack align="start">
                                    <Text color="gray.600" fontSize="xs">Trend</Text>
                                    <Text color="gray.800" fontWeight="bold" textTransform="capitalize">{forecast.forecast.trend}</Text>
                                </VStack>
                            </HStack>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Your Carbon Persona */}
                {persona && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                        w="full"
                    >
                        <CardHeader pb={0}>
                            <Heading size="md" color="gray.800">🎭 Your Carbon Persona</Heading>
                        </CardHeader>
                        <CardBody>
                            <HStack spacing={6} align="start">
                                <VStack>
                                    <Text fontSize="6xl">{persona.persona.emoji}</Text>
                                    <Text color="gray.800" fontWeight="bold" fontSize="lg">{persona.persona.name}</Text>
                                    <Badge colorScheme="green">{Math.round(persona.persona.confidence * 100)}% match</Badge>
                                </VStack>
                                <VStack align="start" spacing={4} flex={1}>
                                    <Text color="gray.600">{persona.persona.description}</Text>
                                    <Divider borderColor="gray.200" />
                                    <Text color="gray.600" fontSize="sm" fontWeight="bold">Tips for you:</Text>
                                    {persona.persona.tips.map((tip, idx) => (
                                        <HStack key={idx}>
                                            <Text color="green.500">•</Text>
                                            <Text color="gray.700" fontSize="sm">{tip}</Text>
                                        </HStack>
                                    ))}
                                </VStack>
                                <VStack align="start" spacing={2} minW="200px">
                                    <Text color="gray.600" fontSize="sm">Growth Path</Text>
                                    <Text color="gray.800" fontWeight="bold">{persona.growth_path.current_level}</Text>
                                    <Text color="gray.500" fontSize="xs">→ {persona.growth_path.next_level}</Text>
                                    <Progress
                                        value={persona.growth_path.progress}
                                        size="sm"
                                        colorScheme="green"
                                        w="full"
                                        borderRadius="full"
                                    />
                                    <Text color="gray.600" fontSize="xs">{persona.growth_path.progress}% complete</Text>
                                </VStack>
                            </HStack>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Next Week Prediction */}
                {insights && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                        w="full"
                    >
                        <CardBody>
                            <HStack justify="space-between">
                                <VStack align="start">
                                    <Text color="gray.600" fontSize="sm">Predicted Next Week</Text>
                                    <HStack>
                                        <Text color="gray.800" fontSize="3xl" fontWeight="bold">
                                            {insights.prediction_next_week.predicted_carbon_kg} kg
                                        </Text>
                                        <Badge colorScheme="blue">
                                            {Math.round(insights.prediction_next_week.confidence * 100)}% confidence
                                        </Badge>
                                    </HStack>
                                </VStack>
                                <VStack align="end">
                                    <Text color="gray.500" fontSize="xs">Based on:</Text>
                                    {insights.prediction_next_week.factors.map((f, i) => (
                                        <Text key={i} color="gray.600" fontSize="xs">{f}</Text>
                                    ))}
                                </VStack>
                            </HStack>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Footer */}
                <Text color="gray.600" fontSize="xs" textAlign="center">
                    Powered by AI • Data refreshed at {insights?.generated_at ? new Date(insights.generated_at).toLocaleTimeString() : 'N/A'}
                </Text>
            </VStack>
        </Box>
    )
}
