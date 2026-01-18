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
    Spinner,
    IconButton,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface ShoppingItem {
    name: string
    quantity: number
    unit: string
    category: string
    estimated_co2: number
    estimated_price: number
    eco_alternative: {
        name: string
        co2_savings: number
        new_co2: number
    } | null
}

interface ShoppingList {
    id: string
    name: string
    items: ShoppingItem[]
    total_co2: number
    optimized_co2: number
    co2_savings: number
    total_price: number
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const ShoppingIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
)

const PlusIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="12" y1="5" x2="12" y2="19" />
        <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
)

export default function ShoppingListPage() {
    const { user } = useAuth()
    const [loading, setLoading] = useState(false)
    const [list, setList] = useState<ShoppingList | null>(null)
    const [items, setItems] = useState<Array<{ name: string, quantity: string, unit: string }>>([
        { name: '', quantity: '1', unit: 'kg' }
    ])
    const [aiPrompt, setAiPrompt] = useState('')

    const addItem = () => {
        setItems([...items, { name: '', quantity: '1', unit: 'kg' }])
    }

    const updateItem = (index: number, field: string, value: string) => {
        const newItems = [...items]
        newItems[index] = { ...newItems[index], [field]: value }
        setItems(newItems)
    }

    const generateList = async () => {
        setLoading(true)
        try {
            const validItems = items.filter(i => i.name.trim())
            const response = await fetch(`${API_URL}/api/v1/shopping-list/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user?.id || 'guest',
                    items: validItems.map(i => ({
                        name: i.name,
                        quantity: parseFloat(i.quantity),
                        unit: i.unit
                    })),
                    optimize: true
                })
            })
            if (response.ok) {
                setList(await response.json())
            }
        } catch (error) {
            console.error('Generate list error:', error)
        } finally {
            setLoading(false)
        }
    }

    const generateFromAI = async () => {
        if (!aiPrompt.trim()) return

        setLoading(true)
        try {
            const response = await fetch(
                `${API_URL}/api/v1/shopping-list/generate-ai?user_id=${user?.id || 'guest'}&prompt=${encodeURIComponent(aiPrompt)}`,
                { method: 'POST' }
            )
            if (response.ok) {
                setList(await response.json())
            }
        } catch (error) {
            console.error('AI generate error:', error)
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #14b8a6 0%, #0d9488 50%, #0f766e 100%)"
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
                                <Box color="teal.500"><ShoppingIcon /></Box>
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
                                🛒 AI-Optimized
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Smart Shopping List
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            Create eco-optimized shopping lists with automatic CO₂ calculations and sustainable alternatives.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="4xl" mt={-6}>
                {/* AI Generate */}
                <Card bg="white" borderRadius="2xl" boxShadow="xl" mb={6}>
                    <CardBody>
                        <Heading size="md" color="gray.800" mb={4}>🤖 AI Generate</Heading>
                        <HStack gap={4}>
                            <Input
                                placeholder="e.g., Weekly groceries for vegetarian family of 4..."
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                borderRadius="xl"
                                flex={1}
                            />
                            <Button
                                colorScheme="teal"
                                borderRadius="xl"
                                onClick={generateFromAI}
                                isLoading={loading}
                            >
                                Generate
                            </Button>
                        </HStack>
                    </CardBody>
                </Card>

                {/* Manual Input */}
                <Card bg="white" borderRadius="2xl" boxShadow="sm" mb={6}>
                    <CardBody>
                        <HStack justify="space-between" mb={4}>
                            <Heading size="md" color="gray.800">Or Add Items Manually</Heading>
                            <IconButton
                                aria-label="Add item"
                                icon={<PlusIcon />}
                                size="sm"
                                colorScheme="teal"
                                variant="outline"
                                borderRadius="full"
                                onClick={addItem}
                            />
                        </HStack>
                        <VStack gap={3} align="stretch">
                            {items.map((item, i) => (
                                <HStack key={i} gap={3}>
                                    <Input
                                        placeholder="Item name"
                                        value={item.name}
                                        onChange={(e) => updateItem(i, 'name', e.target.value)}
                                        borderRadius="xl"
                                        flex={2}
                                    />
                                    <Input
                                        type="number"
                                        value={item.quantity}
                                        onChange={(e) => updateItem(i, 'quantity', e.target.value)}
                                        borderRadius="xl"
                                        w="80px"
                                    />
                                    <select
                                        value={item.unit}
                                        onChange={(e) => updateItem(i, 'unit', e.target.value)}
                                        style={{
                                            padding: '8px 12px',
                                            borderRadius: '12px',
                                            border: '1px solid #E2E8F0'
                                        }}
                                    >
                                        <option value="kg">kg</option>
                                        <option value="g">g</option>
                                        <option value="L">L</option>
                                        <option value="pcs">pcs</option>
                                    </select>
                                </HStack>
                            ))}
                        </VStack>
                        <Button
                            colorScheme="teal"
                            w="full"
                            mt={4}
                            borderRadius="xl"
                            onClick={generateList}
                            isLoading={loading}
                        >
                            Calculate CO₂ & Find Alternatives
                        </Button>
                    </CardBody>
                </Card>

                {/* Results */}
                {list && (
                    <VStack gap={6} align="stretch">
                        {/* Stats */}
                        <SimpleGrid columns={3} gap={4}>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody textAlign="center">
                                    <Text fontSize="2xl" fontWeight="800" color="gray.800">
                                        {list.total_co2.toFixed(1)}
                                    </Text>
                                    <Text fontSize="sm" color="gray.500">kg CO₂</Text>
                                </CardBody>
                            </Card>
                            <Card bg="linear-gradient(135deg, #10b981 0%, #059669 100%)" borderRadius="2xl">
                                <CardBody textAlign="center" color="white">
                                    <Text fontSize="2xl" fontWeight="800">
                                        -{list.co2_savings.toFixed(1)}
                                    </Text>
                                    <Text fontSize="sm">kg with swaps</Text>
                                </CardBody>
                            </Card>
                            <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                <CardBody textAlign="center">
                                    <Text fontSize="2xl" fontWeight="800" color="gray.800">
                                        ₹{list.total_price.toFixed(0)}
                                    </Text>
                                    <Text fontSize="sm" color="gray.500">Estimated</Text>
                                </CardBody>
                            </Card>
                        </SimpleGrid>

                        {/* Items */}
                        <Card bg="white" borderRadius="2xl" boxShadow="sm">
                            <CardBody>
                                <Heading size="md" color="gray.800" mb={4}>Your List</Heading>
                                <VStack gap={3} align="stretch">
                                    {list.items.map((item, i) => (
                                        <Box
                                            key={i}
                                            p={4}
                                            bg={item.eco_alternative ? 'orange.50' : 'gray.50'}
                                            borderRadius="xl"
                                            border="1px solid"
                                            borderColor={item.eco_alternative ? 'orange.200' : 'gray.100'}
                                        >
                                            <HStack justify="space-between" mb={item.eco_alternative ? 2 : 0}>
                                                <VStack align="start" gap={0}>
                                                    <Text fontWeight="600">{item.name}</Text>
                                                    <Text fontSize="sm" color="gray.500">
                                                        {item.quantity} {item.unit} • {item.category}
                                                    </Text>
                                                </VStack>
                                                <VStack align="end" gap={0}>
                                                    <Badge colorScheme="gray">{item.estimated_co2.toFixed(2)} kg</Badge>
                                                    <Text fontSize="sm" color="gray.500">₹{item.estimated_price}</Text>
                                                </VStack>
                                            </HStack>
                                            {item.eco_alternative && (
                                                <Box
                                                    mt={2}
                                                    p={2}
                                                    bg="green.50"
                                                    borderRadius="lg"
                                                    border="1px solid"
                                                    borderColor="green.200"
                                                >
                                                    <HStack justify="space-between">
                                                        <Text fontSize="sm" color="green.700">
                                                            💡 Try <b>{item.eco_alternative.name}</b>
                                                        </Text>
                                                        <Badge colorScheme="green">
                                                            -{item.eco_alternative.co2_savings}% CO₂
                                                        </Badge>
                                                    </HStack>
                                                </Box>
                                            )}
                                        </Box>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>
                    </VStack>
                )}
            </Container>
        </Box>
    )
}
