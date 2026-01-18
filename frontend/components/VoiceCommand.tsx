'use client'

import { useState, useRef, useEffect } from 'react'
import {
    Box,
    Button,
    Text,
    VStack,
    HStack,
    Input,
    IconButton,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion.create(Box)

interface Message {
    role: 'user' | 'assistant'
    content: string
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const MicIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
        <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
    </svg>
)

const SendIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
    </svg>
)

const SpeakerIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
    </svg>
)

export default function VoiceCommand() {
    const [isOpen, setIsOpen] = useState(false)
    const [isListening, setIsListening] = useState(false)
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [messages, setMessages] = useState<Message[]>([
        { role: 'assistant', content: "Hi! I'm CartSage 🌱 How can I help you reduce your carbon footprint today?" }
    ])
    const [inputValue, setInputValue] = useState('')
    const [isLoading, setIsLoading] = useState(false)
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const recognitionRef = useRef<any>(null)

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages])

    // Initialize speech recognition
    useEffect(() => {
        if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
            const SpeechRecognition = (window as any).webkitSpeechRecognition
            recognitionRef.current = new SpeechRecognition()
            recognitionRef.current.continuous = false
            recognitionRef.current.interimResults = false
            recognitionRef.current.lang = 'en-US'

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript
                setInputValue(transcript)
                setIsListening(false)
            }

            recognitionRef.current.onerror = () => {
                setIsListening(false)
            }

            recognitionRef.current.onend = () => {
                setIsListening(false)
            }
        }
    }, [])

    const toggleListening = () => {
        if (isListening) {
            recognitionRef.current?.stop()
            setIsListening(false)
        } else {
            recognitionRef.current?.start()
            setIsListening(true)
        }
    }

    const playVoiceResponse = async (text: string) => {
        setIsSpeaking(true)
        try {
            const response = await fetch(`${API_URL}/api/v1/voice/speak`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text }),
            })

            if (response.ok) {
                const audioBlob = await response.blob()
                const audioUrl = URL.createObjectURL(audioBlob)
                const audio = new Audio(audioUrl)
                audio.onended = () => setIsSpeaking(false)
                audio.play()
            } else {
                setIsSpeaking(false)
            }
        } catch (error) {
            console.error('Voice playback error:', error)
            setIsSpeaking(false)
        }
    }

    const sendMessage = async () => {
        if (!inputValue.trim() || isLoading) return

        const userMessage = inputValue.trim()
        setInputValue('')
        setMessages((prev) => [...prev, { role: 'user', content: userMessage }])
        setIsLoading(true)

        try {
            const response = await fetch(`${API_URL}/api/v1/chat/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMessage,
                    history: messages.slice(-6), // Last 6 messages for context
                }),
            })

            if (response.ok) {
                const data = await response.json()
                const assistantMessage = data.response
                setMessages((prev) => [...prev, { role: 'assistant', content: assistantMessage }])

                // Play voice response
                playVoiceResponse(assistantMessage)
            } else {
                setMessages((prev) => [
                    ...prev,
                    { role: 'assistant', content: "Sorry, I couldn't process that. Try again!" }
                ])
            }
        } catch (error) {
            setMessages((prev) => [
                ...prev,
                { role: 'assistant', content: "I'm having trouble connecting. Check your internet!" }
            ])
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <>
            {/* Floating Button */}
            <MotionBox
                position="fixed"
                bottom="24px"
                right="24px"
                zIndex={1000}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
            >
                <Button
                    onClick={() => setIsOpen(!isOpen)}
                    w="60px"
                    h="60px"
                    borderRadius="full"
                    bg="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                    color="white"
                    boxShadow="0 4px 20px rgba(16, 185, 129, 0.4)"
                    _hover={{ bg: 'linear-gradient(135deg, #059669 0%, #047857 100%)' }}
                    fontSize="2xl"
                >
                    {isOpen ? '✕' : '🌱'}
                </Button>
            </MotionBox>

            {/* Chat Panel */}
            <AnimatePresence>
                {isOpen && (
                    <MotionBox
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        position="fixed"
                        bottom="100px"
                        right="24px"
                        w="360px"
                        maxH="500px"
                        bg="linear-gradient(135deg, #0a0f0d 0%, #0d1912 100%)"
                        borderRadius="xl"
                        border="1px solid"
                        borderColor="gray.800"
                        boxShadow="0 10px 40px rgba(0,0,0,0.5)"
                        zIndex={999}
                        display="flex"
                        flexDirection="column"
                        overflow="hidden"
                    >
                        {/* Header */}
                        <HStack
                            p={4}
                            borderBottom="1px solid"
                            borderColor="gray.800"
                            justify="space-between"
                        >
                            <HStack>
                                <Text fontSize="xl">🌱</Text>
                                <VStack align="start" gap={0}>
                                    <Text color="white" fontWeight="600" fontSize="sm">
                                        CartSage Assistant
                                    </Text>
                                    <Text color="emerald.400" fontSize="xs">
                                        {isSpeaking ? '🔊 Speaking...' : isLoading ? '💭 Thinking...' : '● Online'}
                                    </Text>
                                </VStack>
                            </HStack>
                        </HStack>

                        {/* Messages */}
                        <VStack
                            flex={1}
                            p={4}
                            gap={3}
                            overflowY="auto"
                            align="stretch"
                            maxH="300px"
                        >
                            {messages.map((msg, i) => (
                                <MotionBox
                                    key={i}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    alignSelf={msg.role === 'user' ? 'flex-end' : 'flex-start'}
                                    maxW="85%"
                                >
                                    <HStack align="start" gap={2}>
                                        {msg.role === 'assistant' && (
                                            <Box
                                                flexShrink={0}
                                                w="28px"
                                                h="28px"
                                                borderRadius="full"
                                                bg="emerald.500"
                                                display="flex"
                                                alignItems="center"
                                                justifyContent="center"
                                                fontSize="sm"
                                            >
                                                🌱
                                            </Box>
                                        )}
                                        <Box
                                            p={3}
                                            borderRadius="lg"
                                            bg={msg.role === 'user' ? 'emerald.600' : 'gray.800'}
                                        >
                                            <Text color="white" fontSize="sm">
                                                {msg.content}
                                            </Text>
                                        </Box>
                                    </HStack>
                                </MotionBox>
                            ))}
                            {isLoading && (
                                <HStack align="start" gap={2}>
                                    <Box
                                        w="28px"
                                        h="28px"
                                        borderRadius="full"
                                        bg="emerald.500"
                                        display="flex"
                                        alignItems="center"
                                        justifyContent="center"
                                        fontSize="sm"
                                    >
                                        🌱
                                    </Box>
                                    <Box p={3} borderRadius="lg" bg="gray.800">
                                        <Text color="gray.400" fontSize="sm">
                                            Thinking...
                                        </Text>
                                    </Box>
                                </HStack>
                            )}
                            <div ref={messagesEndRef} />
                        </VStack>

                        {/* Input */}
                        <HStack p={4} borderTop="1px solid" borderColor="gray.800" gap={2}>
                            <IconButton
                                aria-label="Voice input"
                                icon={<MicIcon />}
                                variant="ghost"
                                color={isListening ? 'red.400' : 'gray.400'}
                                _hover={{ color: 'emerald.400' }}
                                onClick={toggleListening}
                                isLoading={isListening}
                            />
                            <Input
                                placeholder="Ask about eco-shopping..."
                                value={inputValue}
                                onChange={(e) => setInputValue(e.target.value)}
                                onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                                bg="gray.900"
                                border="1px solid"
                                borderColor="gray.700"
                                color="white"
                                _placeholder={{ color: 'gray.500' }}
                                _focus={{ borderColor: 'emerald.500' }}
                                size="sm"
                            />
                            <IconButton
                                aria-label="Send message"
                                icon={<SendIcon />}
                                colorScheme="green"
                                size="sm"
                                onClick={sendMessage}
                                isLoading={isLoading}
                            />
                        </HStack>
                    </MotionBox>
                )}
            </AnimatePresence>
        </>
    )
}
