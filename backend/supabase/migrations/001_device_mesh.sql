-- ═══════════════════════════════════════════════════════════════════════════════
-- DNA::}{::LANG DEVICE MESH SCHEMA
-- DARPA-Grade Zero-Trust Device Synchronization
-- ═══════════════════════════════════════════════════════════════════════════════
--
-- Run this SQL in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
--
-- Physical Constants:
--   LAMBDA_PHI = 2.176435e-08
--   THETA_LOCK = 51.843 degrees
--   PHI_THRESHOLD = 0.7734
--   GAMMA_FIXED = 0.092
-- ═══════════════════════════════════════════════════════════════════════════════

-- Device Mesh State Table
-- Stores all registered devices in the mesh
CREATE TABLE IF NOT EXISTS device_mesh (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT UNIQUE NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('PC', 'LAPTOP', 'PHONE', 'TABLET')),
    hostname TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'syncing')),

    -- CCCE Metrics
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

-- CCCE Metrics History Table
-- Tracks historical metrics for trend analysis
CREATE TABLE IF NOT EXISTS ccce_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT NOT NULL REFERENCES device_mesh(device_id) ON DELETE CASCADE,
    phi REAL NOT NULL,
    lambda REAL NOT NULL,
    gamma REAL NOT NULL,
    xi REAL NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Conversation Sync Table
-- Enables conversation synchronization across devices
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

-- Security Events Table
-- Audit log for security events
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id TEXT REFERENCES device_mesh(device_id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    details JSONB DEFAULT '{}'::jsonb,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─────────────────────────────────────────────────────────────────────────────
-- INDEXES
-- ─────────────────────────────────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_device_mesh_status ON device_mesh(status);
CREATE INDEX IF NOT EXISTS idx_device_mesh_type ON device_mesh(device_type);
CREATE INDEX IF NOT EXISTS idx_device_mesh_last_seen ON device_mesh(last_seen DESC);

CREATE INDEX IF NOT EXISTS idx_ccce_metrics_device ON ccce_metrics(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ccce_metrics_timestamp ON ccce_metrics(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_conversation_sync_user ON conversation_sync(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_sync_device ON conversation_sync(device_id);

CREATE INDEX IF NOT EXISTS idx_security_events_device ON security_events(device_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity, timestamp DESC);

-- ─────────────────────────────────────────────────────────────────────────────
-- ROW LEVEL SECURITY
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE device_mesh ENABLE ROW LEVEL SECURITY;
ALTER TABLE ccce_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_sync ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;

-- Policies: Allow all for now (can be restricted based on auth)
CREATE POLICY "Allow all access to device_mesh" ON device_mesh FOR ALL USING (true);
CREATE POLICY "Allow all access to ccce_metrics" ON ccce_metrics FOR ALL USING (true);
CREATE POLICY "Allow all access to conversation_sync" ON conversation_sync FOR ALL USING (true);
CREATE POLICY "Allow all access to security_events" ON security_events FOR ALL USING (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- FUNCTIONS
-- ─────────────────────────────────────────────────────────────────────────────

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to tables
CREATE TRIGGER update_device_mesh_updated_at
    BEFORE UPDATE ON device_mesh
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_conversation_sync_updated_at
    BEFORE UPDATE ON conversation_sync
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ─────────────────────────────────────────────────────────────────────────────
-- INITIAL DATA: Register default devices
-- ─────────────────────────────────────────────────────────────────────────────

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

-- ═══════════════════════════════════════════════════════════════════════════════
-- VERIFICATION
-- ═══════════════════════════════════════════════════════════════════════════════

-- Run this to verify tables were created:
-- SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';

-- Check devices:
-- SELECT * FROM device_mesh;
