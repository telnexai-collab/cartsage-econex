'use client'

import { useState, useEffect } from 'react'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Modal,
    ModalOverlay,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalCloseButton,
    useDisclosure,
    Image,
    SimpleGrid,
    Input,
    Avatar as ChakraAvatar,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// DiceBear avatar styles - free cartoon avatars
const AVATAR_STYLES = [
    { id: 'adventurer', name: 'Adventure', preview: '👨‍🎤' },
    { id: 'avataaars', name: 'Avataaars', preview: '😎' },
    { id: 'big-ears', name: 'Big Ears', preview: '👂' },
    { id: 'bottts', name: 'Robots', preview: '🤖' },
    { id: 'croodles', name: 'Croodles', preview: '🎨' },
    { id: 'fun-emoji', name: 'Fun Emoji', preview: '🤪' },
    { id: 'lorelei', name: 'Lorelei', preview: '👩' },
    { id: 'micah', name: 'Micah', preview: '🧑' },
    { id: 'notionists', name: 'Notionists', preview: '✏️' },
    { id: 'open-peeps', name: 'Open Peeps', preview: '🙂' },
    { id: 'personas', name: 'Personas', preview: '👤' },
    { id: 'pixel-art', name: 'Pixel Art', preview: '👾' },
]

// Generate avatar URL from DiceBear
export function getAvatarUrl(style: string, seed: string): string {
    return `https://api.dicebear.com/7.x/${style}/svg?seed=${encodeURIComponent(seed)}&backgroundColor=b6e3f4,c0aede,d1d4f9,ffd5dc,ffdfbf`
}

interface AvatarCustomizerProps {
    currentSeed: string
    currentStyle: string
    onSave: (style: string, seed: string) => void
}

export function AvatarCustomizer({ currentSeed, currentStyle, onSave }: AvatarCustomizerProps) {
    const { isOpen, onOpen, onClose } = useDisclosure()
    const [selectedStyle, setSelectedStyle] = useState(currentStyle || 'avataaars')
    const [seed, setSeed] = useState(currentSeed || 'user123')

    const avatarUrl = getAvatarUrl(selectedStyle, seed)

    const handleSave = () => {
        onSave(selectedStyle, seed)
        onClose()
    }

    const randomizeSeed = () => {
        setSeed(`user_${Math.random().toString(36).substring(7)}`)
    }

    return (
        <>
            {/* Current Avatar Display */}
            <Box
                cursor="pointer"
                onClick={onOpen}
                _hover={{ transform: 'scale(1.05)' }}
                transition="transform 0.2s"
            >
                <Image
                    src={avatarUrl}
                    alt="Your avatar"
                    w="50px"
                    h="50px"
                    borderRadius="full"
                    border="3px solid"
                    borderColor="emerald.400"
                    bg="white"
                />
            </Box>

            {/* Customizer Modal */}
            <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
                <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(10px)" />
                <ModalContent borderRadius="2xl" mx={4} overflow="hidden">
                    <ModalHeader bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)" color="white">
                        <Text>🎨 Customize Your Avatar</Text>
                    </ModalHeader>
                    <ModalCloseButton color="white" />

                    <ModalBody p={6}>
                        <VStack spacing={6}>
                            {/* Preview */}
                            <MotionBox
                                initial={{ scale: 0.8 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 200 }}
                            >
                                <Image
                                    src={avatarUrl}
                                    alt="Avatar preview"
                                    w="120px"
                                    h="120px"
                                    borderRadius="full"
                                    border="4px solid"
                                    borderColor="emerald.400"
                                    bg="white"
                                    boxShadow="xl"
                                />
                            </MotionBox>

                            {/* Name/Seed Input */}
                            <HStack w="full">
                                <Input
                                    placeholder="Your name or nickname"
                                    value={seed}
                                    onChange={(e) => setSeed(e.target.value)}
                                    borderRadius="xl"
                                />
                                <Button onClick={randomizeSeed} colorScheme="emerald" variant="outline" borderRadius="xl">
                                    🎲 Random
                                </Button>
                            </HStack>

                            {/* Style Grid */}
                            <Box w="full">
                                <Text fontWeight="600" color="gray.600" mb={3}>Choose Style:</Text>
                                <SimpleGrid columns={4} spacing={3}>
                                    {AVATAR_STYLES.map((style) => (
                                        <MotionBox
                                            key={style.id}
                                            whileHover={{ scale: 1.05 }}
                                            whileTap={{ scale: 0.95 }}
                                        >
                                            <Box
                                                p={3}
                                                bg={selectedStyle === style.id ? 'emerald.100' : 'gray.50'}
                                                borderRadius="xl"
                                                border="2px solid"
                                                borderColor={selectedStyle === style.id ? 'emerald.500' : 'transparent'}
                                                cursor="pointer"
                                                onClick={() => setSelectedStyle(style.id)}
                                                textAlign="center"
                                                _hover={{ bg: 'emerald.50' }}
                                            >
                                                <Image
                                                    src={getAvatarUrl(style.id, seed)}
                                                    alt={style.name}
                                                    w="40px"
                                                    h="40px"
                                                    mx="auto"
                                                    borderRadius="full"
                                                />
                                                <Text fontSize="xs" mt={1} color="gray.600">{style.name}</Text>
                                            </Box>
                                        </MotionBox>
                                    ))}
                                </SimpleGrid>
                            </Box>

                            {/* Save Button */}
                            <Button
                                w="full"
                                colorScheme="emerald"
                                size="lg"
                                borderRadius="xl"
                                onClick={handleSave}
                            >
                                Save Avatar
                            </Button>
                        </VStack>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </>
    )
}

// Simple avatar display component
interface UserAvatarProps {
    seed?: string
    style?: string
    size?: string
}

export function UserAvatar({ seed = 'default', style = 'avataaars', size = '40px' }: UserAvatarProps) {
    const avatarUrl = getAvatarUrl(style, seed)

    return (
        <Image
            src={avatarUrl}
            alt="User avatar"
            w={size}
            h={size}
            borderRadius="full"
            border="2px solid"
            borderColor="emerald.300"
            bg="white"
        />
    )
}
