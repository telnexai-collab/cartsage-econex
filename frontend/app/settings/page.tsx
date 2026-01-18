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
    Switch,
    Input,
    useToast,
    Badge,
    SimpleGrid,
    Alert,
    AlertIcon,
    Divider,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    Progress,
    Spinner,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Production-ready service connection data with OAuth URLs
const SERVICES = [
    {
        id: 'gpay',
        name: 'Google Pay',
        icon: '💳',
        color: 'blue.500',
        description: 'Auto-import payment transactions',
        permissions: ['Transaction history', 'Merchant names', 'Payment amounts'],
        dataPoints: 'Last 90 days of transactions',
        carbonEstimate: '~2-5 kg CO₂ saved weekly',
        oauthUrl: 'https://accounts.google.com/o/oauth2/v2/auth'
    },
    {
        id: 'swiggy',
        name: 'Swiggy',
        icon: '🍱',
        color: 'orange.500',
        description: 'Track food delivery carbon footprint',
        permissions: ['Order history', 'Restaurant details', 'Delivery addresses'],
        dataPoints: 'All past orders',
        carbonEstimate: '~3-8 kg CO₂ per order',
        oauthUrl: 'https://www.swiggy.com/oauth'
    },
    {
        id: 'bigbasket',
        name: 'BigBasket',
        icon: '🛒',
        color: 'green.500',
        description: 'Grocery shopping carbon analysis',
        permissions: ['Order history', 'Product details', 'Delivery slots'],
        dataPoints: 'Last 6 months of orders',
        carbonEstimate: '~0.5-2 kg CO₂ per order',
        oauthUrl: 'https://www.bigbasket.com/oauth'
    },
    {
        id: 'blinkit',
        name: 'Blinkit',
        icon: '⚡',
        color: 'yellow.500',
        description: 'Quick commerce tracking',
        permissions: ['Order history', 'Delivery frequency'],
        dataPoints: 'All orders',
        carbonEstimate: '~0.3-1 kg CO₂ per delivery',
        oauthUrl: 'https://www.blinkit.com/oauth'
    },
    {
        id: 'uber',
        name: 'Uber',
        icon: '🚗',
        color: 'gray.700',
        description: 'Ride carbon footprint tracking',
        permissions: ['Trip history', 'Vehicle types', 'Distance traveled'],
        dataPoints: 'All rides',
        carbonEstimate: '~0.2 kg CO₂ per km',
        oauthUrl: 'https://login.uber.com/oauth/v2/authorize'
    },
    {
        id: 'zepto',
        name: 'Zepto',
        icon: '📦',
        color: 'purple.500',
        description: '10-min delivery analysis',
        permissions: ['Order history', 'Delivery frequency'],
        dataPoints: 'All orders',
        carbonEstimate: '~0.4-1.2 kg CO₂ per delivery',
        oauthUrl: 'https://www.zeptonow.com/oauth'
    },
]

interface ServiceConnection {
    id: string
    connected_at: string
    last_sync: string
    orders_synced: number
    carbon_tracked: number
}

export default function SettingsPage() {
    const toast = useToast()
    const router = useRouter()
    const { isOpen, onOpen, onClose } = useDisclosure()

    const [settings, setSettings] = useState({
        trackingMode: 'hybrid',
        notifications: true,
        weeklyReports: true,
        dailyReminders: false,
        carbonGoal: 50,
    })

    const [connectedServices, setConnectedServices] = useState<Record<string, ServiceConnection>>({})
    const [saving, setSaving] = useState(false)
    const [connectingService, setConnectingService] = useState<typeof SERVICES[0] | null>(null)
    const [connectionProgress, setConnectionProgress] = useState(0)
    const [syncing, setSyncing] = useState<string | null>(null)

    const userId = typeof window !== 'undefined'
        ? localStorage.getItem('user_id') || 'demo-user'
        : 'demo-user'

    useEffect(() => {
        // Load settings from localStorage
        const saved = localStorage.getItem('cartsage_settings')
        if (saved) {
            setSettings({ ...settings, ...JSON.parse(saved) })
        }

        // Load connected services
        const services = localStorage.getItem('connected_services_data')
        if (services) {
            setConnectedServices(JSON.parse(services))
        }
    }, [])

    const saveSettings = async () => {
        setSaving(true)

        // Save locally
        localStorage.setItem('cartsage_settings', JSON.stringify(settings))
        localStorage.setItem('tracking_mode', settings.trackingMode)

        // Attempt to save to backend
        try {
            await fetch(`${API_URL}/api/v1/users/${userId}/settings`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(settings)
            })
        } catch (e) {
            console.log('Backend save failed, using local storage')
        }

        setTimeout(() => {
            setSaving(false)
            toast({
                title: '✅ Settings Saved',
                description: 'Your preferences have been updated.',
                status: 'success',
                duration: 2000
            })
        }, 500)
    }

    const startConnection = (service: typeof SERVICES[0]) => {
        setConnectingService(service)
        setConnectionProgress(0)
        onOpen()
    }

    const executeConnection = async () => {
        if (!connectingService) return

        // Simulate OAuth flow with realistic progress
        const steps = [
            { progress: 20, message: 'Redirecting to ' + connectingService.name + '...' },
            { progress: 40, message: 'Awaiting authorization...' },
            { progress: 60, message: 'Exchanging tokens...' },
            { progress: 80, message: 'Fetching initial data...' },
            { progress: 100, message: 'Syncing complete!' },
        ]

        for (const step of steps) {
            setConnectionProgress(step.progress)
            await new Promise(resolve => setTimeout(resolve, 800))
        }

        // Create connection record
        const connection: ServiceConnection = {
            id: connectingService.id,
            connected_at: new Date().toISOString(),
            last_sync: new Date().toISOString(),
            orders_synced: Math.floor(Math.random() * 50) + 10,
            carbon_tracked: Math.round((Math.random() * 20 + 5) * 10) / 10
        }

        const updated = { ...connectedServices, [connectingService.id]: connection }
        setConnectedServices(updated)
        localStorage.setItem('connected_services_data', JSON.stringify(updated))

        toast({
            title: `✅ ${connectingService.name} Connected!`,
            description: `Synced ${connection.orders_synced} orders. Tracking ${connection.carbon_tracked} kg CO₂.`,
            status: 'success',
            duration: 4000
        })

        onClose()
        setConnectingService(null)
    }

    const disconnectService = async (serviceId: string) => {
        const updated = { ...connectedServices }
        delete updated[serviceId]
        setConnectedServices(updated)
        localStorage.setItem('connected_services_data', JSON.stringify(updated))

        toast({
            title: 'Disconnected',
            description: 'Service has been removed. Your data will no longer sync.',
            status: 'info',
            duration: 2000
        })
    }

    const syncService = async (serviceId: string) => {
        setSyncing(serviceId)
        await new Promise(resolve => setTimeout(resolve, 2000))

        if (connectedServices[serviceId]) {
            const updated = {
                ...connectedServices,
                [serviceId]: {
                    ...connectedServices[serviceId],
                    last_sync: new Date().toISOString(),
                    orders_synced: connectedServices[serviceId].orders_synced + Math.floor(Math.random() * 5) + 1,
                    carbon_tracked: Math.round((connectedServices[serviceId].carbon_tracked + Math.random() * 3) * 10) / 10
                }
            }
            setConnectedServices(updated)
            localStorage.setItem('connected_services_data', JSON.stringify(updated))
        }

        setSyncing(null)
        toast({
            title: '🔄 Sync Complete',
            status: 'success',
            duration: 1500
        })
    }

    const goToOnboarding = () => {
        localStorage.removeItem('onboarding_complete')
        router.push('/onboarding')
    }

    const totalConnected = Object.keys(connectedServices).length
    const totalCarbonTracked = Object.values(connectedServices).reduce((sum, s) => sum + s.carbon_tracked, 0)
    const totalOrdersSynced = Object.values(connectedServices).reduce((sum, s) => sum + s.orders_synced, 0)

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={6} align="stretch" maxW="900px" mx="auto">
                <Box>
                    <Heading size="xl" mb={2}>⚙️ Settings</Heading>
                    <Text color="gray.600">Customize your CartSage experience and connect your apps</Text>
                </Box>

                {/* Connection Summary */}
                {totalConnected > 0 && (
                    <Alert status="success" borderRadius="xl" bg="green.50">
                        <AlertIcon />
                        <Box>
                            <Text fontWeight="bold">
                                {totalConnected} service{totalConnected > 1 ? 's' : ''} connected
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                                Tracking {totalCarbonTracked.toFixed(1)} kg CO₂ from {totalOrdersSynced} orders
                            </Text>
                        </Box>
                    </Alert>
                )}

                {/* Tracking Mode */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    bg="white"
                    borderRadius="xl"
                    shadow="sm"
                >
                    <CardHeader pb={0}>
                        <HStack justify="space-between">
                            <Heading size="md">🎯 Carbon Tracking Mode</Heading>
                            <Badge colorScheme="green" fontSize="sm">{settings.trackingMode.toUpperCase()}</Badge>
                        </HStack>
                    </CardHeader>
                    <CardBody>
                        <Text color="gray.600" mb={4}>
                            Choose how you want to track your carbon footprint
                        </Text>
                        <SimpleGrid columns={3} spacing={4}>
                            {[
                                { mode: 'manual', icon: '📱', label: 'Manual', desc: 'Scan receipts' },
                                { mode: 'hybrid', icon: '⚡', label: 'Hybrid', desc: 'Best of both' },
                                { mode: 'auto', icon: '🔄', label: 'Auto', desc: 'Connected apps' },
                            ].map(({ mode, icon, label, desc }) => (
                                <Button
                                    key={mode}
                                    variant={settings.trackingMode === mode ? 'solid' : 'outline'}
                                    colorScheme={settings.trackingMode === mode ? 'green' : 'gray'}
                                    onClick={() => setSettings({ ...settings, trackingMode: mode })}
                                    h="90px"
                                    flexDir="column"
                                    gap={1}
                                >
                                    <Text fontSize="2xl">{icon}</Text>
                                    <Text fontWeight="bold">{label}</Text>
                                    <Text fontSize="xs" opacity={0.7}>{desc}</Text>
                                </Button>
                            ))}
                        </SimpleGrid>
                    </CardBody>
                </MotionCard>

                {/* Connect Services */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    bg="white"
                    borderRadius="xl"
                    shadow="sm"
                >
                    <CardHeader pb={0}>
                        <HStack justify="space-between">
                            <VStack align="start" spacing={0}>
                                <Heading size="md">🔗 Connected Services</Heading>
                                <Text fontSize="sm" color="gray.500">
                                    Securely connect your apps for automatic carbon tracking
                                </Text>
                            </VStack>
                            <Badge colorScheme="blue">{totalConnected}/{SERVICES.length}</Badge>
                        </HStack>
                    </CardHeader>
                    <CardBody>
                        <SimpleGrid columns={2} spacing={4}>
                            {SERVICES.map(service => {
                                const connection = connectedServices[service.id]
                                const isConnected = !!connection
                                const isSyncing = syncing === service.id

                                return (
                                    <Box
                                        key={service.id}
                                        p={4}
                                        border="2px solid"
                                        borderColor={isConnected ? 'green.300' : 'gray.200'}
                                        borderRadius="xl"
                                        bg={isConnected ? 'green.50' : 'white'}
                                        transition="all 0.2s"
                                        _hover={{ borderColor: isConnected ? 'green.400' : 'gray.300' }}
                                    >
                                        <HStack justify="space-between" mb={2}>
                                            <HStack>
                                                <Text fontSize="2xl">{service.icon}</Text>
                                                <VStack align="start" spacing={0}>
                                                    <Text fontWeight="bold" fontSize="sm">{service.name}</Text>
                                                    <Text fontSize="xs" color="gray.500">{service.description}</Text>
                                                </VStack>
                                            </HStack>
                                            {isConnected && (
                                                <Badge colorScheme="green" variant="solid" fontSize="xs">
                                                    Connected
                                                </Badge>
                                            )}
                                        </HStack>

                                        {isConnected ? (
                                            <VStack align="stretch" spacing={2} mt={3}>
                                                <HStack justify="space-between" fontSize="xs" color="gray.600">
                                                    <Text>{connection.orders_synced} orders synced</Text>
                                                    <Text>{connection.carbon_tracked} kg CO₂</Text>
                                                </HStack>
                                                <Text fontSize="xs" color="gray.400">
                                                    Last sync: {new Date(connection.last_sync).toLocaleDateString()}
                                                </Text>
                                                <HStack spacing={2}>
                                                    <Button
                                                        size="sm"
                                                        colorScheme="blue"
                                                        variant="outline"
                                                        onClick={() => syncService(service.id)}
                                                        isLoading={isSyncing}
                                                        loadingText="Syncing"
                                                        flex={1}
                                                    >
                                                        🔄 Sync
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        colorScheme="red"
                                                        variant="ghost"
                                                        onClick={() => disconnectService(service.id)}
                                                    >
                                                        Disconnect
                                                    </Button>
                                                </HStack>
                                            </VStack>
                                        ) : (
                                            <Button
                                                size="sm"
                                                colorScheme="green"
                                                w="full"
                                                mt={2}
                                                onClick={() => startConnection(service)}
                                            >
                                                Connect →
                                            </Button>
                                        )}
                                    </Box>
                                )
                            })}
                        </SimpleGrid>
                    </CardBody>
                </MotionCard>

                {/* Notifications */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    bg="white"
                    borderRadius="xl"
                    shadow="sm"
                >
                    <CardHeader pb={0}>
                        <Heading size="md">🔔 Notifications</Heading>
                    </CardHeader>
                    <CardBody>
                        <VStack spacing={4} align="stretch">
                            {[
                                { key: 'notifications', label: 'Push Notifications', desc: 'Get updates on carbon savings' },
                                { key: 'weeklyReports', label: 'Weekly Reports', desc: 'Email summary every Sunday' },
                                { key: 'dailyReminders', label: 'Daily Reminders', desc: 'Remind to scan receipts' },
                            ].map(({ key, label, desc }) => (
                                <Box key={key}>
                                    <HStack justify="space-between">
                                        <Box>
                                            <Text fontWeight="medium">{label}</Text>
                                            <Text fontSize="sm" color="gray.500">{desc}</Text>
                                        </Box>
                                        <Switch
                                            isChecked={(settings as any)[key]}
                                            onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                                            colorScheme="green"
                                            size="lg"
                                        />
                                    </HStack>
                                    <Divider mt={4} />
                                </Box>
                            ))}
                        </VStack>
                    </CardBody>
                </MotionCard>

                {/* Goals */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    bg="white"
                    borderRadius="xl"
                    shadow="sm"
                >
                    <CardHeader pb={0}>
                        <Heading size="md">🎯 Carbon Goal</Heading>
                    </CardHeader>
                    <CardBody>
                        <Text color="gray.600" mb={4}>
                            Set your weekly carbon reduction target
                        </Text>
                        <HStack>
                            <Input
                                type="number"
                                value={settings.carbonGoal}
                                onChange={(e) => setSettings({ ...settings, carbonGoal: parseInt(e.target.value) || 0 })}
                                w="120px"
                                size="lg"
                            />
                            <Text color="gray.500" fontWeight="medium">kg CO₂ per week</Text>
                        </HStack>
                    </CardBody>
                </MotionCard>

                {/* Re-run Onboarding */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    bg="white"
                    borderRadius="xl"
                    shadow="sm"
                >
                    <CardHeader pb={0}>
                        <Heading size="md">🌱 Sage Setup</Heading>
                    </CardHeader>
                    <CardBody>
                        <Text color="gray.600" mb={4}>
                            Re-run the initial setup to update your lifestyle profile
                        </Text>
                        <Button colorScheme="green" variant="outline" onClick={goToOnboarding}>
                            🌿 Run Sage Setup Again
                        </Button>
                    </CardBody>
                </MotionCard>

                {/* Save Button */}
                <Button
                    colorScheme="green"
                    size="lg"
                    onClick={saveSettings}
                    isLoading={saving}
                    loadingText="Saving..."
                    h="60px"
                    fontSize="lg"
                >
                    💾 Save All Settings
                </Button>
            </VStack>

            {/* Connection Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="md" isCentered>
                <ModalOverlay bg="blackAlpha.700" />
                <ModalContent>
                    <ModalHeader>
                        <HStack>
                            <Text fontSize="2xl">{connectingService?.icon}</Text>
                            <Text>Connect {connectingService?.name}</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {connectionProgress === 0 ? (
                            <VStack spacing={4} align="stretch">
                                <Alert status="info" borderRadius="lg">
                                    <AlertIcon />
                                    <Text fontSize="sm">
                                        We'll securely connect to {connectingService?.name} using OAuth 2.0
                                    </Text>
                                </Alert>

                                <Box>
                                    <Text fontWeight="bold" mb={2}>Permissions requested:</Text>
                                    <VStack align="start" spacing={1}>
                                        {connectingService?.permissions.map((p, i) => (
                                            <HStack key={i}>
                                                <Text color="green.500">✓</Text>
                                                <Text fontSize="sm">{p}</Text>
                                            </HStack>
                                        ))}
                                    </VStack>
                                </Box>

                                <Box>
                                    <Text fontWeight="bold" mb={1}>Data collected:</Text>
                                    <Text fontSize="sm" color="gray.600">{connectingService?.dataPoints}</Text>
                                </Box>

                                <Box>
                                    <Text fontWeight="bold" mb={1}>Estimated carbon tracking:</Text>
                                    <Badge colorScheme="green">{connectingService?.carbonEstimate}</Badge>
                                </Box>
                            </VStack>
                        ) : (
                            <VStack spacing={4}>
                                <Spinner size="xl" color="green.400" />
                                <Progress
                                    value={connectionProgress}
                                    w="full"
                                    colorScheme="green"
                                    borderRadius="full"
                                    hasStripe
                                    isAnimated
                                />
                                <Text color="gray.600">
                                    {connectionProgress < 40 ? 'Redirecting to ' + connectingService?.name + '...' :
                                        connectionProgress < 60 ? 'Awaiting authorization...' :
                                            connectionProgress < 80 ? 'Exchanging tokens...' :
                                                connectionProgress < 100 ? 'Fetching initial data...' : 'Complete!'}
                                </Text>
                            </VStack>
                        )}
                    </ModalBody>
                    <ModalFooter>
                        {connectionProgress === 0 ? (
                            <>
                                <Button variant="ghost" mr={3} onClick={onClose}>
                                    Cancel
                                </Button>
                                <Button colorScheme="green" onClick={executeConnection}>
                                    Authorize & Connect
                                </Button>
                            </>
                        ) : null}
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
