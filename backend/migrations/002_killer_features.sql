-- ============================================
-- CartSage Killer Features Database Schema

-- ============================================

-- ==========================================
-- 1. CARBON PREDICTIONS (Predict-to-Earn)
-- ==========================================
CREATE TABLE IF NOT EXISTS carbon_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    predicted_co2 DECIMAL(10,2) NOT NULL,
    actual_co2 DECIMAL(10,2),
    stake_tokens INTEGER DEFAULT 0,
    potential_reward INTEGER DEFAULT 25,
    accuracy DECIMAL(5,2),
    tokens_earned INTEGER DEFAULT 0,
    bonus_multiplier DECIMAL(3,1) DEFAULT 1.0,
    week_start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    week_end_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '7 days'),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'settled', 'expired', 'cancelled')),
    settled_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for predictions
CREATE INDEX idx_predictions_user_id ON carbon_predictions(user_id);
CREATE INDEX idx_predictions_status ON carbon_predictions(status);
CREATE INDEX idx_predictions_week ON carbon_predictions(week_start_date, week_end_date);

-- ==========================================
-- 2. CARBON BATTLES (Live 1v1 Competitions)
-- ==========================================
CREATE TABLE IF NOT EXISTS carbon_battles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    battle_code VARCHAR(8) UNIQUE NOT NULL,
    challenger_id UUID NOT NULL REFERENCES auth.users(id),
    opponent_id UUID REFERENCES auth.users(id),
    challenger_co2 DECIMAL(10,2) DEFAULT 0,
    opponent_co2 DECIMAL(10,2) DEFAULT 0,
    challenger_scans INTEGER DEFAULT 0,
    opponent_scans INTEGER DEFAULT 0,
    stake_tokens INTEGER DEFAULT 50,
    prize_pool INTEGER DEFAULT 100,
    duration_minutes INTEGER DEFAULT 60,
    status VARCHAR(20) DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'completed', 'expired', 'cancelled')),
    winner_id UUID REFERENCES auth.users(id),
    started_at TIMESTAMPTZ,
    ends_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Battle receipts tracking
CREATE TABLE IF NOT EXISTS battle_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    battle_id UUID NOT NULL REFERENCES carbon_battles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    receipt_id UUID REFERENCES receipts(id),
    co2_amount DECIMAL(10,2) NOT NULL,
    items_count INTEGER DEFAULT 0,
    scanned_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for battles
CREATE INDEX idx_battles_challenger ON carbon_battles(challenger_id);
CREATE INDEX idx_battles_opponent ON carbon_battles(opponent_id);
CREATE INDEX idx_battles_status ON carbon_battles(status);
CREATE INDEX idx_battles_code ON carbon_battles(battle_code);

-- ==========================================
-- 3. CARBON LOANS (BNPL for Sustainability)
-- ==========================================
CREATE TABLE IF NOT EXISTS carbon_loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_code VARCHAR(8) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    principal_kg DECIMAL(10,2) NOT NULL,
    interest_rate DECIMAL(4,2) NOT NULL DEFAULT 5.00,
    total_due_kg DECIMAL(10,2) NOT NULL,
    repaid_kg DECIMAL(10,2) DEFAULT 0,
    remaining_kg DECIMAL(10,2) NOT NULL,
    duration_days INTEGER DEFAULT 30,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'paid', 'overdue', 'defaulted')),
    due_date DATE NOT NULL,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Loan repayments tracking
CREATE TABLE IF NOT EXISTS loan_repayments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES carbon_loans(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    amount_kg DECIMAL(10,2) NOT NULL,
    source VARCHAR(50) NOT NULL, -- 'receipt', 'manual', 'token_conversion'
    source_id UUID, -- receipt_id or token_transaction_id
    repaid_at TIMESTAMPTZ DEFAULT NOW()
);

-- Carbon credit score
CREATE TABLE IF NOT EXISTS carbon_credit_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    score INTEGER DEFAULT 750 CHECK (score >= 300 AND score <= 850),
    factors JSONB DEFAULT '{}', -- Detailed breakdown
    last_updated TIMESTAMPTZ DEFAULT NOW(),
    history JSONB DEFAULT '[]' -- Array of {date, score, change, reason}
);

-- Indexes for loans
CREATE INDEX idx_loans_user ON carbon_loans(user_id);
CREATE INDEX idx_loans_status ON carbon_loans(status);
CREATE INDEX idx_loans_due ON carbon_loans(due_date);

-- ==========================================
-- 4. CARBON INHERITANCE (Generational Wealth)
-- ==========================================
CREATE TABLE IF NOT EXISTS carbon_family (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    member_name VARCHAR(100) NOT NULL,
    relationship VARCHAR(50) NOT NULL, -- child, spouse, parent, sibling
    member_email VARCHAR(255),
    member_user_id UUID REFERENCES auth.users(id), -- If they join CartSage
    inherited_kg DECIMAL(10,2) DEFAULT 0,
    gifts_received INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS carbon_gifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_user_id UUID NOT NULL REFERENCES auth.users(id),
    to_member_id UUID NOT NULL REFERENCES carbon_family(id),
    amount_kg DECIMAL(10,2) NOT NULL,
    message TEXT,
    occasion VARCHAR(100), -- birthday, holiday, milestone
    sent_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS carbon_trust_funds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fund_code VARCHAR(8) UNIQUE NOT NULL,
    creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    beneficiary_name VARCHAR(100) NOT NULL,
    beneficiary_dob DATE, -- For unlock age calculation
    initial_deposit_kg DECIMAL(10,2) NOT NULL,
    current_balance_kg DECIMAL(10,2) NOT NULL,
    monthly_contribution_kg DECIMAL(10,2) DEFAULT 0,
    interest_rate DECIMAL(4,2) DEFAULT 5.00, -- Annual compound
    interest_earned_kg DECIMAL(10,2) DEFAULT 0,
    unlock_age INTEGER DEFAULT 18,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'unlocked', 'closed')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trust fund transactions
CREATE TABLE IF NOT EXISTS trust_fund_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fund_id UUID NOT NULL REFERENCES carbon_trust_funds(id) ON DELETE CASCADE,
    transaction_type VARCHAR(20) NOT NULL, -- deposit, interest, withdrawal
    amount_kg DECIMAL(10,2) NOT NULL,
    balance_after DECIMAL(10,2) NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for inheritance
CREATE INDEX idx_family_user ON carbon_family(user_id);
CREATE INDEX idx_gifts_from ON carbon_gifts(from_user_id);
CREATE INDEX idx_trusts_creator ON carbon_trust_funds(creator_id);

-- ==========================================
-- 5. B2B ESG (Corporate Carbon Tracking)
-- ==========================================
CREATE TABLE IF NOT EXISTS esg_companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_code VARCHAR(10) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    industry VARCHAR(100) NOT NULL,
    size VARCHAR(50), -- startup, small, medium, large, enterprise
    employee_count INTEGER DEFAULT 0,
    registered_employees INTEGER DEFAULT 0,
    admin_user_id UUID REFERENCES auth.users(id),
    admin_email VARCHAR(255) NOT NULL,
    logo_url TEXT,
    address TEXT,
    website VARCHAR(255),
    total_co2_saved DECIMAL(12,2) DEFAULT 0,
    esg_score INTEGER DEFAULT 0 CHECK (esg_score >= 0 AND esg_score <= 100),
    plan VARCHAR(20) DEFAULT 'starter' CHECK (plan IN ('starter', 'growth', 'enterprise')),
    billing_email VARCHAR(255),
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS esg_employees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES esg_companies(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id), -- If they have CartSage account
    email VARCHAR(255) NOT NULL,
    name VARCHAR(100),
    department VARCHAR(100),
    role VARCHAR(100),
    co2_saved DECIMAL(10,2) DEFAULT 0,
    eco_score INTEGER DEFAULT 0,
    receipts_scanned INTEGER DEFAULT 0,
    tokens_earned INTEGER DEFAULT 0,
    streak_days INTEGER DEFAULT 0,
    rank_in_company INTEGER,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    last_activity TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'inactive'))
);

CREATE TABLE IF NOT EXISTS esg_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES esg_companies(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    employee_count INTEGER DEFAULT 0,
    total_co2_saved DECIMAL(10,2) DEFAULT 0,
    avg_eco_score INTEGER DEFAULT 0,
    rank_in_company INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS esg_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES esg_companies(id) ON DELETE CASCADE,
    report_type VARCHAR(50) NOT NULL, -- monthly, quarterly, annual
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_co2_saved DECIMAL(12,2) DEFAULT 0,
    employees_tracked INTEGER DEFAULT 0,
    avg_co2_per_employee DECIMAL(10,2) DEFAULT 0,
    tree_equivalent DECIMAL(10,2) DEFAULT 0,
    scope3_reduction_percent DECIMAL(5,2) DEFAULT 0,
    esg_score INTEGER DEFAULT 0,
    department_breakdown JSONB DEFAULT '[]',
    monthly_trend JSONB DEFAULT '[]',
    recommendations JSONB DEFAULT '[]',
    tax_benefits_inr DECIMAL(12,2) DEFAULT 0,
    generated_at TIMESTAMPTZ DEFAULT NOW(),
    pdf_url TEXT
);

CREATE TABLE IF NOT EXISTS esg_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES esg_companies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    target_co2 DECIMAL(10,2) NOT NULL,
    current_co2 DECIMAL(10,2) DEFAULT 0,
    prize_description TEXT,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'active',
    winner_department_id UUID REFERENCES esg_departments(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for B2B
CREATE INDEX idx_companies_code ON esg_companies(company_code);
CREATE INDEX idx_employees_company ON esg_employees(company_id);
CREATE INDEX idx_employees_user ON esg_employees(user_id);
CREATE INDEX idx_reports_company ON esg_reports(company_id);
CREATE INDEX idx_departments_company ON esg_departments(company_id);

-- ==========================================
-- 6. ROW LEVEL SECURITY POLICIES
-- ==========================================

-- Enable RLS on all tables
ALTER TABLE carbon_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE carbon_battles ENABLE ROW LEVEL SECURITY;
ALTER TABLE carbon_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE carbon_family ENABLE ROW LEVEL SECURITY;
ALTER TABLE carbon_trust_funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE esg_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE esg_employees ENABLE ROW LEVEL SECURITY;

-- Predictions: Users can see their own
CREATE POLICY predictions_own ON carbon_predictions FOR ALL USING (auth.uid() = user_id);

-- Battles: Participants can see
CREATE POLICY battles_participant ON carbon_battles FOR ALL 
USING (auth.uid() = challenger_id OR auth.uid() = opponent_id);

-- Loans: Users see their own
CREATE POLICY loans_own ON carbon_loans FOR ALL USING (auth.uid() = user_id);

-- Family: Users see their own
CREATE POLICY family_own ON carbon_family FOR ALL USING (auth.uid() = user_id);

-- Trust funds: Creator sees their own
CREATE POLICY trusts_own ON carbon_trust_funds FOR ALL USING (auth.uid() = creator_id);

-- Companies: Admin sees their company
CREATE POLICY companies_admin ON esg_companies FOR ALL USING (auth.uid() = admin_user_id);

-- Employees: Company admins see employees
CREATE POLICY employees_company ON esg_employees FOR SELECT
USING (company_id IN (SELECT id FROM esg_companies WHERE admin_user_id = auth.uid()));

-- ==========================================
-- 7. TRIGGERS FOR AUTO-UPDATES
-- ==========================================

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables
CREATE TRIGGER update_predictions_timestamp BEFORE UPDATE ON carbon_predictions 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_battles_timestamp BEFORE UPDATE ON carbon_battles 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_loans_timestamp BEFORE UPDATE ON carbon_loans 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_family_timestamp BEFORE UPDATE ON carbon_family 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_trusts_timestamp BEFORE UPDATE ON carbon_trust_funds 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_companies_timestamp BEFORE UPDATE ON esg_companies 
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ==========================================
-- 8. VIEWS FOR ANALYTICS
-- ==========================================

-- Prediction leaderboard view
CREATE OR REPLACE VIEW prediction_leaderboard AS
SELECT 
    p.user_id,
    COALESCE(
        (SELECT raw_user_meta_data->>'display_name' FROM auth.users WHERE id = p.user_id),
        SPLIT_PART((SELECT email FROM auth.users WHERE id = p.user_id), '@', 1)
    ) as username,
    COUNT(*) as total_predictions,
    AVG(p.accuracy) as avg_accuracy,
    SUM(p.tokens_earned) as total_tokens,
    MAX(p.accuracy) as best_accuracy,
    RANK() OVER (ORDER BY AVG(p.accuracy) DESC) as rank
FROM carbon_predictions p
WHERE p.status = 'settled'
GROUP BY p.user_id
ORDER BY avg_accuracy DESC;

-- Battle champions view
CREATE OR REPLACE VIEW battle_champions AS
SELECT 
    u.id as user_id,
    COALESCE(
        u.raw_user_meta_data->>'display_name',
        SPLIT_PART(u.email, '@', 1)
    ) as username,
    COUNT(*) FILTER (WHERE b.winner_id = u.id) as wins,
    COUNT(*) FILTER (WHERE b.winner_id != u.id AND b.winner_id IS NOT NULL) as losses,
    SUM(CASE WHEN b.winner_id = u.id THEN b.prize_pool ELSE 0 END) as tokens_won,
    RANK() OVER (ORDER BY COUNT(*) FILTER (WHERE b.winner_id = u.id) DESC) as rank
FROM auth.users u
JOIN carbon_battles b ON u.id = b.challenger_id OR u.id = b.opponent_id
WHERE b.status = 'completed'
GROUP BY u.id, u.email, u.raw_user_meta_data
ORDER BY wins DESC;

-- Company ESG rankings
CREATE OR REPLACE VIEW company_esg_rankings AS
SELECT 
    c.id,
    c.name,
    c.industry,
    c.total_co2_saved,
    c.esg_score,
    c.registered_employees,
    CASE WHEN c.registered_employees > 0 
         THEN c.total_co2_saved / c.registered_employees 
         ELSE 0 END as avg_per_employee,
    RANK() OVER (PARTITION BY c.industry ORDER BY c.esg_score DESC) as industry_rank,
    RANK() OVER (ORDER BY c.esg_score DESC) as global_rank
FROM esg_companies c
WHERE c.status = 'active'
ORDER BY esg_score DESC;

-- ==========================================
-- MIGRATION COMPLETE
-- ==========================================
