'use client'

import { useState, useRef, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Badge,
    Progress,
    IconButton,
    Input,
    Spinner,
    useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const ScanIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 7V5a2 2 0 0 1 2-2h2" />
        <path d="M17 3h2a2 2 0 0 1 2 2v2" />
        <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
        <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
        <line x1="7" y1="12" x2="17" y2="12" />
        <line x1="7" y1="8" x2="13" y2="8" />
        <line x1="7" y1="16" x2="11" y2="16" />
    </svg>
)

const CameraIcon = () => (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
    </svg>
)

// Product database with CO2 data (simulates Open Food Facts)
const PRODUCT_DATABASE: Record<string, { name: string; co2: number; category: string; alternative?: string; alternativeCo2?: number }> = {
    // Milk products
    '8901030865596': { name: 'Amul Full Cream Milk (1L)', co2: 3.2, category: 'Dairy', alternative: 'Oat Milk', alternativeCo2: 0.9 },
    '8901719100017': { name: 'Mother Dairy Toned Milk', co2: 2.8, category: 'Dairy', alternative: 'Soy Milk', alternativeCo2: 1.0 },

    // Cheese
    '8901030340208': { name: 'Amul Processed Cheese', co2: 13.5, category: 'Dairy', alternative: 'Paneer', alternativeCo2: 4.0 },
    '7622201449124': { name: 'Britannia Cheese Slices', co2: 12.8, category: 'Dairy', alternative: 'Tofu', alternativeCo2: 2.0 },

    // Chocolate
    '8901063060012': { name: 'Cadbury Dairy Milk', co2: 19.0, category: 'Snacks', alternative: 'Dark Chocolate', alternativeCo2: 8.0 },
    '8901063015012': { name: 'Cadbury 5 Star', co2: 18.5, category: 'Snacks' },

    // Beverages
    '8901207001123': { name: 'Nescafe Classic Coffee', co2: 17.0, category: 'Beverages', alternative: 'Green Tea', alternativeCo2: 1.2 },
    '8901057100015': { name: 'Tata Tea Gold', co2: 1.5, category: 'Beverages' },

    // Rice
    '8901425001121': { name: 'India Gate Basmati Rice', co2: 4.0, category: 'Grains', alternative: 'Millets', alternativeCo2: 1.5 },

    // Cooking Oil
    '8901030815164': { name: 'Fortune Sunflower Oil', co2: 6.0, category: 'Cooking' },
    '8904004400018': { name: 'Saffola Gold Oil', co2: 5.8, category: 'Cooking' },

    // Biscuits
    '8901063090019': { name: 'Parle-G Biscuits', co2: 1.8, category: 'Snacks' },
    '8901725181116': { name: 'Britannia Good Day', co2: 2.2, category: 'Snacks' },

    // Demo barcodes for easy testing
    '1234567890': { name: 'Demo Beef Steak (200g)', co2: 27.0, category: 'Meat', alternative: 'Tofu Steak', alternativeCo2: 2.0 },
    '0987654321': { name: 'Demo Lamb Chops', co2: 24.0, category: 'Meat', alternative: 'Chicken', alternativeCo2: 6.9 },
    '1111111111': { name: 'Demo Butter (500g)', co2: 9.0, category: 'Dairy', alternative: 'Vegetable Oil', alternativeCo2: 6.0 },
}

const getCO2Level = (co2: number) => {
    if (co2 <= 2) return { level: 'Low', color: 'green', emoji: '🟢' }
    if (co2 <= 6) return { level: 'Medium', color: 'yellow', emoji: '🟡' }
    if (co2 <= 12) return { level: 'High', color: 'orange', emoji: '🟠' }
    return { level: 'Very High', color: 'red', emoji: '🔴' }
}

interface ScanResult {
    barcode: string
    product: typeof PRODUCT_DATABASE[string] | null
}

export default function BarcodeScanner() {
    const { isOpen, onOpen, onClose } = useDisclosure()
    const [isScanning, setIsScanning] = useState(false)
    const [scanResult, setScanResult] = useState<ScanResult | null>(null)
    const [manualBarcode, setManualBarcode] = useState('')
    const videoRef = useRef<HTMLVideoElement>(null)
    const streamRef = useRef<MediaStream | null>(null)
    const toast = useToast()

    const startCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' }
            })
            streamRef.current = stream
            if (videoRef.current) {
                videoRef.current.srcObject = stream
            }
            setIsScanning(true)
        } catch (err) {
            toast({
                title: 'Camera Error',
                description: 'Could not access camera. Use manual entry.',
                status: 'error',
                duration: 3000,
            })
        }
    }

    const stopCamera = () => {
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => track.stop())
            streamRef.current = null
        }
        setIsScanning(false)
    }

    const handleClose = () => {
        stopCamera()
        setScanResult(null)
        setManualBarcode('')
        onClose()
    }

    const lookupBarcode = (barcode: string) => {
        const product = PRODUCT_DATABASE[barcode] || null
        setScanResult({ barcode, product })
        stopCamera()
    }

    const handleManualLookup = () => {
        if (manualBarcode.trim()) {
            lookupBarcode(manualBarcode.trim())
        }
    }

    // Simulate barcode detection (in real app, use a library like @zxing/browser)
    useEffect(() => {
        if (isScanning) {
            const timer = setTimeout(() => {
                // Simulate finding a barcode after 3 seconds
                const barcodes = Object.keys(PRODUCT_DATABASE)
                const randomBarcode = barcodes[Math.floor(Math.random() * barcodes.length)]
                lookupBarcode(randomBarcode)
            }, 3000)

            return () => clearTimeout(timer)
        }
    }, [isScanning])

    return (
        <>
            {/* Scan Button */}
            <Button
                leftIcon={<ScanIcon />}
                colorScheme="emerald"
                size="lg"
                borderRadius="xl"
                boxShadow="lg"
                onClick={onOpen}
                _hover={{ transform: 'translateY(-2px)', boxShadow: 'xl' }}
            >
                Scan Product
            </Button>

            {/* Scanner Modal */}
            <Modal isOpen={isOpen} onClose={handleClose} size="lg" isCentered>
                <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(10px)" />
                <ModalContent borderRadius="2xl" mx={4} overflow="hidden">
                    <ModalHeader bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)" color="white">
                        <HStack>
                            <Box><ScanIcon /></Box>
                            <Text>Barcode Scanner</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton color="white" />

                    <ModalBody p={6}>
                        {!scanResult ? (
                            <VStack spacing={6}>
                                {/* Camera View */}
                                <Box
                                    w="full"
                                    h="250px"
                                    bg="gray.900"
                                    borderRadius="xl"
                                    overflow="hidden"
                                    position="relative"
                                >
                                    {isScanning ? (
                                        <>
                                            <video
                                                ref={videoRef}
                                                autoPlay
                                                playsInline
                                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                            />
                                            {/* Scanner overlay */}
                                            <Box
                                                position="absolute"
                                                top="50%"
                                                left="50%"
                                                transform="translate(-50%, -50%)"
                                                w="70%"
                                                h="60px"
                                                border="3px solid"
                                                borderColor="emerald.400"
                                                borderRadius="lg"
                                            >
                                                <MotionBox
                                                    position="absolute"
                                                    top={0}
                                                    left={0}
                                                    right={0}
                                                    h="3px"
                                                    bg="emerald.400"
                                                    animate={{ top: ['0%', '100%', '0%'] }}
                                                    transition={{ duration: 2, repeat: Infinity }}
                                                />
                                            </Box>
                                            <Badge
                                                position="absolute"
                                                bottom={4}
                                                left="50%"
                                                transform="translateX(-50%)"
                                                colorScheme="green"
                                                fontSize="sm"
                                            >
                                                <Spinner size="xs" mr={2} /> Scanning...
                                            </Badge>
                                        </>
                                    ) : (
                                        <VStack h="full" justify="center" color="gray.400">
                                            <Box><CameraIcon /></Box>
                                            <Text>Camera preview</Text>
                                        </VStack>
                                    )}
                                </Box>

                                {/* Controls */}
                                <HStack w="full" spacing={4}>
                                    <Button
                                        flex={1}
                                        size="lg"
                                        colorScheme={isScanning ? 'red' : 'emerald'}
                                        borderRadius="xl"
                                        onClick={isScanning ? stopCamera : startCamera}
                                    >
                                        {isScanning ? 'Stop' : 'Start Camera'}
                                    </Button>
                                </HStack>

                                {/* Manual entry */}
                                <Box w="full">
                                    <Text fontSize="sm" color="gray.500" mb={2} textAlign="center">
                                        Or enter barcode manually:
                                    </Text>
                                    <HStack>
                                        <Input
                                            placeholder="Enter barcode number"
                                            value={manualBarcode}
                                            onChange={(e) => setManualBarcode(e.target.value)}
                                            borderRadius="xl"
                                        />
                                        <Button
                                            colorScheme="emerald"
                                            borderRadius="xl"
                                            onClick={handleManualLookup}
                                        >
                                            Look up
                                        </Button>
                                    </HStack>
                                    <Text fontSize="xs" color="gray.400" mt={2} textAlign="center">
                                        Try: 1234567890, 8901030865596, 8901063060012
                                    </Text>
                                </Box>
                            </VStack>
                        ) : (
                            <VStack spacing={6}>
                                {scanResult.product ? (
                                    <>
                                        {/* Product found */}
                                        <MotionBox
                                            initial={{ scale: 0.9, opacity: 0 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            w="full"
                                            bg="white"
                                            borderRadius="xl"
                                            p={6}
                                            border="2px solid"
                                            borderColor="gray.100"
                                            boxShadow="lg"
                                        >
                                            <VStack align="start" spacing={4}>
                                                <Badge colorScheme="gray" fontSize="xs">{scanResult.barcode}</Badge>

                                                <Text fontSize="xl" fontWeight="700" color="gray.800">
                                                    {scanResult.product.name}
                                                </Text>

                                                <HStack>
                                                    <Badge colorScheme="purple">{scanResult.product.category}</Badge>
                                                </HStack>

                                                {/* CO2 Rating */}
                                                <Box w="full" bg="gray.50" borderRadius="xl" p={4}>
                                                    <HStack justify="space-between" mb={2}>
                                                        <Text fontWeight="600" color="gray.600">Carbon Footprint</Text>
                                                        <Text fontWeight="800" color={`${getCO2Level(scanResult.product.co2).color}.600`}>
                                                            {getCO2Level(scanResult.product.co2).emoji} {scanResult.product.co2} kg CO₂/kg
                                                        </Text>
                                                    </HStack>
                                                    <Progress
                                                        value={(scanResult.product.co2 / 30) * 100}
                                                        size="lg"
                                                        colorScheme={getCO2Level(scanResult.product.co2).color}
                                                        borderRadius="full"
                                                    />
                                                    <Text fontSize="sm" color="gray.500" mt={2}>
                                                        {getCO2Level(scanResult.product.co2).level} environmental impact
                                                    </Text>
                                                </Box>

                                                {/* Alternative suggestion */}
                                                {scanResult.product.alternative && (
                                                    <MotionBox
                                                        initial={{ y: 10, opacity: 0 }}
                                                        animate={{ y: 0, opacity: 1 }}
                                                        transition={{ delay: 0.3 }}
                                                        w="full"
                                                        bg="emerald.50"
                                                        borderRadius="xl"
                                                        p={4}
                                                        border="1px dashed"
                                                        borderColor="emerald.300"
                                                    >
                                                        <Text fontWeight="600" color="emerald.700" mb={2}>
                                                            💡 Eco-Friendly Alternative
                                                        </Text>
                                                        <HStack justify="space-between">
                                                            <Box>
                                                                <Text fontWeight="700" color="emerald.800">
                                                                    {scanResult.product.alternative}
                                                                </Text>
                                                                <Text fontSize="sm" color="emerald.600">
                                                                    {scanResult.product.alternativeCo2} kg CO₂/kg
                                                                </Text>
                                                            </Box>
                                                            <Badge colorScheme="green" fontSize="md" px={3} py={1}>
                                                                Save {Math.round((1 - scanResult.product.alternativeCo2! / scanResult.product.co2) * 100)}%
                                                            </Badge>
                                                        </HStack>
                                                    </MotionBox>
                                                )}
                                            </VStack>
                                        </MotionBox>

                                        <Button
                                            w="full"
                                            colorScheme="emerald"
                                            size="lg"
                                            borderRadius="xl"
                                            onClick={() => setScanResult(null)}
                                        >
                                            Scan Another Product
                                        </Button>
                                    </>
                                ) : (
                                    /* Product not found */
                                    <VStack py={8} spacing={4}>
                                        <Text fontSize="5xl">🔍</Text>
                                        <Text fontSize="lg" fontWeight="600" color="gray.600">
                                            Product not in database
                                        </Text>
                                        <Text fontSize="sm" color="gray.500" textAlign="center">
                                            Barcode: {scanResult.barcode}
                                        </Text>
                                        <Button
                                            colorScheme="emerald"
                                            borderRadius="xl"
                                            onClick={() => setScanResult(null)}
                                        >
                                            Try Again
                                        </Button>
                                    </VStack>
                                )}
                            </VStack>
                        )}
                    </ModalBody>
                </ModalContent>
            </Modal>
        </>
    )
}
