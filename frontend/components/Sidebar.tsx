'use client'

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import {
    Box,
    VStack,
    HStack,
    Text,
    Button,
    Avatar,
    Tooltip,
    Divider,
    Badge,
} from '@chakra-ui/react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { signOut } from '@/lib/supabase/auth'
import { useAuth } from '@/lib/supabase/useAuth'

const MotionBox = motion.create(Box)

// Icons
const LeafIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
        <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </svg>
)

const ChevronIcon = ({ isOpen }: { isOpen: boolean }) => (
    <motion.svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        animate={{ rotate: isOpen ? 180 : 0 }}
        transition={{ duration: 0.2 }}
    >
        <polyline points="15 18 9 12 15 6" />
    </motion.svg>
)

const HomeIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
    </svg>
)

const ScanIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
        <circle cx="12" cy="13" r="3" />
    </svg>
)

const MealIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
        <path d="M7 2v20" />
        <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
    </svg>
)

const CartIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="21" r="1" />
        <circle cx="19" cy="21" r="1" />
        <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
)

const TrophyIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
)

const NFTIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
    </svg>
)

const CalendarIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
)

const GroupsIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
)

const LeaderboardIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
    </svg>
)

const CompareIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
        <path d="M2 12h20" />
    </svg>
)

const LogoutIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <polyline points="16 17 21 12 16 7" />
        <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
)

const HistoryIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
    </svg>
)

// Killer Feature Icons
const PredictIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v6l4 2" />
        <path d="M8 12h8" />
    </svg>
)

const BattleIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14.5 12.5 18 9l-3-3-3.5 3.5" />
        <path d="m6 15 4-4" />
        <path d="M18 9v12H6V9" />
        <path d="m9 3 3 3 3-3" />
    </svg>
)

const LoanIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M12 8v8m-4-4h8" />
    </svg>
)

const InheritanceIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
)

const BuildingIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="4" y="2" width="16" height="20" rx="2" ry="2" />
        <path d="M9 22v-4h6v4" />
        <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
    </svg>
)

// Navigation sections
const navSections = [
    {
        title: 'Main',
        items: [
            { href: '/', label: 'Dashboard', icon: HomeIcon },
            { href: '/scan', label: 'Quick Scan', icon: ScanIcon, badge: 'New' },
            { href: '/insights', label: 'Insights', icon: LeafIcon, badge: '🧠' },
            { href: '/wallet', label: 'Solana Wallet', icon: LeafIcon, badge: '👻' },
        ]
    },
    {
        title: 'Planning',
        items: [
            { href: '/meal-planner', label: 'Meal Planner', icon: MealIcon },
            { href: '/shopping-list', label: 'Shopping List', icon: CartIcon },
            { href: '/comparison', label: 'Compare & Save', icon: CompareIcon },
        ]
    },
    {
        title: 'Carbon Finance',
        items: [
            { href: '/predict', label: 'Predict & Earn', icon: PredictIcon, badge: '2X' },
            { href: '/battles', label: 'Carbon Battles', icon: BattleIcon, badge: '⚔️' },
            { href: '/game', label: 'Carbon Rush', icon: BattleIcon, badge: '🎮' },
            { href: '/loans', label: 'Carbon Loans', icon: LoanIcon, badge: '💳' },
            { href: '/inheritance', label: 'Carbon Legacy', icon: InheritanceIcon, badge: '👨‍👩‍👧' },
        ]
    },
    {
        title: 'Progress',
        items: [
            { href: '/achievements', label: 'Achievements', icon: TrophyIcon },
            { href: '/calendar', label: 'Carbon Calendar', icon: CalendarIcon },
            { href: '/history', label: 'Receipt History', icon: HistoryIcon },
        ]
    },
    {
        title: 'Social',
        items: [
            { href: '/groups', label: 'Team Challenges', icon: GroupsIcon },
            { href: '/challenges', label: 'Eco Challenges', icon: TrophyIcon },
            { href: '/leaderboard', label: 'Leaderboard', icon: LeaderboardIcon },
        ]
    },
    {
        title: 'Rewards',
        items: [
            { href: '/nft', label: 'NFT Gallery', icon: NFTIcon },
            { href: '/marketplace', label: 'Carbon Market', icon: LeafIcon, badge: '🔥' },
            { href: '/staking', label: 'Carbon Staking', icon: LeafIcon, badge: '💎' },
        ]
    },
    {
        title: 'Account',
        items: [
            { href: '/settings', label: 'Settings', icon: LeafIcon, badge: '⚙️' },
        ]
    },
    {
        title: '🏢 B2B ESG',
        items: [
            { href: '/b2b/dashboard', label: 'ESG Dashboard', icon: BuildingIcon, badge: 'PRO' },
            { href: '/b2b/employees', label: 'Employees', icon: GroupsIcon },
            { href: '/b2b/reports', label: 'ESG Reports', icon: CompareIcon },
        ]
    }
]

interface SidebarProps {
    isCollapsed: boolean
    onToggle: () => void
}

export default function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
    const router = useRouter()
    const pathname = usePathname()
    const { user } = useAuth()

    // Check if user is a corporate/B2B account
    const [isCorporate, setIsCorporate] = useState(false)

    useEffect(() => {
        // Check localStorage for account type or user metadata
        const accountType = localStorage.getItem('account_type')
        setIsCorporate(accountType === 'corporate')
    }, [user])

    const handleSignOut = async () => {
        await signOut()
        router.push('/auth/login')
        router.refresh()
    }

    // Don't show on auth pages
    if (pathname?.startsWith('/auth')) {
        return null
    }

    // Filter sections - B2B only for corporate users
    const filteredSections = navSections.filter(section => {
        if (section.title === '🏢 B2B ESG') {
            return isCorporate
        }
        return true
    })

    const sidebarWidth = isCollapsed ? '70px' : '260px'

    return (
        <MotionBox
            as="nav"
            position="fixed"
            left={0}
            top={0}
            h="100vh"
            bg="white"
            borderRight="1px solid"
            borderColor="gray.100"
            boxShadow="lg"
            zIndex={100}
            initial={false}
            animate={{ width: sidebarWidth }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            overflow="hidden"
        >
            <VStack h="full" justify="space-between" py={4} px={isCollapsed ? 2 : 4}>
                {/* Top Section */}
                <VStack w="full" spacing={6} align="stretch">
                    {/* Logo & Toggle */}
                    <HStack justify={isCollapsed ? 'center' : 'space-between'} px={isCollapsed ? 0 : 2}>
                        <Link href="/">
                            <HStack spacing={3} cursor="pointer">
                                <Box
                                    w={10}
                                    h={10}
                                    borderRadius="xl"
                                    bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="center"
                                    color="white"
                                    boxShadow="0 4px 14px rgba(16, 185, 129, 0.3)"
                                    flexShrink={0}
                                >
                                    <LeafIcon />
                                </Box>
                                <AnimatePresence>
                                    {!isCollapsed && (
                                        <MotionBox
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -10 }}
                                            transition={{ duration: 0.2 }}
                                        >
                                            <Text
                                                fontSize="xl"
                                                fontWeight="700"
                                                bgGradient="linear(to-r, teal.600, emerald.500)"
                                                bgClip="text"
                                                whiteSpace="nowrap"
                                            >
                                                CartSage
                                            </Text>
                                        </MotionBox>
                                    )}
                                </AnimatePresence>
                            </HStack>
                        </Link>

                        {!isCollapsed && (
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={onToggle}
                                borderRadius="lg"
                                p={1}
                                _hover={{ bg: 'gray.100' }}
                            >
                                <ChevronIcon isOpen={!isCollapsed} />
                            </Button>
                        )}
                    </HStack>

                    {isCollapsed && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={onToggle}
                            borderRadius="lg"
                            mx="auto"
                            _hover={{ bg: 'gray.100' }}
                        >
                            <motion.div animate={{ rotate: 180 }} transition={{ duration: 0.2 }}>
                                <ChevronIcon isOpen={false} />
                            </motion.div>
                        </Button>
                    )}

                    {/* Navigation Sections */}
                    <VStack
                        spacing={4}
                        align="stretch"
                        flex={1}
                        overflowY="auto"
                        overflowX="hidden"
                        maxH="calc(100vh - 220px)"
                        pb={4}
                        sx={{
                            '&::-webkit-scrollbar': { width: '6px' },
                            '&::-webkit-scrollbar-track': { background: '#f1f5f9', borderRadius: '4px' },
                            '&::-webkit-scrollbar-thumb': {
                                background: 'linear-gradient(180deg, #0d9488 0%, #10b981 100%)',
                                borderRadius: '4px',
                            },
                            '&::-webkit-scrollbar-thumb:hover': { background: '#059669' },
                            scrollbarWidth: 'thin',
                            scrollbarColor: '#10b981 #f1f5f9',
                        }}
                    >
                        {filteredSections.map((section, idx) => (
                            <Box key={section.title}>
                                {!isCollapsed && (
                                    <Text
                                        fontSize="xs"
                                        fontWeight="600"
                                        color="gray.400"
                                        textTransform="uppercase"
                                        letterSpacing="wider"
                                        px={3}
                                        mb={2}
                                    >
                                        {section.title}
                                    </Text>
                                )}

                                <VStack spacing={1} align="stretch">
                                    {section.items.map((item) => {
                                        const isActive = pathname === item.href
                                        const Icon = item.icon

                                        return (
                                            <Tooltip
                                                key={item.href}
                                                label={isCollapsed ? item.label : ''}
                                                placement="right"
                                                hasArrow
                                                bg="gray.800"
                                                color="white"
                                                borderRadius="md"
                                            >
                                                <Link href={item.href}>
                                                    <HStack
                                                        px={3}
                                                        py={2.5}
                                                        borderRadius="xl"
                                                        cursor="pointer"
                                                        bg={isActive ? 'emerald.50' : 'transparent'}
                                                        color={isActive ? 'emerald.600' : 'gray.600'}
                                                        _hover={{
                                                            bg: isActive ? 'emerald.100' : 'gray.50',
                                                            color: isActive ? 'emerald.700' : 'gray.800',
                                                        }}
                                                        transition="all 0.2s"
                                                        justify={isCollapsed ? 'center' : 'flex-start'}
                                                    >
                                                        <Box
                                                            p={1.5}
                                                            borderRadius="lg"
                                                            bg={isActive ? 'emerald.100' : 'transparent'}
                                                        >
                                                            <Icon />
                                                        </Box>

                                                        <AnimatePresence>
                                                            {!isCollapsed && (
                                                                <MotionBox
                                                                    initial={{ opacity: 0, x: -10 }}
                                                                    animate={{ opacity: 1, x: 0 }}
                                                                    exit={{ opacity: 0, x: -10 }}
                                                                    flex={1}
                                                                >
                                                                    <HStack justify="space-between">
                                                                        <Text
                                                                            fontSize="sm"
                                                                            fontWeight={isActive ? '600' : '500'}
                                                                            whiteSpace="nowrap"
                                                                        >
                                                                            {item.label}
                                                                        </Text>
                                                                        {item.badge && (
                                                                            <Badge
                                                                                colorScheme="emerald"
                                                                                fontSize="xs"
                                                                                borderRadius="full"
                                                                                px={2}
                                                                            >
                                                                                {item.badge}
                                                                            </Badge>
                                                                        )}
                                                                    </HStack>
                                                                </MotionBox>
                                                            )}
                                                        </AnimatePresence>
                                                    </HStack>
                                                </Link>
                                            </Tooltip>
                                        )
                                    })}
                                </VStack>

                                {idx < filteredSections.length - 1 && !isCollapsed && (
                                    <Divider mt={4} borderColor="gray.100" />
                                )}
                            </Box>
                        ))}
                    </VStack>
                </VStack>

                {/* Bottom Section - User */}
                <VStack w="full" spacing={3}>
                    <Divider borderColor="gray.100" />

                    {user ? (
                        <VStack w="full" spacing={2}>
                            <Tooltip
                                label={isCollapsed ? user.email : ''}
                                placement="right"
                                hasArrow
                            >
                                <HStack
                                    w="full"
                                    px={3}
                                    py={2}
                                    borderRadius="xl"
                                    justify={isCollapsed ? 'center' : 'flex-start'}
                                >
                                    <Avatar
                                        size="sm"
                                        name={user.email?.split('@')[0]}
                                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                        color="white"
                                    />
                                    <AnimatePresence>
                                        {!isCollapsed && (
                                            <MotionBox
                                                initial={{ opacity: 0.5 }}
                                                animate={{ opacity: 1 }}
                                                exit={{ opacity: 0 }}
                                                flex={1}
                                            >
                                                <Text fontSize="sm" fontWeight="500" color="gray.700" isTruncated>
                                                    {user.email?.split('@')[0]}
                                                </Text>
                                                <Text fontSize="xs" color="gray.400">
                                                    Eco Warrior
                                                </Text>
                                            </MotionBox>
                                        )}
                                    </AnimatePresence>
                                </HStack>
                            </Tooltip>

                            <Tooltip
                                label={isCollapsed ? 'Sign Out' : ''}
                                placement="right"
                                hasArrow
                            >
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    w="full"
                                    justifyContent={isCollapsed ? 'center' : 'flex-start'}
                                    px={3}
                                    borderRadius="xl"
                                    color="red.500"
                                    leftIcon={!isCollapsed ? <LogoutIcon /> : undefined}
                                    _hover={{ bg: 'red.50' }}
                                    onClick={handleSignOut}
                                >
                                    {isCollapsed ? <LogoutIcon /> : 'Sign Out'}
                                </Button>
                            </Tooltip>
                        </VStack>
                    ) : (
                        <VStack w="full" spacing={2}>
                            <Link href="/auth/login" style={{ width: '100%' }}>
                                <Button
                                    w="full"
                                    size="sm"
                                    variant="ghost"
                                    borderRadius="xl"
                                >
                                    {isCollapsed ? '→' : 'Sign In'}
                                </Button>
                            </Link>
                            {!isCollapsed && (
                                <Link href="/auth/signup" style={{ width: '100%' }}>
                                    <Button
                                        w="full"
                                        size="sm"
                                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                                        color="white"
                                        borderRadius="xl"
                                        _hover={{ opacity: 0.9 }}
                                    >
                                        Get Started
                                    </Button>
                                </Link>
                            )}
                        </VStack>
                    )}
                </VStack>
            </VStack>
        </MotionBox>
    )
}
