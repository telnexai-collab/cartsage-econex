# CartSage - Core Features Requirements

> Generated using Kiro spec-driven development workflow
> Last updated: 2024-12-28

## Overview

CartSage is an AI-powered carbon footprint tracking platform that gamifies sustainable shopping through receipt scanning, blockchain rewards, and social features. This specification covers the core features of the application.

---

## 1. Receipt Scanning & Carbon Tracking

### User Story 1.1: Quick Receipt Scan
**AS A** eco-conscious shopper  
**I WANT TO** scan my shopping receipts using my phone camera  
**SO THAT** I can automatically track the carbon footprint of my purchases

#### Acceptance Criteria (EARS Notation)

- **AC 1.1.1**: WHEN a user opens the Quick Scan feature THE SYSTEM SHALL provide camera access with a clear viewfinder for receipt capture
- **AC 1.1.2**: WHEN a user captures a receipt image THE SYSTEM SHALL perform OCR to extract store name, items, and prices within 3 seconds
- **AC 1.1.3**: WHEN items are extracted from the receipt THE SYSTEM SHALL calculate the CO₂ footprint for each item using predefined emission factors
- **AC 1.1.4**: WHEN the scan is complete THE SYSTEM SHALL display a summary showing total CO₂, individual item breakdowns, and eco-friendly alternatives
- **AC 1.1.5**: WHEN eco-friendly alternatives are generated THE SYSTEM SHALL use AI (Groq) to suggest items with lower carbon footprints and display potential CO₂ savings

### User Story 1.2: Receipt History
**AS A** user tracking my carbon footprint  
**I WANT TO** view my past scanned receipts  
**SO THAT** I can monitor my spending and carbon patterns over time

#### Acceptance Criteria (EARS Notation)

- **AC 1.2.1**: WHEN a user navigates to Receipt History THE SYSTEM SHALL display all previously scanned receipts in chronological order
- **AC 1.2.2**: WHEN viewing a receipt THE SYSTEM SHALL show the store name, date, total CO₂, and item breakdown
- **AC 1.2.3**: WHEN a user filters by date range THE SYSTEM SHALL display only receipts within the selected period

---

## 2. SAGE Token Economy

### User Story 2.1: Wallet Connection
**AS A** user  
**I WANT TO** connect my Phantom wallet  
**SO THAT** I can earn and manage SAGE tokens on Solana Devnet

#### Acceptance Criteria (EARS Notation)

- **AC 2.1.1**: WHEN a user clicks "Connect Wallet" THE SYSTEM SHALL detect if Phantom wallet extension is installed
- **AC 2.1.2**: WHEN Phantom is not installed THE SYSTEM SHALL display download instructions with a direct link
- **AC 2.1.3**: WHEN Phantom is installed THE SYSTEM SHALL initiate wallet connection and request user approval
- **AC 2.1.4**: WHEN the wallet is connected THE SYSTEM SHALL display the wallet address (truncated) and current SAGE token balance in the navbar

### User Story 2.2: Token Earning
**AS A** engaged user  
**I WANT TO** earn SAGE tokens for eco-friendly actions  
**SO THAT** I am incentivized to make sustainable choices

#### Acceptance Criteria (EARS Notation)

- **AC 2.2.1**: WHEN a user scans a receipt THE SYSTEM SHALL award 5 SAGE tokens
- **AC 2.2.2**: WHEN a user meets their daily carbon goal THE SYSTEM SHALL award 10 SAGE tokens
- **AC 2.2.3**: WHEN a user maintains a weekly streak THE SYSTEM SHALL award 50 SAGE tokens
- **AC 2.2.4**: WHEN a user completes a meatless day THE SYSTEM SHALL award 15 SAGE tokens
- **AC 2.2.5**: WHEN a user wins a carbon battle THE SYSTEM SHALL award the staked amount plus winnings
- **AC 2.2.6**: WHEN tokens are earned THE SYSTEM SHALL update both the backend balance cache and display the new balance in real-time

### User Story 2.3: Welcome Bonus Claim
**AS A** new user with a connected wallet  
**I WANT TO** claim a one-time welcome bonus  
**SO THAT** I can start using the platform's token features immediately

#### Acceptance Criteria (EARS Notation)

- **AC 2.3.1**: WHEN a new user connects their wallet for the first time THE SYSTEM SHALL display a "Claim Welcome Bonus" button
- **AC 2.3.2**: WHEN the user clicks the claim button THE SYSTEM SHALL award 25 SAGE tokens to their account
- **AC 2.3.3**: WHEN tokens are claimed THE SYSTEM SHALL mark the bonus as claimed in localStorage to prevent duplicate claims
- **AC 2.3.4**: WHEN a user has already claimed THE SYSTEM SHALL not display the claim button

---

## 3. Carbon Battles (Gamification)

### User Story 3.1: Ranked Battle Matchmaking
**AS A** competitive user  
**I WANT TO** find opponents for eco-quiz battles  
**SO THAT** I can compete and improve my ELO ranking

#### Acceptance Criteria (EARS Notation)

- **AC 3.1.1**: WHEN a user clicks "Find Match" THE SYSTEM SHALL enter them into a matchmaking queue
- **AC 3.1.2**: WHEN no human opponent is found within 10 seconds THE SYSTEM SHALL match the user with an AI bot of similar skill level
- **AC 3.1.3**: WHEN a match is found THE SYSTEM SHALL display opponent information (name, ELO, tier) in a modal
- **AC 3.1.4**: WHEN the user confirms THE SYSTEM SHALL start the eco-quiz battle

### User Story 3.2: Staked Battle Mode
**AS A** user who wants higher stakes  
**I WANT TO** wager SAGE tokens on battle outcomes  
**SO THAT** I can earn more rewards for winning

#### Acceptance Criteria (EARS Notation)

- **AC 3.2.1**: WHEN a user enables "Staked Battle" mode THE SYSTEM SHALL display stake amount options (5, 10, 25, 50, 100 SAGE)
- **AC 3.2.2**: WHEN the user does not have sufficient balance THE SYSTEM SHALL disable stake options above their balance
- **AC 3.2.3**: WHEN a staked battle is won THE SYSTEM SHALL award 2x the stake amount to the winner
- **AC 3.2.4**: WHEN a staked battle is lost THE SYSTEM SHALL deduct the stake amount from the user's balance
- **AC 3.2.5**: WHEN a staked battle ends in a draw THE SYSTEM SHALL return the stake to the user

### User Story 3.3: Battle Gameplay
**AS A** user in an active battle  
**I WANT TO** answer eco-knowledge questions quickly and correctly  
**SO THAT** I can beat my opponent

#### Acceptance Criteria (EARS Notation)

- **AC 3.3.1**: WHEN a battle starts THE SYSTEM SHALL present 5 multiple-choice questions about environmental topics
- **AC 3.3.2**: WHEN a question is displayed THE SYSTEM SHALL start a 10-second countdown timer
- **AC 3.3.3**: WHEN the user selects an answer THE SYSTEM SHALL immediately show whether it was correct (green) or wrong (red)
- **AC 3.3.4**: WHEN the timer expires without an answer THE SYSTEM SHALL count it as incorrect and move to the next question
- **AC 3.3.5**: WHEN all questions are answered THE SYSTEM SHALL calculate the winner, update ELO ratings, and display results

---

## 4. Carbon Marketplace

### User Story 4.1: Purchase Carbon Offsets
**AS A** user who wants to offset their carbon footprint  
**I WANT TO** purchase verified carbon offset credits  
**SO THAT** I can reduce my net environmental impact

#### Acceptance Criteria (EARS Notation)

- **AC 4.1.1**: WHEN a user navigates to the Marketplace THE SYSTEM SHALL display available offset credits with descriptions, prices, and verification badges
- **AC 4.1.2**: WHEN a user selects an offset to purchase THE SYSTEM SHALL display a confirmation modal with the SAGE token cost
- **AC 4.1.3**: WHEN the user confirms purchase THE SYSTEM SHALL deduct SAGE tokens and record the offset transaction
- **AC 4.1.4**: WHEN a purchase is successful THE SYSTEM SHALL update the user's total CO₂ offset displayed on the dashboard

---

## 5. Social & Group Features

### User Story 5.1: Team Challenges
**AS A** user who wants to compete with friends  
**I WANT TO** create or join eco-challenge groups  
**SO THAT** we can collectively work towards sustainability goals

#### Acceptance Criteria (EARS Notation)

- **AC 5.1.1**: WHEN a user creates a group THE SYSTEM SHALL generate a unique join code
- **AC 5.1.2**: WHEN a user joins with a valid code THE SYSTEM SHALL add them to the group and display the group dashboard
- **AC 5.1.3**: WHEN a group challenge is active THE SYSTEM SHALL aggregate and display each member's carbon savings
- **AC 5.1.4**: WHEN the challenge ends THE SYSTEM SHALL rank participants and award bonus SAGE tokens to top performers

### User Story 5.2: Leaderboard
**AS A** competitive user  
**I WANT TO** see how I rank against other users  
**SO THAT** I can track my progress and stay motivated

#### Acceptance Criteria (EARS Notation)

- **AC 5.2.1**: WHEN a user views the Leaderboard THE SYSTEM SHALL display global rankings by ELO, CO₂ saved, or SAGE tokens
- **AC 5.2.2**: WHEN viewing rankings THE SYSTEM SHALL highlight the current user's position
- **AC 5.2.3**: WHEN a user's rank changes THE SYSTEM SHALL show the delta (up/down arrows)

---

## 6. NFT Achievements

### User Story 6.1: Mint Achievement NFTs
**AS A** user who reaches milestones  
**I WANT TO** mint NFT badges representing my achievements  
**SO THAT** I have verifiable proof of my eco-accomplishments

#### Acceptance Criteria (EARS Notation)

- **AC 6.1.1**: WHEN a user reaches an achievement threshold THE SYSTEM SHALL unlock the corresponding NFT tier (Bronze, Silver, Gold, Platinum, Diamond)
- **AC 6.1.2**: WHEN a user clicks "Mint NFT" THE SYSTEM SHALL require the specified SAGE token cost
- **AC 6.1.3**: WHEN minting is successful THE SYSTEM SHALL create the NFT metadata and display it in the user's gallery
- **AC 6.1.4**: WHEN viewing the NFT Gallery THE SYSTEM SHALL display all minted NFTs with their rarity and attributes

---

## 7. Onboarding & User Profile

### User Story 7.1: Lifestyle Questionnaire
**AS A** new user  
**I WANT TO** answer questions about my lifestyle  
**SO THAT** the app can estimate my baseline carbon footprint

#### Acceptance Criteria (EARS Notation)

- **AC 7.1.1**: WHEN a new user starts onboarding THE SYSTEM SHALL present a series of lifestyle questions (diet, transport, energy usage)
- **AC 7.1.2**: WHEN the user completes the questionnaire THE SYSTEM SHALL calculate an initial carbon footprint estimate
- **AC 7.1.3**: WHEN the estimate is calculated THE SYSTEM SHALL assign a user persona and provide personalized tips
- **AC 7.1.4**: WHEN onboarding is complete THE SYSTEM SHALL mark it in localStorage and redirect to the dashboard

---

## Non-Functional Requirements

### Performance
- **NFR 1**: THE SYSTEM SHALL complete receipt OCR and carbon calculation within 5 seconds on average
- **NFR 2**: THE SYSTEM SHALL load dashboard data within 2 seconds

### Security
- **NFR 3**: THE SYSTEM SHALL never expose private keys or service role keys in client-side code
- **NFR 4**: THE SYSTEM SHALL validate all wallet transactions on the Solana Devnet

### Scalability
- **NFR 5**: THE SYSTEM SHALL support concurrent users through in-memory caching with database fallback

### Accessibility
- **NFR 6**: THE SYSTEM SHALL maintain WCAG 2.1 AA compliance for all user interfaces
