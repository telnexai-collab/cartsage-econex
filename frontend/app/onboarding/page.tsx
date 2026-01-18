'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Flex,
    Heading,
    Text,
    VStack,
    HStack,
    Button,
    Card,
    CardBody,
    Progress,
    Badge,
    useToast,
    Container,
    SimpleGrid,
    Circle,
    Spinner,
    Alert,
    AlertIcon,
    Stat,
    StatLabel,
    StatNumber,
    CircularProgress,
    CircularProgressLabel,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Sage mascot component
const SageMascot = ({ size = "lg", animate = true }: { size?: "sm" | "md" | "lg"; animate?: boolean }) => {
    const sizes = { sm: "60px", md: "100px", lg: "150px" }
    return (
        <MotionBox
            animate={animate ? { y: [0, -10, 0] } : {}}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
            <Box
                w={sizes[size]}
                h={sizes[size]}
                borderRadius="full"
                bg="linear-gradient(135deg, #4ade80 0%, #22c55e 100%)"
                display="flex"
                alignItems="center"
                justifyContent="center"
                boxShadow="0 10px 40px rgba(74, 222, 128, 0.4)"
                position="relative"
            >
                <HStack spacing={3}>
                    <Circle size={size === "lg" ? "20px" : "12px"} bg="white">
                        <Circle size={size === "lg" ? "10px" : "6px"} bg="#1e3a29" />
                    </Circle>
                    <Circle size={size === "lg" ? "20px" : "12px"} bg="white">
                        <Circle size={size === "lg" ? "10px" : "6px"} bg="#1e3a29" />
                    </Circle>
                </HStack>
                <Box
                    position="absolute"
                    top="-10px"
                    right="20%"
                    transform="rotate(30deg)"
                    fontSize={size === "lg" ? "2xl" : "lg"}
                >
                    🌱
                </Box>
            </Box>
        </MotionBox>
    )
}

interface Question {
    id: string
    question: string
    options: Array<{
        label: string
        value: number
        carbon_factor: number
    }>
    weight: number
}

interface Answer {
    question_id: string
    answer: string
    value: number
}

export default function OnboardingPage() {
    const [step, setStep] = useState<'welcome' | 'choose' | 'questions' | 'calculating' | 'result'>('welcome')
    const [mode, setMode] = useState<'manual' | 'auto' | 'hybrid' | null>(null)
    const [questions, setQuestions] = useState<Question[]>([])
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
    const [answers, setAnswers] = useState<Answer[]>([])
    const [result, setResult] = useState<any>(null)
    const [loading, setLoading] = useState(false)
    const [checkingOnboarding, setCheckingOnboarding] = useState(true)
    const router = useRouter()
    const toast = useToast()

    const userId = typeof window !== 'undefined' ? localStorage.getItem('user_id') || `user_${Date.now()}` : 'demo-user'

    useEffect(() => {
        // Check if onboarding is already complete - redirect to dashboard
        if (typeof window !== 'undefined') {
            const onboardingComplete = localStorage.getItem('onboarding_complete')
            if (onboardingComplete === 'true') {
                // Already onboarded, redirect to dashboard
                router.push('/')
                return
            }
            if (!localStorage.getItem('user_id')) {
                localStorage.setItem('user_id', userId)
            }
        }
        setCheckingOnboarding(false)
        fetchQuestions()
    }, [])

    const fetchQuestions = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/ml/questions`)
            if (res.ok) {
                const data = await res.json()
                setQuestions(data.questions)
            }
        } catch (error) {
            console.error('Error fetching questions:', error)
        }
    }

    const handleModeSelect = (selectedMode: 'manual' | 'auto' | 'hybrid') => {
        setMode(selectedMode)
        if (selectedMode === 'manual') {
            completeOnboarding('manual')
        } else {
            setStep('questions')
        }
    }

    const handleAnswer = (option: { label: string; value: number }) => {
        const question = questions[currentQuestionIndex]
        const newAnswer: Answer = {
            question_id: question.id,
            answer: option.label,
            value: option.value
        }

        setAnswers([...answers, newAnswer])

        if (currentQuestionIndex < questions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1)
        } else {
            setStep('calculating')
            setTimeout(() => {
                completeOnboarding(mode || 'auto')
            }, 2000)
        }
    }

    const completeOnboarding = async (selectedMode: string) => {
        setLoading(true)
        try {
            const res = await fetch(`${API_URL}/api/v1/ml/onboard`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    mode: selectedMode,
                    lifestyle_answers: answers.map(a => ({
                        question_id: a.question_id,
                        answer: a.answer,
                        value: a.value
                    }))
                })
            })

            if (res.ok) {
                const data = await res.json()
                // Mark onboarding as complete
                localStorage.setItem('onboarding_complete', 'true')
                localStorage.setItem('tracking_mode', selectedMode)

                if (selectedMode === 'manual') {
                    router.push('/scan')
                } else {
                    setResult(data)
                    setStep('result')
                }
            }
        } catch (error) {
            console.error('Error completing onboarding:', error)
            toast({
                title: 'Error',
                description: 'Something went wrong. Please try again.',
                status: 'error'
            })
        } finally {
            setLoading(false)
        }
    }

    const proceedToConnect = () => {
        router.push('/settings')
    }

    const progress = questions.length > 0 ? ((currentQuestionIndex + 1) / questions.length) * 100 : 0

    // Show loading while checking onboarding status
    if (checkingOnboarding) {
        return (
            <Box minH="100vh" bg="gray.900" display="flex" alignItems="center" justifyContent="center">
                <Spinner size="xl" color="green.400" />
            </Box>
        )
    }

    return (
        <Box
            minH="100vh"
            bg="linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)"
            display="flex"
            alignItems="center"
            justifyContent="center"
            p={4}
        >
            <Container maxW="container.md">
                <AnimatePresence mode="wait">
                    {/* Welcome Screen */}
                    {step === 'welcome' && (
                        <MotionBox
                            key="welcome"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.5 }}
                        >
                            <VStack spacing={8} textAlign="center">
                                <SageMascot size="lg" />

                                <VStack spacing={4}>
                                    <Heading color="white" size="2xl">
                                        Hi! I'm Sage 🌿
                                    </Heading>
                                    <Text color="gray.300" fontSize="xl" maxW="500px">
                                        Your personal carbon footprint companion. I'll help you track,
                                        understand, and reduce your environmental impact effortlessly.
                                    </Text>
                                </VStack>

                                <VStack spacing={3}>
                                    <Badge colorScheme="green" fontSize="md" px={4} py={2} borderRadius="full">
                                        🌍 Join 50,000+ eco-conscious users
                                    </Badge>
                                    <Text color="gray.400" fontSize="sm">
                                        Together we've saved 2.3 million kg of CO₂
                                    </Text>
                                </VStack>

                                <Button
                                    size="lg"
                                    colorScheme="green"
                                    px={12}
                                    py={7}
                                    fontSize="xl"
                                    onClick={() => setStep('choose')}
                                    _hover={{ transform: 'scale(1.05)' }}
                                    transition="all 0.2s"
                                >
                                    Let's Get Started →
                                </Button>
                            </VStack>
                        </MotionBox>
                    )}

                    {/* Choose Mode Screen - NOW WITH 3 OPTIONS */}
                    {step === 'choose' && (
                        <MotionBox
                            key="choose"
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -20 }}
                            transition={{ duration: 0.5 }}
                        >
                            <VStack spacing={8} textAlign="center">
                                <SageMascot size="md" />

                                <VStack spacing={2}>
                                    <Heading color="white" size="xl">
                                        How would you like to track?
                                    </Heading>
                                    <Text color="gray.400" fontSize="lg">
                                        Choose the method that fits your lifestyle
                                    </Text>
                                </VStack>

                                <SimpleGrid columns={3} spacing={4} w="full">
                                    {/* Manual Mode */}
                                    <MotionCard
                                        bg="rgba(255,255,255,0.05)"
                                        borderRadius="2xl"
                                        border="2px solid"
                                        borderColor="gray.700"
                                        cursor="pointer"
                                        whileHover={{ scale: 1.03, borderColor: '#4ade80' }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => handleModeSelect('manual')}
                                    >
                                        <CardBody p={6}>
                                            <VStack spacing={3}>
                                                <Text fontSize="4xl">📸</Text>
                                                <Heading size="sm" color="white">
                                                    Manual
                                                </Heading>
                                                <Text color="gray.400" fontSize="xs" textAlign="center">
                                                    Scan your receipts to track carbon
                                                </Text>
                                                <Badge colorScheme="blue" variant="subtle" fontSize="xs">
                                                    Full Control
                                                </Badge>
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>

                                    {/* Hybrid Mode - NEW! */}
                                    <MotionCard
                                        bg="linear-gradient(135deg, rgba(74,222,128,0.1) 0%, rgba(34,197,94,0.1) 100%)"
                                        borderRadius="2xl"
                                        border="2px solid"
                                        borderColor="green.500"
                                        cursor="pointer"
                                        whileHover={{ scale: 1.03 }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => handleModeSelect('hybrid')}
                                        position="relative"
                                        overflow="hidden"
                                    >
                                        <Badge
                                            position="absolute"
                                            top={2}
                                            right={2}
                                            colorScheme="green"
                                            variant="solid"
                                            fontSize="xs"
                                        >
                                            ⭐ Best
                                        </Badge>
                                        <CardBody p={6}>
                                            <VStack spacing={3}>
                                                <Text fontSize="4xl">⚡</Text>
                                                <Heading size="sm" color="white">
                                                    Hybrid
                                                </Heading>
                                                <Text color="gray.400" fontSize="xs" textAlign="center">
                                                    Auto + manual scans for best accuracy
                                                </Text>
                                                <Badge colorScheme="green" variant="solid" fontSize="xs">
                                                    Recommended
                                                </Badge>
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>

                                    {/* Auto Mode */}
                                    <MotionCard
                                        bg="rgba(255,255,255,0.05)"
                                        borderRadius="2xl"
                                        border="2px solid"
                                        borderColor="gray.700"
                                        cursor="pointer"
                                        whileHover={{ scale: 1.03, borderColor: '#4ade80' }}
                                        whileTap={{ scale: 0.98 }}
                                        onClick={() => handleModeSelect('auto')}
                                    >
                                        <CardBody p={6}>
                                            <VStack spacing={3}>
                                                <Text fontSize="4xl">🔗</Text>
                                                <Heading size="sm" color="white">
                                                    Auto
                                                </Heading>
                                                <Text color="gray.400" fontSize="xs" textAlign="center">
                                                    Connect GPay, Swiggy & more
                                                </Text>
                                                <Badge colorScheme="purple" variant="subtle" fontSize="xs">
                                                    Fully Automated
                                                </Badge>
                                            </VStack>
                                        </CardBody>
                                    </MotionCard>
                                </SimpleGrid>

                                {/* Settings message */}
                                <Alert status="info" bg="rgba(59, 130, 246, 0.1)" borderRadius="xl">
                                    <AlertIcon color="blue.400" />
                                    <Text color="gray.300" fontSize="sm">
                                        You can always change your tracking mode in <strong>Settings</strong> anytime.
                                    </Text>
                                </Alert>
                            </VStack>
                        </MotionBox>
                    )}

                    {/* Questions Screen */}
                    {step === 'questions' && questions.length > 0 && (
                        <MotionBox
                            key="questions"
                            initial={{ opacity: 0, x: 50 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -50 }}
                            transition={{ duration: 0.3 }}
                        >
                            <VStack spacing={8}>
                                <VStack w="full" spacing={2}>
                                    <HStack w="full" justify="space-between">
                                        <HStack>
                                            <SageMascot size="sm" animate={false} />
                                            <Text color="gray.400" fontSize="sm">
                                                Question {currentQuestionIndex + 1} of {questions.length}
                                            </Text>
                                        </HStack>
                                        <Text color="green.400" fontWeight="bold">
                                            {Math.round(progress)}%
                                        </Text>
                                    </HStack>
                                    <Progress
                                        value={progress}
                                        w="full"
                                        colorScheme="green"
                                        borderRadius="full"
                                        size="sm"
                                        bg="gray.700"
                                    />
                                </VStack>

                                <MotionCard
                                    bg="rgba(255,255,255,0.05)"
                                    borderRadius="2xl"
                                    w="full"
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    key={currentQuestionIndex}
                                >
                                    <CardBody p={8}>
                                        <VStack spacing={6}>
                                            <Heading size="lg" color="white" textAlign="center">
                                                {questions[currentQuestionIndex].question}
                                            </Heading>

                                            <VStack spacing={3} w="full">
                                                {questions[currentQuestionIndex].options.map((option, idx) => (
                                                    <MotionBox
                                                        key={idx}
                                                        w="full"
                                                        whileHover={{ scale: 1.02 }}
                                                        whileTap={{ scale: 0.98 }}
                                                    >
                                                        <Button
                                                            w="full"
                                                            size="lg"
                                                            py={7}
                                                            bg="rgba(255,255,255,0.05)"
                                                            color="white"
                                                            border="1px solid"
                                                            borderColor="gray.600"
                                                            _hover={{
                                                                bg: 'rgba(74, 222, 128, 0.1)',
                                                                borderColor: 'green.400'
                                                            }}
                                                            onClick={() => handleAnswer(option)}
                                                        >
                                                            {option.label}
                                                        </Button>
                                                    </MotionBox>
                                                ))}
                                            </VStack>
                                        </VStack>
                                    </CardBody>
                                </MotionCard>
                            </VStack>
                        </MotionBox>
                    )}

                    {/* Calculating Screen - NO ML JARGON */}
                    {step === 'calculating' && (
                        <MotionBox
                            key="calculating"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                        >
                            <VStack spacing={8} textAlign="center">
                                <SageMascot size="lg" />

                                <VStack spacing={4}>
                                    <Heading color="white" size="xl">
                                        Analyzing your lifestyle...
                                    </Heading>
                                    <Text color="gray.400" fontSize="lg">
                                        Creating your personalized carbon profile
                                    </Text>
                                </VStack>

                                <VStack spacing={2}>
                                    <Spinner size="xl" color="green.400" thickness="4px" />
                                    <Text color="gray.500" fontSize="sm">
                                        This will only take a moment
                                    </Text>
                                </VStack>
                            </VStack>
                        </MotionBox>
                    )}

                    {/* Result Screen */}
                    {step === 'result' && result && (
                        <MotionBox
                            key="result"
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.5 }}
                        >
                            <VStack spacing={8}>
                                <HStack>
                                    <SageMascot size="sm" animate={false} />
                                    <Heading color="white" size="lg">
                                        Your Carbon Profile
                                    </Heading>
                                </HStack>

                                <MotionCard
                                    bg="linear-gradient(135deg, rgba(74,222,128,0.15) 0%, rgba(34,197,94,0.1) 100%)"
                                    borderRadius="2xl"
                                    border="1px solid"
                                    borderColor="green.500"
                                    w="full"
                                >
                                    <CardBody p={8}>
                                        <VStack spacing={6}>
                                            <CircularProgress
                                                value={result.initial_estimate?.comparison?.percentile || 50}
                                                size="150px"
                                                thickness="12px"
                                                color="green.400"
                                            >
                                                <CircularProgressLabel>
                                                    <VStack spacing={0}>
                                                        <Text color="white" fontSize="2xl" fontWeight="bold">
                                                            {result.initial_estimate?.weekly_carbon_kg || 0}
                                                        </Text>
                                                        <Text color="gray.400" fontSize="xs">
                                                            kg CO₂/week
                                                        </Text>
                                                    </VStack>
                                                </CircularProgressLabel>
                                            </CircularProgress>

                                            <SimpleGrid columns={3} spacing={4} w="full">
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.400">Monthly</StatLabel>
                                                    <StatNumber color="white">
                                                        {result.initial_estimate?.monthly_carbon_kg || 0} kg
                                                    </StatNumber>
                                                </Stat>
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.400">Yearly</StatLabel>
                                                    <StatNumber color="white">
                                                        {result.initial_estimate?.yearly_carbon_kg || 0} kg
                                                    </StatNumber>
                                                </Stat>
                                                <Stat textAlign="center">
                                                    <StatLabel color="gray.400">Percentile</StatLabel>
                                                    <StatNumber color="green.400">
                                                        Top {100 - (result.initial_estimate?.comparison?.percentile || 50)}%
                                                    </StatNumber>
                                                </Stat>
                                            </SimpleGrid>
                                        </VStack>
                                    </CardBody>
                                </MotionCard>

                                {result.persona && (
                                    <MotionCard
                                        bg="rgba(255,255,255,0.05)"
                                        borderRadius="2xl"
                                        w="full"
                                    >
                                        <CardBody p={6}>
                                            <HStack spacing={4}>
                                                <Text fontSize="4xl">{result.persona.emoji}</Text>
                                                <VStack align="start" spacing={1}>
                                                    <Text color="white" fontWeight="bold" fontSize="lg">
                                                        You're a {result.persona.name}
                                                    </Text>
                                                    <Text color="gray.400" fontSize="sm">
                                                        {result.persona.description}
                                                    </Text>
                                                </VStack>
                                            </HStack>
                                        </CardBody>
                                    </MotionCard>
                                )}

                                {result.persona?.tips && (
                                    <VStack spacing={2} w="full" align="start">
                                        <Text color="gray.400" fontSize="sm" fontWeight="bold">
                                            💡 Quick Tips for You:
                                        </Text>
                                        {result.persona.tips.slice(0, 2).map((tip: string, idx: number) => (
                                            <HStack key={idx} bg="rgba(255,255,255,0.05)" p={3} borderRadius="lg" w="full">
                                                <Text color="green.400">•</Text>
                                                <Text color="gray.300" fontSize="sm">{tip}</Text>
                                            </HStack>
                                        ))}
                                    </VStack>
                                )}

                                <Button
                                    size="lg"
                                    colorScheme="green"
                                    w="full"
                                    py={7}
                                    fontSize="lg"
                                    onClick={proceedToConnect}
                                    _hover={{ transform: 'scale(1.02)' }}
                                >
                                    ⚙️ Go to Settings to Connect Apps →
                                </Button>

                                <Alert status="info" bg="rgba(59, 130, 246, 0.1)" borderRadius="xl">
                                    <AlertIcon color="blue.400" />
                                    <Text color="gray.300" fontSize="sm">
                                        You can connect your apps and change tracking mode anytime in Settings!
                                    </Text>
                                </Alert>
                            </VStack>
                        </MotionBox>
                    )}
                </AnimatePresence>
            </Container>
        </Box>
    )
}
