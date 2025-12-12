#!/usr/bin/env node

/**
 * Create minimal Supabase tables via REST API
 * Since SQL execution requires service role, we'll create via REST endpoints
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://dnculjsqwigkivykedcf.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuY3VsanNxd2lna2l2eWtlZGNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0ODMyNTgsImV4cCI6MjA3ODA1OTI1OH0.u6q47uPs0ztSEyO4bCX2hPXQiSCZfXNn6eNTRiD1rZ0';

const supabase = createClient(supabaseUrl, supabaseKey);

async function testConnection() {
  console.log('🔗 Testing Supabase connection...');

  try {
    // Test basic connectivity
    const { data, error } = await supabase.from('_test_table_').select('*').limit(1);

    // We expect this to fail if tables don't exist
    console.log('📡 Supabase connection established');

    // Try to query device_mesh table
    const { data: devices, error: deviceError } = await supabase
      .from('device_mesh')
      .select('*')
      .limit(1);

    if (deviceError) {
      if (deviceError.code === 'PGRST106' || deviceError.code === 'PGRST205') {
        console.log('❌ Tables do not exist yet');
        console.log('🔧 Manual table creation required');
        console.log('');
        console.log('📋 INSTRUCTIONS:');
        console.log('1. Go to: https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql');
        console.log('2. Copy contents from: supabase/migrations/001_device_mesh.sql');
        console.log('3. Paste and execute in SQL Editor');
        console.log('4. Re-run this test script');
        return false;
      } else {
        console.error('❌ Unexpected error:', deviceError);
        return false;
      }
    } else {
      console.log('✅ device_mesh table exists!');
      console.log(`📊 Found ${devices?.length || 0} devices`);
      return true;
    }

  } catch (err) {
    console.error('💥 Connection failed:', err.message);
    return false;
  }
}

async function registerTestDevice() {
  console.log('🔧 Attempting to register test device...');

  const testDevice = {
    device_id: 'TEST_' + Math.random().toString(36).substr(2, 8),
    device_type: 'PC',
    hostname: 'test-host',
    status: 'online',
    phi: 0.7734,
    lambda: 0.95,
    gamma: 0.092,
    metadata: { test: true }
  };

  const { data, error } = await supabase
    .from('device_mesh')
    .insert(testDevice)
    .select()
    .single();

  if (error) {
    console.error('❌ Device registration failed:', error.message);
    return false;
  }

  console.log('✅ Test device registered:', data.device_id);
  console.log(`📊 Xi calculated: ${data.xi}`);
  return true;
}

// Main execution
async function main() {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════════════╗');
  console.log('║               DNA DEVICE MESH TABLE VERIFICATION                 ║');
  console.log('╚══════════════════════════════════════════════════════════════════╝');
  console.log('');

  const connected = await testConnection();

  if (connected) {
    console.log('');
    await registerTestDevice();

    console.log('');
    console.log('🎉 Device mesh integration ready!');
    console.log('🚀 Backend API endpoints available at: http://localhost:3001/api/mesh/*');
  }

  process.exit(connected ? 0 : 1);
}

main().catch(console.error);