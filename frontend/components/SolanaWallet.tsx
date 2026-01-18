'use client'

import { useState, useEffect } from 'react'
import { useWallet, useUser } from '@/lib/context/AppContext'
import {
    Box,
    Button,
    Heading,
    Text,
    VStack,
    HStack,
    Badge,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Divider,
    Progress,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'

const MotionBox = motion.create(Box)

interface WalletBalance {
    wallet_address: string
    sol_balance: number
    eco_tokens: number
    total_co2_saved: number
    rank: number | null
}

interface LeaderboardEntry {
    rank: number
    wallet_address: string
    eco_tokens: number
    total_co2_saved: number
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

const WalletIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M21 18v1c0 1.1-.9 2-2 2H5c-1.11 0-2-.9-2-2V5c0-1.1.89-2 2-2h14c1.1 0 2 .9 2 2v1h-9c-1.11 0-2 .9-2 2v8c0 1.1.89 2 2 2h9zm-9-2h10V8H12v8zm4-2.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z" />
    </svg>
)

const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8z" />
    </svg>
)

export default function SolanaWallet() {
    const { isOpen, onOpen, onClose } = useDisclosure()

    // Global Context
    const {
        connected: isConnected,
        publicKey: walletAddress,
        connect,
        disconnect,
        refreshBalance,
        connecting: isConnecting
    } = useWallet()

    const {
        id: userId,
        sageBalance,
        ecoPoints: ecoTokens, // map context name to component name
        persona
    } = useUser()

    // Local UI State
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([])
    const [showReward, setShowReward] = useState(false)
    const [lastRewardAmount, setLastRewardAmount] = useState(0) // Track the amount claimed
    const [solBalance, setSolBalance] = useState<number | null>(null)
    const [userRank, setUserRank] = useState<number | null>(null)
    const [totalCo2Saved, setTotalCo2Saved] = useState<number | null>(null)
    const [claiming, setClaiming] = useState(false)

    // Effects and functions to fetch data
    useEffect(() => {
        if (isOpen && walletAddress) { // Only fetch if modal is open and wallet is connected
            fetchLeaderboard()
            fetchWalletDetails() // Fetch Solana balance, rank, and CO2 saved
            if (refreshBalance) refreshBalance() // Refresh SAGE balance from context
        }
    }, [isOpen, walletAddress, refreshBalance])

    const fetchWalletDetails = async () => {
        if (!walletAddress) return
        try {
            const response = await fetch(`${API_URL}/api/v1/solana/balance/${walletAddress}`)
            if (response.ok) {
                const data: WalletBalance = await response.json()
                setSolBalance(data.sol_balance)
                setUserRank(data.rank)
                setTotalCo2Saved(data.total_co2_saved)
            } else {
                console.error('Failed to fetch wallet details:', response.statusText)
                setSolBalance(0)
                setUserRank(null)
                setTotalCo2Saved(0)
            }
        } catch (error) {
            console.error('Fetch wallet details error:', error)
            setSolBalance(0)
            setUserRank(null)
            setTotalCo2Saved(0)
        }
    }

    const fetchLeaderboard = async () => {
        try {
            const response = await fetch(`${API_URL}/api/v1/solana/leaderboard?limit=5`)
            if (response.ok) {
                const data = await response.json()
                setLeaderboard(data.leaderboard)
            }
        } catch (error) {
            console.error('Fetch leaderboard error:', error)
        }
    }

    const claimTokens = async () => {
        if (!walletAddress) {
            console.warn("Cannot claim: No wallet connected")
            return
        }

        // Check if already claimed (localStorage)
        const claimKey = `hasClaimed_${walletAddress}`
        if (localStorage.getItem(claimKey)) {
            console.log("Already claimed welcome bonus")
            return
        }

        // Immediately show success UI (optimistic update)
        setLastRewardAmount(25)
        setShowReward(true)
        localStorage.setItem(claimKey, 'true')
        setClaiming(true)

        // Auto-hide reward popup after 3 seconds
        setTimeout(() => setShowReward(false), 3000)

        // Fire-and-forget API call (don't block UI)
        fetch(`${API_URL}/api/v1/tokens/earn`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                user_id: userId || 'demo-user',
                action: 'first_scan',
                amount: 25,
                metadata: { wallet_address: walletAddress }
            })
        })
            .then(async (res) => {
                if (res.ok) {
                    const data = await res.json()
                    console.log("Backend claim recorded:", data)
                } else {
                    console.error("Backend claim failed:", res.status)
                }
            })
            .catch((err) => {
                console.error("Backend claim error:", err)
            })
            .finally(() => {
                setClaiming(false)
                // Refresh balance after a short delay
                setTimeout(() => {
                    if (refreshBalance) refreshBalance()
                }, 1000)
            })
    }

    // Check if user has already claimed on mount
    const hasClaimed = walletAddress ? localStorage.getItem(`hasClaimed_${walletAddress}`) === 'true' : false

    return (
        <>
            {/* Wallet Button */}
            <Button
                onClick={isConnected ? onOpen : connect}
                size="sm"
                bg={isConnected ? 'linear-gradient(135deg, #14f195 0%, #10b981 100%)' : 'gray.800'}
                color={isConnected ? 'gray.900' : 'white'}
                borderRadius="full"
                leftIcon={<WalletIcon />}
                _hover={{ opacity: 0.9 }}
                isLoading={isConnecting}
                loadingText="Connecting..."
            >
                {isConnected
                    ? `${(sageBalance ?? 0).toLocaleString()} SAGE`
                    : 'Connect Wallet'}
            </Button>

            {/* Reward Animation - Click to dismiss */}
            <AnimatePresence>
                {showReward && (
                    <MotionBox
                        position="fixed"
                        top="50%"
                        left="50%"
                        transform="translate(-50%, -50%)"
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        bg="rgba(16, 185, 129, 0.95)"
                        p={8}
                        borderRadius="2xl"
                        textAlign="center"
                        zIndex={9999}
                        boxShadow="0 20px 60px rgba(16, 185, 129, 0.4)"
                        onClick={() => setShowReward(false)}
                        cursor="pointer"
                    >
                        <Text fontSize="4xl" mb={2}>🎉</Text>
                        <Heading size="lg" color="white">+{lastRewardAmount} SAGE!</Heading>
                        <Text color="whiteAlpha.800" mt={2}>
                            Tokens claimed successfully!
                        </Text>
                        <Text color="whiteAlpha.600" fontSize="xs" mt={3}>
                            (tap to dismiss)
                        </Text>
                    </MotionBox>
                )}
            </AnimatePresence>

            {/* Wallet Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="md">
                <ModalOverlay backdropFilter="blur(10px)" />
                <ModalContent
                    bg="linear-gradient(135deg, #0a0f0d 0%, #0d1912 100%)"
                    borderRadius="xl"
                    border="1px solid"
                    borderColor="gray.800"
                >
                    <ModalHeader color="white">
                        <HStack>
                            <Box color="emerald.400"><LeafIcon /></Box>
                            <Text>ECO Wallet</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton color="gray.400" />

                    <ModalBody pb={6}>
                        <VStack gap={5} align="stretch">
                            {/* Balance Card */}
                            <Box
                                p={5}
                                bg="rgba(16, 185, 129, 0.1)"
                                borderRadius="xl"
                                border="1px solid"
                                borderColor="emerald.800"
                            >
                                <VStack gap={3}>
                                    <Text color="gray.400" fontSize="sm">
                                        ECO Token Balance
                                    </Text>
                                    <HStack>
                                        <Text fontSize="4xl" fontWeight="800" color="emerald.400">
                                            {(sageBalance ?? 0).toLocaleString()}
                                        </Text>
                                        <Text color="emerald.400" fontSize="lg">SAGE</Text>
                                    </HStack>
                                    {userRank && (
                                        <Badge colorScheme="green" fontSize="xs">
                                            🏆 Rank #{userRank}
                                        </Badge>
                                    )}
                                </VStack>
                            </Box>

                            {/* Stats */}
                            <HStack justify="space-around">
                                <VStack spacing={0}>
                                    <Text color="white" fontWeight="bold">
                                        {(totalCo2Saved || 0).toFixed(1)} kg
                                    </Text>
                                    <Text color="gray.500" fontSize="xs">CO₂ Saved</Text>
                                </VStack>
                                <VStack spacing={0}>
                                    <Text color="white" fontWeight="bold">
                                        {(solBalance || 0).toFixed(4)} SOL
                                    </Text>
                                    <Text color="gray.500" fontSize="xs">Balance</Text>
                                </VStack>
                            </HStack>

                            <Divider borderColor="gray.800" />

                            {/* Leaderboard */}
                            <Box>
                                <Text color="white" fontWeight="600" mb={3}>
                                    🏆 Leaderboard
                                </Text>
                                <VStack gap={2} align="stretch">
                                    {leaderboard.map((entry) => (
                                        <HStack
                                            key={entry.rank}
                                            justify="space-between"
                                            p={2}
                                            bg="rgba(255,255,255,0.02)"
                                            borderRadius="md"
                                        >
                                            <HStack>
                                                <Text color="gray.500" fontSize="sm" w="20px">
                                                    {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`}
                                                </Text>
                                                <Text color="gray.300" fontSize="sm">
                                                    {entry.wallet_address}
                                                </Text>
                                            </HStack>
                                            <Text color="emerald.400" fontWeight="600" fontSize="sm">
                                                {entry.eco_tokens} ECO
                                            </Text>
                                        </HStack>
                                    ))}
                                </VStack>
                            </Box>

                            {/* Actions */}
                            <VStack gap={2}>
                                {!hasClaimed && (
                                    <Button
                                        w="full"
                                        colorScheme="green"
                                        size="lg"
                                        onClick={claimTokens}
                                        isLoading={claiming}
                                        loadingText="Claiming..."
                                    >
                                        Claim Welcome Bonus (+25 SAGE)
                                    </Button>
                                )}
                                {hasClaimed && (
                                    <Button w="full" colorScheme="green" size="lg" isDisabled>
                                        ✓ Bonus Claimed!
                                    </Button>
                                )}
                                <Button
                                    w="full"
                                    variant="outline"
                                    colorScheme="red"
                                    size="sm"
                                    onClick={disconnect}
                                >
                                    Disconnect Wallet
                                </Button>
                            </VStack>

                            {/* Wallet Address */}
                            <Text color="gray.600" fontSize="xs" textAlign="center">
                                {walletAddress?.slice(0, 12)}...{walletAddress?.slice(-8)}
                            </Text>
                        </VStack>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </>
    )
}
