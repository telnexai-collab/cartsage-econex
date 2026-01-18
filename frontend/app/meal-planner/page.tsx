'use client'

import { useState } from 'react'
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
    Input,
    Select,
    Spinner,
    Progress,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface Meal {
    name: string
    description: string
    total_co2: number
    estimated_cost: number
    prep_time: number
}

interface DayPlan {
    day: string
    breakfast: Meal
    lunch: Meal
    dinner: Meal
    day_total_co2: number
    day_total_cost: number
}

interface MealPlan {
    week_plan: DayPlan[]
    total_weekly_co2: number
    total_weekly_cost: number
    co2_savings_vs_average: number
    shopping_list: Array<{ item: string, quantity: string, estimated_cost: number }>
    eco_tips: string[]
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const MealIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
        <path d="M7 2v20" />
        <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
    </svg>
)

export default function MealPlannerPage() {
    const { user } = useAuth()
    const [loading, setLoading] = useState(false)
    const [plan, setPlan] = useState<MealPlan | null>(null)
    const [budget, setBudget] = useState('2000')
    const [diet, setDiet] = useState('any')
    const [servings, setServings] = useState('2')

    const generatePlan = async () => {
        setLoading(true)
        try {
            const response = await fetch(`${API_URL}/api/v1/meal-planner/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    budget: parseFloat(budget),
                    diet_type: diet,
                    servings: parseInt(servings),
                    optimize_for: 'co2'
                })
            })
            if (response.ok) {
                const data = await response.json()
                setPlan(data)
            }
        } catch (error) {
            console.error('Generate plan error:', error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #f97316 0%, #ea580c 50%, #c2410c 100%)"
                py={{ base: 10, md: 14 }}
                px={6}
            >
                <Container maxW="6xl">
                    <MotionBox
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Box color="orange.500"><MealIcon /></Box>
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
                                🤖 AI-Powered
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            AI Meal Planner
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            Generate a personalized weekly meal plan optimized for lowest carbon footprint while staying within your budget.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Settings */}
                <Card bg="white" borderRadius="2xl" boxShadow="xl" mb={8}>
                    <CardBody p={8}>
                        <SimpleGrid columns={{ base: 1, md: 4 }} gap={6}>
                            <Box>
                                <Text fontWeight="600" mb={2} color="gray.700">Weekly Budget (₹)</Text>
                                <Input
                                    value={budget}
                                    onChange={(e) => setBudget(e.target.value)}
                                    type="number"
                                    borderRadius="xl"
                                />
                            </Box>
                            <Box>
                                <Text fontWeight="600" mb={2} color="gray.700">Diet Type</Text>
                                <Select value={diet} onChange={(e) => setDiet(e.target.value)} borderRadius="xl">
                                    <option value="any">Any</option>
                                    <option value="vegetarian">Vegetarian</option>
                                    <option value="vegan">Vegan</option>
                                    <option value="pescatarian">Pescatarian</option>
                                </Select>
                            </Box>
                            <Box>
                                <Text fontWeight="600" mb={2} color="gray.700">Servings</Text>
                                <Select value={servings} onChange={(e) => setServings(e.target.value)} borderRadius="xl">
                                    <option value="1">1 person</option>
                                    <option value="2">2 people</option>
                                    <option value="4">4 people</option>
                                    <option value="6">6 people</option>
                                </Select>
                            </Box>
                            <Box display="flex" alignItems="flex-end">
                                <Button
                                    w="full"
                                    size="lg"
                                    bg="linear-gradient(135deg, #f97316 0%, #ea580c 100%)"
                                    color="white"
                                    borderRadius="xl"
                                    onClick={generatePlan}
                                    isLoading={loading}
                                    loadingText="Generating..."
                                    _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                                >
                                    Generate Plan
                                </Button>
                            </Box>
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {loading && (
                    <VStack py={16} gap={4}>
                        <Spinner size="xl" color="orange.500" thickness="4px" />
                        <Text color="gray.600">Generating your eco-friendly meal plan with AI...</Text>
                    </VStack>
                )}

                {plan && (
                    <VStack gap={6} align="stretch">
                        {/* Stats */}
                        <SimpleGrid columns={{ base: 2, md: 4 }} gap={4}>
                            <Card bg="linear-gradient(135deg, #10b981 0%, #059669 100%)" borderRadius="2xl">
                                <CardBody textAlign="center" color="white">
                                    <Text fontSize="3xl" fontWeight="800">{plan.total_weekly_co2?.toFixed(1) || 0}</Text>
                                    <Text fontSize="sm">kg CO₂/week</Text>
                                </CardBody>
                            </Card>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" fontWeight="800" color="gray.800">₹{plan.total_weekly_cost?.toFixed(0) || 0}</Text>
                                    <Text fontSize="sm" color="gray.500">Total cost</Text>
                                </CardBody>
                            </Card>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" fontWeight="800" color="emerald.500">{plan.co2_savings_vs_average?.toFixed(1) || 0}</Text>
                                    <Text fontSize="sm" color="gray.500">kg CO₂ saved</Text>
                                </CardBody>
                            </Card>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" fontWeight="800" color="gray.800">7</Text>
                                    <Text fontSize="sm" color="gray.500">Days planned</Text>
                                </CardBody>
                            </Card>
                        </SimpleGrid>

                        {/* Weekly Plan */}
                        <Card bg="white" borderRadius="2xl" boxShadow="sm">
                            <CardBody>
                                <Heading size="md" color="gray.800" mb={6}>📅 Your Weekly Plan</Heading>
                                <VStack gap={4} align="stretch">
                                    {plan.week_plan?.map((day, i) => (
                                        <MotionBox
                                            key={day.day}
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: i * 0.1 }}
                                        >
                                            <Box p={4} bg="gray.50" borderRadius="xl">
                                                <HStack justify="space-between" mb={3}>
                                                    <Heading size="sm" color="gray.700">{day.day}</Heading>
                                                    <HStack gap={4}>
                                                        <Badge colorScheme="green">{day.day_total_co2?.toFixed(1)} kg CO₂</Badge>
                                                        <Badge colorScheme="blue">₹{day.day_total_cost?.toFixed(0)}</Badge>
                                                    </HStack>
                                                </HStack>
                                                <SimpleGrid columns={3} gap={4}>
                                                    {[
                                                        { label: '🌅 Breakfast', meal: day.breakfast },
                                                        { label: '☀️ Lunch', meal: day.lunch },
                                                        { label: '🌙 Dinner', meal: day.dinner }
                                                    ].map((m) => (
                                                        <Box key={m.label} p={3} bg="white" borderRadius="lg">
                                                            <Text fontSize="xs" color="gray.500" mb={1}>{m.label}</Text>
                                                            <Text fontWeight="600" fontSize="sm" color="gray.800">{m.meal?.name}</Text>
                                                            <HStack mt={1} gap={2}>
                                                                <Text fontSize="xs" color="emerald.600">{m.meal?.total_co2?.toFixed(1)} kg</Text>
                                                                <Text fontSize="xs" color="gray.400">•</Text>
                                                                <Text fontSize="xs" color="gray.500">{m.meal?.prep_time} min</Text>
                                                            </HStack>
                                                        </Box>
                                                    ))}
                                                </SimpleGrid>
                                            </Box>
                                        </MotionBox>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Shopping List & Tips */}
                        <SimpleGrid columns={{ base: 1, md: 2 }} gap={6}>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody>
                                    <Heading size="md" color="gray.800" mb={4}>🛒 Shopping List</Heading>
                                    <VStack gap={2} align="stretch" maxH="300px" overflowY="auto">
                                        {plan.shopping_list?.map((item, i) => (
                                            <HStack key={i} justify="space-between" p={2} bg="gray.50" borderRadius="lg">
                                                <Text fontSize="sm">{item.item}</Text>
                                                <HStack>
                                                    <Badge colorScheme="gray">{item.quantity}</Badge>
                                                    <Text fontSize="sm" color="gray.500">₹{item.estimated_cost}</Text>
                                                </HStack>
                                            </HStack>
                                        ))}
                                    </VStack>
                                </CardBody>
                            </Card>

                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody>
                                    <Heading size="md" color="gray.800" mb={4}>💡 Eco Tips</Heading>
                                    <VStack gap={3} align="stretch">
                                        {plan.eco_tips?.map((tip, i) => (
                                            <Box key={i} p={3} bg="emerald.50" borderRadius="lg">
                                                <Text fontSize="sm" color="gray.700">{tip}</Text>
                                            </Box>
                                        ))}
                                    </VStack>
                                </CardBody>
                            </Card>
                        </SimpleGrid>
                    </VStack>
                )}
            </Container>
        </Box>
    )
}
