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
    Button,
    Badge,
    Progress,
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
    Link,
    Spinner,
    Image,
    Tooltip,
    CircularProgress,
    CircularProgressLabel,
} from '@chakra-ui/react'
import { motion, AnimatePresence, useAnimation } from 'framer-motion'

const MotionBox = motion.create(Box)
const MotionCard = motion.create(Card)

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

interface GameState {
    isActive: boolean
    score: number
    combo: number
    maxCombo: number
    timeLeft: number
    items: GameItem[]
    powerUps: string[]
    multiplier: number
}

interface GameItem {
    id: string
    type: 'eco' | 'carbon' | 'power' | 'bomb'
    x: number
    y: number
    co2: number
    points: number
    emoji: string
}

interface NFT {
    mint: string
    name: string
    tier: string
    co2Saved: number
    image: string
    txSignature: string
    explorerUrl: string
}

const ECO_ITEMS = [
    { type: 'eco', emoji: '🥗', co2: -2, points: 50, name: 'Salad' },
    { type: 'eco', emoji: '🚲', co2: -5, points: 100, name: 'Bicycle' },
    { type: 'eco', emoji: '🌱', co2: -3, points: 75, name: 'Plant' },
    { type: 'eco', emoji: '♻️', co2: -4, points: 80, name: 'Recycle' },
    { type: 'eco', emoji: '🌍', co2: -10, points: 200, name: 'Earth' },
    { type: 'eco', emoji: '⚡', co2: -6, points: 120, name: 'Green Energy' },
    { type: 'eco', emoji: '🥕', co2: -1, points: 30, name: 'Carrot' },
    { type: 'eco', emoji: '🚶', co2: -2, points: 40, name: 'Walking' },
]

const CARBON_ITEMS = [
    { type: 'carbon', emoji: '🍔', co2: 5, points: -30, name: 'Fast Food' },
    { type: 'carbon', emoji: '🚗', co2: 10, points: -50, name: 'Car' },
    { type: 'carbon', emoji: '✈️', co2: 20, points: -100, name: 'Plane' },
    { type: 'carbon', emoji: '🏭', co2: 15, points: -80, name: 'Factory' },
]

const POWER_UPS = [
    { type: 'power', emoji: '⭐', effect: '2x_points', name: 'Double Points', duration: 5000 },
    { type: 'power', emoji: '⏰', effect: 'freeze_time', name: 'Time Freeze', duration: 3000 },
    { type: 'power', emoji: '🧲', effect: 'magnet', name: 'Eco Magnet', duration: 4000 },
    { type: 'power', emoji: '🛡️', effect: 'shield', name: 'Carbon Shield', duration: 5000 },
]

export default function CarbonGamePage() {
    const toast = useToast()
    const { isOpen: isNftOpen, onOpen: onNftOpen, onClose: onNftClose } = useDisclosure()
    const { isOpen: isGameOver, onOpen: onGameOver, onClose: onGameOverClose } = useDisclosure()

    const gameRef = useRef<HTMLDivElement>(null)
    const animRef = useRef<number | null>(null)

    const [gameState, setGameState] = useState<GameState>({
        isActive: false,
        score: 0,
        combo: 0,
        maxCombo: 0,
        timeLeft: 60,
        items: [],
        powerUps: [],
        multiplier: 1,
    })

    const [totalCo2Saved, setTotalCo2Saved] = useState(0)
    const [gamesPlayed, setGamesPlayed] = useState(0)
    const [highScore, setHighScore] = useState(0)
    const [nfts, setNfts] = useState<NFT[]>([])
    const [mintingNft, setMintingNft] = useState(false)
    const [walletAddress, setWalletAddress] = useState('')
    const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
    const [selectedNftTier, setSelectedNftTier] = useState<string | null>(null)

    // Check for Phantom wallet
    useEffect(() => {
        if (typeof window !== 'undefined' && (window as any).solana?.isPhantom) {
            (window as any).solana.connect({ onlyIfTrusted: true }).then((resp: any) => {
                setWalletAddress(resp.publicKey.toString())
            }).catch(() => { })
        }
    }, [])

    // Game loop
    useEffect(() => {
        if (!gameState.isActive) return

        const spawnRate = difficulty === 'easy' ? 1500 : difficulty === 'medium' ? 1000 : 700

        const spawnInterval = setInterval(() => {
            spawnItem()
        }, spawnRate)

        const timerInterval = setInterval(() => {
            setGameState(prev => {
                if (prev.timeLeft <= 0) {
                    endGame()
                    return prev
                }
                return { ...prev, timeLeft: prev.timeLeft - 1 }
            })
        }, 1000)

        return () => {
            clearInterval(spawnInterval)
            clearInterval(timerInterval)
        }
    }, [gameState.isActive, difficulty])

    // Item movement animation - SPEED SCALES WITH DIFFICULTY
    useEffect(() => {
        if (!gameState.isActive) return

        // Fall speed: Easy=2, Medium=3, Hard=5 pixels per frame
        const fallSpeed = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 5

        const moveItems = () => {
            setGameState(prev => ({
                ...prev,
                items: prev.items
                    .map(item => ({ ...item, y: item.y + fallSpeed }))
                    .filter(item => item.y < 600)
            }))
            animRef.current = requestAnimationFrame(moveItems)
        }

        animRef.current = requestAnimationFrame(moveItems)

        return () => {
            if (animRef.current) cancelAnimationFrame(animRef.current)
        }
    }, [gameState.isActive, difficulty])

    const spawnItem = () => {
        const rand = Math.random()
        let itemConfig

        // DIFFICULTY SCALING:
        // Easy: 70% eco, 20% carbon, 8% power-up, 2% bomb
        // Medium: 55% eco, 25% carbon, 8% power-up, 12% bomb
        // Hard: 40% eco, 25% carbon, 10% power-up, 25% bomb

        const bombChance = difficulty === 'easy' ? 0.02 : difficulty === 'medium' ? 0.12 : 0.25
        const powerUpChance = difficulty === 'easy' ? 0.10 : difficulty === 'medium' ? 0.20 : 0.35
        const carbonChance = difficulty === 'easy' ? 0.30 : difficulty === 'medium' ? 0.45 : 0.60

        if (rand < bombChance) {
            // Bomb - more in harder modes
            itemConfig = { type: 'bomb' as const, emoji: '💣', co2: 0, points: -200 }
        } else if (rand < powerUpChance) {
            // Power-up
            const powerUp = POWER_UPS[Math.floor(Math.random() * POWER_UPS.length)]
            itemConfig = { type: 'power' as const, emoji: powerUp.emoji, co2: 0, points: 0 }
        } else if (rand < carbonChance) {
            // Carbon item - more in harder modes
            itemConfig = CARBON_ITEMS[Math.floor(Math.random() * CARBON_ITEMS.length)]
        } else {
            // Eco item
            itemConfig = ECO_ITEMS[Math.floor(Math.random() * ECO_ITEMS.length)]
        }

        const newItem: GameItem = {
            id: Math.random().toString(36).substr(2, 9),
            type: itemConfig.type as any,
            x: Math.random() * 80 + 10,
            y: 0,
            co2: itemConfig.co2,
            points: itemConfig.points,
            emoji: itemConfig.emoji,
        }

        setGameState(prev => ({
            ...prev,
            items: [...prev.items, newItem]
        }))
    }

    const handleItemClick = (item: GameItem) => {
        if (!gameState.isActive) return

        // Remove item
        setGameState(prev => ({
            ...prev,
            items: prev.items.filter(i => i.id !== item.id)
        }))

        if (item.type === 'eco') {
            // Good item - increase score and combo
            const points = item.points * gameState.multiplier
            setGameState(prev => ({
                ...prev,
                score: prev.score + points,
                combo: prev.combo + 1,
                maxCombo: Math.max(prev.maxCombo, prev.combo + 1),
            }))
            setTotalCo2Saved(prev => prev + Math.abs(item.co2))

            toast({
                title: `+${points} 🌿`,
                description: `Combo x${gameState.combo + 1}!`,
                status: 'success',
                duration: 1000,
                position: 'top',
            })
        } else if (item.type === 'carbon') {
            // Bad item - reset combo
            setGameState(prev => ({
                ...prev,
                score: Math.max(0, prev.score + item.points),
                combo: 0,
            }))

            toast({
                title: `${item.points} 💨`,
                description: 'Combo broken!',
                status: 'error',
                duration: 1000,
                position: 'top',
            })
        } else if (item.type === 'power') {
            // Power-up
            setGameState(prev => ({
                ...prev,
                multiplier: 2,
            }))

            setTimeout(() => {
                setGameState(prev => ({ ...prev, multiplier: 1 }))
            }, 5000)

            toast({
                title: '⭐ POWER UP!',
                description: '2x Points for 5 seconds!',
                status: 'info',
                duration: 2000,
            })
        } else if (item.type === 'bomb') {
            // Bomb - major penalty
            setGameState(prev => ({
                ...prev,
                score: Math.max(0, prev.score - 200),
                combo: 0,
            }))

            toast({
                title: '💥 BOOM!',
                description: '-200 points!',
                status: 'error',
                duration: 1500,
            })
        }
    }

    const startGame = () => {
        setGameState({
            isActive: true,
            score: 0,
            combo: 0,
            maxCombo: 0,
            timeLeft: difficulty === 'easy' ? 90 : difficulty === 'medium' ? 60 : 45,
            items: [],
            powerUps: [],
            multiplier: 1,
        })
        setGamesPlayed(prev => prev + 1)
    }

    const endGame = () => {
        setGameState(prev => ({ ...prev, isActive: false }))

        if (gameState.score > highScore) {
            setHighScore(gameState.score)
        }

        onGameOver()

        // Check for NFT eligibility
        if (totalCo2Saved >= 10) {
            setSelectedNftTier(
                totalCo2Saved >= 500 ? 'diamond' :
                    totalCo2Saved >= 250 ? 'platinum' :
                        totalCo2Saved >= 100 ? 'gold' :
                            totalCo2Saved >= 50 ? 'silver' : 'bronze'
            )
        }
    }

    const mintNft = async () => {
        if (!walletAddress || !selectedNftTier) {
            toast({
                title: 'Connect wallet first!',
                status: 'warning',
            })
            return
        }

        setMintingNft(true)

        try {
            const res = await fetch(`${API_URL}/api/v1/solana-devnet/nft/mint`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recipient_wallet: walletAddress,
                    name: `CartSage ${selectedNftTier.charAt(0).toUpperCase() + selectedNftTier.slice(1)} Carbon Offset`,
                    symbol: 'CSCO',
                    uri: `https://arweave.net/cartsage-nft-${selectedNftTier}`,
                    tier: selectedNftTier,
                    co2_saved_kg: totalCo2Saved,
                })
            })

            if (res.ok) {
                const data = await res.json()

                const newNft: NFT = {
                    mint: data.nft_mint,
                    name: data.name,
                    tier: selectedNftTier,
                    co2Saved: totalCo2Saved,
                    image: `https://picsum.photos/seed/${data.nft_mint}/400/400`,
                    txSignature: data.tx_signature,
                    explorerUrl: data.explorer_nft,
                }

                setNfts(prev => [...prev, newNft])
                onNftOpen()

                toast({
                    title: '🎨 NFT Minted on Solana!',
                    description: `View on Explorer: ${data.nft_mint.slice(0, 8)}...`,
                    status: 'success',
                    duration: 5000,
                })
            }
        } catch (error) {
            toast({
                title: 'Minting failed',
                status: 'error',
            })
        } finally {
            setMintingNft(false)
        }
    }

    const connectWallet = async () => {
        if ((window as any).solana?.isPhantom) {
            try {
                const resp = await (window as any).solana.connect()
                setWalletAddress(resp.publicKey.toString())
                toast({ title: '👻 Wallet connected!', status: 'success' })
            } catch (e) {
                console.error(e)
            }
        } else {
            window.open('https://phantom.app/', '_blank')
        }
    }

    const getTierColor = (tier: string) => {
        switch (tier) {
            case 'bronze': return 'orange.400'
            case 'silver': return 'gray.400'
            case 'gold': return 'yellow.400'
            case 'platinum': return 'blue.300'
            case 'diamond': return 'purple.400'
            default: return 'gray.400'
        }
    }

    const getTierEmoji = (tier: string) => {
        switch (tier) {
            case 'bronze': return '🥉'
            case 'silver': return '🥈'
            case 'gold': return '🥇'
            case 'platinum': return '💎'
            case 'diamond': return '👑'
            default: return '🏅'
        }
    }

    return (
        <Box minH="100vh" bg="gray.900" color="white" overflow="hidden">
            {/* Header */}
            <Flex
                p={4}
                bg="blackAlpha.600"
                justify="space-between"
                align="center"
                position="fixed"
                top={0}
                left={0}
                right={0}
                zIndex={100}
                backdropFilter="blur(10px)"
            >
                <HStack spacing={6}>
                    <Heading size="lg">🎮 Carbon Rush</Heading>
                    <Badge colorScheme="green" fontSize="md" px={3} py={1}>
                        🌍 {totalCo2Saved.toFixed(1)} kg CO₂ Saved
                    </Badge>
                </HStack>

                <HStack spacing={4}>
                    <Badge colorScheme="purple" fontSize="md" px={3}>
                        🏆 High Score: {highScore}
                    </Badge>
                    {walletAddress ? (
                        <Badge colorScheme="blue" fontSize="md" px={3}>
                            👻 {walletAddress.slice(0, 4)}...{walletAddress.slice(-4)}
                        </Badge>
                    ) : (
                        <Button
                            colorScheme="purple"
                            size="sm"
                            onClick={connectWallet}
                        >
                            👻 Connect Wallet
                        </Button>
                    )}
                </HStack>
            </Flex>

            {/* Game Area */}
            <Box pt="80px" px={4}>
                {!gameState.isActive ? (
                    /* Start Screen */
                    <Flex direction="column" align="center" justify="center" minH="80vh">
                        <MotionBox
                            initial={{ scale: 0, rotate: -180 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{ type: 'spring', stiffness: 200 }}
                        >
                            <Text fontSize="8xl" mb={4}>🌍</Text>
                        </MotionBox>

                        <Heading size="2xl" mb={4} textAlign="center">
                            Carbon Rush
                        </Heading>
                        <Text fontSize="xl" color="gray.400" mb={8} textAlign="center" maxW="500px">
                            Catch eco-friendly items to save CO₂!<br />
                            Avoid carbon-heavy items to keep your combo!<br />
                            Earn enough to mint real NFTs on Solana!
                        </Text>

                        {/* Difficulty Selection */}
                        <HStack spacing={4} mb={8}>
                            {(['easy', 'medium', 'hard'] as const).map((d) => (
                                <Button
                                    key={d}
                                    colorScheme={difficulty === d ? 'green' : 'gray'}
                                    variant={difficulty === d ? 'solid' : 'outline'}
                                    onClick={() => setDifficulty(d)}
                                    textTransform="capitalize"
                                >
                                    {d === 'easy' ? '😊' : d === 'medium' ? '😐' : '😈'} {d}
                                </Button>
                            ))}
                        </HStack>

                        <Button
                            size="lg"
                            colorScheme="green"
                            px={12}
                            py={8}
                            fontSize="2xl"
                            onClick={startGame}
                        >
                            🎮 Start Game
                        </Button>

                        {/* Stats Grid */}
                        <SimpleGrid columns={4} spacing={6} mt={12}>
                            <Card bg="whiteAlpha.100" borderRadius="xl">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl">🎯</Text>
                                    <Text fontSize="2xl" fontWeight="bold">{gamesPlayed}</Text>
                                    <Text fontSize="sm" color="gray.400">Games Played</Text>
                                </CardBody>
                            </Card>
                            <Card bg="whiteAlpha.100" borderRadius="xl">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl">🏆</Text>
                                    <Text fontSize="2xl" fontWeight="bold">{highScore}</Text>
                                    <Text fontSize="sm" color="gray.400">High Score</Text>
                                </CardBody>
                            </Card>
                            <Card bg="whiteAlpha.100" borderRadius="xl">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl">🌿</Text>
                                    <Text fontSize="2xl" fontWeight="bold">{totalCo2Saved.toFixed(1)}</Text>
                                    <Text fontSize="sm" color="gray.400">CO₂ Saved (kg)</Text>
                                </CardBody>
                            </Card>
                            <Card bg="whiteAlpha.100" borderRadius="xl">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl">🎨</Text>
                                    <Text fontSize="2xl" fontWeight="bold">{nfts.length}</Text>
                                    <Text fontSize="sm" color="gray.400">NFTs Minted</Text>
                                </CardBody>
                            </Card>
                        </SimpleGrid>

                        {/* NFT Gallery Preview */}
                        {nfts.length > 0 && (
                            <Box mt={8} w="full" maxW="800px">
                                <Heading size="md" mb={4}>🎨 Your Carbon NFTs</Heading>
                                <SimpleGrid columns={4} spacing={4}>
                                    {nfts.map((nft) => (
                                        <Link
                                            key={nft.mint}
                                            href={nft.explorerUrl}
                                            isExternal
                                        >
                                            <Card
                                                bg="whiteAlpha.100"
                                                borderRadius="xl"
                                                overflow="hidden"
                                                _hover={{ transform: 'scale(1.05)' }}
                                                transition="all 0.2s"
                                            >
                                                <Image
                                                    src={nft.image}
                                                    alt={nft.name}
                                                    h="100px"
                                                    objectFit="cover"
                                                />
                                                <CardBody p={2}>
                                                    <Badge colorScheme={
                                                        nft.tier === 'diamond' ? 'purple' :
                                                            nft.tier === 'platinum' ? 'blue' :
                                                                nft.tier === 'gold' ? 'yellow' :
                                                                    nft.tier === 'silver' ? 'gray' : 'orange'
                                                    }>
                                                        {getTierEmoji(nft.tier)} {nft.tier}
                                                    </Badge>
                                                </CardBody>
                                            </Card>
                                        </Link>
                                    ))}
                                </SimpleGrid>
                            </Box>
                        )}
                    </Flex>
                ) : (
                    /* Game Screen */
                    <Box position="relative">
                        {/* Game HUD */}
                        <Flex
                            justify="space-between"
                            align="center"
                            mb={4}
                            p={4}
                            bg="blackAlpha.600"
                            borderRadius="xl"
                        >
                            <HStack spacing={6}>
                                <VStack spacing={0}>
                                    <Text fontSize="sm" color="gray.400">Score</Text>
                                    <Text fontSize="3xl" fontWeight="bold" color="green.400">
                                        {gameState.score}
                                    </Text>
                                </VStack>
                                <VStack spacing={0}>
                                    <Text fontSize="sm" color="gray.400">Combo</Text>
                                    <Text fontSize="3xl" fontWeight="bold" color="yellow.400">
                                        x{gameState.combo}
                                    </Text>
                                </VStack>
                                {gameState.multiplier > 1 && (
                                    <Badge
                                        colorScheme="purple"
                                        fontSize="xl"
                                        px={4}
                                        py={2}
                                        boxShadow="0 0 20px rgba(168,85,247,0.8)"
                                    >
                                        ⭐ {gameState.multiplier}x ACTIVE
                                    </Badge>
                                )}
                            </HStack>

                            <CircularProgress
                                value={(gameState.timeLeft / (difficulty === 'easy' ? 90 : difficulty === 'medium' ? 60 : 45)) * 100}
                                color={gameState.timeLeft < 10 ? 'red.400' : 'green.400'}
                                size="80px"
                                thickness="8px"
                            >
                                <CircularProgressLabel fontSize="xl" fontWeight="bold">
                                    {gameState.timeLeft}s
                                </CircularProgressLabel>
                            </CircularProgress>
                        </Flex>

                        {/* Game Arena */}
                        <Box
                            ref={gameRef}
                            position="relative"
                            h="500px"
                            bg="linear-gradient(180deg, rgba(16,185,129,0.1) 0%, rgba(0,0,0,0.3) 100%)"
                            borderRadius="2xl"
                            border="2px solid"
                            borderColor="green.500"
                            overflow="hidden"
                        >
                            <AnimatePresence>
                                {gameState.items.map((item) => (
                                    <MotionBox
                                        key={item.id}
                                        position="absolute"
                                        left={`${item.x}%`}
                                        top={`${item.y}px`}
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        exit={{ scale: 0, opacity: 0 }}
                                        whileHover={{ scale: 1.2 }}
                                        onClick={() => handleItemClick(item)}
                                        cursor="pointer"
                                        fontSize="4xl"
                                        userSelect="none"
                                        filter={
                                            item.type === 'eco' ? 'drop-shadow(0 0 10px rgba(16,185,129,0.8))' :
                                                item.type === 'carbon' ? 'drop-shadow(0 0 10px rgba(239,68,68,0.8))' :
                                                    item.type === 'power' ? 'drop-shadow(0 0 10px rgba(168,85,247,0.8))' :
                                                        'drop-shadow(0 0 10px rgba(0,0,0,0.8))'
                                        }
                                    >
                                        {item.emoji}
                                    </MotionBox>
                                ))}
                            </AnimatePresence>

                            {/* Ground effect */}
                            <Box
                                position="absolute"
                                bottom={0}
                                left={0}
                                right={0}
                                h="20px"
                                bg="linear-gradient(0deg, rgba(16,185,129,0.6) 0%, transparent 100%)"
                            />
                        </Box>

                        {/* Legend */}
                        <HStack justify="center" mt={4} spacing={8}>
                            <HStack><Text fontSize="xl">🥗</Text><Text>Eco = +Points</Text></HStack>
                            <HStack><Text fontSize="xl">🍔</Text><Text>Carbon = -Points</Text></HStack>
                            <HStack><Text fontSize="xl">⭐</Text><Text>Power-up</Text></HStack>
                            <HStack><Text fontSize="xl">💣</Text><Text>Bomb = Avoid!</Text></HStack>
                        </HStack>
                    </Box>
                )}
            </Box>

            {/* Game Over Modal */}
            <Modal isOpen={isGameOver} onClose={onGameOverClose} size="lg" isCentered>
                <ModalOverlay backdropFilter="blur(10px)" />
                <ModalContent bg="gray.800" borderRadius="2xl">
                    <ModalHeader textAlign="center" pt={8}>
                        <Text fontSize="6xl">
                            {gameState.score > highScore ? '🏆' : '🎮'}
                        </Text>
                        <Heading size="xl" mt={4}>
                            {gameState.score > highScore ? 'NEW HIGH SCORE!' : 'Game Over!'}
                        </Heading>
                    </ModalHeader>
                    <ModalBody>
                        <SimpleGrid columns={2} spacing={4} mb={6}>
                            <Card bg="whiteAlpha.100">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" fontWeight="bold" color="green.400">
                                        {gameState.score}
                                    </Text>
                                    <Text color="gray.400">Final Score</Text>
                                </CardBody>
                            </Card>
                            <Card bg="whiteAlpha.100">
                                <CardBody textAlign="center">
                                    <Text fontSize="3xl" fontWeight="bold" color="yellow.400">
                                        x{gameState.maxCombo}
                                    </Text>
                                    <Text color="gray.400">Max Combo</Text>
                                </CardBody>
                            </Card>
                        </SimpleGrid>

                        {/* NFT Minting */}
                        {selectedNftTier && (
                            <Card
                                bg="linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
                                borderRadius="xl"
                                mb={4}
                            >
                                <CardBody textAlign="center">
                                    <Text fontSize="5xl">{getTierEmoji(selectedNftTier)}</Text>
                                    <Heading size="md" mt={2}>
                                        You earned a {selectedNftTier.toUpperCase()} NFT!
                                    </Heading>
                                    <Text color="whiteAlpha.800" mt={2}>
                                        {totalCo2Saved.toFixed(1)} kg CO₂ saved
                                    </Text>
                                    <Button
                                        colorScheme="green"
                                        mt={4}
                                        onClick={mintNft}
                                        isLoading={mintingNft}
                                        loadingText="Minting on Solana..."
                                        isDisabled={!walletAddress}
                                    >
                                        🎨 Mint NFT on Solana Devnet
                                    </Button>
                                    {!walletAddress && (
                                        <Text fontSize="sm" color="yellow.200" mt={2}>
                                            Connect wallet to mint!
                                        </Text>
                                    )}
                                </CardBody>
                            </Card>
                        )}
                    </ModalBody>
                    <ModalFooter justifyContent="center" pb={8}>
                        <Button
                            colorScheme="green"
                            size="lg"
                            onClick={() => {
                                onGameOverClose()
                                startGame()
                            }}
                        >
                            🔄 Play Again
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>

            {/* NFT Success Modal */}
            <Modal isOpen={isNftOpen} onClose={onNftClose} size="lg" isCentered>
                <ModalOverlay backdropFilter="blur(10px)" />
                <ModalContent bg="gray.800" borderRadius="2xl">
                    <ModalHeader textAlign="center" pt={8}>
                        <Text fontSize="6xl">🎉</Text>
                        <Heading size="lg" mt={4}>NFT Minted Successfully!</Heading>
                    </ModalHeader>
                    <ModalBody>
                        {nfts.length > 0 && (
                            <Card bg="whiteAlpha.100" borderRadius="xl" overflow="hidden">
                                <Image
                                    src={nfts[nfts.length - 1].image}
                                    alt="NFT"
                                    h="200px"
                                    w="full"
                                    objectFit="cover"
                                />
                                <CardBody>
                                    <VStack align="start" spacing={2}>
                                        <Badge colorScheme="green" fontSize="lg">
                                            {getTierEmoji(nfts[nfts.length - 1].tier)} {nfts[nfts.length - 1].tier.toUpperCase()}
                                        </Badge>
                                        <Text fontWeight="bold">{nfts[nfts.length - 1].name}</Text>
                                        <Text fontSize="sm" color="gray.400">
                                            Mint: {nfts[nfts.length - 1].mint.slice(0, 16)}...
                                        </Text>
                                        <Link
                                            href={nfts[nfts.length - 1].explorerUrl}
                                            isExternal
                                            color="blue.400"
                                        >
                                            View on Solana Explorer →
                                        </Link>
                                    </VStack>
                                </CardBody>
                            </Card>
                        )}
                    </ModalBody>
                    <ModalFooter justifyContent="center">
                        <Button colorScheme="purple" onClick={onNftClose}>
                            Awesome! 🚀
                        </Button>
                    </ModalFooter>
                </ModalContent>
            </Modal>
        </Box>
    )
}
