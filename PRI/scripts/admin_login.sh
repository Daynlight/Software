#!/usr/bin/env bash
set -uo pipefail

API="${API:-http://localhost:3000/admin}"
EMAIL="${ADMIN_EMAIL:-admin@example.com}"
PASSWORD="${ADMIN_PASSWORD:-ChangeMe123!}"

# unique email per run, so the create test never hits a conflict
NEW_EMAIL="test-$(date +%s)@example.com"
NEW_PASS="Another123!"
NEW_PASS2="Changed123!"

FAILS=0
H_JSON="Content-Type: application/json"

check() { # check <name> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "PASS  $1 ($3)"; else echo "FAIL  $1 (expected $2, got $3)"; FAILS=$((FAILS+1)); fi
}
code()  { curl -s -o /dev/null -w "%{http_code}" "$@"; }
login() { curl -s -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$1\",\"password\":\"$2\"}"; }

command -v jq >/dev/null || { echo "jq is required: sudo apt install jq"; exit 1; }

# ---- cleanup of test admins (runs on every exit, also after failures / Ctrl+C) ----
# Talks to the Postgres container directly, so no docker-compose file is needed.
DB_SERVICE="${DB_SERVICE:-db_dev}"      # part of the DB container name
DB_CONTAINER="${DB_CONTAINER:-}"        # or set the exact container name

cleanup() {
  local rc=$?
  echo "== cleanup =="
  local c="$DB_CONTAINER"
  [ -z "$c" ] && c=$(docker ps --format '{{.Names}}' 2>/dev/null | grep -F "$DB_SERVICE" | head -n1)
  if [ -z "$c" ]; then
    echo "skipped: DB container not found (set DB_CONTAINER=<name from 'docker ps'>)"
    exit $rc
  fi
  # user/db come from the Postgres container's own env unless overridden
  local u="${DB_USER:-$(docker exec "$c" printenv POSTGRES_USER 2>/dev/null)}"
  local d="${DB_DATABASE:-$(docker exec "$c" printenv POSTGRES_DB 2>/dev/null)}"
  d="${d:-$u}"
  if docker exec -i "$c" psql -U "$u" -d "$d" -tAc \
      "DELETE FROM admins WHERE email LIKE 'test-%@example.com';" >/dev/null; then
    echo "test admins removed (container: $c)"
  else
    echo "cleanup failed (container: $c, user: $u, db: $d)"
  fi
  exit $rc
}
trap cleanup EXIT

echo "== auth =="
TOKEN=$(login "$EMAIL" "$PASSWORD" | jq -r '.access_token // empty')
if [ -z "$TOKEN" ]; then
  echo "login failed, aborting. Response:"
  curl -i -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}"
  exit 1
fi
AUTH="Authorization: Bearer $TOKEN"

check "me with token"    200 "$(code "$API/me" -H "$AUTH")"
check "me without token" 401 "$(code "$API/me")"
check "wrong password"   401 "$(code -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\"}")"

echo "== no token on admin routes =="
check "list without token"     401 "$(code "$API")"
check "create without token"   401 "$(code -X POST "$API" -H "$H_JSON" -d '{"email":"x@example.com","password":"Another123!"}')"
check "password without token" 401 "$(code -X PATCH "$API/me/password" -H "$H_JSON" -d '{"currentPassword":"a","newPassword":"bbbbbbbb"}')"

echo "== list + create =="
check "list admins"       200 "$(code "$API" -H "$AUTH")"
check "create admin"      201 "$(code -X POST "$API" -H "$AUTH" -H "$H_JSON" -d "{\"email\":\"$NEW_EMAIL\",\"password\":\"$NEW_PASS\",\"name\":\"Test\"}")"
check "create duplicate"  409 "$(code -X POST "$API" -H "$AUTH" -H "$H_JSON" -d "{\"email\":\"$NEW_EMAIL\",\"password\":\"$NEW_PASS\"}")"
check "create short pass" 400 "$(code -X POST "$API" -H "$AUTH" -H "$H_JSON" -d "{\"email\":\"short-$NEW_EMAIL\",\"password\":\"abc\"}")"

echo "== new admin logs in, changes password =="
RES=$(login "$NEW_EMAIL" "$NEW_PASS")
NEW_TOKEN=$(echo "$RES" | jq -r '.access_token // empty')
NEW_ID=$(echo "$RES" | jq -r '.admin.id // empty')
if [ -z "$NEW_TOKEN" ]; then echo "FAIL  new admin login: $RES"; exit 1; fi
echo "PASS  new admin login"
NAUTH="Authorization: Bearer $NEW_TOKEN"

check "wrong current password" 400 "$(code -X PATCH "$API/me/password" -H "$NAUTH" -H "$H_JSON" -d "{\"currentPassword\":\"nope-nope\",\"newPassword\":\"$NEW_PASS2\"}")"
check "same new password"      400 "$(code -X PATCH "$API/me/password" -H "$NAUTH" -H "$H_JSON" -d "{\"currentPassword\":\"$NEW_PASS\",\"newPassword\":\"$NEW_PASS\"}")"
check "change password"        200 "$(code -X PATCH "$API/me/password" -H "$NAUTH" -H "$H_JSON" -d "{\"currentPassword\":\"$NEW_PASS\",\"newPassword\":\"$NEW_PASS2\"}")"
check "old password rejected"  401 "$(code -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$NEW_EMAIL\",\"password\":\"$NEW_PASS\"}")"
check "new password works"     201 "$(code -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$NEW_EMAIL\",\"password\":\"$NEW_PASS2\"}")"

echo "== deactivate =="
MY_ID=$(curl -s "$API/me" -H "$AUTH" | jq -r '.id // empty')
check "deactivate self"        400 "$(code -X PATCH "$API/$MY_ID/active" -H "$AUTH" -H "$H_JSON" -d '{"isActive":false}')"
check "bad uuid"               400 "$(code -X PATCH "$API/not-a-uuid/active" -H "$AUTH" -H "$H_JSON" -d '{"isActive":false}')"
check "deactivate test admin"  200 "$(code -X PATCH "$API/$NEW_ID/active" -H "$AUTH" -H "$H_JSON" -d '{"isActive":false}')"
check "old token now rejected" 401 "$(code "$API/me" -H "$NAUTH")"
check "login when inactive"    401 "$(code -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$NEW_EMAIL\",\"password\":\"$NEW_PASS2\"}")"

echo "== delete =="
check "delete without token" 401 "$(code -X DELETE "$API/$NEW_ID")"
check "delete self"          400 "$(code -X DELETE "$API/$MY_ID" -H "$AUTH")"
check "delete bad uuid"      400 "$(code -X DELETE "$API/not-a-uuid" -H "$AUTH")"
check "delete test admin"    200 "$(code -X DELETE "$API/$NEW_ID" -H "$AUTH")"
check "delete again"         404 "$(code -X DELETE "$API/$NEW_ID" -H "$AUTH")"

echo
if [ "$FAILS" -eq 0 ]; then echo "ALL TESTS PASSED"; else echo "$FAILS TEST(S) FAILED"; exit 1; fi
