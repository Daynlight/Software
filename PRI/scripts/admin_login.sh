#!/usr/bin/env bash
set -uo pipefail

API="${API:-http://localhost:3000/admin}"
ACADEMIC_API="${ACADEMIC_API:-http://localhost:3000/academic-years}"
EMAIL="${ADMIN_EMAIL:-admin@example.com}"
PASSWORD="${ADMIN_PASSWORD:-ChangeMe123!}"

# unique email & year per run so create tests never hit stale conflicts
NEW_EMAIL="test-$(date +%s)@example.com"
NEW_PASS="Another123!"
NEW_PASS2="Changed123!"
TEST_YEAR="2099-$(date +%s)"
ENCODED_YEAR="$TEST_YEAR"

FAILS=0
H_JSON="Content-Type: application/json"

check() { # check <name> <expected> <actual>
  if [ "$2" = "$3" ]; then
    echo "PASS  $1 ($3)"
  else
    echo "FAIL  $1 (expected $2, got $3)"
    FAILS=$((FAILS+1))
  fi
}

check_res() { # check_res <name> <expected> <method> <url> [curl args...]
  local name="$1" expected="$2" method="$3" url="$4"
  shift 4
  local body_file status
  body_file=$(mktemp)
  status=$(curl -s -o "$body_file" -w "%{http_code}" -X "$method" "$url" "$@")
  if [ "$expected" = "$status" ]; then
    echo "PASS  $name ($status)"
  else
    echo "FAIL  $name (expected $expected, got $status)"
    if [ -s "$body_file" ]; then
      echo "  response: $(cat "$body_file")"
    fi
    FAILS=$((FAILS+1))
  fi
  rm -f "$body_file"
}

code()  { curl -s -o /dev/null -w "%{http_code}" "$@"; }
login() { curl -s -X POST "$API/auth/login" -H "$H_JSON" -d "{\"email\":\"$1\",\"password\":\"$2\"}"; }

command -v jq >/dev/null || { echo "jq is required: sudo apt install jq"; exit 1; }

# ---- cleanup of test data (runs before tests and on every exit / Ctrl+C) ----
# Talks to the Postgres container directly, so no docker-compose file is needed.
DB_SERVICE="${DB_SERVICE:-db_dev}"      # part of the DB container name
DB_CONTAINER="${DB_CONTAINER:-}"        # or set the exact container name

run_db_cleanup() {
  local phase="$1"
  local c="$DB_CONTAINER"
  [ -z "$c" ] && c=$(docker ps --format '{{.Names}}' 2>/dev/null | grep -F "$DB_SERVICE" | head -n1)
  if [ -z "$c" ]; then
    echo "$phase: skipped: DB container not found (set DB_CONTAINER=<name from 'docker ps'>)"
    return 0
  fi
  # user/db come from the Postgres container's own env unless overridden
  local u="${DB_USER:-$(docker exec "$c" printenv POSTGRES_USER 2>/dev/null)}"
  local d="${DB_DATABASE:-$(docker exec "$c" printenv POSTGRES_DB 2>/dev/null)}"
  d="${d:-$u}"
  if docker exec -i "$c" psql -U "$u" -d "$d" -tAc \
      "DELETE FROM admins WHERE email LIKE 'test-%@example.com'; DELETE FROM academic_years WHERE year LIKE '2099-%';" >/dev/null; then
    echo "$phase: test data removed (container: $c)"
  else
    echo "$phase: failed (container: $c, user: $u, db: $d)"
  fi
}

cleanup() {
  local rc=$?
  echo "== cleanup =="
  run_db_cleanup "cleanup"
  exit $rc
}
trap cleanup EXIT

echo "== pre-cleanup =="
run_db_cleanup "pre-cleanup"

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

CREATE_YEAR_PAYLOAD=$(cat <<EOF
{
  "year": "$TEST_YEAR",
  "min_users_in_group": 2,
  "max_users_in_group": 5,
  "group_creation_starts_at": "2099-09-01T00:00:00.000Z",
  "project_starts_at": "2099-10-01T00:00:00.000Z",
  "defense_registration_starts_at": "2100-04-01T00:00:00.000Z",
  "defense_starts_at": "2100-05-01T00:00:00.000Z",
  "ends_at": "2100-09-30T23:59:59.000Z",
  "is_active": false
}
EOF
)

CREATE_YEAR_WITH_CREDS=$(jq -c --arg e "$EMAIL" --arg p "$PASSWORD" '. + {email: $e, password: $p}' <<< "$CREATE_YEAR_PAYLOAD")
CREATE_YEAR_WRONG_PASS=$(jq -c --arg e "$EMAIL" '. + {email: $e, password: "wrong-password"}' <<< "$CREATE_YEAR_PAYLOAD")

echo "== academic years (local guard on POST/PATCH, public GET) =="
check_res "create year without creds" 401 POST  "$ACADEMIC_API" -H "$H_JSON" -d "$CREATE_YEAR_PAYLOAD"
check_res "create year wrong pass"    401 POST  "$ACADEMIC_API" -H "$H_JSON" -d "$CREATE_YEAR_WRONG_PASS"
check_res "create academic year"      201 POST  "$ACADEMIC_API" -H "$H_JSON" -d "$CREATE_YEAR_WITH_CREDS"
check_res "create duplicate year"     409 POST  "$ACADEMIC_API" -H "$H_JSON" -d "$CREATE_YEAR_WITH_CREDS"
check_res "get academic year"         200 GET   "$ACADEMIC_API/$ENCODED_YEAR"
check_res "get missing year"          404 GET   "$ACADEMIC_API/1900-1901"
check_res "patch year without creds"  401 PATCH "$ACADEMIC_API/$ENCODED_YEAR" -H "$H_JSON" -d '{"is_active":true}'
check_res "patch year wrong pass"     401 PATCH "$ACADEMIC_API/$ENCODED_YEAR" -H "$H_JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"wrong-password\",\"is_active\":true}"
check_res "patch academic year"       200 PATCH "$ACADEMIC_API/$ENCODED_YEAR" -H "$H_JSON" -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\",\"is_active\":true}"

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
