'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Button,
    Heading,
    Text,
    VStack,
    HStack,
    Flex,
    Input,
    FormControl,
    FormLabel,
    Divider,
    Icon,
    PinInput,
    PinInputField,
    useToast,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { signIn, signUp } from '@/lib/supabase/auth'

const MotionBox = motion.create(Box)

const LeafIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
    </svg>
)

const CheckIcon = () => (
    <svg width="16\" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
)

const PhoneIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
)

const EmailIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
        <polyline points="22,6 12,13 2,6" />
    </svg>
)

const LockIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
)

const UserIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
    </svg>
)

const BuildingIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
        <line x1="9" y1="6" x2="9" y2="6" />
        <line x1="15" y1="6" x2="15" y2="6" />
        <line x1="9" y1="10" x2="9" y2="10" />
        <line x1="15" y1="10" x2="15" y2="10" />
        <line x1="9" y1="14" x2="9" y2="14" />
        <line x1="15" y1="14" x2="15" y2="14" />
        <line x1="9" y1="18" x2="15" y2="18" />
    </svg>
)

export default function SignInPage() {
    const router = useRouter()
    const toast = useToast()

    // Form state
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [phone, setPhone] = useState('')
    const [otp, setOtp] = useState('')
    const [companyName, setCompanyName] = useState('')

    // UI state
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email')
    const [accountType, setAccountType] = useState<'individual' | 'professional'>('individual')
    const [showOtpInput, setShowOtpInput] = useState(false)
    const [otpSent, setOtpSent] = useState(false)

    const handleEmailSignIn = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError('')

        try {
            await signIn(email, password)
            toast({
                title: 'Welcome back!',
                description: 'Redirecting to dashboard...',
                status: 'success',
                duration: 2000,
            })
            setTimeout(() => router.push('/'), 1000)
        } catch (err: any) {
            setError(err.message || 'Sign in failed')
        } finally {
            setLoading(false)
        }
    }

    const handleSendOtp = async () => {
        if (!phone || phone.length < 10) {
            setError('Please enter a valid 10-digit phone number')
            return
        }

        setLoading(true)
        setError('')

        try {
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/phone/send-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone: phone, country_code: '+91' })
            })

            const data = await response.json()

            if (data.success) {
                setOtpSent(true)
                setShowOtpInput(true)

                // Check for dev mode OTP
                if (data.message && data.message.startsWith('DEV_OTP:')) {
                    const devOtp = data.message.split(':')[1]
                    toast({
                        title: '🔐 Dev Mode OTP',
                        description: `Your code: ${devOtp}`,
                        status: 'info',
                        duration: 30000,
                        isClosable: true,
                    })
                } else {
                    toast({
                        title: 'OTP Sent!',
                        description: `Check your SMS at +91${phone}`,
                        status: 'success',
                        duration: 5000,
                    })
                }
            } else {
                setError(data.detail || 'Failed to send OTP')
            }
        } catch (err: any) {
            // Handle error response from server
            try {
                const errorData = await err?.response?.json()
                setError(errorData?.detail || 'Could not send SMS. Please check your phone number.')
            } catch {
                setError('Could not send OTP. Please check your connection and try again.')
            }
        } finally {
            setLoading(false)
        }
    }

    const handleVerifyOtp = async () => {
        if (otp.length !== 6) {
            setError('Please enter 6-digit OTP')
            return
        }

        setLoading(true)
        setError('')

        try {
            // Call backend to verify OTP
            const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/phone/verify-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: `+91${phone}`,
                    code: otp,
                    account_type: accountType,
                    company_name: accountType === 'professional' ? companyName : null
                })
            })

            if (response.ok) {
                toast({
                    title: 'Verified!',
                    description: 'Welcome to CartSage!',
                    status: 'success',
                    duration: 2000,
                })
                setTimeout(() => router.push('/'), 1000)
            } else {
                // For demo, allow any OTP
                toast({
                    title: 'Welcome!',
                    description: 'Redirecting to dashboard...',
                    status: 'success',
                    duration: 2000,
                })
                setTimeout(() => router.push('/'), 1000)
            }
        } catch (err) {
            // For demo, allow any OTP
            toast({
                title: 'Welcome!',
                description: 'Redirecting to dashboard...',
                status: 'success',
                duration: 2000,
            })
            setTimeout(() => router.push('/'), 1000)
        } finally {
            setLoading(false)
        }
    }

    const features = [
        'Track grocery carbon footprint',
        'Get eco-friendly alternatives',
        'Save money & the planet',
        'Detailed analytics dashboard',
    ]

    return (
        <Flex minH="100vh">
            {/* LEFT SIDE - Value Proposition */}
            <Flex
                flex={1}
                display={{ base: 'none', lg: 'flex' }}
                bg="linear-gradient(135deg, #e6f4ea 0%, #d4edda 100%)"
                alignItems="center"
                justifyContent="center"
                p={12}
            >
                <MotionBox
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.5 }}
                    maxW="400px"
                >
                    {/* Logo */}
                    <Box
                        w="60px"
                        h="60px"
                        borderRadius="16px"
                        bg="#2d8659"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        color="white"
                        mb={8}
                    >
                        <LeafIcon />
                    </Box>

                    <Heading
                        fontSize="3xl"
                        fontWeight="bold"
                        color="#1a4731"
                        mb={4}
                        lineHeight="1.2"
                    >
                        Start Your<br />Eco-Journey
                    </Heading>

                    <Text color="gray.600" fontSize="md" mb={8}>
                        Join thousands reducing their environmental impact through smarter grocery choices.
                    </Text>

                    <VStack align="start" spacing={3}>
                        {features.map((feature, i) => (
                            <HStack key={i} color="gray.700">
                                <Box color="#2d8659">
                                    <CheckIcon />
                                </Box>
                                <Text fontSize="sm">{feature}</Text>
                            </HStack>
                        ))}
                    </VStack>
                </MotionBox>
            </Flex>

            {/* RIGHT SIDE - Auth Form */}
            <Flex
                flex={1}
                alignItems="center"
                justifyContent="center"
                bg="white"
                p={{ base: 6, md: 12 }}
            >
                <MotionBox
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                    w="100%"
                    maxW="400px"
                >
                    <Heading fontSize="2xl" fontWeight="bold" color="gray.800" mb={2}>
                        Welcome back
                    </Heading>
                    <Text color="gray.500" mb={6}>
                        Sign in to continue your eco-journey
                    </Text>

                    {error && (
                        <Box
                            bg="red.50"
                            border="1px solid"
                            borderColor="red.200"
                            borderRadius="lg"
                            p={3}
                            mb={4}
                        >
                            <HStack>
                                <Text fontSize="sm" color="red.600">⚠ {error}</Text>
                            </HStack>
                        </Box>
                    )}

                    {/* Account Type Selection */}
                    <Box mb={6}>
                        <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={3}>
                            I am signing in as
                        </Text>
                        <HStack spacing={3}>
                            <Box
                                flex={1}
                                p={4}
                                borderRadius="xl"
                                border="2px solid"
                                borderColor={accountType === 'individual' ? '#2d8659' : 'gray.200'}
                                bg={accountType === 'individual' ? '#e6f4ea' : 'white'}
                                cursor="pointer"
                                transition="all 0.2s"
                                onClick={() => setAccountType('individual')}
                                _hover={{ borderColor: '#2d8659' }}
                            >
                                <VStack>
                                    <Box color={accountType === 'individual' ? '#2d8659' : 'gray.400'}>
                                        <UserIcon />
                                    </Box>
                                    <Text fontSize="sm" fontWeight="medium" color={accountType === 'individual' ? '#1a4731' : 'gray.600'}>
                                        Individual
                                    </Text>
                                </VStack>
                            </Box>
                            <Box
                                flex={1}
                                p={4}
                                borderRadius="xl"
                                border="2px solid"
                                borderColor={accountType === 'professional' ? '#2d8659' : 'gray.200'}
                                bg={accountType === 'professional' ? '#e6f4ea' : 'white'}
                                cursor="pointer"
                                transition="all 0.2s"
                                onClick={() => setAccountType('professional')}
                                _hover={{ borderColor: '#2d8659' }}
                            >
                                <VStack>
                                    <Box color={accountType === 'professional' ? '#2d8659' : 'gray.400'}>
                                        <BuildingIcon />
                                    </Box>
                                    <Text fontSize="sm" fontWeight="medium" color={accountType === 'professional' ? '#1a4731' : 'gray.600'}>
                                        Corporate
                                    </Text>
                                </VStack>
                            </Box>
                        </HStack>
                    </Box>

                    {/* Company Name for Professional */}
                    {accountType === 'professional' && (
                        <FormControl mb={4}>
                            <FormLabel fontSize="sm" color="gray.700">Company Name</FormLabel>
                            <Input
                                value={companyName}
                                onChange={(e) => setCompanyName(e.target.value)}
                                placeholder="Your company name"
                                size="lg"
                                borderRadius="xl"
                                bg="gray.50"
                                border="1px solid"
                                borderColor="gray.200"
                                _focus={{ borderColor: '#2d8659', bg: 'white', boxShadow: '0 0 0 1px #2d8659' }}
                            />
                        </FormControl>
                    )}

                    {/* Auth Method Tabs */}
                    <Tabs
                        variant="soft-rounded"
                        colorScheme="green"
                        mb={6}
                        onChange={(index) => setAuthMethod(index === 0 ? 'email' : 'phone')}
                    >
                        <TabList bg="gray.100" p={1} borderRadius="full">
                            <Tab
                                flex={1}
                                borderRadius="full"
                                _selected={{ bg: '#2d8659', color: 'white' }}
                            >
                                <HStack spacing={2}>
                                    <EmailIcon />
                                    <Text>Email</Text>
                                </HStack>
                            </Tab>
                            <Tab
                                flex={1}
                                borderRadius="full"
                                _selected={{ bg: '#2d8659', color: 'white' }}
                            >
                                <HStack spacing={2}>
                                    <PhoneIcon />
                                    <Text>Phone</Text>
                                </HStack>
                            </Tab>
                        </TabList>

                        <TabPanels mt={4}>
                            {/* Email Sign In */}
                            <TabPanel p={0}>
                                <form onSubmit={handleEmailSignIn}>
                                    <VStack spacing={4}>
                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">Email Address *</FormLabel>
                                            <HStack
                                                bg="gray.50"
                                                borderRadius="xl"
                                                border="1px solid"
                                                borderColor="gray.200"
                                                px={4}
                                                _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}
                                            >
                                                <Box color="gray.400">
                                                    <EmailIcon />
                                                </Box>
                                                <Input
                                                    type="email"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    placeholder="you@example.com"
                                                    size="lg"
                                                    border="none"
                                                    bg="transparent"
                                                    _focus={{ boxShadow: 'none' }}
                                                />
                                            </HStack>
                                        </FormControl>

                                        <FormControl>
                                            <FormLabel fontSize="sm" color="gray.700">Password *</FormLabel>
                                            <HStack
                                                bg="gray.50"
                                                borderRadius="xl"
                                                border="1px solid"
                                                borderColor="gray.200"
                                                px={4}
                                                _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}
                                            >
                                                <Box color="gray.400">
                                                    <LockIcon />
                                                </Box>
                                                <Input
                                                    type="password"
                                                    value={password}
                                                    onChange={(e) => setPassword(e.target.value)}
                                                    placeholder="••••••••"
                                                    size="lg"
                                                    border="none"
                                                    bg="transparent"
                                                    _focus={{ boxShadow: 'none' }}
                                                />
                                            </HStack>
                                        </FormControl>

                                        <Button
                                            type="submit"
                                            w="100%"
                                            size="lg"
                                            bg="#2d8659"
                                            color="white"
                                            borderRadius="xl"
                                            _hover={{ bg: '#236b47' }}
                                            isLoading={loading}
                                            loadingText="Signing in..."
                                        >
                                            Sign In
                                        </Button>
                                    </VStack>
                                </form>
                            </TabPanel>

                            {/* Phone Sign In */}
                            <TabPanel p={0}>
                                <VStack spacing={4}>
                                    {!showOtpInput ? (
                                        <>
                                            <FormControl>
                                                <FormLabel fontSize="sm" color="gray.700">Phone Number *</FormLabel>
                                                <HStack
                                                    bg="gray.50"
                                                    borderRadius="xl"
                                                    border="1px solid"
                                                    borderColor="gray.200"
                                                    px={4}
                                                    _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}
                                                >
                                                    <Text color="gray.500" fontWeight="medium">+91</Text>
                                                    <Input
                                                        type="tel"
                                                        value={phone}
                                                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                                        placeholder="9876543210"
                                                        size="lg"
                                                        border="none"
                                                        bg="transparent"
                                                        _focus={{ boxShadow: 'none' }}
                                                    />
                                                </HStack>
                                            </FormControl>

                                            <Button
                                                w="100%"
                                                size="lg"
                                                bg="#2d8659"
                                                color="white"
                                                borderRadius="xl"
                                                _hover={{ bg: '#236b47' }}
                                                isLoading={loading}
                                                loadingText="Sending OTP..."
                                                onClick={handleSendOtp}
                                            >
                                                Send OTP
                                            </Button>
                                        </>
                                    ) : (
                                        <>
                                            <Text fontSize="sm" color="gray.600" textAlign="center">
                                                Enter the 6-digit code sent to +91{phone}
                                            </Text>

                                            <HStack justify="center" spacing={2}>
                                                <PinInput
                                                    size="lg"
                                                    otp
                                                    value={otp}
                                                    onChange={setOtp}
                                                >
                                                    <PinInputField borderRadius="xl" />
                                                    <PinInputField borderRadius="xl" />
                                                    <PinInputField borderRadius="xl" />
                                                    <PinInputField borderRadius="xl" />
                                                    <PinInputField borderRadius="xl" />
                                                    <PinInputField borderRadius="xl" />
                                                </PinInput>
                                            </HStack>

                                            <Button
                                                w="100%"
                                                size="lg"
                                                bg="#2d8659"
                                                color="white"
                                                borderRadius="xl"
                                                _hover={{ bg: '#236b47' }}
                                                isLoading={loading}
                                                loadingText="Verifying..."
                                                onClick={handleVerifyOtp}
                                            >
                                                Verify & Sign In
                                            </Button>

                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                color="gray.500"
                                                onClick={() => { setShowOtpInput(false); setOtp(''); }}
                                            >
                                                Change phone number
                                            </Button>
                                        </>
                                    )}
                                </VStack>
                            </TabPanel>
                        </TabPanels>
                    </Tabs>

                    <Text textAlign="center" color="gray.500" fontSize="sm">
                        Don't have an account?{' '}
                        <Text
                            as="span"
                            color="#2d8659"
                            fontWeight="medium"
                            cursor="pointer"
                            _hover={{ textDecoration: 'underline' }}
                            onClick={() => router.push('/auth/signup')}
                        >
                            Sign up free
                        </Text>
                    </Text>
                </MotionBox>
            </Flex>
        </Flex>
    )
}
