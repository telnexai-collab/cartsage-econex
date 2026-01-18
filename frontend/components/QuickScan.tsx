'use client'

import { useState, useRef } from 'react'
import {
    Box,
    Container,
    Button,
    Heading,
    Text,
    VStack,
    HStack,
    Progress,
    Badge,
    Card,
    CardBody,
    SimpleGrid,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

interface ScanResult {
    items_count: number
    total_co2: number
    co2_breakdown: Record<string, number>
    impact_equivalent: string
    eco_tips: string[]
    items: Array<{
        name: string
        quantity: number
        unit: string
        price: number
        category: string
        co2_total: number
        co2_per_kg: number
    }>
    alternatives?: Array<{
        original: string
        swap: string
        savings_percent: number
        tip: string
    }>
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
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
        <circle cx="12" cy="13" r="4" />
    </svg>
)

const UploadIcon = () => (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
)

export default function QuickScan() {
    const { user } = useAuth()
    const [isScanning, setIsScanning] = useState(false)
    const [scanProgress, setScanProgress] = useState(0)
    const [scanResult, setScanResult] = useState<ScanResult | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [dragActive, setDragActive] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)

    const handleDrag = (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        if (e.type === 'dragenter' || e.type === 'dragover') {
            setDragActive(true)
        } else if (e.type === 'dragleave') {
            setDragActive(false)
        }
    }

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setDragActive(false)
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            await scanReceipt(e.dataTransfer.files[0])
        }
    }

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            await scanReceipt(e.target.files[0])
        }
    }

    const scanReceipt = async (file: File) => {
        setIsScanning(true)
        setError(null)
        setScanProgress(0)
        setScanResult(null)

        const progressInterval = setInterval(() => {
            setScanProgress((prev) => {
                if (prev >= 90) {
                    clearInterval(progressInterval)
                    return 90
                }
                return prev + Math.random() * 15
            })
        }, 200)

        try {
            const formData = new FormData()
            formData.append('file', file)

            const response = await fetch(`${API_URL}/api/v1/ocr/quick-scan`, {
                method: 'POST',
                body: formData,
            })

            clearInterval(progressInterval)
            setScanProgress(100)

            if (!response.ok) {
                const errorData = await response.json()
                throw new Error(errorData.detail || 'Scan failed')
            }

            const result: ScanResult = await response.json()
            setScanResult(result)
        } catch (err: any) {
            clearInterval(progressInterval)
            setError(err.message || 'Failed to scan receipt')
        } finally {
            setIsScanning(false)
        }
    }

    const reset = () => {
        setScanResult(null)
        setError(null)
        setScanProgress(0)
        setSaved(false)
    }

    const saveReceipt = async () => {
        if (!scanResult || !user?.id) return

        setSaving(true)
        try {
            const response = await fetch(`${API_URL}/api/v1/receipts/save`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: user.id,
                    items: scanResult.items,
                    total_cost: scanResult.items.reduce((sum, item) => sum + item.price, 0),
                    total_co2: scanResult.total_co2
                })
            })

            if (response.ok) {
                setSaved(true)
            }
        } catch (error) {
            console.error('Save error:', error)
        } finally {
            setSaving(false)
        }
    }

    const getCategoryColor = (category: string): string => {
        const colors: Record<string, string> = {
            meat: 'red', beef: 'red', dairy: 'blue', vegetables: 'green',
            fruits: 'orange', grains: 'yellow', pulses: 'purple',
        }
        return colors[category] || 'gray'
    }

    // Get alternatives from backend response (not hardcoded)
    const getAlternatives = () => {
        return scanResult?.alternatives || []
    }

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
                                ⚡ 30-Second Analysis
                            </Badge>
                        </HStack>

                        <Heading color="white" size="2xl" fontWeight="800" mb={4}>
                            Quick Scan Receipt
                        </Heading>
                        <Text color="whiteAlpha.900" fontSize="lg" maxW="600px">
                            Upload or snap a photo of your receipt for instant carbon footprint analysis.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>

            <Container maxW="4xl" mt={-6}>
                {/* Upload Zone */}
                {!scanResult && !isScanning && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        overflow="hidden"
                    >
                        <CardBody p={0}>
                            <Box
                                p={12}
                                textAlign="center"
                                border="3px dashed"
                                borderColor={dragActive ? 'emerald.400' : 'gray.200'}
                                borderRadius="xl"
                                m={6}
                                bg={dragActive ? 'emerald.50' : 'gray.50'}
                                cursor="pointer"
                                transition="all 0.2s"
                                _hover={{ borderColor: 'emerald.400', bg: 'emerald.50' }}
                                onDragEnter={handleDrag}
                                onDragLeave={handleDrag}
                                onDragOver={handleDrag}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                            >
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="image/*"
                                    capture="environment"
                                    onChange={handleFileChange}
                                    style={{ display: 'none' }}
                                />

                                <VStack gap={6}>
                                    <Box color="emerald.400">
                                        <UploadIcon />
                                    </Box>
                                    <VStack gap={2}>
                                        <Heading size="md" color="gray.700">
                                            Drop your receipt here
                                        </Heading>
                                        <Text color="gray.500">
                                            or click to browse files
                                        </Text>
                                    </VStack>
                                    <HStack gap={4}>
                                        <Button
                                            size="lg"
                                            bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                            color="white"
                                            borderRadius="xl"
                                            leftIcon={<CameraIcon />}
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                fileInputRef.current?.click()
                                            }}
                                            _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                                        >
                                            Take Photo
                                        </Button>
                                    </HStack>
                                    <Text fontSize="sm" color="gray.400">
                                        Supports JPG, PNG, HEIC
                                    </Text>
                                </VStack>
                            </Box>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Scanning Progress */}
                {isScanning && (
                    <MotionCard
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                    >
                        <CardBody p={12}>
                            <VStack gap={6} textAlign="center">
                                <MotionBox
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                                >
                                    <Text fontSize="5xl">🔍</Text>
                                </MotionBox>
                                <VStack gap={2}>
                                    <Heading size="md" color="gray.700">
                                        Analyzing... Getting you the best results!
                                    </Heading>
                                    <Text color="gray.500">
                                        {scanProgress < 30 && 'Reading receipt...'}
                                        {scanProgress >= 30 && scanProgress < 60 && 'Extracting items...'}
                                        {scanProgress >= 60 && scanProgress < 90 && 'Calculating carbon footprint...'}
                                        {scanProgress >= 90 && 'Almost done!'}
                                    </Text>
                                </VStack>
                                <Box w="full" maxW="300px">
                                    <Progress
                                        value={scanProgress}
                                        colorScheme="green"
                                        borderRadius="full"
                                        size="lg"
                                    />
                                </Box>
                            </VStack>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Error */}
                {error && (
                    <MotionCard
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        border="2px solid"
                        borderColor="red.200"
                    >
                        <CardBody p={8} textAlign="center">
                            <Text fontSize="4xl" mb={4}>😔</Text>
                            <Heading size="md" color="red.500" mb={2}>Oops!</Heading>
                            <Text color="gray.600" mb={6}>{error}</Text>
                            <Button colorScheme="red" variant="outline" onClick={reset}>
                                Try Again
                            </Button>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Results */}
                <AnimatePresence>
                    {scanResult && (
                        <VStack gap={6}>
                            {/* Main Stats */}
                            <MotionCard
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                bg="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                                borderRadius="2xl"
                                boxShadow="xl"
                                w="full"
                            >
                                <CardBody p={8}>
                                    <VStack gap={4} textAlign="center">
                                        <HStack>
                                            <Text fontSize="5xl">🌍</Text>
                                            <VStack align="start" gap={0}>
                                                <Text color="white" fontSize="4xl" fontWeight="800">
                                                    {scanResult.total_co2.toFixed(1)} kg
                                                </Text>
                                                <Text color="whiteAlpha.800">CO₂ footprint</Text>
                                            </VStack>
                                        </HStack>
                                        <Badge
                                            bg="whiteAlpha.200"
                                            color="white"
                                            px={4}
                                            py={2}
                                            borderRadius="full"
                                            fontSize="md"
                                        >
                                            {scanResult.impact_equivalent}
                                        </Badge>
                                    </VStack>
                                </CardBody>
                            </MotionCard>

                            {/* Category Breakdown */}
                            <SimpleGrid columns={{ base: 1, md: 2 }} gap={6} w="full">
                                <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                    <CardBody>
                                        <Heading size="sm" color="gray.700" mb={4}>
                                            CO₂ by Category
                                        </Heading>
                                        <VStack gap={2} align="stretch">
                                            {Object.entries(scanResult.co2_breakdown)
                                                .sort(([, a], [, b]) => b - a)
                                                .map(([category, co2]) => (
                                                    <HStack key={category} justify="space-between">
                                                        <HStack>
                                                            <Box
                                                                w="3"
                                                                h="3"
                                                                borderRadius="full"
                                                                bg={`${getCategoryColor(category)}.400`}
                                                            />
                                                            <Text color="gray.600" fontSize="sm" textTransform="capitalize">
                                                                {category}
                                                            </Text>
                                                        </HStack>
                                                        <Text fontWeight="600" fontSize="sm">
                                                            {co2.toFixed(2)} kg
                                                        </Text>
                                                    </HStack>
                                                ))}
                                        </VStack>
                                    </CardBody>
                                </Card>

                                <Card bg="white" borderRadius="2xl" boxShadow="sm">
                                    <CardBody>
                                        <Heading size="sm" color="gray.700" mb={4}>
                                            💡 Eco Tips
                                        </Heading>
                                        <VStack gap={2} align="stretch">
                                            {scanResult.eco_tips.map((tip, i) => (
                                                <Text key={i} color="gray.600" fontSize="sm">
                                                    • {tip}
                                                </Text>
                                            ))}
                                        </VStack>
                                    </CardBody>
                                </Card>
                            </SimpleGrid>

                            {/* Items List */}
                            <Card bg="white" borderRadius="2xl" boxShadow="sm" w="full">
                                <CardBody>
                                    <Heading size="sm" color="gray.700" mb={4}>
                                        📋 {scanResult.items_count} Items Detected
                                    </Heading>
                                    <VStack gap={2} align="stretch" maxH="250px" overflowY="auto">
                                        {scanResult.items.map((item, i) => (
                                            <HStack
                                                key={i}
                                                justify="space-between"
                                                p={3}
                                                bg="gray.50"
                                                borderRadius="lg"
                                            >
                                                <VStack align="start" gap={0}>
                                                    <Text fontWeight="500">{item.name}</Text>
                                                    <Text color="gray.500" fontSize="xs">
                                                        {item.quantity} {item.unit} • ₹{item.price}
                                                    </Text>
                                                </VStack>
                                                <Badge colorScheme="green">
                                                    {item.co2_total.toFixed(2)} kg
                                                </Badge>
                                            </HStack>
                                        ))}
                                    </VStack>
                                </CardBody>
                            </Card>

                            {/* Greener Swaps - NEW SECTION */}
                            {getAlternatives().length > 0 && (
                                <Card bg="linear-gradient(135deg, #0d9488 0%, #059669 100%)" borderRadius="2xl" boxShadow="lg" w="full">
                                    <CardBody>
                                        <Heading size="sm" color="white" mb={4}>
                                            🔄 Greener Swaps - Save More CO₂ Next Time!
                                        </Heading>
                                        <VStack gap={3} align="stretch">
                                            {getAlternatives().map((alt, i) => (
                                                <HStack
                                                    key={i}
                                                    justify="space-between"
                                                    p={4}
                                                    bg="whiteAlpha.200"
                                                    borderRadius="xl"
                                                    _hover={{ bg: 'whiteAlpha.300', transform: 'translateX(4px)' }}
                                                    transition="all 0.2s"
                                                >
                                                    <VStack align="start" gap={1}>
                                                        <HStack>
                                                            <Text color="whiteAlpha.700" fontSize="sm" textDecor="line-through">
                                                                {alt.original}
                                                            </Text>
                                                            <Text color="white">→</Text>
                                                            <Text color="white" fontWeight="600">
                                                                {alt.swap}
                                                            </Text>
                                                        </HStack>
                                                        <Text color="whiteAlpha.800" fontSize="xs">
                                                            {alt.tip}
                                                        </Text>
                                                    </VStack>
                                                    <Badge
                                                        bg="green.400"
                                                        color="white"
                                                        px={3}
                                                        py={1}
                                                        borderRadius="full"
                                                        fontSize="sm"
                                                    >
                                                        -{alt.savings_percent}% CO₂
                                                    </Badge>
                                                </HStack>
                                            ))}
                                        </VStack>
                                    </CardBody>
                                </Card>
                            )}

                            {/* Actions */}
                            <HStack w="full" gap={4}>
                                <Button
                                    flex={1}
                                    size="lg"
                                    bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                    color="white"
                                    borderRadius="xl"
                                    onClick={reset}
                                    _hover={{ transform: 'translateY(-2px)', boxShadow: 'lg' }}
                                >
                                    Scan Another
                                </Button>
                                <Button
                                    flex={1}
                                    size="lg"
                                    variant={saved ? 'solid' : 'outline'}
                                    colorScheme="green"
                                    borderRadius="xl"
                                    onClick={saveReceipt}
                                    isLoading={saving}
                                    isDisabled={saved || !user}
                                >
                                    {saved ? '✓ Saved!' : user ? 'Save to History' : 'Sign in to Save'}
                                </Button>
                            </HStack>
                        </VStack>
                    )}
                </AnimatePresence>
            </Container>
        </Box>
    )
}
