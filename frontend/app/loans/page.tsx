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
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Badge,
    Progress,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    useToast,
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
    Spinner,
    SimpleGrid,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface PhantomProvider {
    isPhantom?: boolean
    connect: () => Promise<{ publicKey: { toString: () => string } }>
    disconnect: () => Promise<void>
    signMessage: (message: Uint8Array, encoding: string) => Promise<{ signature: Uint8Array }>
    publicKey?: { toString: () => string } | null
    isConnected?: boolean
    on: (event: string, callback: () => void) => void
}

const TIERS = [
    { name: 'PRIME', min: 800, rate: 1.5, color: 'green', maxLoan: 500 },
    { name: 'EXCELLENT', min: 740, rate: 3.0, color: 'teal', maxLoan: 350 },
    { name: 'GOOD', min: 670, rate: 5.0, color: 'blue', maxLoan: 200 },
    { name: 'FAIR', min: 580, rate: 8.0, color: 'yellow', maxLoan: 100 },
    { name: 'POOR', min: 500, rate: 12.0, color: 'orange', maxLoan: 50 },
    { name: 'SUBPRIME', min: 300, rate: 18.0, color: 'red', maxLoan: 25 },
]

interface Loan {
    id: string
    amount: number
    remaining: number
    rate: number
    monthly: number
    due_date: string
    status: 'active' | 'repaid' | 'defaulted'
    tx_signature?: string
}

interface CreditScore {
    score: number
    tier: string
    history: { on_time_payments: number; early_payments: number; defaults: number }
    factors: { payment_history: number; credit_utilization: number; account_age: number; loan_history: number }
}

export default function LoansPage() {
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()

    // Wallet state
    const [provider, setProvider] = useState<PhantomProvider | null>(null)
    const [walletAddress, setWalletAddress] = useState<string | null>(null)
    const [walletConnecting, setWalletConnecting] = useState(false)

    // Loan state
    const [loading, setLoading] = useState(false)
    const [loanAmount, setLoanAmount] = useState(50)
    const [loanTerm, setLoanTerm] = useState(30)
    const [loanTxSignature, setLoanTxSignature] = useState<string | null>(null)

    const [creditScore, setCreditScore] = useState<CreditScore>({
        score: 725,
        tier: 'GOOD',
        history: { on_time_payments: 15, early_payments: 3, defaults: 0 },
        factors: { payment_history: 35, credit_utilization: 28, account_age: 42, loan_history: 12 }
    })

    const [activeLoans, setActiveLoans] = useState<Loan[]>([])
    const [loanHistory, setLoanHistory] = useState<Array<{ id: string; amount: number; status: string; repaid_early: boolean; tokens_saved: number }>>([])

    // Check for Phantom wallet
    useEffect(() => {
        const checkPhantom = () => {
            const solana = (window as any).solana
            if (solana?.isPhantom) {
                setProvider(solana as PhantomProvider)

                if (solana.isConnected && solana.publicKey) {
                    setWalletAddress(solana.publicKey.toString())
                }

                solana.on('accountChanged', () => {
                    if (solana?.publicKey) {
                        setWalletAddress(solana.publicKey.toString())
                    } else {
                        setWalletAddress(null)
                    }
                })
            }
        }

        if (typeof window !== 'undefined') {
            if ((window as any).solana) {
                checkPhantom()
            } else {
                window.addEventListener('load', checkPhantom)
                return () => window.removeEventListener('load', checkPhantom)
            }
        }
    }, [])

    // Fetch credit score and loans when wallet connected
    useEffect(() => {
        if (walletAddress) {
            fetchCreditScore()
            fetchLoans()
        }
    }, [walletAddress])

    const fetchCreditScore = async () => {
        if (!walletAddress) return

        try {
            const res = await fetch(`${API_URL}/api/v1/loans/credit-score/${walletAddress}`)
            if (res.ok) {
                const data = await res.json()
                setCreditScore(data)
            }
        } catch (error) {
            console.log('Using default credit score')
        }
    }

    const fetchLoans = async () => {
        if (!walletAddress) return

        try {
            const res = await fetch(`${API_URL}/api/v1/loans/${walletAddress}`)
            if (res.ok) {
                const data = await res.json()
                setActiveLoans(data.active_loans || [])
                setLoanHistory(data.loan_history || [])
            }
        } catch (error) {
            console.log('Using default loans')
        }
    }

    const connectWallet = async () => {
        if (!provider) {
            window.open('https://phantom.app/', '_blank')
            return
        }

        try {
            setWalletConnecting(true)
            const response = await provider.connect()
            const address = response.publicKey.toString()
            setWalletAddress(address)

            toast({
                title: '🎉 Wallet Connected!',
                description: `Connected to ${address.slice(0, 4)}...${address.slice(-4)}`,
                status: 'success',
                duration: 3000,
            })
        } catch (error) {
            toast({
                title: 'Connection Failed',
                description: 'Please approve the connection in Phantom',
                status: 'error',
                duration: 3000,
            })
        } finally {
            setWalletConnecting(false)
        }
    }

    const disconnectWallet = async () => {
        if (provider) {
            await provider.disconnect()
            setWalletAddress(null)
            setActiveLoans([])
            setLoanHistory([])
        }
    }

    const getTier = (score: number) => TIERS.find(t => score >= t.min) || TIERS[TIERS.length - 1]
    const tier = getTier(creditScore.score)

    const calculatePayment = () => {
        const monthlyRate = tier.rate / 100 / 12
        const payment = (loanAmount * monthlyRate * Math.pow(1 + monthlyRate, loanTerm)) / (Math.pow(1 + monthlyRate, loanTerm) - 1)
        return payment.toFixed(2)
    }

    const handleApplyLoan = async () => {
        if (!walletAddress || !provider) {
            toast({ title: 'Connect wallet first', status: 'warning' })
            return
        }

        setLoading(true)
        setLoanTxSignature(null)

        try {
            // Sign loan agreement message
            const message = `Carbon Credit Loan Agreement\nWallet: ${walletAddress}\nAmount: ${loanAmount} Credits\nTerm: ${loanTerm} days\nAPR: ${tier.rate}%\nMonthly: ${calculatePayment()} Credits\nTimestamp: ${Date.now()}`
            const encodedMessage = new TextEncoder().encode(message)

            const { signature } = await provider.signMessage(encodedMessage, 'utf8')
            const signatureBase58 = btoa(String.fromCharCode(...signature))

            // Submit to backend
            const res = await fetch(`${API_URL}/api/v1/loans/apply`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    wallet_address: walletAddress,
                    amount: loanAmount,
                    term_days: loanTerm,
                    apr: tier.rate,
                    signature: signatureBase58
                })
            })

            if (res.ok) {
                const data = await res.json()
                setLoanTxSignature(data.tx_signature || `loan_${Date.now()}`)

                // Add to active loans
                setActiveLoans(prev => [...prev, {
                    id: data.loan_id || Date.now().toString(),
                    amount: loanAmount,
                    remaining: loanAmount,
                    rate: tier.rate,
                    monthly: parseFloat(calculatePayment()),
                    due_date: new Date(Date.now() + loanTerm * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                    status: 'active',
                    tx_signature: data.tx_signature
                }])

                toast({
                    title: '💳 Loan Approved!',
                    description: `${loanAmount} carbon credits added to your wallet.`,
                    status: 'success',
                    duration: 5000
                })

                // Close modal after showing TX
                setTimeout(() => {
                    onClose()
                    setLoanTxSignature(null)
                }, 2000)
            } else {
                throw new Error('Loan application failed')
            }
        } catch (error: any) {
            if (error.message?.includes('User rejected')) {
                toast({ title: 'Signature cancelled', status: 'info' })
            } else {
                toast({ title: 'Loan application failed', status: 'error' })
            }
        } finally {
            setLoading(false)
        }
    }

    const handleRepay = async (loanId: string) => {
        if (!walletAddress || !provider) return

        setLoading(true)
        try {
            const message = `Repay Carbon Loan\nLoan ID: ${loanId}\nWallet: ${walletAddress}\nTimestamp: ${Date.now()}`
            const encodedMessage = new TextEncoder().encode(message)

            const { signature } = await provider.signMessage(encodedMessage, 'utf8')

            const res = await fetch(`${API_URL}/api/v1/loans/repay`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    loan_id: loanId,
                    wallet_address: walletAddress,
                    signature: btoa(String.fromCharCode(...signature))
                })
            })

            if (res.ok) {
                toast({
                    title: '✅ Payment Made!',
                    description: 'Your payment has been processed on-chain.',
                    status: 'success'
                })
                fetchLoans()
            }
        } catch (error) {
            toast({ title: 'Payment failed', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                    <Box>
                        <Heading size="xl" mb={2}>
                            💳 Carbon Credit Loans
                        </Heading>
                        <Text color="gray.600" fontSize="lg">
                            Borrow carbon credits now, repay with interest. Build your carbon credit score!
                        </Text>
                    </Box>
                    <HStack>
                        {walletAddress ? (
                            <>
                                <Badge colorScheme="green" fontSize="md" px={4} py={2}>
                                    🟢 {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                                </Badge>
                                <Button size="sm" variant="outline" colorScheme="red" onClick={disconnectWallet}>
                                    Disconnect
                                </Button>
                                <Button colorScheme="green" size="lg" onClick={onOpen}>
                                    Apply for Loan
                                </Button>
                            </>
                        ) : (
                            <Button
                                colorScheme="purple"
                                size="lg"
                                onClick={connectWallet}
                                isLoading={walletConnecting}
                                leftIcon={<Text>👻</Text>}
                            >
                                {provider ? 'Connect Phantom' : 'Install Phantom'}
                            </Button>
                        )}
                    </HStack>
                </Flex>

                {!walletAddress && (
                    <Alert status="warning" borderRadius="xl">
                        <AlertIcon />
                        <strong>Connect your Phantom wallet</strong>&nbsp;to view your credit score and apply for loans
                    </Alert>
                )}

                {/* Credit Score Card */}
                <MotionCard
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    bg="white"
                    borderRadius="xl"
                    overflow="hidden"
                >
                    <CardBody>
                        <Grid templateColumns={{ base: '1fr', md: '1fr 2fr' }} gap={8}>
                            <VStack spacing={4}>
                                <Text fontWeight="medium" color="gray.500">Your Carbon Credit Score</Text>
                                <Box
                                    w="180px"
                                    h="180px"
                                    borderRadius="full"
                                    bg={`${tier.color}.50`}
                                    border="8px solid"
                                    borderColor={`${tier.color}.400`}
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="center"
                                    flexDirection="column"
                                >
                                    <Text fontSize="4xl" fontWeight="bold" color={`${tier.color}.600`}>
                                        {walletAddress ? creditScore.score : '---'}
                                    </Text>
                                    <Badge colorScheme={tier.color} fontSize="md">
                                        {walletAddress ? tier.name : 'CONNECT'}
                                    </Badge>
                                </Box>
                                <Text fontSize="sm" color="gray.500">
                                    Rate: {tier.rate}% APR | Max: {tier.maxLoan} credits
                                </Text>
                            </VStack>

                            <VStack align="stretch" spacing={4}>
                                <Text fontWeight="bold">Score Factors</Text>
                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm">Payment History</Text>
                                        <Text fontSize="sm" fontWeight="bold">{creditScore.factors.payment_history}%</Text>
                                    </HStack>
                                    <Progress value={creditScore.factors.payment_history} colorScheme="green" size="sm" borderRadius="full" />
                                </Box>
                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm">Credit Utilization</Text>
                                        <Text fontSize="sm" fontWeight="bold">{creditScore.factors.credit_utilization}%</Text>
                                    </HStack>
                                    <Progress value={creditScore.factors.credit_utilization} colorScheme="blue" size="sm" borderRadius="full" />
                                </Box>
                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm">Account Age (days)</Text>
                                        <Text fontSize="sm" fontWeight="bold">{creditScore.factors.account_age}</Text>
                                    </HStack>
                                    <Progress value={(creditScore.factors.account_age / 365) * 100} colorScheme="purple" size="sm" borderRadius="full" />
                                </Box>

                                <Divider />

                                <HStack justify="space-around">
                                    <Stat textAlign="center">
                                        <StatNumber color="green.500">{creditScore.history.on_time_payments}</StatNumber>
                                        <StatLabel>On-Time</StatLabel>
                                    </Stat>
                                    <Stat textAlign="center">
                                        <StatNumber color="blue.500">{creditScore.history.early_payments}</StatNumber>
                                        <StatLabel>Early</StatLabel>
                                    </Stat>
                                    <Stat textAlign="center">
                                        <StatNumber color="red.400">{creditScore.history.defaults}</StatNumber>
                                        <StatLabel>Defaults</StatLabel>
                                    </Stat>
                                </HStack>
                            </VStack>
                        </Grid>
                    </CardBody>
                </MotionCard>

                <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={8}>
                    {/* Active Loans */}
                    <Card bg="white" borderRadius="xl">
                        <CardHeader>
                            <Heading size="md">📋 Active Loans</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            {activeLoans.length > 0 ? (
                                <VStack spacing={4} align="stretch">
                                    {activeLoans.map((loan) => (
                                        <Box key={loan.id} p={4} bg="gray.50" borderRadius="lg">
                                            <HStack justify="space-between" mb={3}>
                                                <VStack align="start" spacing={0}>
                                                    <Text fontWeight="bold">{loan.amount} Carbon Credits</Text>
                                                    <Text fontSize="sm" color="gray.500">
                                                        {loan.rate}% APR • Due: {loan.due_date}
                                                    </Text>
                                                </VStack>
                                                <Badge colorScheme="green">Active</Badge>
                                            </HStack>
                                            <Box mb={3}>
                                                <HStack justify="space-between" mb={1}>
                                                    <Text fontSize="sm">Remaining</Text>
                                                    <Text fontSize="sm">{loan.remaining} / {loan.amount}</Text>
                                                </HStack>
                                                <Progress value={(1 - loan.remaining / loan.amount) * 100} colorScheme="green" size="sm" borderRadius="full" />
                                            </Box>
                                            <HStack justify="space-between">
                                                <Text fontSize="sm">Monthly: {loan.monthly} credits</Text>
                                                <Button
                                                    size="sm"
                                                    colorScheme="green"
                                                    onClick={() => handleRepay(loan.id)}
                                                    isLoading={loading}
                                                    isDisabled={!walletAddress}
                                                >
                                                    Make Payment
                                                </Button>
                                            </HStack>
                                            {loan.tx_signature && (
                                                <Text fontSize="xs" color="gray.400" mt={2}>
                                                    TX: {loan.tx_signature.slice(0, 16)}...
                                                </Text>
                                            )}
                                        </Box>
                                    ))}
                                </VStack>
                            ) : (
                                <Text textAlign="center" color="gray.400" py={8}>
                                    {walletAddress ? 'No active loans' : 'Connect wallet to view loans'}
                                </Text>
                            )}
                        </CardBody>
                    </Card>

                    {/* Loan History */}
                    <Card bg="white" borderRadius="xl">
                        <CardHeader>
                            <Heading size="md">📜 Loan History</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            {loanHistory.length > 0 ? (
                                <VStack spacing={3} align="stretch">
                                    {loanHistory.map((loan) => (
                                        <HStack key={loan.id} p={3} bg="green.50" borderRadius="lg" justify="space-between">
                                            <VStack align="start" spacing={0}>
                                                <Text fontWeight="medium">{loan.amount} Credits</Text>
                                                <HStack>
                                                    <Badge colorScheme="green">Repaid</Badge>
                                                    {loan.repaid_early && <Badge colorScheme="blue">Early ⚡</Badge>}
                                                </HStack>
                                            </VStack>
                                            {loan.tokens_saved > 0 && (
                                                <Text color="green.600" fontWeight="bold">
                                                    Saved {loan.tokens_saved} tokens!
                                                </Text>
                                            )}
                                        </HStack>
                                    ))}
                                </VStack>
                            ) : (
                                <Text textAlign="center" color="gray.400" py={8}>
                                    {walletAddress ? 'No loan history' : 'Connect wallet to view history'}
                                </Text>
                            )}
                        </CardBody>
                    </Card>
                </Grid>

                {/* Tips */}
                <Alert status="info" borderRadius="xl">
                    <AlertIcon />
                    <VStack align="start" spacing={1}>
                        <Text fontWeight="bold">💡 Improve Your Score</Text>
                        <Text fontSize="sm">
                            • Pay early to earn bonus points • Keep utilization below 30% • Maintain consistent payments • Signature required for all transactions
                        </Text>
                    </VStack>
                </Alert>
            </VStack>

            {/* Apply Loan Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
                <ModalOverlay bg="blackAlpha.700" />
                <ModalContent>
                    <ModalHeader>💳 Apply for Carbon Credit Loan</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {loading ? (
                            <VStack py={8}>
                                <Spinner size="xl" color="green.400" />
                                {loanTxSignature ? (
                                    <VStack>
                                        <Text color="green.500" fontWeight="bold">✅ Loan Approved!</Text>
                                        <Text fontSize="sm" color="gray.500">TX: {loanTxSignature.slice(0, 16)}...</Text>
                                    </VStack>
                                ) : (
                                    <Text color="gray.500">Sign loan agreement in Phantom...</Text>
                                )}
                            </VStack>
                        ) : (
                            <VStack spacing={6}>
                                <Box w="full">
                                    <Text fontWeight="medium" mb={2}>Loan Amount (Carbon Credits):</Text>
                                    <Slider value={loanAmount} onChange={setLoanAmount} min={10} max={tier.maxLoan} step={5}>
                                        <SliderTrack><SliderFilledTrack bg="green.400" /></SliderTrack>
                                        <SliderThumb />
                                    </Slider>
                                    <HStack justify="space-between" mt={2}>
                                        <Text fontSize="sm" color="gray.500">Min: 10</Text>
                                        <Text fontWeight="bold" fontSize="xl">{loanAmount} credits</Text>
                                        <Text fontSize="sm" color="gray.500">Max: {tier.maxLoan}</Text>
                                    </HStack>
                                </Box>

                                <Box w="full">
                                    <Text fontWeight="medium" mb={2}>Loan Term:</Text>
                                    <HStack spacing={4}>
                                        {[7, 14, 30, 60, 90].map((d) => (
                                            <Button
                                                key={d}
                                                variant={loanTerm === d ? 'solid' : 'outline'}
                                                colorScheme={loanTerm === d ? 'green' : 'gray'}
                                                onClick={() => setLoanTerm(d)}
                                                size="sm"
                                            >
                                                {d}d
                                            </Button>
                                        ))}
                                    </HStack>
                                </Box>

                                <Box w="full" p={4} bg="gray.50" borderRadius="lg">
                                    <Grid templateColumns="1fr 1fr" gap={4}>
                                        <Stat>
                                            <StatLabel>Your Rate</StatLabel>
                                            <StatNumber color={`${tier.color}.500`}>{tier.rate}%</StatNumber>
                                            <StatHelpText>{tier.name} tier</StatHelpText>
                                        </Stat>
                                        <Stat>
                                            <StatLabel>Monthly Payment</StatLabel>
                                            <StatNumber>{calculatePayment()}</StatNumber>
                                            <StatHelpText>credits/month</StatHelpText>
                                        </Stat>
                                    </Grid>
                                </Box>

                                <Alert status="info" borderRadius="lg">
                                    <AlertIcon />
                                    <Text fontSize="sm">
                                        You'll sign a loan agreement in Phantom to authorize this transaction
                                    </Text>
                                </Alert>
                            </VStack>
                        )}
                    </ModalBody>
                    {!loading && (
                        <ModalFooter>
                            <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
                            <Button colorScheme="green" onClick={handleApplyLoan}>
                                Sign & Borrow
                            </Button>
                        </ModalFooter>
                    )}
                </ModalContent>
            </Modal>
        </Box>
    )
}
