'use client'

import { useEffect, useState, useRef } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    SimpleGrid,
    Heading,
} from '@chakra-ui/react'
import { motion, useSpring, useTransform, useInView } from 'framer-motion'

const MotionBox = motion.create(Box)

// Animated number counter
function AnimatedCounter({
    value,
    suffix = '',
    prefix = '',
    decimals = 0,
    duration = 2
}: {
    value: number
    suffix?: string
    prefix?: string
    decimals?: number
    duration?: number
}) {
    const ref = useRef(null)
    const isInView = useInView(ref, { once: true })
    const spring = useSpring(0, { duration: duration * 1000 })
    const display = useTransform(spring, (val) =>
        `${prefix}${val.toFixed(decimals)}${suffix}`
    )
    const [displayValue, setDisplayValue] = useState(`${prefix}0${suffix}`)

    useEffect(() => {
        if (isInView) {
            spring.set(value)
        }
    }, [isInView, spring, value])

    useEffect(() => {
        return display.on("change", (latest) => {
            setDisplayValue(latest)
        })
    }, [display])

    return <span ref={ref}>{displayValue}</span>
}

// Impact card with icon and animation
interface ImpactCardProps {
    icon: string
    value: number
    label: string
    subLabel: string
    color: string
    bgGradient: string
    suffix?: string
    decimals?: number
    delay?: number
}

function ImpactCard({
    icon,
    value,
    label,
    subLabel,
    color,
    bgGradient,
    suffix = '',
    decimals = 0,
    delay = 0
}: ImpactCardProps) {
    return (
        <MotionBox
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay }}
            bg="white"
            borderRadius="3xl"
            p={6}
            boxShadow="xl"
            border="1px solid"
            borderColor="gray.100"
            position="relative"
            overflow="hidden"
            _hover={{ transform: 'translateY(-8px)', boxShadow: '2xl' }}
        >
            {/* Background gradient blob */}
            <Box
                position="absolute"
                top="-50%"
                right="-50%"
                w="200px"
                h="200px"
                borderRadius="full"
                bg={bgGradient}
                opacity={0.1}
                filter="blur(40px)"
            />

            <VStack align="start" spacing={3} position="relative">
                {/* Icon */}
                <MotionBox
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.5, delay: delay + 0.2, type: 'spring' }}
                    fontSize="4xl"
                >
                    {icon}
                </MotionBox>

                {/* Value */}
                <Text
                    fontSize="4xl"
                    fontWeight="900"
                    color={color}
                    lineHeight="1"
                    letterSpacing="-1px"
                >
                    <AnimatedCounter value={value} suffix={suffix} decimals={decimals} />
                </Text>

                {/* Label */}
                <Box>
                    <Text fontWeight="700" color="gray.800" fontSize="lg">{label}</Text>
                    <Text fontSize="sm" color="gray.500">{subLabel}</Text>
                </Box>
            </VStack>
        </MotionBox>
    )
}

interface ImpactVisualizationProps {
    co2Saved: number // in kg
    receiptsScanned?: number
    daysActive?: number
}

export default function ImpactVisualization({
    co2Saved,
    receiptsScanned = 0,
    daysActive = 0
}: ImpactVisualizationProps) {
    // Calculate real-world equivalents
    // 1 tree absorbs ~22kg CO2 per year (EPA)
    const treesEquivalent = co2Saved / 22

    // 1 km driving = ~0.21 kg CO2 (average car)
    const kmDrivingAvoided = co2Saved / 0.21

    // 1 hour streaming = ~0.036 kg CO2
    const streamingHours = co2Saved / 0.036

    // 1 flight hour = ~250 kg CO2 (per passenger)
    const flightHours = co2Saved / 250

    // 1 kg beef = 27 kg CO2
    const beefMealsAvoided = co2Saved / 8 // Assuming 300g beef per meal

    return (
        <Box py={8}>
            {/* Header */}
            <MotionBox
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                textAlign="center"
                mb={8}
            >
                <Heading
                    size="xl"
                    bgGradient="linear(to-r, emerald.500, teal.500)"
                    bgClip="text"
                    mb={2}
                >
                    🌍 Your Environmental Impact
                </Heading>
                <Text color="gray.500" fontSize="lg">
                    Every small choice adds up to big change
                </Text>
            </MotionBox>

            {/* Main CO2 display */}
            <MotionBox
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6 }}
                bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
                borderRadius="3xl"
                p={8}
                mb={8}
                textAlign="center"
                boxShadow="0 20px 60px rgba(16, 185, 129, 0.3)"
                position="relative"
                overflow="hidden"
            >
                {/* Animated particles */}
                {[...Array(6)].map((_, i) => (
                    <MotionBox
                        key={i}
                        position="absolute"
                        w="8px"
                        h="8px"
                        borderRadius="full"
                        bg="whiteAlpha.400"
                        initial={{
                            x: Math.random() * 400 - 200,
                            y: 100,
                            opacity: 0
                        }}
                        animate={{
                            y: -100,
                            opacity: [0, 1, 0]
                        }}
                        transition={{
                            duration: 3,
                            repeat: Infinity,
                            delay: i * 0.5,
                            ease: "easeOut"
                        }}
                        left={`${20 + i * 15}%`}
                    />
                ))}

                <VStack spacing={4} position="relative">
                    <Text color="whiteAlpha.800" fontSize="lg" fontWeight="500">
                        Total CO₂ Saved
                    </Text>
                    <Text
                        fontSize={{ base: '5xl', md: '7xl' }}
                        fontWeight="900"
                        color="white"
                        letterSpacing="-2px"
                        textShadow="0 4px 20px rgba(0,0,0,0.2)"
                    >
                        <AnimatedCounter value={co2Saved} suffix=" kg" decimals={1} />
                    </Text>
                    <HStack spacing={6} color="whiteAlpha.900">
                        <Text fontSize="sm">📸 {receiptsScanned} receipts</Text>
                        <Text fontSize="sm">🔥 {daysActive} day streak</Text>
                    </HStack>
                </VStack>
            </MotionBox>

            {/* Equivalents grid */}
            <SimpleGrid columns={{ base: 1, md: 2, lg: 3 }} spacing={6}>
                <ImpactCard
                    icon="🌳"
                    value={treesEquivalent}
                    label="Trees Planted"
                    subLabel="1 tree absorbs 22kg CO₂/year"
                    color="green.600"
                    bgGradient="linear(to-br, green.400, emerald.500)"
                    decimals={1}
                    delay={0.1}
                />

                <ImpactCard
                    icon="🚗"
                    value={kmDrivingAvoided}
                    label="Km Driving Avoided"
                    subLabel="Based on average car emissions"
                    color="blue.600"
                    bgGradient="linear(to-br, blue.400, cyan.500)"
                    decimals={0}
                    suffix=" km"
                    delay={0.2}
                />

                <ImpactCard
                    icon="📺"
                    value={streamingHours}
                    label="Hours of Streaming"
                    subLabel="Netflix/YouTube equivalent"
                    color="purple.600"
                    bgGradient="linear(to-br, purple.400, pink.500)"
                    decimals={0}
                    suffix=" hrs"
                    delay={0.3}
                />

                <ImpactCard
                    icon="🍔"
                    value={beefMealsAvoided}
                    label="Beef Meals Swapped"
                    subLabel="To plant-based alternatives"
                    color="orange.600"
                    bgGradient="linear(to-br, orange.400, red.400)"
                    decimals={0}
                    delay={0.4}
                />

                <ImpactCard
                    icon="✈️"
                    value={flightHours * 60}
                    label="Minutes of Flying"
                    subLabel="Passenger flight equivalent"
                    color="indigo.600"
                    bgGradient="linear(to-br, indigo.400, violet.500)"
                    decimals={0}
                    suffix=" min"
                    delay={0.5}
                />

                <ImpactCard
                    icon="⚡"
                    value={co2Saved * 2.5}
                    label="Eco Points Earned"
                    subLabel="Redeem for rewards!"
                    color="yellow.600"
                    bgGradient="linear(to-br, yellow.400, orange.400)"
                    decimals={0}
                    delay={0.6}
                />
            </SimpleGrid>

            {/* Motivational message */}
            <MotionBox
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 1 }}
                textAlign="center"
                mt={8}
                p={6}
                bg="emerald.50"
                borderRadius="2xl"
                border="1px dashed"
                borderColor="emerald.300"
            >
                <Text fontSize="lg" color="emerald.700" fontWeight="600">
                    🎉 Amazing! You're in the <Text as="span" fontWeight="800">top 15%</Text> of eco-conscious shoppers!
                </Text>
                <Text fontSize="sm" color="emerald.600" mt={1}>
                    Keep going to unlock more achievements
                </Text>
            </MotionBox>
        </Box>
    )
}
