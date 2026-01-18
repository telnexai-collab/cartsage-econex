/**
 * Solana Wallet Configuration
 * Production-ready Phantom wallet integration
 */

'use client'

import { FC, ReactNode, useMemo, createContext, useContext, useState, useEffect, useCallback } from 'react'

// Types for Phantom wallet
declare global {
    interface Window {
        solana?: {
            isPhantom?: boolean;
            connect: () => Promise<{ publicKey: { toString: () => string } }>;
            disconnect: () => Promise<void>;
            signTransaction: (tx: any) => Promise<any>;
            signAllTransactions: (txs: any[]) => Promise<any[]>;
            signMessage: (message: Uint8Array) => Promise<{ signature: Uint8Array }>;
            publicKey?: { toString: () => string };
            isConnected?: boolean;
            on: (event: string, callback: () => void) => void;
            off: (event: string, callback: () => void) => void;
        };
    }
}

interface WalletContextType {
    connected: boolean;
    publicKey: string | null;
    connecting: boolean;
    connect: () => Promise<void>;
    disconnect: () => Promise<void>;
    signMessage: (message: string) => Promise<Uint8Array | null>;
}

const WalletContext = createContext<WalletContextType>({
    connected: false,
    publicKey: null,
    connecting: false,
    connect: async () => { },
    disconnect: async () => { },
    signMessage: async () => null,
})

export const useWallet = () => useContext(WalletContext)

interface WalletProviderProps {
    children: ReactNode;
}

export const WalletProvider: FC<WalletProviderProps> = ({ children }) => {
    const [connected, setConnected] = useState(false)
    const [publicKey, setPublicKey] = useState<string | null>(null)
    const [connecting, setConnecting] = useState(false)

    // Check if already connected
    useEffect(() => {
        if (typeof window !== 'undefined' && window.solana?.isPhantom) {
            if (window.solana.isConnected && window.solana.publicKey) {
                setConnected(true)
                setPublicKey(window.solana.publicKey.toString())
            }

            // Listen for account changes
            const handleAccountChange = () => {
                if (window.solana?.publicKey) {
                    setPublicKey(window.solana.publicKey.toString())
                } else {
                    setConnected(false)
                    setPublicKey(null)
                }
            }

            window.solana.on('accountChanged', handleAccountChange)
            return () => {
                window.solana?.off('accountChanged', handleAccountChange)
            }
        }
    }, [])

    const connect = useCallback(async () => {
        if (typeof window === 'undefined') return

        if (!window.solana?.isPhantom) {
            window.open('https://phantom.app/', '_blank')
            return
        }

        try {
            setConnecting(true)
            const response = await window.solana.connect()
            setPublicKey(response.publicKey.toString())
            setConnected(true)
        } catch (error) {
            console.error('Wallet connection failed:', error)
        } finally {
            setConnecting(false)
        }
    }, [])

    const disconnect = useCallback(async () => {
        if (typeof window !== 'undefined' && window.solana) {
            await window.solana.disconnect()
            setConnected(false)
            setPublicKey(null)
        }
    }, [])

    const signMessage = useCallback(async (message: string): Promise<Uint8Array | null> => {
        if (typeof window === 'undefined' || !window.solana) return null

        try {
            const encoded = new TextEncoder().encode(message)
            const { signature } = await window.solana.signMessage(encoded)
            return signature
        } catch (error) {
            console.error('Message signing failed:', error)
            return null
        }
    }, [])

    const value = useMemo(() => ({
        connected,
        publicKey,
        connecting,
        connect,
        disconnect,
        signMessage,
    }), [connected, publicKey, connecting, connect, disconnect, signMessage])

    return (
        <WalletContext.Provider value={value}>
            {children}
        </WalletContext.Provider>
    )
}

/**
 * Connect Wallet Button Component
 */
export const ConnectWalletButton: FC<{ onConnect?: (pubkey: string) => void }> = ({ onConnect }) => {
    const { connected, publicKey, connecting, connect, disconnect } = useWallet()

    useEffect(() => {
        if (connected && publicKey && onConnect) {
            onConnect(publicKey)
        }
    }, [connected, publicKey, onConnect])

    if (connected && publicKey) {
        return (
            <button
                onClick={disconnect}
                style={{
                    padding: '12px 24px',
                    borderRadius: '12px',
                    background: 'linear-gradient(135deg, #9945FF 0%, #14F195 100%)',
                    color: 'white',
                    fontWeight: 600,
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                }}
            >
                <span>👻</span>
                <span>{publicKey.slice(0, 4)}...{publicKey.slice(-4)}</span>
            </button>
        )
    }

    return (
        <button
            onClick={connect}
            disabled={connecting}
            style={{
                padding: '12px 24px',
                borderRadius: '12px',
                background: connecting ? '#ccc' : 'linear-gradient(135deg, #9945FF 0%, #14F195 100%)',
                color: 'white',
                fontWeight: 600,
                border: 'none',
                cursor: connecting ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
            }}
        >
            <span>👻</span>
            <span>{connecting ? 'Connecting...' : 'Connect Phantom'}</span>
        </button>
    )
}

/**
 * Utility to check if Phantom is installed
 */
export function isPhantomInstalled(): boolean {
    return typeof window !== 'undefined' && !!window.solana?.isPhantom
}

/**
 * Get short wallet address for display
 */
export function shortenAddress(address: string, chars = 4): string {
    return `${address.slice(0, chars)}...${address.slice(-chars)}`
}
