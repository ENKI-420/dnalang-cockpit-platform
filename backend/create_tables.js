#!/usr/bin/env node

/**
 * Create Supabase tables programmatically
 * DNA::}{::lang Device Mesh Schema
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const supabaseUrl = process.env.SUPABASE_URL || 'https://dnculjsqwigkivykedcf.supabase.co';
const supabaseKey = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuY3VsanNxd2lna2l2eWtlZGNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0ODMyNTgsImV4cCI6MjA3ODA1OTI1OH0.u6q47uPs0ztSEyO4bCX2hPXQiSCZfXNn6eNTRiD1rZ0';

const supabase = createClient(supabaseUrl, supabaseKey);

async function createTables() {
  console.log('🏗️  Creating DNA Device Mesh Tables...');

  try {
    // Read the SQL migration file
    const sqlPath = join(__dirname, 'supabase/migrations/001_device_mesh.sql');
    const sql = readFileSync(sqlPath, 'utf8');

    // Split into individual statements (simple approach)
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s && !s.startsWith('--'))
      .filter(s => s.length > 10); // Filter out tiny fragments

    console.log(`📄 Found ${statements.length} SQL statements`);

    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      if (stmt.includes('CREATE TABLE') || stmt.includes('CREATE INDEX') || stmt.includes('ALTER TABLE')) {
        console.log(`⚡ Executing: ${stmt.substring(0, 50)}...`);

        const { error } = await supabase.rpc('exec_sql', { sql: stmt });

        if (error) {
          console.error(`❌ Error in statement ${i + 1}:`, error);
          // Continue with other statements
        } else {
          console.log(`✅ Statement ${i + 1} completed`);
        }
      }
    }

    // Test table creation by checking if device_mesh exists
    console.log('🔍 Verifying tables...');
    const { data, error } = await supabase.from('device_mesh').select('count').limit(1);

    if (error) {
      console.error('❌ Table verification failed:', error.message);
      console.log('\n📋 Manual SQL Creation Required:');
      console.log('1. Go to: https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql');
      console.log('2. Copy the contents of supabase/migrations/001_device_mesh.sql');
      console.log('3. Paste and run in SQL Editor');
      return false;
    }

    console.log('🎉 Device mesh tables created successfully!');
    return true;

  } catch (err) {
    console.error('💥 Script error:', err.message);
    return false;
  }
}

// Run if called directly
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createTables().then(success => {
    process.exit(success ? 0 : 1);
  });
}

export { createTables };