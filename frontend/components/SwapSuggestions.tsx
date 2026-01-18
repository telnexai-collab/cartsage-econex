'use client'

import { useMemo } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Badge,
    Heading,
    Progress,
    Collapse,
    useDisclosure,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// CO2 data for swap suggestions
const CO2_DATABASE: Record<string, { co2: number; alternatives: string[] }> = {
    // High CO2 items and their alternatives
    'beef': { co2: 27.0, alternatives: ['chicken', 'tofu', 'beans'] },
    'lamb': { co2: 24.0, alternatives: ['chicken', 'fish', 'tofu'] },
    'mutton': { co2: 24.0, alternatives: ['chicken', 'fish', 'paneer'] },
    'cheese': { co2: 13.5, alternatives: ['paneer', 'tofu'] },
    'pork': { co2: 12.1, alternatives: ['chicken', 'fish', 'tofu'] },
    'butter': { co2: 9.0, alternatives: ['oil', 'ghee'] },
    'chocolate': { co2: 19.0, alternatives: ['fruits', 'nuts'] },
    'coffee': { co2: 17.0, alternatives: ['tea', 'green tea'] },

    // Medium CO2 items
    'chicken': { co2: 6.9, alternatives: ['tofu', 'paneer', 'eggs'] },
    'fish': { co2: 5.1, alternatives: ['tofu', 'paneer'] },
    'eggs': { co2: 4.8, alternatives: ['tofu'] },
    'rice': { co2: 4.0, alternatives: ['millets', 'quinoa'] },
    'paneer': { co2: 4.0, alternatives: ['tofu', 'soy chunks'] },
    'milk': { co2: 3.2, alternatives: ['oat milk', 'soy milk', 'almond milk'] },

    // Low CO2 items (no swaps needed)
    'vegetables': { co2: 2.0, alternatives: [] },
    'fruits': { co2: 1.1, alternatives: [] },
    'tofu': { co2: 2.0, alternatives: [] },
    'beans': { co2: 1.9, alternatives: [] },
    'lentils': { co2: 1.9, alternatives: [] },
    'dal': { co2: 1.9, alternatives: [] },
    'bread': { co2: 1.4, alternatives: [] },
    'potatoes': { co2: 0.5, alternatives: [] },
}

// CO2 values for alternatives
const ALTERNATIVE_CO2: Record<string, number> = {
    'chicken': 6.9,
    'fish': 5.1,
    'tofu': 2.0,
    'paneer': 4.0,
    'beans': 1.9,
    'eggs': 4.8,
    'oil': 6.0,
    'ghee': 7.0,
    'fruits': 1.1,
    'nuts': 0.4,
    'tea': 1.5,
    'green tea': 1.2,
    'oat milk': 0.9,
    'soy milk': 1.0,
    'almond milk': 0.7,
    'millets': 1.5,
    'quinoa': 1.8,
    'soy chunks': 2.5,
}

interface OCRItem {
    name: string
    quantity: number
    price: number
}

interface SwapSuggestion {
    originalItem: string
    originalCO2: number
    suggestedItem: string
    suggestedCO2: number
    co2Saved: number
    percentSaved: number
}

// Arrow icon
const ArrowRightIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="5" y1="12" x2="19" y2="12" />
        <polyline points="12 5 19 12 12 19" />
    </svg>
)

const SwapIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="17 1 21 5 17 9" />
        <path d="M3 11V9a4 4 0 0 1 4-4h14" />
        <polyline points="7 23 3 19 7 15" />
        <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
)

const LeafIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

function findItemCategory(itemName: string): string | null {
    const lowerName = itemName.toLowerCase()

    // Direct match
    for (const category of Object.keys(CO2_DATABASE)) {
        if (lowerName.includes(category)) {
            return category
        }
    }

    // Common aliases
    const aliases: Record<string, string> = {
        'misal': 'beans',
        'pav': 'bread',
        'wada': 'potatoes',
        'vada': 'potatoes',
        'dosa': 'rice',
        'idli': 'rice',
        'biryani': 'rice',
        'burger': 'beef',
        'steak': 'beef',
        'bacon': 'pork',
        'ham': 'pork',
        'sausage': 'pork',
        'yogurt': 'milk',
        'curd': 'milk',
        'lassi': 'milk',
        'ghee': 'butter',
        'cream': 'milk',
        'ice cream': 'milk',
        'cake': 'eggs',
        'pastry': 'eggs',
        'omelette': 'eggs',
        'egg': 'eggs',
        'tandoori': 'chicken',
        'tikka': 'chicken',
        'kebab': 'chicken',
        'wings': 'chicken',
        'prawns': 'fish',
        'shrimp': 'fish',
        'salmon': 'fish',
        'tuna': 'fish',
        'mutton': 'mutton',
        'goat': 'mutton',
        'lamb': 'lamb',
    }

    for (const [alias, category] of Object.entries(aliases)) {
        if (lowerName.includes(alias)) {
            return category
        }
    }

    return null
}

interface SwapSuggestionsProps {
    items: OCRItem[]
    onAcceptSwap?: (originalItem: string, newItem: string) => void
}

export default function SwapSuggestions({ items, onAcceptSwap }: SwapSuggestionsProps) {
    const { isOpen, onToggle } = useDisclosure({ defaultIsOpen: true })

    const suggestions = useMemo(() => {
        const swaps: SwapSuggestion[] = []

        for (const item of items) {
            const category = findItemCategory(item.name)
            if (!category) continue

            const data = CO2_DATABASE[category]
            if (!data || data.alternatives.length === 0) continue

            // Only suggest swaps for items with CO2 > 5 kg
            if (data.co2 <= 5) continue

            // Get best alternative (lowest CO2)
            let bestAlt = data.alternatives[0]
            let bestCO2 = ALTERNATIVE_CO2[bestAlt] || 3

            for (const alt of data.alternatives) {
                const altCO2 = ALTERNATIVE_CO2[alt] || 3
                if (altCO2 < bestCO2) {
                    bestAlt = alt
                    bestCO2 = altCO2
                }
            }

            const co2Saved = data.co2 - bestCO2
            const percentSaved = Math.round((co2Saved / data.co2) * 100)

            if (co2Saved > 2) { // Only suggest if saving > 2kg CO2
                swaps.push({
                    originalItem: item.name,
                    originalCO2: data.co2,
                    suggestedItem: bestAlt.charAt(0).toUpperCase() + bestAlt.slice(1),
                    suggestedCO2: bestCO2,
                    co2Saved,
                    percentSaved,
                })
            }
        }

        return swaps.sort((a, b) => b.co2Saved - a.co2Saved)
    }, [items])

    const totalSavings = useMemo(() => {
        return suggestions.reduce((sum, s) => sum + s.co2Saved, 0)
    }, [suggestions])

    if (suggestions.length === 0) {
        return null
    }

    return (
        <MotionBox
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            bg="gradient-to-br from-emerald-50 to-teal-50"
            borderRadius="2xl"
            border="2px solid"
            borderColor="emerald.200"
            overflow="hidden"
            mb={6}
        >
            {/* Header */}
            <Box
                bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                px={5}
                py={4}
                cursor="pointer"
                onClick={onToggle}
            >
                <HStack justify="space-between">
                    <HStack spacing={3}>
                        <Box
                            p={2}
                            bg="whiteAlpha.200"
                            borderRadius="lg"
                            color="white"
                        >
                            <SwapIcon />
                        </Box>
                        <Box>
                            <Heading size="sm" color="white">
                                🌱 AI Swap Suggestions
                            </Heading>
                            <Text fontSize="sm" color="whiteAlpha.800">
                                {suggestions.length} eco-friendly alternatives found
                            </Text>
                        </Box>
                    </HStack>

                    <Badge
                        bg="whiteAlpha.200"
                        color="white"
                        fontSize="md"
                        px={4}
                        py={2}
                        borderRadius="full"
                    >
                        Save {totalSavings.toFixed(1)} kg CO₂
                    </Badge>
                </HStack>
            </Box>

            {/* Swap Cards */}
            <Collapse in={isOpen}>
                <VStack spacing={3} p={4} align="stretch">
                    {suggestions.map((swap, index) => (
                        <MotionBox
                            key={index}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.1 }}
                            bg="white"
                            borderRadius="xl"
                            p={4}
                            boxShadow="sm"
                            border="1px solid"
                            borderColor="gray.100"
                        >
                            <HStack justify="space-between" align="center" flexWrap="wrap" spacing={4}>
                                {/* Original Item */}
                                <Box flex={1} minW="120px">
                                    <Text fontSize="xs" color="gray.500" mb={1}>Current</Text>
                                    <Text fontWeight="600" color="gray.800">{swap.originalItem}</Text>
                                    <HStack mt={1}>
                                        <Badge colorScheme="red" variant="subtle" fontSize="xs">
                                            {swap.originalCO2} kg CO₂
                                        </Badge>
                                    </HStack>
                                </Box>

                                {/* Arrow */}
                                <Box color="emerald.500" px={2}>
                                    <ArrowRightIcon />
                                </Box>

                                {/* Suggested Item */}
                                <Box flex={1} minW="120px">
                                    <Text fontSize="xs" color="gray.500" mb={1}>Swap to</Text>
                                    <Text fontWeight="600" color="emerald.700">{swap.suggestedItem}</Text>
                                    <HStack mt={1}>
                                        <Badge colorScheme="green" variant="subtle" fontSize="xs">
                                            {swap.suggestedCO2} kg CO₂
                                        </Badge>
                                    </HStack>
                                </Box>

                                {/* Savings */}
                                <Box textAlign="center" minW="80px">
                                    <Text fontSize="2xl" fontWeight="800" color="emerald.600">
                                        -{swap.percentSaved}%
                                    </Text>
                                    <Text fontSize="xs" color="gray.500">
                                        {swap.co2Saved.toFixed(1)} kg saved
                                    </Text>
                                </Box>

                                {/* Accept Button */}
                                <Button
                                    size="sm"
                                    colorScheme="emerald"
                                    variant="outline"
                                    borderRadius="full"
                                    onClick={() => onAcceptSwap?.(swap.originalItem, swap.suggestedItem)}
                                >
                                    Accept
                                </Button>
                            </HStack>
                        </MotionBox>
                    ))}

                    {/* Total Impact */}
                    <Box
                        bg="emerald.50"
                        borderRadius="xl"
                        p={4}
                        border="1px dashed"
                        borderColor="emerald.300"
                    >
                        <HStack justify="space-between">
                            <HStack>
                                <Box color="emerald.600"><LeafIcon /></Box>
                                <Text fontWeight="600" color="emerald.700">
                                    Accept all swaps to save:
                                </Text>
                            </HStack>
                            <Text fontSize="xl" fontWeight="800" color="emerald.600">
                                {totalSavings.toFixed(1)} kg CO₂
                            </Text>
                        </HStack>
                        <Progress
                            value={Math.min((totalSavings / 10) * 100, 100)}
                            size="sm"
                            colorScheme="emerald"
                            borderRadius="full"
                            mt={2}
                        />
                        <Text fontSize="xs" color="gray.500" mt={1}>
                            That's equivalent to {(totalSavings * 4).toFixed(0)} km of driving!
                        </Text>
                    </Box>
                </VStack>
            </Collapse>
        </MotionBox>
    )
}
