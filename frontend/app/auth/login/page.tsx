'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Button,
    Container,
    FormControl,
    FormLabel,
    Heading,
    Input,
    Link,
    Text,
    VStack,
    HStack,
    Alert,
    InputGroup,
    InputLeftElement,
    Grid,
    GridItem,
} from '@chakra-ui/react'
import { signIn } from '@/lib/supabase/auth'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const MailIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
)

const LockIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
)

const LeafIcon = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const CheckIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
    </svg>
)

const AlertIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
)

const features = [
    'Track grocery carbon footprint',
    'Get eco-friendly alternatives',
    'Save money & the planet',
    'Detailed analytics dashboard',
]

export default function LoginPage() {
    const router = useRouter()
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        try {
            await signIn(email, password)
            router.push('/')
            router.refresh()
        } catch (err: any) {
            setError(err.message || 'Failed to sign in')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box minH="100vh" display="flex" alignItems="stretch">
            <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} w="full" minH="100vh">
                {/* Left side - Branding (Full height, gradient background) */}
                <GridItem
                    display={{ base: 'none', lg: 'flex' }}
                    bg="linear-gradient(180deg, #ecfdf5 0%, #d1fae5 100%)"
                    p={{ lg: 12, xl: 16 }}
                    flexDir="column"
                    justifyContent="center"
                >
                    <MotionBox
                        initial={{ opacity: 0, x: -30 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.6 }}
                        maxW="500px"
                    >
                        <Box
                            w={24}
                            h={24}
                            borderRadius="2xl"
                            bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            color="white"
                            mb={10}
                            boxShadow="0 12px 40px rgba(16, 185, 129, 0.4)"
                        >
                            <LeafIcon />
                        </Box>

                        <Heading
                            fontSize={{ lg: '4xl', xl: '5xl' }}
                            mb={6}
                            className="gradient-text"
                            lineHeight="1.1"
                            fontWeight="800"
                        >
                            Start Your
                            <br />
                            Eco-Journey
                        </Heading>

                        <Text color="gray.600" fontSize={{ lg: 'lg', xl: 'xl' }} lineHeight="1.8" mb={10}>
                            Join thousands reducing their environmental impact through smarter grocery choices.
                        </Text>

                        <VStack align="start" spacing={5}>
                            {features.map((feature, index) => (
                                <MotionBox
                                    key={feature}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ duration: 0.4, delay: 0.3 + index * 0.1 }}
                                >
                                    <HStack spacing={4}>
                                        <Box color="emerald.500">
                                            <CheckIcon />
                                        </Box>
                                        <Text fontSize={{ lg: 'md', xl: 'lg' }} color="gray.700" fontWeight="500">
                                            {feature}
                                        </Text>
                                    </HStack>
                                </MotionBox>
                            ))}
                        </VStack>
                    </MotionBox>
                </GridItem>

                {/* Right side - Form (Full height, white background) */}
                <GridItem
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    bg="white"
                    p={{ base: 6, md: 12, lg: 16 }}
                >
                    <MotionBox
                        w="full"
                        maxW="480px"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                    >
                        {/* Mobile logo */}
                        <Box display={{ base: 'block', lg: 'none' }} mb={8} textAlign="center">
                            <Box
                                w={20}
                                h={20}
                                borderRadius="xl"
                                bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                display="inline-flex"
                                alignItems="center"
                                justifyContent="center"
                                color="white"
                                mb={4}
                            >
                                <LeafIcon />
                            </Box>
                        </Box>

                        <VStack spacing={8} align="stretch">
                            <Box textAlign={{ base: 'center', lg: 'left' }}>
                                <Heading fontSize={{ base: '2xl', lg: '3xl' }} mb={3} fontWeight="700">
                                    Welcome back
                                </Heading>
                                <Text color="gray.500" fontSize={{ base: 'md', lg: 'lg' }}>
                                    Sign in to continue your eco-journey
                                </Text>
                            </Box>

                            <Box as="form" onSubmit={handleSubmit}>
                                <VStack spacing={5}>
                                    {error && (
                                        <Alert
                                            status="error"
                                            borderRadius="xl"
                                            bg="red.50"
                                            border="1px solid"
                                            borderColor="red.200"
                                            p={4}
                                        >
                                            <Box color="red.500" mr={3}>
                                                <AlertIcon />
                                            </Box>
                                            <Text color="red.700" fontSize="sm">{error}</Text>
                                        </Alert>
                                    )}

                                    <FormControl isRequired>
                                        <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                                            Email Address
                                        </FormLabel>
                                        <InputGroup size="lg">
                                            <InputLeftElement color="gray.400" h="full">
                                                <MailIcon />
                                            </InputLeftElement>
                                            <Input
                                                type="email"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                placeholder="you@example.com"
                                                h="56px"
                                                borderRadius="xl"
                                                bg="gray.50"
                                                border="2px solid"
                                                borderColor="gray.200"
                                                fontSize="md"
                                                _hover={{ borderColor: 'emerald.300', bg: 'white' }}
                                                _focus={{
                                                    borderColor: 'emerald.500',
                                                    bg: 'white',
                                                    boxShadow: '0 0 0 4px rgba(16, 185, 129, 0.1)',
                                                }}
                                            />
                                        </InputGroup>
                                    </FormControl>

                                    <FormControl isRequired>
                                        <FormLabel fontSize="sm" fontWeight="600" color="gray.700" mb={2}>
                                            Password
                                        </FormLabel>
                                        <InputGroup size="lg">
                                            <InputLeftElement color="gray.400" h="full">
                                                <LockIcon />
                                            </InputLeftElement>
                                            <Input
                                                type="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder="••••••••"
                                                h="56px"
                                                borderRadius="xl"
                                                bg="gray.50"
                                                border="2px solid"
                                                borderColor="gray.200"
                                                fontSize="md"
                                                _hover={{ borderColor: 'emerald.300', bg: 'white' }}
                                                _focus={{
                                                    borderColor: 'emerald.500',
                                                    bg: 'white',
                                                    boxShadow: '0 0 0 4px rgba(16, 185, 129, 0.1)',
                                                }}
                                            />
                                        </InputGroup>
                                    </FormControl>

                                    <Button
                                        type="submit"
                                        w="full"
                                        h="56px"
                                        mt={4}
                                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                        color="white"
                                        fontSize="lg"
                                        fontWeight="600"
                                        borderRadius="xl"
                                        isLoading={loading}
                                        loadingText="Signing in..."
                                        _hover={{
                                            transform: 'translateY(-2px)',
                                            boxShadow: '0 12px 30px rgba(16, 185, 129, 0.4)',
                                        }}
                                        _active={{
                                            transform: 'translateY(0)',
                                        }}
                                        transition="all 0.2s"
                                        boxShadow="0 6px 20px rgba(16, 185, 129, 0.35)"
                                    >
                                        Sign In
                                    </Button>

                                    <Text textAlign="center" fontSize="md" color="gray.600" pt={2}>
                                        Don't have an account?{' '}
                                        <Link
                                            href="/auth/signup"
                                            color="emerald.600"
                                            fontWeight="600"
                                            _hover={{ color: 'emerald.700', textDecoration: 'underline' }}
                                        >
                                            Sign up free
                                        </Link>
                                    </Text>
                                </VStack>
                            </Box>
                        </VStack>
                    </MotionBox>
                </GridItem>
            </Grid>
        </Box>
    )
}
