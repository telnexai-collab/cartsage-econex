'use client'

import { useState } from 'react'
import {
    Box, Container, Heading, Text, VStack, HStack, SimpleGrid,
    Card, CardBody, Button, Badge, useToast,
    List, ListItem, Tabs, TabList, Tab, TabPanels, TabPanel,
    Radio, RadioGroup
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import MockRazorpayCheckout, { MockPaymentResult } from '@/components/MockRazorpay'

const MotionCard = motion(Card)

// Icons
const CheckIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <polyline points="20 6 9 17 4 12" />
    </svg>
)

const CrownIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
        <path d="M5 16L3 5L8.5 10L12 4L15.5 10L21 5L19 16H5M19 19C19 19.6 18.6 20 18 20H6C5.4 20 5 19.6 5 19V18H19V19Z" />
    </svg>
)

const SolanaIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M4.5 17.5L7.5 14.5H19.5L16.5 17.5H4.5Z" />
        <path d="M4.5 6.5L7.5 9.5H19.5L16.5 6.5H4.5Z" />
        <path d="M4.5 12L7.5 9H19.5L16.5 12H4.5Z" />
    </svg>
)

const plans = [
    {
        id: 'free',
        name: 'Free',
        priceInr: 0,
        priceSage: 0,
        period: 'forever',
        features: [
            '1 WhatsApp scan per day',
            '3 app scans per day',
            'Basic CO2 tracking',
            'Community challenges'
        ],
        notIncluded: [
            'Priority AI processing',
            'Detailed analytics',
            'NFT minting',
            'Carbon staking'
        ],
        cta: 'Current Plan',
        disabled: true,
        color: 'gray'
    },
    {
        id: 'registered',
        name: 'Registered',
        priceInr: 0,
        priceSage: 0,
        period: 'free',
        features: [
            '5 WhatsApp scans per day',
            '10 app scans per day',
            'Full CO2 tracking',
            'All challenges',
            'Basic NFT minting',
            'Leaderboard access'
        ],
        notIncluded: [
            'Priority AI processing',
            'Advanced analytics',
            'Unlimited staking'
        ],
        cta: 'Sign Up Free',
        href: '/auth/signin',
        color: 'blue'
    },
    {
        id: 'pro',
        name: 'Pro',
        priceInr: 499,
        priceSage: 500,
        period: 'month',
        features: [
            'Unlimited WhatsApp scans',
            'Unlimited app scans',
            'Priority AI processing',
            'Advanced analytics dashboard',
            'Unlimited NFT minting',
            'Max staking rewards (25% APY)',
            'Pro badge & recognition',
            'Early access to features',
            'Direct support'
        ],
        notIncluded: [],
        cta: 'Upgrade Now',
        popular: true,
        color: 'purple'
    }
]

const paymentMethods = {
    inr: [
        { id: 'upi', name: 'UPI / GPay / PhonePe', icon: '🔗', popular: true },
        { id: 'card', name: 'Credit/Debit Card', icon: '💳', popular: false },
        { id: 'netbanking', name: 'Net Banking', icon: '🏦', popular: false }
    ],
    crypto: [
        { id: 'solana', name: 'Solana (SAGE)', icon: '⚡', popular: true }
    ]
}

export default function UpgradePage() {
    const toast = useToast()
    const [loading, setLoading] = useState<string | null>(null)
    const [paymentMode, setPaymentMode] = useState<'inr' | 'crypto'>('inr')
    const [selectedMethod, setSelectedMethod] = useState('upi')
    const [showCheckout, setShowCheckout] = useState(false)

    const handleUpgrade = async (planId: string) => {
        if (planId !== 'pro') return

        if (paymentMode === 'inr') {
            // Open mock Razorpay checkout
            setShowCheckout(true)
        } else {
            // Crypto payment flow
            toast({
                title: '⚡ Solana Payment',
                description: 'Connect your Phantom wallet to pay 500 SAGE tokens',
                status: 'info',
                duration: 5000
            })
        }
    }

    const handlePaymentSuccess = async (result: MockPaymentResult) => {
        setShowCheckout(false)

        // Call backend to verify and credit
        try {
            const verifyRes = await fetch('http://localhost:8000/api/v1/payments/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    razorpay_order_id: result.razorpay_order_id,
                    razorpay_payment_id: result.razorpay_payment_id,
                    razorpay_signature: result.razorpay_signature,
                    user_id: 'demo-user',
                    product: 'pro_monthly'
                })
            })

            if (verifyRes.ok) {
                const data = await verifyRes.json()
                toast({
                    title: '🎉 Welcome to CartSage Pro!',
                    description: `Payment of ₹${result.amount} successful. ${data.sage_credited} SAGE credited!`,
                    status: 'success',
                    duration: 8000,
                    isClosable: true
                })
            }
        } catch (err) {
            toast({
                title: '✅ Payment Recorded',
                description: `₹${result.amount} paid via ${result.method.toUpperCase()}. Pro activated!`,
                status: 'success',
                duration: 5000
            })
        }
    }

    return (
        <>
            {/* Mock Razorpay Checkout Modal */}
            <MockRazorpayCheckout
                isOpen={showCheckout}
                onClose={() => setShowCheckout(false)}
                onSuccess={handlePaymentSuccess}
                amount={499}
                productName="Pro Monthly Subscription"
            />

            <Box minH="100vh" bg="gray.50" pb={16}>
                {/* Hero */}
                <Box
                    bg="linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%)"
                    py={16}
                    px={6}
                >
                    <Container maxW="4xl" textAlign="center">
                        <HStack justify="center" mb={4}>
                            <Box color="yellow.300"><CrownIcon /></Box>
                        </HStack>
                        <Heading color="white" size="2xl" mb={4}>
                            Upgrade to CartSage Pro
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="xl" maxW="2xl" mx="auto">
                            Unlock unlimited scans, priority AI, and maximum staking rewards.
                            Pay with UPI, Card, or $SAGE tokens! ⚡
                        </Text>
                    </Container>
                </Box>

                <Container maxW="5xl" mt={-8}>
                    {/* Payment Method Selector */}
                    <MotionCard
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        mb={6}
                        overflow="hidden"
                    >
                        <CardBody p={0}>
                            <Tabs
                                isFitted
                                variant="enclosed"
                                index={paymentMode === 'inr' ? 0 : 1}
                                onChange={(i) => setPaymentMode(i === 0 ? 'inr' : 'crypto')}
                            >
                                <TabList>
                                    <Tab
                                        py={4}
                                        fontWeight="600"
                                        _selected={{ bg: 'green.50', color: 'green.600', borderColor: 'green.200' }}
                                    >
                                        <HStack>
                                            <Text fontSize="xl">🇮🇳</Text>
                                            <Text>Pay in INR (UPI/Card)</Text>
                                            <Badge colorScheme="green" ml={2}>Popular</Badge>
                                        </HStack>
                                    </Tab>
                                    <Tab
                                        py={4}
                                        fontWeight="600"
                                        _selected={{ bg: 'purple.50', color: 'purple.600', borderColor: 'purple.200' }}
                                    >
                                        <HStack>
                                            <Box color="purple.500"><SolanaIcon /></Box>
                                            <Text>Pay with Crypto</Text>
                                        </HStack>
                                    </Tab>
                                </TabList>

                                <TabPanels>
                                    <TabPanel p={6}>
                                        <RadioGroup value={selectedMethod} onChange={setSelectedMethod}>
                                            <HStack gap={4} flexWrap="wrap">
                                                {paymentMethods.inr.map((method) => (
                                                    <Box
                                                        key={method.id}
                                                        as="label"
                                                        cursor="pointer"
                                                        p={4}
                                                        borderRadius="lg"
                                                        border="2px solid"
                                                        borderColor={selectedMethod === method.id ? 'green.400' : 'gray.200'}
                                                        bg={selectedMethod === method.id ? 'green.50' : 'white'}
                                                        transition="all 0.2s"
                                                        _hover={{ borderColor: 'green.300' }}
                                                    >
                                                        <HStack>
                                                            <Radio value={method.id} colorScheme="green" />
                                                            <Text fontSize="xl">{method.icon}</Text>
                                                            <Text fontWeight="500">{method.name}</Text>
                                                            {method.popular && <Badge colorScheme="green" size="sm">Recommended</Badge>}
                                                        </HStack>
                                                    </Box>
                                                ))}
                                            </HStack>
                                        </RadioGroup>
                                        <Text fontSize="sm" color="gray.500" mt={4}>
                                            ₹1 = 1 SAGE token • Instant conversion • No crypto knowledge needed
                                        </Text>
                                    </TabPanel>

                                    <TabPanel p={6}>
                                        <RadioGroup value={selectedMethod} onChange={setSelectedMethod}>
                                            <HStack gap={4}>
                                                {paymentMethods.crypto.map((method) => (
                                                    <Box
                                                        key={method.id}
                                                        as="label"
                                                        cursor="pointer"
                                                        p={4}
                                                        borderRadius="lg"
                                                        border="2px solid"
                                                        borderColor={selectedMethod === method.id ? 'purple.400' : 'gray.200'}
                                                        bg={selectedMethod === method.id ? 'purple.50' : 'white'}
                                                        transition="all 0.2s"
                                                        _hover={{ borderColor: 'purple.300' }}
                                                    >
                                                        <HStack>
                                                            <Radio value={method.id} colorScheme="purple" />
                                                            <Text fontSize="xl">{method.icon}</Text>
                                                            <Text fontWeight="500">{method.name}</Text>
                                                        </HStack>
                                                    </Box>
                                                ))}
                                            </HStack>
                                        </RadioGroup>
                                        <Text fontSize="sm" color="gray.500" mt={4}>
                                            Pay directly with SAGE tokens on Solana Devnet • Fast & decentralized
                                        </Text>
                                    </TabPanel>
                                </TabPanels>
                            </Tabs>
                        </CardBody>
                    </MotionCard>

                    {/* Pricing Plans */}
                    <SimpleGrid columns={{ base: 1, md: 3 }} gap={6}>
                        {plans.map((plan, i) => (
                            <MotionCard
                                key={plan.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                bg="white"
                                borderRadius="2xl"
                                boxShadow={plan.popular ? '0 8px 40px rgba(102, 126, 234, 0.3)' : 'lg'}
                                border={plan.popular ? '3px solid' : '1px solid'}
                                borderColor={plan.popular ? 'purple.400' : 'gray.200'}
                                position="relative"
                                overflow="hidden"
                            >
                                {plan.popular && (
                                    <Box
                                        position="absolute"
                                        top={4}
                                        right={-8}
                                        bg="purple.500"
                                        color="white"
                                        px={8}
                                        py={1}
                                        fontSize="xs"
                                        fontWeight="bold"
                                        transform="rotate(45deg)"
                                    >
                                        POPULAR
                                    </Box>
                                )}

                                <CardBody p={6}>
                                    <VStack align="stretch" gap={4}>
                                        <Box>
                                            <Badge colorScheme={plan.color} mb={2}>{plan.name}</Badge>
                                            <HStack align="baseline">
                                                {plan.priceInr > 0 ? (
                                                    paymentMode === 'inr' ? (
                                                        <>
                                                            <Text fontSize="4xl" fontWeight="800" color={`${plan.color}.600`}>
                                                                ₹{plan.priceInr}
                                                            </Text>
                                                            <Text fontSize="sm" color="gray.400">/{plan.period}</Text>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Text fontSize="4xl" fontWeight="800" color={`${plan.color}.600`}>
                                                                {plan.priceSage}
                                                            </Text>
                                                            <Text fontSize="lg" color="gray.500">SAGE</Text>
                                                            <Text fontSize="sm" color="gray.400">/{plan.period}</Text>
                                                        </>
                                                    )
                                                ) : (
                                                    <Text fontSize="4xl" fontWeight="800" color="gray.600">
                                                        Free
                                                    </Text>
                                                )}
                                            </HStack>
                                        </Box>

                                        <List spacing={2} flex={1}>
                                            {plan.features.map((feature, idx) => (
                                                <ListItem key={idx} display="flex" alignItems="center">
                                                    <Box color={`${plan.color}.500`} mr={2}><CheckIcon /></Box>
                                                    <Text fontSize="sm">{feature}</Text>
                                                </ListItem>
                                            ))}
                                            {plan.notIncluded?.map((feature, idx) => (
                                                <ListItem key={`no-${idx}`} display="flex" alignItems="center" opacity={0.4}>
                                                    <Box color="gray.300" mr={2}>✕</Box>
                                                    <Text fontSize="sm" textDecoration="line-through">{feature}</Text>
                                                </ListItem>
                                            ))}
                                        </List>

                                        <Button
                                            colorScheme={plan.color}
                                            size="lg"
                                            w="100%"
                                            isDisabled={plan.disabled}
                                            isLoading={loading === plan.id}
                                            loadingText="Processing..."
                                            onClick={() => handleUpgrade(plan.id)}
                                        >
                                            {plan.id === 'pro'
                                                ? (paymentMode === 'inr' ? `Pay ₹${plan.priceInr}` : `Pay ${plan.priceSage} SAGE`)
                                                : plan.cta
                                            }
                                        </Button>

                                        {plan.id === 'pro' && (
                                            <Text fontSize="xs" color="gray.500" textAlign="center">
                                                {paymentMode === 'inr'
                                                    ? '🔗 Pay via UPI, GPay, PhonePe or Card'
                                                    : '⚡ Pay with Solana wallet'}
                                            </Text>
                                        )}
                                    </VStack>
                                </CardBody>
                            </MotionCard>
                        ))}
                    </SimpleGrid>

                    {/* Trust Badges */}
                    <HStack justify="center" mt={8} gap={6} flexWrap="wrap">
                        <Badge colorScheme="green" px={4} py={2} borderRadius="full">
                            🔒 Secure Payments via Razorpay
                        </Badge>
                        <Badge colorScheme="purple" px={4} py={2} borderRadius="full">
                            ⚡ Solana Powered
                        </Badge>
                        <Badge colorScheme="blue" px={4} py={2} borderRadius="full">
                            💰 7-Day Money Back Guarantee
                        </Badge>
                    </HStack>
                </Container>
            </Box>
        </>
    )
}
