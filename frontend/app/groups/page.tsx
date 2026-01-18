'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    Container,
    Heading,
    Text,
    VStack,
    HStack,
    SimpleGrid,
    Badge,
    Card,
    CardBody,
    Button,
    Input,
    Spinner,
    Progress,
    Avatar,
    AvatarGroup,
    useToast,
    Alert,
    AlertIcon,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    Select,
    Stat,
    StatLabel,
    StatNumber,
    Divider,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAppContext, useWallet, useCarbon, useUser } from '@/lib/context/AppContext'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface TeamMember {
    user_id: string
    name: string
    wallet_address?: string
    contribution_co2: number
    receipts_scanned: number
    rank: number
    joined_at: string
}

interface Team {
    id: string
    name: string
    description: string
    icon: string
    challenge_type: 'co2_reduction' | 'receipts_scan' | 'streak'
    target_value: number
    current_value: number
    progress: number
    members: TeamMember[]
    member_count: number
    max_members: number
    status: 'active' | 'finished' | 'pending'
    ends_at: string
    reward_tokens: number
    created_by: string
    is_public: boolean
}

// Team icons for selection
const TEAM_ICONS = ['🌍', '🌱', '🌿', '🍃', '♻️', '🌳', '🏆', '⚡', '🔥', '💚']
const CHALLENGE_TYPES = [
    { value: 'co2_reduction', label: 'CO₂ Reduction', icon: '🌍', unit: 'kg CO₂' },
    { value: 'receipts_scan', label: 'Receipt Scanning', icon: '📱', unit: 'receipts' },
    { value: 'streak', label: 'Daily Streak', icon: '🔥', unit: 'days' }
]

export default function TeamChallengesPage() {
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()

    const { loading: appLoading } = useAppContext()
    const { connected, publicKey, connect, signMessage } = useWallet()
    const { totalCO2Saved, receiptsScanned, currentStreak, addCarbon } = useCarbon()
    const { id: userId, name: userName } = useUser()

    const [myTeams, setMyTeams] = useState<Team[]>([])
    const [publicTeams, setPublicTeams] = useState<Team[]>([])
    const [loading, setLoading] = useState(true)
    const [creating, setCreating] = useState(false)
    const [joining, setJoining] = useState<string | null>(null)

    // New team form
    const [newTeam, setNewTeam] = useState({
        name: '',
        description: '',
        icon: '🌍',
        challenge_type: 'co2_reduction',
        target_value: 50,
        duration_days: 7,
        max_members: 10,
        is_public: true
    })

    useEffect(() => {
        if (!appLoading) {
            fetchTeams()
        }
    }, [appLoading, userId])

    const fetchTeams = async () => {
        setLoading(true)
        try {
            // Fetch user's teams
            if (userId) {
                const res = await fetch(`${API_URL}/api/v1/groups/user/${userId}`)
                if (res.ok) {
                    const data = await res.json()
                    // Update my teams with real carbon contribution
                    const updatedTeams = [...(data.active || []), ...(data.completed || [])].map((team: Team) => {
                        // Find user in members and update their contribution with real data
                        const members = Array.isArray(team.members) ? team.members.map(m =>
                            m.user_id === userId ? { ...m, contribution_co2: totalCO2Saved, receipts_scanned: receiptsScanned } : m
                        ) : []

                        // Recalculate team total
                        const teamTotal = members.reduce((sum, m) => sum + m.contribution_co2, 0)

                        return {
                            ...team,
                            members,
                            current_value: teamTotal,
                            progress: Math.min((teamTotal / team.target_value) * 100, 100)
                        }
                    })
                    setMyTeams(updatedTeams)
                }
            }

            // Fetch public teams
            const publicRes = await fetch(`${API_URL}/api/v1/groups/discover?limit=12`)
            if (publicRes.ok) {
                const data = await publicRes.json()
                setPublicTeams(data.groups || [])
            }
        } catch (error) {
            console.error('Fetch teams error:', error)
        } finally {
            setLoading(false)
        }
    }

    const createTeam = async () => {
        if (!userId || !newTeam.name.trim()) {
            toast({ title: 'Enter a team name', status: 'warning' })
            return
        }

        if (!connected) {
            toast({ title: 'Connect wallet to create team', status: 'warning' })
            return
        }

        setCreating(true)
        try {
            // Sign team creation message
            const signature = await signMessage(`Create Team: ${newTeam.name}\nWallet: ${publicKey}\nTimestamp: ${Date.now()}`)

            const res = await fetch(`${API_URL}/api/v1/groups/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...newTeam,
                    created_by: userId,
                    wallet_address: publicKey,
                    signature
                })
            })

            if (res.ok) {
                toast({
                    title: '🎉 Team Created!',
                    description: `${newTeam.name} is ready for members`,
                    status: 'success',
                    duration: 4000
                })
                onClose()
                setNewTeam({ name: '', description: '', icon: '🌍', challenge_type: 'co2_reduction', target_value: 50, duration_days: 7, max_members: 10, is_public: true })
                fetchTeams()
            }
        } catch (error) {
            toast({ title: 'Failed to create team', status: 'error' })
        } finally {
            setCreating(false)
        }
    }

    const joinTeam = async (teamId: string) => {
        if (!userId) {
            toast({ title: 'Sign in to join teams', status: 'warning' })
            return
        }

        setJoining(teamId)
        try {
            const res = await fetch(`${API_URL}/api/v1/groups/${teamId}/join`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    user_name: userName || publicKey?.slice(0, 8) || 'User',
                    wallet_address: publicKey,
                    initial_co2: totalCO2Saved
                })
            })

            if (res.ok) {
                toast({
                    title: '✅ Joined Team!',
                    description: 'Your CO₂ savings will contribute to the team goal',
                    status: 'success',
                    duration: 3000
                })
                fetchTeams()
            }
        } catch (error) {
            toast({ title: 'Failed to join team', status: 'error' })
        } finally {
            setJoining(null)
        }
    }

    const contributeToTeam = async (teamId: string) => {
        // This syncs user's real carbon data to the team
        const team = myTeams.find(t => t.id === teamId)
        if (!team) return

        try {
            await fetch(`${API_URL}/api/v1/groups/${teamId}/contribute`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    co2_contribution: totalCO2Saved,
                    receipts_scanned: receiptsScanned
                })
            })

            toast({
                title: '🌿 Contribution Synced!',
                description: `Your ${totalCO2Saved.toFixed(1)} kg CO₂ added to team total`,
                status: 'success',
                duration: 3000
            })
            fetchTeams()
        } catch (error) {
            toast({ title: 'Sync failed', status: 'error' })
        }
    }

    const getTimeRemaining = (endDate: string) => {
        const remaining = new Date(endDate).getTime() - Date.now()
        if (remaining <= 0) return 'Ended'
        const days = Math.floor(remaining / (1000 * 60 * 60 * 24))
        if (days > 0) return `${days}d left`
        const hours = Math.floor(remaining / (1000 * 60 * 60))
        return `${hours}h left`
    }

    if (loading || appLoading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner size="xl" color="pink.500" thickness="4px" />
                    <Text color="gray.600">Loading teams...</Text>
                </VStack>
            </Box>
        )
    }

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero */}
            <Box bg="linear-gradient(135deg, #ec4899 0%, #db2777 50%, #be185d 100%)" py={12} px={6}>
                <Container maxW="6xl">
                    <MotionBox initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Text fontSize="xl">👥</Text>
                            </Box>
                            <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full" bg="whiteAlpha.200" color="white">
                                Social Challenges
                            </Badge>
                        </HStack>
                        <Heading color="white" size="xl" mb={2}>Team Challenges</Heading>
                        <Text color="whiteAlpha.900" maxW="xl">
                            Team up with others! Your CO₂ savings contribute to team goals in real-time.
                        </Text>

                        <HStack mt={4}>
                            {!connected ? (
                                <Button colorScheme="purple" onClick={connect} leftIcon={<Text>👻</Text>}>
                                    Connect Wallet
                                </Button>
                            ) : (
                                <Button colorScheme="white" variant="outline" color="white" onClick={onOpen}>
                                    ➕ Create Team
                                </Button>
                            )}
                        </HStack>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="6xl" mt={-6}>
                {/* Your Stats Card */}
                <Card bg="white" borderRadius="xl" boxShadow="lg" mb={8}>
                    <CardBody>
                        <HStack justify="space-between" flexWrap="wrap" gap={4}>
                            <HStack>
                                <Avatar name={userName || publicKey?.slice(0, 4)} bg="pink.100" color="pink.600" />
                                <VStack align="start" gap={0}>
                                    <Text fontWeight="bold">{userName || (publicKey ? `${publicKey.slice(0, 8)}...` : 'Guest')}</Text>
                                    <Text fontSize="sm" color="gray.500">Your contribution to teams</Text>
                                </VStack>
                            </HStack>
                            <SimpleGrid columns={3} gap={6}>
                                <Stat>
                                    <StatLabel color="gray.500" fontSize="xs">CO₂ Saved</StatLabel>
                                    <StatNumber color="green.500" fontSize="xl">{totalCO2Saved.toFixed(1)} kg</StatNumber>
                                </Stat>
                                <Stat>
                                    <StatLabel color="gray.500" fontSize="xs">Receipts</StatLabel>
                                    <StatNumber fontSize="xl">{receiptsScanned}</StatNumber>
                                </Stat>
                                <Stat>
                                    <StatLabel color="gray.500" fontSize="xs">Streak</StatLabel>
                                    <StatNumber color="orange.500" fontSize="xl">{currentStreak}🔥</StatNumber>
                                </Stat>
                            </SimpleGrid>
                        </HStack>
                    </CardBody>
                </Card>

                {/* My Teams */}
                {myTeams.length > 0 && (
                    <Box mb={8}>
                        <Heading size="md" color="gray.800" mb={4}>🏆 My Teams</Heading>
                        <SimpleGrid columns={{ base: 1, md: 2 }} gap={6}>
                            {myTeams.map((team, i) => (
                                <MotionCard
                                    key={team.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: i * 0.1 }}
                                    bg="white"
                                    borderRadius="xl"
                                    border="2px solid"
                                    borderColor={team.status === 'finished' ? 'green.300' : 'pink.200'}
                                >
                                    <CardBody>
                                        <HStack justify="space-between" mb={3}>
                                            <HStack>
                                                <Text fontSize="2xl">{team.icon}</Text>
                                                <VStack align="start" gap={0}>
                                                    <Heading size="md">{team.name}</Heading>
                                                    <Badge colorScheme={team.status === 'finished' ? 'green' : 'pink'}>
                                                        {team.status === 'finished' ? '✓ Complete' : getTimeRemaining(team.ends_at)}
                                                    </Badge>
                                                </VStack>
                                            </HStack>
                                            <Badge colorScheme="yellow" fontSize="md">+{team.reward_tokens} $SAGE</Badge>
                                        </HStack>

                                        <Text fontSize="sm" color="gray.600" mb={4}>{team.description}</Text>

                                        <Box mb={4}>
                                            <HStack justify="space-between" mb={1}>
                                                <Text fontSize="sm" color="gray.500">Team Progress</Text>
                                                <Text fontSize="sm" fontWeight="600" color="pink.600">
                                                    {team.current_value?.toFixed(1) || 0} / {team.target_value} {CHALLENGE_TYPES.find(t => t.value === team.challenge_type)?.unit}
                                                </Text>
                                            </HStack>
                                            <Progress value={team.progress || 0} colorScheme="pink" size="sm" borderRadius="full" />
                                        </Box>

                                        <HStack justify="space-between">
                                            <AvatarGroup size="sm" max={4}>
                                                {Array.isArray(team.members) && team.members.map((m) => (
                                                    <Avatar key={m.user_id} name={m.name} />
                                                ))}
                                            </AvatarGroup>
                                            <Button size="sm" colorScheme="green" variant="outline" onClick={() => contributeToTeam(team.id)}>
                                                🔄 Sync My CO₂
                                            </Button>
                                        </HStack>
                                    </CardBody>
                                </MotionCard>
                            ))}
                        </SimpleGrid>
                    </Box>
                )}

                {/* Join a Team */}
                <Heading size="md" color="gray.800" mb={4}>🌍 Join a Team</Heading>
                {publicTeams.length > 0 ? (
                    <SimpleGrid columns={{ base: 1, md: 3 }} gap={4}>
                        {publicTeams.map((team, i) => (
                            <MotionCard
                                key={team.id}
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: i * 0.05 }}
                                bg="white"
                                borderRadius="xl"
                                _hover={{ boxShadow: 'lg', transform: 'translateY(-4px)' }}
                                cursor="pointer"
                            >
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" mb={2}>{team.icon}</Text>
                                    <Heading size="sm" mb={2}>{team.name}</Heading>
                                    <HStack justify="center" gap={2} mb={3}>
                                        <Badge colorScheme="gray">{team.member_count || 0}/{team.max_members || 10}</Badge>
                                        <Badge colorScheme="green">+{team.reward_tokens} $SAGE</Badge>
                                    </HStack>
                                    <Progress value={team.progress || 0} colorScheme="pink" size="xs" borderRadius="full" mb={4} />
                                    <Button
                                        w="full"
                                        size="sm"
                                        colorScheme="pink"
                                        onClick={() => joinTeam(team.id)}
                                        isLoading={joining === team.id}
                                        isDisabled={!userId}
                                    >
                                        Join Team
                                    </Button>
                                </CardBody>
                            </MotionCard>
                        ))}
                    </SimpleGrid>
                ) : (
                    <Card bg="white" borderRadius="xl">
                        <CardBody py={12} textAlign="center">
                            <Text fontSize="4xl" mb={4}>👥</Text>
                            <Heading size="md" color="gray.700" mb={2}>No public teams yet</Heading>
                            <Text color="gray.500">Be the first to create one!</Text>
                        </CardBody>
                    </Card>
                )}
            </Container>

            {/* Create Team Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
                <ModalOverlay bg="blackAlpha.700" />
                <ModalContent>
                    <ModalHeader>➕ Create Team Challenge</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4}>
                            <HStack w="full">
                                <Box>
                                    <Text fontSize="sm" fontWeight="medium" mb={1}>Icon</Text>
                                    <HStack flexWrap="wrap">
                                        {TEAM_ICONS.map(icon => (
                                            <Button
                                                key={icon}
                                                size="sm"
                                                variant={newTeam.icon === icon ? 'solid' : 'outline'}
                                                colorScheme={newTeam.icon === icon ? 'pink' : 'gray'}
                                                onClick={() => setNewTeam({ ...newTeam, icon })}
                                            >
                                                {icon}
                                            </Button>
                                        ))}
                                    </HStack>
                                </Box>
                            </HStack>

                            <Box w="full">
                                <Text fontSize="sm" fontWeight="medium" mb={1}>Team Name</Text>
                                <Input
                                    placeholder="Eco Warriors"
                                    value={newTeam.name}
                                    onChange={(e) => setNewTeam({ ...newTeam, name: e.target.value })}
                                />
                            </Box>

                            <Box w="full">
                                <Text fontSize="sm" fontWeight="medium" mb={1}>Challenge Type</Text>
                                <Select
                                    value={newTeam.challenge_type}
                                    onChange={(e) => setNewTeam({ ...newTeam, challenge_type: e.target.value as any })}
                                >
                                    {CHALLENGE_TYPES.map(t => (
                                        <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
                                    ))}
                                </Select>
                            </Box>

                            <HStack w="full">
                                <Box flex={1}>
                                    <Text fontSize="sm" fontWeight="medium" mb={1}>Target</Text>
                                    <Input
                                        type="number"
                                        value={newTeam.target_value}
                                        onChange={(e) => setNewTeam({ ...newTeam, target_value: parseInt(e.target.value) })}
                                    />
                                </Box>
                                <Box flex={1}>
                                    <Text fontSize="sm" fontWeight="medium" mb={1}>Duration (days)</Text>
                                    <Select
                                        value={newTeam.duration_days}
                                        onChange={(e) => setNewTeam({ ...newTeam, duration_days: parseInt(e.target.value) })}
                                    >
                                        <option value={3}>3 days</option>
                                        <option value={7}>1 week</option>
                                        <option value={14}>2 weeks</option>
                                        <option value={30}>1 month</option>
                                    </Select>
                                </Box>
                            </HStack>

                            <Alert status="info" borderRadius="lg">
                                <AlertIcon />
                                <Text fontSize="sm">
                                    Your team members' CO₂ savings will automatically contribute to the team goal!
                                </Text>
                            </Alert>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onClose}>Cancel</Button>
                        <Button colorScheme="pink" onClick={createTeam} isLoading={creating}>
                            Create Team
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
