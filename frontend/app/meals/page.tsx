'use client'

import { useState, useMemo } from 'react'
import {
    Box,
    Container,
    Heading,
    Text,
    VStack,
    HStack,
    Button,
    Badge,
    Card,
    CardBody,
    SimpleGrid,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Progress,
    Image,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

// Icons
const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const ClockIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
)

const FireIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
)

// Meal recipes with CO2 data
const MEAL_RECIPES = [
    {
        id: 1,
        name: 'Dal Tadka with Rice',
        category: 'Lunch',
        co2: 2.4,
        time: 30,
        calories: 450,
        ingredients: ['dal', 'rice', 'onion', 'tomato', 'spices'],
        image: '🍛',
        rating: 4.8,
        diet: 'Vegan',
    },
    {
        id: 2,
        name: 'Paneer Bhurji',
        category: 'Breakfast',
        co2: 3.8,
        time: 20,
        calories: 380,
        ingredients: ['paneer', 'onion', 'tomato', 'spices'],
        image: '🧀',
        rating: 4.6,
        diet: 'Vegetarian',
    },
    {
        id: 3,
        name: 'Vegetable Pulao',
        category: 'Lunch',
        co2: 2.1,
        time: 35,
        calories: 420,
        ingredients: ['rice', 'mixed vegetables', 'spices'],
        image: '🍚',
        rating: 4.5,
        diet: 'Vegan',
    },
    {
        id: 4,
        name: 'Tofu Stir Fry',
        category: 'Dinner',
        co2: 1.8,
        time: 25,
        calories: 320,
        ingredients: ['tofu', 'vegetables', 'soy sauce'],
        image: '🥡',
        rating: 4.4,
        diet: 'Vegan',
    },
    {
        id: 5,
        name: 'Masala Omelette',
        category: 'Breakfast',
        co2: 4.2,
        time: 15,
        calories: 280,
        ingredients: ['eggs', 'onion', 'tomato', 'spices'],
        image: '🍳',
        rating: 4.7,
        diet: 'Vegetarian',
    },
    {
        id: 6,
        name: 'Chickpea Curry',
        category: 'Dinner',
        co2: 1.6,
        time: 40,
        calories: 380,
        ingredients: ['chickpeas', 'tomato', 'onion', 'spices'],
        image: '🥘',
        rating: 4.9,
        diet: 'Vegan',
    },
    {
        id: 7,
        name: 'Veg Biryani',
        category: 'Lunch',
        co2: 2.8,
        time: 50,
        calories: 520,
        ingredients: ['rice', 'mixed vegetables', 'spices', 'yogurt'],
        image: '🍲',
        rating: 4.8,
        diet: 'Vegetarian',
    },
    {
        id: 8,
        name: 'Lentil Soup',
        category: 'Dinner',
        co2: 1.4,
        time: 35,
        calories: 280,
        ingredients: ['lentils', 'vegetables', 'spices'],
        image: '🍜',
        rating: 4.5,
        diet: 'Vegan',
    },
]

// Weekly meal plan
const WEEKLY_PLAN = [
    { day: 'Monday', meals: [MEAL_RECIPES[1], MEAL_RECIPES[0], MEAL_RECIPES[3]] },
    { day: 'Tuesday', meals: [MEAL_RECIPES[4], MEAL_RECIPES[6], MEAL_RECIPES[5]] },
    { day: 'Wednesday', meals: [MEAL_RECIPES[1], MEAL_RECIPES[2], MEAL_RECIPES[7]] },
    { day: 'Thursday', meals: [MEAL_RECIPES[4], MEAL_RECIPES[0], MEAL_RECIPES[3]] },
    { day: 'Friday', meals: [MEAL_RECIPES[1], MEAL_RECIPES[6], MEAL_RECIPES[5]] },
    { day: 'Saturday', meals: [MEAL_RECIPES[4], MEAL_RECIPES[2], MEAL_RECIPES[7]] },
    { day: 'Sunday', meals: [MEAL_RECIPES[1], MEAL_RECIPES[6], MEAL_RECIPES[3]] },
]

const getCO2Level = (co2: number) => {
    if (co2 <= 2) return { color: 'green', label: 'Low' }
    if (co2 <= 4) return { color: 'yellow', label: 'Medium' }
    return { color: 'red', label: 'High' }
}

export default function MealPlanPage() {
    const { user } = useAuth()
    const toast = useToast()
    const [selectedDay, setSelectedDay] = useState(0)

    const weeklyStats = useMemo(() => {
        let totalCO2 = 0
        let totalCalories = 0
        let mealCount = 0

        WEEKLY_PLAN.forEach(day => {
            day.meals.forEach(meal => {
                totalCO2 += meal.co2
                totalCalories += meal.calories
                mealCount++
            })
        })

        return {
            totalCO2: totalCO2.toFixed(1),
            avgCO2: (totalCO2 / mealCount).toFixed(1),
            totalCalories,
            avgCalories: Math.round(totalCalories / mealCount),
        }
    }, [])

    const addToFavorites = (mealName: string) => {
        toast({
            title: 'Added to Favorites!',
            description: `${mealName} saved to your favorites`,
            status: 'success',
            duration: 2000,
        })
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={20}>
            {/* Hero */}
            <Box
                bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
                py={{ base: 10, md: 14 }}
                px={6}
            >
                <Container maxW="6xl">
                    <MotionBox
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                    >
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Text fontSize="2xl">🍽️</Text>
                            </Box>
                            <Badge colorScheme="whiteAlpha" fontSize="sm" px={3} py={1} borderRadius="full" bg="whiteAlpha.200" color="white">
                                🌱 Low-Carbon Meals
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Meal Planning
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            Plan your meals to reduce carbon footprint. Get personalized recipe suggestions based on your groceries.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Weekly Stats */}
                <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4} mb={8}>
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                    >
                        <CardBody textAlign="center" py={6}>
                            <Text fontSize="3xl" mb={2}>🌍</Text>
                            <Text fontSize="2xl" fontWeight="800" color="emerald.600">{weeklyStats.totalCO2} kg</Text>
                            <Text fontSize="sm" color="gray.500">Weekly CO₂</Text>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.1 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                    >
                        <CardBody textAlign="center" py={6}>
                            <Text fontSize="3xl" mb={2}>📊</Text>
                            <Text fontSize="2xl" fontWeight="800" color="blue.600">{weeklyStats.avgCO2} kg</Text>
                            <Text fontSize="sm" color="gray.500">Avg per meal</Text>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.2 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                    >
                        <CardBody textAlign="center" py={6}>
                            <Text fontSize="3xl" mb={2}>🔥</Text>
                            <Text fontSize="2xl" fontWeight="800" color="orange.600">{weeklyStats.avgCalories}</Text>
                            <Text fontSize="sm" color="gray.500">Avg calories</Text>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.3 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                    >
                        <CardBody textAlign="center" py={6}>
                            <Text fontSize="3xl" mb={2}>✅</Text>
                            <Text fontSize="2xl" fontWeight="800" color="purple.600">21</Text>
                            <Text fontSize="sm" color="gray.500">Meals planned</Text>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Tabs */}
                <Tabs variant="soft-rounded" colorScheme="emerald">
                    <TabList bg="white" p={2} borderRadius="2xl" boxShadow="sm" mb={6}>
                        <Tab borderRadius="xl" fontWeight="600">📅 Weekly Plan</Tab>
                        <Tab borderRadius="xl" fontWeight="600">🥗 All Recipes</Tab>
                    </TabList>

                    <TabPanels>
                        {/* Weekly Plan Tab */}
                        <TabPanel p={0}>
                            {/* Day Selector */}
                            <HStack
                                bg="white"
                                p={2}
                                borderRadius="2xl"
                                boxShadow="sm"
                                mb={6}
                                overflowX="auto"
                                spacing={2}
                            >
                                {WEEKLY_PLAN.map((day, index) => (
                                    <Button
                                        key={day.day}
                                        size="sm"
                                        variant={selectedDay === index ? 'solid' : 'ghost'}
                                        colorScheme={selectedDay === index ? 'emerald' : 'gray'}
                                        borderRadius="xl"
                                        onClick={() => setSelectedDay(index)}
                                        minW="100px"
                                    >
                                        {day.day}
                                    </Button>
                                ))}
                            </HStack>

                            {/* Day's Meals */}
                            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                                {['Breakfast', 'Lunch', 'Dinner'].map((mealType, index) => {
                                    const meal = WEEKLY_PLAN[selectedDay].meals[index]
                                    const co2Info = getCO2Level(meal.co2)

                                    return (
                                        <MotionCard
                                            key={mealType}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ duration: 0.3, delay: index * 0.1 }}
                                            bg="white"
                                            borderRadius="2xl"
                                            boxShadow="lg"
                                            overflow="hidden"
                                            _hover={{ transform: 'translateY(-4px)', boxShadow: 'xl' }}
                                        >
                                            <Box bg="emerald.50" p={3} borderBottom="1px solid" borderColor="emerald.100">
                                                <Text fontWeight="600" color="emerald.700">{mealType}</Text>
                                            </Box>
                                            <CardBody>
                                                <HStack mb={3}>
                                                    <Text fontSize="4xl">{meal.image}</Text>
                                                    <Box>
                                                        <Text fontWeight="700" color="gray.800">{meal.name}</Text>
                                                        <Badge colorScheme={co2Info.color} variant="subtle" fontSize="xs">
                                                            {meal.co2} kg CO₂
                                                        </Badge>
                                                    </Box>
                                                </HStack>

                                                <HStack spacing={4} mb={4}>
                                                    <HStack>
                                                        <Box color="gray.400"><ClockIcon /></Box>
                                                        <Text fontSize="sm" color="gray.600">{meal.time} min</Text>
                                                    </HStack>
                                                    <HStack>
                                                        <Box color="gray.400"><FireIcon /></Box>
                                                        <Text fontSize="sm" color="gray.600">{meal.calories} cal</Text>
                                                    </HStack>
                                                </HStack>

                                                <HStack spacing={1} flexWrap="wrap" mb={4}>
                                                    {meal.ingredients.slice(0, 3).map(ing => (
                                                        <Badge key={ing} variant="outline" colorScheme="gray" fontSize="xs" borderRadius="full">
                                                            {ing}
                                                        </Badge>
                                                    ))}
                                                    {meal.ingredients.length > 3 && (
                                                        <Badge variant="outline" colorScheme="gray" fontSize="xs" borderRadius="full">
                                                            +{meal.ingredients.length - 3}
                                                        </Badge>
                                                    )}
                                                </HStack>

                                                <Button
                                                    size="sm"
                                                    w="full"
                                                    colorScheme="emerald"
                                                    variant="outline"
                                                    borderRadius="xl"
                                                    onClick={() => addToFavorites(meal.name)}
                                                >
                                                    ❤️ Save Recipe
                                                </Button>
                                            </CardBody>
                                        </MotionCard>
                                    )
                                })}
                            </SimpleGrid>
                        </TabPanel>

                        {/* All Recipes Tab */}
                        <TabPanel p={0}>
                            <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing={4}>
                                {MEAL_RECIPES.map((meal, index) => {
                                    const co2Info = getCO2Level(meal.co2)

                                    return (
                                        <MotionCard
                                            key={meal.id}
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            transition={{ duration: 0.3, delay: index * 0.05 }}
                                            bg="white"
                                            borderRadius="2xl"
                                            boxShadow="sm"
                                            overflow="hidden"
                                            _hover={{ transform: 'translateY(-4px)', boxShadow: 'lg' }}
                                        >
                                            <CardBody>
                                                <HStack justify="space-between" mb={2}>
                                                    <Badge colorScheme={co2Info.color} variant="subtle" fontSize="xs">
                                                        {co2Info.label} CO₂
                                                    </Badge>
                                                    <Badge colorScheme="purple" variant="subtle" fontSize="xs">
                                                        {meal.diet}
                                                    </Badge>
                                                </HStack>

                                                <HStack mb={3}>
                                                    <Text fontSize="3xl">{meal.image}</Text>
                                                    <Box>
                                                        <Text fontWeight="700" fontSize="md" color="gray.800">{meal.name}</Text>
                                                        <Text fontSize="xs" color="gray.500">{meal.category}</Text>
                                                    </Box>
                                                </HStack>

                                                <HStack justify="space-between" mb={3}>
                                                    <HStack spacing={3}>
                                                        <HStack spacing={1}>
                                                            <Box color="gray.400" fontSize="sm"><ClockIcon /></Box>
                                                            <Text fontSize="xs" color="gray.600">{meal.time}m</Text>
                                                        </HStack>
                                                        <HStack spacing={1}>
                                                            <Box color="gray.400" fontSize="sm"><FireIcon /></Box>
                                                            <Text fontSize="xs" color="gray.600">{meal.calories}</Text>
                                                        </HStack>
                                                    </HStack>
                                                    <HStack spacing={0.5}>
                                                        <Text fontSize="xs" color="yellow.500">⭐</Text>
                                                        <Text fontSize="xs" fontWeight="600" color="gray.600">{meal.rating}</Text>
                                                    </HStack>
                                                </HStack>

                                                <Box mb={3}>
                                                    <HStack justify="space-between" mb={1}>
                                                        <Text fontSize="xs" color="gray.500">CO₂ Impact</Text>
                                                        <Text fontSize="xs" fontWeight="600" color={`${co2Info.color}.600`}>
                                                            {meal.co2} kg
                                                        </Text>
                                                    </HStack>
                                                    <Progress
                                                        value={(meal.co2 / 5) * 100}
                                                        size="xs"
                                                        colorScheme={co2Info.color}
                                                        borderRadius="full"
                                                    />
                                                </Box>

                                                <Button
                                                    size="sm"
                                                    w="full"
                                                    colorScheme="emerald"
                                                    borderRadius="xl"
                                                    onClick={() => addToFavorites(meal.name)}
                                                >
                                                    Add to Plan
                                                </Button>
                                            </CardBody>
                                        </MotionCard>
                                    )
                                })}
                            </SimpleGrid>
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </Container>
        </Box>
    )
}
