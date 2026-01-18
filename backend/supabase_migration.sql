-- CartSage Production Database Schema
-- Run this in Supabase SQL Editor
-- Safe to re-run (uses IF NOT EXISTS and DROP IF EXISTS)

-- ============================================
-- USER NFTs - Carbon Offset NFT Collection
-- ============================================
CREATE TABLE IF NOT EXISTS user_nfts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tier TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    image_url TEXT,
    co2_saved_kg REAL NOT NULL DEFAULT 0,
    minted_at TIMESTAMPTZ DEFAULT NOW(),
    mint_address TEXT UNIQUE,
    tx_signature TEXT,
    owner_wallet TEXT,
    metadata_uri TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    verified BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_nfts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view NFTs" ON user_nfts;
DROP POLICY IF EXISTS "Users can create NFTs" ON user_nfts;
CREATE POLICY "Users can view NFTs" ON user_nfts FOR SELECT USING (true);
CREATE POLICY "Users can create NFTs" ON user_nfts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_user_nfts_user ON user_nfts(user_id);
CREATE INDEX IF NOT EXISTS idx_user_nfts_tier ON user_nfts(tier);

-- ============================================
-- ECO GROUPS - Team Challenges
-- ============================================
CREATE TABLE IF NOT EXISTS eco_groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT DEFAULT '👥',
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    challenge_type TEXT NOT NULL DEFAULT 'co2_reduction',
    target_value REAL NOT NULL DEFAULT 50,
    current_value REAL DEFAULT 0,
    status TEXT DEFAULT 'active',
    ends_at TIMESTAMPTZ,
    reward_tokens INTEGER DEFAULT 100,
    is_private BOOLEAN DEFAULT false
);

-- Add is_private column if table already exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'eco_groups' AND column_name = 'is_private') THEN
        ALTER TABLE eco_groups ADD COLUMN is_private BOOLEAN DEFAULT false;
    END IF;
END $$;

ALTER TABLE eco_groups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view groups" ON eco_groups;
DROP POLICY IF EXISTS "Users can create groups" ON eco_groups;
DROP POLICY IF EXISTS "Creators can update" ON eco_groups;
CREATE POLICY "Anyone can view groups" ON eco_groups FOR SELECT USING (true);
CREATE POLICY "Users can create groups" ON eco_groups FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Creators can update" ON eco_groups FOR UPDATE USING (auth.uid() = created_by);

-- ============================================
-- GROUP MEMBERS
-- ============================================
CREATE TABLE IF NOT EXISTS group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id TEXT NOT NULL REFERENCES eco_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT,
    contribution_co2 REAL DEFAULT 0,
    receipts_count INTEGER DEFAULT 0,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    last_active TIMESTAMPTZ,
    UNIQUE(group_id, user_id)
);

ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view members" ON group_members;
DROP POLICY IF EXISTS "Users can join" ON group_members;
DROP POLICY IF EXISTS "Users can update self" ON group_members;
CREATE POLICY "Anyone can view members" ON group_members FOR SELECT USING (true);
CREATE POLICY "Users can join" ON group_members FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update self" ON group_members FOR UPDATE USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON group_members(user_id);

-- ============================================
-- GROUP MESSAGES - Chat System
-- ============================================
CREATE TABLE IF NOT EXISTS group_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id TEXT NOT NULL REFERENCES eco_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT,
    message_type TEXT DEFAULT 'chat',
    content TEXT NOT NULL,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE group_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Members can view messages" ON group_messages;
DROP POLICY IF EXISTS "Members can send" ON group_messages;
CREATE POLICY "Members can view messages" ON group_messages FOR SELECT USING (true);
CREATE POLICY "Members can send" ON group_messages FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_group_messages_group ON group_messages(group_id, created_at DESC);

-- ============================================
-- GROUP ACTIVITIES - Activity Feed
-- ============================================
CREATE TABLE IF NOT EXISTS group_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id TEXT NOT NULL REFERENCES eco_groups(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    user_name TEXT,
    activity_type TEXT NOT NULL,
    description TEXT,
    value REAL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE group_activities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view activities" ON group_activities;
DROP POLICY IF EXISTS "System can create activities" ON group_activities;
CREATE POLICY "Anyone can view activities" ON group_activities FOR SELECT USING (true);
CREATE POLICY "System can create activities" ON group_activities FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_group_activities_group ON group_activities(group_id, created_at DESC);

-- ============================================
-- GROUP NOTIFICATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS group_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id TEXT NOT NULL REFERENCES eco_groups(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    notification_type TEXT,
    read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE group_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view notifications" ON group_notifications;
DROP POLICY IF EXISTS "System can create notifications" ON group_notifications;
CREATE POLICY "Users can view notifications" ON group_notifications FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "System can create notifications" ON group_notifications FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_group_notifications_user ON group_notifications(user_id, read);

-- ============================================
-- SHOPPING LISTS
-- ============================================
CREATE TABLE IF NOT EXISTS shopping_lists (
    id TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_co2 REAL DEFAULT 0,
    optimized_co2 REAL DEFAULT 0,
    co2_savings REAL DEFAULT 0,
    total_price REAL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    status TEXT DEFAULT 'draft'
);

ALTER TABLE shopping_lists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view lists" ON shopping_lists;
DROP POLICY IF EXISTS "Users can create lists" ON shopping_lists;
DROP POLICY IF EXISTS "Users can update lists" ON shopping_lists;
CREATE POLICY "Users can view lists" ON shopping_lists FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create lists" ON shopping_lists FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update lists" ON shopping_lists FOR UPDATE USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_shopping_lists_user ON shopping_lists(user_id, created_at DESC);

-- ============================================
-- ECO WALLETS - Solana Token Balances
-- ============================================
CREATE TABLE IF NOT EXISTS eco_wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_address TEXT UNIQUE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    eco_tokens REAL DEFAULT 0,
    total_co2_saved REAL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE eco_wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view wallets" ON eco_wallets;
DROP POLICY IF EXISTS "Users can manage wallet" ON eco_wallets;
CREATE POLICY "Anyone can view wallets" ON eco_wallets FOR SELECT USING (true);
CREATE POLICY "Users can manage wallet" ON eco_wallets FOR ALL USING (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_eco_wallets_user ON eco_wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_eco_wallets_tokens ON eco_wallets(eco_tokens DESC);

-- ============================================
-- USER STATS - Achievement Tracking
-- ============================================
CREATE TABLE IF NOT EXISTS user_stats (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    total_scans INTEGER DEFAULT 0,
    total_co2_saved REAL DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    longest_streak INTEGER DEFAULT 0,
    eco_tokens INTEGER DEFAULT 0,
    meatless_days INTEGER DEFAULT 0,
    local_purchases INTEGER DEFAULT 0,
    unlocked_badges JSONB DEFAULT '[]'::jsonb,
    last_scan_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view stats" ON user_stats;
DROP POLICY IF EXISTS "Users can manage stats" ON user_stats;
CREATE POLICY "Users can view stats" ON user_stats FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can manage stats" ON user_stats FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- MEAL PLANS
-- ============================================
CREATE TABLE IF NOT EXISTS meal_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    week_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_weekly_co2 REAL DEFAULT 0,
    total_weekly_cost REAL DEFAULT 0,
    co2_savings_vs_average REAL DEFAULT 0,
    shopping_list JSONB DEFAULT '[]'::jsonb,
    eco_tips JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE meal_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view plans" ON meal_plans;
DROP POLICY IF EXISTS "Users can create plans" ON meal_plans;
CREATE POLICY "Users can view plans" ON meal_plans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create plans" ON meal_plans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_user ON meal_plans(user_id, created_at DESC);

-- ============================================
-- TRIGGER: Auto-update user stats on receipt
-- ============================================
CREATE OR REPLACE FUNCTION update_user_stats_on_receipt()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_stats (user_id, total_scans, total_co2_saved, last_scan_date)
    VALUES (NEW.user_id, 1, COALESCE(NEW.total_co2, 0), CURRENT_DATE)
    ON CONFLICT (user_id) DO UPDATE SET
        total_scans = user_stats.total_scans + 1,
        total_co2_saved = user_stats.total_co2_saved + COALESCE(NEW.total_co2, 0),
        last_scan_date = CURRENT_DATE,
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_receipt_insert ON receipts;
CREATE TRIGGER on_receipt_insert
    AFTER INSERT ON receipts
    FOR EACH ROW
    EXECUTE FUNCTION update_user_stats_on_receipt();

-- ============================================
-- $SAGE TOKEN BALANCES
-- ============================================
CREATE TABLE IF NOT EXISTS token_balances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    wallet_address TEXT,
    balance REAL DEFAULT 0,
    staked REAL DEFAULT 0,
    total_earned REAL DEFAULT 0,
    total_spent REAL DEFAULT 0,
    pending_rewards REAL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE token_balances ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own balance" ON token_balances;
DROP POLICY IF EXISTS "Users can update own balance" ON token_balances;
CREATE POLICY "Users can view own balance" ON token_balances FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update own balance" ON token_balances FOR ALL USING (true);
CREATE INDEX IF NOT EXISTS idx_token_balances_user ON token_balances(user_id);
CREATE INDEX IF NOT EXISTS idx_token_balances_earned ON token_balances(total_earned DESC);

-- ============================================
-- TOKEN TRANSACTIONS
-- ============================================
CREATE TABLE IF NOT EXISTS token_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    amount REAL NOT NULL,
    balance_after REAL NOT NULL,
    description TEXT,
    tx_signature TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE token_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own txns" ON token_transactions;
DROP POLICY IF EXISTS "System can create txns" ON token_transactions;
CREATE POLICY "Users can view own txns" ON token_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "System can create txns" ON token_transactions FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_token_txns_user ON token_transactions(user_id, created_at DESC);

-- ============================================
-- CARBON OFFSETS
-- ============================================
CREATE TABLE IF NOT EXISTS carbon_offsets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    co2_kg REAL NOT NULL,
    tokens_spent REAL NOT NULL,
    offset_type TEXT DEFAULT 'Verified Carbon Standard',
    verified BOOLEAN DEFAULT true,
    certificate_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE carbon_offsets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own offsets" ON carbon_offsets;
DROP POLICY IF EXISTS "System can create offsets" ON carbon_offsets;
CREATE POLICY "Users can view own offsets" ON carbon_offsets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "System can create offsets" ON carbon_offsets FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_carbon_offsets_user ON carbon_offsets(user_id);

-- ============================================
-- CREDIT PURCHASES (Marketplace)
-- ============================================
CREATE TABLE IF NOT EXISTS credit_purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    credit_id TEXT NOT NULL,
    co2_tonnes REAL NOT NULL,
    sage_spent REAL NOT NULL,
    tx_signature TEXT,
    certificate_id TEXT,
    status TEXT DEFAULT 'completed',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE credit_purchases ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own purchases" ON credit_purchases;
DROP POLICY IF EXISTS "Users can make purchases" ON credit_purchases;
CREATE POLICY "Users can view own purchases" ON credit_purchases FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can make purchases" ON credit_purchases FOR INSERT WITH CHECK (true);
CREATE INDEX IF NOT EXISTS idx_credit_purchases_user ON credit_purchases(user_id);

-- ============================================
-- INDEXES for Performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_receipts_user_created ON receipts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_total_co2 ON receipts(total_co2);
