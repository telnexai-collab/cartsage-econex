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
    Card,
    CardBody,
    CardHeader,
    Button,
    Table,
    Thead,
    Tbody,
    Tr,
    Th,
    Td,
    Avatar,
    Badge,
    Input,
    InputGroup,
    InputLeftElement,
    Select,
    useToast,
    Spinner,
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
    Stat,
    StatLabel,
    StatNumber,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

const SearchIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z" />
    </svg>
)

interface Employee {
    id: string
    name: string
    email: string
    department: string
    role: string
    status: string
    co2_saved: number
    receipts_scanned: number
    streak_days: number
    eco_score: number
    rank: number
    last_activity: string
}

export default function B2BEmployeesPage() {
    const router = useRouter()
    const toast = useToast()
    const { isOpen, onOpen, onClose } = useDisclosure()
    const [loading, setLoading] = useState(true)
    const [employees, setEmployees] = useState<Employee[]>([])
    const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>([])
    const [search, setSearch] = useState('')
    const [departmentFilter, setDepartmentFilter] = useState('')
    const [statusFilter, setStatusFilter] = useState('')
    const [departments, setDepartments] = useState<string[]>([])

    // Invite form
    const [inviteEmails, setInviteEmails] = useState('')
    const [inviteDepartment, setInviteDepartment] = useState('')
    const [inviting, setInviting] = useState(false)

    useEffect(() => {
        fetchEmployees()
    }, [])

    useEffect(() => {
        filterEmployees()
    }, [search, departmentFilter, statusFilter, employees])

    const fetchEmployees = async () => {
        setLoading(true)
        try {
            // Demo data
            const demoEmployees: Employee[] = [
                { id: '1', name: 'Priya Sharma', email: 'priya@acme.com', department: 'Engineering', role: 'Senior Developer', status: 'active', co2_saved: 45.2, receipts_scanned: 28, streak_days: 15, eco_score: 92, rank: 1, last_activity: '2024-12-26' },
                { id: '2', name: 'Rahul Verma', email: 'rahul@acme.com', department: 'Product', role: 'Product Manager', status: 'active', co2_saved: 42.8, receipts_scanned: 25, streak_days: 12, eco_score: 88, rank: 2, last_activity: '2024-12-26' },
                { id: '3', name: 'Anita Patel', email: 'anita@acme.com', department: 'HR', role: 'HR Manager', status: 'active', co2_saved: 38.5, receipts_scanned: 22, streak_days: 18, eco_score: 95, rank: 3, last_activity: '2024-12-25' },
                { id: '4', name: 'Vikram Singh', email: 'vikram@acme.com', department: 'Engineering', role: 'Frontend Lead', status: 'active', co2_saved: 36.1, receipts_scanned: 20, streak_days: 8, eco_score: 82, rank: 4, last_activity: '2024-12-26' },
                { id: '5', name: 'Sneha Gupta', email: 'sneha@acme.com', department: 'Marketing', role: 'Marketing Manager', status: 'active', co2_saved: 34.7, receipts_scanned: 19, streak_days: 11, eco_score: 85, rank: 5, last_activity: '2024-12-24' },
                { id: '6', name: 'Arjun Reddy', email: 'arjun@acme.com', department: 'Sales', role: 'Sales Lead', status: 'active', co2_saved: 28.3, receipts_scanned: 15, streak_days: 5, eco_score: 72, rank: 6, last_activity: '2024-12-23' },
                { id: '7', name: 'Meera Nair', email: 'meera@acme.com', department: 'Engineering', role: 'DevOps Engineer', status: 'active', co2_saved: 25.8, receipts_scanned: 14, streak_days: 9, eco_score: 78, rank: 7, last_activity: '2024-12-26' },
                { id: '8', name: 'Karthik Kumar', email: 'karthik@acme.com', department: 'Product', role: 'Designer', status: 'invited', co2_saved: 0, receipts_scanned: 0, streak_days: 0, eco_score: 0, rank: 0, last_activity: '' },
                { id: '9', name: 'Deepa Krishnan', email: 'deepa@acme.com', department: 'Engineering', role: 'QA Engineer', status: 'inactive', co2_saved: 12.5, receipts_scanned: 8, streak_days: 0, eco_score: 55, rank: 15, last_activity: '2024-12-10' },
                { id: '10', name: 'Ajay Menon', email: 'ajay@acme.com', department: 'Finance', role: 'Finance Manager', status: 'active', co2_saved: 18.2, receipts_scanned: 10, streak_days: 3, eco_score: 68, rank: 12, last_activity: '2024-12-25' },
            ]
            setEmployees(demoEmployees)

            const depts = [...new Set(demoEmployees.map(e => e.department))]
            setDepartments(depts)
        } catch (err) {
            toast({ title: 'Error loading employees', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    const filterEmployees = () => {
        let filtered = [...employees]

        if (search) {
            const searchLower = search.toLowerCase()
            filtered = filtered.filter(e =>
                e.name.toLowerCase().includes(searchLower) ||
                e.email.toLowerCase().includes(searchLower)
            )
        }

        if (departmentFilter) {
            filtered = filtered.filter(e => e.department === departmentFilter)
        }

        if (statusFilter) {
            filtered = filtered.filter(e => e.status === statusFilter)
        }

        setFilteredEmployees(filtered)
    }

    const handleInvite = async () => {
        if (!inviteEmails.trim() || !inviteDepartment) {
            toast({ title: 'Please fill all fields', status: 'warning' })
            return
        }

        setInviting(true)
        try {
            const emails = inviteEmails.split('\n').map(e => e.trim()).filter(e => e)

            await new Promise(resolve => setTimeout(resolve, 1000)) // Simulated API call

            toast({
                title: `${emails.length} invitations sent!`,
                status: 'success',
                duration: 3000
            })

            onClose()
            setInviteEmails('')
            setInviteDepartment('')
            fetchEmployees()
        } catch (err) {
            toast({ title: 'Failed to send invites', status: 'error' })
        } finally {
            setInviting(false)
        }
    }

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'green'
            case 'invited': return 'blue'
            case 'inactive': return 'gray'
            default: return 'gray'
        }
    }

    const getEcoScoreColor = (score: number) => {
        if (score >= 80) return 'green'
        if (score >= 60) return 'blue'
        if (score >= 40) return 'yellow'
        return 'red'
    }

    if (loading) {
        return (
            <Flex minH="100vh" align="center" justify="center" bg="gray.50">
                <Spinner size="xl" color="green.500" />
            </Flex>
        )
    }

    const activeCount = employees.filter(e => e.status === 'active').length
    const invitedCount = employees.filter(e => e.status === 'invited').length
    const totalCO2 = employees.reduce((sum, e) => sum + e.co2_saved, 0)

    return (
        <Box minH="100vh" bg="gray.50">
            {/* Header */}
            <Box bg="white" borderBottom="1px" borderColor="gray.200" px={8} py={4}>
                <Flex justify="space-between" align="center">
                    <VStack align="start" spacing={0}>
                        <Heading size="lg">Employee Management</Heading>
                        <Text color="gray.500">Manage your team's sustainability tracking</Text>
                    </VStack>
                    <HStack spacing={3}>
                        <Button variant="outline" onClick={() => router.push('/b2b/dashboard')}>
                            ← Dashboard
                        </Button>
                        <Button colorScheme="green" onClick={onOpen}>
                            + Invite Employees
                        </Button>
                    </HStack>
                </Flex>
            </Box>

            <Box p={8}>
                {/* Stats */}
                <Grid templateColumns="repeat(4, 1fr)" gap={6} mb={8}>
                    <Card bg="white">
                        <CardBody>
                            <Stat>
                                <StatLabel>Total Employees</StatLabel>
                                <StatNumber>{employees.length}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white">
                        <CardBody>
                            <Stat>
                                <StatLabel>Active</StatLabel>
                                <StatNumber color="green.500">{activeCount}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white">
                        <CardBody>
                            <Stat>
                                <StatLabel>Pending Invites</StatLabel>
                                <StatNumber color="blue.500">{invitedCount}</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                    <Card bg="white">
                        <CardBody>
                            <Stat>
                                <StatLabel>Total CO₂ Saved</StatLabel>
                                <StatNumber color="green.600">{totalCO2.toFixed(1)} kg</StatNumber>
                            </Stat>
                        </CardBody>
                    </Card>
                </Grid>

                {/* Filters */}
                <Card bg="white" mb={6}>
                    <CardBody>
                        <HStack spacing={4}>
                            <InputGroup maxW="300px">
                                <InputLeftElement pointerEvents="none" color="gray.400">
                                    <SearchIcon />
                                </InputLeftElement>
                                <Input
                                    placeholder="Search by name or email..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </InputGroup>

                            <Select
                                maxW="200px"
                                placeholder="All Departments"
                                value={departmentFilter}
                                onChange={(e) => setDepartmentFilter(e.target.value)}
                            >
                                {departments.map(d => (
                                    <option key={d} value={d}>{d}</option>
                                ))}
                            </Select>

                            <Select
                                maxW="150px"
                                placeholder="All Status"
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="active">Active</option>
                                <option value="invited">Invited</option>
                                <option value="inactive">Inactive</option>
                            </Select>

                            <Text color="gray.500" fontSize="sm">
                                Showing {filteredEmployees.length} of {employees.length}
                            </Text>
                        </HStack>
                    </CardBody>
                </Card>

                {/* Employee Table */}
                <Card bg="white">
                    <CardBody p={0}>
                        <Table variant="simple">
                            <Thead bg="gray.50">
                                <Tr>
                                    <Th>Employee</Th>
                                    <Th>Department</Th>
                                    <Th>Status</Th>
                                    <Th isNumeric>CO₂ Saved</Th>
                                    <Th isNumeric>Receipts</Th>
                                    <Th isNumeric>Eco Score</Th>
                                    <Th isNumeric>Streak</Th>
                                    <Th>Actions</Th>
                                </Tr>
                            </Thead>
                            <Tbody>
                                {filteredEmployees.map((emp) => (
                                    <Tr key={emp.id} _hover={{ bg: 'gray.50' }}>
                                        <Td>
                                            <HStack>
                                                <Avatar size="sm" name={emp.name} bg="green.400" color="white" />
                                                <VStack align="start" spacing={0}>
                                                    <Text fontWeight="medium">{emp.name}</Text>
                                                    <Text fontSize="xs" color="gray.500">{emp.email}</Text>
                                                </VStack>
                                            </HStack>
                                        </Td>
                                        <Td>
                                            <Text fontSize="sm">{emp.department}</Text>
                                            <Text fontSize="xs" color="gray.500">{emp.role}</Text>
                                        </Td>
                                        <Td>
                                            <Badge colorScheme={getStatusColor(emp.status)}>
                                                {emp.status}
                                            </Badge>
                                        </Td>
                                        <Td isNumeric color="green.600" fontWeight="medium">
                                            {emp.co2_saved > 0 ? `${emp.co2_saved} kg` : '-'}
                                        </Td>
                                        <Td isNumeric>
                                            {emp.receipts_scanned > 0 ? emp.receipts_scanned : '-'}
                                        </Td>
                                        <Td isNumeric>
                                            {emp.eco_score > 0 ? (
                                                <Badge colorScheme={getEcoScoreColor(emp.eco_score)}>
                                                    {emp.eco_score}
                                                </Badge>
                                            ) : '-'}
                                        </Td>
                                        <Td isNumeric>
                                            {emp.streak_days > 0 ? (
                                                <Text fontSize="sm">🔥 {emp.streak_days}d</Text>
                                            ) : '-'}
                                        </Td>
                                        <Td>
                                            <Button size="xs" variant="ghost" colorScheme="blue">
                                                View
                                            </Button>
                                            {emp.status === 'invited' && (
                                                <Button size="xs" variant="ghost" colorScheme="green" ml={1}>
                                                    Resend
                                                </Button>
                                            )}
                                        </Td>
                                    </Tr>
                                ))}
                            </Tbody>
                        </Table>
                    </CardBody>
                </Card>
            </Box>

            {/* Invite Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg">
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>Invite Employees</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4}>
                            <FormControl isRequired>
                                <FormLabel>Email Addresses</FormLabel>
                                <Textarea
                                    placeholder="Enter email addresses (one per line)"
                                    value={inviteEmails}
                                    onChange={(e) => setInviteEmails(e.target.value)}
                                    rows={5}
                                />
                                <Text fontSize="xs" color="gray.500" mt={1}>
                                    Tip: Paste a list of emails, one per line
                                </Text>
                            </FormControl>

                            <FormControl isRequired>
                                <FormLabel>Department</FormLabel>
                                <Select
                                    placeholder="Select department"
                                    value={inviteDepartment}
                                    onChange={(e) => setInviteDepartment(e.target.value)}
                                >
                                    {departments.map(d => (
                                        <option key={d} value={d}>{d}</option>
                                    ))}
                                    <option value="Other">Other</option>
                                </Select>
                            </FormControl>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button
                            colorScheme="green"
                            onClick={handleInvite}
                            isLoading={inviting}
                        >
                            Send Invitations
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
