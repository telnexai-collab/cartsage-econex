'use client'

import { useState, useEffect, useCallback, createContext, useContext, useRef } from 'react'
import { Box, Text, Input, VStack, HStack, IconButton, Spinner } from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// ============ SAGE MOOD TYPES ============
export type SageMood =
    | 'happy'      // Default active state
    | 'excited'    // Achievement, good scan
    | 'thinking'   // Processing, analyzing
    | 'sleeping'   // Idle for 30+ seconds
    | 'waking'     // Just became active
    | 'tired'      // Used for 5+ mins
    | 'sad'        // Error, user frustrated
    | 'celebrating' // Achievement unlocked
    | 'speaking'   // TTS playing

// ============ SAGE CONTEXT ============
interface SageContextType {
    mood: SageMood
    setMood: (mood: SageMood) => void
    message: string
    setMessage: (message: string) => void
    triggerAction: (action: string) => void
}

const SageContext = createContext<SageContextType>({
    mood: 'happy',
    setMood: () => { },
    message: '',
    setMessage: () => { },
    triggerAction: () => { }
})

export const useSage = () => useContext(SageContext)

// ============ ICONS ============
const MicIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
    </svg>
)

const SpeakerIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
    </svg>
)

// ============ SAGE MASCOT COMPONENT ============
interface SageMascotProps {
    mood?: SageMood
    size?: number
    showShadow?: boolean
}

const SageMascot = ({ mood = 'happy', size = 100, showShadow = true }: SageMascotProps) => {
    const getAnimationClass = () => {
        switch (mood) {
            case 'sleeping': return 'sage-sleep'
            case 'excited':
            case 'celebrating': return 'sage-bounce'
            case 'sad': return 'sage-shake'
            case 'speaking': return 'sage-speak-anim'
            default: return 'sage-float'
        }
    }

    const getEyes = () => {
        switch (mood) {
            case 'sleeping':
                return (
                    <>
                        <path d="M30 40 Q35 38 40 40" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <path d="M60 40 Q65 38 70 40" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <text x="75" y="25" fontSize="12" fill="#718096" fontWeight="bold">z</text>
                        <text x="82" y="18" fontSize="10" fill="#a0aec0" fontWeight="bold">z</text>
                    </>
                )
            case 'sad':
                return (
                    <>
                        <path d="M28 32 L42 38" stroke="#2d3748" strokeWidth="2" strokeLinecap="round" />
                        <path d="M72 32 L58 38" stroke="#2d3748" strokeWidth="2" strokeLinecap="round" />
                        <circle cx="35" cy="42" r="5" fill="#2d3748" />
                        <circle cx="65" cy="42" r="5" fill="#2d3748" />
                    </>
                )
            case 'excited':
            case 'celebrating':
                return (
                    <>
                        <path d="M28 40 Q35 34 42 40" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <path d="M58 40 Q65 34 72 40" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <text x="10" y="25" fontSize="14">✨</text>
                        <text x="80" y="20" fontSize="12">⭐</text>
                    </>
                )
            case 'thinking':
                return (
                    <>
                        <circle cx="35" cy="38" r="6" fill="#2d3748" />
                        <circle cx="65" cy="38" r="6" fill="#2d3748" />
                        <circle cx="36" cy="36" r="2" fill="white" />
                        <circle cx="66" cy="36" r="2" fill="white" />
                        <circle cx="85" cy="30" r="3" fill="#a0aec0" />
                        <circle cx="92" cy="22" r="4" fill="#cbd5e0" />
                    </>
                )
            case 'speaking':
                return (
                    <>
                        <circle cx="35" cy="40" r="5" fill="#2d3748" />
                        <circle cx="65" cy="40" r="5" fill="#2d3748" />
                        <circle cx="36" cy="38" r="2" fill="white" />
                        <circle cx="66" cy="38" r="2" fill="white" />
                        <path d="M85 45 Q92 45 92 38" stroke="#63b3ed" strokeWidth="2" fill="none" className="pulse-wave" />
                        <path d="M88 50 Q98 50 98 40" stroke="#90cdf4" strokeWidth="2" fill="none" className="pulse-wave" />
                    </>
                )
            default:
                return (
                    <>
                        <circle cx="35" cy="40" r="6" fill="#2d3748" />
                        <circle cx="65" cy="40" r="6" fill="#2d3748" />
                        <circle cx="37" cy="38" r="2" fill="white" />
                        <circle cx="67" cy="38" r="2" fill="white" />
                    </>
                )
        }
    }

    const getMouth = () => {
        switch (mood) {
            case 'sleeping':
                return <path d="M45 55 Q50 57 55 55" stroke="#2d3748" strokeWidth="2" fill="none" strokeLinecap="round" />
            case 'sad':
                return <path d="M40 60 Q50 52 60 60" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
            case 'excited':
            case 'celebrating':
                return (
                    <>
                        <path d="M38 52 Q50 68 62 52" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
                        <ellipse cx="50" cy="58" rx="8" ry="5" fill="#fc8181" />
                    </>
                )
            case 'thinking':
                return <circle cx="55" cy="56" r="4" fill="#2d3748" />
            case 'speaking':
                return <ellipse cx="50" cy="56" rx="8" ry="5" fill="#2d3748" className="mouth-speak" />
            default:
                return <path d="M40 52 Q50 62 60 52" stroke="#2d3748" strokeWidth="3" fill="none" strokeLinecap="round" />
        }
    }

    return (
        <Box position="relative" width={`${size}px`} height={`${size + 20}px`}>
            <style jsx global>{`
                @keyframes sage-float-anim { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-8px); } }
                @keyframes sage-bounce-anim { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }
                @keyframes sage-sleep-anim { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-3px) rotate(2deg); } }
                @keyframes sage-shake-anim { 0%, 100% { transform: rotate(0deg); } 25% { transform: rotate(-3deg); } 75% { transform: rotate(3deg); } }
                @keyframes mouth-talk { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(0.6); } }
                @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
                .sage-float { animation: sage-float-anim 3s ease-in-out infinite; }
                .sage-bounce { animation: sage-bounce-anim 0.5s ease-in-out infinite; }
                .sage-sleep { animation: sage-sleep-anim 4s ease-in-out infinite; }
                .sage-shake { animation: sage-shake-anim 0.3s ease-in-out 3; }
                .sage-speak-anim .mouth-speak { transform-origin: center; animation: mouth-talk 0.2s ease-in-out infinite; }
                .pulse-wave { animation: pulse 0.5s ease-in-out infinite; }
            `}</style>

            {showShadow && (
                <Box position="absolute" bottom="0" left="50%" transform="translateX(-50%)"
                    width={`${size * 0.6}px`} height={`${size * 0.12}px`}
                    bg="blackAlpha.200" borderRadius="50%" filter="blur(4px)"
                />
            )}

            <Box className={getAnimationClass()} position="absolute" top="0" left="0">
                <svg width={size} height={size} viewBox="0 0 100 100">
                    <defs>
                        <linearGradient id="bodyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#90cdf4" /><stop offset="50%" stopColor="#63b3ed" /><stop offset="100%" stopColor="#4299e1" />
                        </linearGradient>
                        <linearGradient id="screenGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#e2e8f0" /><stop offset="100%" stopColor="#cbd5e0" />
                        </linearGradient>
                    </defs>

                    <ellipse cx="50" cy="55" rx="35" ry="40" fill="url(#bodyGradient)" />
                    <ellipse cx="35" cy="35" rx="8" ry="12" fill="white" opacity="0.3" />

                    <line x1="35" y1="18" x2="28" y2="5" stroke="#63b3ed" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="28" cy="5" r="5" fill="#4299e1" />
                    <line x1="65" y1="18" x2="72" y2="5" stroke="#63b3ed" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="72" cy="5" r="5" fill="#4299e1" />

                    <circle cx="22" cy="50" r="6" fill="#feb2b2" opacity="0.7" />
                    <circle cx="78" cy="50" r="6" fill="#feb2b2" opacity="0.7" />

                    <rect x="32" y="68" width="36" height="22" rx="5" fill="url(#screenGradient)" />
                    <line x1="38" y1="74" x2="62" y2="74" stroke="#a0aec0" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
                    <line x1="38" y1="80" x2="55" y2="80" stroke="#a0aec0" strokeWidth="2" strokeLinecap="round" opacity="0.5" />

                    <ellipse cx="12" cy="55" rx="10" ry="8" fill="#63b3ed" />
                    <ellipse cx="88" cy="55" rx="10" ry="8" fill="#63b3ed" />

                    {getEyes()}
                    {getMouth()}
                </svg>
            </Box>
        </Box>
    )
}

// ============ FLOATING SAGE WIDGET ============
export default function FloatingSage({ initialMood = 'happy' }: { initialMood?: SageMood }) {
    const [mood, setMood] = useState<SageMood>(initialMood)
    const [message, setMessage] = useState('')
    const [isVisible, setIsVisible] = useState(true)
    const [chatOpen, setChatOpen] = useState(false)
    const [chatInput, setChatInput] = useState('')
    const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'sage', text: string }[]>([])
    const [loading, setLoading] = useState(false)
    const [isListening, setIsListening] = useState(false)
    const [isSpeaking, setIsSpeaking] = useState(false)
    const [lastInteraction, setLastInteraction] = useState(Date.now())
    const chatEndRef = useRef<HTMLDivElement>(null)
    const recognitionRef = useRef<any>(null)
    const audioRef = useRef<HTMLAudioElement>(null)

    // Initialize speech recognition
    useEffect(() => {
        if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
            recognitionRef.current = new SpeechRecognition()
            recognitionRef.current.continuous = false
            recognitionRef.current.interimResults = false
            recognitionRef.current.lang = 'en-US'

            recognitionRef.current.onresult = (event: any) => {
                const transcript = event.results[0][0].transcript
                setChatInput(transcript)
                setIsListening(false)
            }

            recognitionRef.current.onerror = () => setIsListening(false)
            recognitionRef.current.onend = () => setIsListening(false)
        }
    }, [])

    // Scroll chat
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, [chatHistory])

    // Idle detection
    useEffect(() => {
        const timer = setInterval(() => {
            if (Date.now() - lastInteraction > 30000 && mood !== 'sleeping' && !chatOpen) {
                setMood('sleeping')
            }
        }, 5000)
        return () => clearInterval(timer)
    }, [lastInteraction, mood, chatOpen])

    // Toggle voice input
    const toggleListening = () => {
        if (isListening) {
            recognitionRef.current?.stop()
            setIsListening(false)
        } else if (recognitionRef.current) {
            recognitionRef.current.start()
            setIsListening(true)
            setLastInteraction(Date.now())
        }
    }

    // Play voice response using ElevenLabs
    const playVoiceResponse = async (text: string) => {
        setIsSpeaking(true)
        setMood('speaking')

        try {
            const res = await fetch(`${API_URL}/api/v1/elevenlabs/speak`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text, voice: 'sage', emotion: 'neutral' })
            })

            if (res.headers.get('Content-Type')?.includes('audio')) {
                const blob = await res.blob()
                const url = URL.createObjectURL(blob)
                if (audioRef.current) {
                    audioRef.current.src = url
                    audioRef.current.play()
                }
            } else {
                // Fallback to browser TTS
                if ('speechSynthesis' in window) {
                    const utterance = new SpeechSynthesisUtterance(text)
                    utterance.rate = 1.0
                    utterance.pitch = 1.1
                    utterance.onend = () => {
                        setIsSpeaking(false)
                        setMood('happy')
                    }
                    speechSynthesis.speak(utterance)
                    return
                }
            }
        } catch (err) {
            // Browser TTS fallback
            if ('speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(text)
                utterance.onend = () => {
                    setIsSpeaking(false)
                    setMood('happy')
                }
                speechSynthesis.speak(utterance)
            }
        }
    }

    const handleAudioEnd = () => {
        setIsSpeaking(false)
        setMood('happy')
    }

    // Send chat message
    const handleSendChat = async () => {
        if (!chatInput.trim()) return

        const userMessage = chatInput.trim()
        setChatInput('')
        setChatHistory(prev => [...prev, { role: 'user', text: userMessage }])
        setLoading(true)
        setMood('thinking')
        setLastInteraction(Date.now())

        try {
            const res = await fetch(`${API_URL}/api/v1/chat/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: userMessage,
                    history: chatHistory.slice(-6).map(m => ({
                        role: m.role === 'sage' ? 'assistant' : 'user',
                        content: m.text
                    }))
                })
            })

            if (res.ok) {
                const data = await res.json()
                const response = data.response || "I'm here to help with eco-friendly shopping! 🌿"
                setChatHistory(prev => [...prev, { role: 'sage', text: response }])
                setMood('happy')
                // Auto-play voice response
                playVoiceResponse(response)
            } else {
                throw new Error('API failed')
            }
        } catch (err) {
            const fallback = "Hi! I'm Sage, your eco-shopping assistant. Ask me about reducing your carbon footprint! 🌱"
            setChatHistory(prev => [...prev, { role: 'sage', text: fallback }])
            setMood('happy')
            playVoiceResponse(fallback)
        } finally {
            setLoading(false)
        }
    }

    const triggerAction = useCallback((action: string) => {
        setLastInteraction(Date.now())
        switch (action) {
            case 'scan_start': setMood('thinking'); break
            case 'scan_success': setMood('excited'); break
            case 'achievement': setMood('celebrating'); break
        }
    }, [])

    if (!isVisible) {
        return (
            <Box position="fixed" bottom="20px" right="20px" zIndex={1000} cursor="pointer"
                onClick={() => setIsVisible(true)} opacity={0.7} _hover={{ opacity: 1 }}>
                <Text fontSize="2xl">🌿</Text>
            </Box>
        )
    }

    return (
        <SageContext.Provider value={{ mood, setMood, message, setMessage, triggerAction }}>
            <audio ref={audioRef} onEnded={handleAudioEnd} style={{ display: 'none' }} />

            <AnimatePresence>
                <MotionBox position="fixed" bottom="20px" right="20px" zIndex={1000}
                    initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>

                    {/* Chat Panel */}
                    {chatOpen && (
                        <MotionBox position="absolute" bottom="130px" right="0" width="320px"
                            bg="white" borderRadius="xl" boxShadow="xl" overflow="hidden"
                            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

                            {/* Header */}
                            <HStack bg="blue.400" p={3} justify="space-between">
                                <HStack>
                                    <Text fontSize="lg">🌿</Text>
                                    <Text color="white" fontWeight="600">Chat with Sage</Text>
                                    {isSpeaking && <Text fontSize="xs" color="blue.100">🔊 Speaking</Text>}
                                </HStack>
                                <IconButton aria-label="Close" size="xs" variant="ghost" color="white"
                                    onClick={() => setChatOpen(false)} icon={<Text>✕</Text>} />
                            </HStack>

                            {/* Messages */}
                            <VStack h="250px" overflowY="auto" p={3} align="stretch" spacing={2} bg="gray.50">
                                {chatHistory.length === 0 && (
                                    <Text fontSize="sm" color="gray.500" textAlign="center" py={8}>
                                        👋 Hi! I'm Sage. Ask me anything about eco-friendly shopping!
                                    </Text>
                                )}
                                {chatHistory.map((msg, i) => (
                                    <Box key={i} alignSelf={msg.role === 'user' ? 'flex-end' : 'flex-start'}
                                        bg={msg.role === 'user' ? 'blue.400' : 'white'}
                                        color={msg.role === 'user' ? 'white' : 'gray.800'}
                                        px={3} py={2} borderRadius="lg" maxW="85%" fontSize="sm" boxShadow="sm">
                                        {msg.role === 'sage' && (
                                            <IconButton aria-label="Play" size="xs" variant="ghost" mr={1}
                                                onClick={() => playVoiceResponse(msg.text)}
                                                icon={<SpeakerIcon />} />
                                        )}
                                        {msg.text}
                                    </Box>
                                ))}
                                {loading && (
                                    <HStack alignSelf="flex-start" bg="white" px={3} py={2} borderRadius="lg">
                                        <Spinner size="xs" color="blue.400" />
                                        <Text fontSize="sm" color="gray.500">Thinking...</Text>
                                    </HStack>
                                )}
                                <div ref={chatEndRef} />
                            </VStack>

                            {/* Input with Voice */}
                            <HStack p={2} borderTop="1px solid" borderColor="gray.200" bg="white">
                                <IconButton aria-label="Voice" size="sm" borderRadius="full"
                                    colorScheme={isListening ? 'red' : 'gray'} variant={isListening ? 'solid' : 'ghost'}
                                    onClick={toggleListening} icon={<MicIcon />} />
                                <Input placeholder="Ask Sage..." size="sm" value={chatInput} borderRadius="full"
                                    onChange={(e) => setChatInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleSendChat()} />
                                <IconButton aria-label="Send" size="sm" colorScheme="blue" borderRadius="full"
                                    onClick={handleSendChat} isDisabled={loading} icon={<Text>➤</Text>} />
                            </HStack>
                        </MotionBox>
                    )}

                    {/* Message bubble */}
                    {message && !chatOpen && (
                        <MotionBox position="absolute" bottom="130px" right="10px" bg="white" px={4} py={2}
                            borderRadius="xl" boxShadow="lg" maxW="200px" initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}>
                            <Text fontSize="sm" fontWeight="500">{message}</Text>
                        </MotionBox>
                    )}

                    {/* Sage mascot */}
                    <Box cursor="pointer" _hover={{ transform: 'scale(1.05)' }} transition="transform 0.2s"
                        onClick={() => {
                            if (mood === 'sleeping') {
                                setMood('waking')
                                setMessage("Good to see you! 👋")
                                setTimeout(() => { setMood('happy'); setMessage('') }, 2000)
                            } else {
                                setChatOpen(!chatOpen)
                            }
                            setLastInteraction(Date.now())
                        }}>
                        <SageMascot mood={mood} size={100} />
                    </Box>

                    {/* Close button */}
                    <Box position="absolute" top="-5px" right="-5px" bg="gray.200" borderRadius="full"
                        w="20px" h="20px" display="flex" alignItems="center" justifyContent="center"
                        cursor="pointer" fontSize="xs" _hover={{ bg: 'gray.300' }}
                        onClick={(e) => { e.stopPropagation(); setIsVisible(false) }}>
                        ✕
                    </Box>
                </MotionBox>
            </AnimatePresence>
        </SageContext.Provider>
    )
}

export { SageMascot, SageContext }
