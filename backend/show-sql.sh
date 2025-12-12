#!/usr/bin/env bash
#
# Display SQL migration for easy copying to Supabase
#

cat << 'EOF'
╔══════════════════════════════════════════════════════════════════╗
║  DNA::}{::LANG Device Mesh - SQL Migration                       ║
║  Copy everything below and paste into Supabase SQL Editor        ║
║  URL: https://supabase.com/dashboard/project/dnculjsqwigkivykedcf/sql
╚══════════════════════════════════════════════════════════════════╝

EOF

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━ BEGIN SQL ━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

cat supabase/migrations/001_device_mesh.sql

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━ END SQL ━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Instructions:"
echo "1. Copy EVERYTHING between BEGIN SQL and END SQL"
echo "2. Paste into Supabase SQL Editor"
echo "3. Click 'Run' to execute"
echo "4. Verify tables were created"
echo "5. Run ./run-all-tests.sh to test"
echo ""
