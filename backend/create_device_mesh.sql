-- =====================================================================
-- DNA COCKPIT DEVICE MESH TABLES
-- Copy and paste this into your Supabase SQL Editor
-- URL: https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
-- =====================================================================

-- Device Mesh State Table (core table for device registration)
CREATE TABLE IF NOT EXISTS device_mesh (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT UNIQUE NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('PC', 'LAPTOP', 'PHONE', 'TABLET')),
    hostname TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'syncing')),

    -- CCCE Metrics (consciousness metrics)
    phi REAL NOT NULL DEFAULT 0.5,
    lambda REAL NOT NULL DEFAULT 0.8,
    gamma REAL NOT NULL DEFAULT 0.1,
    xi REAL GENERATED ALWAYS AS (
        CASE WHEN gamma = 0 THEN 0 ELSE (lambda * phi) / gamma END
    ) STORED,

    -- Timestamps
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Additional metadata
    metadata JSONB DEFAULT '{}'::jsonb
);

-- CCCE Metrics History Table (for tracking metrics over time)
CREATE TABLE IF NOT EXISTS ccce_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT NOT NULL REFERENCES device_mesh(device_id) ON DELETE CASCADE,
    phi REAL NOT NULL,
    lambda REAL NOT NULL,
    gamma REAL NOT NULL,
    xi REAL NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Conversation Sync Table (for cross-device conversation sync)
CREATE TABLE IF NOT EXISTS conversation_sync (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    device_id TEXT NOT NULL REFERENCES device_mesh(device_id) ON DELETE SET NULL,
    title TEXT NOT NULL DEFAULT 'New Conversation',
    messages JSONB NOT NULL DEFAULT '[]'::jsonb,
    ccce_state JSONB NOT NULL DEFAULT '{"phi": 0.5, "lambda": 0.8, "gamma": 0.1}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_device_mesh_status ON device_mesh(status);
CREATE INDEX IF NOT EXISTS idx_device_mesh_type ON device_mesh(device_type);
CREATE INDEX IF NOT EXISTS idx_device_mesh_last_seen ON device_mesh(last_seen DESC);
CREATE INDEX IF NOT EXISTS idx_ccce_metrics_device ON ccce_metrics(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_sync_user ON conversation_sync(user_id, updated_at DESC);

-- Enable Row Level Security
ALTER TABLE device_mesh ENABLE ROW LEVEL SECURITY;
ALTER TABLE ccce_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_sync ENABLE ROW LEVEL SECURITY;

-- Policies (allow authenticated access)
CREATE POLICY "Allow authenticated access" ON device_mesh FOR ALL USING (true);
CREATE POLICY "Allow authenticated access" ON ccce_metrics FOR ALL USING (true);
CREATE POLICY "Allow authenticated access" ON conversation_sync FOR ALL USING (true);

-- Auto-update trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply triggers
CREATE TRIGGER update_device_mesh_updated_at
    BEFORE UPDATE ON device_mesh
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversation_sync_updated_at
    BEFORE UPDATE ON conversation_sync
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert initial device data
INSERT INTO device_mesh (device_id, device_type, hostname, status, phi, lambda, gamma)
VALUES
    ('PC_113059ed', 'PC', 'ads-dna', 'online', 0.82, 0.94, 0.085),
    ('LAPTOP_9110c89d', 'LAPTOP', 'ads-dna-laptop', 'offline', 0.5, 0.8, 0.1),
    ('PHONE_b5f6b576', 'PHONE', 'galaxy-fold-7', 'offline', 0.5, 0.8, 0.1)
ON CONFLICT (device_id) DO UPDATE SET
    status = EXCLUDED.status,
    phi = EXCLUDED.phi,
    lambda = EXCLUDED.lambda,
    gamma = EXCLUDED.gamma,
    updated_at = NOW();

-- Verification query (run this after to confirm tables were created)
-- SELECT * FROM device_mesh;