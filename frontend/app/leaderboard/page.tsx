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
    Spinner,
    Button,
    Avatar,
    Progress,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
    Stat,
    StatLabel,
    StatNumber,
    Divider,
    useToast,
    Alert,
    AlertIcon,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { useAppContext, useWallet, useCarbon, useUser } from '@/lib/context/AppContext'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface LeaderboardEntry {
    rank: number
    user_id: string
    wallet_address: string
    display_name: string
    eco_tokens: number
    total_co2_saved: number
    receipts_scanned: number
    nft_tier: string
    achievements: number
    streak_days: number
    is_current_user?: boolean
}

interface LeaderboardData {
    global: LeaderboardEntry[]
    friends: LeaderboardEntry[]
    total_users: number
    total_co2_saved: number
    your_rank: number | null
}

export default function LeaderboardPage() {
    const toast = useToast()

    const { loading: appLoading } = useAppContext()
    const { connected, publicKey, connect } = useWallet()
    const { totalCO2Saved, receiptsScanned, currentStreak, nftTierUnlocked, ecoScore } = useCarbon()
    const { id: userId, sageBalance, ecoPoints } = useUser()

    const [data, setData] = useState<LeaderboardData | null>(null)
    const [loading, setLoading] = useState(true)
    const [userRank, setUserRank] = useState<LeaderboardEntry | null>(null)

    useEffect(() => {
        if (!appLoading) {
            fetchLeaderboard()
        }
    }, [appLoading, userId])

    const fetchLeaderboard = async () => {
        setLoading(true)
        try {
            const res = await fetch(`${API_URL}/api/v1/solana/leaderboard?limit=50`)
            if (res.ok) {
                const result = await res.json()

                // Add current user to leaderboard with their REAL data
                let entries = result.leaderboard || []
                let foundUser = false

                // Check if user is in leaderboard and mark them
                entries = entries.map((entry: LeaderboardEntry) => {
                    if (entry.wallet_address === publicKey || entry.user_id === userId) {
                        foundUser = true
                        const updatedEntry = {
                            ...entry,
                            total_co2_saved: totalCO2Saved,
                            receipts_scanned: receiptsScanned,
                            nft_tier: nftTierUnlocked,
                            streak_days: currentStreak,
                            is_current_user: true
                        }
                        setUserRank(updatedEntry)
                        return updatedEntry
                    }
                    return entry
                })

                // If user not in leaderboard, add them
                if (!foundUser && (publicKey || userId)) {
                    const userEntry: LeaderboardEntry = {
                        rank: entries.length + 1,
                        user_id: userId || '',
                        wallet_address: publicKey || '',
                        display_name: publicKey ? `${publicKey.slice(0, 4)}...${publicKey.slice(-4)}` : 'You',
                        eco_tokens: sageBalance,
                        total_co2_saved: totalCO2Saved,
                        receipts_scanned: receiptsScanned,
                        nft_tier: nftTierUnlocked,
                        achievements: 0,
                        streak_days: currentStreak,
                        is_current_user: true
                    }
                    entries.push(userEntry)
                    setUserRank(userEntry)
                }

                // Re-sort by eco_tokens
                entries.sort((a: LeaderboardEntry, b: LeaderboardEntry) => b.eco_tokens - a.eco_tokens)
                entries = entries.map((e: LeaderboardEntry, i: number) => ({ ...e, rank: i + 1 }))

                setData({
                    global: entries,
                    friends: [], // Would be fetched with friend connections
                    total_users: result.total_users || entries.length,
                    total_co2_saved: entries.reduce((sum: number, e: LeaderboardEntry) => sum + e.total_co2_saved, 0),
                    your_rank: userRank?.rank || null
                })
            }
        } catch (error) {
            console.error('Fetch leaderboard error:', error)
        } finally {
            setLoading(false)
        }
    }

    const getRankEmoji = (rank: number) => {
        if (rank === 1) return '🥇'
        if (rank === 2) return '🥈'
        if (rank === 3) return '🥉'
        return `#${rank}`
    }

    const getRankBg = (rank: number) => {
        if (rank === 1) return 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)'
        if (rank === 2) return 'linear-gradient(135deg, #9ca3af 0%, #6b7280 100%)'
        if (rank === 3) return 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)'
        return 'white'
    }

    const getTierEmoji = (tier: string) => {
        const tiers: Record<string, string> = {
            diamond: '💎', platinum: '💠', gold: '🥇', silver: '🥈', bronze: '🥉', none: '—'
        }
        return tiers[tier] || '—'
    }

    if (loading || appLoading) {
        return (
            <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
                <VStack gap={4}>
                    <Spinner size="xl" color="amber.500" thickness="4px" />
                    <Text color="gray.600">Loading leaderboard...</Text>
                </VStack>
            </Box>
        )
    }

    const maxTokens = Math.max(...(data?.global?.map(e => e.eco_tokens) || [100]), 1)

    return (
        <Box minH="100vh" bg="gray.50" pb={16}>
            {/* Hero */}
            <Box bg="linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%)" py={12} px={6}>
                <Container maxW="6xl">
                    <MotionBox initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                        <HStack spacing={4} mb={4}>
                            <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                                <Text fontSize="xl">🏆</Text>
                            </Box>
                            <Badge colorScheme="whiteAlpha" px={3} py={1} borderRadius="full" bg="whiteAlpha.200" color="white">
                                Global Rankings
                            </Badge>
                        </HStack>
                        <Heading color="white" size="xl" mb={2}>ECO Leaderboard</Heading>
                        <Text color="whiteAlpha.900" maxW="xl">
                            Top eco-warriors ranked by $SAGE tokens and CO₂ saved. Your data syncs from receipts and challenges!
                        </Text>

                        {!connected && (
                            <Button mt={4} colorScheme="purple" onClick={connect} leftIcon={<Text>👻</Text>}>
                                Connect Wallet to Rank
                            </Button>
                        )}
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="5xl" mt={-6}>
                {/* Your Stats */}
                {userRank && (
                    <Card bg="white" borderRadius="xl" boxShadow="xl" mb={8} overflow="hidden" border="3px solid" borderColor="amber.400">
                        <Box bg="amber.50" px={6} py={2}>
                            <Text fontWeight="bold" color="amber.700">📍 Your Position</Text>
                        </Box>
                        <CardBody>
                            <HStack justify="space-between" flexWrap="wrap" gap={4}>
                                <HStack spacing={4}>
                                    <Text fontSize="4xl" fontWeight="800">#{userRank.rank}</Text>
                                    <VStack align="start" gap={0}>
                                        <Text fontWeight="bold">{connected ? `${publicKey?.slice(0, 6)}...${publicKey?.slice(-4)}` : 'Connect Wallet'}</Text>
                                        <HStack>
                                            <Badge colorScheme="green">{getTierEmoji(nftTierUnlocked)} {nftTierUnlocked.toUpperCase()}</Badge>
                                            <Badge colorScheme="orange">🔥 {currentStreak} day streak</Badge>
                                        </HStack>
                                    </VStack>
                                </HStack>
                                <SimpleGrid columns={4} gap={4}>
                                    <Stat textAlign="center">
                                        <StatLabel fontSize="xs">$SAGE</StatLabel>
                                        <StatNumber color="emerald.500" fontSize="xl">{sageBalance.toFixed(0)}</StatNumber>
                                    </Stat>
                                    <Stat textAlign="center">
                                        <StatLabel fontSize="xs">CO₂ Saved</StatLabel>
                                        <StatNumber color="blue.500" fontSize="xl">{totalCO2Saved.toFixed(1)}</StatNumber>
                                    </Stat>
                                    <Stat textAlign="center">
                                        <StatLabel fontSize="xs">Receipts</StatLabel>
                                        <StatNumber fontSize="xl">{receiptsScanned}</StatNumber>
                                    </Stat>
                                    <Stat textAlign="center">
                                        <StatLabel fontSize="xs">Eco Score</StatLabel>
                                        <StatNumber color="purple.500" fontSize="xl">{ecoScore}</StatNumber>
                                    </Stat>
                                </SimpleGrid>
                            </HStack>
                        </CardBody>
                    </Card>
                )}

                {/* Global Stats */}
                <SimpleGrid columns={{ base: 2, md: 3 }} gap={4} mb={8}>
                    <Card bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Stat>
                                <StatLabel color="gray.500">Total Users</StatLabel>
                                <StatNumber fontSize="3xl">{data?.total_users || 0}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="xl" boxShadow="lg">
                        <CardBody textAlign="center">
                            <Stat>
                                <StatLabel color="gray.500">Global CO₂ Saved</StatLabel>
                                <StatNumber color="green.500" fontSize="3xl">{(data?.total_co2_saved || 0).toFixed(0)} kg</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white" borderRadius="xl" boxShadow="lg" display={{ base: 'none', md: 'block' }}>
                        <CardBody textAlign="center">
                            <Stat>
                                <StatLabel color="gray.500">Total $SAGE</StatLabel>
                                <StatNumber color="emerald.500" fontSize="3xl">
                                    {(data?.global?.reduce((sum, e) => sum + e.eco_tokens, 0) || 0).toFixed(0)}
                                </StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                </SimpleGrid>

                {/* Leaderboard Table */}
                <Card bg="white" borderRadius="xl" boxShadow="sm" overflow="hidden">
                    <CardBody p={0}>
                        <VStack gap={0} align="stretch" divider={<Box borderBottom="1px solid" borderColor="gray.100" />}>
                            {data?.global?.map((entry, i) => (
                                <MotionBox
                                    key={entry.wallet_address || entry.user_id}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: i * 0.03 }}
                                >
                                    <HStack
                                        p={5}
                                        justify="space-between"
                                        bg={entry.is_current_user ? 'amber.50' : entry.rank <= 3 ? getRankBg(entry.rank) : 'white'}
                                        color={entry.rank <= 3 && !entry.is_current_user ? 'white' : 'inherit'}
                                        _hover={{ bg: entry.is_current_user ? 'amber.100' : entry.rank <= 3 ? undefined : 'gray.50' }}
                                        borderLeft={entry.is_current_user ? '4px solid' : 'none'}
                                        borderColor="amber.400"
                                    >
                                        <HStack spacing={4}>
                                            <Text fontSize="2xl" fontWeight="800" w="50px" textAlign="center">
                                                {getRankEmoji(entry.rank)}
                                            </Text>
                                            <Avatar
                                                size="sm"
                                                name={entry.display_name || entry.wallet_address}
                                                bg={entry.rank <= 3 && !entry.is_current_user ? 'whiteAlpha.300' : 'emerald.100'}
                                                color={entry.rank <= 3 && !entry.is_current_user ? 'white' : 'emerald.600'}
                                            />
                                            <VStack align="start" gap={0}>
                                                <HStack>
                                                    <Text fontWeight="600" fontSize="sm">
                                                        {entry.display_name || (entry.wallet_address ? `${entry.wallet_address.slice(0, 6)}...${entry.wallet_address.slice(-4)}` : 'Anonymous')}
                                                    </Text>
                                                    {entry.is_current_user && <Badge colorScheme="amber" size="sm">YOU</Badge>}
                                                </HStack>
                                                <HStack spacing={2}>
                                                    <Text fontSize="xs" opacity={0.8}>
                                                        {entry.total_co2_saved.toFixed(1)} kg CO₂
                                                    </Text>
                                                    <Text fontSize="xs" opacity={0.8}>
                                                        {getTierEmoji(entry.nft_tier)}
                                                    </Text>
                                                    {entry.streak_days > 0 && (
                                                        <Text fontSize="xs" opacity={0.8}>
                                                            🔥{entry.streak_days}
                                                        </Text>
                                                    )}
                                                </HStack>
                                            </VStack>
                                        </HStack>
                                        <VStack align="end" gap={0}>
                                            <HStack>
                                                <Text fontSize="xl" fontWeight="800">{entry.eco_tokens.toFixed(0)}</Text>
                                                <Text fontSize="sm" opacity={0.8}>$SAGE</Text>
                                            </HStack>
                                            <Box w="80px">
                                                <Progress
                                                    value={(entry.eco_tokens / maxTokens) * 100}
                                                    size="xs"
                                                    colorScheme={entry.is_current_user ? 'amber' : entry.rank <= 3 ? 'whiteAlpha' : 'green'}
                                                    borderRadius="full"
                                                    bg={entry.rank <= 3 && !entry.is_current_user ? 'whiteAlpha.200' : 'gray.100'}
                                                />
                                            </Box>
                                        </VStack>
                                    </HStack>
                                </MotionBox>
                            ))}

                            {(!data?.global || data.global.length === 0) && (
                                <VStack py={12} gap={4}>
                                    <Text fontSize="4xl">🏆</Text>
                                    <Text color="gray.500">No rankings yet. Scan receipts and complete challenges!</Text>
                                </VStack>
                            )}
                        </VStack>
                    </CardBody>
                </Card>

                {/* Integration note */}
                <Alert status="info" borderRadius="xl" mt={6}>
                    <AlertIcon />
                    <Box>
                        <Text fontWeight="bold">🔗 Integrated Rankings</Text>
                        <Text fontSize="sm">
                            Your position is calculated from: receipts scanned, CO₂ saved, challenges completed, and NFT tier.
                        </Text>
                    </Box>
                </Alert>
            </Container>
        </Box>
    )
}
