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
    Badge,
    Progress,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    useToast,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    Spinner,
    Divider,
    Avatar,
    Icon,
    CircularProgress,
    CircularProgressLabel,
    Alert,
    AlertIcon,
    AlertTitle,
    AlertDescription,
    SimpleGrid,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Service icons
const ServiceIcon = ({ name }: { name: string }) => {
    const icons: Record<string, string> = {
        gpay: '💳',
        phonepe: '📱',
        paytm: '💰',
        swiggy: '🍕',
        zomato: '🍔',
        bigbasket: '🧺',
        zepto: '⚡',
        blinkit: '🛒',
        amazon: '📦',
    }
    return <Text fontSize="3xl">{icons[name] || '🔗'}</Text>
}

interface Service {
    id: string
    name: string
    type: string
    icon: string
    description: string
    supported: boolean
}

interface ConnectedService {
    id: string
    service_name: string
    display_name: string
    icon: string
    connected: boolean
    last_synced: string
    transactions_count: number
    total_carbon_kg: number
}

interface Transaction {
    id: string
    merchant_name: string
    merchant_icon: string
    merchant_category: string
    amount_inr: number
    carbon_kg: number
    timestamp: string
    items_estimated: string[]
    confidence_score: number
}

interface WeeklyReport {
    week_start: string
    week_end: string
    total_transactions: number
    total_spend_inr: number
    total_carbon_kg: number
    carbon_by_category: Record<string, number>
    top_merchants: Array<{ name: string; carbon_kg: number; count: number; icon: string }>
    ai_insights: string[]
    reduction_suggestions: Array<{
        title: string
        description: string
        potential_savings_kg: number
        difficulty: string
        icon: string
    }>
    eco_score: number
    grade: string
}

export default function ConnectServicesPage() {
    const [services, setServices] = useState<Service[]>([])
    const [connectedServices, setConnectedServices] = useState<ConnectedService[]>([])
    const [transactions, setTransactions] = useState<Transaction[]>([])
    const [weeklyReport, setWeeklyReport] = useState<WeeklyReport | null>(null)
    const [loading, setLoading] = useState(true)
    const [connecting, setConnecting] = useState<string | null>(null)
    const [syncing, setSyncing] = useState(false)
    const { isOpen, onOpen, onClose } = useDisclosure()
    const [selectedService, setSelectedService] = useState<Service | null>(null)
    const toast = useToast()

    const userId = typeof window !== 'undefined' ? localStorage.getItem('user_id') || 'demo-user' : 'demo-user'

    useEffect(() => {
        fetchData()
    }, [])

    const fetchData = async () => {
        try {
            // Fetch available services
            const servicesRes = await fetch(`${API_URL}/api/v1/auto-tracker/services`)
            if (servicesRes.ok) {
                const data = await servicesRes.json()
                setServices(data.services)
            }

            // Fetch connected services
            const connectedRes = await fetch(`${API_URL}/api/v1/auto-tracker/connected/${userId}`)
            if (connectedRes.ok) {
                const data = await connectedRes.json()
                setConnectedServices(data.services)
            }

            // Fetch transactions
            const txnRes = await fetch(`${API_URL}/api/v1/auto-tracker/transactions/${userId}?days=30`)
            if (txnRes.ok) {
                const data = await txnRes.json()
                setTransactions(data.transactions || [])
            }

            // Fetch weekly report
            const reportRes = await fetch(`${API_URL}/api/v1/auto-tracker/report/weekly/${userId}`)
            if (reportRes.ok) {
                const data = await reportRes.json()
                setWeeklyReport(data.report)
            }

        } catch (error) {
            console.error('Error fetching data:', error)
        } finally {
            setLoading(false)
        }
    }

    const connectService = async (service: Service) => {
        setConnecting(service.id)
        try {
            const res = await fetch(`${API_URL}/api/v1/auto-tracker/connect`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    service_type: service.type,
                    service_name: service.id,
                })
            })

            if (res.ok) {
                toast({
                    title: '🎉 Connected!',
                    description: `Successfully linked ${service.name}. Syncing your transactions...`,
                    status: 'success',
                    duration: 4000,
                })
                // Refresh data
                await fetchData()
            }
        } catch (error) {
            toast({
                title: 'Connection Failed',
                description: 'Please try again',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setConnecting(null)
            onClose()
        }
    }

    const syncAll = async () => {
        setSyncing(true)
        try {
            for (const service of connectedServices) {
                await fetch(`${API_URL}/api/v1/auto-tracker/sync`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: userId,
                        service_id: service.id,
                        days_back: 30,
                    })
                })
            }
            await fetchData()
            toast({
                title: '✅ Synced!',
                description: 'All transactions updated',
                status: 'success',
                duration: 3000,
            })
        } finally {
            setSyncing(false)
        }
    }

    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr)
        return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    }

    const getCategoryColor = (category: string) => {
        const colors: Record<string, string> = {
            food_delivery: 'orange',
            quick_commerce: 'purple',
            grocery: 'green',
            fast_food: 'red',
            ecommerce: 'blue',
            transport: 'yellow',
            fuel: 'gray',
        }
        return colors[category] || 'gray'
    }

    if (loading) {
        return (
            <Flex minH="100vh" justify="center" align="center" bg="gray.50">
                <VStack spacing={4}>
                    <Spinner size="xl" color="green.500" thickness="4px" />
                    <Text color="gray.600">Loading your connected services...</Text>
                </VStack>
            </Flex>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Flex justify="space-between" align="center">
                    <Box>
                        <Heading size="xl" mb={2}>
                            🔗 Connect Services
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Auto-track your carbon footprint from banks, food apps & groceries
                        </Text>
                    </Box>
                    <HStack spacing={3}>
                        <Button
                            colorScheme="blue"
                            onClick={syncAll}
                            isLoading={syncing}
                            loadingText="Syncing..."
                        >
                            🔄 Sync All
                        </Button>
                        <Button colorScheme="green" onClick={onOpen}>
                            + Connect New
                        </Button>
                    </HStack>
                </Flex>

                {/* Connected Services Summary */}
                <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                    <MotionCard
                        bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                        color="white"
                        whileHover={{ scale: 1.02 }}
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel opacity={0.9}>Connected Services</StatLabel>
                                <StatNumber fontSize="3xl">{connectedServices.length}</StatNumber>
                                <StatHelpText opacity={0.8}>Active integrations</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        bg="linear-gradient(135deg, #11998e 0%, #38ef7d 100%)"
                        color="white"
                        whileHover={{ scale: 1.02 }}
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel opacity={0.9}>Total Transactions</StatLabel>
                                <StatNumber fontSize="3xl">{weeklyReport?.total_transactions || 0}</StatNumber>
                                <StatHelpText opacity={0.8}>This week</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        bg="linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
                        color="white"
                        whileHover={{ scale: 1.02 }}
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel opacity={0.9}>Weekly Carbon</StatLabel>
                                <StatNumber fontSize="3xl">{weeklyReport?.total_carbon_kg?.toFixed(1) || 0} kg</StatNumber>
                                <StatHelpText opacity={0.8}>CO₂ tracked</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        bg="linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
                        color="white"
                        whileHover={{ scale: 1.02 }}
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel opacity={0.9}>Eco Score</StatLabel>
                                <StatNumber fontSize="3xl">{weeklyReport?.eco_score || 0}/100</StatNumber>
                                <StatHelpText opacity={0.8}>Grade: {weeklyReport?.grade || 'N/A'}</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </Grid>

                {/* Connected Services Cards */}
                <Card bg="white" borderRadius="xl" shadow="sm">
                    <CardHeader>
                        <Heading size="md">🔌 Your Connected Services</Heading>
                    </CardHeader>
                    <CardBody>
                        {connectedServices.length === 0 ? (
                            <Alert status="info" borderRadius="lg">
                                <AlertIcon />
                                <Box>
                                    <AlertTitle>No services connected yet</AlertTitle>
                                    <AlertDescription>
                                        Connect your GPay, Swiggy, or BigBasket to auto-track carbon!
                                    </AlertDescription>
                                </Box>
                            </Alert>
                        ) : (
                            <SimpleGrid columns={3} spacing={4}>
                                {connectedServices.map((service) => (
                                    <MotionCard
                                        key={service.id}
                                        bg="gray.50"
                                        borderRadius="xl"
                                        whileHover={{ scale: 1.02 }}
                                    >
                                        <CardBody>
                                            <HStack spacing={4}>
                                                <ServiceIcon name={service.service_name} />
                                                <Box flex={1}>
                                                    <Text fontWeight="bold">{service.display_name}</Text>
                                                    <Text fontSize="sm" color="gray.500">
                                                        {service.transactions_count} transactions
                                                    </Text>
                                                    <Text fontSize="sm" color="green.600" fontWeight="medium">
                                                        {service.total_carbon_kg.toFixed(1)} kg CO₂
                                                    </Text>
                                                </Box>
                                                <Badge colorScheme="green" variant="subtle" fontSize="xs">
                                                    Connected
                                                </Badge>
                                            </HStack>
                                        </CardBody>
                                    </MotionCard>
                                ))}
                            </SimpleGrid>
                        )}
                    </CardBody>
                </Card>

                {/* Weekly Report & AI Insights */}
                {weeklyReport && (
                    <Grid templateColumns="2fr 1fr" gap={6}>
                        {/* AI Insights */}
                        <Card bg="white" borderRadius="xl" shadow="sm">
                            <CardHeader>
                                <Heading size="md">🤖 AI Carbon Insights</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4} align="stretch">
                                    {weeklyReport.ai_insights.map((insight, idx) => (
                                        <MotionBox
                                            key={idx}
                                            p={4}
                                            bg="blue.50"
                                            borderRadius="lg"
                                            borderLeft="4px solid"
                                            borderColor="blue.400"
                                            initial={{ opacity: 0, x: -20 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            transition={{ delay: idx * 0.1 }}
                                        >
                                            <Text>{insight}</Text>
                                        </MotionBox>
                                    ))}
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Eco Score Gauge */}
                        <Card bg="white" borderRadius="xl" shadow="sm">
                            <CardHeader>
                                <Heading size="md">🌱 Your Eco Score</Heading>
                            </CardHeader>
                            <CardBody>
                                <VStack spacing={4}>
                                    <CircularProgress
                                        value={weeklyReport.eco_score}
                                        size="150px"
                                        thickness="12px"
                                        color={weeklyReport.eco_score >= 70 ? 'green.400' : weeklyReport.eco_score >= 40 ? 'yellow.400' : 'red.400'}
                                    >
                                        <CircularProgressLabel>
                                            <VStack spacing={0}>
                                                <Text fontSize="2xl" fontWeight="bold">{weeklyReport.eco_score}</Text>
                                                <Text fontSize="sm" color="gray.500">of 100</Text>
                                            </VStack>
                                        </CircularProgressLabel>
                                    </CircularProgress>
                                    <Badge
                                        colorScheme={weeklyReport.grade === 'A' ? 'green' : weeklyReport.grade === 'B' ? 'blue' : 'orange'}
                                        fontSize="lg"
                                        px={4}
                                        py={1}
                                        borderRadius="full"
                                    >
                                        Grade: {weeklyReport.grade}
                                    </Badge>
                                    <Text fontSize="sm" color="gray.600" textAlign="center">
                                        {weeklyReport.eco_score >= 70
                                            ? "Excellent! You're a carbon champion! 🏆"
                                            : weeklyReport.eco_score >= 40
                                                ? "Good progress! Keep reducing! 💪"
                                                : "Room for improvement! Check our tips 📈"}
                                    </Text>
                                </VStack>
                            </CardBody>
                        </Card>
                    </Grid>
                )}

                {/* Reduction Suggestions */}
                {weeklyReport?.reduction_suggestions && (
                    <Card bg="white" borderRadius="xl" shadow="sm">
                        <CardHeader>
                            <Heading size="md">💡 Reduction Suggestions</Heading>
                        </CardHeader>
                        <CardBody>
                            <SimpleGrid columns={4} spacing={4}>
                                {weeklyReport.reduction_suggestions.map((suggestion, idx) => (
                                    <MotionCard
                                        key={idx}
                                        bg="green.50"
                                        borderRadius="xl"
                                        whileHover={{ scale: 1.03 }}
                                        cursor="pointer"
                                    >
                                        <CardBody>
                                            <VStack align="start" spacing={2}>
                                                <Text fontSize="2xl">{suggestion.icon}</Text>
                                                <Text fontWeight="bold">{suggestion.title}</Text>
                                                <Text fontSize="sm" color="gray.600">
                                                    {suggestion.description}
                                                </Text>
                                                <Badge colorScheme="green" variant="solid">
                                                    Save {suggestion.potential_savings_kg} kg CO₂
                                                </Badge>
                                                <Badge
                                                    colorScheme={suggestion.difficulty === 'easy' ? 'green' : 'yellow'}
                                                    variant="outline"
                                                >
                                                    {suggestion.difficulty}
                                                </Badge>
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>
                                ))}
                            </SimpleGrid>
                        </CardBody>
                    </Card>
                )}

                {/* Recent Transactions */}
                <Card bg="white" borderRadius="xl" shadow="sm">
                    <CardHeader>
                        <Flex justify="space-between" align="center">
                            <Heading size="md">📋 Recent Auto-Tracked Transactions</Heading>
                            <Text color="gray.500" fontSize="sm">Last 30 days</Text>
                        </Flex>
                    </CardHeader>
                    <CardBody>
                        <Table variant="simple" size="sm">
                            <Thead>
                                <Tr>
                                    <Th>Merchant</Th>
                                    <Th>Category</Th>
                                    <Th isNumeric>Amount</Th>
                                    <Th isNumeric>Carbon</Th>
                                    <Th>Items (AI Estimated)</Th>
                                    <Th>Date</Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {transactions.slice(0, 20).map((txn) => (
                                    <Tr key={txn.id} _hover={{ bg: 'gray.50' }}>
                                        <Td>
                                            <HStack>
                                                <Text fontSize="lg">{txn.merchant_icon}</Text>
                                                <Text fontWeight="medium">{txn.merchant_name}</Text>
                                            </HStack>
                                        </Td>
                                        <Td>
                                            <Badge colorScheme={getCategoryColor(txn.merchant_category)} variant="subtle">
                                                {txn.merchant_category.replace('_', ' ')}
                                            </Badge>
                                        </Td>
                                        <Td isNumeric fontWeight="medium">₹{txn.amount_inr}</Td>
                                        <Td isNumeric>
                                            <Badge colorScheme={txn.carbon_kg > 2 ? 'red' : 'green'}>
                                                {txn.carbon_kg} kg
                                            </Badge>
                                        </Td>
                                        <Td>
                                            <Text fontSize="xs" color="gray.500" noOfLines={1}>
                                                {txn.items_estimated?.join(', ') || '-'}
                                            </Text>
                                        </Td>
                                        <Td fontSize="sm" color="gray.600">{formatDate(txn.timestamp)}</Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </CardBody>
                </Card>
            </VStack>

            {/* Connect Service Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="xl">
                <ModalOverlay backdropFilter="blur(4px)" />
                <ModalContent borderRadius="xl">
                    <ModalHeader>
                        🔗 Connect a Service
                        <Text fontSize="sm" fontWeight="normal" color="gray.500">
                            Link your payment apps to auto-track carbon
                        </Text>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody pb={6}>
                        <Tabs variant="soft-rounded" colorScheme="green">
                            <TabList mb={4}>
                                <Tab>💳 UPI/Payments</Tab>
                                <Tab>🍕 Food Apps</Tab>
                                <Tab>🛒 Grocery</Tab>
                            </TabList>
                            <TabPanels>
                                <TabPanel>
                                    <SimpleGrid columns={2} spacing={4}>
                                        {services.filter(s => s.type === 'upi').map((service) => (
                                            <MotionCard
                                                key={service.id}
                                                bg="gray.50"
                                                borderRadius="xl"
                                                cursor="pointer"
                                                onClick={() => connectService(service)}
                                                whileHover={{ scale: 1.02 }}
                                                whileTap={{ scale: 0.98 }}
                                            >
                                                <CardBody>
                                                    <HStack spacing={4}>
                                                        <ServiceIcon name={service.id} />
                                                        <Box flex={1}>
                                                            <Text fontWeight="bold">{service.name}</Text>
                                                            <Text fontSize="xs" color="gray.500">
                                                                {service.description}
                                                            </Text>
                                                        </Box>
                                                        {connecting === service.id ? (
                                                            <Spinner size="sm" color="green.500" />
                                                        ) : (
                                                            <Badge colorScheme="green">Connect</Badge>
                                                        )}
                                                    </HStack>
                                                </CardBody>
                                            </MotionCard>
                                        ))}
                                    </SimpleGrid>
                                </TabPanel>
                                <TabPanel>
                                    <SimpleGrid columns={2} spacing={4}>
                                        {services.filter(s => s.type === 'food_app').map((service) => (
                                            <MotionCard
                                                key={service.id}
                                                bg="gray.50"
                                                borderRadius="xl"
                                                cursor="pointer"
                                                onClick={() => connectService(service)}
                                                whileHover={{ scale: 1.02 }}
                                            >
                                                <CardBody>
                                                    <HStack spacing={4}>
                                                        <ServiceIcon name={service.id} />
                                                        <Box flex={1}>
                                                            <Text fontWeight="bold">{service.name}</Text>
                                                            <Text fontSize="xs" color="gray.500">
                                                                {service.description}
                                                            </Text>
                                                        </Box>
                                                        {connecting === service.id ? (
                                                            <Spinner size="sm" color="green.500" />
                                                        ) : (
                                                            <Badge colorScheme="green">Connect</Badge>
                                                        )}
                                                    </HStack>
                                                </CardBody>
                                            </MotionCard>
                                        ))}
                                    </SimpleGrid>
                                </TabPanel>
                                <TabPanel>
                                    <SimpleGrid columns={2} spacing={4}>
                                        {services.filter(s => s.type === 'grocery_app' || s.type === 'ecommerce').map((service) => (
                                            <MotionCard
                                                key={service.id}
                                                bg="gray.50"
                                                borderRadius="xl"
                                                cursor="pointer"
                                                onClick={() => connectService(service)}
                                                whileHover={{ scale: 1.02 }}
                                            >
                                                <CardBody>
                                                    <HStack spacing={4}>
                                                        <ServiceIcon name={service.id} />
                                                        <Box flex={1}>
                                                            <Text fontWeight="bold">{service.name}</Text>
                                                            <Text fontSize="xs" color="gray.500">
                                                                {service.description}
                                                            </Text>
                                                        </Box>
                                                        {connecting === service.id ? (
                                                            <Spinner size="sm" color="green.500" />
                                                        ) : (
                                                            <Badge colorScheme="green">Connect</Badge>
                                                        )}
                                                    </HStack>
                                                </CardBody>
                                            </MotionCard>
                                        ))}
                                    </SimpleGrid>
                                </TabPanel>
                            </TabPanels>
                        </Tabs>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Box>
    )
}
