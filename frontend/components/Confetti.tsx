'use client'

import { useEffect, useState } from 'react'
import { Box } from '@chakra-ui/react'

interface ConfettiProps {
    isActive: boolean
}

interface Particle {
    id: number
    x: number
    y: number
    color: string
    rotation: number
    size: number
    velocity: { x: number; y: number }
}

const COLORS = ['#10b981', '#14f195', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#84cc16']

export default function Confetti({ isActive }: ConfettiProps) {
    const [particles, setParticles] = useState<Particle[]>([])

    useEffect(() => {
        if (!isActive) {
            setParticles([])
            return
        }

        // Create particles
        const newParticles: Particle[] = []
        for (let i = 0; i < 100; i++) {
            newParticles.push({
                id: i,
                x: Math.random() * window.innerWidth,
                y: -20,
                color: COLORS[Math.floor(Math.random() * COLORS.length)],
                rotation: Math.random() * 360,
                size: Math.random() * 10 + 5,
                velocity: {
                    x: (Math.random() - 0.5) * 10,
                    y: Math.random() * 5 + 5,
                },
            })
        }
        setParticles(newParticles)

        // Animate particles
        const interval = setInterval(() => {
            setParticles((prev) =>
                prev
                    .map((p) => ({
                        ...p,
                        x: p.x + p.velocity.x,
                        y: p.y + p.velocity.y,
                        rotation: p.rotation + 5,
                        velocity: {
                            ...p.velocity,
                            y: p.velocity.y + 0.2, // gravity
                        },
                    }))
                    .filter((p) => p.y < window.innerHeight + 50)
            )
        }, 16)

        // Clear after animation
        const timeout = setTimeout(() => {
            clearInterval(interval)
            setParticles([])
        }, 4000)

        return () => {
            clearInterval(interval)
            clearTimeout(timeout)
        }
    }, [isActive])

    if (!isActive && particles.length === 0) return null

    return (
        <Box
            position="fixed"
            inset={0}
            pointerEvents="none"
            zIndex={9999}
            overflow="hidden"
        >
            {particles.map((particle) => (
                <Box
                    key={particle.id}
                    position="absolute"
                    left={`${particle.x}px`}
                    top={`${particle.y}px`}
                    width={`${particle.size}px`}
                    height={`${particle.size}px`}
                    bg={particle.color}
                    borderRadius={Math.random() > 0.5 ? '50%' : '2px'}
                    transform={`rotate(${particle.rotation}deg)`}
                    boxShadow={`0 0 10px ${particle.color}`}
                />
            ))}
        </Box>
    )
}
