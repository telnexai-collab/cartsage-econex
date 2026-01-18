'use client'

import { useState, useEffect } from 'react'
import {
    Box, Modal, ModalOverlay, ModalContent, ModalBody,
    VStack, HStack, Text, Button, Input, Divider,
    Progress, Badge, Image
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion(Box)

interface MockRazorpayProps {
    isOpen: boolean
    onClose: () => void
    onSuccess: (result: MockPaymentResult) => void
    amount: number
    productName: string
    customerEmail?: string
    customerPhone?: string
}

export interface MockPaymentResult {
    razorpay_order_id: string
    razorpay_payment_id: string
    razorpay_signature: string
    amount: number
    method: string
}

type PaymentStep = 'select' | 'upi' | 'card' | 'processing' | 'success' | 'failed'

export default function MockRazorpayCheckout({
    isOpen,
    onClose,
    onSuccess,
    amount,
    productName,
    customerEmail,
    customerPhone
}: MockRazorpayProps) {
    const [step, setStep] = useState<PaymentStep>('select')
    const [upiId, setUpiId] = useState('')
    const [cardNumber, setCardNumber] = useState('')
    const [cardExpiry, setCardExpiry] = useState('')
    const [cardCvv, setCardCvv] = useState('')
    const [progress, setProgress] = useState(0)
    const [selectedMethod, setSelectedMethod] = useState('')

    // Reset on open
    useEffect(() => {
        if (isOpen) {
            setStep('select')
            setProgress(0)
            setUpiId('')
            setCardNumber('')
        }
    }, [isOpen])

    const handleUPIPay = () => {
        if (!upiId || !upiId.includes('@')) return
        setSelectedMethod('upi')
        processPayment()
    }

    const handleCardPay = () => {
        if (cardNumber.length < 16 || cardExpiry.length < 5 || cardCvv.length < 3) return
        setSelectedMethod('card')
        processPayment()
    }

    const processPayment = () => {
        setStep('processing')
        setProgress(0)

        // Simulate processing with progress
        const interval = setInterval(() => {
            setProgress(prev => {
                if (prev >= 100) {
                    clearInterval(interval)
                    // 95% success rate for demo
                    if (Math.random() > 0.05) {
                        setStep('success')
                        setTimeout(() => {
                            const result: MockPaymentResult = {
                                razorpay_order_id: `order_${Date.now().toString(36).toUpperCase()}`,
                                razorpay_payment_id: `pay_${Date.now().toString(36).toUpperCase()}`,
                                razorpay_signature: btoa(`sig_${Date.now()}`),
                                amount: amount,
                                method: selectedMethod
                            }
                            onSuccess(result)
                            onClose()
                        }, 1500)
                    } else {
                        setStep('failed')
                    }
                    return 100
                }
                return prev + 5
            })
        }, 100)
    }

    const formatCard = (value: string) => {
        const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '')
        const matches = v.match(/\d{4,16}/g)
        const match = matches && matches[0] || ''
        const parts = []
        for (let i = 0; i < match.length; i += 4) {
            parts.push(match.substring(i, i + 4))
        }
        return parts.length ? parts.join(' ') : value
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} isCentered size="md">
            <ModalOverlay bg="blackAlpha.800" />
            <ModalContent
                bg="white"
                borderRadius="xl"
                overflow="hidden"
                mx={4}
            >
                {/* Header */}
                <Box
                    bg="linear-gradient(135deg, #3395FF 0%, #2B6CB0 100%)"
                    px={6}
                    py={4}
                >
                    <HStack justify="space-between">
                        <HStack>
                            <Box
                                w="40px"
                                h="40px"
                                bg="white"
                                borderRadius="lg"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                fontWeight="bold"
                                color="#2B6CB0"
                            >
                                CS
                            </Box>
                            <VStack align="start" spacing={0}>
                                <Text color="white" fontWeight="600" fontSize="sm">
                                    CartSage
                                </Text>
                                <Text color="whiteAlpha.800" fontSize="xs">
                                    {productName}
                                </Text>
                            </VStack>
                        </HStack>
                        <VStack align="end" spacing={0}>
                            <Text color="white" fontWeight="700" fontSize="xl">
                                ₹{amount}
                            </Text>
                            <Badge colorScheme="green" fontSize="xs">
                                Secure
                            </Badge>
                        </VStack>
                    </HStack>
                </Box>

                <ModalBody p={0}>
                    <AnimatePresence mode="wait">
                        {/* Method Selection */}
                        {step === 'select' && (
                            <MotionBox
                                key="select"
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                p={6}
                            >
                                <Text fontWeight="600" mb={4}>Choose Payment Method</Text>

                                {/* UPI Button */}
                                <Box
                                    p={4}
                                    border="1px solid"
                                    borderColor="gray.200"
                                    borderRadius="lg"
                                    cursor="pointer"
                                    _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
                                    onClick={() => setStep('upi')}
                                    mb={3}
                                >
                                    <HStack justify="space-between">
                                        <HStack>
                                            <Text fontSize="xl">🔗</Text>
                                            <VStack align="start" spacing={0}>
                                                <Text fontWeight="500">UPI</Text>
                                                <Text fontSize="xs" color="gray.500">
                                                    GPay, PhonePe, Paytm
                                                </Text>
                                            </VStack>
                                        </HStack>
                                        <Badge colorScheme="green">Popular</Badge>
                                    </HStack>
                                </Box>

                                {/* Card Button */}
                                <Box
                                    p={4}
                                    border="1px solid"
                                    borderColor="gray.200"
                                    borderRadius="lg"
                                    cursor="pointer"
                                    _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
                                    onClick={() => setStep('card')}
                                >
                                    <HStack>
                                        <Text fontSize="xl">💳</Text>
                                        <VStack align="start" spacing={0}>
                                            <Text fontWeight="500">Credit / Debit Card</Text>
                                            <Text fontSize="xs" color="gray.500">
                                                Visa, Mastercard, RuPay
                                            </Text>
                                        </VStack>
                                    </HStack>
                                </Box>

                                <Divider my={4} />

                                <HStack justify="center" spacing={4}>
                                    <Image src="https://cdn.razorpay.com/static/assets/logo/visa.svg" h="20px" alt="Visa" />
                                    <Image src="https://cdn.razorpay.com/static/assets/logo/mastercard.svg" h="20px" alt="Mastercard" />
                                    <Image src="https://cdn.razorpay.com/static/assets/logo/rupay.svg" h="20px" alt="RuPay" />
                                </HStack>
                            </MotionBox>
                        )}

                        {/* UPI Form */}
                        {step === 'upi' && (
                            <MotionBox
                                key="upi"
                                initial={{ opacity: 0, x: 50 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                p={6}
                            >
                                <HStack mb={4}>
                                    <Button size="sm" variant="ghost" onClick={() => setStep('select')}>
                                        ←
                                    </Button>
                                    <Text fontWeight="600">Pay via UPI</Text>
                                </HStack>

                                <Input
                                    placeholder="Enter UPI ID (e.g., name@upi)"
                                    value={upiId}
                                    onChange={(e) => setUpiId(e.target.value)}
                                    mb={4}
                                    size="lg"
                                />

                                <Text fontSize="xs" color="gray.500" mb={4}>
                                    Demo: Use any valid UPI format like demo@upi
                                </Text>

                                <Button
                                    w="full"
                                    colorScheme="blue"
                                    size="lg"
                                    onClick={handleUPIPay}
                                    isDisabled={!upiId.includes('@')}
                                >
                                    Pay ₹{amount}
                                </Button>
                            </MotionBox>
                        )}

                        {/* Card Form */}
                        {step === 'card' && (
                            <MotionBox
                                key="card"
                                initial={{ opacity: 0, x: 50 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -50 }}
                                p={6}
                            >
                                <HStack mb={4}>
                                    <Button size="sm" variant="ghost" onClick={() => setStep('select')}>
                                        ←
                                    </Button>
                                    <Text fontWeight="600">Pay via Card</Text>
                                </HStack>

                                <VStack spacing={3}>
                                    <Input
                                        placeholder="Card Number"
                                        value={cardNumber}
                                        onChange={(e) => setCardNumber(formatCard(e.target.value))}
                                        maxLength={19}
                                        size="lg"
                                    />
                                    <HStack w="full">
                                        <Input
                                            placeholder="MM/YY"
                                            value={cardExpiry}
                                            onChange={(e) => {
                                                let v = e.target.value.replace(/\D/g, '')
                                                if (v.length >= 2) v = v.slice(0, 2) + '/' + v.slice(2, 4)
                                                setCardExpiry(v)
                                            }}
                                            maxLength={5}
                                            size="lg"
                                        />
                                        <Input
                                            placeholder="CVV"
                                            value={cardCvv}
                                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                            maxLength={4}
                                            type="password"
                                            size="lg"
                                        />
                                    </HStack>
                                </VStack>

                                <Text fontSize="xs" color="gray.500" my={4}>
                                    Demo: Use 4111 1111 1111 1111, any expiry, any CVV
                                </Text>

                                <Button
                                    w="full"
                                    colorScheme="blue"
                                    size="lg"
                                    onClick={handleCardPay}
                                    isDisabled={cardNumber.replace(/\s/g, '').length < 16}
                                >
                                    Pay ₹{amount}
                                </Button>
                            </MotionBox>
                        )}

                        {/* Processing */}
                        {step === 'processing' && (
                            <MotionBox
                                key="processing"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                p={6}
                                textAlign="center"
                            >
                                <Box
                                    w="80px"
                                    h="80px"
                                    mx="auto"
                                    mb={4}
                                    borderRadius="full"
                                    bg="blue.50"
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="center"
                                >
                                    <MotionBox
                                        animate={{ rotate: 360 }}
                                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                        fontSize="3xl"
                                    >
                                        ⏳
                                    </MotionBox>
                                </Box>
                                <Text fontWeight="600" mb={2}>Processing Payment</Text>
                                <Text color="gray.500" fontSize="sm" mb={4}>
                                    Please wait while we confirm your payment...
                                </Text>
                                <Progress
                                    value={progress}
                                    colorScheme="blue"
                                    borderRadius="full"
                                    size="sm"
                                />
                            </MotionBox>
                        )}

                        {/* Success */}
                        {step === 'success' && (
                            <MotionBox
                                key="success"
                                initial={{ opacity: 0, scale: 0.8 }}
                                animate={{ opacity: 1, scale: 1 }}
                                p={6}
                                textAlign="center"
                            >
                                <MotionBox
                                    initial={{ scale: 0 }}
                                    animate={{ scale: [0, 1.2, 1] }}
                                    transition={{ duration: 0.5 }}
                                    fontSize="5xl"
                                    mb={4}
                                >
                                    ✅
                                </MotionBox>
                                <Text fontWeight="700" fontSize="xl" color="green.600" mb={2}>
                                    Payment Successful!
                                </Text>
                                <Text color="gray.500">
                                    ₹{amount} paid via {selectedMethod.toUpperCase()}
                                </Text>
                            </MotionBox>
                        )}

                        {/* Failed */}
                        {step === 'failed' && (
                            <MotionBox
                                key="failed"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                p={6}
                                textAlign="center"
                            >
                                <Text fontSize="5xl" mb={4}>❌</Text>
                                <Text fontWeight="600" color="red.500" mb={4}>
                                    Payment Failed
                                </Text>
                                <Button colorScheme="blue" onClick={() => setStep('select')}>
                                    Try Again
                                </Button>
                            </MotionBox>
                        )}
                    </AnimatePresence>
                </ModalBody>

                {/* Footer */}
                <Box px={6} py={3} bg="gray.50" borderTop="1px solid" borderColor="gray.200">
                    <HStack justify="center" spacing={2}>
                        <Text fontSize="xs" color="gray.400">Secured by</Text>
                        <Text fontSize="xs" fontWeight="700" color="blue.600">Razorpay</Text>
                        <Text fontSize="xs" color="gray.400">🔒</Text>
                    </HStack>
                </Box>
            </ModalContent>
        </Modal>
    )
}
