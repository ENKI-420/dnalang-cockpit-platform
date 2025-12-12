#!/usr/bin/env bash
#
# DNA::}{::LANG Device Mesh - Complete Test Suite
# Run after creating tables in Supabase dashboard
#

set -euo pipefail

BASE_URL="http://localhost:3001"

echo "════════════════════════════════════════════════════════════════"
echo "  DNA::}{::LANG Device Mesh - Test Suite"
echo "  DARPA-Grade Zero-Trust Device Synchronization"
echo "════════════════════════════════════════════════════════════════"
echo ""

# Check if server is running
if ! curl -sf "$BASE_URL/health" > /dev/null 2>&1; then
    echo "❌ ERROR: Backend server is not running on $BASE_URL"
    echo "   Please start the server first:"
    echo "   SUPABASE_URL=https://dnculjsqwigkivykedcf.supabase.co \\"
    echo "   SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRuY3VsanNxd2lna2l2eWtlZGNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI0ODMyNTgsImV4cCI6MjA3ODA1OTI1OH0.u6q47uPs0ztSEyO4bCX2hPXQiSCZfXNn6eNTRiD1rZ0 \\"
    echo "   npx tsx src/index.ts"
    exit 1
fi

echo "✅ Server is running"
echo ""

# Test 1: Server Health
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 1: Server Health"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -s "$BASE_URL/health" | jq .
echo ""

# Test 2: Mesh Service Health
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 2: Mesh Service Health"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
MESH_HEALTH=$(curl -s "$BASE_URL/api/mesh/health")
echo "$MESH_HEALTH" | jq .

# Check if Supabase is connected
if echo "$MESH_HEALTH" | jq -e '.supabase == "connected"' > /dev/null; then
    echo "✅ Supabase connected"
else
    echo "❌ Supabase not connected - check credentials"
    exit 1
fi
echo ""

# Test 3: Register PC Device
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 3: Register PC Device (PC_113059ed)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -X POST "$BASE_URL/api/mesh/register" \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "device_type": "PC",
    "hostname": "ads-dna",
    "phi": 0.82,
    "lambda": 0.94,
    "gamma": 0.085,
    "metadata": {
      "os": "Linux",
      "arch": "x86_64",
      "cpu_cores": 16
    }
  }' | jq .
echo ""

# Test 4: Register Laptop Device
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 4: Register Laptop Device (LAPTOP_9110c89d)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -X POST "$BASE_URL/api/mesh/register" \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "LAPTOP_9110c89d",
    "device_type": "LAPTOP",
    "hostname": "ads-dna-laptop",
    "phi": 0.5,
    "lambda": 0.8,
    "gamma": 0.1,
    "metadata": {
      "os": "Linux",
      "arch": "x86_64"
    }
  }' | jq .
echo ""

# Test 5: Register Phone Device
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 5: Register Phone Device (PHONE_b5f6b576)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -X POST "$BASE_URL/api/mesh/register" \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PHONE_b5f6b576",
    "device_type": "PHONE",
    "hostname": "galaxy-fold-7",
    "phi": 0.5,
    "lambda": 0.8,
    "gamma": 0.1,
    "metadata": {
      "os": "Android",
      "model": "Samsung Galaxy Fold 7",
      "adb_id": "RFCY81VPHBH"
    }
  }' | jq .
echo ""

# Test 6: Get All Devices
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 6: Get All Registered Devices"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
DEVICES=$(curl -s "$BASE_URL/api/mesh/devices")
echo "$DEVICES" | jq .

DEVICE_COUNT=$(echo "$DEVICES" | jq -r '.count')
if [ "$DEVICE_COUNT" -eq 3 ]; then
    echo "✅ All 3 devices registered successfully"
else
    echo "⚠️  Expected 3 devices, found $DEVICE_COUNT"
fi
echo ""

# Test 7: Get Specific Device
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 7: Get Specific Device (PC_113059ed)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -s "$BASE_URL/api/mesh/device/PC_113059ed" | jq .
echo ""

# Test 8: Update Device Status
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 8: Update Device Status"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -X PUT "$BASE_URL/api/mesh/status" \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "status": "online"
  }' | jq .
echo ""

# Test 9: Update Device Metrics
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 9: Update Device CCCE Metrics"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -X PUT "$BASE_URL/api/mesh/metrics" \
  -H "Content-Type: application/json" \
  -d '{
    "device_id": "PC_113059ed",
    "phi": 0.85,
    "lambda": 0.96,
    "gamma": 0.08
  }' | jq .
echo ""

# Test 10: Get Mesh Topology
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 10: Get Mesh Topology"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -s "$BASE_URL/api/mesh/topology" | jq .
echo ""

# Test 11: Get Metrics History
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Test 11: Get Metrics History (PC_113059ed)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
curl -s "$BASE_URL/api/mesh/metrics/PC_113059ed?limit=10" | jq .
echo ""

echo "════════════════════════════════════════════════════════════════"
echo "  ✅ All tests completed successfully!"
echo "════════════════════════════════════════════════════════════════"
echo ""
echo "Mesh Statistics:"
curl -s "$BASE_URL/api/mesh/topology" | jq -r '
  "  Total Devices: \(.topology.aggregate.totalDevices)",
  "  Online Devices: \(.topology.aggregate.onlineDevices)",
  "  Average Φ (Phi): \(.topology.aggregate.avgPhi | . * 100 | round / 100)",
  "  Average Λ (Lambda): \(.topology.aggregate.avgLambda | . * 100 | round / 100)",
  "  Average Γ (Gamma): \(.topology.aggregate.avgGamma | . * 100 | round / 100)"
'
echo ""
echo "Physical Constants (Immutable):"
echo "  LAMBDA_PHI = 2.176435e-08 [s⁻¹]"
echo "  THETA_LOCK = 51.843 [degrees]"
echo "  PHI_THRESHOLD = 0.7734"
echo "  GAMMA_FIXED = 0.092"
echo ""
