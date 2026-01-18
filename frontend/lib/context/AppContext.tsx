/**
 * Unified App Context
 * Single source of truth for wallet, carbon data, and user state
 * All modules import from here for integrated experience
 */

'use client'

import { createContext, useContext, useState, useEffect, useCallback, ReactNode, FC } from 'react'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'

// ============ WALLET STATE ============
interface WalletState {
    connected: boolean
    publicKey: string | null
    connecting: boolean
    phantomInstalled: boolean
}

// ============ CARBON STATE ============
interface CarbonState {
    totalCO2Saved: number
    weeklyCarbon: number
    monthlyCarbon: number
    receiptsScanned: number
    currentStreak: number
    ecoScore: number
    nftTierUnlocked: 'none' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond'
    stakingAPYBoost: number
    creditScoreBoost: number
    lastUpdated: string | null
}

// ============ USER STATE ============
interface UserState {
    id: string | null
    email: string | null
    name: string | null
    persona: string | null
    trackingMode: 'manual' | 'hybrid' | 'auto'
    onboardingComplete: boolean
    sageBalance: number
    ecoPoints: number
}

// ============ COMBINED CONTEXT ============
interface AppContextType {
    // Wallet
    wallet: WalletState
    connectWallet: () => Promise<void>
    disconnectWallet: () => Promise<void>
    signMessage: (message: string) => Promise<string | null>
    signTransaction: (transaction: any) => Promise<any>

    // Carbon
    carbon: CarbonState
    refreshCarbonData: () => Promise<void>
    addCarbon: (kg: number) => void
    refreshBalance: () => Promise<void>

    // User
    user: UserState
    setUser: (user: Partial<UserState>) => void

    // Loading
    loading: boolean
}

const defaultWallet: WalletState = {
    connected: false,
    publicKey: null,
    connecting: false,
    phantomInstalled: false
}

const defaultCarbon: CarbonState = {
    totalCO2Saved: 0,
    weeklyCarbon: 0,
    monthlyCarbon: 0,
    receiptsScanned: 0,
    currentStreak: 0,
    ecoScore: 50,
    nftTierUnlocked: 'none',
    stakingAPYBoost: 0,
    creditScoreBoost: 0,
    lastUpdated: null
}

const defaultUser: UserState = {
    id: null,
    email: null,
    name: null,
    persona: null,
    trackingMode: 'hybrid',
    onboardingComplete: false,
    sageBalance: 0,
    ecoPoints: 0
}

const AppContext = createContext<AppContextType>({
    wallet: defaultWallet,
    connectWallet: async () => { },
    disconnectWallet: async () => { },
    signMessage: async () => null,
    signTransaction: async () => null,
    carbon: defaultCarbon,
    refreshCarbonData: async () => { },
    addCarbon: () => { },
    refreshBalance: async () => { },
    user: defaultUser,
    setUser: () => { },
    loading: true
})

// ============ HOOKS ============
export const useAppContext = () => useContext(AppContext)
export const useWallet = () => {
    const { wallet, connectWallet, disconnectWallet, signMessage, signTransaction, refreshBalance } = useAppContext()
    return {
        ...wallet,
        connect: connectWallet,
        disconnect: disconnectWallet,
        signMessage,
        signTransaction,
        refreshBalance
    }
}
export const useCarbon = () => {
    const { carbon, refreshCarbonData, addCarbon } = useAppContext()
    return { ...carbon, refresh: refreshCarbonData, addCarbon }
}
export const useUser = () => {
    const { user, setUser } = useAppContext()
    return { ...user, setUser }
}

// ============ TIER CALCULATION ============
function calculateNFTTier(co2Saved: number): CarbonState['nftTierUnlocked'] {
    if (co2Saved >= 1000) return 'diamond'
    if (co2Saved >= 500) return 'platinum'
    if (co2Saved >= 100) return 'gold'
    if (co2Saved >= 25) return 'silver'
    if (co2Saved >= 5) return 'bronze'
    return 'none'
}

function calculateStakingBoost(co2Saved: number): number {
    // 0.1% APY boost per 10 kg CO2 saved, max 5%
    return Math.min(5, Math.floor(co2Saved / 10) * 0.1)
}

function calculateCreditBoost(co2Saved: number): number {
    // 1 point per 5 kg CO2 saved, max 50 points
    return Math.min(50, Math.floor(co2Saved / 5))
}

// ============ PROVIDER ============
export const AppProvider: FC<{ children: ReactNode }> = ({ children }) => {
    const [wallet, setWallet] = useState<WalletState>(defaultWallet)
    const [carbon, setCarbon] = useState<CarbonState>(defaultCarbon)
    const [user, setUserState] = useState<UserState>(defaultUser)
    const [loading, setLoading] = useState(true)

    // Initialize on mount
    useEffect(() => {
        initializeApp()
    }, [])

    // Fetch SAGE balance when wallet is connected
    useEffect(() => {
        const fetchBalance = async () => {
            // Get username from Supabase session in localStorage
            let userId = user.name || user.id || 'demo-user'

            // Try to get from Supabase session (email prefix)
            if (userId === 'demo-user' && typeof window !== 'undefined') {
                try {
                    const authData = localStorage.getItem('sb-syyyxrakjbscyzcyixqp-auth-token')
                    if (authData) {
                        const parsed = JSON.parse(authData)
                        const email = parsed?.user?.email || ''
                        if (email) {
                            userId = email.split('@')[0]
                        }
                    }
                } catch (e) {
                    console.warn('Could not get username from Supabase session')
                }
            }

            if (wallet.connected && userId) {
                try {
                    console.log("Fetching SAGE balance for:", userId)

                    // Priority 1: Try eco_wallets by wallet address (most reliable)
                    if (wallet.publicKey) {
                        const walletRes = await fetch(`${API_URL}/api/v1/solana/balance/${wallet.publicKey}`)
                        if (walletRes.ok) {
                            const data = await walletRes.json()
                            console.log("Wallet balance response:", data)
                            if (data.eco_tokens !== undefined && data.eco_tokens > 0) {
                                setUserState(u => ({ ...u, sageBalance: data.eco_tokens }))
                                return // Exit if successful
                            }
                        }
                    }

                    // Priority 2: Backend token balance by user_id
                    const res = await fetch(`${API_URL}/api/v1/tokens/balance/${userId}`)
                    if (res.ok) {
                        const data = await res.json()
                        console.log("Backend balance response:", data)
                        if (data.balance !== undefined && data.balance > 0) {
                            setUserState(u => ({ ...u, sageBalance: data.balance }))
                            return // Exit if successful
                        }
                    }

                    // Fallback: On-chain balance (if backend fails)
                    if (wallet.publicKey) {
                        const onChainRes = await fetch(`${API_URL}/api/v1/solana-devnet/token-balance/${wallet.publicKey}`)
                        if (onChainRes.ok) {
                            const data = await onChainRes.json()
                            const onChainBalance = typeof data.balance === 'number' ? data.balance : parseFloat(data.balance || '0')
                            setUserState(u => ({ ...u, sageBalance: onChainBalance }))
                        }
                    }
                } catch (err) {
                    console.error('Failed to fetch SAGE balance:', err)
                }
            }
        }

        fetchBalance()
        // Poll every 5 seconds
        const interval = setInterval(fetchBalance, 5000)
        return () => clearInterval(interval)
    }, [wallet.connected, wallet.publicKey, user.id, user.name])

    const initializeApp = async () => {
        // Check Phantom
        const solana = (window as any).solana
        const phantomInstalled = !!solana?.isPhantom

        let walletState: WalletState = { ...defaultWallet, phantomInstalled }

        if (phantomInstalled) {
            try {
                // Eager connect - check if trusted
                const resp = await solana.connect({ onlyIfTrusted: true })
                if (resp?.publicKey) {
                    walletState = {
                        ...walletState,
                        connected: true,
                        publicKey: resp.publicKey.toString()
                    }
                }
            } catch (e) {
                // Not trusted or not connected, ignore
            }
        } else if (solana?.isConnected && solana?.publicKey) {
            walletState = {
                ...walletState,
                connected: true,
                publicKey: solana.publicKey.toString()
            }
        }

        // Listen for account changes
        if (phantomInstalled) {
            solana.on('accountChanged', () => {
                if (solana?.publicKey) {
                    setWallet(w => ({ ...w, connected: true, publicKey: solana.publicKey.toString() }))
                } else {
                    setWallet(w => ({ ...w, connected: false, publicKey: null }))
                }
            })
        }

        setWallet(walletState)

        // Load user from localStorage
        const storedUser = localStorage.getItem('cartsage_user')
        const storedSettings = localStorage.getItem('cartsage_settings')
        const onboardingComplete = localStorage.getItem('onboarding_complete') === 'true'

        let userId = 'demo-user'
        let userState = { ...defaultUser }

        if (storedUser) {
            try {
                const parsed = JSON.parse(storedUser)
                userId = parsed.id || userId
                userState = { ...userState, ...parsed, onboardingComplete }
            } catch { }
        }

        if (storedSettings) {
            try {
                const settings = JSON.parse(storedSettings)
                userState.trackingMode = settings.trackingMode || 'hybrid'
            } catch { }
        }

        userState.id = userId
        setUserState(userState)

        // Fetch carbon data
        await fetchCarbonData(userId)

        setLoading(false)
    }

    const fetchCarbonData = async (userId: string) => {
        try {
            // Fetch from insights endpoint
            const res = await fetch(`${API_URL}/api/v1/ml/insights/${userId}?period=weekly`)
            if (res.ok) {
                const data = await res.json()
                const totalCO2 = data.summary?.total_carbon_kg || 0

                setCarbon({
                    totalCO2Saved: totalCO2,
                    weeklyCarbon: totalCO2,
                    monthlyCarbon: totalCO2 * 4,
                    receiptsScanned: data.receipts_analyzed || 0,
                    currentStreak: data.goals?.days_on_track || 0,
                    ecoScore: data.summary?.eco_score || 50,
                    nftTierUnlocked: calculateNFTTier(totalCO2),
                    stakingAPYBoost: calculateStakingBoost(totalCO2),
                    creditScoreBoost: calculateCreditBoost(totalCO2),
                    lastUpdated: new Date().toISOString()
                })
            }
        } catch (error) {
            console.log('Using default carbon data')
        }
    }

    const connectWallet = useCallback(async () => {
        // Check both possible locations for Phantom
        const solana = (window as any).phantom?.solana || (window as any).solana

        if (!solana?.isPhantom) {
            console.log('Phantom not detected in AppContext')
            // Do NOT redirect - just return silently
            return
        }

        try {
            setWallet(w => ({ ...w, connecting: true }))
            const response = await solana.connect()
            const publicKey = response.publicKey.toString()

            setWallet(w => ({
                ...w,
                connected: true,
                publicKey,
                connecting: false
            }))

            // Save to localStorage
            localStorage.setItem('wallet_address', publicKey)

            // Link wallet to user in backend token system
            if (user.id) {
                try {
                    await fetch(`${API_URL}/api/v1/tokens/link-wallet/${user.id}?wallet_address=${publicKey}`, {
                        method: 'POST'
                    })
                } catch (linkError) {
                    console.error('Failed to link wallet in backend:', linkError)
                }
            }
        } catch (error: any) {
            console.error('Wallet connection error:', error?.message || error)
            setWallet(w => ({ ...w, connecting: false }))
            // Don't re-throw - handle gracefully
        }
    }, [])

    const disconnectWallet = useCallback(async () => {
        const solana = (window as any).solana
        if (solana) {
            await solana.disconnect()
        }
        setWallet(w => ({ ...w, connected: false, publicKey: null }))
        localStorage.removeItem('wallet_address')
    }, [])

    const signMessage = useCallback(async (message: string): Promise<string | null> => {
        const solana = (window as any).solana
        if (!solana) return null

        try {
            const encoded = new TextEncoder().encode(message)
            const { signature } = await solana.signMessage(encoded)
            return btoa(String.fromCharCode(...signature))
        } catch {
            return null
        }
    }, [])

    const refreshCarbonData = useCallback(async () => {
        if (user.id) {
            await fetchCarbonData(user.id)
        }
    }, [user.id])

    const addCarbon = useCallback((kg: number) => {
        setCarbon(c => {
            const newTotal = c.totalCO2Saved + kg
            return {
                ...c,
                totalCO2Saved: newTotal,
                weeklyCarbon: c.weeklyCarbon + kg,
                receiptsScanned: c.receiptsScanned + 1,
                nftTierUnlocked: calculateNFTTier(newTotal),
                stakingAPYBoost: calculateStakingBoost(newTotal),
                creditScoreBoost: calculateCreditBoost(newTotal),
                lastUpdated: new Date().toISOString()
            }
        })
    }, [])

    const setUser = useCallback((updates: Partial<UserState>) => {
        setUserState(u => {
            const newUser = { ...u, ...updates }
            return newUser
        })
    }, [])

    const signTransaction = async (transaction: any) => {
        const solana = (window as any).solana
        if (solana?.isPhantom) {
            try {
                return await solana.signTransaction(transaction)
            } catch (err) {
                console.error('Sign Transaction failed:', err)
                return null
            }
        }
        return null
    }

    const refreshBalance = async () => {
        // Reuse the logic from the effect
        if (wallet.connected && wallet.publicKey && user.id) {
            try {
                // Priority 1: Direct On-Chain Balance
                const onChainRes = await fetch(`${API_URL}/api/v1/solana-devnet/token-balance/${wallet.publicKey}`)
                if (onChainRes.ok) {
                    const data = await onChainRes.json()
                    const onChainBalance = typeof data.balance === 'number' ? data.balance : parseFloat(data.balance || '0')
                    setUserState(u => ({ ...u, sageBalance: onChainBalance }))
                    return
                }

                // Fallback
                const res = await fetch(`${API_URL}/api/v1/tokens/balance/${user.id}`)
                if (res.ok) {
                    const data = await res.json()
                    setUserState(u => ({ ...u, sageBalance: data.balance }))
                }
            } catch (err) {
                console.error('Failed to refresh balance:', err)
            }
        }
    }

    const value = {
        wallet,
        connectWallet,
        disconnectWallet,
        signMessage,
        signTransaction,
        carbon,
        refreshCarbonData,
        addCarbon,
        refreshBalance,
        user,
        setUser: (u: Partial<UserState>) => setUserState(prev => ({ ...prev, ...u })),
        loading
    }

    return (
        <AppContext.Provider value={value}>
            {children}
        </AppContext.Provider>
    )
}

export default AppContext
