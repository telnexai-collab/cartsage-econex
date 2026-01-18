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
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)

interface DayData {
    date: string
    co2_kg: number
    receipts_count: number
    level: number
}

interface CalendarData {
    current_month: string
    days: DayData[]
    week_summary: {
        total_co2: number
        daily_avg: number
    }
    month_summary: {
        month: string
        total_co2: number
        daily_avg: number
        total_receipts: number
    }
    streak: number
    heat_map_stats: {
        low_days: number
        medium_days: number
        high_days: number
        very_high_days: number
    }
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const CalendarIcon = () => (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
)

const getLevelColor = (level: number) => {
    switch (level) {
        case 0: return 'gray.100'
        case 1: return 'green.200'
        case 2: return 'yellow.300'
        case 3: return 'orange.400'
        case 4: return 'red.500'
        default: return 'gray.100'
    }
}

export default function CalendarPage() {
    const { user } = useAuth()
    const [data, setData] = useState<CalendarData | null>(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        if (user?.id) {
            fetchCalendar()
        } else {
            setLoading(false)
        }
    }, [user])

    const fetchCalendar = async () => {
        try {
            const response = await fetch(`${API_URL}/api/v1/calendar/${user?.id}`)
            if (response.ok) {
                setData(await response.json())
            }
        } catch (error) {
            console.error('Fetch calendar error:', error)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <Spinner size="xl" color="blue.500" thickness="4px" />
            </Box>
        )
    }

    const weeks: DayData[][] = []
    if (data?.days) {
        for (let i = 0; i < data.days.length; i += 7) {
            weeks.push(data.days.slice(i, i + 7))
        }
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero Section */}
            <Box
                bg="linear-gradient(135deg, #3b82f6 0%, #2563eb 50%, #1d4ed8 100%)"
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
                                <Box color="blue.500"><CalendarIcon /></Box>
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
                                📅 Daily Tracking
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Carbon Calendar
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            View your daily carbon footprint as a heat map. Track trends and identify high-impact days.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Stats */}
                <SimpleGrid columns={{ base: 2, md: 4 }} gap={4} mb={8}>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text fontSize="3xl" fontWeight="800" color="blue.500">
                                {data?.month_summary?.total_co2?.toFixed(1) || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">kg this month</Text>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text fontSize="3xl" fontWeight="800" color="gray.800">
                                {data?.month_summary?.daily_avg?.toFixed(1) || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">kg daily avg</Text>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text fontSize="3xl" fontWeight="800" color="orange.500">
                                {data?.streak || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">day streak 🔥</Text>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="2xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Text fontSize="3xl" fontWeight="800" color="emerald.500">
                                {data?.month_summary?.total_receipts || 0}
                            </Text>
                            <Text fontSize="sm" color="gray.500">receipts</Text>
                        </CardBody>
                    </Card>
                </SimpleGrid>

                {/* Calendar Heat Map */}
                <Card bg="white" borderRadius="2xl" boxShadow="sm" mb={8}>
                    <CardBody>
                        <HStack justify="space-between" mb={6}>
                            <Heading size="md" color="gray.800">
                                {data?.month_summary?.month || 'This Month'}
                            </Heading>
                            <HStack gap={2}>
                                <Text fontSize="xs" color="gray.500">Less</Text>
                                {[0, 1, 2, 3, 4].map(level => (
                                    <Box
                                        key={level}
                                        w="12px"
                                        h="12px"
                                        bg={getLevelColor(level)}
                                        borderRadius="sm"
                                    />
                                ))}
                                <Text fontSize="xs" color="gray.500">More</Text>
                            </HStack>
                        </HStack>

                        <SimpleGrid columns={7} gap={2}>
                            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                                <Text key={day} textAlign="center" fontSize="xs" color="gray.500" fontWeight="600">
                                    {day}
                                </Text>
                            ))}
                            {data?.days?.map((day, i) => (
                                <MotionBox
                                    key={day.date}
                                    initial={{ opacity: 0, scale: 0.8 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ delay: i * 0.01 }}
                                    w="full"
                                    pt="100%"
                                    position="relative"
                                    cursor="pointer"
                                    title={`${day.date}: ${day.co2_kg}kg CO₂, ${day.receipts_count} receipts`}
                                >
                                    <Box
                                        position="absolute"
                                        top={0}
                                        left={0}
                                        right={0}
                                        bottom={0}
                                        bg={getLevelColor(day.level)}
                                        borderRadius="md"
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        _hover={{ transform: 'scale(1.1)' }}
                                        transition="all 0.2s"
                                    >
                                        <Text fontSize="xs" color={day.level > 2 ? 'white' : 'gray.600'}>
                                            {parseInt(day.date.split('-')[2])}
                                        </Text>
                                    </Box>
                                </MotionBox>
                            ))}
                        </SimpleGrid>
                    </CardBody>
                </Card>

                {/* Heat Map Stats */}
                <Card bg="white" borderRadius="2xl" boxShadow="sm">
                    <CardBody>
                        <Heading size="md" color="gray.800" mb={4}>Impact Distribution</Heading>
                        <SimpleGrid columns={4} gap={4}>
                            {[
                                { label: 'Low Impact', count: data?.heat_map_stats?.low_days || 0, color: 'green' },
                                { label: 'Medium', count: data?.heat_map_stats?.medium_days || 0, color: 'yellow' },
                                { label: 'High', count: data?.heat_map_stats?.high_days || 0, color: 'orange' },
                                { label: 'Very High', count: data?.heat_map_stats?.very_high_days || 0, color: 'red' },
                            ].map(stat => (
                                <Box key={stat.label} textAlign="center" p={4} bg={`${stat.color}.50`} borderRadius="xl">
                                    <Text fontSize="2xl" fontWeight="800" color={`${stat.color}.600`}>
                                        {stat.count}
                                    </Text>
                                    <Text fontSize="xs" color="gray.600">{stat.label}</Text>
                                </Box>
                            ))}
                        </SimpleGrid>
                    </CardBody>
                </Card>
            </Container>
        </Box>
    )
}
