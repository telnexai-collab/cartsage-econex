'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Container,
    VStack,
    HStack,
    Text,
    Button,
    Card,
    CardBody,
    SimpleGrid,
    Progress,
    Badge,
    Spinner,
    Divider,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface Scenario {
    id: string
    name: string
    icon: string
    difficulty: string
}

interface WhatIfResult {
    scenario_name: string
    description: string
    icon: string
    difficulty: string
    original_co2: number
    new_co2: number
    savings: number
    savings_percent: number
    weekly_impact: number
    yearly_impact: number
    tree_equivalent: number
    changes: Array<{ item: string; weekly_savings: number }>
}

interface TrendData {
    period: string
    data_points: Array<{ period: string; total_co2: number; receipts: number }>
    overall_trend: string
    trend_percent: number
    best_period: { period: string; total_co2: number }
    worst_period: { period: string; total_co2: number }
    recommendations: string[]
}

export default function ComparisonPage() {
    const { user } = useAuth()
    const [scenarios, setScenarios] = useState<Scenario[]>([])
    const [selectedScenario, setSelectedScenario] = useState<string | null>(null)
    const [whatIfResult, setWhatIfResult] = useState<WhatIfResult | null>(null)
    const [trends, setTrends] = useState<TrendData | null>(null)
    const [loading, setLoading] = useState(false)
    const [trendsLoading, setTrendsLoading] = useState(false)

    useEffect(() => {
        fetchScenarios()
        if (user?.id) {
            fetchTrends()
        }
    }, [user])

    const fetchScenarios = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/comparison/what-if/scenarios`)
            if (res.ok) {
                const data = await res.json()
                setScenarios(data.scenarios || [])
            }
        } catch (error) {
            console.error('Error fetching scenarios:', error)
        }
    }

    const fetchTrends = async () => {
        if (!user?.id) return
        setTrendsLoading(true)
        try {
            const res = await fetch(`${API_URL}/api/v1/comparison/trends/${user.id}?period=weekly`)
            if (res.ok) {
                const data = await res.json()
                setTrends(data)
            }
        } catch (error) {
            console.error('Error fetching trends:', error)
        } finally {
            setTrendsLoading(false)
        }
    }

    const runScenario = async (scenarioId: string) => {
        if (!user?.id) return
        setLoading(true)
        setSelectedScenario(scenarioId)
        try {
            const res = await fetch(`${API_URL}/api/v1/comparison/what-if?user_id=${user.id}&scenario=${scenarioId}`, {
                method: 'POST'
            })
            if (res.ok) {
                const data = await res.json()
                setWhatIfResult(data)
            }
        } catch (error) {
            console.error('Error running scenario:', error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Container maxW="6xl" py={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <MotionBox
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <Text fontSize="3xl" fontWeight="700" color="gray.800">
                        Compare & Save 📊
                    </Text>
                    <Text color="gray.500" mt={2}>
                        See how different choices impact your carbon footprint
                    </Text>
                </MotionBox>

                <Tabs colorScheme="green" variant="soft-rounded">
                    <TabList>
                        <Tab>What-If Scenarios</Tab>
                        <Tab>Trends Analysis</Tab>
                    </TabList>

                    <TabPanels>
                        {/* What-If Scenarios Tab */}
                        <TabPanel px={0}>
                            <VStack spacing={6} align="stretch">
                                {/* Scenario Cards */}
                                <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={4}>
                                    {scenarios.map((scenario, idx) => (
                                        <MotionCard
                                            key={scenario.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: idx * 0.1 }}
                                            cursor="pointer"
                                            onClick={() => runScenario(scenario.id)}
                                            borderWidth={selectedScenario === scenario.id ? 2 : 1}
                                            borderColor={selectedScenario === scenario.id ? 'emerald.400' : 'gray.200'}
                                            _hover={{ borderColor: 'emerald.300', transform: 'translateY(-2px)' }}
                                            style={{ transition: 'border-color 0.2s, transform 0.2s' }}
                                        >
                                            <CardBody>
                                                <VStack align="start" spacing={3}>
                                                    <HStack justify="space-between" w="full">
                                                        <Text fontSize="2xl">{scenario.icon}</Text>
                                                        <Badge
                                                            colorScheme={
                                                                scenario.difficulty === 'Easy' ? 'green' :
                                                                    scenario.difficulty === 'Medium' ? 'yellow' : 'red'
                                                            }
                                                        >
                                                            {scenario.difficulty}
                                                        </Badge>
                                                    </HStack>
                                                    <Text fontWeight="600">{scenario.name}</Text>
                                                </VStack>
                                            </CardBody>
                                        </MotionCard>
                                    ))}
                                </SimpleGrid>

                                {/* Results */}
                                {loading && (
                                    <HStack justify="center" py={8}>
                                        <Spinner size="lg" color="emerald.500" />
                                        <Text color="gray.500">Calculating savings...</Text>
                                    </HStack>
                                )}

                                {whatIfResult && !loading && (
                                    <MotionCard
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        bg="gradient-to-br from-emerald-50 to-teal-50"
                                        borderColor="emerald.200"
                                        borderWidth={1}
                                    >
                                        <CardBody>
                                            <VStack spacing={6} align="stretch">
                                                <HStack justify="space-between">
                                                    <HStack>
                                                        <Text fontSize="3xl">{whatIfResult.icon}</Text>
                                                        <Box>
                                                            <Text fontSize="xl" fontWeight="700">{whatIfResult.scenario_name}</Text>
                                                            <Text color="gray.600" fontSize="sm">{whatIfResult.description}</Text>
                                                        </Box>
                                                    </HStack>
                                                    <Badge colorScheme="emerald" fontSize="lg" px={4} py={2}>
                                                        -{whatIfResult.savings_percent.toFixed(1)}% CO₂
                                                    </Badge>
                                                </HStack>

                                                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                                                    <Stat>
                                                        <StatLabel>Current CO₂</StatLabel>
                                                        <StatNumber>{whatIfResult.original_co2.toFixed(1)} kg</StatNumber>
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>After Change</StatLabel>
                                                        <StatNumber color="emerald.500">{whatIfResult.new_co2.toFixed(1)} kg</StatNumber>
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Yearly Impact</StatLabel>
                                                        <StatNumber color="emerald.600">{whatIfResult.yearly_impact.toFixed(1)} kg</StatNumber>
                                                        <StatHelpText>
                                                            <StatArrow type="decrease" />
                                                            saved per year
                                                        </StatHelpText>
                                                    </Stat>
                                                    <Stat>
                                                        <StatLabel>Tree Equivalent</StatLabel>
                                                        <StatNumber>🌳 {whatIfResult.tree_equivalent.toFixed(1)}</StatNumber>
                                                        <StatHelpText>trees planted</StatHelpText>
                                                    </Stat>
                                                </SimpleGrid>

                                                <Divider />

                                                <Box>
                                                    <Text fontWeight="600" mb={3}>Changes to Make:</Text>
                                                    <VStack align="stretch" spacing={2}>
                                                        {whatIfResult.changes.map((change, i) => (
                                                            <HStack key={i} justify="space-between" p={3} bg="white" borderRadius="lg">
                                                                <Text>{change.item}</Text>
                                                                <Badge colorScheme="green">
                                                                    -{change.weekly_savings?.toFixed(2) || 0} kg/week
                                                                </Badge>
                                                            </HStack>
                                                        ))}
                                                    </VStack>
                                                </Box>
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>
                                )}
                            </VStack>
                        </TabPanel>

                        {/* Trends Tab */}
                        <TabPanel px={0}>
                            {trendsLoading ? (
                                <HStack justify="center" py={8}>
                                    <Spinner size="lg" color="emerald.500" />
                                </HStack>
                            ) : trends ? (
                                <VStack spacing={6} align="stretch">
                                    {/* Trend Summary */}
                                    <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                        <Card>
                                            <CardBody>
                                                <Stat>
                                                    <StatLabel>Overall Trend</StatLabel>
                                                    <StatNumber>
                                                        {trends.overall_trend === 'improving' ? '📉' :
                                                            trends.overall_trend === 'declining' ? '📈' : '➡️'}
                                                        {' '}{trends.overall_trend}
                                                    </StatNumber>
                                                    <StatHelpText>
                                                        <StatArrow type={trends.trend_percent < 0 ? 'decrease' : 'increase'} />
                                                        {Math.abs(trends.trend_percent).toFixed(1)}%
                                                    </StatHelpText>
                                                </Stat>
                                            </CardBody>
                                        </Card>

                                        <Card bg="green.50">
                                            <CardBody>
                                                <Stat>
                                                    <StatLabel>Best Period</StatLabel>
                                                    <StatNumber color="green.600">
                                                        {trends.best_period?.total_co2?.toFixed(1) || 0} kg
                                                    </StatNumber>
                                                    <StatHelpText>{trends.best_period?.period}</StatHelpText>
                                                </Stat>
                                            </CardBody>
                                        </Card>

                                        <Card bg="red.50">
                                            <CardBody>
                                                <Stat>
                                                    <StatLabel>Worst Period</StatLabel>
                                                    <StatNumber color="red.600">
                                                        {trends.worst_period?.total_co2?.toFixed(1) || 0} kg
                                                    </StatNumber>
                                                    <StatHelpText>{trends.worst_period?.period}</StatHelpText>
                                                </Stat>
                                            </CardBody>
                                        </Card>
                                    </SimpleGrid>

                                    {/* Weekly Data */}
                                    <Card>
                                        <CardBody>
                                            <Text fontWeight="600" mb={4}>Weekly CO₂ Breakdown</Text>
                                            <VStack align="stretch" spacing={3}>
                                                {trends.data_points.map((point, i) => (
                                                    <Box key={i}>
                                                        <HStack justify="space-between" mb={1}>
                                                            <Text fontSize="sm" color="gray.600">{point.period}</Text>
                                                            <Text fontWeight="600">{point.total_co2.toFixed(1)} kg</Text>
                                                        </HStack>
                                                        <Progress
                                                            value={(point.total_co2 / Math.max(...trends.data_points.map(p => p.total_co2))) * 100}
                                                            colorScheme="emerald"
                                                            size="sm"
                                                            borderRadius="full"
                                                        />
                                                    </Box>
                                                ))}
                                            </VStack>
                                        </CardBody>
                                    </Card>

                                    {/* Recommendations */}
                                    <Card>
                                        <CardBody>
                                            <Text fontWeight="600" mb={3}>💡 Recommendations</Text>
                                            <VStack align="stretch" spacing={2}>
                                                {trends.recommendations.map((rec, i) => (
                                                    <Text key={i} p={3} bg="gray.50" borderRadius="lg">
                                                        {rec}
                                                    </Text>
                                                ))}
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                </VStack>
                            ) : (
                                <Box textAlign="center" py={8}>
                                    <Text color="gray.500">Scan some receipts to see your trends</Text>
                                </Box>
                            )}
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </VStack>
        </Container>
    )
}
