-- CartSage Production Seed Data
-- Run this AFTER running supabase_migration.sql
-- Safe to re-run

-- ============================================
-- Sample Eco Groups (Active Challenges)
-- ============================================
INSERT INTO eco_groups (id, name, description, icon, challenge_type, target_value, status, ends_at, reward_tokens)
VALUES 
    ('green-warriors', 'Green Warriors', 'Bengaluru-based eco enthusiasts working together to reduce our collective carbon footprint. Join us!', '💪', 'co2_reduction', 75, 'active', NOW() + INTERVAL '14 days', 150),
    ('meatless-mumbai', 'Meatless Mumbai', 'Mumbai friends trying Meatless Mondays together. Support each other on this journey!', '🥗', 'meatless_days', 4, 'active', NOW() + INTERVAL '7 days', 100),
    ('local-lovers', 'Local Produce Lovers', 'Supporting local kisaans and reducing transport emissions. Fresh from the farm!', '🏪', 'local_purchases', 30, 'active', NOW() + INTERVAL '21 days', 200),
    ('scan-squad', 'Scan Squad', 'Competitive scanners tracking every purchase. Who can scan the most this month?', '📸', 'scans', 50, 'active', NOW() + INTERVAL '30 days', 250),
    ('zero-waste-delhi', 'Zero Waste Delhi', 'Delhi NCR group focused on reducing packaging waste. Every small change counts!', '♻️', 'low_waste', 40, 'active', NOW() + INTERVAL '14 days', 175)
ON CONFLICT (id) DO UPDATE SET 
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    challenge_type = EXCLUDED.challenge_type,
    target_value = EXCLUDED.target_value;

-- ============================================
-- Indexes for Better Performance
-- ============================================
CREATE INDEX IF NOT EXISTS idx_eco_groups_status ON eco_groups(status);
CREATE INDEX IF NOT EXISTS idx_eco_groups_challenge ON eco_groups(challenge_type);

-- ============================================
-- Clean up any orphaned data
-- ============================================
DELETE FROM group_members WHERE user_id IS NULL;
DELETE FROM group_messages WHERE user_id IS NULL;
