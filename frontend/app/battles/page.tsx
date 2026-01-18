'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import {
    Box,
    Flex,
    Heading,
    Text,
    VStack,
    HStack,
    Grid,
    Card,
    CardBody,
    CardHeader,
    Button,
    Stat,
    StatLabel,
    StatNumber,
    Badge,
    Progress,
    Input,
    useToast,
    Avatar,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter,
    ModalCloseButton,
    useDisclosure,
    SimpleGrid,
    Spinner,
    Tabs,
    TabList,
    TabPanels,
    Tab,
    TabPanel,
    CircularProgress,
    CircularProgressLabel,
    Alert,
    AlertIcon,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'
import { useAppContext, useWallet, useCarbon, useUser } from '@/lib/context/AppContext'

const MotionCard = motion.create(Card)
const MotionBox = motion.create(Box)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Bot timeout - if no match found in this time, match with AI bot
const BOT_MATCH_TIMEOUT_SECONDS = 10

// Random bot names pool
const BOT_FIRST_NAMES = ['Eco', 'Green', 'Carbon', 'Terra', 'Solar', 'Wind', 'Ocean', 'Forest', 'Leaf', 'Planet', 'Nature', 'Climate', 'Zero', 'Sage', 'Clean', 'Pure', 'Bio', 'Earth']
const BOT_LAST_NAMES = ['Warrior', 'Hero', 'Guardian', 'Champion', 'Master', 'Sage', 'Knight', 'Defender', 'Protector', 'Crusader', 'Fighter', 'Legend', 'Titan', 'Phoenix', 'Hawk', 'Eagle', 'Wolf', 'Bear']

// Generate random bot name
const generateBotName = () => {
    const first = BOT_FIRST_NAMES[Math.floor(Math.random() * BOT_FIRST_NAMES.length)]
    const last = BOT_LAST_NAMES[Math.floor(Math.random() * BOT_LAST_NAMES.length)]
    return `${first}${last}${Math.floor(Math.random() * 99) + 1}`
}

// Calculate bot ELO based on user's rank (with variance)
const calculateBotElo = (userElo: number, userTier: string) => {
    // Bot ELO varies +/- based on user's tier
    // Lower rank = easier bots, Higher rank = harder bots
    const tierDifficulty: Record<string, { minOffset: number; maxOffset: number }> = {
        iron: { minOffset: -200, maxOffset: -50 },     // Easy bots
        bronze: { minOffset: -150, maxOffset: 0 },      // Slightly easier
        silver: { minOffset: -100, maxOffset: 50 },     // Equal match
        gold: { minOffset: -50, maxOffset: 100 },       // Slightly harder
        platinum: { minOffset: 0, maxOffset: 150 },     // Harder
        diamond: { minOffset: 50, maxOffset: 200 },     // Very hard
        champion: { minOffset: 100, maxOffset: 300 }    // Extreme
    }

    const difficulty = tierDifficulty[userTier] || tierDifficulty.silver
    const offset = Math.floor(Math.random() * (difficulty.maxOffset - difficulty.minOffset + 1)) + difficulty.minOffset

    return Math.max(800, userElo + offset) // Minimum 800 ELO
}

// Get bot tier from ELO
const getBotTier = (elo: number) => {
    if (elo >= 2400) return 'champion'
    if (elo >= 2000) return 'diamond'
    if (elo >= 1600) return 'platinum'
    if (elo >= 1200) return 'gold'
    if (elo >= 1000) return 'silver'
    if (elo >= 800) return 'bronze'
    return 'iron'
}

interface PlayerRank {
    elo: number
    tier: string
    division: number
    wins: number
    losses: number
    streak: number
    peak_elo: number
    is_placed: boolean
    elo_to_next_tier: number
    next_tier: string | null
    global_rank: number
    percentile: number
}

interface Battle {
    id: string
    battle_code: string
    mode: string
    is_ranked: boolean
    challenger_id: string
    challenger_name: string
    challenger_elo?: number
    challenger_tier?: string
    opponent_id?: string
    opponent_name?: string
    opponent_elo?: number
    opponent_tier?: string
    challenger_co2: number
    opponent_co2: number
    stake_tokens: number
    prize_pool: number
    status: string
    winner_id?: string
    is_bot?: boolean
    bot_difficulty?: string
    time_remaining_seconds: number
    live_viewers: number
}

interface Tournament {
    id: string
    name: string
    max_players: number
    entry_fee: number
    prize_pool: number
    status: string
    players: string[]
    bracket: any
}

const TIER_COLORS: Record<string, string> = {
    iron: 'gray.500',
    bronze: 'orange.400',
    silver: 'gray.400',
    gold: 'yellow.500',
    platinum: 'cyan.400',
    diamond: 'blue.400',
    champion: 'purple.500'
}

const TIER_ICONS: Record<string, string> = {
    iron: '🔩',
    bronze: '🥉',
    silver: '🥈',
    gold: '🥇',
    platinum: '💎',
    diamond: '💠',
    champion: '👑'
}

// Eco-Quiz Battle Questions
const ECO_QUIZ_QUESTIONS = [
    {
        question: "How much CO₂ does a single tree absorb per year on average?",
        options: ["5 kg", "22 kg", "50 kg", "100 kg"],
        correct: 1,
        explanation: "A mature tree absorbs about 22 kg of CO₂ per year."
    },
    {
        question: "Which activity produces the most carbon emissions?",
        options: ["Streaming 1 hour of video", "Driving 1 km", "Sending 100 emails", "Taking a hot shower"],
        correct: 1,
        explanation: "Driving produces ~200g CO₂/km, significantly more than digital activities."
    },
    {
        question: "What percentage of global emissions come from food production?",
        options: ["5%", "15%", "26%", "50%"],
        correct: 2,
        explanation: "Food production accounts for about 26% of global greenhouse gas emissions."
    },
    {
        question: "Which transportation has the lowest carbon footprint per km?",
        options: ["Electric car", "Bus", "Train", "Bicycle"],
        correct: 3,
        explanation: "Cycling has nearly zero direct emissions per kilometer."
    },
    {
        question: "How much water is saved by eating 1 vegetarian meal vs beef?",
        options: ["50 liters", "500 liters", "2,000 liters", "10,000 liters"],
        correct: 2,
        explanation: "Beef requires ~15,000L of water per kg, while vegetables need much less."
    },
    {
        question: "What is the carbon footprint of a cheeseburger?",
        options: ["0.5 kg CO₂", "2.5 kg CO₂", "5 kg CO₂", "10 kg CO₂"],
        correct: 1,
        explanation: "A typical cheeseburger produces about 2.5-3 kg of CO₂."
    },
    {
        question: "Which country has the highest per capita carbon emissions?",
        options: ["China", "USA", "Qatar", "India"],
        correct: 2,
        explanation: "Qatar has the highest per capita emissions due to oil/gas industry."
    },
    {
        question: "How long does it take for a plastic bottle to decompose?",
        options: ["50 years", "100 years", "450 years", "1000 years"],
        correct: 2,
        explanation: "Plastic bottles take approximately 450 years to decompose."
    },
    {
        question: "What temperature rise are we trying to limit to under Paris Agreement?",
        options: ["0.5°C", "1.5°C", "2.5°C", "3.5°C"],
        correct: 1,
        explanation: "The Paris Agreement aims to limit warming to 1.5°C above pre-industrial levels."
    },
    {
        question: "What is the term for planting trees to offset carbon emissions?",
        options: ["Carbon capture", "Carbon offset", "Reforestation", "All of the above"],
        correct: 3,
        explanation: "All these terms relate to using trees to reduce atmospheric CO₂."
    },
    {
        question: "Which renewable energy source produces the most electricity globally?",
        options: ["Solar", "Wind", "Hydropower", "Geothermal"],
        correct: 2,
        explanation: "Hydropower is still the largest renewable electricity source globally."
    },
    {
        question: "How much of Earth's surface is covered by forests?",
        options: ["10%", "21%", "31%", "45%"],
        correct: 2,
        explanation: "About 31% of Earth's land surface is covered by forests."
    },
    {
        question: "What is the main greenhouse gas from agriculture?",
        options: ["CO₂", "Methane", "Nitrous oxide", "Water vapor"],
        correct: 1,
        explanation: "Methane from livestock is the primary agricultural greenhouse gas."
    },
    {
        question: "How much food is wasted globally each year?",
        options: ["10%", "20%", "33%", "50%"],
        correct: 2,
        explanation: "About one-third of all food produced globally is lost or wasted."
    },
    {
        question: "Which appliance uses the most energy in a typical home?",
        options: ["TV", "Refrigerator", "Air conditioner", "Washing machine"],
        correct: 2,
        explanation: "Air conditioning typically uses the most energy in homes."
    }
]

export default function RankedBattlesPage() {
    const toast = useToast()
    const { isOpen: isTournamentOpen, onOpen: onTournamentOpen, onClose: onTournamentClose } = useDisclosure()
    const { isOpen: isBotMatch, onOpen: onBotMatchOpen, onClose: onBotMatchClose } = useDisclosure()
    const { isOpen: isBattleArena, onOpen: onBattleArenaOpen, onClose: onBattleArenaClose } = useDisclosure()

    // Use global wallet context
    const { connected, publicKey, connect } = useWallet()
    const { totalCO2Saved } = useCarbon()

    const [loading, setLoading] = useState(false)
    const [inQueue, setInQueue] = useState(false)
    const [queueTime, setQueueTime] = useState(0)
    const [playerRank, setPlayerRank] = useState<PlayerRank | null>(null)
    const [currentBattle, setCurrentBattle] = useState<Battle | null>(null)
    const [activeBattles, setActiveBattles] = useState<Battle[]>([])
    const [leaderboard, setLeaderboard] = useState<any[]>([])
    const [tournaments, setTournaments] = useState<Tournament[]>([])
    const [season, setSeason] = useState<any>(null)
    const [tournamentName, setTournamentName] = useState('')

    // Bot match state
    const [botOpponent, setBotOpponent] = useState<{ name: string; elo: number; tier: string } | null>(null)
    const [battleStarting, setBattleStarting] = useState(false)

    // BATTLE GAME STATE - Interactive eco-quiz
    const [battleActive, setBattleActive] = useState(false)
    const [playerScore, setPlayerScore] = useState(0)
    const [botScore, setBotScore] = useState(0)
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
    const [questionTimeLeft, setQuestionTimeLeft] = useState(10)
    const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
    const [showResult, setShowResult] = useState(false)
    const [battleQuestions, setBattleQuestions] = useState<typeof ECO_QUIZ_QUESTIONS>([])
    const [battleResult, setBattleResult] = useState<'win' | 'lose' | 'draw' | null>(null)

    // STAKED BATTLE MODE - Wager SAGE tokens against opponent
    const [isStakedMode, setIsStakedMode] = useState(false)
    const [stakeAmount, setStakeAmount] = useState(10)
    const { sageBalance } = useUser()
    const STAKE_OPTIONS = [5, 10, 25, 50, 100]

    const queueTimerRef = useRef<NodeJS.Timeout | null>(null)
    const battleTimerRef = useRef<NodeJS.Timeout | null>(null)

    const userId = 'demo-user-' + (typeof window !== 'undefined' ? localStorage.getItem('user_id') || Math.random().toString(36).substr(2, 6) : 'abc')

    useEffect(() => {
        if (typeof window !== 'undefined') {
            localStorage.setItem('user_id', userId.split('-').pop() || '')
        }
        fetchPlayerRank()
        fetchActiveBattles()
        fetchLeaderboard()
        fetchTournaments()
        fetchSeason()

        return () => {
            if (queueTimerRef.current) clearInterval(queueTimerRef.current)
        }
    }, [])

    // Queue timer with bot matching
    useEffect(() => {
        if (inQueue) {
            queueTimerRef.current = setInterval(() => {
                setQueueTime(prev => {
                    const newTime = prev + 1

                    // Check if we should match with bot
                    if (newTime >= BOT_MATCH_TIMEOUT_SECONDS) {
                        matchWithBot()
                    }

                    return newTime
                })
            }, 1000)
        } else {
            if (queueTimerRef.current) clearInterval(queueTimerRef.current)
            setQueueTime(0)
        }
        return () => {
            if (queueTimerRef.current) clearInterval(queueTimerRef.current)
        }
    }, [inQueue, playerRank])

    const matchWithBot = () => {
        if (!playerRank) return

        // Generate bot opponent based on user's rank
        const botElo = calculateBotElo(playerRank.elo, playerRank.tier)
        const botTier = getBotTier(botElo)
        const botName = generateBotName()

        setBotOpponent({
            name: botName,
            elo: botElo,
            tier: botTier
        })

        setInQueue(false)
        onBotMatchOpen()

        toast({
            title: '🤖 Bot Opponent Found!',
            description: `No players available. AI opponent ${botName} matched!`,
            status: 'info',
            duration: 3000
        })
    }

    const startBotBattle = async () => {
        if (!botOpponent || !playerRank) return

        setBattleStarting(true)

        try {
            // Create battle with bot
            const res = await fetch(`${API_URL}/api/v1/battle/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: 'ranked',
                    is_ranked: true,
                    challenger_id: userId,
                    challenger_name: `Player_${userId.slice(-6)}`,
                    challenger_elo: playerRank.elo,
                    challenger_tier: playerRank.tier,
                    is_bot_match: true,
                    bot_opponent: botOpponent,
                    stake_tokens: 10,
                    wallet_address: publicKey
                })
            })

            if (res.ok) {
                const data = await res.json()
                setCurrentBattle(data)
                onBotMatchClose()

                toast({
                    title: '⚔️ Battle Started!',
                    description: `VS ${botOpponent.name} (${botOpponent.tier?.toUpperCase()})`,
                    status: 'success',
                    duration: 3000
                })

                // Simulate battle in progress
                simulateBotBattle(data.battle_code || data.id)
            }
        } catch (error) {
            toast({ title: 'Battle creation failed', status: 'error' })
        } finally {
            setBattleStarting(false)
        }
    }

    const simulateBotBattle = async (battleId: string) => {
        // Fetch questions from Groq AI based on player's tier
        let questions = ECO_QUIZ_QUESTIONS // Fallback

        try {
            const res = await fetch(`${API_URL}/api/v1/battle/generate-questions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tier: playerRank?.tier || 'silver',
                    count: 5
                })
            })

            if (res.ok) {
                const data = await res.json()
                if (data.questions && data.questions.length > 0) {
                    questions = data.questions
                    toast({
                        title: `🧠 AI Questions Generated`,
                        description: `Difficulty: ${data.difficulty.toUpperCase()} | Source: ${data.source === 'groq_ai' ? 'Groq AI' : 'Fallback'}`,
                        status: 'info',
                        duration: 2000
                    })
                }
            }
        } catch (error) {
            console.error('Failed to fetch AI questions, using fallback:', error)
        }

        // Shuffle and set questions
        const shuffled = [...questions].sort(() => Math.random() - 0.5).slice(0, 5)
        setBattleQuestions(shuffled)
        setCurrentQuestionIndex(0)
        setPlayerScore(0)
        setBotScore(0)
        setQuestionTimeLeft(10)
        setSelectedAnswer(null)
        setShowResult(false)
        setBattleResult(null)
        setBattleActive(true)
        onBattleArenaOpen()

        // Start the question timer
        startQuestionTimer()
    }

    const startQuestionTimer = () => {
        if (battleTimerRef.current) clearInterval(battleTimerRef.current)
        setQuestionTimeLeft(10)

        battleTimerRef.current = setInterval(() => {
            setQuestionTimeLeft(prev => {
                if (prev <= 1) {
                    // Time's up - auto-submit no answer
                    handleAnswerTimeout()
                    return 10
                }
                return prev - 1
            })
        }, 1000)
    }

    const handleAnswerTimeout = () => {
        if (battleTimerRef.current) clearInterval(battleTimerRef.current)

        // Player didn't answer - bot gets the point if it would have answered correctly
        const currentQ = battleQuestions[currentQuestionIndex]
        if (!currentQ) return

        // Bot answers based on difficulty (higher tier = smarter bot)
        const botCorrectChance = botOpponent?.tier === 'champion' ? 0.9 :
            botOpponent?.tier === 'diamond' ? 0.8 :
                botOpponent?.tier === 'platinum' ? 0.7 :
                    botOpponent?.tier === 'gold' ? 0.6 : 0.5

        const botAnsweredCorrectly = Math.random() < botCorrectChance
        if (botAnsweredCorrectly) {
            setBotScore(prev => prev + 1)
        }

        setShowResult(true)

        // Move to next question after delay
        setTimeout(() => {
            moveToNextQuestion()
        }, 2000)
    }

    const handleAnswerSelect = (answerIndex: number) => {
        if (selectedAnswer !== null || showResult) return

        if (battleTimerRef.current) clearInterval(battleTimerRef.current)
        setSelectedAnswer(answerIndex)

        const currentQ = battleQuestions[currentQuestionIndex]
        if (!currentQ) return

        const playerCorrect = answerIndex === currentQ.correct

        // Bot answers based on difficulty
        const botCorrectChance = botOpponent?.tier === 'champion' ? 0.85 :
            botOpponent?.tier === 'diamond' ? 0.75 :
                botOpponent?.tier === 'platinum' ? 0.65 :
                    botOpponent?.tier === 'gold' ? 0.55 : 0.45

        const botAnsweredCorrectly = Math.random() < botCorrectChance

        // Update scores
        if (playerCorrect) {
            setPlayerScore(prev => prev + 1)
        }
        if (botAnsweredCorrectly) {
            setBotScore(prev => prev + 1)
        }

        setShowResult(true)

        // Visual feedback is now shown inline via option colors (green/red)
        // No toast needed - keeps UI clean

        // Move to next question after delay
        setTimeout(() => {
            moveToNextQuestion()
        }, 2000)
    }

    const moveToNextQuestion = () => {
        if (currentQuestionIndex >= battleQuestions.length - 1) {
            // Battle ended - determine winner
            endBattle()
        } else {
            setCurrentQuestionIndex(prev => prev + 1)
            setSelectedAnswer(null)
            setShowResult(false)
            startQuestionTimer()
        }
    }

    const endBattle = () => {
        if (battleTimerRef.current) clearInterval(battleTimerRef.current)
        setBattleActive(false)

        let result: 'win' | 'lose' | 'draw'
        let eloChange: number

        if (playerScore > botScore) {
            result = 'win'
            eloChange = 15 + Math.floor((playerScore - botScore) * 3) // Bonus for margin
        } else if (playerScore < botScore) {
            result = 'lose'
            eloChange = -10 - Math.floor((botScore - playerScore) * 2) // Penalty for margin
        } else {
            result = 'draw'
            eloChange = 0
        }

        setBattleResult(result)

        // Calculate stake winnings
        const stakeWinnings = isStakedMode && result === 'win' ? stakeAmount * 2 : 0
        const stakeLoss = isStakedMode && result === 'lose' ? stakeAmount : 0

        // Process stake transaction if in staked mode
        if (isStakedMode) {
            // Get username from Supabase session for API call
            let tokenUserId = 'demo-user'
            try {
                const authData = localStorage.getItem('sb-syyyxrakjbscyzcyixqp-auth-token')
                if (authData) {
                    const parsed = JSON.parse(authData)
                    const email = parsed?.user?.email || ''
                    if (email) tokenUserId = email.split('@')[0]
                }
            } catch (e) { }

            if (result === 'win') {
                // Award winnings (stake + opponent's stake)
                fetch(`${API_URL}/api/v1/tokens/earn`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: tokenUserId,
                        action: 'carbon_battle_win',
                        amount: stakeWinnings
                    })
                }).catch(err => console.error('Failed to award stake winnings:', err))
            } else if (result === 'lose') {
                // Deduct stake (negative earn = spend)
                fetch(`${API_URL}/api/v1/tokens/earn`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: tokenUserId,
                        action: 'carbon_battle_loss',
                        amount: -stakeLoss
                    })
                }).catch(err => console.error('Failed to deduct stake:', err))
            }
            // Draw = stake returned, no transaction needed
        }

        // Update player rank
        if (playerRank) {
            setPlayerRank({
                ...playerRank,
                elo: Math.max(0, playerRank.elo + eloChange),
                wins: result === 'win' ? playerRank.wins + 1 : playerRank.wins,
                losses: result === 'lose' ? playerRank.losses + 1 : playerRank.losses,
                streak: result === 'win' ? playerRank.streak + 1 : 0
            })
        }

        // Show result with stake info
        setTimeout(() => {
            const stakeMessage = isStakedMode
                ? result === 'win'
                    ? ` | +${stakeWinnings} SAGE 💰`
                    : result === 'lose'
                        ? ` | -${stakeLoss} SAGE`
                        : ' | Stake returned'
                : ''

            toast({
                title: result === 'win' ? '🎉 VICTORY!' : result === 'lose' ? '😔 Defeat' : '🤝 Draw!',
                description: result === 'win'
                    ? `You beat ${botOpponent?.name}! +${eloChange} ELO${stakeMessage}`
                    : result === 'lose'
                        ? `${botOpponent?.name} won. ${eloChange} ELO${stakeMessage}`
                        : `Evenly matched! No ELO change.${stakeMessage}`,
                status: result === 'win' ? 'success' : result === 'lose' ? 'warning' : 'info',
                duration: 5000
            })

            // Reset staked mode after battle
            setIsStakedMode(false)
            setCurrentBattle(null)
            fetchLeaderboard()
        }, 500)
    }

    const closeBattleArena = () => {
        if (battleTimerRef.current) clearInterval(battleTimerRef.current)
        setBattleActive(false)
        setBotOpponent(null)
        setCurrentBattle(null)
        onBattleArenaClose()
    }

    const fetchPlayerRank = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/ranked/player/${userId}`)
            if (res.ok) {
                const data = await res.json()
                setPlayerRank(data)
            }
        } catch (error) {
            // Use default rank
            setPlayerRank({
                elo: 1000,
                tier: 'silver',
                division: 4,
                wins: 0,
                losses: 0,
                streak: 0,
                peak_elo: 1000,
                is_placed: false,
                elo_to_next_tier: 200,
                next_tier: 'gold',
                global_rank: 1,
                percentile: 0
            })
        }
    }

    const fetchActiveBattles = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/active?mode=ranked`)
            if (res.ok) {
                const data = await res.json()
                setActiveBattles(data.battles || [])
            }
        } catch (error) {
            console.error('Error fetching battles:', error)
        }
    }

    const fetchLeaderboard = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/ranked/leaderboard?limit=20`)
            if (res.ok) {
                const data = await res.json()
                setLeaderboard(data.leaderboard || [])
            }
        } catch (error) {
            console.error('Error fetching leaderboard:', error)
        }
    }

    const fetchTournaments = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/tournaments?status=registration`)
            if (res.ok) {
                const data = await res.json()
                setTournaments(data.tournaments || [])
            }
        } catch (error) {
            console.error('Error fetching tournaments:', error)
        }
    }

    const fetchSeason = async () => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/seasons/current`)
            if (res.ok) {
                const data = await res.json()
                setSeason(data)
            }
        } catch (error) {
            console.error('Error fetching season:', error)
        }
    }

    const joinRankedQueue = async () => {
        setLoading(true)
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/ranked/queue`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    wallet_address: publicKey || undefined
                })
            })

            if (res.ok) {
                const data = await res.json()

                if (data.status === 'matched') {
                    setCurrentBattle(data.battle_code)
                    toast({
                        title: '⚔️ Match Found!',
                        description: `Opponent: ${data.opponent.tier} (${data.opponent.elo} ELO)`,
                        status: 'success',
                        duration: 3000
                    })
                } else {
                    setInQueue(true)
                    toast({
                        title: '🔍 Searching...',
                        description: `Looking for opponent (bot match in ${BOT_MATCH_TIMEOUT_SECONDS}s)`,
                        status: 'info',
                        duration: 2000
                    })
                }
            } else {
                // No real players - just start queue which will auto-match bot
                setInQueue(true)
                toast({
                    title: '🔍 Searching...',
                    description: `AI opponent in ${BOT_MATCH_TIMEOUT_SECONDS}s if no match`,
                    status: 'info',
                    duration: 2000
                })
            }
        } catch (error) {
            // Start queue anyway for bot matching
            setInQueue(true)
        } finally {
            setLoading(false)
        }
    }

    const leaveQueue = () => {
        setInQueue(false)
        toast({ title: 'Left queue', status: 'info', duration: 1500 })
    }

    const createTournament = async () => {
        if (!tournamentName) return
        setLoading(true)
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/tournaments/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: tournamentName, max_players: 8, entry_fee: 50 })
            })
            if (res.ok) {
                toast({ title: '🏆 Tournament Created!', status: 'success' })
                onTournamentClose()
                fetchTournaments()
            }
        } catch (error) {
            toast({ title: 'Error', status: 'error' })
        } finally {
            setLoading(false)
        }
    }

    const joinTournament = async (tournamentId: string) => {
        try {
            const res = await fetch(`${API_URL}/api/v1/battle/tournaments/${tournamentId}/join`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ tournament_id: tournamentId, user_id: userId, wallet_address: publicKey })
            })
            if (res.ok) {
                toast({ title: 'Joined tournament!', status: 'success' })
                fetchTournaments()
            }
        } catch (error) {
            toast({ title: 'Already joined or error', status: 'error' })
        }
    }

    const getTierBadge = (tier: string, size: string = 'md') => (
        <Badge
            colorScheme={
                tier === 'champion' ? 'purple' :
                    tier === 'diamond' ? 'blue' :
                        tier === 'platinum' ? 'cyan' :
                            tier === 'gold' ? 'yellow' :
                                tier === 'silver' ? 'gray' :
                                    tier === 'bronze' ? 'orange' : 'gray'
            }
            fontSize={size === 'lg' ? 'xl' : 'md'}
            px={size === 'lg' ? 4 : 2}
            py={size === 'lg' ? 2 : 1}
            borderRadius="full"
        >
            {TIER_ICONS[tier] || '🔩'} {tier?.toUpperCase()}
        </Badge>
    )

    return (
        <Box minH="100vh" bg="gray.50" p={6}>
            <VStack spacing={6} align="stretch">
                {/* Header */}
                <Flex justify="space-between" align="center">
                    <Box>
                        <Heading size="xl" mb={1} color="gray.800">⚔️ Ranked Battles</Heading>
                        <Text color="gray.600">Compete for ELO and climb the ranks!</Text>
                    </Box>
                    <HStack>
                        {season && (
                            <Card bg="white" px={4} py={2} boxShadow="sm">
                                <HStack>
                                    <Text fontWeight="bold" color="gray.700">{season.name}</Text>
                                    <Badge colorScheme="green">{season.days_remaining} DAYS LEFT</Badge>
                                </HStack>
                            </Card>
                        )}
                        {!connected && (
                            <Button colorScheme="purple" onClick={connect} leftIcon={<Text>👻</Text>}>
                                Connect Wallet
                            </Button>
                        )}
                    </HStack>
                </Flex>

                {/* Bot Timer Info */}
                <Alert status="info" borderRadius="xl" bg="blue.50">
                    <AlertIcon />
                    <Text fontSize="sm">
                        🤖 <strong>AI Bot Matching:</strong> If no opponent found in {BOT_MATCH_TIMEOUT_SECONDS}s, you'll be matched with an AI bot of similar skill level!
                    </Text>
                </Alert>

                {/* Player Rank Card */}
                {playerRank && (
                    <MotionCard
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        bg="white"
                        borderRadius="2xl"
                        boxShadow="lg"
                        overflow="hidden"
                        border="2px solid"
                        borderColor={`${TIER_COLORS[playerRank.tier] || 'gray.200'}`}
                    >
                        <CardBody>
                            <Grid templateColumns={{ base: '1fr', md: '1fr auto 1fr' }} gap={8} alignItems="center">
                                {/* Rank Info */}
                                <VStack align="start" spacing={4}>
                                    <HStack>
                                        {getTierBadge(playerRank.tier, 'lg')}
                                        <Text fontSize="lg" color="gray.500">Division {playerRank.division}</Text>
                                    </HStack>
                                    <Box>
                                        <Text fontSize="4xl" fontWeight="black" color="gray.800">{playerRank.elo}</Text>
                                        <Text fontSize="sm" color="gray.500">ELO Rating</Text>
                                    </Box>
                                    {playerRank.next_tier && (
                                        <Box w="full">
                                            <HStack justify="space-between" mb={1}>
                                                <Text fontSize="sm" color="gray.600">To {playerRank.next_tier}</Text>
                                                <Text fontSize="sm" color="gray.600">{playerRank.elo_to_next_tier} ELO</Text>
                                            </HStack>
                                            <Progress
                                                value={100 - (playerRank.elo_to_next_tier / 200) * 100}
                                                colorScheme="green"
                                                borderRadius="full"
                                                size="sm"
                                            />
                                        </Box>
                                    )}
                                </VStack>

                                {/* Queue Button */}
                                <VStack>
                                    {inQueue ? (
                                        <VStack>
                                            <CircularProgress value={(queueTime / BOT_MATCH_TIMEOUT_SECONDS) * 100} color="green.400" size="100px">
                                                <CircularProgressLabel fontWeight="bold">{queueTime}s</CircularProgressLabel>
                                            </CircularProgress>
                                            <Text color="gray.600">Finding opponent...</Text>
                                            <Text fontSize="xs" color="gray.400">Bot match in {BOT_MATCH_TIMEOUT_SECONDS - queueTime}s</Text>
                                            <Button colorScheme="red" size="sm" onClick={leaveQueue}>Cancel</Button>
                                        </VStack>
                                    ) : currentBattle ? (
                                        <VStack>
                                            <Spinner size="xl" color="green.400" />
                                            <Text color="gray.600">Battle in progress...</Text>
                                        </VStack>
                                    ) : (
                                        <VStack spacing={4}>
                                            {/* Staked Battle Mode Toggle */}
                                            <Card
                                                bg={isStakedMode ? 'linear-gradient(135deg, rgba(234, 179, 8, 0.1) 0%, rgba(251, 191, 36, 0.1) 100%)' : 'gray.50'}
                                                border="2px solid"
                                                borderColor={isStakedMode ? 'yellow.400' : 'gray.200'}
                                                borderRadius="xl"
                                                p={3}
                                                w="full"
                                                cursor="pointer"
                                                onClick={() => setIsStakedMode(!isStakedMode)}
                                                transition="all 0.2s"
                                                _hover={{ borderColor: 'yellow.400', transform: 'scale(1.02)' }}
                                            >
                                                <HStack justify="space-between">
                                                    <HStack>
                                                        <Text fontSize="xl">💰</Text>
                                                        <VStack align="start" spacing={0}>
                                                            <Text fontWeight="bold" fontSize="sm" color={isStakedMode ? 'yellow.600' : 'gray.600'}>
                                                                Staked Battle
                                                            </Text>
                                                            <Text fontSize="xs" color="gray.500">
                                                                Wager SAGE • Winner takes all
                                                            </Text>
                                                        </VStack>
                                                    </HStack>
                                                    <Box
                                                        w="40px"
                                                        h="22px"
                                                        borderRadius="full"
                                                        bg={isStakedMode ? 'yellow.400' : 'gray.300'}
                                                        position="relative"
                                                        transition="all 0.2s"
                                                    >
                                                        <Box
                                                            w="18px"
                                                            h="18px"
                                                            borderRadius="full"
                                                            bg="white"
                                                            position="absolute"
                                                            top="2px"
                                                            left={isStakedMode ? '20px' : '2px'}
                                                            transition="all 0.2s"
                                                            boxShadow="sm"
                                                        />
                                                    </Box>
                                                </HStack>
                                            </Card>

                                            {/* Stake Amount Selection (shown when staked mode is enabled) */}
                                            <AnimatePresence>
                                                {isStakedMode && (
                                                    <MotionBox
                                                        initial={{ opacity: 0, height: 0 }}
                                                        animate={{ opacity: 1, height: 'auto' }}
                                                        exit={{ opacity: 0, height: 0 }}
                                                        w="full"
                                                    >
                                                        <VStack spacing={3} align="stretch">
                                                            <HStack justify="space-between">
                                                                <Text fontSize="sm" fontWeight="600" color="gray.600">
                                                                    Wager Amount
                                                                </Text>
                                                                <Badge colorScheme="green" borderRadius="full" px={2}>
                                                                    Balance: {sageBalance} SAGE
                                                                </Badge>
                                                            </HStack>
                                                            <HStack spacing={2} justify="center">
                                                                {STAKE_OPTIONS.map((amount) => (
                                                                    <Button
                                                                        key={amount}
                                                                        size="sm"
                                                                        variant={stakeAmount === amount ? 'solid' : 'outline'}
                                                                        colorScheme={stakeAmount === amount ? 'yellow' : 'gray'}
                                                                        onClick={() => setStakeAmount(amount)}
                                                                        isDisabled={sageBalance < amount}
                                                                        borderRadius="full"
                                                                        px={3}
                                                                    >
                                                                        {amount}
                                                                    </Button>
                                                                ))}
                                                            </HStack>
                                                            <Box
                                                                bg="green.50"
                                                                borderRadius="lg"
                                                                p={2}
                                                                textAlign="center"
                                                            >
                                                                <Text fontSize="xs" color="green.600" fontWeight="600">
                                                                    🏆 Win: +{stakeAmount * 2} SAGE (2x)
                                                                </Text>
                                                            </Box>
                                                        </VStack>
                                                    </MotionBox>
                                                )}
                                            </AnimatePresence>

                                            {/* Find Match Button */}
                                            <Button
                                                size="lg"
                                                bg={isStakedMode ? 'linear-gradient(135deg, #eab308 0%, #f59e0b 100%)' : 'linear-gradient(135deg, #0d9488 0%, #10b981 100%)'}
                                                color="white"
                                                px={12}
                                                py={8}
                                                fontSize="xl"
                                                onClick={joinRankedQueue}
                                                isLoading={loading}
                                                isDisabled={isStakedMode && sageBalance < stakeAmount}
                                                leftIcon={<Text>{isStakedMode ? '💰' : '⚔️'}</Text>}
                                                _hover={{ transform: 'scale(1.05)', opacity: 0.9 }}
                                                transition="all 0.2s"
                                                boxShadow="lg"
                                            >
                                                {isStakedMode ? `Stake ${stakeAmount} & Battle` : 'Find Match'}
                                            </Button>
                                        </VStack>
                                    )}
                                </VStack>

                                {/* Stats */}
                                <SimpleGrid columns={2} spacing={4}>
                                    <Stat>
                                        <StatLabel color="gray.500">Wins</StatLabel>
                                        <StatNumber color="green.500">{playerRank.wins}</StatNumber>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="gray.500">Losses</StatLabel>
                                        <StatNumber color="red.400">{playerRank.losses}</StatNumber>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="gray.500">Streak</StatLabel>
                                        <StatNumber color={playerRank.streak > 0 ? 'orange.400' : 'gray.400'}>
                                            {playerRank.streak > 0 ? `🔥 ${playerRank.streak}` : playerRank.streak}
                                        </StatNumber>
                                    </Stat>
                                    <Stat>
                                        <StatLabel color="gray.500">Top %</StatLabel>
                                        <StatNumber color="gray.700">{playerRank.percentile}%</StatNumber>
                                    </Stat>
                                </SimpleGrid>
                            </Grid>
                        </CardBody>
                    </MotionCard>
                )}

                {/* Tabs */}
                <Tabs variant="soft-rounded" colorScheme="green">
                    <TabList bg="white" p={2} borderRadius="xl" boxShadow="sm">
                        <Tab>🏆 Leaderboard</Tab>
                        <Tab>⚔️ Active Battles</Tab>
                        <Tab>🎯 Tournaments</Tab>
                    </TabList>

                    <TabPanels mt={4}>
                        {/* Leaderboard */}
                        <TabPanel p={0}>
                            <Card bg="white" borderRadius="xl" boxShadow="sm">
                                <CardHeader>
                                    <Heading size="md" color="gray.800">Season Leaderboard</Heading>
                                </CardHeader>
                                <CardBody pt={0}>
                                    <VStack spacing={2} align="stretch">
                                        {leaderboard.map((player, i) => (
                                            <HStack
                                                key={player.user_id}
                                                p={3}
                                                bg={player.user_id === userId ? 'green.50' : 'gray.50'}
                                                borderRadius="lg"
                                                justify="space-between"
                                                border={player.user_id === userId ? '2px solid' : 'none'}
                                                borderColor="green.300"
                                            >
                                                <HStack>
                                                    <Text fontWeight="bold" fontSize="xl" w="40px" color={i < 3 ? 'yellow.500' : 'gray.500'}>
                                                        #{player.rank}
                                                    </Text>
                                                    <Avatar size="sm" name={player.user_id} />
                                                    <VStack align="start" spacing={0}>
                                                        <Text fontWeight="medium" color="gray.800">
                                                            Player_{player.user_id?.slice(0, 6)}
                                                        </Text>
                                                        <HStack spacing={1}>
                                                            {getTierBadge(player.tier)}
                                                            <Text fontSize="sm" color="gray.500">Div {player.division}</Text>
                                                        </HStack>
                                                    </VStack>
                                                </HStack>
                                                <HStack spacing={6}>
                                                    <VStack spacing={0}>
                                                        <Text fontWeight="bold" color="gray.800">{player.elo}</Text>
                                                        <Text fontSize="xs" color="gray.500">ELO</Text>
                                                    </VStack>
                                                    <VStack spacing={0}>
                                                        <Text color="green.500">{player.wins}W</Text>
                                                        <Text fontSize="xs" color="gray.500">{player.win_rate}%</Text>
                                                    </VStack>
                                                    <VStack spacing={0}>
                                                        <Text color={player.streak > 0 ? 'orange.400' : 'gray.400'}>
                                                            {player.streak > 0 ? `🔥${player.streak}` : '-'}
                                                        </Text>
                                                        <Text fontSize="xs" color="gray.500">streak</Text>
                                                    </VStack>
                                                </HStack>
                                            </HStack>
                                        ))}
                                        {leaderboard.length === 0 && (
                                            <Text textAlign="center" color="gray.500" py={8}>
                                                No ranked games played yet. Be the first!
                                            </Text>
                                        )}
                                    </VStack>
                                </CardBody>
                            </Card>
                        </TabPanel>

                        {/* Active Battles */}
                        <TabPanel p={0}>
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                {activeBattles.map((battle) => (
                                    <Card key={battle.id} bg="white" borderRadius="xl" boxShadow="sm">
                                        <CardBody>
                                            <HStack justify="space-between" mb={3}>
                                                <Badge colorScheme="red">🔴 LIVE</Badge>
                                                <HStack>
                                                    {battle.is_bot && <Badge colorScheme="purple">🤖 VS BOT</Badge>}
                                                    <Text fontFamily="mono" color="gray.500">{battle.battle_code}</Text>
                                                </HStack>
                                            </HStack>
                                            <Grid templateColumns="1fr auto 1fr" gap={4} alignItems="center">
                                                <VStack>
                                                    <Avatar name={battle.challenger_name} />
                                                    <Text fontSize="sm" color="gray.700">{battle.challenger_name}</Text>
                                                    {battle.challenger_tier && getTierBadge(battle.challenger_tier)}
                                                </VStack>
                                                <VStack>
                                                    <Text fontSize="xl" fontWeight="bold" color="gray.700">VS</Text>
                                                    <Text fontSize="sm" color="gray.500">
                                                        {Math.floor(battle.time_remaining_seconds / 60)}m left
                                                    </Text>
                                                </VStack>
                                                <VStack>
                                                    <Avatar name={battle.opponent_name} />
                                                    <Text fontSize="sm" color="gray.700">{battle.opponent_name || '???'}</Text>
                                                    {battle.opponent_tier && getTierBadge(battle.opponent_tier)}
                                                </VStack>
                                            </Grid>
                                            <Button w="full" mt={4} colorScheme="blue" variant="outline">
                                                👁️ Spectate
                                            </Button>
                                        </CardBody>
                                    </Card>
                                ))}
                                {activeBattles.length === 0 && (
                                    <Text textAlign="center" color="gray.500" py={8} gridColumn="span 2">
                                        No active ranked battles. Start one!
                                    </Text>
                                )}
                            </SimpleGrid>
                        </TabPanel>

                        {/* Tournaments */}
                        <TabPanel p={0}>
                            <Flex justify="space-between" mb={4}>
                                <Heading size="md" color="gray.800">Open Tournaments</Heading>
                                <Button colorScheme="green" onClick={onTournamentOpen}>+ Create Tournament</Button>
                            </Flex>
                            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                                {tournaments.map((tourn) => (
                                    <Card key={tourn.id} bg="white" borderRadius="xl" boxShadow="sm">
                                        <CardBody>
                                            <VStack align="stretch" spacing={3}>
                                                <HStack justify="space-between">
                                                    <Heading size="sm" color="gray.800">{tourn.name}</Heading>
                                                    <Badge colorScheme="blue">{tourn.status}</Badge>
                                                </HStack>
                                                <HStack justify="space-between">
                                                    <Text color="gray.500">Players</Text>
                                                    <Text fontWeight="bold" color="gray.700">{tourn.players.length}/{tourn.max_players}</Text>
                                                </HStack>
                                                <HStack justify="space-between">
                                                    <Text color="gray.500">Entry Fee</Text>
                                                    <Text fontWeight="bold" color="gray.700">{tourn.entry_fee} $SAGE</Text>
                                                </HStack>
                                                <HStack justify="space-between">
                                                    <Text color="gray.500">Prize Pool</Text>
                                                    <Text fontWeight="bold" color="green.500">{tourn.prize_pool} $SAGE</Text>
                                                </HStack>
                                                <Progress value={(tourn.players.length / tourn.max_players) * 100} colorScheme="green" borderRadius="full" />
                                                <Button
                                                    colorScheme="green"
                                                    onClick={() => joinTournament(tourn.id)}
                                                    isDisabled={tourn.players.includes(userId)}
                                                >
                                                    {tourn.players.includes(userId) ? '✅ Joined' : 'Join Tournament'}
                                                </Button>
                                            </VStack>
                                        </CardBody>
                                    </Card>
                                ))}
                                {tournaments.length === 0 && (
                                    <Text textAlign="center" color="gray.500" py={8} gridColumn="span 2">
                                        No tournaments open. Create one!
                                    </Text>
                                )}
                            </SimpleGrid>
                        </TabPanel>
                    </TabPanels>
                </Tabs>
            </VStack>

            {/* Bot Match Modal */}
            <Modal isOpen={isBotMatch} onClose={onBotMatchClose} isCentered size="md">
                <ModalOverlay bg="blackAlpha.600" />
                <ModalContent>
                    <ModalHeader textAlign="center">🤖 AI Opponent Found!</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        {botOpponent && (
                            <VStack spacing={6} py={4}>
                                <HStack spacing={8} justify="center">
                                    <VStack>
                                        <Avatar size="lg" name={`Player_${userId.slice(-6)}`} bg="green.100" />
                                        <Text fontWeight="bold">You</Text>
                                        {playerRank && getTierBadge(playerRank.tier)}
                                        <Text color="gray.500">{playerRank?.elo} ELO</Text>
                                    </VStack>
                                    <Text fontSize="2xl" fontWeight="bold" color="gray.400">VS</Text>
                                    <VStack>
                                        <Avatar size="lg" name={botOpponent.name} bg="purple.100" />
                                        <HStack>
                                            <Text fontWeight="bold">{botOpponent.name}</Text>
                                            <Badge colorScheme="purple" fontSize="xs">🤖</Badge>
                                        </HStack>
                                        {getTierBadge(botOpponent.tier)}
                                        <Text color="gray.500">{botOpponent.elo} ELO</Text>
                                    </VStack>
                                </HStack>
                                <Alert status="info" borderRadius="lg">
                                    <AlertIcon />
                                    <Text fontSize="sm">
                                        Bot difficulty matches your rank ({playerRank?.tier?.toUpperCase()})
                                    </Text>
                                </Alert>
                            </VStack>
                        )}
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onBotMatchClose}>Cancel</Button>
                        <Button colorScheme="green" onClick={startBotBattle} isLoading={battleStarting}>
                            ⚔️ Start Battle
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* Create Tournament Modal */}
            <Modal isOpen={isTournamentOpen} onClose={onTournamentClose}>
                <ModalOverlay />
                <ModalContent>
                    <ModalHeader>🏆 Create Tournament</ModalHeader>
                    <ModalCloseButton />
                    <ModalBody>
                        <VStack spacing={4}>
                            <Box w="full">
                                <Text mb={2} color="gray.600">Tournament Name</Text>
                                <Input
                                    placeholder="Carbon Champions Cup"
                                    value={tournamentName}
                                    onChange={(e) => setTournamentName(e.target.value)}
                                />
                            </Box>
                            <Box w="full" p={4} bg="gray.50" borderRadius="lg">
                                <SimpleGrid columns={2} spacing={4}>
                                    <VStack>
                                        <Text color="gray.500">Max Players</Text>
                                        <Text fontWeight="bold">8</Text>
                                    </VStack>
                                    <VStack>
                                        <Text color="gray.500">Entry Fee</Text>
                                        <Text fontWeight="bold">50 $SAGE</Text>
                                    </VStack>
                                </SimpleGrid>
                            </Box>
                        </VStack>
                    </ModalBody>
                    <ModalFooter>
                        <Button variant="ghost" mr={3} onClick={onTournamentClose}>Cancel</Button>
                        <Button colorScheme="green" onClick={createTournament} isLoading={loading} isDisabled={!tournamentName}>
                            Create
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* BATTLE ARENA MODAL - Interactive Eco-Quiz */}
            <Modal isOpen={isBattleArena} onClose={closeBattleArena} size="xl" closeOnOverlayClick={false}>
                <ModalOverlay bg="blackAlpha.800" />
                <ModalContent bg="gray.900" color="white" borderRadius="2xl">
                    <ModalHeader textAlign="center" borderBottom="1px solid" borderColor="gray.700">
                        <HStack justify="space-between">
                            <VStack align="start" spacing={0}>
                                <Text fontSize="sm" color="gray.400">Question {currentQuestionIndex + 1} of {battleQuestions.length}</Text>
                                <Text>🎯 Eco-Quiz Battle</Text>
                            </VStack>
                            <HStack spacing={4}>
                                <VStack spacing={0}>
                                    <Text fontSize="xs" color="gray.400">YOU</Text>
                                    <Text fontSize="2xl" fontWeight="bold" color="green.400">{playerScore}</Text>
                                </VStack>
                                <Text fontSize="xl" color="gray.500">-</Text>
                                <VStack spacing={0}>
                                    <Text fontSize="xs" color="gray.400">🤖 BOT</Text>
                                    <Text fontSize="2xl" fontWeight="bold" color="red.400">{botScore}</Text>
                                </VStack>
                            </HStack>
                        </HStack>
                    </ModalHeader>
                    <ModalBody py={8}>
                        {battleResult ? (
                            // Battle Result Screen
                            <VStack spacing={8} py={8}>
                                <MotionBox
                                    initial={{ scale: 0 }}
                                    animate={{ scale: 1 }}
                                    transition={{ type: 'spring' }}
                                >
                                    <Text fontSize="6xl">
                                        {battleResult === 'win' ? '🏆' : battleResult === 'lose' ? '😔' : '🤝'}
                                    </Text>
                                </MotionBox>
                                <Heading size="xl" color={battleResult === 'win' ? 'green.400' : battleResult === 'lose' ? 'red.400' : 'yellow.400'}>
                                    {battleResult === 'win' ? 'VICTORY!' : battleResult === 'lose' ? 'DEFEAT' : 'DRAW'}
                                </Heading>
                                <HStack spacing={8}>
                                    <VStack>
                                        <Text color="gray.400">Your Score</Text>
                                        <Text fontSize="3xl" fontWeight="bold" color="green.400">{playerScore}</Text>
                                    </VStack>
                                    <VStack>
                                        <Text color="gray.400">Bot Score</Text>
                                        <Text fontSize="3xl" fontWeight="bold" color="red.400">{botScore}</Text>
                                    </VStack>
                                </HStack>
                                <Button colorScheme="green" size="lg" onClick={closeBattleArena}>
                                    Continue
                                </Button>
                            </VStack>
                        ) : battleQuestions[currentQuestionIndex] ? (
                            // Active Question
                            <VStack spacing={6}>
                                {/* Timer */}
                                <HStack spacing={4}>
                                    <CircularProgress
                                        value={(questionTimeLeft / 10) * 100}
                                        color={questionTimeLeft <= 3 ? 'red.400' : 'green.400'}
                                        size="80px"
                                        thickness="8px"
                                    >
                                        <CircularProgressLabel fontSize="xl" fontWeight="bold">
                                            {questionTimeLeft}s
                                        </CircularProgressLabel>
                                    </CircularProgress>
                                    <VStack align="start" spacing={0}>
                                        <Text color="gray.400" fontSize="sm">Time Left</Text>
                                        <Text color={questionTimeLeft <= 3 ? 'red.400' : 'gray.300'} fontWeight="bold">
                                            {questionTimeLeft <= 3 ? 'Hurry up!' : 'Answer now!'}
                                        </Text>
                                    </VStack>
                                </HStack>

                                {/* Question */}
                                <Box w="full" p={6} bg="gray.800" borderRadius="xl">
                                    <Text fontSize="xl" fontWeight="bold" textAlign="center">
                                        {battleQuestions[currentQuestionIndex].question}
                                    </Text>
                                </Box>

                                {/* Answer Options */}
                                <SimpleGrid columns={2} spacing={4} w="full">
                                    {battleQuestions[currentQuestionIndex].options.map((option, idx) => {
                                        const isSelected = selectedAnswer === idx
                                        const isCorrect = idx === battleQuestions[currentQuestionIndex].correct
                                        const showCorrectness = showResult

                                        let buttonBg = 'gray.700'
                                        let buttonBorder = 'gray.600'

                                        if (showCorrectness) {
                                            if (isCorrect) {
                                                buttonBg = 'green.800'
                                                buttonBorder = 'green.400'
                                            } else if (isSelected && !isCorrect) {
                                                buttonBg = 'red.800'
                                                buttonBorder = 'red.400'
                                            }
                                        } else if (isSelected) {
                                            buttonBg = 'blue.700'
                                            buttonBorder = 'blue.400'
                                        }

                                        return (
                                            <MotionBox
                                                key={idx}
                                                whileHover={!showResult ? { scale: 1.02 } : {}}
                                                whileTap={!showResult ? { scale: 0.98 } : {}}
                                            >
                                                <Button
                                                    w="full"
                                                    h="auto"
                                                    py={4}
                                                    px={6}
                                                    bg={buttonBg}
                                                    border="2px solid"
                                                    borderColor={buttonBorder}
                                                    _hover={!showResult ? { bg: 'gray.600' } : {}}
                                                    onClick={() => handleAnswerSelect(idx)}
                                                    isDisabled={showResult}
                                                    whiteSpace="normal"
                                                    textAlign="left"
                                                >
                                                    <HStack w="full" spacing={3}>
                                                        <Badge
                                                            colorScheme={showCorrectness && isCorrect ? 'green' : showCorrectness && isSelected && !isCorrect ? 'red' : 'gray'}
                                                            fontSize="md"
                                                            px={2}
                                                        >
                                                            {String.fromCharCode(65 + idx)}
                                                        </Badge>
                                                        <Text color="white" flex={1}>{option}</Text>
                                                        {showCorrectness && isCorrect && <Text>✅</Text>}
                                                        {showCorrectness && isSelected && !isCorrect && <Text>❌</Text>}
                                                    </HStack>
                                                </Button>
                                            </MotionBox>
                                        )
                                    })}
                                </SimpleGrid>

                                {/* Show explanation after answering */}
                                {showResult && (
                                    <Box w="full" p={4} bg="blue.900" borderRadius="lg" mt={4}>
                                        <HStack>
                                            <Text fontSize="lg">💡</Text>
                                            <Text color="gray.300" fontSize="sm">
                                                {battleQuestions[currentQuestionIndex].explanation}
                                            </Text>
                                        </HStack>
                                    </Box>
                                )}
                            </VStack>
                        ) : (
                            <VStack py={8}>
                                <Spinner size="xl" color="green.400" />
                                <Text color="gray.400">Loading battle...</Text>
                            </VStack>
                        )}
                    </ModalBody>
                </ModalContent>
            </Modal>
        </Box>
    )
}
