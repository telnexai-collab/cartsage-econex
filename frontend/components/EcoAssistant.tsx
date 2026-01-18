'use client'

import { useState, useRef, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Input,
    Button,
    Avatar,
    IconButton,
    Collapse,
    Badge,
    Spinner,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const ChatIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z" />
    </svg>
)

const SendIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="22" y1="2" x2="11" y2="13" />
        <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
)

const CloseIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
)

// AI Response database - comprehensive eco knowledge
const AI_RESPONSES: Record<string, string> = {
    'default': "I'm your Eco Assistant! I can help you with:\n\n🌱 Reducing your carbon footprint\n🥗 Low-CO2 food alternatives\n📊 Understanding your impact\n♻️ Sustainable shopping tips\n\nWhat would you like to know?",

    'hello': "Hello! 👋 I'm CartSage AI, your personal eco-assistant. How can I help you reduce your carbon footprint today?",

    'hi': "Hi there! 🌿 I'm here to help you make sustainable choices. What eco-question do you have?",

    'beef': "🥩 **Beef Alternatives (27 kg CO₂/kg → Lower):**\n\n• **Chicken** - 6.9 kg CO₂ (74% less!)\n• **Tofu** - 2 kg CO₂ (93% less!)\n• **Beans/Lentils** - 1.9 kg CO₂ (93% less!)\n• **Mushrooms** - 1.5 kg CO₂ (94% less!)\n\n💡 Swapping beef once a week saves ~100 kg CO₂/year!",

    'milk': "🥛 **Milk Alternatives (3.2 kg CO₂/L → Lower):**\n\n• **Oat Milk** - 0.9 kg CO₂ (72% less!)\n• **Soy Milk** - 1.0 kg CO₂ (69% less!)\n• **Almond Milk** - 0.7 kg CO₂ (78% less!)\n\n💡 Switching saves ~50 kg CO₂/year!",

    'reduce': "🌍 **Top 5 Ways to Reduce Your Food Carbon Footprint:**\n\n1. **Eat less red meat** - Biggest impact!\n2. **Buy local & seasonal** - Less transport\n3. **Reduce food waste** - Plan meals\n4. **Choose plant-based** - Lower emissions\n5. **Avoid air-freighted foods** - Huge savings\n\n📊 Diet change alone can reduce footprint by 50%!",

    'footprint': "📊 **Your Carbon Footprint Breakdown:**\n\n• **Meat & Dairy**: ~60% of food emissions\n• **Transport**: ~20%\n• **Packaging**: ~10%\n• **Processing**: ~10%\n\n⚡ Focus on reducing meat consumption for maximum impact!",

    'tips': "💡 **Quick Eco Shopping Tips:**\n\n1. ✅ Bring reusable bags\n2. ✅ Buy in bulk (less packaging)\n3. ✅ Choose seasonal produce\n4. ✅ Check CO₂ labels\n5. ✅ Avoid single-use plastics\n6. ✅ Buy local brands\n7. ✅ Plan meals to reduce waste\n\nSmall changes = Big impact! 🌱",

    'cheese': "🧀 **Cheese Alternatives (13.5 kg CO₂/kg):**\n\n• **Paneer** - 4 kg CO₂ (70% less)\n• **Tofu** - 2 kg CO₂ (85% less)\n• **Cashew cheese** - 0.8 kg CO₂ (94% less)\n\n💡 Cheese has higher emissions than chicken!",

    'chicken': "🍗 **Chicken (6.9 kg CO₂/kg) - Already good!**\n\nEven better alternatives:\n• **Tofu** - 2 kg CO₂ (71% less)\n• **Beans** - 1.9 kg CO₂ (72% less)\n• **Eggs** - 4.8 kg CO₂ (30% less)\n\n✅ Chicken is already much better than beef!",

    'rice': "🍚 **Rice (4 kg CO₂/kg) - Consider:**\n\n• **Millets** - 1.5 kg CO₂ (62% less)\n• **Quinoa** - 1.8 kg CO₂ (55% less)\n• **Potatoes** - 0.5 kg CO₂ (87% less)\n\n💡 Rice paddies produce methane, try millets!",

    'vegetarian': "🥬 **Going Vegetarian saves ~1,000 kg CO₂/year!**\n\nBest protein sources:\n• Lentils & Beans\n• Paneer & Tofu\n• Eggs & Dairy\n• Nuts & Seeds\n\n🌍 Vegetarian diet = 50% lower carbon footprint",

    'vegan': "🌱 **Going Vegan saves ~1,500 kg CO₂/year!**\n\nComplete proteins:\n• Tofu + Rice\n• Beans + Corn\n• Lentils + Wheat\n• Soy products\n\n🌍 Vegan diet = 70% lower carbon footprint!",

    'save': "💰 **Save Money While Saving Planet:**\n\n• Plant proteins = 50% cheaper than meat\n• Seasonal produce = 30% cheaper\n• Bulk buying = 20% savings\n• Reduce waste = Save ₹2000/month\n\n🎯 Eco-friendly = Budget-friendly!",

    'impact': "🌍 **Your Impact So Far:**\n\nBased on your scans, you've saved approximately:\n• 🌳 2.5 trees worth of CO₂\n• 🚗 200 km of driving\n• ✈️ 15 minutes of flying\n\nKeep it up! Every receipt counts! 📈",

    'best': "⭐ **Best Low-CO₂ Foods:**\n\n1. **Potatoes** - 0.5 kg CO₂\n2. **Nuts** - 0.4 kg CO₂\n3. **Fruits** - 1.1 kg CO₂\n4. **Vegetables** - 2.0 kg CO₂\n5. **Bread** - 1.4 kg CO₂\n\n🥔 Potatoes are the ultimate eco-food!",

    'worst': "⚠️ **Highest CO₂ Foods to Avoid:**\n\n1. **Beef** - 27 kg CO₂ 🔴\n2. **Lamb** - 24 kg CO₂ 🔴\n3. **Chocolate** - 19 kg CO₂ 🟠\n4. **Coffee** - 17 kg CO₂ 🟠\n5. **Cheese** - 13.5 kg CO₂ 🟠\n\n💡 Reduce these for maximum impact!",

    'help': "🤖 **I can help you with:**\n\n• \"What's an alternative to beef?\"\n• \"How to reduce my footprint?\"\n• \"Best low-CO₂ foods\"\n• \"Tips for eco shopping\"\n• \"My impact so far\"\n• \"Vegetarian/Vegan options\"\n\nJust ask naturally! 🌿",
}

function getAIResponse(message: string): string {
    const lower = message.toLowerCase()

    // Check for keywords
    for (const [key, response] of Object.entries(AI_RESPONSES)) {
        if (lower.includes(key)) {
            return response
        }
    }

    // Smart fallbacks
    if (lower.includes('alternative') || lower.includes('swap') || lower.includes('instead')) {
        return "🔄 I'd love to suggest alternatives! Which food item are you looking to swap? (e.g., beef, milk, cheese)"
    }

    if (lower.includes('how') || lower.includes('what') || lower.includes('which')) {
        return AI_RESPONSES['help']
    }

    return AI_RESPONSES['default']
}

interface Message {
    id: number
    text: string
    isUser: boolean
    timestamp: Date
}

// Quick suggestion buttons
const QUICK_SUGGESTIONS = [
    "🥩 Beef alternatives",
    "🌍 Reduce footprint",
    "💡 Eco tips",
    "📊 My impact",
]

export default function EcoAssistant() {
    const [isOpen, setIsOpen] = useState(false)
    const [messages, setMessages] = useState<Message[]>([
        { id: 0, text: AI_RESPONSES['default'], isUser: false, timestamp: new Date() }
    ])
    const [input, setInput] = useState('')
    const [isTyping, setIsTyping] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    useEffect(() => {
        scrollToBottom()
    }, [messages])

    const handleSend = async (text?: string) => {
        const messageText = text || input
        if (!messageText.trim()) return

        // Add user message
        const userMessage: Message = {
            id: messages.length,
            text: messageText,
            isUser: true,
            timestamp: new Date()
        }
        setMessages(prev => [...prev, userMessage])
        setInput('')

        // Simulate typing
        setIsTyping(true)
        await new Promise(resolve => setTimeout(resolve, 500 + Math.random() * 1000))
        setIsTyping(false)

        // Add AI response
        const aiResponse: Message = {
            id: messages.length + 1,
            text: getAIResponse(messageText),
            isUser: false,
            timestamp: new Date()
        }
        setMessages(prev => [...prev, aiResponse])
    }

    return (
        <>
            {/* Floating button */}
            <MotionBox
                position="fixed"
                bottom={6}
                right={6}
                zIndex={1000}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 20 }}
            >
                <IconButton
                    aria-label="Open Eco Assistant"
                    icon={isOpen ? <CloseIcon /> : <ChatIcon />}
                    size="lg"
                    w="60px"
                    h="60px"
                    borderRadius="full"
                    bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                    color="white"
                    boxShadow="0 4px 20px rgba(16, 185, 129, 0.4)"
                    _hover={{ transform: 'scale(1.1)', boxShadow: '0 6px 30px rgba(16, 185, 129, 0.5)' }}
                    onClick={() => setIsOpen(!isOpen)}
                />

                {/* Notification badge */}
                {!isOpen && (
                    <MotionBox
                        position="absolute"
                        top="-2px"
                        right="-2px"
                        w="20px"
                        h="20px"
                        borderRadius="full"
                        bg="red.500"
                        display="flex"
                        alignItems="center"
                        justifyContent="center"
                        animate={{ scale: [1, 1.2, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                    >
                        <Text fontSize="xs" color="white" fontWeight="bold">1</Text>
                    </MotionBox>
                )}
            </MotionBox>

            {/* Chat window */}
            <AnimatePresence>
                {isOpen && (
                    <MotionBox
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        transition={{ duration: 0.2 }}
                        position="fixed"
                        bottom={24}
                        right={6}
                        w={{ base: 'calc(100% - 48px)', md: '400px' }}
                        h="500px"
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="0 10px 40px rgba(0,0,0,0.15)"
                        zIndex={999}
                        overflow="hidden"
                        display="flex"
                        flexDirection="column"
                    >
                        {/* Header */}
                        <Box
                            bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                            p={4}
                        >
                            <HStack>
                                <Avatar size="sm" name="Eco AI" bg="white" color="emerald.500" />
                                <Box>
                                    <Text color="white" fontWeight="700">CartSage Eco Assistant</Text>
                                    <HStack spacing={2}>
                                        <Badge colorScheme="whiteAlpha" variant="subtle" fontSize="xs">
                                            🤖 AI Powered
                                        </Badge>
                                        <Box w="8px" h="8px" borderRadius="full" bg="green.300" />
                                        <Text fontSize="xs" color="whiteAlpha.800">Online</Text>
                                    </HStack>
                                </Box>
                            </HStack>
                        </Box>

                        {/* Messages */}
                        <VStack
                            flex={1}
                            overflowY="auto"
                            p={4}
                            spacing={3}
                            align="stretch"
                            bg="gray.50"
                        >
                            {messages.map((msg) => (
                                <MotionBox
                                    key={msg.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    alignSelf={msg.isUser ? 'flex-end' : 'flex-start'}
                                    maxW="85%"
                                >
                                    <Box
                                        bg={msg.isUser ? 'emerald.500' : 'white'}
                                        color={msg.isUser ? 'white' : 'gray.800'}
                                        px={4}
                                        py={3}
                                        borderRadius="2xl"
                                        borderBottomRightRadius={msg.isUser ? '4px' : '2xl'}
                                        borderBottomLeftRadius={msg.isUser ? '2xl' : '4px'}
                                        boxShadow="sm"
                                    >
                                        <Text fontSize="sm" whiteSpace="pre-wrap">{msg.text}</Text>
                                    </Box>
                                </MotionBox>
                            ))}

                            {isTyping && (
                                <HStack alignSelf="flex-start" bg="white" px={4} py={3} borderRadius="2xl" boxShadow="sm">
                                    <Spinner size="sm" color="emerald.500" />
                                    <Text fontSize="sm" color="gray.500">Thinking...</Text>
                                </HStack>
                            )}

                            <div ref={messagesEndRef} />
                        </VStack>

                        {/* Quick suggestions */}
                        {messages.length === 1 && (
                            <HStack p={2} bg="white" borderTop="1px solid" borderColor="gray.100" overflowX="auto" spacing={2}>
                                {QUICK_SUGGESTIONS.map((suggestion) => (
                                    <Button
                                        key={suggestion}
                                        size="xs"
                                        variant="outline"
                                        colorScheme="emerald"
                                        borderRadius="full"
                                        flexShrink={0}
                                        onClick={() => handleSend(suggestion)}
                                    >
                                        {suggestion}
                                    </Button>
                                ))}
                            </HStack>
                        )}

                        {/* Input */}
                        <HStack p={3} bg="white" borderTop="1px solid" borderColor="gray.200">
                            <Input
                                placeholder="Ask about eco-friendly choices..."
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                                borderRadius="full"
                                bg="gray.100"
                                border="none"
                                _focus={{ bg: 'gray.100', boxShadow: '0 0 0 2px rgba(16, 185, 129, 0.3)' }}
                            />
                            <IconButton
                                aria-label="Send"
                                icon={<SendIcon />}
                                colorScheme="emerald"
                                borderRadius="full"
                                onClick={() => handleSend()}
                                isDisabled={!input.trim()}
                            />
                        </HStack>
                    </MotionBox>
                )}
            </AnimatePresence>
        </>
    )
}
