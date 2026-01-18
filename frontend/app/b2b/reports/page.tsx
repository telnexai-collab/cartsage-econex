'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
    Badge,
    Select,
    useToast,
    Progress,
    Divider,
    Stat,
    StatLabel,
    StatNumber,
    StatHelpText,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    List,
    ListItem,
    ListIcon,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionCard = motion.create(Card)

const CheckIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
    </svg>
)

interface ESGReport {
    id: string
    period: string
    type: string
    esg_score: number
    grade: string
    co2_saved: number
    tree_equivalent: number
    generated_at: string
    certifications: string[]
}

export default function B2BReportsPage() {
    const router = useRouter()
    const toast = useToast()
    const [reportType, setReportType] = useState('quarterly')
    const [generating, setGenerating] = useState(false)
    const [selectedReport, setSelectedReport] = useState<ESGReport | null>(null)

    // Demo reports
    const reports: ESGReport[] = [
        {
            id: '1',
            period: 'Q4 2024',
            type: 'quarterly',
            esg_score: 82,
            grade: 'A',
            co2_saved: 2450.75,
            tree_equivalent: 111.4,
            generated_at: '2024-12-20',
            certifications: ['Green Business Certification', 'ESG Disclosure Compliance']
        },
        {
            id: '2',
            period: 'Q3 2024',
            type: 'quarterly',
            esg_score: 78,
            grade: 'B',
            co2_saved: 1890.50,
            tree_equivalent: 85.9,
            generated_at: '2024-09-30',
            certifications: ['Sustainability Reporting Standard']
        },
        {
            id: '3',
            period: 'FY 2024',
            type: 'annual',
            esg_score: 80,
            grade: 'A',
            co2_saved: 8250.00,
            tree_equivalent: 375.0,
            generated_at: '2024-12-15',
            certifications: ['Green Business Certification', 'ESG Disclosure Compliance', 'Sustainability Reporting Standard']
        }
    ]

    const handleGenerateReport = async () => {
        setGenerating(true)
        try {
            await new Promise(resolve => setTimeout(resolve, 2000))
            toast({
                title: 'Report Generated!',
                description: 'Your ESG report is ready for download.',
                status: 'success',
                duration: 3000
            })
        } catch (err) {
            toast({ title: 'Error generating report', status: 'error' })
        } finally {
            setGenerating(false)
        }
    }

    const getGradeColor = (grade: string) => {
        switch (grade) {
            case 'A+': return 'green'
            case 'A': return 'green'
            case 'B': return 'blue'
            case 'C': return 'yellow'
            default: return 'red'
        }
    }

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px" borderColor="gray.200" px={8} py={4}>
                <Flex justify="space-between" align="center">
                    <VStack align="start" spacing={0}>
                        <Heading size="lg">ESG Reports</Heading>
                        <Text color="gray.500">Generate and manage compliance reports</Text>
                    </VStack>
                    <HStack spacing={3}>
                        <Button variant="outline" onClick={() => router.push('/b2b/dashboard')}>
                            ← Dashboard
                        </Button>
                        <Select
                            maxW="200px"
                            value={reportType}
                            onChange={(e) => setReportType(e.target.value)}
                        >
                            <option value="monthly">Monthly</option>
                            <option value="quarterly">Quarterly</option>
                            <option value="annual">Annual</option>
                        </Select>
                        <Button
                            colorScheme="green"
                            onClick={handleGenerateReport}
                            isLoading={generating}
                        >
                            Generate Report
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            <Box p={8}>
                <Grid templateColumns="2fr 1fr" gap={6}>
                    {/* Main Report Content */}
                    <VStack spacing={6} align="stretch">
                        {/* Current Period Summary */}
                        <MotionCard
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            bg="linear-gradient(135deg, #2d8659 0%, #1a5c3c 100%)"
                            color="white"
                            borderRadius="xl"
                        >
                            <CardBody>
                                <Grid templateColumns="repeat(4, 1fr)" gap={6}>
                                    <Stat>
                                        <StatLabel color="whiteAlpha.800">ESG Score</StatLabel>
                                        <HStack>
                                            <StatNumber fontSize="3xl">82</StatNumber>
                                            <Badge colorScheme="whiteAlpha" fontSize="md">A</Badge>
                                        </HStack>
                                        <StatHelpText color="whiteAlpha.800">
                                            +4 from last quarter
                                        </StatHelpText>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="whiteAlpha.800">CO₂ Saved</StatLabel>
                                        <StatNumber fontSize="3xl">2,451 kg</StatNumber>
                                        <StatHelpText color="whiteAlpha.800">
                                            This quarter
                                        </StatHelpText>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="whiteAlpha.800">Tree Equivalent</StatLabel>
                                        <StatNumber fontSize="3xl">🌳 111</StatNumber>
                                        <StatHelpText color="whiteAlpha.800">
                                            Annual absorption
                                        </StatHelpText>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="whiteAlpha.800">Tax Benefit</StatLabel>
                                        <StatNumber fontSize="3xl">₹3,677</StatNumber>
                                        <StatHelpText color="whiteAlpha.800">
                                            Potential savings
                                        </StatHelpText>
                                    </Stat>
                                </Grid>
                            </CardBody>
                        </MotionCard>

                        {/* ESG Breakdown */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">ESG Score Breakdown</Heading>
                            </CardHeader>
                            <CardBody>
                                <Grid templateColumns="repeat(3, 1fr)" gap={6}>
                                    <Box>
                                        <HStack justify="space-between" mb={2}>
                                            <Text fontWeight="bold">🌍 Environmental</Text>
                                            <Text fontWeight="bold" color="green.600">78%</Text>
                                        </HStack>
                                        <Progress value={78} colorScheme="green" borderRadius="full" />
                                        <VStack align="start" mt={3} spacing={1}>
                                            <Text fontSize="sm" color="gray.600">• CO₂ reduced: 2,451 kg</Text>
                                            <Text fontSize="sm" color="gray.600">• Per employee: 13.1 kg</Text>
                                            <Text fontSize="sm" color="gray.600">• Scope 3 tracking: Active</Text>
                                        </VStack>
                                    </Box>
                                    <Box>
                                        <HStack justify="space-between" mb={2}>
                                            <Text fontWeight="bold">🤝 Social</Text>
                                            <Text fontWeight="bold" color="blue.600">85%</Text>
                                        </HStack>
                                        <Progress value={85} colorScheme="blue" borderRadius="full" />
                                        <VStack align="start" mt={3} spacing={1}>
                                            <Text fontSize="sm" color="gray.600">• Participation: 74.8%</Text>
                                            <Text fontSize="sm" color="gray.600">• Active users: 187</Text>
                                            <Text fontSize="sm" color="gray.600">• Avg streak: 8.5 days</Text>
                                        </VStack>
                                    </Box>
                                    <Box>
                                        <HStack justify="space-between" mb={2}>
                                            <Text fontWeight="bold">⚖️ Governance</Text>
                                            <Text fontWeight="bold" color="purple.600">82%</Text>
                                        </HStack>
                                        <Progress value={82} colorScheme="purple" borderRadius="full" />
                                        <VStack align="start" mt={3} spacing={1}>
                                            <Text fontSize="sm" color="gray.600">• Policy compliance: 90%</Text>
                                            <Text fontSize="sm" color="gray.600">• Data consistency: Good</Text>
                                            <Text fontSize="sm" color="gray.600">• Reporting: On track</Text>
                                        </VStack>
                                    </Box>
                                </Grid>
                            </CardBody>
                        </Card>

                        {/* Previous Reports */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">Report History</Heading>
                            </CardHeader>
                            <CardBody pt={0}>
                                <Table variant="simple">
                                    <Thead>
                                        <Tr>
                                            <Th>Period</Th>
                                            <Th>Type</Th>
                                            <Th>ESG Score</Th>
                                            <Th>CO₂ Saved</Th>
                                            <Th>Generated</Th>
                                            <Th>Actions</Th>
                                        </Tr>
                                    </Thead>
                                    <Tbody>
                                        {reports.map((report) => (
                                            <Tr key={report.id} _hover={{ bg: 'gray.50' }}>
                                                <Td fontWeight="medium">{report.period}</Td>
                                                <Td>
                                                    <Badge colorScheme={report.type === 'annual' ? 'purple' : 'blue'}>
                                                        {report.type}
                                                    </Badge>
                                                </Td>
                                                <Td>
                                                    <HStack>
                                                        <Text fontWeight="bold">{report.esg_score}</Text>
                                                        <Badge colorScheme={getGradeColor(report.grade)}>
                                                            {report.grade}
                                                        </Badge>
                                                    </HStack>
                                                </Td>
                                                <Td color="green.600">{report.co2_saved.toLocaleString()} kg</Td>
                                                <Td color="gray.500">{report.generated_at}</Td>
                                                <Td>
                                                    <HStack>
                                                        <Button size="xs" colorScheme="blue" variant="ghost">
                                                            View
                                                        </Button>
                                                        <Button size="xs" colorScheme="green" variant="ghost">
                                                            Download
                                                        </Button>
                                                    </HStack>
                                                </Td>
                                            </Tr>
                                        ))}
                                    </Tbody>
                                </Table>
                            </CardBody>
                        </Card>
                    </VStack>

                    {/* Sidebar */}
                    <VStack spacing={6} align="stretch">
                        {/* Certifications */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">Eligible Certifications</Heading>
                            </CardHeader>
                            <CardBody pt={0}>
                                <VStack spacing={3} align="stretch">
                                    <HStack p={3} bg="green.50" borderRadius="lg" border="1px" borderColor="green.200">
                                        <Box color="green.500"><CheckIcon /></Box>
                                        <Text fontSize="sm" fontWeight="medium">Green Business Certification</Text>
                                    </HStack>
                                    <HStack p={3} bg="green.50" borderRadius="lg" border="1px" borderColor="green.200">
                                        <Box color="green.500"><CheckIcon /></Box>
                                        <Text fontSize="sm" fontWeight="medium">ESG Disclosure Compliance</Text>
                                    </HStack>
                                    <HStack p={3} bg="gray.50" borderRadius="lg" border="1px" borderColor="gray.200">
                                        <Box color="gray.400"><CheckIcon /></Box>
                                        <Text fontSize="sm" color="gray.500">ISO 14001 (Score 90+ required)</Text>
                                    </HStack>
                                    <HStack p={3} bg="gray.50" borderRadius="lg" border="1px" borderColor="gray.200">
                                        <Box color="gray.400"><CheckIcon /></Box>
                                        <Text fontSize="sm" color="gray.500">Carbon Neutral (Score 90+ required)</Text>
                                    </HStack>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Tax Benefits */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">Tax Benefits Calculator</Heading>
                            </CardHeader>
                            <CardBody pt={0}>
                                <VStack spacing={4} align="stretch">
                                    <Box>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">Carbon Credit Value</Text>
                                            <Text fontWeight="bold">₹1,225</Text>
                                        </HStack>
                                    </Box>
                                    <Box>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">Section 80G Deduction</Text>
                                            <Text fontWeight="bold">₹612</Text>
                                        </HStack>
                                    </Box>
                                    <Box>
                                        <HStack justify="space-between">
                                            <Text fontSize="sm" color="gray.600">Green Investment Bonus</Text>
                                            <Text fontWeight="bold">₹368</Text>
                                        </HStack>
                                    </Box>
                                    <Divider />
                                    <Box>
                                        <HStack justify="space-between">
                                            <Text fontWeight="bold">Total Potential Savings</Text>
                                            <Text fontWeight="bold" color="green.600">₹3,677</Text>
                                        </HStack>
                                    </Box>
                                    <Box bg="yellow.50" p={3} borderRadius="md">
                                        <Text fontSize="xs" color="yellow.800">
                                            ⚠️ Consult a tax professional for actual benefits applicable to your company.
                                        </Text>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>

                        {/* Recommendations */}
                        <Card bg="white" borderRadius="xl">
                            <CardHeader>
                                <Heading size="md">AI Recommendations</Heading>
                            </CardHeader>
                            <CardBody pt={0}>
                                <VStack spacing={3} align="stretch">
                                    <Box p={3} bg="blue.50" borderRadius="md">
                                        <Text fontSize="sm">📈 Increase participation to 80%+ for A+ rating</Text>
                                    </Box>
                                    <Box p={3} bg="purple.50" borderRadius="md">
                                        <Text fontSize="sm">🏆 Launch department competition to boost engagement</Text>
                                    </Box>
                                    <Box p={3} bg="green.50" borderRadius="md">
                                        <Text fontSize="sm">🎯 Set monthly targets: 15 kg CO₂/employee</Text>
                                    </Box>
                                </VStack>
                            </CardBody>
                        </Card>
                    </VStack>
                </Grid>
            </Box>
        </Box>
    )
}
