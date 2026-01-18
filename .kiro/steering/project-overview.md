# Project Overview

> Kiro steering file for project context
> This provides essential context about the CartSage project

## About CartSage

CartSage is an innovative AI-powered carbon footprint tracking platform that makes sustainable shopping fun and rewarding. Built for the PEC Hacks hackathon, it combines:

- **AI-Powered Receipt Scanning**: Groq LLM + Gemini Vision for OCR and eco-alternative suggestions
- **Blockchain Rewards**: SAGE tokens on Solana Devnet for eco-friendly actions
- **Gamification**: Ranked battles, leaderboards, and achievement NFTs
- **Social Features**: Team challenges and group competitions

## Tech Stack

### Frontend
- Next.js 14 (App Router)
- TypeScript
- Chakra UI + Framer Motion
- @solana/web3.js for wallet integration

### Backend
- FastAPI (Python 3.11+)
- Supabase (PostgreSQL + Auth)
- Groq API (Llama 3.1)
- Google Gemini (Vision)

### Blockchain
- Solana Devnet
- SAGE SPL Token (custom mint)
- Phantom Wallet integration

## Key Directories

```
cartsage/
├── frontend/           # Next.js application
│   ├── app/            # App router pages
│   ├── components/     # Reusable components
│   └── lib/context/    # React contexts
├── backend/            # FastAPI application
│   └── app/routers/    # API endpoints
├── .kiro/              # Kiro specifications
│   ├── specs/          # Feature specifications
│   └── steering/       # Project conventions
└── scripts/            # Utility scripts
```

## Development Workflow

This project follows Kiro's spec-driven development:

1. **Requirements** → User stories with EARS acceptance criteria
2. **Design** → Technical architecture and API specifications
3. **Tasks** → Discrete implementation items linked to requirements
4. **Execution** → Code implementation with task tracking
5. **Verification** → Testing against acceptance criteria

## Environment Variables

Required for deployment:
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GROQ_API_KEY`
- `SOLANA_RPC_URL`
