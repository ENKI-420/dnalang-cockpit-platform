# Supabase SQL Migration Instructions

## IMPORTANT: This step must be completed manually

The Device Mesh system requires database tables that can only be created through the Supabase Dashboard SQL Editor.

## Step-by-Step Instructions

### 1. Open Supabase SQL Editor

Navigate to:
```
https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
```

### 2. Copy the Migration SQL

The complete SQL migration is located at:
```
/home/dnalang/cockpit-platform/backend/supabase/migrations/001_device_mesh.sql
```

To view it, run:
```bash
cat /home/dnalang/cockpit-platform/backend/supabase/migrations/001_device_mesh.sql
```

### 3. Execute the SQL

1. In the Supabase SQL Editor, click "New Query"
2. Paste the ENTIRE contents of `001_device_mesh.sql`
3. Click "Run" or press Ctrl+Enter
4. Wait for the query to complete (should take 1-2 seconds)

### 4. Verify Tables Were Created

Run this verification query in the SQL Editor:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see these 4 tables:
- ✅ `ccce_metrics`
- ✅ `conversation_sync`
- ✅ `device_mesh`
- ✅ `security_events`

### 5. Verify Initial Data

Check that the 3 devices were inserted:

```sql
SELECT device_id, device_type, hostname, status, phi, lambda, gamma, xi
FROM device_mesh
ORDER BY device_type;
```

Expected output:
```
device_id         | device_type | hostname          | status  | phi  | lambda | gamma | xi
------------------|-------------|-------------------|---------|------|--------|-------|-------
LAPTOP_9110c89d   | LAPTOP      | ads-dna-laptop    | offline | 0.5  | 0.8    | 0.1   | 4.0
PC_113059ed       | PC          | ads-dna           | online  | 0.82 | 0.94   | 0.085 | 9.05
PHONE_b5f6b576    | PHONE       | galaxy-fold-7     | offline | 0.5  | 0.8    | 0.1   | 4.0
```

## After SQL Migration is Complete

Once the tables are created, you can:

### 1. Run the Complete Test Suite

```bash
cd /home/dnalang/cockpit-platform/backend
./run-all-tests.sh
```

This will:
- ✅ Verify server is running
- ✅ Test Supabase connection
- ✅ Register all 3 devices
- ✅ Test all mesh endpoints
- ✅ Display mesh topology
- ✅ Show CCCE metrics

### 2. Manually Test Individual Endpoints

See `DEPLOYMENT_GUIDE.md` for detailed curl commands for each endpoint.

## Troubleshooting

### Error: "Could not find the table 'public.device_mesh'"

This means the SQL migration hasn't been run yet. Go back to Step 1 above.

### Error: "duplicate key value violates unique constraint"

This means the tables already exist. You can either:
1. Drop and recreate the tables
2. Skip to running the test suite

To drop all tables:
```sql
DROP TABLE IF EXISTS security_events CASCADE;
DROP TABLE IF EXISTS conversation_sync CASCADE;
DROP TABLE IF EXISTS ccce_metrics CASCADE;
DROP TABLE IF EXISTS device_mesh CASCADE;
```

Then re-run the migration SQL.

### Verification Failed

If verification fails:
1. Check you're logged into the correct Supabase project
2. Verify the project ID is `dnculjsqwigkivykedcf`
3. Ensure you have admin access to run SQL queries
4. Try refreshing the schema cache in Supabase dashboard

## Quick Reference

**Supabase Project ID**: `dnculjsqwigkivykedcf`
**SQL Editor URL**: https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
**Migration File**: `/home/dnalang/cockpit-platform/backend/supabase/migrations/001_device_mesh.sql`
**Test Script**: `/home/dnalang/cockpit-platform/backend/run-all-tests.sh`
**Deployment Guide**: `/home/dnalang/cockpit-platform/backend/DEPLOYMENT_GUIDE.md`

## Next Steps

After completing the SQL migration:

1. ✅ Tables are created
2. Run: `./run-all-tests.sh`
3. Verify all 3 devices are registered
4. Test mesh topology endpoint
5. Deploy to production/tunnel
