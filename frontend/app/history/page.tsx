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
    Card,
    CardBody,
    Spinner,
    Button,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface Receipt {
    id: string
    receipt_id: string
    total_cost: number
    total_co2: number
    created_at: string
    items: Array<{
        name: string
        co2_total: number
    }>
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Icons
const HistoryIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 3v5h5" />
        <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
        <path d="M12 7v5l4 2" />
    </svg>
)

export default function HistoryPage() {
    const { user, loading: authLoading } = useAuth()
    const [receipts, setReceipts] = useState<Receipt[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (user?.id) {
            fetchReceipts()
        } else if (!authLoading) {
            setLoading(false)
        }
    }, [user, authLoading])

    const fetchReceipts = async () => {
        if (!user?.id) return

        try {
            const response = await fetch(`${API_URL}/api/v1/receipts/user/${user.id}`)
            if (response.ok) {
                const data = await response.json()
                setReceipts(data)
            }
        } catch (error) {
            console.error('Fetch receipts error:', error)
        } finally {
            setLoading(false)
        }
    }

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr)
        return date.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        })
    }

    if (!authLoading && !user) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack gap={6}>
                    <Text fontSize="4xl">🔒</Text>
                    <Heading size="md" color="gray.700">Sign in to view your history</Heading>
                    <Link href="/auth/signin">
                        <Button colorScheme="green">Sign In</Button>
                    </Link>
                </VStack>
            </Box>
        )
    }

    if (loading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack gap={4}>
                    <Spinner size="xl" color="emerald.500" thickness="4px" />
                    <Text color="gray.600">Loading your receipts...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)"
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
                                <Box color="purple.500"><HistoryIcon /></Box>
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
                                📜 Your Scans
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Receipt History
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            View all your scanned receipts and track your carbon footprint over time.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="4xl" mt={-6}>
                {/* Stats Summary */}
                <SimpleGrid columns={{ base: 2, md: 3 }} gap={4} mb={8}>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text color="gray.500" fontSize="sm">Total Receipts</Text>
                            <Text fontSize="3xl" fontWeight="800" color="gray.800">
                                {receipts.length}
                            </Text>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text color="gray.500" fontSize="sm">Total CO₂</Text>
                            <Text fontSize="3xl" fontWeight="800" color="emerald.500">
                                {receipts.reduce((sum, r) => sum + (r.total_co2 || 0), 0).toFixed(1)} kg
                            </Text>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg" display={{ base: 'none', md: 'block' }}>
                        <CardBody textAlign="center">
                            <Text color="gray.500" fontSize="sm">Total Spent</Text>
                            <Text fontSize="3xl" fontWeight="800" color="blue.500">
                                ₹{receipts.reduce((sum, r) => sum + (r.total_cost || 0), 0).toFixed(0)}
                            </Text>
                        </CardBody>
                    </Card>
                </SimpleGrid>

                {/* Receipts List */}
                <VStack gap={4} align="stretch">
                    {receipts.length > 0 ? receipts.map((receipt, i) => (
                        <MotionCard
                            key={receipt.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.05 }}
                            bg="white"
                            borderRadius="2xl"
                            boxShadow="sm"
                            _hover={{ boxShadow: 'md' }}
                        >
                            <CardBody>
                                <HStack justify="space-between" align="start">
                                    <VStack align="start" gap={2}>
                                        <HStack>
                                            <Text fontSize="xl">🧾</Text>
                                            <Heading size="sm" color="gray.700">
                                                Receipt #{receipt.receipt_id?.slice(0, 8) || i + 1}
                                            </Heading>
                                        </HStack>
                                        <Text color="gray.500" fontSize="sm">
                                            {formatDate(receipt.created_at)}
                                        </Text>
                                        <HStack flexWrap="wrap" gap={2}>
                                            {receipt.items?.slice(0, 3).map((item, j) => (
                                                <Badge key={j} colorScheme="gray" fontSize="xs">
                                                    {item.name}
                                                </Badge>
                                            ))}
                                            {(receipt.items?.length || 0) > 3 && (
                                                <Badge colorScheme="gray" fontSize="xs">
                                                    +{receipt.items.length - 3} more
                                                </Badge>
                                            )}
                                        </HStack>
                                    </VStack>
                                    <VStack align="end" gap={1}>
                                        <Badge colorScheme="green" fontSize="md" px={3} py={1}>
                                            {receipt.total_co2?.toFixed(1) || 0} kg CO₂
                                        </Badge>
                                        <Text color="gray.600" fontWeight="600">
                                            ₹{receipt.total_cost?.toFixed(0) || 0}
                                        </Text>
                                    </VStack>
                                </HStack>
                            </CardBody>
                        </MotionCard>
                    )) : (
                        <Card bg="white" borderRadius="2xl" boxShadow="sm">
                            <CardBody py={12} textAlign="center">
                                <Text fontSize="4xl" mb={4}>📸</Text>
                                <Heading size="md" color="gray.700" mb={2}>No receipts yet</Heading>
                                <Text color="gray.500" mb={6}>
                                    Scan your first receipt to start tracking your carbon footprint
                                </Text>
                                <Link href="/scan">
                                    <Button colorScheme="green">Scan Receipt</Button>
                                </Link>
                            </CardBody>
                        </Card>
                    )}
                </VStack>
            </Container>
        </Box>
    )
}
