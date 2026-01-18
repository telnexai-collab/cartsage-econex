'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Progress,
    Badge,
    Button,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    useToast,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Spinner,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)

interface CarbonBudgetProps {
    totalCO2Used: number
    onBudgetChange?: (newBudget: number) => void
}

export default function CarbonBudget({ totalCO2Used, onBudgetChange }: CarbonBudgetProps) {
    const { user } = useAuth()
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()

    const [monthlyBudget, setMonthlyBudget] = useState(50)
    const [tempBudget, setTempBudget] = useState(50)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    // Fetch user's budget from Supabase on mount
    useEffect(() => {
        if (user) {
            fetchUserBudget()
        } else {
            setLoading(false)
        }
    }, [user])

    const fetchUserBudget = async () => {
        try {
            // Query user_profiles table with correct schema (id is the primary key = user id)
            const { data, error } = await supabase
                .from('user_profiles')
                .select('monthly_co2_goal')
                .eq('id', user?.id)
                .single()

            if (error) {
                // If no profile exists, we'll use default and create one later
                if (error.code === 'PGRST116') {
                    console.log('No profile found, using default budget')
                } else {
                    console.error('Error fetching budget:', error)
                }
            } else if (data?.monthly_co2_goal) {
                setMonthlyBudget(data.monthly_co2_goal)
                setTempBudget(data.monthly_co2_goal)
            }
        } catch (err) {
            console.error('Budget fetch error:', err)
        } finally {
            setLoading(false)
        }
    }

    const saveBudget = async () => {
        if (!user) {
            toast({ title: 'Please log in first', status: 'warning', duration: 3000 })
            return
        }

        setSaving(true)
        try {
            // Upsert to user_profiles with correct column names from schema
            const { error } = await supabase
                .from('user_profiles')
                .upsert({
                    id: user.id, // Primary key is id (same as user id)
                    monthly_co2_goal: tempBudget,
                    updated_at: new Date().toISOString()
                }, {
                    onConflict: 'id'
                })

            if (error) {
                throw error
            }

            setMonthlyBudget(tempBudget)
            onBudgetChange?.(tempBudget)
            toast({
                title: 'Budget Saved!',
                description: `Your monthly CO₂ budget is now ${tempBudget}kg`,
                status: 'success',
                duration: 3000
            })
            onClose()
        } catch (err) {
            console.error('Save budget error:', err)
            toast({
                title: 'Failed to save budget',
                description: 'Please try again',
                status: 'error',
                duration: 3000
            })
        } finally {
            setSaving(false)
        }
    }

    // Calculate progress metrics
    const progressPercent = Math.min((totalCO2Used / monthlyBudget) * 100, 100)
    const remaining = Math.max(monthlyBudget - totalCO2Used, 0)

    // Calculate days remaining in month
    const today = new Date()
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0)
    const daysRemaining = Math.max(lastDayOfMonth.getDate() - today.getDate(), 1)
    const dailyBudget = remaining / daysRemaining

    // Dynamic status based on progress
    const getStatus = () => {
        if (progressPercent >= 100) {
            return { color: 'red', emoji: '🔴', message: 'Budget exceeded! Consider eco-friendly swaps' }
        }
        if (progressPercent >= 80) {
            return { color: 'orange', emoji: '🟠', message: 'Approaching limit - shop mindfully!' }
        }
        if (progressPercent >= 60) {
            return { color: 'yellow', emoji: '🟡', message: 'Good progress - stay on track' }
        }
        return { color: 'green', emoji: '🟢', message: 'On track! Great eco choices!' }
    }

    const status = getStatus()

    if (loading) {
        return (
            <Box bg="white" borderRadius="2xl" p={6} boxShadow="lg" h="200px" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner color="emerald.500" />
                    <Text fontSize="sm" color="gray.500">Loading budget...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <>
            <MotionBox
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                bg="white"
                borderRadius="2xl"
                p={6}
                boxShadow="lg"
                border="2px solid"
                borderColor={`${status.color}.200`}
                position="relative"
                overflow="hidden"
            >
                {/* Gradient top bar */}
                <Box
                    position="absolute"
                    top={0}
                    left={0}
                    right={0}
                    h="4px"
                    bgGradient={`linear(to-r, ${status.color}.400, ${status.color}.600)`}
                />

                <VStack spacing={4} align="stretch">
                    {/* Header */}
                    <HStack justify="space-between">
                        <HStack>
                            <Text fontSize="xl">{status.emoji}</Text>
                            <Text fontWeight="700" fontSize="lg" color="gray.800">
                                Carbon Budget
                            </Text>
                        </HStack>
                        <Button
                            size="sm"
                            variant="outline"
                            colorScheme={status.color}
                            borderRadius="full"
                            onClick={onOpen}
                        >
                            Edit Budget
                        </Button>
                    </HStack>

                    {/* Progress Bar */}
                    <Box>
                        <HStack justify="space-between" mb={2}>
                            <Text fontSize="sm" color="gray.600">
                                {totalCO2Used.toFixed(1)} kg used
                            </Text>
                            <Text fontSize="sm" color="gray.600">
                                {monthlyBudget} kg budget
                            </Text>
                        </HStack>

                        <Box position="relative">
                            <Progress
                                value={progressPercent}
                                size="lg"
                                colorScheme={status.color}
                                borderRadius="full"
                                bg="gray.100"
                                h="24px"
                            />
                            <Text
                                position="absolute"
                                top="50%"
                                left="50%"
                                transform="translate(-50%, -50%)"
                                fontSize="xs"
                                fontWeight="700"
                                color={progressPercent > 50 ? 'white' : 'gray.700'}
                            >
                                {progressPercent.toFixed(0)}%
                            </Text>
                        </Box>
                    </Box>

                    {/* Status Message */}
                    <Box
                        bg={`${status.color}.50`}
                        borderRadius="xl"
                        p={3}
                        border="1px solid"
                        borderColor={`${status.color}.200`}
                    >
                        <Text fontSize="sm" color={`${status.color}.700`} fontWeight="500">
                            {status.message}
                        </Text>
                    </Box>

                    {/* Stats */}
                    <HStack spacing={4} pt={2}>
                        <Stat size="sm">
                            <StatLabel color="gray.500" fontSize="xs">Remaining</StatLabel>
                            <StatNumber color={`${status.color}.600`} fontSize="xl">
                                {remaining.toFixed(1)} kg
                            </StatNumber>
                            <StatHelpText fontSize="xs" mb={0}>
                                for {daysRemaining} days
                            </StatHelpText>
                        </Stat>

                        <Box w="1px" h="50px" bg="gray.200" />

                        <Stat size="sm">
                            <StatLabel color="gray.500" fontSize="xs">Daily Limit</StatLabel>
                            <StatNumber color="blue.600" fontSize="xl">
                                {dailyBudget.toFixed(1)} kg
                            </StatNumber>
                            <StatHelpText fontSize="xs" mb={0}>
                                recommended
                            </StatHelpText>
                        </Stat>
                    </HStack>
                </VStack>
            </MotionBox>

            {/* Edit Budget Modal */}
            <Modal isOpen={isOpen} onClose={onClose} isCentered>
                <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(10px)" />
                <ModalContent borderRadius="2xl" mx={4}>
                    <ModalHeader>Set Monthly CO₂ Budget</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody pb={6}>
                        <VStack spacing={6}>
                            <Text fontSize="sm" color="gray.600">
                                Average Indian household: ~60kg CO₂/month on food (source: TERI)
                            </Text>

                            <VStack spacing={4} w="full">
                                <HStack justify="center">
                                    <Text fontSize="4xl" fontWeight="800" color="emerald.600">
                                        {tempBudget}
                                    </Text>
                                    <Text fontSize="xl" color="gray.500">kg/month</Text>
                                </HStack>

                                <Slider
                                    value={tempBudget}
                                    onChange={setTempBudget}
                                    min={10}
                                    max={150}
                                    step={5}
                                >
                                    <SliderTrack bg="gray.200" h="8px" borderRadius="full">
                                        <SliderFilledTrack bg="emerald.500" />
                                    </SliderTrack>
                                    <SliderThumb boxSize={6} bg="emerald.500" />
                                </Slider>

                                <HStack justify="space-between" w="full" px={2}>
                                    <Text fontSize="xs" color="gray.400">10kg</Text>
                                    <Text fontSize="xs" color="gray.400">Eco-friendly</Text>
                                    <Text fontSize="xs" color="gray.400">150kg</Text>
                                </HStack>
                            </VStack>

                            {/* Preset buttons */}
                            <HStack spacing={2}>
                                {[30, 50, 75, 100].map((preset) => (
                                    <Button
                                        key={preset}
                                        size="sm"
                                        variant={tempBudget === preset ? 'solid' : 'outline'}
                                        colorScheme="emerald"
                                        borderRadius="full"
                                        onClick={() => setTempBudget(preset)}
                                    >
                                        {preset}kg
                                    </Button>
                                ))}
                            </HStack>

                            <Button
                                w="full"
                                colorScheme="emerald"
                                size="lg"
                                borderRadius="xl"
                                onClick={saveBudget}
                                isLoading={saving}
                                loadingText="Saving..."
                            >
                                Save Budget
                            </Button>
                        </VStack>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </>
    )
}
