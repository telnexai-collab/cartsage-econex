'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import {
    Box,
    Flex,
    Heading,
    Text,
    VStack,
    HStack,
    Grid,
    GridItem,
    Card,
    CardBody,
    CardHeader,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    StatArrow,
    Progress,
    Badge,
    Button,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Avatar,
    useToast,
    Spinner,
    Icon,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

// Icons
const DashboardIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z" />
    </svg>
)

const EmployeesIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
    </svg>
)

const ReportIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" />
    </svg>
)

const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
    </svg>
)

const TrophyIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z" />
    </svg>
)

interface DashboardData {
    company: any
    summary: any
    monthly_trend: any[]
    department_breakdown: any[]
    top_performers: any[]
    active_challenges: any[]
    notifications: any[]
    esg_breakdown: any
}

export default function B2BDashboardPage() {
    const router = useRouter()
    const toast = useToast()
    const [loading, setLoading] = useState(true)
    const [data, setData] = useState<DashboardData | null>(null)
    const [companyId, setCompanyId] = useState<string | null>(null)

    useEffect(() => {
        // In production, get company ID from auth/session
        const storedCompanyId = localStorage.getItem('b2b_company_id')
        if (storedCompanyId) {
            setCompanyId(storedCompanyId)
            fetchDashboard(storedCompanyId)
        } else {
            // Demo mode - use mock company
            setCompanyId('demo-company')
            fetchDashboard('demo-company')
        }
    }, [])

    const fetchDashboard = async (id: string) => {
        setLoading(true)
        try {
            const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/v1/b2b/company/${id}/dashboard`
            )
            if (response.ok) {
                const dashboardData = await response.json()
                setData(dashboardData)
            } else {
                // Use demo data
                setData(getDemoData())
            }
        } catch (err) {
            // Use demo data on error
            setData(getDemoData())
        } finally {
            setLoading(false)
        }
    }

    const getDemoData = (): DashboardData => ({
        company: {
            id: 'demo',
            name: 'Acme Technologies',
            industry: 'Technology',
            plan: 'growth',
            company_code: 'ACME01'
        },
        summary: {
            total_co2_saved_kg: 2450.75,
            tree_equivalent: 111.4,
            employee_count: 250,
            registered_employees: 187,
            participation_rate: 74.8,
            esg_score: 82,
            esg_grade: 'A'
        },
        monthly_trend: [
            { month: 'Jul 2024', co2_saved: 320, employees_active: 145 },
            { month: 'Aug 2024', co2_saved: 410, employees_active: 158 },
            { month: 'Sep 2024', co2_saved: 385, employees_active: 162 },
            { month: 'Oct 2024', co2_saved: 495, employees_active: 175 },
            { month: 'Nov 2024', co2_saved: 520, employees_active: 180 },
            { month: 'Dec 2024', co2_saved: 320, employees_active: 187 },
        ],
        department_breakdown: [
            { name: 'Engineering', employee_count: 85, total_co2_saved: 920, avg_eco_score: 78, rank: 1 },
            { name: 'Product', employee_count: 42, total_co2_saved: 485, avg_eco_score: 75, rank: 2 },
            { name: 'Marketing', employee_count: 28, total_co2_saved: 342, avg_eco_score: 72, rank: 3 },
            { name: 'Sales', employee_count: 45, total_co2_saved: 398, avg_eco_score: 68, rank: 4 },
            { name: 'HR', employee_count: 15, total_co2_saved: 205, avg_eco_score: 82, rank: 5 },
        ],
        top_performers: [
            { rank: 1, name: 'Priya Sharma', department: 'Engineering', co2_saved: 45.2, receipts_scanned: 28, streak_days: 15 },
            { rank: 2, name: 'Rahul Verma', department: 'Product', co2_saved: 42.8, receipts_scanned: 25, streak_days: 12 },
            { rank: 3, name: 'Anita Patel', department: 'HR', co2_saved: 38.5, receipts_scanned: 22, streak_days: 18 },
            { rank: 4, name: 'Vikram Singh', department: 'Engineering', co2_saved: 36.1, receipts_scanned: 20, streak_days: 8 },
            { rank: 5, name: 'Sneha Gupta', department: 'Marketing', co2_saved: 34.7, receipts_scanned: 19, streak_days: 11 },
        ],
        active_challenges: [
            { id: '1', name: 'Green December', target_co2: 500, current_co2: 320, progress_percent: 64, days_remaining: 5, prize: '₹10,000 team lunch' },
            { id: '2', name: 'Zero Meat Monday', target_co2: 100, current_co2: 78, progress_percent: 78, days_remaining: 1, prize: 'Eco hampers' },
        ],
        notifications: [
            { type: 'success', title: 'ESG Excellence!', message: 'Your ESG score of 82 qualifies for green certification.', action: 'View Certifications' },
            { type: 'info', title: 'Challenge Ending Soon', message: "'Zero Meat Monday' ends tomorrow!", action: 'View Challenge' },
        ],
        esg_breakdown: {
            environmental: { score: 78, weight: 0.4, weighted: 31.2 },
            social: { score: 85, weight: 0.35, weighted: 29.75 },
            governance: { score: 82, weight: 0.25, weighted: 20.5 }
        }
    })

    const getGradeColor = (grade: string) => {
        switch (grade) {
            case 'A+': return 'green.500'
            case 'A': return 'green.400'
            case 'B': return 'blue.400'
            case 'C': return 'yellow.500'
            default: return 'red.400'
        }
    }

    if (loading) {
        return (
            <Flex minH="100vh" align="center" justify="center" bg="gray.50">
                <VStack spacing={4}>
                    <Spinner size="xl" color="green.500" thickness="4px" />
                    <Text color="gray.500">Loading ESG Dashboard...</Text>
                </VStack>
            </Flex>
        )
    }

    if (!data) return null

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Top Navigation */}
            <Box bg="white" borderBottom="1px" borderColor="gray.200" px={8} py={4}>
                <Flex justify="space-between" align="center">
                    <HStack spacing={3}>
                        <Box
                            w="40px"
                            h="40px"
                            borderRadius="xl"
                            bg="linear-gradient(135deg, #2d8659 0%, #1a5c3c 100%)"
                            display="flex"
                            alignItems="center"
                            justifyContent="center"
                            color="white"
                        >
                            <LeafIcon />
                        </Box>
                        <VStack align="start" spacing={0}>
                            <Text fontSize="lg" fontWeight="bold" color="gray.800">
                                CartSage <Badge colorScheme="purple" ml={2}>B2B</Badge>
                            </Text>
                            <Text fontSize="sm" color="gray.500">{data.company.name}</Text>
                        </VStack>
                    </HStack>

                    <HStack spacing={4}>
                        <Button variant="ghost" leftIcon={<ReportIcon />} onClick={() => router.push('/b2b/reports')}>
                            Reports
                        </Button>
                        <Button variant="ghost" leftIcon={<EmployeesIcon />} onClick={() => router.push('/b2b/employees')}>
                            Employees
                        </Button>
                        <Button colorScheme="green" size="sm">
                            Invite Employees
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            {/* Main Content */}
            <Box p={8}>
                {/* Overview Stats */}
                <Grid templateColumns="repeat(5, 1fr)" gap={6} mb={8}>
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Total CO₂ Saved</StatLabel>
                                <StatNumber color="green.600" fontSize="2xl">
                                    {data.summary.total_co2_saved_kg.toLocaleString()} kg
                                </StatNumber>
                                <StatHelpText>
                                    <StatArrow type="increase" />
                                    12% from last month
                                </StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">ESG Score</StatLabel>
                                <HStack>
                                    <StatNumber fontSize="2xl" color={getGradeColor(data.summary.esg_grade)}>
                                        {data.summary.esg_score}
                                    </StatNumber>
                                    <Badge
                                        colorScheme={data.summary.esg_grade.startsWith('A') ? 'green' : 'blue'}
                                        fontSize="lg"
                                        px={2}
                                    >
                                        {data.summary.esg_grade}
                                    </Badge>
                                </HStack>
                                <Progress
                                    value={data.summary.esg_score}
                                    colorScheme="green"
                                    size="sm"
                                    borderRadius="full"
                                    mt={2}
                                />
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Participation</StatLabel>
                                <StatNumber fontSize="2xl" color="blue.600">
                                    {data.summary.participation_rate}%
                                </StatNumber>
                                <StatHelpText>
                                    {data.summary.registered_employees} / {data.summary.employee_count} employees
                                </StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        bg="white"
                        borderRadius="xl"
                        boxShadow="sm"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="gray.500">Trees Equivalent</StatLabel>
                                <StatNumber fontSize="2xl" color="green.500">
                                    🌳 {data.summary.tree_equivalent}
                                </StatNumber>
                                <StatHelpText>
                                    Annual absorption
                                </StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>

                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.5 }}
                        bg="linear-gradient(135deg, #2d8659 0%, #1a5c3c 100%)"
                        borderRadius="xl"
                        boxShadow="sm"
                        color="white"
                    >
                        <CardBody>
                            <Stat>
                                <StatLabel color="whiteAlpha.800">Tax Benefits</StatLabel>
                                <StatNumber fontSize="2xl">
                                    ₹{Math.round(data.summary.total_co2_saved_kg * 1.5).toLocaleString()}
                                </StatNumber>
                                <StatHelpText color="whiteAlpha.900">
                                    Potential savings
                                </StatHelpText>
                            </Stat>
                        </CardBody>
                    </MotionCard>
                </Grid>

                {/* ESG Breakdown & Departments */}
                <Grid templateColumns="1fr 2fr" gap={6} mb={8}>
                    {/* ESG Breakdown */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <Heading size="md">ESG Breakdown</Heading>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={4} align="stretch">
                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm" fontWeight="medium">🌍 Environmental</Text>
                                        <Text fontSize="sm" color="green.600" fontWeight="bold">
                                            {data.esg_breakdown.environmental.score}%
                                        </Text>
                                    </HStack>
                                    <Progress
                                        value={data.esg_breakdown.environmental.score}
                                        colorScheme="green"
                                        size="sm"
                                        borderRadius="full"
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        Weight: {data.esg_breakdown.environmental.weight * 100}%
                                    </Text>
                                </Box>

                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm" fontWeight="medium">🤝 Social</Text>
                                        <Text fontSize="sm" color="blue.600" fontWeight="bold">
                                            {data.esg_breakdown.social.score}%
                                        </Text>
                                    </HStack>
                                    <Progress
                                        value={data.esg_breakdown.social.score}
                                        colorScheme="blue"
                                        size="sm"
                                        borderRadius="full"
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        Weight: {data.esg_breakdown.social.weight * 100}%
                                    </Text>
                                </Box>

                                <Box>
                                    <HStack justify="space-between" mb={1}>
                                        <Text fontSize="sm" fontWeight="medium">⚖️ Governance</Text>
                                        <Text fontSize="sm" color="purple.600" fontWeight="bold">
                                            {data.esg_breakdown.governance.score}%
                                        </Text>
                                    </HStack>
                                    <Progress
                                        value={data.esg_breakdown.governance.score}
                                        colorScheme="purple"
                                        size="sm"
                                        borderRadius="full"
                                    />
                                    <Text fontSize="xs" color="gray.500" mt={1}>
                                        Weight: {data.esg_breakdown.governance.weight * 100}%
                                    </Text>
                                </Box>

                                <Box borderTop="1px" borderColor="gray.100" pt={4} mt={2}>
                                    <Button colorScheme="green" size="sm" w="full">
                                        Generate ESG Report
                                    </Button>
                                </Box>
                            </VStack>
                        </CardBody>
                    </Card>

                    {/* Department Rankings */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <HStack justify="space-between">
                                <Heading size="md">Department Leaderboard</Heading>
                                <Badge colorScheme="green">Live Rankings</Badge>
                            </HStack>
                        </CardHeader>
                        <CardBody pt={0}>
                            <Table variant="simple" size="sm">
                                <Thead>
                                    <Tr>
                                        <Th>Rank</Th>
                                        <Th>Department</Th>
                                        <Th isNumeric>Employees</Th>
                                        <Th isNumeric>CO₂ Saved</Th>
                                        <Th isNumeric>Eco Score</Th>
                                    </Tr>
                                </Thead>
                                <Tbody>
                                    {data.department_breakdown.map((dept, i) => (
                                        <Tr key={dept.name} _hover={{ bg: 'gray.50' }}>
                                            <Td>
                                                <Badge
                                                    colorScheme={i === 0 ? 'yellow' : i === 1 ? 'gray' : i === 2 ? 'orange' : 'gray'}
                                                    variant={i < 3 ? 'solid' : 'subtle'}
                                                >
                                                    #{dept.rank}
                                                </Badge>
                                            </Td>
                                            <Td fontWeight="medium">{dept.name}</Td>
                                            <Td isNumeric>{dept.employee_count}</Td>
                                            <Td isNumeric color="green.600" fontWeight="medium">
                                                {dept.total_co2_saved} kg
                                            </Td>
                                            <Td isNumeric>
                                                <Badge colorScheme={dept.avg_eco_score >= 75 ? 'green' : dept.avg_eco_score >= 60 ? 'blue' : 'yellow'}>
                                                    {dept.avg_eco_score}
                                                </Badge>
                                            </Td>
                                        </Tr>
                                    ))}
                                </Tbody>
                            </Table>
                        </CardBody>
                    </Card>
                </Grid>

                {/* Top Performers & Challenges */}
                <Grid templateColumns="1fr 1fr" gap={6}>
                    {/* Top Performers */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <HStack>
                                <Box color="yellow.500"><TrophyIcon /></Box>
                                <Heading size="md">Top Eco Champions</Heading>
                            </HStack>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={3} align="stretch">
                                {data.top_performers.slice(0, 5).map((performer, i) => (
                                    <HStack
                                        key={performer.name}
                                        p={3}
                                        bg={i === 0 ? 'yellow.50' : 'gray.50'}
                                        borderRadius="lg"
                                        border="1px"
                                        borderColor={i === 0 ? 'yellow.200' : 'gray.100'}
                                    >
                                        <Text fontWeight="bold" color={i === 0 ? 'yellow.600' : 'gray.500'} w="30px">
                                            #{performer.rank}
                                        </Text>
                                        <Avatar size="sm" name={performer.name} bg="green.400" color="white" />
                                        <VStack align="start" spacing={0} flex={1}>
                                            <Text fontWeight="medium" fontSize="sm">{performer.name}</Text>
                                            <Text fontSize="xs" color="gray.500">{performer.department}</Text>
                                        </VStack>
                                        <VStack align="end" spacing={0}>
                                            <Text fontWeight="bold" color="green.600" fontSize="sm">
                                                {performer.co2_saved} kg
                                            </Text>
                                            <Text fontSize="xs" color="gray.400">
                                                🔥 {performer.streak_days} day streak
                                            </Text>
                                        </VStack>
                                    </HStack>
                                ))}
                            </VStack>
                        </CardBody>
                    </Card>

                    {/* Active Challenges */}
                    <Card bg="white" borderRadius="xl" boxShadow="sm">
                        <CardHeader>
                            <HStack justify="space-between">
                                <Heading size="md">Active Challenges</Heading>
                                <Button size="sm" colorScheme="green" variant="outline">
                                    Create Challenge
                                </Button>
                            </HStack>
                        </CardHeader>
                        <CardBody pt={0}>
                            <VStack spacing={4} align="stretch">
                                {data.active_challenges.map((challenge) => (
                                    <Box
                                        key={challenge.id}
                                        p={4}
                                        bg="gray.50"
                                        borderRadius="lg"
                                        border="1px"
                                        borderColor="gray.100"
                                    >
                                        <HStack justify="space-between" mb={2}>
                                            <Text fontWeight="bold">{challenge.name}</Text>
                                            <Badge colorScheme={challenge.days_remaining <= 3 ? 'red' : 'blue'}>
                                                {challenge.days_remaining} days left
                                            </Badge>
                                        </HStack>
                                        <Progress
                                            value={challenge.progress_percent}
                                            colorScheme="green"
                                            size="sm"
                                            borderRadius="full"
                                            mb={2}
                                        />
                                        <HStack justify="space-between" fontSize="sm" color="gray.500">
                                            <Text>{challenge.current_co2} / {challenge.target_co2} kg</Text>
                                            <Text>🎁 {challenge.prize}</Text>
                                        </HStack>
                                    </Box>
                                ))}

                                {data.active_challenges.length === 0 && (
                                    <Box textAlign="center" py={8}>
                                        <Text color="gray.400">No active challenges</Text>
                                        <Button mt={4} colorScheme="green" size="sm">
                                            Create Your First Challenge
                                        </Button>
                                    </Box>
                                )}
                            </VStack>
                        </CardBody>
                    </Card>
                </Grid>
            </Box>
        </Box>
    )
}
