# CartSage - Technical Design Document

> Generated using Kiro spec-driven development workflow
> Last updated: 2024-12-28

## Overview

This document outlines the technical architecture, data flows, API specifications, and implementation considerations for the CartSage platform.

---

## 1. System Architecture

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     Next.js 14 Frontend                              │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │   │
│  │  │Dashboard │ │QuickScan │ │ Battles  │ │Marketplace│ │  Wallet  │  │   │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘  │   │
│  │                          │                                          │   │
│  │  ┌──────────────────────────────────────────────────────────────┐  │   │
│  │  │              AppContext (Global State Management)             │  │   │
│  │  │  • Wallet State  • User State  • Carbon Data  • SAGE Balance │  │   │
│  │  └──────────────────────────────────────────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API LAYER                                       │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                   FastAPI Backend (Python)                           │   │
│  │                                                                      │   │
│  │  /api/v1/ocr/*        → Receipt scanning, carbon calculation        │   │
│  │  /api/v1/tokens/*     → SAGE token operations                       │   │
│  │  /api/v1/battle/*     → Carbon battles, ELO system                  │   │
│  │  /api/v1/marketplace/* → Offset purchases                           │   │
│  │  /api/v1/solana-devnet/* → Blockchain operations                    │   │
│  │  /api/v1/groups/*     → Team challenges                             │   │
│  │  /api/v1/ml/*         → Onboarding, predictions                     │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DATA & SERVICES LAYER                              │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐    │
│  │   Supabase   │  │  Solana      │  │    Groq      │  │   Gemini     │    │
│  │  PostgreSQL  │  │   Devnet     │  │   LLM API    │  │  Vision AI   │    │
│  │              │  │              │  │              │  │              │    │
│  │ • Users      │  │ • SAGE Token │  │ • Eco        │  │ • Receipt    │    │
│  │ • Receipts   │  │   Mint       │  │   Alternatives│ │   OCR        │    │
│  │ • Balances   │  │ • Token      │  │ • Tips       │  │              │    │
│  │ • Battles    │  │   Transfers  │  │              │  │              │    │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Component Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           FRONTEND COMPONENTS                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────┐   ┌─────────────┐   ┌─────────────┐   ┌─────────────┐     │
│  │  AppLayout  │──▶│   Sidebar   │   │   TopBar    │──▶│NavbarBalance│     │
│  └─────────────┘   └─────────────┘   └─────────────┘   └─────────────┘     │
│         │                                                                    │
│         ▼                                                                    │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        PAGE COMPONENTS                               │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │   │
│  │  │Dashboard │ │QuickScan │ │ Battles  │ │Marketplace│ │ Staking  │  │   │
│  │  │ /        │ │ /scan    │ │ /battles │ │/marketplace│ │/staking │  │   │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘  │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │   │
│  │  │  Wallet  │ │   NFT    │ │  Groups  │ │Leaderboard│ │ Settings │  │   │
│  │  │ /wallet  │ │  /nft    │ │ /groups  │ │/leaderboard││/settings │  │   │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘  │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                        SHARED COMPONENTS                             │   │
│  │  ┌───────────┐ ┌───────────┐ ┌───────────┐ ┌───────────┐            │   │
│  │  │SolanaWallet│ │SageMascot │ │CarbonCard │ │TokenBalance│           │   │
│  │  └───────────┘ └───────────┘ └───────────┘ └───────────┘            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Data Flow Diagrams

### 2.1 Receipt Scanning Flow

```
┌──────┐    ┌─────────────┐    ┌──────────────┐    ┌────────────┐    ┌──────────┐
│ User │───▶│ QuickScan   │───▶│ POST /ocr/   │───▶│ Gemini API │───▶│ Extract  │
│      │    │ Component   │    │ quick-scan   │    │ Vision OCR │    │ Items    │
└──────┘    └─────────────┘    └──────────────┘    └────────────┘    └────┬─────┘
                                                                          │
                                                                          ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                           CARBON CALCULATION                                  │
│  ┌───────────────┐    ┌───────────────┐    ┌───────────────┐                │
│  │ Item → Category│───▶│ Apply Emission │───▶│ Calculate     │                │
│  │ Mapping        │    │ Factors        │    │ Total CO₂     │                │
│  └───────────────┘    └───────────────┘    └───────────────┘                │
└──────────────────────────────────────────────────────────────────────────────┘
                                                                          │
                                                                          ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                        AI ALTERNATIVES (Groq)                                 │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │ Prompt: "For each item, suggest eco-friendly alternatives with        │  │
│  │          estimated CO₂ savings percentage"                            │  │
│  └───────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
                                                                          │
                                                                          ▼
┌──────┐    ┌─────────────────────────────────────────────────────────────────┐
│ User │◀──│ Display: Items + CO₂ + Alternatives + Potential Savings         │
└──────┘    └─────────────────────────────────────────────────────────────────┘
```

### 2.2 Token Earning Flow

```
┌──────────┐    ┌───────────────┐    ┌────────────────┐    ┌─────────────────┐
│ User     │───▶│ Trigger Action │───▶│ POST /tokens/  │───▶│ BALANCE_CACHE   │
│ Action   │    │ (scan, win,   │    │ earn           │    │ (In-Memory)     │
│          │    │  challenge)   │    │                │    │                 │
└──────────┘    └───────────────┘    └────────────────┘    └────────┬────────┘
                                                                     │
                     ┌───────────────────────────────────────────────┘
                     │
                     ▼
           ┌─────────────────┐              ┌───────────────────────────────┐
           │ Update Supabase │◀─────────────│ Best-effort persist           │
           │ (async)         │              │ (non-blocking)                │
           └─────────────────┘              └───────────────────────────────┘
                     │
                     ▼
           ┌─────────────────┐              ┌───────────────────────────────┐
           │ Mint on Solana  │◀─────────────│ If wallet connected           │
           │ Devnet (optional)│             │ (real blockchain token)       │
           └─────────────────┘              └───────────────────────────────┘
                     │
                     ▼
           ┌─────────────────┐
           │ Return new      │
           │ balance to UI   │
           └─────────────────┘
```

### 2.3 Staked Battle Flow

```
┌────────────────────────────────────────────────────────────────────────────┐
│                         BATTLE INITIATION                                   │
├────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────┐    ┌────────────┐    ┌────────────┐    ┌─────────────┐      │
│  │ Toggle   │───▶│ Select     │───▶│ Verify     │───▶│ Join Queue  │      │
│  │ Staked   │    │ Amount     │    │ Balance ≥  │    │             │      │
│  │ Mode     │    │ (5-100)    │    │ Stake      │    │             │      │
│  └──────────┘    └────────────┘    └────────────┘    └─────────────┘      │
└────────────────────────────────────────────────────────────────────────────┘
                                                              │
                                                              ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                           BATTLE GAMEPLAY                                   │
├────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────────────┐     │
│  │ 5 Questions × 10 seconds each                                     │     │
│  │ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐│     │
│  │ │    Q1    │ │    Q2    │ │    Q3    │ │    Q4    │ │    Q5    ││     │
│  │ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘│     │
│  └──────────────────────────────────────────────────────────────────┘     │
└────────────────────────────────────────────────────────────────────────────┘
                                                              │
                                                              ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                         BATTLE RESOLUTION                                   │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐          │
│  │     WIN          │   │     LOSE        │   │     DRAW        │          │
│  │ ────────────────│   │ ────────────────│   │ ────────────────│          │
│  │ POST /tokens/earn│   │ POST /tokens/earn│  │ No transaction  │          │
│  │ +stake × 2       │   │ -stake          │   │ Stake returned  │          │
│  │ +ELO             │   │ -ELO            │   │ No ELO change   │          │
│  └─────────────────┘   └─────────────────┘   └─────────────────┘          │
│                                                                             │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. API Endpoints

### 3.1 OCR Router (`/api/v1/ocr/`)

| Endpoint | Method | Description | Request Body | Response |
|----------|--------|-------------|--------------|----------|
| `/quick-scan` | POST | Process receipt image | `{ image: base64 }` | `{ items, total_co2, alternatives }` |
| `/manual-entry` | POST | Add items manually | `{ items: [...] }` | `{ total_co2, suggestions }` |

### 3.2 Tokens Router (`/api/v1/tokens/`)

| Endpoint | Method | Description | Request Body | Response |
|----------|--------|-------------|--------------|----------|
| `/balance/{user_id}` | GET | Get user balance | - | `{ balance, transactions }` |
| `/earn` | POST | Award tokens | `{ user_id, action, amount? }` | `{ new_balance, tx_id }` |
| `/link-wallet` | POST | Link Solana wallet | `{ user_id, wallet_address }` | `{ success }` |
| `/transactions/{user_id}` | GET | Get transaction history | - | `{ transactions: [...] }` |

### 3.3 Battle Router (`/api/v1/battle/`)

| Endpoint | Method | Description | Request Body | Response |
|----------|--------|-------------|--------------|----------|
| `/ranked/player/{user_id}` | GET | Get player rank info | - | `{ elo, tier, wins, losses }` |
| `/ranked/queue` | POST | Join matchmaking queue | `{ user_id }` | `{ queue_id }` |
| `/ranked/leaderboard` | GET | Get rankings | - | `{ players: [...] }` |
| `/season/current` | GET | Get current season info | - | `{ name, days_remaining }` |

### 3.4 Solana Devnet Router (`/api/v1/solana-devnet/`)

| Endpoint | Method | Description | Request Body | Response |
|----------|--------|-------------|--------------|----------|
| `/status` | GET | Get Devnet status | - | `{ connected, token_mint }` |
| `/token-balance/{wallet}` | GET | Get on-chain balance | - | `{ balance }` |
| `/mint-tokens` | POST | Mint SAGE tokens | `{ wallet, amount }` | `{ tx_signature }` |
| `/airdrop` | POST | Request SOL airdrop | `{ wallet }` | `{ tx_signature }` |

---

## 4. Database Schema

### 4.1 Core Tables (Supabase PostgreSQL)

```sql
-- User token balances (with in-memory cache fallback)
CREATE TABLE token_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT UNIQUE NOT NULL,
    wallet_address TEXT,
    balance DECIMAL(18, 6) DEFAULT 0,
    staked_balance DECIMAL(18, 6) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Token transaction history
CREATE TABLE token_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    amount DECIMAL(18, 6) NOT NULL,
    balance_after DECIMAL(18, 6) NOT NULL,
    tx_signature TEXT,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Scanned receipts
CREATE TABLE receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL,
    store_name TEXT,
    items JSONB,
    total_co2 DECIMAL(10, 2),
    category TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Battle rankings
CREATE TABLE player_rankings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT UNIQUE NOT NULL,
    elo INTEGER DEFAULT 1000,
    tier TEXT DEFAULT 'iron',
    division INTEGER DEFAULT 4,
    wins INTEGER DEFAULT 0,
    losses INTEGER DEFAULT 0,
    streak INTEGER DEFAULT 0,
    peak_elo INTEGER DEFAULT 1000,
    is_placed BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 5. Technology Stack

### 5.1 Frontend
| Technology | Purpose | Version |
|------------|---------|---------|
| Next.js | React framework | 14.x |
| Chakra UI | Component library | 2.x |
| Framer Motion | Animations | 10.x |
| @solana/web3.js | Blockchain integration | 1.x |

### 5.2 Backend
| Technology | Purpose | Version |
|------------|---------|---------|
| FastAPI | API framework | 0.100+ |
| Python | Language | 3.11+ |
| Pydantic | Data validation | 2.x |
| httpx | HTTP client | 0.24+ |

### 5.3 External Services
| Service | Purpose |
|---------|---------|
| Supabase | Database & Auth |
| Solana Devnet | Blockchain (SAGE tokens) |
| Groq | LLM for eco-alternatives |
| Google Gemini | Vision AI for OCR |

---

## 6. Security Considerations

### 6.1 API Security
- All endpoints require CORS origin validation
- Supabase service role key is server-side only
- Wallet signatures validate transaction authenticity

### 6.2 Data Privacy
- User receipts are processed but not stored permanently unless opted-in
- No PII transmitted to AI services
- localStorage used for session data, not sensitive credentials

### 6.3 Blockchain Security
- All token operations use Solana Devnet (testnet)
- Private keys never leave user's Phantom wallet
- Transaction signatures are verified before crediting balances

---

## 7. Error Handling Strategy

### 7.1 Backend Resilience
```
┌─────────────────────────────────────────────────────────────────┐
│                    TOKEN BALANCE FALLBACK                        │
├─────────────────────────────────────────────────────────────────┤
│  1. Check BALANCE_CACHE (in-memory) ─────▶ Found? Return        │
│                │                                                 │
│                ▼                                                 │
│  2. Query Supabase ─────────────────────▶ Success? Cache + Return│
│                │                                                 │
│                ▼                                                 │
│  3. Create default balance (0) ─────────▶ Cache + Return        │
└─────────────────────────────────────────────────────────────────┘
```

### 7.2 Frontend Error States
- Network errors show retry buttons with toast notifications
- Wallet connection failures provide installation guidance
- OCR failures allow manual item entry fallback
