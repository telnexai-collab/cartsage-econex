'use client'

import { useState, useRef, useEffect } from 'react'
import {
    Box, Button, HStack, VStack, Text, Badge,
    IconButton, Tooltip, useToast, Spinner
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion(Box)

interface VoiceAssistantProps {
    onSpeakComplete?: () => void
}

// Sage Voice Avatar
const SageAvatar = ({ speaking }: { speaking: boolean }) => (
    <Box
        w="60px"
        h="60px"
        borderRadius="full"
        bg="linear-gradient(135deg, #10b981 0%, #059669 100%)"
        display="flex"
        alignItems="center"
        justifyContent="center"
        boxShadow={speaking ? '0 0 20px rgba(16, 185, 129, 0.5)' : 'lg'}
        transition="all 0.3s"
        position="relative"
    >
        <Text fontSize="2xl">🌿</Text>
        {speaking && (
            <Box
                position="absolute"
                inset={-2}
                borderRadius="full"
                border="2px solid"
                borderColor="emerald.400"
                animation="pulse 1s infinite"
            />
        )}
    </Box>
)

// Sound wave visualization
const SoundWave = () => (
    <HStack spacing={1} h="30px" align="center">
        {[1, 2, 3, 4, 5].map((i) => (
            <MotionBox
                key={i}
                w="4px"
                bg="emerald.400"
                borderRadius="full"
                animate={{
                    height: ['10px', '25px', '10px'],
                }}
                transition={{
                    duration: 0.5,
                    repeat: Infinity,
                    delay: i * 0.1,
                }}
            />
        ))}
    </HStack>
)

export default function VoiceAssistant({ onSpeakComplete }: VoiceAssistantProps) {
    const toast = useToast()
    const audioRef = useRef<HTMLAudioElement>(null)
    const [speaking, setSpeaking] = useState(false)
    const [loading, setLoading] = useState(false)
    const [lastScript, setLastScript] = useState('')
    const [showWelcome, setShowWelcome] = useState(true)

    // Play welcome message on first load
    useEffect(() => {
        const hasPlayed = sessionStorage.getItem('sage_welcomed')
        if (!hasPlayed && showWelcome) {
            // Delay to let page load
            const timer = setTimeout(() => {
                playWelcome()
                sessionStorage.setItem('sage_welcomed', 'true')
            }, 2000)
            return () => clearTimeout(timer)
        }
    }, [showWelcome])

    const playWelcome = async () => {
        await speak("Welcome to CartSage! I'm Sage, your eco-friendly shopping assistant. Scan a receipt to get started!")
    }

    const speak = async (text: string) => {
        setLoading(true)
        setLastScript(text)

        try {
            const response = await fetch('http://localhost:8000/api/v1/elevenlabs/speak', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: text,
                    voice: 'sage',
                    emotion: 'neutral'
                })
            })

            if (response.headers.get('Content-Type')?.includes('audio')) {
                const blob = await response.blob()
                const url = URL.createObjectURL(blob)

                if (audioRef.current) {
                    audioRef.current.src = url
                    audioRef.current.play()
                    setSpeaking(true)
                }
            } else {
                // Mock mode - show text
                const data = await response.json()
                toast({
                    title: '🌿 Sage says:',
                    description: data.text || text,
                    status: 'info',
                    duration: 5000,
                    isClosable: true
                })
                setSpeaking(true)
                setTimeout(() => {
                    setSpeaking(false)
                    onSpeakComplete?.()
                }, 3000)
            }
        } catch (err) {
            // Fallback to browser TTS
            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(text)
                utterance.rate = 1.0
                utterance.pitch = 1.1
                utterance.onstart = () => setSpeaking(true)
                utterance.onend = () => {
                    setSpeaking(false)
                    onSpeakComplete?.()
                }
                speechSynthesis.speak(utterance)
            }
        } finally {
            setLoading(false)
        }
    }

    const speakEcoFeedback = async (co2Saved: number, itemsCount: number) => {
        setLoading(true)
        try {
            const response = await fetch('http://localhost:8000/api/v1/elevenlabs/eco-feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    co2_saved: co2Saved,
                    items_count: itemsCount
                })
            })

            const data = await response.json()
            setLastScript(data.script)

            if (data.audio_base64) {
                const audioData = atob(data.audio_base64)
                const arrayBuffer = new ArrayBuffer(audioData.length)
                const view = new Uint8Array(arrayBuffer)
                for (let i = 0; i < audioData.length; i++) {
                    view[i] = audioData.charCodeAt(i)
                }
                const blob = new Blob([arrayBuffer], { type: 'audio/mpeg' })
                const url = URL.createObjectURL(blob)

                if (audioRef.current) {
                    audioRef.current.src = url
                    audioRef.current.play()
                    setSpeaking(true)
                }
            } else {
                // Use browser TTS as fallback
                speak(data.script)
            }
        } catch (err) {
            console.error('Eco feedback failed:', err)
        } finally {
            setLoading(false)
        }
    }

    const handleAudioEnd = () => {
        setSpeaking(false)
        onSpeakComplete?.()
    }

    return (
        <Box position="relative">
            <audio ref={audioRef} onEnded={handleAudioEnd} style={{ display: 'none' }} />

            {/* Floating voice assistant button */}
            <AnimatePresence>
                <MotionBox
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                >
                    <VStack
                        position="fixed"
                        bottom={6}
                        right={6}
                        zIndex={1000}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="xl"
                        p={4}
                        minW="200px"
                        border="1px solid"
                        borderColor="gray.200"
                    >
                        <HStack>
                            <SageAvatar speaking={speaking} />
                            <VStack align="start" spacing={0}>
                                <HStack>
                                    <Text fontWeight="600" fontSize="sm">Sage</Text>
                                    <Badge colorScheme="green" fontSize="xs">AI Voice</Badge>
                                </HStack>
                                <Text fontSize="xs" color="gray.500">
                                    {speaking ? 'Speaking...' : 'Ready to help'}
                                </Text>
                            </VStack>
                        </HStack>

                        {speaking && <SoundWave />}

                        {loading && <Spinner size="sm" color="emerald.500" />}

                        {lastScript && !speaking && (
                            <Text fontSize="xs" color="gray.500" noOfLines={2}>
                                "{lastScript.slice(0, 50)}..."
                            </Text>
                        )}

                        <HStack spacing={2}>
                            <Tooltip label="Speak eco-tip">
                                <Button
                                    size="sm"
                                    colorScheme="green"
                                    variant="outline"
                                    onClick={() => speakEcoFeedback(1.5, 8)}
                                    isDisabled={speaking || loading}
                                >
                                    🌱 Tip
                                </Button>
                            </Tooltip>
                            <Tooltip label="Replay last">
                                <IconButton
                                    aria-label="Replay"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => lastScript && speak(lastScript)}
                                    isDisabled={!lastScript || speaking || loading}
                                    icon={<Text>🔄</Text>}
                                />
                            </Tooltip>
                        </HStack>
                    </VStack>
                </MotionBox>
            </AnimatePresence>
        </Box>
    )
}

export { VoiceAssistant, SageAvatar, SoundWave }
