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
import { signUp } from '@/lib/supabase/auth'

const MotionBox = motion.create(Box)

const LeafIcon = () => (
  <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
  </svg>
)

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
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

export default function SignUpPage() {
  const router = useRouter()
  const toast = useToast()

  // Form state
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [otp, setOtp] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [employeeCount, setEmployeeCount] = useState('')

  // UI state
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [authMethod, setAuthMethod] = useState<'email' | 'phone'>('email')
  const [accountType, setAccountType] = useState<'individual' | 'professional'>('individual')
  const [showOtpInput, setShowOtpInput] = useState(false)

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await signUp(email, password)
      toast({
        title: 'Account created!',
        description: 'Welcome to CartSage! Redirecting...',
        status: 'success',
        duration: 2000,
      })
      setTimeout(() => router.push('/'), 1000)
    } catch (err: any) {
      setError(err.message || 'Sign up failed')
    } finally {
      setLoading(false)
    }
  }

  const handleSendOtp = async () => {
    if (!phone || phone.length < 10) {
      setError('Please enter a valid phone number')
      return
    }

    setLoading(true)
    setError('')

    // Simulate OTP send
    setTimeout(() => {
      setShowOtpInput(true)
      toast({
        title: 'OTP Sent!',
        description: `Verification code sent to +91${phone}`,
        status: 'success',
        duration: 3000,
      })
      setLoading(false)
    }, 1000)
  }

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      setError('Please enter 6-digit OTP')
      return
    }

    setLoading(true)

    // Simulate verification
    setTimeout(() => {
      toast({
        title: 'Account created!',
        description: 'Welcome to CartSage!',
        status: 'success',
        duration: 2000,
      })
      router.push('/')
    }, 1000)
  }

  const features = [
    'Earn $SAGE tokens for green choices',
    'Real-time carbon tracking',
    'AI-powered meal planning',
    'Join carbon challenges',
    accountType === 'professional' ? 'ESG reporting dashboard' : 'Family carbon inheritance',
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
            Join the<br />Eco Revolution
          </Heading>

          <Text color="gray.600" fontSize="md" mb={8}>
            {accountType === 'professional'
              ? 'Track your company\'s carbon footprint and boost ESG scores.'
              : 'Start tracking your grocery carbon footprint and earn rewards.'}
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
          maxW="420px"
        >
          <Heading fontSize="2xl" fontWeight="bold" color="gray.800" mb={2}>
            Create your account
          </Heading>
          <Text color="gray.500" mb={6}>
            Start your sustainable journey today
          </Text>

          {error && (
            <Box bg="red.50" border="1px solid" borderColor="red.200" borderRadius="lg" p={3} mb={4}>
              <Text fontSize="sm" color="red.600">⚠ {error}</Text>
            </Box>
          )}

          {/* Account Type Selection */}
          <Box mb={5}>
            <Text fontSize="sm" fontWeight="medium" color="gray.700" mb={3}>
              I want to sign up as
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
                  <Text fontSize="xs" color="gray.500">Personal use</Text>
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
                    Business
                  </Text>
                  <Text fontSize="xs" color="gray.500">ESG tracking</Text>
                </VStack>
              </Box>
            </HStack>
          </Box>

          {/* Company Fields for Professional */}
          {accountType === 'professional' && (
            <HStack mb={4} spacing={3}>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.700">Company Name</FormLabel>
                <Input
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Corp"
                  size="lg"
                  borderRadius="xl"
                  bg="gray.50"
                  _focus={{ borderColor: '#2d8659', bg: 'white' }}
                />
              </FormControl>
              <FormControl>
                <FormLabel fontSize="sm" color="gray.700">Employees</FormLabel>
                <Input
                  type="number"
                  value={employeeCount}
                  onChange={(e) => setEmployeeCount(e.target.value)}
                  placeholder="50"
                  size="lg"
                  borderRadius="xl"
                  bg="gray.50"
                  _focus={{ borderColor: '#2d8659', bg: 'white' }}
                />
              </FormControl>
            </HStack>
          )}

          {/* Auth Method Tabs */}
          <Tabs
            variant="soft-rounded"
            colorScheme="green"
            mb={5}
            onChange={(index) => setAuthMethod(index === 0 ? 'email' : 'phone')}
          >
            <TabList bg="gray.100" p={1} borderRadius="full">
              <Tab flex={1} borderRadius="full" _selected={{ bg: '#2d8659', color: 'white' }}>
                <HStack spacing={2}><EmailIcon /><Text>Email</Text></HStack>
              </Tab>
              <Tab flex={1} borderRadius="full" _selected={{ bg: '#2d8659', color: 'white' }}>
                <HStack spacing={2}><PhoneIcon /><Text>Phone</Text></HStack>
              </Tab>
            </TabList>

            <TabPanels mt={4}>
              {/* Email Sign Up */}
              <TabPanel p={0}>
                <form onSubmit={handleEmailSignUp}>
                  <VStack spacing={4}>
                    <FormControl>
                      <FormLabel fontSize="sm" color="gray.700">Full Name</FormLabel>
                      <Input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        size="lg"
                        borderRadius="xl"
                        bg="gray.50"
                        _focus={{ borderColor: '#2d8659', bg: 'white' }}
                      />
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm" color="gray.700">Email Address *</FormLabel>
                      <HStack bg="gray.50" borderRadius="xl" border="1px solid" borderColor="gray.200" px={4} _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}>
                        <Box color="gray.400"><EmailIcon /></Box>
                        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" size="lg" border="none" bg="transparent" _focus={{ boxShadow: 'none' }} />
                      </HStack>
                    </FormControl>

                    <FormControl>
                      <FormLabel fontSize="sm" color="gray.700">Password *</FormLabel>
                      <HStack bg="gray.50" borderRadius="xl" border="1px solid" borderColor="gray.200" px={4} _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}>
                        <Box color="gray.400"><LockIcon /></Box>
                        <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters" size="lg" border="none" bg="transparent" _focus={{ boxShadow: 'none' }} />
                      </HStack>
                    </FormControl>

                    <Button type="submit" w="100%" size="lg" bg="#2d8659" color="white" borderRadius="xl" _hover={{ bg: '#236b47' }} isLoading={loading} loadingText="Creating account...">
                      Create Account
                    </Button>
                  </VStack>
                </form>
              </TabPanel>

              {/* Phone Sign Up */}
              <TabPanel p={0}>
                <VStack spacing={4}>
                  {!showOtpInput ? (
                    <>
                      <FormControl>
                        <FormLabel fontSize="sm" color="gray.700">Phone Number *</FormLabel>
                        <HStack bg="gray.50" borderRadius="xl" border="1px solid" borderColor="gray.200" px={4} _focusWithin={{ borderColor: '#2d8659', bg: 'white' }}>
                          <Text color="gray.500" fontWeight="medium">+91</Text>
                          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" size="lg" border="none" bg="transparent" _focus={{ boxShadow: 'none' }} />
                        </HStack>
                      </FormControl>

                      <Button w="100%" size="lg" bg="#2d8659" color="white" borderRadius="xl" _hover={{ bg: '#236b47' }} isLoading={loading} loadingText="Sending OTP..." onClick={handleSendOtp}>
                        Send OTP
                      </Button>
                    </>
                  ) : (
                    <>
                      <Text fontSize="sm" color="gray.600" textAlign="center">
                        Enter the 6-digit code sent to +91{phone}
                      </Text>

                      <HStack justify="center" spacing={2}>
                        <PinInput size="lg" otp value={otp} onChange={setOtp}>
                          <PinInputField borderRadius="xl" />
                          <PinInputField borderRadius="xl" />
                          <PinInputField borderRadius="xl" />
                          <PinInputField borderRadius="xl" />
                          <PinInputField borderRadius="xl" />
                          <PinInputField borderRadius="xl" />
                        </PinInput>
                      </HStack>

                      <Button w="100%" size="lg" bg="#2d8659" color="white" borderRadius="xl" _hover={{ bg: '#236b47' }} isLoading={loading} loadingText="Verifying..." onClick={handleVerifyOtp}>
                        Verify & Create Account
                      </Button>

                      <Button variant="ghost" size="sm" color="gray.500" onClick={() => { setShowOtpInput(false); setOtp(''); }}>
                        Change phone number
                      </Button>
                    </>
                  )}
                </VStack>
              </TabPanel>
            </TabPanels>
          </Tabs>

          <Text textAlign="center" color="gray.500" fontSize="sm">
            Already have an account?{' '}
            <Text as="span" color="#2d8659" fontWeight="medium" cursor="pointer" _hover={{ textDecoration: 'underline' }} onClick={() => router.push('/auth/signin')}>
              Sign in
            </Text>
          </Text>
        </MotionBox>
      </Flex>
    </Flex>
  )
}
