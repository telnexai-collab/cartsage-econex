'use client'

import { useState, useEffect, useMemo } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Badge,
    Button,
    SimpleGrid,
    Heading,
    Spinner,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'
import { supabase } from '@/lib/supabase/client'

const MotionBox = motion.create(Box)

interface Receipt {
    id: string
    total_co2: number
    items_json: Array<{ name: string; quantity: number; price: number }>
    created_at: string
}

interface CO2DataRow {
    category_id: string
    name: string
    co2_per_kg: number
    diet_tags: string[]
}

interface Insight {
    id: string
    type: 'warning' | 'achievement' | 'tip' | 'comparison'
    icon: string
    title: string
    description: string
    saving?: number
}

interface SmartInsightsProps {
    receipts: Receipt[]
}

// Fallback CO2 data if Supabase fetch fails (research-backed values)
const FALLBACK_CO2_DATA: Record<string, number> = {
    beef: 27.0, lamb: 24.0, cheese: 13.5, pork: 12.1, butter: 9.0, chocolate: 19.0, coffee: 17.0,
    chicken: 6.9, poultry: 6.9, fish: 5.1, eggs: 4.8, rice: 4.0, milk: 3.2,
    vegetables: 2.0, tofu: 2.0, beans: 1.9, bread: 1.4, fruits: 1.1, potatoes: 0.5
}

export default function SmartInsights({ receipts }: SmartInsightsProps) {
    const [showAll, setShowAll] = useState(false)
    const [co2Data, setCo2Data] = useState<Record<string, number>>({})
    const [loading, setLoading] = useState(true)

    // Fetch CO2 data from Supabase on mount
    useEffect(() => {
        fetchCO2Data()
    }, [])

    const fetchCO2Data = async () => {
        try {
            const { data, error } = await supabase
                .from('co2_data')
                .select('category_id, name, co2_per_kg, diet_tags')

            if (error) {
                console.error('Error fetching CO2 data:', error)
                setCo2Data(FALLBACK_CO2_DATA)
            } else if (data) {
                // Build lookup map from database
                const co2Map: Record<string, number> = {}
                data.forEach((row: CO2DataRow) => {
                    co2Map[row.category_id] = row.co2_per_kg
                    // Also add lowercase name for matching
                    co2Map[row.name.toLowerCase()] = row.co2_per_kg
                })
                setCo2Data(co2Map)
            }
        } catch (err) {
            console.error('CO2 data fetch error:', err)
            setCo2Data(FALLBACK_CO2_DATA)
        } finally {
            setLoading(false)
        }
    }

    // Fetch national averages dynamically (calculated from co2_data)
    const nationalAverages = useMemo(() => {
        if (Object.keys(co2Data).length === 0) {
            // Default values from TERI/Our World in Data research
            return { meatCo2PerMonth: 8.5, dairyCo2PerMonth: 5.2, totalMonthly: 58 }
        }

        // Calculate averages from actual data
        const meatItems = ['beef', 'lamb', 'pork', 'poultry', 'chicken', 'fish']
        const dairyItems = ['milk', 'cheese', 'butter', 'yogurt']

        const meatAvg = meatItems.reduce((sum, item) => sum + (co2Data[item] || 0), 0) / meatItems.length
        const dairyAvg = dairyItems.reduce((sum, item) => sum + (co2Data[item] || 0), 0) / dairyItems.length

        // Typical monthly consumption (kg) * CO2/kg
        return {
            meatCo2PerMonth: meatAvg * 1.5, // ~1.5kg meat per week average
            dairyCo2PerMonth: dairyAvg * 2, // ~2kg dairy per week
            totalMonthly: 58 // From TERI research for Indian households
        }
    }, [co2Data])

    // Generate insights from real receipt data
    const insights = useMemo(() => {
        if (!receipts || receipts.length === 0 || Object.keys(co2Data).length === 0) {
            return []
        }

        const result: Insight[] = []
        const itemCounts: Record<string, number> = {}
        let totalCo2 = 0
        let meatCo2 = 0
        let dairyCo2 = 0

        // Analyze all receipts
        receipts.forEach(receipt => {
            totalCo2 += receipt.total_co2 || 0

            receipt.items_json?.forEach(item => {
                const itemName = item.name.toLowerCase()
                itemCounts[itemName] = (itemCounts[itemName] || 0) + item.quantity

                // Match items to CO2 categories
                Object.entries(co2Data).forEach(([category, co2Value]) => {
                    if (itemName.includes(category)) {
                        const itemCo2 = co2Value * item.quantity

                        // Categorize by type
                        const meatCategories = ['beef', 'lamb', 'mutton', 'pork', 'chicken', 'poultry', 'fish', 'seafood']
                        const dairyCategories = ['milk', 'cheese', 'paneer', 'butter', 'yogurt', 'curd', 'cream']

                        if (meatCategories.some(m => category.includes(m) || itemName.includes(m))) {
                            meatCo2 += itemCo2
                        }
                        if (dairyCategories.some(d => category.includes(d) || itemName.includes(d))) {
                            dairyCo2 += itemCo2
                        }
                    }
                })
            })
        })

        // Generate dynamic insights based on analysis

        // 1. High meat consumption warning
        if (meatCo2 > nationalAverages.meatCo2PerMonth * 1.5) {
            const percentAbove = ((meatCo2 / nationalAverages.meatCo2PerMonth - 1) * 100).toFixed(0)
            result.push({
                id: 'meat-high',
                type: 'warning',
                icon: '🥩',
                title: 'High Meat Consumption',
                description: `Your meat CO₂ (${meatCo2.toFixed(1)}kg) is ${percentAbove}% above average. Try plant-based alternatives!`,
                saving: meatCo2 * 0.5
            })
        }

        // 2. High dairy consumption
        if (dairyCo2 > nationalAverages.dairyCo2PerMonth * 1.3) {
            result.push({
                id: 'dairy-high',
                type: 'warning',
                icon: '🧀',
                title: 'Dairy Impact Alert',
                description: `Your dairy footprint (${dairyCo2.toFixed(1)}kg) is high. Consider oat or almond milk.`,
                saving: dairyCo2 * 0.3
            })
        }

        // 3. Plant-based achievement
        const plantItems = Object.entries(itemCounts).filter(([name]) =>
            ['vegetable', 'fruit', 'dal', 'lentil', 'beans', 'tofu', 'paneer', 'soy'].some(v => name.includes(v))
        )
        if (plantItems.length >= 3) {
            result.push({
                id: 'plant-achievement',
                type: 'achievement',
                icon: '🌱',
                title: 'Plant Power!',
                description: `${plantItems.length} plant-based items found! You're making eco-friendly choices.`
            })
        }

        // 4. Comparison to national average
        const avgMonthly = totalCo2 / Math.max(receipts.length / 4, 1)
        const comparisonPercent = ((nationalAverages.totalMonthly - avgMonthly) / nationalAverages.totalMonthly * 100)

        if (comparisonPercent > 0) {
            result.push({
                id: 'below-average',
                type: 'achievement',
                icon: '🏆',
                title: 'Below Average!',
                description: `You're ${comparisonPercent.toFixed(0)}% better than the average Indian household!`
            })
        } else if (comparisonPercent < -20) {
            result.push({
                id: 'above-average',
                type: 'comparison',
                icon: '📊',
                title: 'Room to Improve',
                description: `Your footprint is ${Math.abs(comparisonPercent).toFixed(0)}% above average. Small swaps help!`
            })
        }

        // 5. Dynamic swap suggestions based on what user actually bought
        const swapSuggestions = [
            { from: 'milk', to: 'oat_milk', fromCo2: co2Data['milk'], toCo2: co2Data['oat_milk'] || 0.9 },
            { from: 'rice', to: 'millets', fromCo2: co2Data['rice'], toCo2: 1.5 },
            { from: 'beef', to: 'chicken', fromCo2: co2Data['beef'], toCo2: co2Data['poultry'] || co2Data['chicken'] },
            { from: 'cheese', to: 'paneer', fromCo2: co2Data['cheese'], toCo2: 4.0 },
            { from: 'butter', to: 'oil', fromCo2: co2Data['butter'], toCo2: co2Data['oil'] || 6.0 },
        ]

        swapSuggestions.forEach(swap => {
            if (swap.fromCo2 && swap.toCo2) {
                const hasPurchased = Object.keys(itemCounts).some(name => name.includes(swap.from))
                if (hasPurchased) {
                    const saving = swap.fromCo2 - swap.toCo2
                    if (saving > 1) {
                        result.push({
                            id: `swap-${swap.from}`,
                            type: 'tip',
                            icon: '💡',
                            title: `Swap ${swap.from} → ${swap.to}`,
                            description: `Save ${saving.toFixed(1)} kg CO₂ per kg by switching!`,
                            saving
                        })
                    }
                }
            }
        })

        // 6. Streak/consistency achievement
        if (receipts.length >= 5) {
            result.push({
                id: 'consistency',
                type: 'achievement',
                icon: '🔥',
                title: 'Tracking Champion!',
                description: `${receipts.length} receipts tracked! Consistency is key to reducing footprint.`
            })
        }

        return result
    }, [receipts, co2Data, nationalAverages])

    const displayInsights = showAll ? insights : insights.slice(0, 4)

    if (loading) {
        return (
            <Box bg="white" borderRadius="2xl" p={6} boxShadow="lg" minH="200px" display="flex" alignItems="center" justifyContent="center">
                <VStack>
                    <Spinner color="purple.500" />
                    <Text fontSize="sm" color="gray.500">Analyzing your shopping patterns...</Text>
                </VStack>
            </Box>
        )
    }

    if (insights.length === 0) {
        return (
            <MotionBox
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                bg="white"
                borderRadius="2xl"
                p={6}
                boxShadow="lg"
            >
                <VStack spacing={4} py={8}>
                    <Text fontSize="4xl">🔍</Text>
                    <Heading size="md" color="gray.700">AI Insights Coming Soon</Heading>
                    <Text color="gray.500" textAlign="center" maxW="300px">
                        Scan more receipts to get personalized eco-insights based on your shopping patterns!
                    </Text>
                </VStack>
            </MotionBox>
        )
    }

    const getTypeStyle = (type: string) => {
        switch (type) {
            case 'warning': return { bg: 'orange.50', border: 'orange.200', badge: 'orange' }
            case 'achievement': return { bg: 'green.50', border: 'green.200', badge: 'green' }
            case 'tip': return { bg: 'blue.50', border: 'blue.200', badge: 'blue' }
            default: return { bg: 'purple.50', border: 'purple.200', badge: 'purple' }
        }
    }

    return (
        <MotionBox
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            bg="white"
            borderRadius="2xl"
            p={6}
            boxShadow="lg"
        >
            {/* Header */}
            <HStack justify="space-between" mb={6}>
                <HStack>
                    <Text fontSize="xl">🧠</Text>
                    <Heading size="md" color="gray.800">AI Smart Insights</Heading>
                    <Badge colorScheme="purple" borderRadius="full" fontSize="xs">
                        {insights.length} insights
                    </Badge>
                </HStack>
                <Badge colorScheme="green" variant="subtle" borderRadius="full">
                    Real-time analysis
                </Badge>
            </HStack>

            {/* Insights Grid */}
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                {displayInsights.map((insight, index) => {
                    const style = getTypeStyle(insight.type)
                    return (
                        <MotionBox
                            key={insight.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            bg={style.bg}
                            borderRadius="xl"
                            p={4}
                            border="1px solid"
                            borderColor={style.border}
                            _hover={{ transform: 'translateY(-2px)', boxShadow: 'md' }}
                            cursor="pointer"
                        >
                            <HStack align="start" spacing={3}>
                                <Text fontSize="2xl">{insight.icon}</Text>
                                <Box flex={1}>
                                    <HStack mb={1}>
                                        <Text fontWeight="700" color="gray.800">{insight.title}</Text>
                                        <Badge colorScheme={style.badge} fontSize="xs" borderRadius="full">
                                            {insight.type}
                                        </Badge>
                                    </HStack>
                                    <Text fontSize="sm" color="gray.600">{insight.description}</Text>
                                    {insight.saving && (
                                        <Badge mt={2} colorScheme="green" variant="subtle" borderRadius="full">
                                            💚 Save {insight.saving.toFixed(1)} kg CO₂
                                        </Badge>
                                    )}
                                </Box>
                            </HStack>
                        </MotionBox>
                    )
                })}
            </SimpleGrid>

            {/* Show More Button */}
            {insights.length > 4 && (
                <Button
                    w="full"
                    mt={4}
                    variant="ghost"
                    colorScheme="purple"
                    onClick={() => setShowAll(!showAll)}
                >
                    {showAll ? 'Show Less' : `Show All ${insights.length} Insights`}
                </Button>
            )}

            {/* Data Source Attribution */}
            <Text fontSize="xs" color="gray.400" mt={4} textAlign="center">
                CO₂ data from Our World in Data • Analysis based on your {receipts.length} receipts
            </Text>
        </MotionBox>
    )
}
