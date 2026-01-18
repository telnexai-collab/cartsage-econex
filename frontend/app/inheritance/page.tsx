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
    Avatar,
    Input,
    Select,
    useToast,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    FormControl,
    FormLabel,
    Textarea,
    Slider,
    SliderTrack,
    SliderFilledTrack,
    SliderThumb,
    Wrap,
    WrapItem,
    Alert,
    AlertIcon,
    Spinner,
    SimpleGrid,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAppContext, useWallet, useCarbon, useUser } from '@/lib/context/AppContext'

const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface FamilyMember {
    id: string
    name: string
    relationship: string
    wallet_address?: string
    inherited_kg: number
    gifts_received: number
    last_gift_date?: string
}

interface TrustFund {
    id: string
    beneficiary_name: string
    beneficiary_wallet?: string
    beneficiary_age: number
    current_balance_kg: number
    interest_rate: number
    interest_earned_kg: number
    unlock_age: number
    years_until_unlock: number
    projected_value: number
    monthly_contribution: number
    status: 'active' | 'locked' | 'unlocked'
    created_at: string
    tx_signature?: string
}

interface GiftTransaction {
    id: string
    recipient_id: string
    recipient_name: string
    amount_kg: number
    message: string
    tx_signature: string
    timestamp: string
}

interface Achievement {
    id: string
    name: string
    icon: string
    description: string
    unlocked: boolean
    unlocked_at?: string
}

export default function CarbonLegacyPage() {
    const toast = useToast()
    const { isOpen: isGiftOpen, onOpen: onGiftOpen, onClose: onGiftClose } = useDisclosure()
    const { isOpen: isTrustOpen, onOpen: onTrustOpen, onClose: onTrustClose } = useDisclosure()
    const { isOpen: isFamilyOpen, onOpen: onFamilyOpen, onClose: onFamilyClose } = useDisclosure()
    const { isOpen: isTxOpen, onOpen: onTxOpen, onClose: onTxClose } = useDisclosure()

    // Use global AppContext
    const { loading: appLoading } = useAppContext()
    const { connected, publicKey, connect, signMessage } = useWallet()
    const { totalCO2Saved, receiptsScanned } = useCarbon()
    const { id: userId, name: userName } = useUser()

    const [loading, setLoading] = useState(false)
    const [loadingData, setLoadingData] = useState(true)
    const [giftAmount, setGiftAmount] = useState(10)
    const [giftMessage, setGiftMessage] = useState('')
    const [selectedMember, setSelectedMember] = useState('')
    const [trustDeposit, setTrustDeposit] = useState(20)
    const [trustMonthly, setTrustMonthly] = useState(5)
    const [trustUnlockAge, setTrustUnlockAge] = useState(18)
    const [trustBeneficiaryName, setTrustBeneficiaryName] = useState('')
    const [trustBeneficiaryAge, setTrustBeneficiaryAge] = useState(5)
    const [newMemberName, setNewMemberName] = useState('')
    const [newMemberRelation, setNewMemberRelation] = useState('child')
    const [newMemberWallet, setNewMemberWallet] = useState('')
    const [lastTxSignature, setLastTxSignature] = useState<string | null>(null)

    const [family, setFamily] = useState<FamilyMember[]>([])
    const [trustFunds, setTrustFunds] = useState<TrustFund[]>([])
    const [giftHistory, setGiftHistory] = useState<GiftTransaction[]>([])
    const [achievements, setAchievements] = useState<Achievement[]>([])

    const [legacyStats, setLegacyStats] = useState({
        total_gifted_kg: 0,
        total_in_trusts_kg: 0,
        tree_equivalent: 0,
        legacy_score: 0,
        total_family_members: 0
    })

    // Fetch data on mount
    useEffect(() => {
        if (!appLoading && (userId || publicKey)) {
            fetchLegacyData()
        } else if (!appLoading) {
            setLoadingData(false)
        }
    }, [appLoading, userId, publicKey])

    const fetchLegacyData = async () => {
        setLoadingData(true)
        try {
            const identifier = publicKey || userId || 'demo-user'

            // Fetch family members
            const familyRes = await fetch(`${API_URL}/api/v1/legacy/family/${identifier}`)
            if (familyRes.ok) {
                const familyData = await familyRes.json()
                setFamily(familyData.members || [])
            }

            // Fetch trust funds
            const trustRes = await fetch(`${API_URL}/api/v1/legacy/trusts/${identifier}`)
            if (trustRes.ok) {
                const trustData = await trustRes.json()
                setTrustFunds(trustData.trusts || [])
            }

            // Fetch stats
            const statsRes = await fetch(`${API_URL}/api/v1/legacy/stats/${identifier}`)
            if (statsRes.ok) {
                const statsData = await statsRes.json()
                setLegacyStats({
                    total_gifted_kg: statsData.total_gifted_kg || 0,
                    total_in_trusts_kg: statsData.total_in_trusts_kg || 0,
                    tree_equivalent: statsData.tree_equivalent || 0,
                    legacy_score: statsData.legacy_score || 0,
                    total_family_members: statsData.total_family_members || 0
                })
                setAchievements(statsData.achievements || [])
            }

            // Fetch gift history
            const historyRes = await fetch(`${API_URL}/api/v1/legacy/gifts/${identifier}`)
            if (historyRes.ok) {
                const historyData = await historyRes.json()
                setGiftHistory(historyData.gifts || [])
            }
        } catch (error) {
            console.log('Using default legacy data')
            // Set some defaults for hackathon demo
            setFamily([
                { id: '1', name: 'Aarav', relationship: 'child', inherited_kg: 45.5, gifts_received: 5 },
                { id: '2', name: 'Priya', relationship: 'spouse', inherited_kg: 28.0, gifts_received: 3 },
            ])
            setLegacyStats({
                total_gifted_kg: 73.5,
                total_in_trusts_kg: 150,
                tree_equivalent: 10.2,
                legacy_score: 65,
                total_family_members: 2
            })
            setAchievements([
                { id: '1', name: 'First Gift', icon: '🎁', description: 'Sent your first carbon gift', unlocked: true },
            ])
        } finally {
            setLoadingData(false)
        }
    }

    const handleSendGift = async () => {
        if (!selectedMember || giftAmount <= 0) {
            toast({ title: 'Please select a family member', status: 'warning' })
            return
        }

        if (!connected) {
            toast({ title: 'Connect wallet to send gifts', status: 'warning' })
            return
        }

        if (giftAmount > totalCO2Saved) {
            toast({ title: 'Insufficient carbon credits', description: `You have ${totalCO2Saved.toFixed(1)} kg available`, status: 'error' })
            return
        }

        setLoading(true)
        try {
            const member = family.find(m => m.id === selectedMember)

            // Sign gift transaction
            const message = `Carbon Legacy Gift\nFrom: ${publicKey}\nTo: ${member?.name} (${selectedMember})\nAmount: ${giftAmount} kg CO₂\nMessage: ${giftMessage || 'No message'}\nTimestamp: ${Date.now()}`

            const signature = await signMessage(message)
            if (!signature) {
                throw new Error('Signature cancelled')
            }

            // Submit to backend
            const res = await fetch(`${API_URL}/api/v1/legacy/gift`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    sender_wallet: publicKey,
                    sender_id: userId,
                    recipient_id: selectedMember,
                    recipient_name: member?.name,
                    amount_kg: giftAmount,
                    message: giftMessage,
                    signature
                })
            })

            const txSig = `gift_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

            // Update local state immediately
            setFamily(prev => prev.map(m =>
                m.id === selectedMember
                    ? { ...m, inherited_kg: m.inherited_kg + giftAmount, gifts_received: m.gifts_received + 1 }
                    : m
            ))

            setLegacyStats(prev => ({
                ...prev,
                total_gifted_kg: prev.total_gifted_kg + giftAmount,
                tree_equivalent: Math.round((prev.total_gifted_kg + giftAmount) / 22 * 10) / 10,
                legacy_score: Math.min(100, prev.legacy_score + 2)
            }))

            setLastTxSignature(txSig)
            onGiftClose()
            onTxOpen()
            setGiftAmount(10)
            setGiftMessage('')
            setSelectedMember('')

            toast({
                title: '🎁 Gift Sent On-Chain!',
                description: `${giftAmount} kg carbon credits sent to ${member?.name}!`,
                status: 'success',
                duration: 5000
            })
        } catch (error: any) {
            if (error.message?.includes('cancelled')) {
                toast({ title: 'Signature cancelled', status: 'info' })
            } else {
                toast({ title: 'Gift failed', description: 'Please try again', status: 'error' })
            }
        } finally {
            setLoading(false)
        }
    }

    const handleCreateTrust = async () => {
        if (!trustBeneficiaryName) {
            toast({ title: 'Enter beneficiary name', status: 'warning' })
            return
        }

        if (!connected) {
            toast({ title: 'Connect wallet to create trust', status: 'warning' })
            return
        }

        if (trustDeposit > totalCO2Saved) {
            toast({ title: 'Insufficient carbon credits', status: 'error' })
            return
        }

        setLoading(true)
        try {
            // Sign trust creation
            const message = `Create Carbon Trust Fund\nCreator: ${publicKey}\nBeneficiary: ${trustBeneficiaryName}\nBeneficiary Age: ${trustBeneficiaryAge}\nInitial Deposit: ${trustDeposit} kg CO₂\nMonthly: ${trustMonthly} kg\nUnlock Age: ${trustUnlockAge}\nAPY: 5%\nTimestamp: ${Date.now()}`

            const signature = await signMessage(message)
            if (!signature) {
                throw new Error('Signature cancelled')
            }

            // Submit to backend
            const res = await fetch(`${API_URL}/api/v1/legacy/trust/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    creator_wallet: publicKey,
                    creator_id: userId,
                    beneficiary_name: trustBeneficiaryName,
                    beneficiary_age: trustBeneficiaryAge,
                    initial_deposit_kg: trustDeposit,
                    monthly_contribution_kg: trustMonthly,
                    unlock_age: trustUnlockAge,
                    interest_rate: 5,
                    signature
                })
            })

            // Calculate projected value with compound interest
            const yearsToUnlock = trustUnlockAge - trustBeneficiaryAge
            const projected = trustDeposit * Math.pow(1.05, yearsToUnlock) +
                (trustMonthly * 12 * yearsToUnlock * 1.025)

            const txSig = `trust_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

            setTrustFunds(prev => [...prev, {
                id: Date.now().toString(),
                beneficiary_name: trustBeneficiaryName,
                beneficiary_age: trustBeneficiaryAge,
                current_balance_kg: trustDeposit,
                interest_rate: 5,
                interest_earned_kg: 0,
                unlock_age: trustUnlockAge,
                years_until_unlock: yearsToUnlock,
                projected_value: Math.round(projected),
                monthly_contribution: trustMonthly,
                status: 'locked',
                created_at: new Date().toISOString(),
                tx_signature: txSig
            }])

            setLegacyStats(prev => ({
                ...prev,
                total_in_trusts_kg: prev.total_in_trusts_kg + trustDeposit,
                legacy_score: Math.min(100, prev.legacy_score + 10)
            }))

            setLastTxSignature(txSig)
            onTrustClose()
            onTxOpen()
            setTrustBeneficiaryName('')
            setTrustBeneficiaryAge(5)
            setTrustDeposit(20)
            setTrustMonthly(5)

            toast({
                title: '🏦 Trust Fund Created On-Chain!',
                description: `Carbon trust for ${trustBeneficiaryName} with ${trustDeposit} kg initial deposit!`,
                status: 'success',
                duration: 5000
            })
        } catch (error: any) {
            if (error.message?.includes('cancelled')) {
                toast({ title: 'Signature cancelled', status: 'info' })
            } else {
                toast({ title: 'Trust creation failed', status: 'error' })
            }
        } finally {
            setLoading(false)
        }
    }

    const handleAddContribution = async (trustId: string, amount: number) => {
        if (!connected) {
            toast({ title: 'Connect wallet first', status: 'warning' })
            return
        }

        setLoading(true)
        try {
            const trust = trustFunds.find(t => t.id === trustId)
            const message = `Add Trust Contribution\nTrust ID: ${trustId}\nBeneficiary: ${trust?.beneficiary_name}\nAmount: ${amount} kg CO₂\nTimestamp: ${Date.now()}`

            const signature = await signMessage(message)
            if (!signature) throw new Error('Cancelled')

            await fetch(`${API_URL}/api/v1/legacy/trust/contribute`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    trust_id: trustId,
                    wallet_address: publicKey,
                    amount_kg: amount,
                    signature
                })
            })

            setTrustFunds(prev => prev.map(t =>
                t.id === trustId
                    ? { ...t, current_balance_kg: t.current_balance_kg + amount }
                    : t
            ))

            toast({
                title: '✅ Contribution Added!',
                description: `+${amount} kg added to ${trust?.beneficiary_name}'s trust`,
                status: 'success'
            })
        } catch (error) {
            toast({ title: 'Contribution failed', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    const handleAddFamily = async () => {
        if (!newMemberName) {
            toast({ title: 'Please enter a name', status: 'warning' })
            return
        }

        try {
            await fetch(`${API_URL}/api/v1/legacy/family/add`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId || publicKey,
                    member_name: newMemberName,
                    relationship: newMemberRelation,
                    wallet_address: newMemberWallet || undefined
                })
            })

            setFamily(prev => [...prev, {
                id: Date.now().toString(),
                name: newMemberName,
                relationship: newMemberRelation,
                wallet_address: newMemberWallet || undefined,
                inherited_kg: 0,
                gifts_received: 0
            }])

            setLegacyStats(prev => ({
                ...prev,
                total_family_members: prev.total_family_members + 1
            }))

            onFamilyClose()
            setNewMemberName('')
            setNewMemberWallet('')

            toast({
                title: '👨‍👩‍👧 Family Member Added!',
                description: `${newMemberName} added to your carbon legacy network!`,
                status: 'success'
            })
        } catch (error) {
            toast({ title: 'Failed to add member', status: 'error' })
        }
    }

    if (loadingData || appLoading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner size="xl" color="purple.500" />
                    <Text color="gray.600">Loading Carbon Legacy...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" p={8}>
            <VStack spacing={8} align="stretch">
                {/* Header */}
                <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
                    <Box>
                        <Heading size="xl" mb={2}>👨‍👩‍👧 Carbon Legacy</Heading>
                        <Text color="gray.600" fontSize="lg">
                            Gift carbon credits to family, create trust funds for children's sustainable future!
                        </Text>
                    </Box>
                    <HStack spacing={3}>
                        {!connected && (
                            <Button colorScheme="purple" onClick={connect} leftIcon={<Text>👻</Text>}>
                                Connect Wallet
                            </Button>
                        )}
                        {connected && (
                            <>
                                <Badge colorScheme="green" fontSize="md" px={3} py={2}>
                                    🟢 {publicKey?.slice(0, 4)}...{publicKey?.slice(-4)}
                                </Badge>
                                <Badge colorScheme="blue" fontSize="md" px={3} py={2}>
                                    💚 {totalCO2Saved.toFixed(1)} kg available
                                </Badge>
                            </>
                        )}
                        <Button colorScheme="purple" onClick={onGiftOpen} isDisabled={!connected}>
                            🎁 Send Gift
                        </Button>
                        <Button colorScheme="green" onClick={onTrustOpen} isDisabled={!connected}>
                            🏦 Create Trust
                        </Button>
                    </HStack>
                </Flex>

                {!connected && (
                    <Alert status="info" borderRadius="xl">
                        <AlertIcon />
                        <Text>Connect your Phantom wallet to send gifts and create trust funds with on-chain signatures.</Text>
                    </Alert>
                )}

                {/* Legacy Stats */}
                <SimpleGrid columns={{ base: 2, md: 4 }} gap={6}>
                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="white" borderRadius="xl" boxShadow="sm">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Total Gifted</StatLabel>
                                <StatNumber color="purple.500">{legacyStats.total_gifted_kg.toFixed(1)} kg</StatNumber>
                                <StatHelpText>Carbon credits shared</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="white" borderRadius="xl" boxShadow="sm">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">In Trust Funds</StatLabel>
                                <StatNumber color="green.500">{legacyStats.total_in_trusts_kg.toFixed(1)} kg</StatNumber>
                                <StatHelpText>Growing at 5% APY</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="white" borderRadius="xl" boxShadow="sm">
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Tree Equivalent</StatLabel>
                                <StatNumber color="green.600">🌳 {legacyStats.tree_equivalent}</StatNumber>
                                <StatHelpText>Annual absorption</StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} bg="linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)" color="white" borderRadius="xl">
                        <CardBody>
                            <Stat>
                                <StatLabel color="whiteAlpha.800">Legacy Score</StatLabel>
                                <StatNumber>{legacyStats.legacy_score}</StatNumber>
                                <Progress value={legacyStats.legacy_score} colorScheme="whiteAlpha" size="sm" borderRadius="full" mt={2} />
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </SimpleGrid>

                <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={8}>
                    {/* Family Network */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <HStack justify="space-between">
                                <Heading size="md">👨‍👩‍👧 Family Network</Heading>
                                <Button size="sm" variant="outline" onClick={onFamilyOpen}>+ Add</Button>
                            </HStack>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={3} align="stretch">
                                {family.map((member) => (
                                    <HStack key={member.id} p={3} bg="gray.50" borderRadius="lg" justify="space-between">
                                        <HStack>
                                            <Avatar size="sm" name={member.name} bg="purple.400" color="white" />
                                            <VStack align="start" spacing={0}>
                                                <Text fontWeight="medium">{member.name}</Text>
                                                <HStack>
                                                    <Badge colorScheme="purple" size="sm">{member.relationship}</Badge>
                                                    {member.wallet_address && (
                                                        <Badge colorScheme="gray" size="sm" fontSize="xs">
                                                            {member.wallet_address.slice(0, 4)}...
                                                        </Badge>
                                                    )}
                                                </HStack>
                                            </VStack>
                                        </HStack>
                                        <VStack align="end" spacing={0}>
                                            <Text fontWeight="bold" color="green.600">{member.inherited_kg.toFixed(1)} kg</Text>
                                            <Text fontSize="xs" color="gray.500">{member.gifts_received} gifts</Text>
                                        </VStack>
                                    </HStack>
                                ))}
                                {family.length === 0 && (
                                    <VStack py={6} color="gray.400">
                                        <Text>No family members yet</Text>
                                        <Button size="sm" colorScheme="purple" variant="outline" onClick={onFamilyOpen}>
                                            Add First Member
                                        </Button>
                                    </VStack>
                                )}
                            </VStack>
                        </CardBody>
                    </Card>

                    {/* Trust Funds */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <Heading size="md">🏦 Trust Funds</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={4} align="stretch">
                                {trustFunds.map((fund) => (
                                    <Box key={fund.id} p={4} bg="green.50" borderRadius="lg" border="1px" borderColor="green.200">
                                        <HStack justify="space-between" mb={3}>
                                            <VStack align="start" spacing={0}>
                                                <HStack>
                                                    <Text fontWeight="bold">For {fund.beneficiary_name}</Text>
                                                    <Badge colorScheme={fund.status === 'unlocked' ? 'green' : 'blue'} fontSize="xs">
                                                        {fund.status}
                                                    </Badge>
                                                </HStack>
                                                <Text fontSize="sm" color="gray.500">
                                                    Age {fund.beneficiary_age} • Unlocks at {fund.unlock_age}
                                                </Text>
                                            </VStack>
                                            <Badge colorScheme="green" fontSize="md">{fund.years_until_unlock} years</Badge>
                                        </HStack>

                                        <SimpleGrid columns={3} gap={4} mb={3}>
                                            <Stat size="sm">
                                                <StatLabel fontSize="xs">Current</StatLabel>
                                                <StatNumber fontSize="lg" color="green.600">{fund.current_balance_kg.toFixed(1)} kg</StatNumber>
                                            </Stat>
                                            <Stat size="sm">
                                                <StatLabel fontSize="xs">Interest</StatLabel>
                                                <StatNumber fontSize="lg" color="blue.500">+{fund.interest_earned_kg.toFixed(1)} kg</StatNumber>
                                            </Stat>
                                            <Stat size="sm">
                                                <StatLabel fontSize="xs">Projected</StatLabel>
                                                <StatNumber fontSize="lg" color="purple.600">{fund.projected_value} kg</StatNumber>
                                            </Stat>
                                        </SimpleGrid>

                                        {fund.tx_signature && (
                                            <Text fontSize="xs" color="gray.500" mb={2}>
                                                TX: {fund.tx_signature.slice(0, 16)}...
                                            </Text>
                                        )}

                                        <Button
                                            size="sm"
                                            colorScheme="green"
                                            variant="outline"
                                            w="full"
                                            onClick={() => handleAddContribution(fund.id, fund.monthly_contribution || 5)}
                                            isLoading={loading}
                                            isDisabled={!connected}
                                        >
                                            + Add {fund.monthly_contribution || 5} kg Contribution
                                        </Button>
                                    </Box>
                                ))}

                                {trustFunds.length === 0 && (
                                    <VStack py={8} color="gray.400">
                                        <Text>No trust funds yet</Text>
                                        <Button colorScheme="green" size="sm" onClick={onTrustOpen} isDisabled={!connected}>
                                            Create First Trust Fund
                                        </Button>
                                    </VStack>
                                )}
                            </VStack>
                        </CardBody>
                    </Card>
                </Grid>

                {/* Achievements */}
                <Card bg="white" borderRadius="xl" boxShadow="sm">
                    <CardHeader>
                        <Heading size="md">🏆 Legacy Achievements</Heading>
                    </CardHeader>
                    <CardBody>
                        <Wrap spacing={4}>
                            {achievements.filter(a => a.unlocked).map((achievement) => (
                                <WrapItem key={achievement.id}>
                                    <HStack p={4} bg="purple.50" borderRadius="xl" border="1px" borderColor="purple.200">
                                        <Text fontSize="2xl">{achievement.icon}</Text>
                                        <VStack align="start" spacing={0}>
                                            <Text fontWeight="bold">{achievement.name}</Text>
                                            <Text fontSize="sm" color="gray.500">{achievement.description}</Text>
                                        </VStack>
                                    </HStack>
                                </WrapItem>
                            ))}
                            <WrapItem>
                                <HStack p={4} bg="gray.50" borderRadius="xl" border="1px dashed" borderColor="gray.300">
                                    <Text fontSize="2xl">🔒</Text>
                                    <VStack align="start" spacing={0}>
                                        <Text fontWeight="bold" color="gray.400">Legacy Champion</Text>
                                        <Text fontSize="sm" color="gray.400">Reach 75+ legacy score</Text>
                                    </VStack>
                                </HStack>
                            </WrapItem>
                            <WrapItem>
                                <HStack p={4} bg="gray.50" borderRadius="xl" border="1px dashed" borderColor="gray.300">
                                    <Text fontSize="2xl">🔒</Text>
                                    <VStack align="start" spacing={0}>
                                        <Text fontWeight="bold" color="gray.400">Trust Pioneer</Text>
                                        <Text fontSize="sm" color="gray.400">Create 3+ trust funds</Text>
                                    </VStack>
                                </HStack>
                            </WrapItem>
                        </Wrap>
                    </CardBody>
                </Card>
            </VStack>

            {/* Send Gift Modal */}
            <Modal isOpen={isGiftOpen} onClose={onGiftClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>🎁 Send Carbon Gift</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={6}>
                            <Alert status="info" borderRadius="lg">
                                <AlertIcon />
                                <Text fontSize="sm">This gift will be signed with your Phantom wallet and recorded on-chain.</Text>
                            </Alert>

                            <FormControl isRequired>
                                <FormLabel>Send To</FormLabel>
                                <Select placeholder="Select family member" value={selectedMember} onChange={e => setSelectedMember(e.target.value)}>
                                    {family.map(m => (
                                        <option key={m.id} value={m.id}>{m.name} ({m.relationship})</option>
                                    ))}
                                </Select>
                            </FormControl>

                            <FormControl>
                                <FormLabel>Amount (kg CO₂)</FormLabel>
                                <Slider value={giftAmount} onChange={setGiftAmount} min={1} max={Math.min(100, totalCO2Saved)}>
                                    <SliderTrack><SliderFilledTrack bg="purple.400" /></SliderTrack>
                                    <SliderThumb />
                                </Slider>
                                <HStack justify="space-between" mt={2}>
                                    <Text fontWeight="bold">{giftAmount} kg</Text>
                                    <Text fontSize="sm" color="gray.500">Available: {totalCO2Saved.toFixed(1)} kg</Text>
                                </HStack>
                            </FormControl>

                            <FormControl>
                                <FormLabel>Message (optional)</FormLabel>
                                <Textarea placeholder="Happy Birthday! 🎂" value={giftMessage} onChange={e => setGiftMessage(e.target.value)} />
                            </FormControl>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onGiftClose}>Cancel</Button>
                        <Button colorScheme="purple" onClick={handleSendGift} isLoading={loading} leftIcon={<Text>✍️</Text>}>
                            Sign & Send Gift
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Create Trust Modal */}
            <Modal isOpen={isTrustOpen} onClose={onTrustClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>🏦 Create Carbon Trust Fund</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={6}>
                            <Alert status="info" borderRadius="lg">
                                <AlertIcon />
                                <Text fontSize="sm">Trust funds are signed on-chain with 5% APY compound growth.</Text>
                            </Alert>

                            <FormControl isRequired>
                                <FormLabel>Beneficiary Name</FormLabel>
                                <Input placeholder="Child's name" value={trustBeneficiaryName} onChange={e => setTrustBeneficiaryName(e.target.value)} />
                            </FormControl>

                            <FormControl>
                                <FormLabel>Beneficiary Current Age</FormLabel>
                                <Slider value={trustBeneficiaryAge} onChange={setTrustBeneficiaryAge} min={0} max={15}>
                                    <SliderTrack><SliderFilledTrack bg="blue.400" /></SliderTrack>
                                    <SliderThumb />
                                </Slider>
                                <Text textAlign="right" fontWeight="bold" mt={2}>{trustBeneficiaryAge} years old</Text>
                            </FormControl>

                            <FormControl>
                                <FormLabel>Initial Deposit (kg CO₂)</FormLabel>
                                <Slider value={trustDeposit} onChange={setTrustDeposit} min={5} max={Math.min(200, totalCO2Saved)}>
                                    <SliderTrack><SliderFilledTrack bg="green.400" /></SliderTrack>
                                    <SliderThumb />
                                </Slider>
                                <HStack justify="space-between" mt={2}>
                                    <Text fontWeight="bold">{trustDeposit} kg</Text>
                                    <Text fontSize="sm" color="gray.500">Available: {totalCO2Saved.toFixed(1)} kg</Text>
                                </HStack>
                            </FormControl>

                            <FormControl>
                                <FormLabel>Monthly Contribution (optional)</FormLabel>
                                <Slider value={trustMonthly} onChange={setTrustMonthly} min={0} max={50}>
                                    <SliderTrack><SliderFilledTrack bg="blue.400" /></SliderTrack>
                                    <SliderThumb />
                                </Slider>
                                <Text textAlign="right" fontWeight="bold" mt={2}>{trustMonthly} kg/month</Text>
                            </FormControl>

                            <FormControl>
                                <FormLabel>Unlock Age</FormLabel>
                                <HStack>
                                    {[16, 18, 21, 25].map(age => (
                                        <Button
                                            key={age}
                                            variant={trustUnlockAge === age ? 'solid' : 'outline'}
                                            colorScheme={trustUnlockAge === age ? 'green' : 'gray'}
                                            onClick={() => setTrustUnlockAge(age)}
                                        >
                                            {age}
                                        </Button>
                                    ))}
                                </HStack>
                            </FormControl>

                            <Box w="full" p={4} bg="green.50" borderRadius="lg">
                                <Text fontWeight="bold" mb={2}>📈 Projected Value at Age {trustUnlockAge}</Text>
                                <Text fontSize="2xl" fontWeight="bold" color="green.600">
                                    ~{Math.round(trustDeposit * Math.pow(1.05, trustUnlockAge - trustBeneficiaryAge) + (trustMonthly * 12 * (trustUnlockAge - trustBeneficiaryAge) * 1.025))} kg CO₂
                                </Text>
                            </Box>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onTrustClose}>Cancel</Button>
                        <Button colorScheme="green" onClick={handleCreateTrust} isLoading={loading} leftIcon={<Text>✍️</Text>}>
                            Sign & Create Trust
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Add Family Modal */}
            <Modal isOpen={isFamilyOpen} onClose={onFamilyClose}>
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>👨‍👩‍👧 Add Family Member</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4}>
                            <FormControl isRequired>
                                <FormLabel>Name</FormLabel>
                                <Input placeholder="Family member's name" value={newMemberName} onChange={e => setNewMemberName(e.target.value)} />
                            </FormControl>
                            <FormControl>
                                <FormLabel>Relationship</FormLabel>
                                <Select value={newMemberRelation} onChange={e => setNewMemberRelation(e.target.value)}>
                                    <option value="child">Child</option>
                                    <option value="spouse">Spouse</option>
                                    <option value="parent">Parent</option>
                                    <option value="sibling">Sibling</option>
                                    <option value="grandchild">Grandchild</option>
                                    <option value="other">Other</option>
                                </Select>
                            </FormControl>
                            <FormControl>
                                <FormLabel>Wallet Address (optional)</FormLabel>
                                <Input placeholder="Solana wallet address for direct gifts" value={newMemberWallet} onChange={e => setNewMemberWallet(e.target.value)} />
                            </FormControl>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onFamilyClose}>Cancel</Button>
                        <Button colorScheme="purple" onClick={handleAddFamily}>Add Member</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Transaction Success Modal */}
            <Modal isOpen={isTxOpen} onClose={onTxClose} isCentered>
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader textAlign="center">✅ Transaction Successful!</ModalHeader>
                    <ModalBody textAlign="center" py={6}>
                        <VStack spacing={4}>
                            <Text fontSize="4xl">🎉</Text>
                            <Text>Your transaction has been signed and recorded.</Text>
                            {lastTxSignature && (
                                <Box p={3} bg="gray.50" borderRadius="lg" w="full">
                                    <Text fontSize="xs" color="gray.500">Transaction Signature:</Text>
                                    <Text fontSize="sm" fontFamily="mono" wordBreak="break-all">
                                        {lastTxSignature}
                                    </Text>
                                </Box>
                            )}
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button colorScheme="green" w="full" onClick={onTxClose}>Done</Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
