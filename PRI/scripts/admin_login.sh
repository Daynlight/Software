#!/usr/bin/env bash
set -euo pipefail

API="http://localhost:3000"
EMAIL="admin@example.com"
PASSWORD="ChangeMe123!"

echo "== login =="
RESPONSE=$(curl -s -X POST "$API/admin/auth/admin/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}")
echo "$RESPONSE"

TOKEN=$(echo "$RESPONSE" | jq -r .access_token)
[ "$TOKEN" = "null" ] && { echo "login failed"; exit 1; }

echo
echo "== me =="
curl -s "$API/admin/auth/admin/me" -H "Authorization: Bearer $TOKEN"
echo

echo "== me without token (expect 401) =="
curl -s -o /dev/null -w "%{http_code}\n" "$API/admin/auth/admin/me"

echo "== wrong password (expect 401) =="
curl -s -o /dev/null -w "%{http_code}\n" -X POST "$API/admin/auth/admin/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\"}"
