'use client'

import { useState, useEffect, useMemo } from 'react'
import {
    Box,
    Container,
    Grid,
    GridItem,
    Heading,
    Text,
    VStack,
    HStack,
    Button,
    Input,
    InputGroup,
    InputLeftElement,
    Badge,
    Select,
    Card,
    CardBody,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    SimpleGrid,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Progress,
    IconButton,
    useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

// Icons
const SearchIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.35-4.35" />
    </svg>
)

const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const CartIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
)

const PlusIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
)

// CO2 Data with categories
const CO2_DATA = [
    { id: 'beef', name: 'Beef', co2: 27.0, category: 'Meat', diet: ['meat'], price: 450, unit: 'kg' },
    { id: 'lamb', name: 'Lamb', co2: 24.0, category: 'Meat', diet: ['meat'], price: 600, unit: 'kg' },
    { id: 'cheese', name: 'Cheese', co2: 13.5, category: 'Dairy', diet: ['vegetarian'], price: 400, unit: 'kg' },
    { id: 'pork', name: 'Pork', co2: 12.1, category: 'Meat', diet: ['meat'], price: 350, unit: 'kg' },
    { id: 'chocolate', name: 'Chocolate', co2: 19.0, category: 'Snacks', diet: ['vegetarian'], price: 300, unit: 'kg' },
    { id: 'coffee', name: 'Coffee', co2: 17.0, category: 'Beverages', diet: ['vegan'], price: 500, unit: 'kg' },
    { id: 'butter', name: 'Butter', co2: 9.0, category: 'Dairy', diet: ['vegetarian'], price: 500, unit: 'kg' },
    { id: 'poultry', name: 'Chicken', co2: 6.9, category: 'Meat', diet: ['meat'], price: 200, unit: 'kg' },
    { id: 'oil', name: 'Cooking Oil', co2: 6.0, category: 'Pantry', diet: ['vegan'], price: 150, unit: 'L' },
    { id: 'fish', name: 'Fish', co2: 5.1, category: 'Seafood', diet: ['pescatarian'], price: 400, unit: 'kg' },
    { id: 'eggs', name: 'Eggs', co2: 4.8, category: 'Dairy', diet: ['vegetarian'], price: 80, unit: 'dozen' },
    { id: 'rice', name: 'Rice', co2: 4.0, category: 'Grains', diet: ['vegan'], price: 60, unit: 'kg' },
    { id: 'milk', name: 'Milk', co2: 3.2, category: 'Dairy', diet: ['vegetarian'], price: 60, unit: 'L' },
    { id: 'sugar', name: 'Sugar', co2: 3.0, category: 'Pantry', diet: ['vegan'], price: 45, unit: 'kg' },
    { id: 'yogurt', name: 'Yogurt', co2: 2.2, category: 'Dairy', diet: ['vegetarian'], price: 100, unit: 'kg' },
    { id: 'tofu', name: 'Tofu', co2: 2.0, category: 'Protein', diet: ['vegan'], price: 150, unit: 'kg' },
    { id: 'vegetables', name: 'Vegetables', co2: 2.0, category: 'Produce', diet: ['vegan'], price: 50, unit: 'kg' },
    { id: 'beans', name: 'Beans/Lentils', co2: 1.9, category: 'Protein', diet: ['vegan'], price: 120, unit: 'kg' },
    { id: 'pasta', name: 'Pasta', co2: 1.8, category: 'Grains', diet: ['vegan'], price: 80, unit: 'kg' },
    { id: 'bread', name: 'Bread', co2: 1.4, category: 'Grains', diet: ['vegan'], price: 40, unit: 'loaf' },
    { id: 'fruits', name: 'Fruits', co2: 1.1, category: 'Produce', diet: ['vegan'], price: 80, unit: 'kg' },
    { id: 'soy_milk', name: 'Soy Milk', co2: 1.0, category: 'Dairy Alt', diet: ['vegan'], price: 80, unit: 'L' },
    { id: 'oat_milk', name: 'Oat Milk', co2: 0.9, category: 'Dairy Alt', diet: ['vegan'], price: 120, unit: 'L' },
    { id: 'almond_milk', name: 'Almond Milk', co2: 0.7, category: 'Dairy Alt', diet: ['vegan'], price: 150, unit: 'L' },
    { id: 'potatoes', name: 'Potatoes', co2: 0.5, category: 'Produce', diet: ['vegan'], price: 30, unit: 'kg' },
    { id: 'nuts', name: 'Nuts', co2: 0.4, category: 'Snacks', diet: ['vegan'], price: 800, unit: 'kg' },
]

const CATEGORIES = ['All', 'Produce', 'Protein', 'Dairy', 'Dairy Alt', 'Meat', 'Seafood', 'Grains', 'Pantry', 'Snacks', 'Beverages']
const DIET_FILTERS = ['All', 'Vegan', 'Vegetarian', 'Pescatarian']

const getCO2Level = (co2: number): { level: string; color: string; bg: string } => {
    if (co2 <= 2) return { level: 'Low', color: 'green.600', bg: 'green.100' }
    if (co2 <= 6) return { level: 'Medium', color: 'yellow.600', bg: 'yellow.100' }
    if (co2 <= 12) return { level: 'High', color: 'orange.600', bg: 'orange.100' }
    return { level: 'Very High', color: 'red.600', bg: 'red.100' }
}

const getCO2BarColor = (co2: number): string => {
    if (co2 <= 2) return 'green'
    if (co2 <= 6) return 'yellow'
    if (co2 <= 12) return 'orange'
    return 'red'
}

interface CartItem {
    id: string
    name: string
    quantity: number
    co2: number
    price: number
}

export default function ShopPage() {
    const { user } = useAuth()
    const toast = useToast()
    const [search, setSearch] = useState('')
    const [category, setCategory] = useState('All')
    const [dietFilter, setDietFilter] = useState('All')
    const [sortBy, setSortBy] = useState<'co2-asc' | 'co2-desc' | 'name' | 'price'>('co2-asc')
    const [cart, setCart] = useState<CartItem[]>([])

    const filteredItems = useMemo(() => {
        let items = [...CO2_DATA]

        // Search filter
        if (search) {
            items = items.filter(item =>
                item.name.toLowerCase().includes(search.toLowerCase())
            )
        }

        // Category filter
        if (category !== 'All') {
            items = items.filter(item => item.category === category)
        }

        // Diet filter
        if (dietFilter !== 'All') {
            const dietKey = dietFilter.toLowerCase()
            items = items.filter(item => item.diet.includes(dietKey))
        }

        // Sort
        switch (sortBy) {
            case 'co2-asc':
                items.sort((a, b) => a.co2 - b.co2)
                break
            case 'co2-desc':
                items.sort((a, b) => b.co2 - a.co2)
                break
            case 'name':
                items.sort((a, b) => a.name.localeCompare(b.name))
                break
            case 'price':
                items.sort((a, b) => a.price - b.price)
                break
        }

        return items
    }, [search, category, dietFilter, sortBy])

    const addToCart = (item: typeof CO2_DATA[0]) => {
        setCart(prev => {
            const existing = prev.find(c => c.id === item.id)
            if (existing) {
                return prev.map(c =>
                    c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
                )
            }
            return [...prev, { id: item.id, name: item.name, quantity: 1, co2: item.co2, price: item.price }]
        })
        toast({
            title: `${item.name} added`,
            description: `CO₂: ${item.co2} kg/kg`,
            status: 'success',
            duration: 2000,
            isClosable: true,
            position: 'bottom-right',
        })
    }

    const cartStats = useMemo(() => {
        const totalCO2 = cart.reduce((sum, item) => sum + (item.co2 * item.quantity), 0)
        const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0)
        const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0)
        return { totalCO2, totalPrice, totalItems }
    }, [cart])

    const maxCO2 = Math.max(...CO2_DATA.map(i => i.co2))

    return (
        <Box minH="100vh" bg="gray.50" pb={20}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
                py={{ base: 10, md: 16 }}
                px={6}
            >
                <Container maxW="6xl">
                    <MotionBox
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                    >
                        <HStack spacing={4} mb={4}>
                            <Box
                                p={3}
                                bg="white"
                                borderRadius="xl"
                                boxShadow="lg"
                            >
                                <Box color="emerald.500"><LeafIcon /></Box>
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
                                🌍 Eco Shopping Guide
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Shop by Carbon Footprint
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px" mb={8}>
                            Browse food items sorted by their environmental impact.
                            Make informed choices to reduce your carbon footprint.
                        </Text>

                        {/* Search Bar */}
                        <InputGroup size="lg" maxW="500px">
                            <InputLeftElement pointerEvents="none">
                                <Box color="gray.400"><SearchIcon /></Box>
                            </InputLeftElement>
                            <Input
                                placeholder="Search items..."
                                bg="white"
                                border="none"
                                borderRadius="xl"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                _placeholder={{ color: 'gray.400' }}
                                boxShadow="lg"
                            />
                        </InputGroup>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Stats Cards */}
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={8}>
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.1 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                        border="1px solid"
                        borderColor="gray.100"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Your Cart CO₂</StatLabel>
                                <StatNumber color="emerald.600" fontSize="3xl">
                                    {cartStats.totalCO2.toFixed(1)} kg
                                </StatNumber>
                                <StatHelpText>{cartStats.totalItems} items in cart</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.2 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                        border="1px solid"
                        borderColor="gray.100"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Cart Total</StatLabel>
                                <StatNumber color="gray.800" fontSize="3xl">
                                    ₹{cartStats.totalPrice.toFixed(0)}
                                </StatNumber>
                                <StatHelpText>Estimated cost</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: 0.3 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                        border="1px solid"
                        borderColor="gray.100"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Items Browsing</StatLabel>
                                <StatNumber color="gray.800" fontSize="3xl">
                                    {filteredItems.length}
                                </StatNumber>
                                <StatHelpText>of {CO2_DATA.length} total</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                {/* Filters */}
                <HStack
                    bg="white"
                    p={4}
                    borderRadius="2xl"
                    boxShadow="sm"
                    spacing={4}
                    mb={6}
                    flexWrap="wrap"
                >
                    <Select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        maxW="180px"
                        borderRadius="xl"
                    >
                        {CATEGORIES.map(cat => (
                            <option key={cat} value={cat}>{cat}</option>
                        ))}
                    </Select>

                    <Select
                        value={dietFilter}
                        onChange={(e) => setDietFilter(e.target.value)}
                        maxW="180px"
                        borderRadius="xl"
                    >
                        {DIET_FILTERS.map(diet => (
                            <option key={diet} value={diet}>{diet}</option>
                        ))}
                    </Select>

                    <Select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        maxW="200px"
                        borderRadius="xl"
                    >
                        <option value="co2-asc">CO₂: Low to High</option>
                        <option value="co2-desc">CO₂: High to Low</option>
                        <option value="name">Name A-Z</option>
                        <option value="price">Price: Low to High</option>
                    </Select>
                </HStack>

                {/* Product Grid */}
                <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} spacing={4}>
                    {filteredItems.map((item, index) => {
                        const co2Info = getCO2Level(item.co2)
                        const barColor = getCO2BarColor(item.co2)
                        const barWidth = (item.co2 / maxCO2) * 100

                        return (
                            <MotionCard
                                key={item.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.3, delay: index * 0.03 }}
                                bg="white"
                                borderRadius="2xl"
                                boxShadow="sm"
                                border="1px solid"
                                borderColor="gray.100"
                                overflow="hidden"
                                _hover={{
                                    boxShadow: 'lg',
                                    transform: 'translateY(-4px)',
                                    borderColor: 'emerald.200'
                                }}
                                cursor="pointer"
                            >
                                <CardBody p={4}>
                                    <HStack justify="space-between" mb={2}>
                                        <Badge
                                            bg={co2Info.bg}
                                            color={co2Info.color}
                                            px={2}
                                            py={0.5}
                                            borderRadius="full"
                                            fontSize="xs"
                                            fontWeight="600"
                                        >
                                            {co2Info.level}
                                        </Badge>
                                        <Text fontSize="xs" color="gray.500">{item.category}</Text>
                                    </HStack>

                                    <Heading size="md" mb={1} color="gray.800">
                                        {item.name}
                                    </Heading>

                                    <HStack mb={3}>
                                        <Text fontSize="sm" color="gray.500">
                                            ₹{item.price}/{item.unit}
                                        </Text>
                                    </HStack>

                                    {/* CO2 Bar */}
                                    <Box mb={3}>
                                        <HStack justify="space-between" mb={1}>
                                            <Text fontSize="xs" color="gray.500">CO₂ per kg</Text>
                                            <Text fontSize="sm" fontWeight="700" color={co2Info.color}>
                                                {item.co2} kg
                                            </Text>
                                        </HStack>
                                        <Progress
                                            value={barWidth}
                                            size="sm"
                                            colorScheme={barColor}
                                            borderRadius="full"
                                            bg="gray.100"
                                        />
                                    </Box>

                                    {/* Diet Tags */}
                                    <HStack spacing={1} mb={3} flexWrap="wrap">
                                        {item.diet.map(d => (
                                            <Badge
                                                key={d}
                                                variant="outline"
                                                colorScheme="gray"
                                                fontSize="xs"
                                                borderRadius="full"
                                            >
                                                {d}
                                            </Badge>
                                        ))}
                                    </HStack>

                                    <Button
                                        size="sm"
                                        w="full"
                                        bg="emerald.500"
                                        color="white"
                                        borderRadius="xl"
                                        leftIcon={<PlusIcon />}
                                        onClick={() => addToCart(item)}
                                        _hover={{ bg: 'emerald.600' }}
                                    >
                                        Add to Cart
                                    </Button>
                                </CardBody>
                            </MotionCard>
                        )
                    })}
                </SimpleGrid>

                {filteredItems.length === 0 && (
                    <Box textAlign="center" py={20}>
                        <Text fontSize="xl" color="gray.500">No items found</Text>
                        <Text color="gray.400">Try adjusting your filters</Text>
                    </Box>
                )}
            </Container>

            {/* Floating Cart Summary */}
            {cart.length > 0 && (
                <Box
                    position="fixed"
                    bottom={0}
                    left={0}
                    right={0}
                    bg="white"
                    borderTop="1px solid"
                    borderColor="gray.200"
                    boxShadow="0 -4px 20px rgba(0,0,0,0.1)"
                    p={4}
                >
                    <Container maxW="6xl">
                        <HStack justify="space-between">
                            <HStack spacing={6}>
                                <HStack>
                                    <Box color="emerald.500"><CartIcon /></Box>
                                    <Text fontWeight="600">{cartStats.totalItems} items</Text>
                                </HStack>
                                <Text color="gray.500">|</Text>
                                <HStack>
                                    <Box color="emerald.500"><LeafIcon /></Box>
                                    <Text fontWeight="600" color="emerald.600">
                                        {cartStats.totalCO2.toFixed(1)} kg CO₂
                                    </Text>
                                </HStack>
                                <Text color="gray.500">|</Text>
                                <Text fontWeight="600">₹{cartStats.totalPrice.toFixed(0)}</Text>
                            </HStack>
                            <Button
                                bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                color="white"
                                borderRadius="xl"
                                px={8}
                                _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                            >
                                Checkout & Track CO₂
                            </Button>
                        </HStack>
                    </Container>
                </Box>
            )}
        </Box>
    )
}
