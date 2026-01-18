'use client'

import { useState, useRef } from 'react'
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
    useToast,
} from '@chakra-ui/react'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

// Icons
const ShareIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
    </svg>
)

const DownloadIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
)

const TwitterIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
)

const WhatsAppIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
)

const LinkedInIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
)

const InstagramIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
)

interface ShareCardProps {
    co2Saved: number
    treesEquivalent: number
    receiptsScanned: number
    streak: number
}

export default function ShareCard({
    co2Saved,
    treesEquivalent,
    receiptsScanned,
    streak
}: ShareCardProps) {
    const { isOpen, onOpen, onClose } = useDisclosure()
    const cardRef = useRef<HTMLDivElement>(null)
    const toast = useToast()

    const shareText = `🌍 I've saved ${co2Saved.toFixed(1)} kg of CO₂ with CartSage! That's equivalent to planting ${treesEquivalent.toFixed(1)} trees! 🌳\n\nJoin me in making sustainable shopping choices!\n\n#CartSage #Sustainability #EcoFriendly`

    const shareToTwitter = () => {
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`
        window.open(url, '_blank')
        toast({ title: 'Opening Twitter...', status: 'info', duration: 2000 })
    }

    const shareToWhatsApp = () => {
        const url = `https://wa.me/?text=${encodeURIComponent(shareText)}`
        window.open(url, '_blank')
        toast({ title: 'Opening WhatsApp...', status: 'info', duration: 2000 })
    }

    const shareToLinkedIn = () => {
        const url = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent('https://cartsage.app')}`
        window.open(url, '_blank')
        toast({ title: 'Opening LinkedIn...', status: 'info', duration: 2000 })
    }

    // Native share for Instagram Stories (works on mobile)
    const shareNative = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: 'My CartSage Impact',
                    text: shareText,
                    url: 'https://cartsage.app'
                })
                toast({ title: 'Shared successfully!', status: 'success', duration: 2000 })
            } catch (err) {
                // User cancelled or error
                if ((err as Error).name !== 'AbortError') {
                    toast({ title: 'Share failed', status: 'error', duration: 2000 })
                }
            }
        } else {
            // Fallback - copy to clipboard
            copyToClipboard()
        }
    }

    const copyToClipboard = async () => {
        try {
            await navigator.clipboard.writeText(shareText)
            toast({
                title: 'Copied to clipboard!',
                description: 'Paste in Instagram Stories',
                status: 'success',
                duration: 2000
            })
        } catch (err) {
            toast({ title: 'Failed to copy', status: 'error', duration: 2000 })
        }
    }

    return (
        <>
            <Button
                leftIcon={<ShareIcon />}
                colorScheme="emerald"
                variant="outline"
                borderRadius="xl"
                onClick={onOpen}
                _hover={{ bg: 'emerald.50' }}
            >
                Share Impact
            </Button>

            <Modal isOpen={isOpen} onClose={onClose} size="lg" isCentered>
                <ModalOverlay bg="blackAlpha.700" backdropFilter="blur(10px)" />
                <ModalContent borderRadius="2xl" mx={4} overflow="hidden">
                    <ModalHeader bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)" color="white">
                        <HStack>
                            <ShareIcon />
                            <Text>Share Your Impact</Text>
                        </HStack>
                    </ModalHeader>
                    <ModalCloseButton color="white" />

                    <ModalBody p={6}>
                        <VStack spacing={6}>
                            {/* Share Card Preview */}
                            <Box
                                ref={cardRef}
                                w="full"
                                bg="linear-gradient(135deg, #0d9488 0%, #10b981 50%, #34d399 100%)"
                                borderRadius="2xl"
                                p={6}
                                color="white"
                                position="relative"
                                overflow="hidden"
                            >
                                {/* Background decorations */}
                                <Box
                                    position="absolute"
                                    top="-20px"
                                    right="-20px"
                                    w="100px"
                                    h="100px"
                                    borderRadius="full"
                                    bg="whiteAlpha.200"
                                />
                                <Box
                                    position="absolute"
                                    bottom="-30px"
                                    left="-30px"
                                    w="120px"
                                    h="120px"
                                    borderRadius="full"
                                    bg="whiteAlpha.100"
                                />

                                <VStack spacing={4} position="relative">
                                    <HStack spacing={2}>
                                        <Text fontSize="2xl">🌿</Text>
                                        <Text fontSize="xl" fontWeight="800">CartSage</Text>
                                    </HStack>

                                    <Text fontSize="lg" textAlign="center" opacity={0.9}>
                                        My Environmental Impact
                                    </Text>

                                    <HStack spacing={8} py={4}>
                                        <VStack>
                                            <Text fontSize="4xl" fontWeight="900">{co2Saved.toFixed(1)}</Text>
                                            <Text fontSize="sm" opacity={0.8}>kg CO₂ Saved</Text>
                                        </VStack>
                                        <Box w="1px" h="60px" bg="whiteAlpha.400" />
                                        <VStack>
                                            <Text fontSize="4xl" fontWeight="900">{treesEquivalent.toFixed(1)}</Text>
                                            <Text fontSize="sm" opacity={0.8}>🌳 Trees Equivalent</Text>
                                        </VStack>
                                    </HStack>

                                    <HStack spacing={6} opacity={0.8}>
                                        <Text fontSize="sm">📸 {receiptsScanned} receipts</Text>
                                        <Text fontSize="sm">🔥 {streak} day streak</Text>
                                    </HStack>
                                </VStack>
                            </Box>

                            {/* Share Buttons */}
                            <VStack w="full" spacing={3}>
                                <Text fontWeight="600" color="gray.600">Share to:</Text>

                                <HStack w="full" spacing={3}>
                                    <Button
                                        flex={1}
                                        leftIcon={<TwitterIcon />}
                                        bg="#000000"
                                        color="white"
                                        borderRadius="xl"
                                        onClick={shareToTwitter}
                                        _hover={{ bg: '#333333' }}
                                    >
                                        X / Twitter
                                    </Button>

                                    <Button
                                        flex={1}
                                        leftIcon={<WhatsAppIcon />}
                                        bg="#25D366"
                                        color="white"
                                        borderRadius="xl"
                                        onClick={shareToWhatsApp}
                                        _hover={{ bg: '#128C7E' }}
                                    >
                                        WhatsApp
                                    </Button>
                                </HStack>

                                <HStack w="full" spacing={3}>
                                    <Button
                                        flex={1}
                                        leftIcon={<InstagramIcon />}
                                        bgGradient="linear(to-r, #833ab4, #fd1d1d, #fcb045)"
                                        color="white"
                                        borderRadius="xl"
                                        onClick={shareNative}
                                        _hover={{ opacity: 0.9 }}
                                    >
                                        Instagram
                                    </Button>

                                    <Button
                                        flex={1}
                                        leftIcon={<LinkedInIcon />}
                                        bg="#0077B5"
                                        color="white"
                                        borderRadius="xl"
                                        onClick={shareToLinkedIn}
                                        _hover={{ bg: '#005885' }}
                                    >
                                        LinkedIn
                                    </Button>
                                </HStack>

                                <Button
                                    w="full"
                                    leftIcon={<DownloadIcon />}
                                    colorScheme="gray"
                                    variant="outline"
                                    borderRadius="xl"
                                    onClick={copyToClipboard}
                                >
                                    Copy Text
                                </Button>
                            </VStack>
                        </VStack>
                    </ModalBody>
                </ModalContent>
            </Modal>
        </>
    )
}
