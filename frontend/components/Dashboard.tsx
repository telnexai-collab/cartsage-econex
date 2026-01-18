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
  Progress,
  Spinner,
  Button,
  Card,
  CardBody,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface DashboardStats {
  total_receipts: number
  total_items_scanned: number
  total_co2_kg: number
  total_cost: number
  avg_co2_per_receipt: number
  co2_trend: number
  top_categories: Record<string, number>
  weekly_data: Array<{ day: string; co2: number }>
  eco_score: number
  carbon_saved_kg: number
  trees_equivalent: number
  insights: string[]
}

interface Challenge {
  id: string
  title: string
  description: string
  target_value: number
  current_value: number
  unit: string
  reward_tokens: number
  status: string
  icon: string
  difficulty: string
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Icons
const LeafIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
)

const CameraIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
)

const TrophyIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
)

const ChartIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <line x1="18" y1="20" x2="18" y2="10" />
    <line x1="12" y1="20" x2="12" y2="4" />
    <line x1="6" y1="20" x2="6" y2="14" />
  </svg>
)

export default function ProductionDashboard() {
  const { user, loading: authLoading } = useAuth()
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [loading, setLoading] = useState(true)
  const [tokenBalance, setTokenBalance] = useState(0)
  const [stakingInfo, setStakingInfo] = useState<{ staked: number, rewards: number, apy: number } | null>(null)
  const [leaderboardRank, setLeaderboardRank] = useState<number | null>(null)
  const [recentScans, setRecentScans] = useState<{ date: string, store: string, co2: number }[]>([])

  useEffect(() => {
    if (user?.id) {
      fetchDashboardData()
    } else if (!authLoading) {
      setLoading(false)
    }
  }, [user, authLoading])

  const fetchDashboardData = async () => {
    if (!user?.id) return

    setLoading(true)
    try {
      // First, claim welcome bonus for new users (gives 100 SAGE if first time)
      try {
        await fetch(`${API_URL}/api/v1/tokens/welcome-bonus/${user.id}`, { method: 'POST' })
      } catch (e) {
        // Ignore - user might already have tokens
      }

      // Fetch all dashboard data in parallel from real Supabase
      const [statsRes, challengesRes, tokensRes, stakingRes, leaderboardRes] = await Promise.all([
        fetch(`${API_URL}/api/v1/receipts/dashboard/${user.id}`),
        fetch(`${API_URL}/api/v1/challenges/${user.id}`),
        fetch(`${API_URL}/api/v1/tokens/balance/${user.id}`),
        fetch(`${API_URL}/api/v1/tokens/staking/${user.id}`),
        fetch(`${API_URL}/api/v1/receipts/leaderboard`)
      ])

      if (statsRes.ok) setStats(await statsRes.json())
      if (challengesRes.ok) {
        const data = await challengesRes.json()
        setChallenges(data.active_challenges?.slice(0, 3) || [])
      }
      if (tokensRes.ok) {
        const data = await tokensRes.json()
        setTokenBalance(data.balance || 0)
      }
      if (stakingRes.ok) {
        const data = await stakingRes.json()
        setStakingInfo({ staked: data.staked_amount || 0, rewards: data.pending_rewards || 0, apy: data.current_apy || 15 })
      }
      if (leaderboardRes.ok) {
        const data = await leaderboardRes.json()
        const userRank = data.leaderboard?.findIndex((l: any) => l.user_id?.startsWith(user.id.slice(0, 8)))
        if (userRank >= 0) setLeaderboardRank(userRank + 1)
      }

      // Fetch recent receipts from real API
      try {
        const historyRes = await fetch(`${API_URL}/api/v1/receipts/history/${user.id}?limit=3`)
        if (historyRes.ok) {
          const historyData = await historyRes.json()
          if (historyData.receipts?.length > 0) {
            setRecentScans(historyData.receipts.map((r: any) => ({
              date: new Date(r.scan_date).toLocaleDateString(),
              store: r.store_name || 'Store',
              co2: r.total_co2_kg || 0
            })))
          }
        }
      } catch (e) {
        // No recent scans yet
      }
    } catch (err) {
      console.error('Dashboard fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  // Welcome screen for non-authenticated users
  if (!authLoading && !user) {
    return (
      <Box minH="100vh" bg="gray.50">
        {/* Hero Section */}
        <Box
          bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
          py={{ base: 16, md: 24 }}
          px={6}
        >
          <Container maxW="6xl">
            <MotionBox
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              textAlign="center"
            >
              <HStack justify="center" mb={6}>
                <Box p={4} bg="white" borderRadius="2xl" boxShadow="lg">
                  <Box color="emerald.500"><LeafIcon /></Box>
                </Box>
              </HStack>
              <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                Welcome to CartSage
              </Heading>
              <Text color="whiteAlpha.900" fontSize="xl" maxW="600px" mx="auto" mb={8}>
                Track your grocery carbon footprint, earn ECO tokens, and compete on the leaderboard. Join the sustainable shopping revolution!
              </Text>
              <HStack gap={4} justify="center">
                <Link href="/auth/signin">
                  <Button
                    size="lg"
                    bg="white"
                    color="emerald.600"
                    fontWeight="700"
                    px={8}
                    borderRadius="xl"
                    _hover={{ transform: 'translateY(-2px)', boxShadow: 'xl' }}
                  >
                    Sign In
                  </Button>
                </Link>
                <Link href="/scan">
                  <Button
                    size="lg"
                    variant="outline"
                    color="white"
                    borderColor="white"
                    borderWidth="2px"
                    px={8}
                    borderRadius="xl"
                    _hover={{ bg: 'whiteAlpha.200' }}
                  >
                    Try Quick Scan
                  </Button>
                </Link>
              </HStack>
            </MotionBox>
          </Container>
        </Box>

        {/* Features */}
        <Container maxW="6xl" py={16}>
          <SimpleGrid columns={{ base: 1, md: 3 }} gap={8}>
            {[
              { icon: '📸', title: 'Quick Scan', desc: 'Scan receipts with AI-powered OCR and get instant carbon insights' },
              { icon: '🏆', title: 'Challenges', desc: 'Complete eco challenges and earn ECO tokens for rewards' },
              { icon: '📊', title: 'Track Progress', desc: 'Monitor your carbon footprint trends and get personalized tips' },
            ].map((f, i) => (
              <MotionCard
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                bg="white"
                borderRadius="2xl"
                boxShadow="lg"
              >
                <CardBody p={8} textAlign="center">
                  <Text fontSize="4xl" mb={4}>{f.icon}</Text>
                  <Heading size="md" color="gray.800" mb={2}>{f.title}</Heading>
                  <Text color="gray.600">{f.desc}</Text>
                </CardBody>
              </MotionCard>
            ))}
          </SimpleGrid>
        </Container>
      </Box>
    )
  }

  if (loading) {
    return (
      <Box minH="100vh" bg="gray.50" display="flex" alignItems="center" justifyContent="center">
        <VStack gap={4}>
          <Spinner size="xl" color="emerald.500" thickness="4px" />
          <Text color="gray.600" fontWeight="500">Loading your dashboard...</Text>
        </VStack>
      </Box>
    )
  }

  const maxCO2 = Math.max(...(stats?.weekly_data?.map(d => d.co2) || [1]), 1)

  return (
    <Box minH="100vh" bg="gray.50" pb={16}>
      {/* Hero Section */}
      <Box
        bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
        py={{ base: 10, md: 14 }}
        px={6}
      >
        <Container maxW="6xl">
          <MotionBox
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <HStack spacing={4} mb={4}>
              <Box p={3} bg="white" borderRadius="xl" boxShadow="lg">
                <Box color="emerald.500"><LeafIcon /></Box>
              </Box>
              <Badge
                colorScheme="whiteAlpha"
                fontSize="sm"
                px={3}
                py={1}
                borderRadius="full"
                bg="whiteAlpha.200"
                color="white"
              >
                🌍 Personal Dashboard
              </Badge>
            </HStack>

            <Heading color="white" size="2xl" fontWeight="800" mb={2}>
              Welcome back, {user?.email?.split('@')[0]} 👋
            </Heading>
            <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
              Your eco-shopping journey continues. Track your progress and earn rewards!
            </Text>
          </MotionBox>
        </Container>
      </Box>

      <Container maxW="6xl" mt={-6}>
        {/* Stats Cards - Premium Design */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4} mb={8}>
          {/* Eco Score with Circular Progress */}
          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            bg="white"
            borderRadius="2xl"
            boxShadow="lg"
            overflow="hidden"
            position="relative"
          >
            <Box position="absolute" top={0} right={0} w="100px" h="100px"
              bg="linear-gradient(135deg, rgba(16,185,129,0.1) 0%, transparent 70%)" />
            <CardBody>
              <Stat>
                <StatLabel color="gray.500" fontWeight="600">Eco Score</StatLabel>
                <HStack spacing={4} align="center" mt={2}>
                  {/* Circular Progress Ring */}
                  <Box position="relative" w="70px" h="70px">
                    <svg width="70" height="70" style={{ transform: 'rotate(-90deg)' }}>
                      <circle cx="35" cy="35" r="30" stroke="#e2e8f0" strokeWidth="6" fill="none" />
                      <motion.circle
                        cx="35" cy="35" r="30"
                        stroke="url(#ecoGradient)" strokeWidth="6" fill="none"
                        strokeLinecap="round"
                        strokeDasharray={188.5}
                        initial={{ strokeDashoffset: 188.5 }}
                        animate={{ strokeDashoffset: 188.5 - (188.5 * (stats?.eco_score || 50) / 100) }}
                        transition={{ duration: 1.5, ease: 'easeOut' }}
                      />
                      <defs>
                        <linearGradient id="ecoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#10b981" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <Text position="absolute" top="50%" left="50%" transform="translate(-50%, -50%)"
                      fontWeight="800" fontSize="xl" color="emerald.600">
                      {stats?.eco_score || 50}
                    </Text>
                  </Box>
                  <VStack align="start" spacing={0}>
                    <Text fontSize="xs" color="gray.500">This Week</Text>
                    <Badge colorScheme="green" fontSize="xs">🔥 +5 pts</Badge>
                  </VStack>
                </HStack>
              </Stat>
            </CardBody>
          </MotionCard>

          {/* Total CO2 with Trend */}
          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            bg="white"
            borderRadius="2xl"
            boxShadow="lg"
            _hover={{ transform: 'translateY(-2px)', boxShadow: 'xl' }}
            style={{ transition: 'all 0.2s' }}
          >
            <CardBody>
              <Stat>
                <StatLabel color="gray.500" fontWeight="600">Total CO₂</StatLabel>
                <StatNumber color="gray.800" fontSize="3xl" fontWeight="800">
                  {stats?.total_co2_kg?.toFixed(1) || 0} <Text as="span" fontSize="lg" color="gray.500">kg</Text>
                </StatNumber>
                <HStack mt={2} spacing={2}>
                  <Box p={1} borderRadius="md" bg={stats?.co2_trend && stats.co2_trend < 0 ? 'green.50' : 'red.50'}>
                    <Text fontSize="sm" fontWeight="700" color={stats?.co2_trend && stats.co2_trend < 0 ? 'green.600' : 'red.600'}>
                      {stats?.co2_trend && stats.co2_trend < 0 ? '↓' : '↑'} {Math.abs(stats?.co2_trend || 0).toFixed(0)}%
                    </Text>
                  </Box>
                  <Text fontSize="xs" color="gray.500">vs last week</Text>
                </HStack>
              </Stat>
            </CardBody>
          </MotionCard>

          {/* Carbon Saved - Featured Card with Glow */}
          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            bg="linear-gradient(135deg, #10b981 0%, #059669 100%)"
            borderRadius="2xl"
            boxShadow="0 10px 40px rgba(16, 185, 129, 0.3)"
            position="relative"
            overflow="hidden"
            _hover={{ transform: 'scale(1.02)', boxShadow: '0 15px 50px rgba(16, 185, 129, 0.4)' }}
          >
            <Box position="absolute" top="-20px" right="-20px" w="80px" h="80px"
              bg="whiteAlpha.200" borderRadius="full" />
            <Box position="absolute" bottom="-10px" left="-10px" w="50px" h="50px"
              bg="whiteAlpha.100" borderRadius="full" />
            <CardBody position="relative">
              <Stat>
                <StatLabel color="whiteAlpha.900" fontWeight="600">🌿 Carbon Saved</StatLabel>
                <HStack align="baseline" spacing={1}>
                  <StatNumber color="white" fontSize="3xl" fontWeight="800">
                    {stats?.carbon_saved_kg?.toFixed(1) || 0}
                  </StatNumber>
                  <Text color="whiteAlpha.800" fontSize="lg">kg</Text>
                </HStack>
                <HStack mt={2} spacing={3}>
                  <HStack spacing={1}>
                    <Text fontSize="xl">🌳</Text>
                    <Text color="white" fontSize="sm" fontWeight="600">
                      {stats?.trees_equivalent || 0} trees
                    </Text>
                  </HStack>
                </HStack>
              </Stat>
            </CardBody>
          </MotionCard>

          {/* Receipts & Streak */}
          <MotionCard
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            bg="white"
            borderRadius="2xl"
            boxShadow="lg"
            _hover={{ transform: 'translateY(-2px)', boxShadow: 'xl' }}
          >
            <CardBody>
              <Stat>
                <HStack justify="space-between" align="start">
                  <VStack align="start" spacing={0}>
                    <StatLabel color="gray.500" fontWeight="600">Receipts Scanned</StatLabel>
                    <StatNumber color="gray.800" fontSize="3xl" fontWeight="800">
                      {stats?.total_receipts || 0}
                    </StatNumber>
                  </VStack>
                  <Box p={2} bg="orange.50" borderRadius="lg">
                    <Text fontSize="lg">🔥</Text>
                  </Box>
                </HStack>
                <HStack mt={2} spacing={3}>
                  <Text fontSize="xs" color="gray.500">
                    📦 {stats?.total_items_scanned || 0} items
                  </Text>
                  <Badge colorScheme="orange" fontSize="xs">3 day streak</Badge>
                </HStack>
              </Stat>
            </CardBody>
          </MotionCard>
        </SimpleGrid>

        {/* Quick Actions */}
        <SimpleGrid columns={{ base: 1, md: 3 }} gap={4} mb={8}>
          <Link href="/scan" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="white"
              borderRadius="2xl"
              boxShadow="sm"
              border="2px dashed"
              borderColor="emerald.200"
              cursor="pointer"
              _hover={{ borderColor: 'emerald.400', boxShadow: 'md' }}
            >
              <CardBody py={6} textAlign="center">
                <Box color="emerald.500" mb={2}><CameraIcon /></Box>
                <Heading size="sm" color="gray.800">Quick Scan Receipt</Heading>
                <Text fontSize="sm" color="gray.500">30-second carbon analysis</Text>
              </CardBody>
            </MotionCard>
          </Link>

          <Link href="/challenges" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="white"
              borderRadius="2xl"
              boxShadow="sm"
              border="2px dashed"
              borderColor="yellow.200"
              cursor="pointer"
              _hover={{ borderColor: 'yellow.400', boxShadow: 'md' }}
            >
              <CardBody py={6} textAlign="center">
                <Box color="yellow.500" mb={2}><TrophyIcon /></Box>
                <Heading size="sm" color="gray.800">View Challenges</Heading>
                <Text fontSize="sm" color="gray.500">Earn ECO tokens</Text>
              </CardBody>
            </MotionCard>
          </Link>

          <Link href="/marketplace" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="linear-gradient(135deg, #065f46 0%, #10b981 100%)"
              borderRadius="2xl"
              boxShadow="sm"
              cursor="pointer"
              _hover={{ boxShadow: 'lg' }}
            >
              <CardBody py={6} textAlign="center">
                <Box color="white" mb={2}><LeafIcon /></Box>
                <Heading size="sm" color="white">Carbon Marketplace</Heading>
                <Text fontSize="sm" color="whiteAlpha.800">Offset with $SAGE</Text>
              </CardBody>
            </MotionCard>
          </Link>
        </SimpleGrid>

        {/* App Overview Row */}
        <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} gap={4} mb={8}>
          {/* Token Balance */}
          <Link href="/staking" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)"
              borderRadius="2xl"
              boxShadow="lg"
              cursor="pointer"
              h="full"
            >
              <CardBody>
                <HStack justify="space-between" align="start">
                  <VStack align="start" spacing={1}>
                    <Text color="whiteAlpha.800" fontSize="sm" fontWeight="600">💰 SAGE Balance</Text>
                    <HStack align="baseline">
                      <Text color="white" fontSize="2xl" fontWeight="800">{tokenBalance.toLocaleString()}</Text>
                      <Text color="whiteAlpha.700" fontSize="sm">$SAGE</Text>
                    </HStack>
                  </VStack>
                  <Badge bg="whiteAlpha.200" color="white" fontSize="xs">View →</Badge>
                </HStack>
              </CardBody>
            </MotionCard>
          </Link>

          {/* Staking Preview */}
          <Link href="/staking" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="white"
              borderRadius="2xl"
              boxShadow="lg"
              cursor="pointer"
              border="1px solid"
              borderColor="purple.100"
              h="full"
            >
              <CardBody>
                <VStack align="start" spacing={1}>
                  <Text color="gray.500" fontSize="sm" fontWeight="600">⚡ Staked</Text>
                  <HStack align="baseline">
                    <Text color="purple.600" fontSize="xl" fontWeight="800">
                      {stakingInfo?.staked?.toLocaleString() || 0}
                    </Text>
                    <Text color="gray.500" fontSize="sm">SAGE</Text>
                  </HStack>
                  <HStack spacing={2}>
                    <Badge colorScheme="purple" fontSize="xs">{stakingInfo?.apy || 12}% APY</Badge>
                    <Text color="green.500" fontSize="xs" fontWeight="600">
                      +{stakingInfo?.rewards?.toFixed(1) || 0} pending
                    </Text>
                  </HStack>
                </VStack>
              </CardBody>
            </MotionCard>
          </Link>

          {/* Leaderboard Rank */}
          <Link href="/leaderboard" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="white"
              borderRadius="2xl"
              boxShadow="lg"
              cursor="pointer"
              border="1px solid"
              borderColor="yellow.100"
              h="full"
            >
              <CardBody>
                <VStack align="start" spacing={1}>
                  <Text color="gray.500" fontSize="sm" fontWeight="600">🏆 Leaderboard</Text>
                  <HStack align="baseline">
                    <Text color="yellow.600" fontSize="xl" fontWeight="800">
                      #{leaderboardRank || '—'}
                    </Text>
                    <Text color="gray.500" fontSize="sm">rank</Text>
                  </HStack>
                  <Badge colorScheme="yellow" fontSize="xs">
                    {leaderboardRank && leaderboardRank <= 10 ? '🔥 Top 10!' : 'Keep climbing!'}
                  </Badge>
                </VStack>
              </CardBody>
            </MotionCard>
          </Link>

          {/* Recent Scans */}
          <Link href="/history" style={{ textDecoration: 'none' }}>
            <MotionCard
              whileHover={{ scale: 1.02 }}
              bg="white"
              borderRadius="2xl"
              boxShadow="lg"
              cursor="pointer"
              border="1px solid"
              borderColor="gray.100"
              h="full"
            >
              <CardBody>
                <VStack align="start" spacing={1}>
                  <Text color="gray.500" fontSize="sm" fontWeight="600">📜 Recent Scans</Text>
                  {recentScans.slice(0, 2).map((scan, i) => (
                    <HStack key={i} justify="space-between" w="full">
                      <Text color="gray.700" fontSize="xs" noOfLines={1}>{scan.store}</Text>
                      <Text color="emerald.600" fontSize="xs" fontWeight="600">{scan.co2}kg</Text>
                    </HStack>
                  ))}
                  <Text color="blue.500" fontSize="xs" fontWeight="500">View all →</Text>
                </VStack>
              </CardBody>
            </MotionCard>
          </Link>
        </SimpleGrid>

        {/* Main Content */}
        <SimpleGrid columns={{ base: 1, lg: 3 }} gap={6}>
          {/* Weekly Chart */}
          <Box gridColumn={{ lg: 'span 2' }}>
            <Card bg="white" borderRadius="2xl" boxShadow="sm">
              <CardBody>
                <HStack justify="space-between" mb={6}>
                  <Heading size="md" color="gray.800">Weekly CO₂ Trend</Heading>
                  <Badge colorScheme="green">Last 7 days</Badge>
                </HStack>
                <HStack gap={3} h="180px" align="flex-end" px={4}>
                  {(stats?.weekly_data || [
                    { day: 'Mon', co2: 0 },
                    { day: 'Tue', co2: 0 },
                    { day: 'Wed', co2: 0 },
                    { day: 'Thu', co2: 0 },
                    { day: 'Fri', co2: 0 },
                    { day: 'Sat', co2: 0 },
                    { day: 'Sun', co2: 0 }
                  ]).map((d, i) => (
                    <VStack key={i} flex={1} gap={2}>
                      <MotionBox
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max((d.co2 / maxCO2) * 140, 8)}px` }}
                        transition={{ delay: i * 0.1 }}
                        w="full"
                        bg="linear-gradient(180deg, #10b981 0%, #059669 100%)"
                        borderRadius="lg"
                      />
                      <Text fontSize="xs" color="gray.500" fontWeight="500">{d.day}</Text>
                      <Text fontSize="xs" color="gray.400">{d.co2.toFixed(1)}</Text>
                    </VStack>
                  ))}
                </HStack>
              </CardBody>
            </Card>
          </Box>

          {/* Active Challenges */}
          <Card bg="white" borderRadius="2xl" boxShadow="sm">
            <CardBody>
              <HStack justify="space-between" mb={4}>
                <Heading size="md" color="gray.800">Active Challenges</Heading>
                <Link href="/challenges">
                  <Text fontSize="sm" color="emerald.600" fontWeight="500" cursor="pointer">
                    View All →
                  </Text>
                </Link>
              </HStack>
              <VStack gap={3} align="stretch">
                {challenges.length > 0 ? challenges.map((ch) => (
                  <Box
                    key={ch.id}
                    p={4}
                    bg="gray.50"
                    borderRadius="xl"
                    border="1px solid"
                    borderColor="gray.100"
                  >
                    <HStack justify="space-between" mb={2}>
                      <HStack>
                        <Text fontSize="xl">{ch.icon}</Text>
                        <Text fontWeight="600" color="gray.800" fontSize="sm">{ch.title}</Text>
                      </HStack>
                      <Badge colorScheme="green" fontSize="xs">
                        +{ch.reward_tokens}
                      </Badge>
                    </HStack>
                    <Progress
                      value={(ch.current_value / ch.target_value) * 100}
                      size="sm"
                      colorScheme="green"
                      borderRadius="full"
                    />
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      {ch.current_value}/{ch.target_value} {ch.unit}
                    </Text>
                  </Box>
                )) : (
                  <VStack py={6}>
                    <Text fontSize="3xl">🎯</Text>
                    <Text color="gray.500" fontSize="sm" textAlign="center">
                      Scan receipts to unlock challenges!
                    </Text>
                  </VStack>
                )}
              </VStack>
            </CardBody>
          </Card>
        </SimpleGrid>

        {/* AI Insights */}
        {stats?.insights && stats.insights.length > 0 && (
          <Card bg="white" borderRadius="2xl" boxShadow="sm" mt={6}>
            <CardBody>
              <Heading size="md" color="gray.800" mb={4}>
                💡 AI Insights
              </Heading>
              <SimpleGrid columns={{ base: 1, md: 2 }} gap={4}>
                {stats.insights.map((insight, i) => (
                  <Box
                    key={i}
                    p={4}
                    bg="emerald.50"
                    borderRadius="xl"
                    border="1px solid"
                    borderColor="emerald.100"
                  >
                    <Text color="gray.700" fontSize="sm">{insight}</Text>
                  </Box>
                ))}
              </SimpleGrid>
            </CardBody>
          </Card>
        )}

        {/* Category Breakdown */}
        {stats?.top_categories && Object.keys(stats.top_categories).length > 0 && (
          <Card bg="white" borderRadius="2xl" boxShadow="sm" mt={6}>
            <CardBody>
              <Heading size="md" color="gray.800" mb={4}>
                🥗 CO₂ by Category
              </Heading>
              <VStack gap={3} align="stretch">
                {Object.entries(stats.top_categories).map(([cat, co2]) => {
                  const maxCat = Math.max(...Object.values(stats.top_categories))
                  const catColors: Record<string, string> = {
                    meat: 'red', beef: 'red', dairy: 'blue',
                    vegetables: 'green', fruits: 'orange', grains: 'yellow'
                  }
                  return (
                    <HStack key={cat} gap={4}>
                      <Text w="100px" fontSize="sm" color="gray.600" textTransform="capitalize" fontWeight="500">
                        {cat}
                      </Text>
                      <Box flex={1}>
                        <Progress
                          value={(co2 / maxCat) * 100}
                          colorScheme={catColors[cat] || 'gray'}
                          size="sm"
                          borderRadius="full"
                        />
                      </Box>
                      <Text fontSize="sm" fontWeight="700" color="gray.700" w="70px" textAlign="right">
                        {co2.toFixed(1)} kg
                      </Text>
                    </HStack>
                  )
                })}
              </VStack>
            </CardBody>
          </Card>
        )}
      </Container>
    </Box>
  )
}
