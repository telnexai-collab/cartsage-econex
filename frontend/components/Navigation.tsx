'use client'

import { useRouter, usePathname } from 'next/navigation'
import {
  Box,
  Container,
  HStack,
  Button,
  Text,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Avatar,
  IconButton,
  useDisclosure,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerCloseButton,
  DrawerBody,
  VStack,
} from '@chakra-ui/react'
import { signOut } from '@/lib/supabase/auth'
import { useAuth } from '@/lib/supabase/useAuth'
import { motion } from 'framer-motion'
import Link from 'next/link'
import SolanaWallet from '@/components/SolanaWallet'

const MotionBox = motion.create(Box)

// Icons
const LeafIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
    <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
  </svg>
)

const MenuIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
)

const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
)

const CameraIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
)

const InfoIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="16" x2="12" y2="12" />
    <line x1="12" y1="8" x2="12.01" y2="8" />
  </svg>
)

const LogoutIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
)

const ChevronDownIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

const ShopIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="8" cy="21" r="1" />
    <circle cx="19" cy="21" r="1" />
    <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
  </svg>
)

const TrophyIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
)

const MealsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
    <path d="M7 2v20" />
    <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </svg>
)

const navLinks = [
  { href: '/', label: 'Dashboard', icon: HomeIcon },
  { href: '/scan', label: 'Quick Scan', icon: CameraIcon },
  { href: '/meal-planner', label: 'Meal Planner', icon: MealsIcon },
  { href: '/shopping-list', label: 'Shopping List', icon: ShopIcon },
  { href: '/achievements', label: 'Achievements', icon: TrophyIcon },
  { href: '/nft', label: 'NFT Gallery', icon: CameraIcon },
  { href: '/calendar', label: 'Calendar', icon: InfoIcon },
  { href: '/groups', label: 'Groups', icon: InfoIcon },
  { href: '/challenges', label: 'Challenges', icon: TrophyIcon },
  { href: '/leaderboard', label: 'Leaderboard', icon: TrophyIcon },
]

export default function Navigation() {
  const router = useRouter()
  const pathname = usePathname()
  const { user } = useAuth()
  const { isOpen, onOpen, onClose } = useDisclosure()

  const handleSignOut = async () => {
    await signOut()
    router.push('/auth/login')
    router.refresh()
  }

  // Don't show nav on auth pages
  if (pathname?.startsWith('/auth')) {
    return null
  }

  return (
    <Box
      as="nav"
      position="sticky"
      top={0}
      zIndex={100}
      bg="rgba(255, 255, 255, 0.9)"
      backdropFilter="blur(20px)"
      borderBottom="1px solid"
      borderColor="gray.100"
      py={3}
    >
      <Container maxW="7xl" px={{ base: 4, md: 8 }}>
        <HStack justify="space-between" align="center">
          {/* Logo */}
          <Link href="/">
            <HStack spacing={3} cursor="pointer" _hover={{ opacity: 0.8 }} transition="opacity 0.2s">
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
              >
                <LeafIcon />
              </Box>
              <Text
                fontSize="xl"
                fontWeight="700"
                bgGradient="linear(to-r, teal.600, emerald.500)"
                bgClip="text"
              >
                CartSage
              </Text>
            </HStack>
          </Link>

          {/* Desktop Nav Links */}
          <HStack spacing={1} display={{ base: 'none', md: 'flex' }}>
            {navLinks.map((link) => {
              const isActive = pathname === link.href
              const Icon = link.icon
              return (
                <Link key={link.href} href={link.href}>
                  <Button
                    variant="ghost"
                    size="md"
                    px={4}
                    borderRadius="xl"
                    color={isActive ? 'emerald.600' : 'gray.600'}
                    bg={isActive ? 'emerald.50' : 'transparent'}
                    fontWeight={isActive ? '600' : '500'}
                    leftIcon={<Icon />}
                    _hover={{
                      bg: isActive ? 'emerald.100' : 'gray.100',
                      color: isActive ? 'emerald.700' : 'gray.700',
                    }}
                    transition="all 0.2s"
                  >
                    {link.label}
                  </Button>
                </Link>
              )
            })}
          </HStack>

          {/* Right side */}
          <HStack spacing={3}>
            <SolanaWallet />
            {user ? (
              <>
                {/* Desktop User Menu */}
                <Menu>
                  <MenuButton
                    as={Button}
                    variant="ghost"
                    display={{ base: 'none', md: 'flex' }}
                    px={3}
                    py={2}
                    borderRadius="xl"
                    _hover={{ bg: 'gray.100' }}
                  >
                    <HStack spacing={2}>
                      <Avatar
                        size="sm"
                        name={user.email?.split('@')[0]}
                        bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                        color="white"
                      />
                      <Text fontSize="sm" fontWeight="500" color="gray.700" maxW="150px" isTruncated>
                        {user.email?.split('@')[0]}
                      </Text>
                      <ChevronDownIcon />
                    </HStack>
                  </MenuButton>
                  <MenuList
                    borderRadius="xl"
                    boxShadow="0 10px 40px rgba(0, 0, 0, 0.1)"
                    border="1px solid"
                    borderColor="gray.100"
                    py={2}
                  >
                    <MenuItem
                      onClick={handleSignOut}
                      borderRadius="lg"
                      mx={2}
                      color="red.500"
                      _hover={{ bg: 'red.50' }}
                    >
                      <HStack spacing={3}>
                        <LogoutIcon />
                        <Text>Sign Out</Text>
                      </HStack>
                    </MenuItem>
                  </MenuList>
                </Menu>

                {/* Mobile Menu Button */}
                <IconButton
                  aria-label="Open menu"
                  icon={<MenuIcon />}
                  variant="ghost"
                  display={{ base: 'flex', md: 'none' }}
                  onClick={onOpen}
                  borderRadius="xl"
                />
              </>
            ) : (
              <HStack spacing={3}>
                <Link href="/auth/login">
                  <Button variant="ghost" borderRadius="xl" fontWeight="500">
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth/signup">
                  <Button
                    bg="linear-gradient(135deg, #0d9488 0%, #10b981 100%)"
                    color="white"
                    borderRadius="xl"
                    fontWeight="600"
                    _hover={{
                      transform: 'translateY(-1px)',
                      boxShadow: '0 4px 14px rgba(16, 185, 129, 0.4)',
                    }}
                    transition="all 0.2s"
                  >
                    Get Started
                  </Button>
                </Link>
              </HStack>
            )}
          </HStack>
        </HStack>
      </Container>

      {/* Mobile Drawer */}
      <Drawer isOpen={isOpen} placement="right" onClose={onClose}>
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerBody pt={16}>
            <VStack spacing={4} align="stretch">
              {navLinks.map((link) => {
                const isActive = pathname === link.href
                const Icon = link.icon
                return (
                  <Link key={link.href} href={link.href} onClick={onClose}>
                    <Button
                      variant="ghost"
                      w="full"
                      justifyContent="flex-start"
                      size="lg"
                      borderRadius="xl"
                      color={isActive ? 'emerald.600' : 'gray.600'}
                      bg={isActive ? 'emerald.50' : 'transparent'}
                      fontWeight={isActive ? '600' : '500'}
                      leftIcon={<Icon />}
                    >
                      {link.label}
                    </Button>
                  </Link>
                )
              })}
              <Box h={4} />
              {user && (
                <Button
                  variant="ghost"
                  w="full"
                  justifyContent="flex-start"
                  size="lg"
                  borderRadius="xl"
                  color="red.500"
                  leftIcon={<LogoutIcon />}
                  onClick={() => {
                    handleSignOut()
                    onClose()
                  }}
                >
                  Sign Out
                </Button>
              )}
            </VStack>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </Box>
  )
}
