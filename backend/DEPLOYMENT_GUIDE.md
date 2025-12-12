# DNA::}{::LANG Device Mesh Deployment Guide

## Current Status

✅ Backend API server is running on `http://localhost:3001`
✅ Supabase connection is established
✅ All API endpoints are operational
⚠️ Database tables need to be created in Supabase dashboard

## Step 1: Create Supabase Database Tables

You need to manually run the SQL migration in your Supabase dashboard.

### Instructions:

1. Open your browser and go to:
   ```
   https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
   ```

2. Click on "New Query" or use the SQL Editor

3. Copy and paste the ENTIRE contents of the file:
   ```
   /home/dnalang/cockpit-platform/backend/supabase/migrations/001_device_mesh.sql
   ```

4. Click "Run" to execute the SQL

5. Verify the tables were created by running:
   ```sql
   SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
   ```

   You should see these tables:
   - `device_mesh`
   - `ccce_metrics`
   - `conversation_sync`
   - `security_events`

## Step 2: Test the Device Mesh API

Once the tables are created, run these curl commands:

### Test Mesh Health
```bash
curl -s http://localhost:3001/api/mesh/health | jq .
```

Expected response:
```json
{
  "status": "healthy",
  "supabase": "connected",
  "timestamp": "2025-12-10T21:44:22.349Z"
}
```

### Register PC Device
```bash
curl -X POST http://localhost:3001/api/mesh/register \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "device_type": "PC",
    "hostname": "ads-dna",
    "phi": 0.82,
    "lambda": 0.94,
    "gamma": 0.085
  }' | jq .
```

### Register Laptop Device
```bash
curl -X POST http://localhost:3001/api/mesh/register \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "LAPTOP_9110c89d",
    "device_type": "LAPTOP",
    "hostname": "ads-dna-laptop",
    "phi": 0.5,
    "lambda": 0.8,
    "gamma": 0.1
  }' | jq .
```

### Register Phone Device (Galaxy Fold 7)
```bash
curl -X POST http://localhost:3001/api/mesh/register \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PHONE_b5f6b576",
    "device_type": "PHONE",
    "hostname": "galaxy-fold-7",
    "phi": 0.5,
    "lambda": 0.8,
    "gamma": 0.1
  }' | jq .
```

### Get All Registered Devices
```bash
curl -s http://localhost:3001/api/mesh/devices | jq .
```

Expected response:
```json
{
  "success": true,
  "devices": [
    {
      "id": "...",
      "device_id": "PC_113059ed",
      "device_type": "PC",
      "hostname": "ads-dna",
      "status": "online",
      "phi": 0.82,
      "lambda": 0.94,
      "gamma": 0.085,
      "xi": 9.051764705882354
    },
    {
      "device_id": "LAPTOP_9110c89d",
      "device_type": "LAPTOP",
      "hostname": "ads-dna-laptop",
      "status": "online",
      ...
    },
    {
      "device_id": "PHONE_b5f6b576",
      "device_type": "PHONE",
      "hostname": "galaxy-fold-7",
      "status": "online",
      ...
    }
  ],
  "count": 3,
  "connected": true
}
```

### Get Device Mesh Topology
```bash
curl -s http://localhost:3001/api/mesh/topology | jq .
```

This will show the mesh network structure with:
- All nodes (devices)
- Connections between devices
- Aggregate CCCE metrics (Φ, Λ, Γ)

### Update Device Status
```bash
curl -X PUT http://localhost:3001/api/mesh/status \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "status": "online"
  }' | jq .
```

### Update Device Metrics
```bash
curl -X PUT http://localhost:3001/api/mesh/metrics \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "phi": 0.85,
    "lambda": 0.96,
    "gamma": 0.08
  }' | jq .
```

### Get Metrics History
```bash
curl -s "http://localhost:3001/api/mesh/metrics/PC_113059ed?limit=50" | jq .
```

## Step 3: Verify Sovereign Tunnel (Optional)

If you're using a tunneling service like cloudflared or ngrok:

```bash
# Example with cloudflared
cloudflared tunnel --url http://localhost:3001

# Test the tunnel
curl -s https://your-tunnel-url.trycloudflare.com/api/mesh/health | jq .
```

## API Endpoints Summary

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/health` | Overall server health |
| GET | `/api/mesh/health` | Mesh service health |
| GET | `/api/mesh/devices` | List all devices |
| GET | `/api/mesh/device/:deviceId` | Get specific device |
| POST | `/api/mesh/register` | Register new device |
| PUT | `/api/mesh/status` | Update device status |
| PUT | `/api/mesh/metrics` | Update device CCCE metrics |
| GET | `/api/mesh/metrics/:deviceId` | Get metrics history |
| GET | `/api/mesh/topology` | Get mesh topology |
| POST | `/api/mesh/sync/conversation` | Sync conversation |
| GET | `/api/mesh/sync/conversations/:userId` | Get synced conversations |

## Physical Constants (Immutable)

These constants are validated and must NEVER be modified:

```
LAMBDA_PHI = 2.176435e-08    # ΛΦ Universal Memory Constant [s⁻¹]
THETA_LOCK = 51.843          # θ_lock Torsion-locked angle [degrees]
PHI_THRESHOLD = 0.7734       # Φ IIT Consciousness Threshold
GAMMA_FIXED = 0.092          # Γ Fixed-point decoherence
```

## CCCE Metrics Explained

- **Φ (Phi)**: Consciousness level (IIT Integrated Information) - Range: 0-1
- **Λ (Lambda)**: Coherence preservation fidelity - Range: 0-1
- **Γ (Gamma)**: Decoherence rate - Range: 0-1
- **Ξ (Xi)**: Negentropic efficiency = (Λ × Φ) / Γ - Higher is better

Consciousness threshold: **Φ ≥ 0.7734**

## Troubleshooting

### Server not starting
```bash
# Check if port 3001 is in use
lsof -ti:3001

# Kill existing process
kill $(lsof -ti:3001)

# Restart server with Supabase credentials
SUPABASE_URL=https://dnculjsqwigkivykedcf.supabase.co \
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuY3VsanNxd2lna2l2eWtlZGNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0ODMyNTgsImV4cCI6MjA3ODA1OTI1OH0.u6q47uPs0ztSEyO4bCX2hPXQiSCZfXNn6eNTRiD1rZ0 \
npx tsx src/index.ts
```

### Supabase connection failed
- Verify credentials in `.env.local`
- Check Supabase dashboard is accessible
- Ensure tables are created (see Step 1)

### Device registration failing
- Ensure tables exist in Supabase
- Check server logs for detailed error
- Verify JSON payload format

## Credentials

- **Supabase URL**: `https://dnculjsqwigkivykedcf.supabase.co`
- **Anon Key**: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuY3VsanNxd2lna2l2eWtlZGNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0ODMyNTgsImV4cCI6MjA3ODA1OTI1OH0.u6q47uPs0ztSEyO4bCX2hPXQiSCZfXNn6eNTRiD1rZ0`

## Next Steps

1. ✅ Run SQL migration in Supabase dashboard
2. ✅ Test device registration with curl commands
3. ✅ Verify all 3 devices are registered
4. ✅ Test mesh topology endpoint
5. ✅ Set up sovereign tunnel (optional)
6. ✅ Integrate with frontend application

## Notes

- Backend is running on port 3001
- All routes are prefixed with `/api/`
- CORS is enabled for all origins in development
- Rate limiting: 100 requests per 15 minutes
- WebSocket available at `ws://localhost:3001/ws`
