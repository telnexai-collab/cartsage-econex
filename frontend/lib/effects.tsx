'use client'

import { useCallback, useRef } from 'react'
import ReactCanvasConfetti from 'react-canvas-confetti'

// Sound URLs (using free license sounds)
const SOUNDS = {
    success: 'https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3',
    achievement: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
    scan: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
    click: 'https://assets.mixkit.co/active_storage/sfx/2570/2570-preview.mp3',
}

// Sound player hook
export function useSound() {
    const audioRef = useRef<HTMLAudioElement | null>(null)

    const play = useCallback((type: keyof typeof SOUNDS) => {
        try {
            if (audioRef.current) {
                audioRef.current.pause()
            }
            audioRef.current = new Audio(SOUNDS[type])
            audioRef.current.volume = 0.5
            audioRef.current.play().catch(() => {
                // Ignore autoplay errors
            })
        } catch (e) {
            // Ignore sound errors
        }
    }, [])

    return { play }
}

// Confetti hook
export function useConfetti() {
    const refAnimationInstance = useRef<any>(null)

    const getInstance = useCallback((instance: any) => {
        refAnimationInstance.current = instance
    }, [])

    const fire = useCallback(() => {
        if (refAnimationInstance.current) {
            refAnimationInstance.current({
                particleCount: 150,
                spread: 70,
                origin: { y: 0.6 },
                colors: ['#10b981', '#34d399', '#6ee7b7', '#a7f3d0', '#fbbf24', '#f59e0b']
            })
        }
    }, [])

    const fireStars = useCallback(() => {
        if (refAnimationInstance.current) {
            const defaults = {
                spread: 360,
                ticks: 100,
                gravity: 0,
                decay: 0.94,
                startVelocity: 30,
                colors: ['#10b981', '#34d399', '#fbbf24', '#ffffff']
            }

            refAnimationInstance.current({
                ...defaults,
                particleCount: 50,
                scalar: 1.2,
                shapes: ['star']
            })

            refAnimationInstance.current({
                ...defaults,
                particleCount: 25,
                scalar: 0.75,
                shapes: ['circle']
            })
        }
    }, [])

    const fireSides = useCallback(() => {
        if (refAnimationInstance.current) {
            // Left side
            refAnimationInstance.current({
                particleCount: 50,
                angle: 60,
                spread: 55,
                origin: { x: 0, y: 0.8 },
                colors: ['#10b981', '#34d399', '#6ee7b7']
            })
            // Right side
            refAnimationInstance.current({
                particleCount: 50,
                angle: 120,
                spread: 55,
                origin: { x: 1, y: 0.8 },
                colors: ['#10b981', '#34d399', '#6ee7b7']
            })
        }
    }, [])

    return { getInstance, fire, fireStars, fireSides }
}

// Canvas confetti component for React
export function ConfettiCanvas({ onInit }: { onInit: (instance: any) => void }) {
    return (
        <ReactCanvasConfetti
            refConfetti={onInit}
            style={{
                position: 'fixed',
                pointerEvents: 'none',
                width: '100%',
                height: '100%',
                top: 0,
                left: 0,
                zIndex: 9999,
            }}
        />
    )
}
