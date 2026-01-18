'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Box, HStack, Text, IconButton, Badge, Tooltip } from '@chakra-ui/react'
import { useAuth } from '@/lib/supabase/useAuth'
import { useWallet, useUser } from '@/lib/context/AppContext'
import { motion } from 'framer-motion'
import SolanaWallet from '@/components/SolanaWallet'
import Link from 'next/link'

const MotionBox = motion.create(Box)
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// Icons
const BellIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
)

const SearchIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
)

const TokenIcon = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v12M8 10l4-4 4 4M8 14l4 4 4-4" />
    </svg>
)

interface TopBarProps {
    sidebarCollapsed: boolean
}

export default function TopBar({ sidebarCollapsed }: TopBarProps) {
    const pathname = usePathname()
    const { user } = useAuth()
    const { connected, publicKey } = useWallet()
    const { sageBalance } = useUser()

    // Don't show on auth pages
    if (pathname?.startsWith('/auth')) {
        return null
    }

    // Use context balance directly - AppContext handles the polling and source-of-truth
    const tokenBalance = sageBalance

    // Get page title from path
    const getPageTitle = () => {
        const routes: { [key: string]: string } = {
            '/': 'Dashboard',
            '/scan': 'Quick Scan',
            '/meal-planner': 'Meal Planner',
            '/shopping-list': 'Shopping List',
            '/achievements': 'Achievements',
            '/nft': 'NFT Gallery',
            '/calendar': 'Carbon Calendar',
            '/groups': 'Team Challenges',
            '/challenges': 'Eco Challenges',
            '/leaderboard': 'Leaderboard',
            '/comparison': 'Compare & Save',
            '/history': 'Receipt History',
            '/marketplace': 'Carbon Marketplace',
        }
        return routes[pathname || '/'] || 'CartSage'
    }

    const marginLeft = sidebarCollapsed ? '70px' : '260px'

    return (
        <MotionBox
            position="fixed"
            top={0}
            right={0}
            h="64px"
            bg="rgba(255, 255, 255, 0.9)"
            backdropFilter="blur(20px)"
            borderBottom="1px solid"
            borderColor="gray.100"
            zIndex={50}
            px={6}
            display="flex"
            alignItems="center"
            initial={false}
            animate={{ left: marginLeft }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
        >
            <HStack justify="space-between" w="full">
                {/* Page Title */}
                <Text fontSize="xl" fontWeight="600" color="gray.800">
                    {getPageTitle()}
                </Text>

                {/* Right Actions */}
                <HStack spacing={3}>
                    {/* $SAGE Token Balance */}
                    <Tooltip label="Your $SAGE tokens - Earn by scanning, spend on NFTs & offsets" hasArrow>
                        <Link href="/marketplace">
                            <HStack
                                bg="linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)"
                                border="1px solid"
                                borderColor="emerald.200"
                                borderRadius="full"
                                px={4}
                                py={2}
                                spacing={2}
                                cursor="pointer"
                                _hover={{
                                    bg: 'linear-gradient(135deg, #dcfce7 0%, #bbf7d0 100%)',
                                    transform: 'scale(1.02)'
                                }}
                                transition="all 0.2s"
                            >
                                <Box color="emerald.600">
                                    <TokenIcon />
                                </Box>
                                <Text
                                    fontWeight="700"
                                    fontSize="sm"
                                    bgGradient="linear(to-r, emerald.600, teal.500)"
                                    bgClip="text"
                                >
                                    {(tokenBalance ?? 0).toLocaleString()}
                                </Text>
                                <Badge
                                    colorScheme="emerald"
                                    fontSize="xs"
                                    borderRadius="full"
                                    px={2}
                                    fontWeight="600"
                                >
                                    $SAGE
                                </Badge>
                            </HStack>
                        </Link>
                    </Tooltip>

                    {/* Search */}
                    <IconButton
                        aria-label="Search"
                        icon={<SearchIcon />}
                        variant="ghost"
                        borderRadius="xl"
                        color="gray.500"
                        _hover={{ bg: 'gray.100', color: 'gray.700' }}
                    />

                    {/* Notifications */}
                    <Box position="relative">
                        <IconButton
                            aria-label="Notifications"
                            icon={<BellIcon />}
                            variant="ghost"
                            borderRadius="xl"
                            color="gray.500"
                            _hover={{ bg: 'gray.100', color: 'gray.700' }}
                        />
                        <Box
                            position="absolute"
                            top={1}
                            right={1}
                            w={2}
                            h={2}
                            bg="red.500"
                            borderRadius="full"
                        />
                    </Box>

                    {/* Wallet */}
                    <SolanaWallet />
                </HStack>
            </HStack>
        </MotionBox>
    )
}
