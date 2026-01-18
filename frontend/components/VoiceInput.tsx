'use client'

import { useState, useEffect, useRef } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Badge,
    IconButton,
    Collapse,
    useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const MicIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
)

const StopIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <rect x="6" y="6" width="12" height="12" rx="2" />
    </svg>
)

interface VoiceInputProps {
    onItemAdded: (item: { name: string; quantity: number; price: number }) => void
}

export default function VoiceInput({ onItemAdded }: VoiceInputProps) {
    const [isListening, setIsListening] = useState(false)
    const [transcript, setTranscript] = useState('')
    const [isSupported, setIsSupported] = useState(false)
    const recognitionRef = useRef<any>(null)
    const toast = useToast()

    useEffect(() => {
        // Check if Web Speech API is supported
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        if (SpeechRecognition) {
            setIsSupported(true)
            recognitionRef.current = new SpeechRecognition()
            recognitionRef.current.continuous = false
            recognitionRef.current.interimResults = true
            recognitionRef.current.lang = 'en-IN'

            recognitionRef.current.onresult = (event: any) => {
                const current = event.resultIndex
                const result = event.results[current]
                const text = result[0].transcript
                setTranscript(text)

                if (result.isFinal) {
                    parseAndAddItem(text)
                }
            }

            recognitionRef.current.onerror = (event: any) => {
                console.error('Speech recognition error:', event.error)
                setIsListening(false)
                toast({
                    title: 'Voice Error',
                    description: 'Could not recognize speech. Please try again.',
                    status: 'error',
                    duration: 3000,
                })
            }

            recognitionRef.current.onend = () => {
                setIsListening(false)
            }
        }

        return () => {
            if (recognitionRef.current) {
                recognitionRef.current.abort()
            }
        }
    }, [])

    const parseAndAddItem = (text: string) => {
        // Parse patterns like:
        // "2 kilos of rice at 60 rupees"
        // "add chicken 200 rupees"
        // "1 kg potatoes 30"
        // "milk 50 rupees"

        const lowerText = text.toLowerCase()

        // Extract quantity
        let quantity = 1
        const qtyMatch = lowerText.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|liter|liters|litre|litres|dozen|pieces?|pcs?)?/i)
        if (qtyMatch) {
            quantity = parseFloat(qtyMatch[1])
        }

        // Extract price
        let price = 0
        const priceMatch = lowerText.match(/(\d+(?:\.\d+)?)\s*(rupees?|rs\.?|₹)?/i)
        if (priceMatch) {
            price = parseFloat(priceMatch[1])
        }

        // Extract item name - remove numbers and common words
        let name = text
            .replace(/\d+(?:\.\d+)?/g, '')
            .replace(/\b(add|at|of|the|a|an|kg|kilo|kilos|liter|liters|litre|litres|rupees?|rs|dozen|pieces?|pcs?)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim()

        // Capitalize first letter
        name = name.charAt(0).toUpperCase() + name.slice(1)

        if (name) {
            onItemAdded({ name, quantity, price })
            toast({
                title: 'Item Added!',
                description: `${name} - Qty: ${quantity}, Price: ₹${price}`,
                status: 'success',
                duration: 2000,
            })
            setTranscript('')
        } else {
            toast({
                title: 'Could not understand',
                description: 'Please try again with item name and price',
                status: 'warning',
                duration: 3000,
            })
        }
    }

    const toggleListening = () => {
        if (!recognitionRef.current) return

        if (isListening) {
            recognitionRef.current.stop()
            setIsListening(false)
        } else {
            setTranscript('')
            recognitionRef.current.start()
            setIsListening(true)
        }
    }

    if (!isSupported) {
        return null
    }

    return (
        <MotionBox
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            bg="white"
            borderRadius="2xl"
            border="2px solid"
            borderColor={isListening ? 'emerald.300' : 'gray.100'}
            p={4}
            mb={4}
            boxShadow={isListening ? '0 0 20px rgba(16, 185, 129, 0.3)' : 'sm'}
        >
            <HStack justify="space-between">
                <VStack align="start" spacing={1}>
                    <HStack>
                        <Text fontWeight="600" color="gray.800">🎤 Voice Input</Text>
                        <Badge colorScheme={isListening ? 'green' : 'gray'} variant="subtle">
                            {isListening ? 'Listening...' : 'Ready'}
                        </Badge>
                    </HStack>
                    <Text fontSize="xs" color="gray.500">
                        Say: "Add 2 kg rice at 60 rupees"
                    </Text>
                </VStack>

                <IconButton
                    aria-label={isListening ? 'Stop listening' : 'Start voice input'}
                    icon={isListening ? <StopIcon /> : <MicIcon />}
                    colorScheme={isListening ? 'red' : 'emerald'}
                    size="lg"
                    borderRadius="full"
                    onClick={toggleListening}
                    boxShadow={isListening ? '0 0 20px rgba(239, 68, 68, 0.5)' : 'md'}
                    _hover={{ transform: 'scale(1.05)' }}
                />
            </HStack>

            <Collapse in={!!transcript}>
                <Box mt={3} p={3} bg="gray.50" borderRadius="xl">
                    <Text fontSize="sm" color="gray.600">
                        Heard: <Text as="span" fontWeight="600" color="emerald.600">{transcript}</Text>
                    </Text>
                </Box>
            </Collapse>

            {isListening && (
                <HStack justify="center" mt={3} spacing={1}>
                    {[...Array(5)].map((_, i) => (
                        <MotionBox
                            key={i}
                            w="4px"
                            h="16px"
                            bg="emerald.400"
                            borderRadius="full"
                            animate={{
                                scaleY: [1, 2, 1],
                            }}
                            transition={{
                                duration: 0.5,
                                repeat: Infinity,
                                delay: i * 0.1,
                            }}
                        />
                    ))}
                </HStack>
            )}
        </MotionBox>
    )
}
