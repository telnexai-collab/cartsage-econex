'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { Box } from '@chakra-ui/react'
import Sidebar from '@/components/Sidebar'
import TopBar from '@/components/TopBar'
import FloatingSage from '@/components/SageMascot'
import { motion } from 'framer-motion'

const MotionBox = motion.create(Box)

export default function AppLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname()
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

    // Check localStorage for sidebar preference
    useEffect(() => {
        const saved = localStorage.getItem('sidebarCollapsed')
        if (saved !== null) {
            setSidebarCollapsed(JSON.parse(saved))
        }
    }, [])

    const toggleSidebar = () => {
        const newState = !sidebarCollapsed
        setSidebarCollapsed(newState)
        localStorage.setItem('sidebarCollapsed', JSON.stringify(newState))
    }

    // Don't show layout on auth pages
    const isAuthPage = pathname?.startsWith('/auth')

    if (isAuthPage) {
        return <>{children}</>
    }

    const marginLeft = sidebarCollapsed ? '70px' : '260px'

    return (
        <>
            <Sidebar isCollapsed={sidebarCollapsed} onToggle={toggleSidebar} />
            <TopBar sidebarCollapsed={sidebarCollapsed} />

            <MotionBox
                as="main"
                pt="64px"
                minH="100vh"
                initial={false}
                animate={{ marginLeft }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
            >
                <Box p={6}>
                    {children}
                </Box>
            </MotionBox>

            {/* Sage - Emotional AI Mascot with Chat */}
            <FloatingSage initialMood="happy" />
        </>
    )
}


