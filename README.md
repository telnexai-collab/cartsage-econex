# 🌿 CartSage — AI-Powered Carbon Footprint Tracker

> **Transform every shopping receipt into climate action.** Scan, track, earn crypto rewards, and compete to save the planet.

[![Solana](https://img.shields.io/badge/Solana-Devnet-9945FF?style=for-the-badge&logo=solana)](https://solana.com)
[![Next.js](https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?style=for-the-badge&logo=supabase)](https://supabase.com)
[![Kiro](https://img.shields.io/badge/Kiro-Spec--Driven-blue?style=for-the-badge)](https://kiro.dev)

---

## 📋 Table of Contents

1. [Overview](#-overview)
2. [Problem Statement](#-problem-statement)
3. [Solution](#-solution)
4. [Features](#-features)
5. [System Architecture](#-system-architecture)
6. [Tech Stack](#-tech-stack)
7. [Project Structure](#-project-structure)
8. [Data Flow](#-data-flow)
9. [API Reference](#-api-reference)
10. [Database Schema](#-database-schema)
11. [Token Economy](#-token-economy)
12. [Carbon Calculation](#-carbon-calculation)
13. [Installation](#-installation)
14. [Configuration](#-configuration)
15. [Development](#-development)
16. [Deployment](#-deployment)
17. [Hackathon Tracks](#-hackathon-tracks)
18. [Team](#-team)
19. [License](#-license)

---

## 🎯 Overview

**CartSage** is an innovative sustainability platform that gamifies carbon footprint tracking. By combining AI-powered receipt scanning, blockchain rewards, and competitive gaming mechanics, we make environmental consciousness accessible, engaging, and rewarding.

### The Vision

Every purchase leaves a carbon footprint. CartSage makes that invisible impact visible, provides actionable alternatives, and incentivizes sustainable choices through cryptocurrency rewards on Solana.

---

## 🔴 Problem Statement

### The Climate Impact Gap

1. **Awareness Gap**: The average household generates **48 tons of CO₂ annually** from consumption, yet most people have no idea what their purchases contribute.

2. **Action Gap**: Even environmentally conscious consumers struggle to identify which swaps actually matter. Is organic better? Local? Plant-based?

3. **Motivation Gap**: Existing carbon calculators are boring spreadsheets. There's no reward for making better choices, no consequence for ignoring sustainability.

### Why Existing Solutions Fail

| Solution | Problem |
|----------|---------|
| Carbon Calculators | Manual data entry, boring UI, no incentives |
| Eco Apps | Lecture-based, guilt-driven, low retention |
| Sustainability Blogs | Information overload, no personalization |
| Government Programs | Slow, bureaucratic, not consumer-facing |

---

## 💡 Solution

CartSage addresses all three gaps with a unified platform:

### 1. **Effortless Tracking**
Snap a photo of any receipt. Our AI (Gemini Vision + OpenRouter) extracts every item and calculates its carbon footprint in seconds.

### 2. **Actionable Insights**
For each high-carbon item, we suggest greener alternatives with exact CO₂ savings. "Swap beef for chicken: save 70% carbon."

### 3. **Real Incentives**
Earn **SAGE tokens** (Solana SPL token) for every sustainable action. Use tokens in our marketplace, stake them in battles, or mint achievement NFTs.

### 4. **Gamification**
Compete in **Carbon Battles** — eco-knowledge quizzes where you wager SAGE tokens. Winner takes all. Climb the leaderboard and show off your rank.

---

## ✨ Features

### 📸 Quick Scan Receipt Analysis

- **Camera Integration**: Native camera access with viewfinder overlay
- **AI OCR**: Gemini Vision extracts items, quantities, prices from photos
- **CO₂ Calculation**: Real-time carbon footprint per item and total
- **Eco Alternatives**: AI-generated suggestions with savings percentages
- **History Tracking**: All scans saved for long-term insights

### 🪙 SAGE Token Economy

- **Blockchain Native**: Real SPL tokens on Solana Devnet
- **Earn Actions**: Scanning receipts, winning battles, completing challenges
- **Spend Actions**: Carbon offsets, staked battles, NFT minting
- **Wallet Integration**: Phantom wallet connection with balance display
- **Welcome Bonus**: 100 SAGE for new users (one-time claim)

### ⚔️ Carbon Battles

- **Ranked Matchmaking**: ELO-based skill rating system
- **AI Opponents**: Bot difficulty scales with your rank
- **Eco Quizzes**: 5 environmental knowledge questions per battle
- **Staked Mode**: Wager 5-100 SAGE tokens, winner takes 2x
- **Leaderboards**: Global rankings by ELO, CO₂ saved, tokens earned

### 🏪 Carbon Marketplace

- **Verified Offsets**: Purchase carbon credits with SAGE tokens
- **Tiered Products**: Different offset amounts for different prices
- **Transaction History**: Track all marketplace purchases
- **Impact Visualization**: See total CO₂ offset over time

### 🏆 NFT Achievements

- **Milestone Badges**: First scan, 100 tokens earned, battle champion
- **Rarity Tiers**: Common, Rare, Epic, Legendary
- **On-Chain Minting**: Real Solana NFTs with metadata
- **Gallery Display**: Show off achievements on your profile

### 👥 Social & Groups

- **Team Challenges**: Create or join eco groups
- **Collaborative Goals**: Group carbon reduction targets
- **Invite Codes**: Share and grow your team
- **Aggregate Leaderboards**: Team vs team competition

---

## 🏗️ System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                   │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                     Next.js 14 + React 18                             │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │  │
│  │  │  Scan    │ │ Battles  │ │Marketplace│ │   NFT    │ │ Wallet   │    │  │
│  │  │  Page    │ │   Page   │ │   Page   │ │  Gallery │ │   Page   │    │  │
│  │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘    │  │
│  │       │            │            │            │            │          │  │
│  │       └────────────┴────────────┴────────────┴────────────┘          │  │
│  │                              │                                        │  │
│  │              ┌───────────────▼───────────────┐                        │  │
│  │              │       AppContext.tsx          │                        │  │
│  │              │  • Wallet state (Phantom)     │                        │  │
│  │              │  • User session (Supabase)    │                        │  │
│  │              │  • SAGE balance               │                        │  │
│  │              │  • Carbon totals              │                        │  │
│  │              └───────────────┬───────────────┘                        │  │
│  └──────────────────────────────┼────────────────────────────────────────┘  │
└─────────────────────────────────┼───────────────────────────────────────────┘
                                  │ HTTPS / REST API
┌─────────────────────────────────▼───────────────────────────────────────────┐
│                              API LAYER                                      │
│  ┌───────────────────────────────────────────────────────────────────────┐  │
│  │                     FastAPI + Python 3.11                             │  │
│  │  ┌────────────────────────────────────────────────────────────────┐   │  │
│  │  │                        app/main.py                             │   │  │
│  │  │  • CORS middleware          • Router registration               │   │  │
│  │  │  • Health endpoints         • Lifespan management               │   │  │
│  │  └────────────────────────────────────────────────────────────────┘   │  │
│  │                              │                                        │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │  │
│  │  │  OCR     │ │  Tokens  │ │ Battles  │ │   NFT    │ │  Groups  │    │  │
│  │  │ Router   │ │  Router  │ │  Router  │ │  Router  │ │  Router  │    │  │
│  │  │          │ │          │ │          │ │          │ │          │    │  │
│  │  │/quick-   │ │/balance  │ │/match    │ │/mint     │ │/create   │    │  │
│  │  │ scan     │ │/earn     │ │/submit   │ │/gallery  │ │/join     │    │  │
│  │  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘    │  │
│  └───────┼────────────┼────────────┼────────────┼────────────┼──────────┘  │
└──────────┼────────────┼────────────┼────────────┼────────────┼─────────────┘
           │            │            │            │            │
┌──────────▼────────────▼────────────▼────────────▼────────────▼─────────────┐
│                           SERVICE LAYER                                    │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐       │
│  │  OpenRouter  │ │   Supabase   │ │    Solana    │ │  In-Memory   │       │
│  │   + Gemini   │ │  PostgreSQL  │ │    Devnet    │ │    Cache     │       │
│  │              │ │              │ │              │ │              │       │
│  │ • Vision OCR │ │ • Users      │ │ • SAGE Token │ │ • Balances   │       │
│  │ • Text LLM   │ │ • Receipts   │ │ • NFT Mint   │ │ • Sessions   │       │
│  │ • Alts Gen   │ │ • Battles    │ │ • Transfers  │ │ • Rate Limit │       │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘       │
└────────────────────────────────────────────────────────────────────────────┘
```

### Component Interaction Flow

```
User Action          Frontend              Backend                 External
───────────         ─────────             ─────────               ─────────
                         
[Scan Receipt] ──► QuickScan.tsx ──► POST /ocr/quick-scan ──► OpenRouter API
                         │                    │                      │
                         │                    │◄─── JSON: items, ────┘
                         │                    │      CO₂ data
                         │                    │
                         │◄── ReceiptResult ──┘
                         │
                         ▼
              Display items + CO₂
              + eco alternatives
                         │
                         ▼
[Claim Tokens] ──► AppContext ──► POST /tokens/earn ──► Supabase DB
                         │                │                  │
                         │                │◄── +5 SAGE ──────┘
                         │                │
                         │◄── Updated ────┘
                             balance
```

---

## 🛠️ Tech Stack

### Frontend

| Technology | Version | Purpose |
|------------|---------|---------|
| **Next.js** | 14.x | React framework, App Router, SSR |
| **TypeScript** | 5.x | Type safety, better DX |
| **Chakra UI** | 2.x | Component library, theming |
| **Framer Motion** | 10.x | Animations, transitions |
| **@solana/web3.js** | 1.x | Solana blockchain interaction |
| **@solana/spl-token** | 0.4.x | SPL token operations |

### Backend

| Technology | Version | Purpose |
|------------|---------|---------|
| **FastAPI** | 0.104+ | Async REST API framework |
| **Python** | 3.11+ | Backend language |
| **Pydantic** | 2.x | Data validation, serialization |
| **httpx** | 0.25+ | Async HTTP client |
| **Pillow** | 10.x | Image processing |
| **python-dotenv** | 1.x | Environment management |

### Database & Auth

| Technology | Purpose |
|------------|---------|
| **Supabase** | PostgreSQL database + Row Level Security |
| **Supabase Auth** | User authentication, session management |

### AI & ML

| Service | Model | Purpose |
|---------|-------|---------|
| **OpenRouter** | Llama 3.2 11B Vision | Receipt OCR, item extraction |
| **Google Gemini** | 1.5 Flash | Fallback vision, text generation |
| **Groq** | Llama 3.1 8B | Eco alternatives generation |

### Blockchain

| Technology | Network | Purpose |
|------------|---------|---------|
| **Solana** | Devnet | Token operations, NFT minting |
| **Phantom** | - | Browser wallet integration |
| **SPL Token** | - | SAGE token standard |

---

## 📁 Project Structure

```
cartsage/
│
├── 📂 frontend/                      # Next.js 14 Application
│   │
│   ├── 📂 app/                       # App Router (pages)
│   │   ├── 📄 layout.tsx             # Root layout with providers
│   │   ├── 📄 page.tsx               # Landing page
│   │   ├── 📂 scan/                  # Receipt scanning
│   │   │   └── 📄 page.tsx           # Quick scan interface
│   │   ├── 📂 battles/               # Carbon Battles
│   │   │   └── 📄 page.tsx           # Matchmaking + quiz UI
│   │   ├── 📂 marketplace/           # Carbon offsets
│   │   │   └── 📄 page.tsx           # Offset purchase
│   │   ├── 📂 leaderboard/           # Rankings
│   │   │   └── 📄 page.tsx           # Global leaderboards
│   │   ├── 📂 nft/                   # Achievements
│   │   │   └── 📄 page.tsx           # NFT gallery + minting
│   │   ├── 📂 groups/                # Team challenges
│   │   │   └── 📄 page.tsx           # Group management
│   │   └── 📂 insights/              # Analytics
│   │       └── 📄 page.tsx           # Carbon history charts
│   │
│   ├── 📂 components/                # Reusable Components
│   │   ├── 📄 QuickScan.tsx          # Camera + OCR interface
│   │   ├── 📄 SolanaWallet.tsx       # Phantom connection
│   │   ├── 📄 SageMascot.tsx         # AI assistant character
│   │   ├── 📄 TopBar.tsx             # Navigation header
│   │   ├── 📄 Sidebar.tsx            # Side navigation
│   │   └── 📄 CarbonChart.tsx        # Visualization components
│   │
│   ├── 📂 lib/                       # Utilities
│   │   ├── 📂 context/               # React Contexts
│   │   │   └── 📄 AppContext.tsx     # Global state provider
│   │   ├── 📄 supabase.ts            # Supabase client
│   │   └── 📄 utils.ts               # Helper functions
│   │
│   ├── 📄 package.json               # Dependencies
│   ├── 📄 next.config.js             # Next.js config
│   ├── 📄 tsconfig.json              # TypeScript config
│   └── 📄 .env.local                 # Environment variables
│
├── 📂 backend/                       # FastAPI Application
│   │
│   ├── 📂 app/                       # Application code
│   │   ├── 📄 main.py                # Entry point, router setup
│   │   ├── 📄 config.py              # Configuration management
│   │   ├── 📄 database.py            # Supabase connection
│   │   ├── 📄 logging_config.py      # Structured logging
│   │   │
│   │   └── 📂 routers/               # API Routes
│   │       ├── 📄 ocr.py             # Receipt scanning endpoints
│   │       ├── 📄 tokens.py          # SAGE token operations
│   │       ├── 📄 battles.py         # Battle matchmaking
│   │       ├── 📄 nft.py             # NFT minting
│   │       ├── 📄 groups.py          # Team challenges
│   │       ├── 📄 marketplace.py     # Carbon offsets
│   │       ├── 📄 chat.py            # AI assistant
│   │       └── 📄 leaderboard.py     # Rankings
│   │
│   ├── 📂 scripts/                   # Utility scripts
│   │   └── 📄 init_token.py          # SAGE token initialization
│   │
│   ├── 📄 requirements.txt           # Python dependencies
│   ├── 📄 .env                       # Environment variables
│   └── 📄 Dockerfile                 # Container config
│
├── 📂 .kiro/                         # Kiro Specifications
│   │
│   ├── 📂 specs/                     # Feature specs
│   │   └── 📂 cartsage-core/
│   │       ├── 📄 requirements.md    # User stories (EARS)
│   │       ├── 📄 design.md          # Technical architecture
│   │       └── 📄 tasks.md           # Implementation checklist
│   │
│   └── 📂 steering/                  # Conventions
│       ├── 📄 coding-standards.md    # Code style guide
│       └── 📄 project-overview.md    # Project context
│
├── 📄 README.md                      # This file
├── 📄 .gitignore                     # Git ignore rules
└── 📄 LICENSE                        # MIT License
```

---

## 🔄 Data Flow

### Receipt Scanning Flow

```
┌────────────┐      ┌────────────┐      ┌────────────┐      ┌────────────┐
│   User     │      │  Frontend  │      │  Backend   │      │ OpenRouter │
│            │      │            │      │            │      │   API      │
└─────┬──────┘      └─────┬──────┘      └─────┬──────┘      └─────┬──────┘
      │                   │                   │                   │
      │ 1. Upload photo   │                   │                   │
      │──────────────────►│                   │                   │
      │                   │                   │                   │
      │                   │ 2. POST /quick-scan                   │
      │                   │   (base64 image)  │                   │
      │                   │──────────────────►│                   │
      │                   │                   │                   │
      │                   │                   │ 3. Vision API     │
      │                   │                   │──────────────────►│
      │                   │                   │                   │
      │                   │                   │ 4. JSON items     │
      │                   │                   │◄──────────────────│
      │                   │                   │                   │
      │                   │                   │ 5. Calculate CO₂  │
      │                   │                   │    per item       │
      │                   │                   │                   │
      │                   │                   │ 6. Generate       │
      │                   │                   │    alternatives   │
      │                   │                   │                   │
      │                   │ 7. ReceiptResult  │                   │
      │                   │◄──────────────────│                   │
      │                   │                   │                   │
      │ 8. Display items  │                   │                   │
      │    + CO₂ + alts   │                   │                   │
      │◄──────────────────│                   │                   │
```

### Token Earning Flow

```
┌────────────┐      ┌────────────┐      ┌────────────┐      ┌────────────┐
│   User     │      │  Frontend  │      │  Backend   │      │  Supabase  │
└─────┬──────┘      └─────┬──────┘      └─────┬──────┘      └─────┬──────┘
      │                   │                   │                   │
      │ 1. Complete action│                   │                   │
      │   (scan/battle)   │                   │                   │
      │──────────────────►│                   │                   │
      │                   │                   │                   │
      │                   │ 2. POST /tokens/earn                  │
      │                   │   {user_id, action, amount}           │
      │                   │──────────────────►│                   │
      │                   │                   │                   │
      │                   │                   │ 3. UPDATE         │
      │                   │                   │    user_balances  │
      │                   │                   │──────────────────►│
      │                   │                   │                   │
      │                   │                   │ 4. Success        │
      │                   │                   │◄──────────────────│
      │                   │                   │                   │
      │                   │                   │ 5. Log transaction│
      │                   │                   │──────────────────►│
      │                   │                   │                   │
      │                   │ 6. New balance    │                   │
      │                   │◄──────────────────│                   │
      │                   │                   │                   │
      │ 7. Update UI      │                   │                   │
      │◄──────────────────│                   │                   │
```

### Staked Battle Flow

```
┌────────────┐      ┌────────────┐      ┌────────────┐
│  Player    │      │  Frontend  │      │  Backend   │
└─────┬──────┘      └─────┬──────┘      └─────┬──────┘
      │                   │                   │
      │ 1. Enable staked  │                   │
      │    mode (50 SAGE) │                   │
      │──────────────────►│                   │
      │                   │                   │
      │                   │ 2. Validate       │
      │                   │    balance >= 50  │
      │                   │                   │
      │ 3. Find match     │                   │
      │──────────────────►│                   │
      │                   │                   │
      │                   │ 4. Generate bot   │
      │                   │    opponent       │
      │                   │                   │
      │ 5. Answer quiz    │                   │
      │    questions      │                   │
      │──────────────────►│                   │
      │                   │                   │
      │ 6. Calculate      │                   │
      │    winner         │                   │
      │                   │                   │
      │                   │ 7. If WIN:        │
      │                   │    POST /earn     │
      │                   │    +100 SAGE      │
      │                   │──────────────────►│
      │                   │                   │
      │                   │ 8. If LOSE:       │
      │                   │    POST /earn     │
      │                   │    -50 SAGE       │
      │                   │──────────────────►│
      │                   │                   │
      │ 9. Show result +  │                   │
      │    new balance    │                   │
      │◄──────────────────│                   │
```

---

## 📡 API Reference

### Base URL
```
Development: http://localhost:8000/api/v1
Production:  https://your-domain.com/api/v1
```

### OCR Endpoints

#### `POST /ocr/quick-scan`
Analyze a receipt image and return items with CO₂ calculations.

**Request:**
```bash
curl -X POST "http://localhost:8000/api/v1/ocr/quick-scan" \
  -F "file=@receipt.jpg"
```

**Response:**
```json
{
  "store_name": "Fresh Mart",
  "date": "2024-12-26",
  "items": [
    {
      "name": "Rice Basmati",
      "quantity": 1,
      "unit": "kg",
      "price": 145,
      "category": "grains",
      "co2_per_kg": 2.7,
      "co2_total": 2.7
    },
    {
      "name": "Chicken",
      "quantity": 0.5,
      "unit": "kg",
      "price": 185,
      "category": "meat",
      "co2_per_kg": 6.9,
      "co2_total": 3.45
    }
  ],
  "total": 777,
  "currency": "INR",
  "total_co2": 12.5,
  "eco_tips": [
    "Consider plant-based proteins for lower carbon impact",
    "Buy local produce when available"
  ]
}
```

---

### Token Endpoints

#### `GET /tokens/balance/{user_id}`
Get current SAGE token balance.

**Response:**
```json
{
  "user_id": "demo-user-abc123",
  "balance": 150,
  "last_updated": "2024-12-28T10:30:00Z"
}
```

#### `POST /tokens/earn`
Award or deduct SAGE tokens.

**Request:**
```json
{
  "user_id": "demo-user-abc123",
  "action": "RECEIPT_SCAN",
  "amount": 5
}
```

**Actions:**
| Action | Default Amount |
|--------|----------------|
| `RECEIPT_SCAN` | +5 |
| `ECO_CHOICE` | +10 |
| `BATTLE_WIN` | +15 |
| `DAILY_CHALLENGE` | +20 |
| `WELCOME_BONUS` | +100 |
| `CARBON_BATTLE_WIN` | Custom (+stake) |
| `CARBON_BATTLE_LOSS` | Custom (-stake) |

---

### Battle Endpoints

#### `POST /battles/match`
Find or create a battle match.

**Request:**
```json
{
  "user_id": "demo-user-abc123",
  "elo_rating": 1200
}
```

**Response:**
```json
{
  "battle_id": "battle-xyz789",
  "opponent": {
    "name": "EcoBot_Alpha",
    "elo": 1180,
    "tier": "Silver"
  },
  "questions": [
    {
      "id": 1,
      "text": "Which produces more CO₂ per kg?",
      "options": ["Beef", "Chicken", "Pork", "Fish"],
      "correct_index": 0
    }
  ]
}
```

---

## 🗃️ Database Schema

### Tables

#### `users`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key |
| email | VARCHAR | User email |
| wallet_address | VARCHAR | Solana wallet |
| created_at | TIMESTAMP | Registration date |

#### `token_balances`
| Column | Type | Description |
|--------|------|-------------|
| user_id | VARCHAR | User identifier |
| balance | INTEGER | Current SAGE balance |
| updated_at | TIMESTAMP | Last update |

#### `token_transactions`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Transaction ID |
| user_id | VARCHAR | User identifier |
| action | VARCHAR | Action type |
| amount | INTEGER | Tokens +/- |
| timestamp | TIMESTAMP | Transaction time |

#### `receipts`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Receipt ID |
| user_id | VARCHAR | User identifier |
| store_name | VARCHAR | Store name |
| total_co2 | FLOAT | Total carbon |
| items | JSONB | Item details |
| scanned_at | TIMESTAMP | Scan time |

#### `battles`
| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Battle ID |
| player_id | VARCHAR | Player identifier |
| opponent_type | VARCHAR | "bot" or "player" |
| player_score | INTEGER | Player points |
| opponent_score | INTEGER | Opponent points |
| stake_amount | INTEGER | Wagered tokens |
| elo_change | INTEGER | Rating change |
| completed_at | TIMESTAMP | End time |

---

## 🪙 Token Economy

### SAGE Token Specifications

| Property | Value |
|----------|-------|
| **Name** | SAGE Token |
| **Symbol** | SAGE |
| **Network** | Solana Devnet |
| **Standard** | SPL Token |
| **Decimals** | 0 (whole tokens only) |

### Earning Rates

| Action | SAGE Earned | Frequency |
|--------|-------------|-----------|
| First-time scan | +5 | Per receipt |
| Eco alternative chosen | +10 | Per choice |
| Carbon Battle win | +15 | Per battle |
| Staked Battle win | +2x stake | Per battle |
| Daily challenge | +20 | Per day |
| Group challenge | +50 | Per completion |
| Welcome bonus | +100 | One-time |

### Spending Options

| Action | SAGE Cost |
|--------|-----------|
| Bronze carbon offset | 50 |
| Silver carbon offset | 100 |
| Gold carbon offset | 250 |
| NFT Achievement mint | 25-100 |
| Staked battle entry | 5-100 |

---

## 🌍 Carbon Calculation

### Emission Factors

Our CO₂ database uses peer-reviewed emission factors (kg CO₂ per kg of product):

#### Protein Sources
| Item | CO₂ (kg/kg) | Source |
|------|-------------|--------|
| Beef | 27.0 | OWID |
| Mutton/Lamb | 24.0 | OWID |
| Cheese | 13.5 | OWID |
| Pork | 12.0 | EPA |
| Chicken | 6.9 | OWID |
| Fish | 5.0 | EPA |
| Eggs | 4.5 | OWID |
| Paneer | 8.0 | Estimated |

#### Grains & Staples
| Item | CO₂ (kg/kg) | Source |
|------|-------------|--------|
| Rice | 2.7 | OWID |
| Wheat/Atta | 1.4 | OWID |
| Bread | 1.4 | EPA |
| Dal/Lentils | 0.9 | OWID |

#### Vegetables
| Item | CO₂ (kg/kg) |
|------|-------------|
| Tomato | 0.5 |
| Onion | 0.3 |
| Potato | 0.3 |

#### Beverages
| Item | CO₂ (kg/kg) |
|------|-------------|
| Coffee | 17.0 |
| Tea | 1.0 |

### Calculation Formula

```
item_co2 = quantity_kg × co2_per_kg
total_co2 = Σ(all item_co2)
```

---

## 🚀 Installation

### Prerequisites

- **Node.js** 18+ (recommend using nvm)
- **Python** 3.11+
- **Phantom Wallet** browser extension
- **Git**

### Clone Repository

```bash
git clone https://github.com/abelksajan/projectcartsage.git
cd projectcartsage/cartsage
```

### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Verify installation
npm run dev
```

### Backend Setup

```bash
cd backend

# Create virtual environment (recommended)
python -m venv venv
source venv/bin/activate  # Linux/Mac
# or: venv\Scripts\activate  # Windows

# Install dependencies
pip install -r requirements.txt

# Verify installation
python -m uvicorn app.main:app --reload --port 8000
```

---

## ⚙️ Configuration

### Backend Environment Variables

Create `backend/.env`:

```env
# Database
DATABASE_URL=postgresql://...
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

# AI Services  
OPENROUTER_API_KEY=sk-or-v1-xxx
GEMINI_API_KEY=AIzaSyxxx  # Optional fallback
GROQ_API_KEY=gsk_xxx      # For text generation

# Blockchain
SOLANA_RPC_URL=https://api.devnet.solana.com

# Optional
ELEVENLABS_API_KEY=sk_xxx  # Voice features
TWILIO_ACCOUNT_SID=xxx     # WhatsApp integration

# Server
BACKEND_CORS_ORIGINS=http://localhost:3000
LOG_LEVEL=INFO
```

### Frontend Environment Variables

Create `frontend/.env.local`:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key

# Backend API
NEXT_PUBLIC_API_URL=http://localhost:8000

# Solana
SOLANA_RPC_URL=https://api.devnet.solana.com
```

---

## 💻 Development

### Running Locally

```bash
# Terminal 1 - Backend
cd backend
python -m uvicorn app.main:app --reload --port 8000

# Terminal 2 - Frontend
cd frontend
npm run dev
```

Access:
- Frontend: http://localhost:3000
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

### Code Style

- **Frontend**: ESLint + Prettier (configured in package.json)
- **Backend**: Black + isort (configure in pyproject.toml)

```bash
# Frontend linting
cd frontend && npm run lint

# Backend formatting
cd backend
black app/
isort app/
```

---

## 🌐 Deployment

### DigitalOcean App Platform

1. Connect GitHub repository
2. Configure component source directories:
   - Frontend: `/cartsage/frontend`
   - Backend: `/cartsage/backend`
3. Set environment variables in dashboard
4. Deploy!

### Build Commands

**Frontend:**
```bash
npm install && npm run build
```

**Backend:**
```bash
pip install -r requirements.txt
gunicorn app.main:app -w 4 -k uvicorn.workers.UvicornWorker
```

---

## 🏆 Hackathon Tracks

### 🔷 Solana Track

- Custom SPL token (SAGE) minted on Devnet
- Phantom wallet integration with eager connection
- On-chain token transfers for rewards and stakes
- NFT minting with Metaplex metadata

### 🤖 Google Gemini Track

- Gemini 1.5 Flash Vision for receipt OCR
- Multimodal understanding (image + text)
- Dynamic eco-alternative generation
- Conversational AI assistant (Sage mascot)

### 🎤 ElevenLabs Track

- Voice-enabled Sage mascot
- Text-to-speech for carbon insights
- Audio feedback on achievements
- Accessibility through speech

### 📋 Kiro Track

- Full `.kiro/` specification folder
- Requirements in EARS notation
- Design docs with architecture diagrams
- 37 implementation tasks tracked

---

##  License

MIT License — see [LICENSE](LICENSE) for details.

---

<p align="center">
  <b>🌱 Built at PEC Hacks 2024 🌱</b><br>
  <i>Every receipt is a chance to make a difference</i>
</p>
