-- CartSage Database Migrations
-- Run these in Supabase SQL Editor to create production tables

-- =============================================
-- 1. PAYMENTS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    order_id TEXT UNIQUE NOT NULL,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    razorpay_signature TEXT,
    amount_inr INTEGER NOT NULL,
    amount_sage INTEGER NOT NULL,
    currency TEXT DEFAULT 'INR',
    status TEXT DEFAULT 'pending', -- pending, completed, failed, refunded
    product TEXT NOT NULL, -- pro_monthly, sage_tokens, carbon_offset
    payment_method TEXT, -- upi, card, netbanking, solana
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    metadata JSONB DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- =============================================
-- 2. SUBSCRIPTIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    plan TEXT DEFAULT 'free', -- free, registered, pro
    status TEXT DEFAULT 'active', -- active, cancelled, expired
    started_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    payment_id UUID REFERENCES payments(id),
    auto_renew BOOLEAN DEFAULT false,
    cancelled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- =============================================
-- 3. TOKEN TRANSACTIONS - Add missing columns
-- (Table created in supabase_migration.sql)
-- =============================================
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS type TEXT;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS reason TEXT;
ALTER TABLE token_transactions ADD COLUMN IF NOT EXISTS reference_id TEXT;

CREATE INDEX IF NOT EXISTS idx_token_tx_user ON token_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_token_tx_created ON token_transactions(created_at);

-- =============================================
-- 4. STAKING POSITIONS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS staking_positions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    wallet_address TEXT,
    amount_staked INTEGER NOT NULL DEFAULT 0,
    tier TEXT DEFAULT 'bronze', -- bronze, silver, gold, diamond
    apy DECIMAL(5,2) DEFAULT 8.0,
    pending_rewards DECIMAL(10,2) DEFAULT 0,
    carbon_credits_earned DECIMAL(10,2) DEFAULT 0,
    staked_at TIMESTAMPTZ DEFAULT NOW(),
    last_reward_at TIMESTAMPTZ,
    unstake_requested_at TIMESTAMPTZ,
    unstake_available_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_staking_user ON staking_positions(user_id);
CREATE INDEX IF NOT EXISTS idx_staking_wallet ON staking_positions(wallet_address);

-- =============================================
-- 5. PROFILES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    full_name TEXT,
    avatar_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add additional columns
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone_verified BOOLEAN DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone_verified_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_pro BOOLEAN DEFAULT false;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS subscription TEXT DEFAULT 'free';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS wallet_address TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS eco_tokens INTEGER DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS total_co2_saved DECIMAL(10,2) DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_profiles_phone ON profiles(phone);
CREATE INDEX IF NOT EXISTS idx_profiles_wallet ON profiles(wallet_address);

-- =============================================
-- 6. WHATSAPP USAGE TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS whatsapp_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone TEXT NOT NULL,
    scan_date DATE NOT NULL,
    scan_count INTEGER DEFAULT 0,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(phone, scan_date)
);

CREATE INDEX IF NOT EXISTS idx_wa_usage_phone ON whatsapp_usage(phone);
CREATE INDEX IF NOT EXISTS idx_wa_usage_date ON whatsapp_usage(scan_date);

-- =============================================
-- 7. ROW LEVEL SECURITY
-- =============================================
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staking_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_usage ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own payments" ON payments;
DROP POLICY IF EXISTS "Users view own subscriptions" ON subscriptions;
DROP POLICY IF EXISTS "Users view own staking" ON staking_positions;
DROP POLICY IF EXISTS "Service role all payments" ON payments;
DROP POLICY IF EXISTS "Service role all subscriptions" ON subscriptions;
DROP POLICY IF EXISTS "Service role all staking" ON staking_positions;
DROP POLICY IF EXISTS "Service role all whatsapp" ON whatsapp_usage;

CREATE POLICY "Users view own payments" ON payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own subscriptions" ON subscriptions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own staking" ON staking_positions FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service role all payments" ON payments FOR ALL USING (true);
CREATE POLICY "Service role all subscriptions" ON subscriptions FOR ALL USING (true);
CREATE POLICY "Service role all staking" ON staking_positions FOR ALL USING (true);
CREATE POLICY "Service role all whatsapp" ON whatsapp_usage FOR ALL USING (true);

-- =============================================
-- 8. AUTO UPDATE TIMESTAMPS
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tr_subscriptions_updated ON subscriptions;
DROP TRIGGER IF EXISTS tr_staking_updated ON staking_positions;

CREATE TRIGGER tr_subscriptions_updated
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER tr_staking_updated
    BEFORE UPDATE ON staking_positions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();
