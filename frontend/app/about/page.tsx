'use client'

import {
    Box,
    Container,
    Grid,
    GridItem,
    Heading,
    Text,
    VStack,
    HStack,
    SimpleGrid,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const LeafIcon = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const ScanIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
    </svg>
)

const AnalyzeIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
)

const OptimizeIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
)

const GlobeIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="2" y1="12" x2="22" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
    </svg>
)

const HeartIcon = () => (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
)

const CheckIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
    </svg>
)

const features = [
    {
        icon: ScanIcon,
        title: 'Smart Receipt Scanning',
        description: 'Upload your grocery receipts and our AI instantly extracts every item, quantity, and price.',
    },
    {
        icon: AnalyzeIcon,
        title: 'Carbon Footprint Analysis',
        description: 'See the environmental impact of each item with accurate CO₂ emissions data from verified sources.',
    },
    {
        icon: OptimizeIcon,
        title: 'Eco-Friendly Alternatives',
        description: 'Get personalized suggestions for lower-carbon alternatives that match your preferences and budget.',
    },
    {
        icon: GlobeIcon,
        title: 'Track Your Impact',
        description: 'Monitor your progress over time and see how your choices contribute to a healthier planet.',
    },
]

const stats = [
    { value: '2.5 tons', label: 'Average annual grocery CO₂ per household' },
    { value: '40%', label: 'Potential reduction with smart choices' },
    { value: '15%', label: 'Of global emissions from food systems' },
]

const values = [
    'Transparency in carbon data',
    'Empowering informed choices',
    'Making sustainability accessible',
    'Privacy-first approach',
    'Continuous improvement',
    'Community-driven insights',
]

export default function AboutPage() {
    return (
        <Box minH="100vh">
            {/* Hero Section */}
            <Box bg="linear-gradient(180deg, #ecfdf5 0%, #d1fae5 50%, white 100%)" py={{ base: 16, lg: 24 }}>
                <Container maxW="7xl" px={{ base: 4, md: 8 }}>
                    <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={12} alignItems="center">
                        <MotionBox
                            initial={{ opacity: 0, x: -30 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.6 }}
                        >
                            <Box
                                w={24}
                                h={24}
                                borderRadius="2xl"
                                bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                display="flex"
                                alignItems="center"
                                justifyContent="center"
                                color="white"
                                mb={8}
                                boxShadow="0 12px 40px rgba(16, 185, 129, 0.4)"
                            >
                                <LeafIcon />
                            </Box>

                            <Heading
                                fontSize={{ base: '3xl', lg: '5xl' }}
                                fontWeight="800"
                                lineHeight="1.1"
                                mb={6}
                            >
                                Making Sustainable
                                <br />
                                <Text as="span" className="gradient-text">
                                    Shopping Simple
                                </Text>
                            </Heading>

                            <Text color="gray.600" fontSize={{ base: 'lg', lg: 'xl' }} lineHeight="1.8" mb={8}>
                                CartSage empowers you to understand and reduce the carbon footprint of your grocery shopping.
                                Every receipt tells a story — we help you make that story greener.
                            </Text>
                        </MotionBox>

                        <MotionBox
                            initial={{ opacity: 0, x: 30 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                        >
                            <Box
                                bg="white"
                                borderRadius="3xl"
                                p={8}
                                boxShadow="0 20px 60px rgba(0, 0, 0, 0.08)"
                            >
                                <VStack spacing={6}>
                                    {stats.map((stat, index) => (
                                        <Box key={index} textAlign="center" w="full" p={4} bg="gray.50" borderRadius="xl">
                                            <Text
                                                fontSize="3xl"
                                                fontWeight="700"
                                                bgGradient="linear(to-r, teal.600, emerald.500)"
                                                bgClip="text"
                                            >
                                                {stat.value}
                                            </Text>
                                            <Text color="gray.600" fontSize="sm" mt={1}>
                                                {stat.label}
                                            </Text>
                                        </Box>
                                    ))}
                                </VStack>
                            </Box>
                        </MotionBox>
                    </Grid>
                </Container>
            </Box>

            {/* How It Works Section */}
            <Box py={{ base: 16, lg: 24 }} bg="white">
                <Container maxW="7xl" px={{ base: 4, md: 8 }}>
                    <MotionBox
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5 }}
                        textAlign="center"
                        mb={16}
                    >
                        <Heading fontSize={{ base: '2xl', lg: '4xl' }} fontWeight="700" mb={4}>
                            How CartSage Works
                        </Heading>
                        <Text color="gray.500" fontSize="lg" maxW="2xl" mx="auto">
                            From receipt to insight in seconds. Here's how we help you make eco-friendly choices.
                        </Text>
                    </MotionBox>

                    <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={8}>
                        {features.map((feature, index) => (
                            <MotionBox
                                key={feature.title}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.5, delay: index * 0.1 }}
                            >
                                <Box
                                    bg="gray.50"
                                    borderRadius="2xl"
                                    p={6}
                                    h="full"
                                    _hover={{
                                        transform: 'translateY(-4px)',
                                        boxShadow: '0 12px 40px rgba(0, 0, 0, 0.08)',
                                        bg: 'white'
                                    }}
                                    transition="all 0.3s"
                                >
                                    <Box
                                        w={14}
                                        h={14}
                                        borderRadius="xl"
                                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        color="white"
                                        mb={4}
                                    >
                                        <feature.icon />
                                    </Box>
                                    <Heading size="md" mb={3} fontWeight="600">
                                        {feature.title}
                                    </Heading>
                                    <Text color="gray.600" fontSize="sm" lineHeight="1.7">
                                        {feature.description}
                                    </Text>
                                </Box>
                            </MotionBox>
                        ))}
                    </SimpleGrid>
                </Container>
            </Box>

            {/* Our Mission Section */}
            <Box py={{ base: 16, lg: 24 }} bg="gray.50">
                <Container maxW="7xl" px={{ base: 4, md: 8 }}>
                    <Grid templateColumns={{ base: '1fr', lg: '1fr 1fr' }} gap={12} alignItems="center">
                        <MotionBox
                            initial={{ opacity: 0, x: -30 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.5 }}
                        >
                            <HStack mb={4}>
                                <Box color="emerald.500">
                                    <HeartIcon />
                                </Box>
                                <Text color="emerald.600" fontWeight="600" fontSize="sm" textTransform="uppercase">
                                    Our Mission
                                </Text>
                            </HStack>
                            <Heading fontSize={{ base: '2xl', lg: '4xl' }} fontWeight="700" mb={6}>
                                A Future Where Every Choice Matters
                            </Heading>
                            <Text color="gray.600" fontSize="lg" lineHeight="1.8" mb={6}>
                                We believe that small, informed decisions can lead to massive positive change.
                                CartSage was born from a simple idea: what if you could see the environmental
                                impact of your grocery cart before you check out?
                            </Text>
                            <Text color="gray.600" fontSize="lg" lineHeight="1.8">
                                Our mission is to make sustainable shopping effortless. By providing transparent
                                carbon data and actionable alternatives, we empower millions of shoppers to
                                reduce their environmental footprint — one receipt at a time.
                            </Text>
                        </MotionBox>

                        <MotionBox
                            initial={{ opacity: 0, x: 30 }}
                            whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.5, delay: 0.2 }}
                        >
                            <Box
                                bg="white"
                                borderRadius="2xl"
                                p={8}
                                boxShadow="0 10px 40px rgba(0, 0, 0, 0.05)"
                            >
                                <Heading size="md" mb={6} fontWeight="600">
                                    Our Values
                                </Heading>
                                <VStack spacing={4} align="stretch">
                                    {values.map((value, index) => (
                                        <HStack key={index} spacing={4}>
                                            <Box
                                                w={8}
                                                h={8}
                                                borderRadius="full"
                                                bg="emerald.50"
                                                display="flex"
                                                alignItems="center"
                                                justifyContent="center"
                                                color="emerald.500"
                                                flexShrink={0}
                                            >
                                                <CheckIcon />
                                            </Box>
                                            <Text color="gray.700" fontWeight="500">
                                                {value}
                                            </Text>
                                        </HStack>
                                    ))}
                                </VStack>
                            </Box>
                        </MotionBox>
                    </Grid>
                </Container>
            </Box>

            {/* Impact Section */}
            <Box py={{ base: 16, lg: 24 }} bg="linear-gradient(180deg, white 0%, #ecfdf5 100%)">
                <Container maxW="4xl" px={{ base: 4, md: 8 }} textAlign="center">
                    <MotionBox
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.5 }}
                    >
                        <Heading fontSize={{ base: '2xl', lg: '4xl' }} fontWeight="700" mb={6}>
                            Together, We Can Make a Difference
                        </Heading>
                        <Text color="gray.600" fontSize="lg" lineHeight="1.8" mb={8}>
                            Every grocery trip is an opportunity. With CartSage, you're not just tracking
                            receipts — you're joining a movement of conscious consumers who believe that
                            everyday choices can shape a sustainable future.
                        </Text>
                        <Text color="gray.500" fontSize="md">
                            Start your journey today. Scan your first receipt and see the impact you can make.
                        </Text>
                    </MotionBox>
                </Container>
            </Box>
        </Box>
    )
}
