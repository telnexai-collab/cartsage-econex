-- =============================================================================
-- CartSage Production Supabase Schema
-- =============================================================================
-- Run this entire script in your Supabase SQL Editor
-- This creates all tables, indexes, RLS policies, and seed data
-- =============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- 1. RECEIPTS TABLE
-- =============================================================================
-- Stores user-uploaded receipt data with OCR results and optimization metrics

CREATE TABLE IF NOT EXISTS receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    receipt_id TEXT UNIQUE,
    raw_text TEXT,
    items_json JSONB NOT NULL DEFAULT '[]'::JSONB,
    baseline_json JSONB,
    optimized_json JSONB,
    total_cost DECIMAL(10, 2),
    total_co2 DECIMAL(10, 4),
    upload_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for receipts
CREATE INDEX IF NOT EXISTS idx_receipts_user_id ON receipts(user_id);
CREATE INDEX IF NOT EXISTS idx_receipts_created_at ON receipts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_receipts_receipt_id ON receipts(receipt_id);

-- RLS for receipts
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own receipts" ON receipts;
CREATE POLICY "Users can view own receipts"
    ON receipts FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own receipts" ON receipts;
CREATE POLICY "Users can insert own receipts"
    ON receipts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own receipts" ON receipts;
CREATE POLICY "Users can update own receipts"
    ON receipts FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own receipts" ON receipts;
CREATE POLICY "Users can delete own receipts"
    ON receipts FOR DELETE
    USING (auth.uid() = user_id);

-- =============================================================================
-- 2. CO2_DATA TABLE (Reference Data)
-- =============================================================================
-- CO2 emissions data per food category - read-only for users

CREATE TABLE IF NOT EXISTS co2_data (
    category_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    co2_per_kg DECIMAL(8, 4) NOT NULL,
    source TEXT,
    uncertainty DECIMAL(5, 4),
    cuisine_json JSONB,
    typical_price DECIMAL(10, 2),
    diet_tags JSONB DEFAULT '[]'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for co2_data
CREATE INDEX IF NOT EXISTS idx_co2_data_name ON co2_data(name);

-- RLS for co2_data (read-only for authenticated users)
ALTER TABLE co2_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view co2_data" ON co2_data;
CREATE POLICY "Authenticated users can view co2_data"
    ON co2_data FOR SELECT
    TO authenticated
    USING (true);

-- =============================================================================
-- 3. ALIAS_MAP TABLE
-- =============================================================================
-- Maps brand names to food categories for OCR matching

CREATE TABLE IF NOT EXISTS alias_map (
    brand_string TEXT PRIMARY KEY,
    category_id TEXT NOT NULL REFERENCES co2_data(category_id) ON DELETE CASCADE,
    confidence DECIMAL(3, 2) DEFAULT 1.0,
    user_verified INTEGER DEFAULT 0,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for alias_map
CREATE INDEX IF NOT EXISTS idx_alias_map_category_id ON alias_map(category_id);
CREATE INDEX IF NOT EXISTS idx_alias_map_brand_lower ON alias_map(LOWER(brand_string));

-- RLS for alias_map (read for all authenticated, write for own)
ALTER TABLE alias_map ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can view aliases" ON alias_map;
CREATE POLICY "Authenticated users can view aliases"
    ON alias_map FOR SELECT
    TO authenticated
    USING (true);

DROP POLICY IF EXISTS "Users can insert aliases" ON alias_map;
CREATE POLICY "Users can insert aliases"
    ON alias_map FOR INSERT
    TO authenticated
    WITH CHECK (true);

DROP POLICY IF EXISTS "Users can update own aliases" ON alias_map;
CREATE POLICY "Users can update own aliases"
    ON alias_map FOR UPDATE
    TO authenticated
    USING (created_by = auth.uid() OR user_verified = 0);

-- =============================================================================
-- 4. OPTIMIZATION_RUNS TABLE
-- =============================================================================
-- Tracks optimization solver runs and results

CREATE TABLE IF NOT EXISTS optimization_runs (
    run_id TEXT PRIMARY KEY,
    receipt_id TEXT REFERENCES receipts(receipt_id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    target_reduction DECIMAL(4, 3) NOT NULL,
    budget_tolerance DECIMAL(4, 3) NOT NULL,
    diet_type TEXT DEFAULT 'omnivore',
    solver_status TEXT NOT NULL,
    before_metrics_json JSONB,
    after_metrics_json JSONB,
    swaps_json JSONB,
    runtime_ms INTEGER,
    used_heuristic BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes for optimization_runs
CREATE INDEX IF NOT EXISTS idx_optimization_runs_receipt_id ON optimization_runs(receipt_id);
CREATE INDEX IF NOT EXISTS idx_optimization_runs_user_id ON optimization_runs(user_id);
CREATE INDEX IF NOT EXISTS idx_optimization_runs_created_at ON optimization_runs(created_at DESC);

-- RLS for optimization_runs
ALTER TABLE optimization_runs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own optimization runs" ON optimization_runs;
CREATE POLICY "Users can view own optimization runs"
    ON optimization_runs FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own optimization runs" ON optimization_runs;
CREATE POLICY "Users can insert own optimization runs"
    ON optimization_runs FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- =============================================================================
-- 5. USER_PROFILES TABLE (Optional - for future features)
-- =============================================================================
-- Extended user profile data

CREATE TABLE IF NOT EXISTS user_profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    display_name TEXT,
    avatar_url TEXT,
    diet_preference TEXT DEFAULT 'omnivore',
    weekly_budget DECIMAL(10, 2),
    monthly_co2_goal DECIMAL(10, 4),
    notification_preferences JSONB DEFAULT '{}'::JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- RLS for user_profiles
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON user_profiles;
CREATE POLICY "Users can view own profile"
    ON user_profiles FOR SELECT
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON user_profiles;
CREATE POLICY "Users can update own profile"
    ON user_profiles FOR UPDATE
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON user_profiles;
CREATE POLICY "Users can insert own profile"
    ON user_profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- =============================================================================
-- 6. TRIGGERS FOR updated_at
-- =============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_receipts_updated_at ON receipts;
CREATE TRIGGER update_receipts_updated_at
    BEFORE UPDATE ON receipts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_co2_data_updated_at ON co2_data;
CREATE TRIGGER update_co2_data_updated_at
    BEFORE UPDATE ON co2_data
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_alias_map_updated_at ON alias_map;
CREATE TRIGGER update_alias_map_updated_at
    BEFORE UPDATE ON alias_map
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_user_profiles_updated_at ON user_profiles;
CREATE TRIGGER update_user_profiles_updated_at
    BEFORE UPDATE ON user_profiles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- 7. SEED DATA - CO2 Reference Values
-- =============================================================================
-- Source: Various studies on food carbon footprint

INSERT INTO co2_data (category_id, name, co2_per_kg, source, typical_price, diet_tags) VALUES
    ('beef', 'Beef', 27.0, 'Our World in Data', 15.00, '["meat"]'),
    ('lamb', 'Lamb', 24.0, 'Our World in Data', 18.00, '["meat"]'),
    ('cheese', 'Cheese', 13.5, 'Our World in Data', 12.00, '["dairy", "vegetarian"]'),
    ('pork', 'Pork', 12.1, 'Our World in Data', 10.00, '["meat"]'),
    ('poultry', 'Poultry/Chicken', 6.9, 'Our World in Data', 8.00, '["meat"]'),
    ('eggs', 'Eggs', 4.8, 'Our World in Data', 4.00, '["vegetarian"]'),
    ('rice', 'Rice', 4.0, 'Our World in Data', 2.50, '["vegan", "vegetarian"]'),
    ('fish', 'Fish', 5.1, 'Our World in Data', 14.00, '["pescatarian"]'),
    ('milk', 'Milk', 3.2, 'Our World in Data', 1.50, '["dairy", "vegetarian"]'),
    ('tofu', 'Tofu', 2.0, 'Our World in Data', 5.00, '["vegan", "vegetarian"]'),
    ('beans', 'Beans/Legumes', 1.9, 'Our World in Data', 2.00, '["vegan", "vegetarian"]'),
    ('vegetables', 'Vegetables', 2.0, 'Our World in Data', 3.00, '["vegan", "vegetarian"]'),
    ('fruits', 'Fruits', 1.1, 'Our World in Data', 4.00, '["vegan", "vegetarian"]'),
    ('bread', 'Bread', 1.4, 'Our World in Data', 3.00, '["vegan", "vegetarian"]'),
    ('pasta', 'Pasta', 1.8, 'Our World in Data', 2.00, '["vegan", "vegetarian"]'),
    ('potatoes', 'Potatoes', 0.5, 'Our World in Data', 1.50, '["vegan", "vegetarian"]'),
    ('nuts', 'Nuts', 0.4, 'Our World in Data', 10.00, '["vegan", "vegetarian"]'),
    ('butter', 'Butter', 9.0, 'Our World in Data', 8.00, '["dairy", "vegetarian"]'),
    ('yogurt', 'Yogurt', 2.2, 'Our World in Data', 5.00, '["dairy", "vegetarian"]'),
    ('coffee', 'Coffee', 17.0, 'Our World in Data', 15.00, '["vegan", "vegetarian"]'),
    ('chocolate', 'Chocolate', 19.0, 'Our World in Data', 12.00, '["vegetarian"]'),
    ('sugar', 'Sugar', 3.0, 'Our World in Data', 2.00, '["vegan", "vegetarian"]'),
    ('oil', 'Cooking Oil', 6.0, 'Our World in Data', 6.00, '["vegan", "vegetarian"]'),
    ('seafood', 'Seafood', 6.0, 'Our World in Data', 16.00, '["pescatarian"]'),
    ('soy_milk', 'Soy Milk', 1.0, 'Our World in Data', 3.00, '["vegan", "vegetarian"]'),
    ('oat_milk', 'Oat Milk', 0.9, 'Our World in Data', 4.00, '["vegan", "vegetarian"]'),
    ('almond_milk', 'Almond Milk', 0.7, 'Our World in Data', 4.50, '["vegan", "vegetarian"]'),
    ('plant_protein', 'Plant-based Protein', 2.5, 'Our World in Data', 8.00, '["vegan", "vegetarian"]'),
    ('snacks', 'Snacks/Processed', 4.0, 'Estimate', 5.00, '[]'),
    ('beverages', 'Beverages', 1.5, 'Estimate', 3.00, '[]'),
    ('unknown', 'Unknown/Other', 3.0, 'Default fallback', 5.00, '[]')
ON CONFLICT (category_id) DO UPDATE SET
    name = EXCLUDED.name,
    co2_per_kg = EXCLUDED.co2_per_kg,
    source = EXCLUDED.source,
    typical_price = EXCLUDED.typical_price,
    diet_tags = EXCLUDED.diet_tags,
    updated_at = NOW();

-- =============================================================================
-- 8. SEED DATA - Common Brand Aliases
-- =============================================================================

INSERT INTO alias_map (brand_string, category_id, confidence, user_verified) VALUES
    ('whole milk', 'milk', 1.0, 1),
    ('2% milk', 'milk', 1.0, 1),
    ('skim milk', 'milk', 1.0, 1),
    ('chicken breast', 'poultry', 1.0, 1),
    ('ground beef', 'beef', 1.0, 1),
    ('bacon', 'pork', 1.0, 1),
    ('salmon', 'fish', 1.0, 1),
    ('tuna', 'fish', 1.0, 1),
    ('cheddar cheese', 'cheese', 1.0, 1),
    ('mozzarella', 'cheese', 1.0, 1),
    ('greek yogurt', 'yogurt', 1.0, 1),
    ('white bread', 'bread', 1.0, 1),
    ('sourdough', 'bread', 1.0, 1),
    ('brown rice', 'rice', 1.0, 1),
    ('jasmine rice', 'rice', 1.0, 1),
    ('spaghetti', 'pasta', 1.0, 1),
    ('penne', 'pasta', 1.0, 1),
    ('bananas', 'fruits', 1.0, 1),
    ('apples', 'fruits', 1.0, 1),
    ('oranges', 'fruits', 1.0, 1),
    ('broccoli', 'vegetables', 1.0, 1),
    ('carrots', 'vegetables', 1.0, 1),
    ('spinach', 'vegetables', 1.0, 1),
    ('tomatoes', 'vegetables', 1.0, 1),
    ('onions', 'vegetables', 1.0, 1),
    ('olive oil', 'oil', 1.0, 1),
    ('canola oil', 'oil', 1.0, 1),
    ('peanut butter', 'nuts', 1.0, 1),
    ('almonds', 'nuts', 1.0, 1),
    ('black beans', 'beans', 1.0, 1),
    ('chickpeas', 'beans', 1.0, 1),
    ('lentils', 'beans', 1.0, 1),
    ('coca-cola', 'beverages', 0.9, 1),
    ('pepsi', 'beverages', 0.9, 1),
    ('orange juice', 'beverages', 0.9, 1),
    ('starbucks', 'coffee', 0.9, 1),
    ('nescafe', 'coffee', 0.9, 1),
    ('hersheys', 'chocolate', 0.9, 1),
    ('beyond meat', 'plant_protein', 1.0, 1),
    ('impossible burger', 'plant_protein', 1.0, 1),
    ('oatly', 'oat_milk', 1.0, 1),
    ('silk soy', 'soy_milk', 1.0, 1)
ON CONFLICT (brand_string) DO NOTHING;

-- =============================================================================
-- SCHEMA COMPLETE
-- =============================================================================
-- All tables, indexes, RLS policies, triggers, and seed data have been created.
-- 
-- Tables created:
--   - receipts (user receipt data with OCR/optimization results)
--   - co2_data (reference CO2 emissions per food category)
--   - alias_map (brand name to category mapping)
--   - optimization_runs (optimization solver history)
--   - user_profiles (extended user preferences)
--
-- Run this script once in your Supabase SQL Editor.
-- =============================================================================
