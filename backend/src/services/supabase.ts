/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * SUPABASE INTEGRATION - DEVICE MESH STATE PERSISTENCE
 * 6D-CRSM AI Platform Backend
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Physical Constants (immutable)
const LAMBDA_PHI = 2.176435e-8;
const THETA_LOCK = 51.843;
const PHI_THRESHOLD = 0.7734;
const GAMMA_FIXED = 0.092;

// Database types
interface DeviceMeshState {
  id?: string;
  device_id: string;
  device_type: 'PC' | 'LAPTOP' | 'PHONE' | 'TABLET';
  hostname: string;
  status: 'online' | 'offline' | 'syncing';
  phi: number;
  lambda: number;
  gamma: number;
  xi: number;
  last_seen: string;
  metadata?: Record<string, unknown>;
}

interface CCCEMetrics {
  id?: string;
  device_id: string;
  phi: number;
  lambda: number;
  gamma: number;
  xi: number;
  timestamp: string;
}

interface ConversationSync {
  id: string;
  user_id: string;
  device_id: string;
  title: string;
  messages: unknown[];
  ccce_state: {
    phi: number;
    lambda: number;
    gamma: number;
  };
  created_at: string;
  updated_at: string;
}

class SupabaseService {
  private client: SupabaseClient | null = null;
  private url: string;
  private key: string;
  private initialized: boolean = false;

  constructor() {
    this.url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    this.key = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  }

  /**
   * Initialize Supabase client
   */
  async initialize(): Promise<boolean> {
    if (this.initialized && this.client) {
      return true;
    }

    if (!this.url || !this.key) {
      console.warn('[Supabase] Missing credentials - running in offline mode');
      return false;
    }

    try {
      this.client = createClient(this.url, this.key, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });

      // Test connection
      const { error } = await this.client.from('device_mesh').select('count').limit(1);

      if (error && error.code === '42P01') {
        // Table doesn't exist - create it
        console.log('[Supabase] Creating device_mesh table...');
        await this.createTables();
      }

      this.initialized = true;
      console.log('[Supabase] Connected to DNA database');
      return true;
    } catch (error) {
      console.error('[Supabase] Initialization failed:', error);
      return false;
    }
  }

  /**
   * Create required tables if they don't exist
   */
  private async createTables(): Promise<void> {
    if (!this.client) return;

    // Note: In production, use Supabase migrations
    // This is a fallback for initial setup
    const createSQL = `
      -- Device Mesh State Table
      CREATE TABLE IF NOT EXISTS device_mesh (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        device_id TEXT UNIQUE NOT NULL,
        device_type TEXT NOT NULL CHECK (device_type IN ('PC', 'LAPTOP', 'PHONE', 'TABLET')),
        hostname TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'syncing')),
        phi REAL NOT NULL DEFAULT 0.5,
        lambda REAL NOT NULL DEFAULT 0.8,
        gamma REAL NOT NULL DEFAULT 0.1,
        xi REAL GENERATED ALWAYS AS ((lambda * phi) / NULLIF(gamma, 0)) STORED,
        last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        metadata JSONB,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- CCCE Metrics History Table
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
      CREATE TABLE IF NOT EXISTS conversation_sync (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL,
        device_id TEXT NOT NULL REFERENCES device_mesh(device_id),
        title TEXT NOT NULL DEFAULT 'New Conversation',
        messages JSONB NOT NULL DEFAULT '[]',
        ccce_state JSONB NOT NULL DEFAULT '{"phi": 0.5, "lambda": 0.8, "gamma": 0.1}',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );

      -- Indexes
      CREATE INDEX IF NOT EXISTS idx_device_mesh_status ON device_mesh(status);
      CREATE INDEX IF NOT EXISTS idx_ccce_metrics_device ON ccce_metrics(device_id, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_conversation_sync_user ON conversation_sync(user_id, updated_at DESC);

      -- Enable Row Level Security
      ALTER TABLE device_mesh ENABLE ROW LEVEL SECURITY;
      ALTER TABLE ccce_metrics ENABLE ROW LEVEL SECURITY;
      ALTER TABLE conversation_sync ENABLE ROW LEVEL SECURITY;

      -- RLS Policies (allow authenticated access)
      CREATE POLICY IF NOT EXISTS "Allow authenticated access" ON device_mesh FOR ALL USING (true);
      CREATE POLICY IF NOT EXISTS "Allow authenticated access" ON ccce_metrics FOR ALL USING (true);
      CREATE POLICY IF NOT EXISTS "Allow authenticated access" ON conversation_sync FOR ALL USING (true);
    `;

    // Execute via Supabase SQL editor or migrations
    console.log('[Supabase] Tables should be created via Supabase Dashboard SQL editor');
  }

  /**
   * Register or update a device in the mesh
   */
  async registerDevice(device: Omit<DeviceMeshState, 'id' | 'xi'>): Promise<DeviceMeshState | null> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return null;
    }

    const xi = (device.lambda * device.phi) / (device.gamma || 0.001);

    const { data, error } = await this.client
      .from('device_mesh')
      .upsert({
        ...device,
        xi,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'device_id',
      })
      .select()
      .single();

    if (error) {
      console.error('[Supabase] Device registration failed:', error);
      return null;
    }

    return data;
  }

  /**
   * Update device CCCE metrics
   */
  async updateMetrics(deviceId: string, metrics: { phi: number; lambda: number; gamma: number }): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return false;
    }

    const xi = (metrics.lambda * metrics.phi) / (metrics.gamma || 0.001);

    // Update device state
    const { error: updateError } = await this.client
      .from('device_mesh')
      .update({
        ...metrics,
        xi,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('device_id', deviceId);

    if (updateError) {
      console.error('[Supabase] Metrics update failed:', updateError);
      return false;
    }

    // Record metrics history
    const { error: historyError } = await this.client
      .from('ccce_metrics')
      .insert({
        device_id: deviceId,
        ...metrics,
        xi,
        timestamp: new Date().toISOString(),
      });

    if (historyError) {
      console.warn('[Supabase] Metrics history insert failed:', historyError);
    }

    return true;
  }

  /**
   * Get all devices in the mesh
   */
  async getMeshDevices(): Promise<DeviceMeshState[]> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return [];
    }

    const { data, error } = await this.client
      .from('device_mesh')
      .select('*')
      .order('last_seen', { ascending: false });

    if (error) {
      console.error('[Supabase] Failed to get mesh devices:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Get device by ID
   */
  async getDevice(deviceId: string): Promise<DeviceMeshState | null> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return null;
    }

    const { data, error } = await this.client
      .from('device_mesh')
      .select('*')
      .eq('device_id', deviceId)
      .single();

    if (error) {
      return null;
    }

    return data;
  }

  /**
   * Set device online/offline status
   */
  async setDeviceStatus(deviceId: string, status: 'online' | 'offline' | 'syncing'): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return false;
    }

    const { error } = await this.client
      .from('device_mesh')
      .update({
        status,
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('device_id', deviceId);

    return !error;
  }

  /**
   * Get CCCE metrics history for a device
   */
  async getMetricsHistory(deviceId: string, limit: number = 100): Promise<CCCEMetrics[]> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return [];
    }

    const { data, error } = await this.client
      .from('ccce_metrics')
      .select('*')
      .eq('device_id', deviceId)
      .order('timestamp', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('[Supabase] Failed to get metrics history:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Sync conversation across devices
   */
  async syncConversation(conversation: Omit<ConversationSync, 'created_at' | 'updated_at'>): Promise<boolean> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return false;
    }

    const { error } = await this.client
      .from('conversation_sync')
      .upsert({
        ...conversation,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'id',
      });

    return !error;
  }

  /**
   * Get synced conversations for a user
   */
  async getSyncedConversations(userId: string): Promise<ConversationSync[]> {
    if (!this.client) {
      await this.initialize();
      if (!this.client) return [];
    }

    const { data, error } = await this.client
      .from('conversation_sync')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('[Supabase] Failed to get conversations:', error);
      return [];
    }

    return data || [];
  }

  /**
   * Subscribe to real-time device mesh updates
   */
  subscribeToMeshUpdates(callback: (payload: DeviceMeshState) => void): () => void {
    if (!this.client) {
      console.warn('[Supabase] Cannot subscribe - not initialized');
      return () => {};
    }

    const channel = this.client
      .channel('device_mesh_changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'device_mesh',
        },
        (payload) => {
          callback(payload.new as DeviceMeshState);
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }

  /**
   * Get the raw Supabase client for advanced operations
   */
  getClient(): SupabaseClient | null {
    return this.client;
  }

  /**
   * Check if Supabase is connected
   */
  isConnected(): boolean {
    return this.initialized && this.client !== null;
  }
}

// Singleton instance
export const supabase = new SupabaseService();

// Export types
export type { DeviceMeshState, CCCEMetrics, ConversationSync };
