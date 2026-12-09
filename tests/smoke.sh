#!/usr/bin/env bash
# StudentSync API — cURL smoke test.
# Exercises the core endpoints (GET + POST/PATCH/DELETE) and some 4xx cases.
# Exits non-zero on the first failure.
#
# Environment variables:
#   BASE_URL        API base URL                   (default http://localhost:3001)
#   AUTH            x-api-key value (API_KEY)      (default local-dev-key)
#   SMOKE_EMAIL     student login for the test     (default: seeded demo account)
#   SMOKE_PASSWORD  password for SMOKE_EMAIL       (default: seeded demo password)
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3001}"
AUTH="${AUTH:-local-dev-key}"
SMOKE_EMAIL="${SMOKE_EMAIL:-maya.johnson@example.com}"
SMOKE_PASSWORD="${SMOKE_PASSWORD:-StudentSync123!}"

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
BODY="$TMP/body.json"
TOKEN=""
PASSED=0

pass() { echo "✓ $1"; PASSED=$((PASSED + 1)); }
fail() { echo "✗ $1"; [[ -s "$BODY" ]] && { echo "  response: $(head -c 500 "$BODY")"; }; exit 1; }

# request METHOD PATH [JSON_BODY] -> sets $code, response saved in $BODY
request() {
  local method="$1" path="$2" data="${3:-}"
  local args=(-s -o "$BODY" -w "%{http_code}" -X "$method" -H "x-api-key: $AUTH")
  [[ -n "$TOKEN" ]] && args+=(-H "Authorization: Bearer $TOKEN")
  [[ -n "$data" ]] && args+=(-H "Content-Type: application/json" -d "$data")
  code=$(curl "${args[@]}" "$BASE_URL$path") || code="000"
}

# expect STATUS LABEL
expect() { [[ "$code" == "$1" ]] && pass "$2 -> $code" || fail "$2 -> expected $1, got $code"; }

# json PYTHON_EXPR -> evaluates against the last response as `d`
json() { python3 -c "import json,sys; d=json.load(open('$BODY')); print($1)"; }

iso() { python3 -c "import datetime as t; print((t.datetime.now(t.timezone.utc)+t.timedelta(hours=$1)).replace(microsecond=0).isoformat())"; }

# --- Health and auth -------------------------------------------------------
request GET /api/health;                              expect 200 "GET /api/health"
request GET /api/assignments;                         expect 401 "GET /api/assignments without login"
request POST /api/auth/login '{"email":"not-an-email","password":"x"}'
expect 400 "POST /api/auth/login invalid email"
request POST /api/auth/login "{\"email\":\"$SMOKE_EMAIL\",\"password\":\"wrong-password\"}"
expect 401 "POST /api/auth/login wrong password"
request POST /api/auth/login "{\"email\":\"$SMOKE_EMAIL\",\"password\":\"$SMOKE_PASSWORD\"}"
expect 200 "POST /api/auth/login"
TOKEN="$(json "d['access_token']")"
request GET /api/auth/me;                             expect 200 "GET /api/auth/me"
request POST /api/auth/register '{"email":"smoke-nospecial@example.com","password":"abcdef1"}'
expect 400 "POST /api/auth/register password without special character"

# --- Reads -----------------------------------------------------------------
request GET /api/courses;                             expect 200 "GET /api/courses"
COURSE_ID="$(json "d[0]['course_id'] if d else ''")"
[[ "$(json "all('description' in c for c in d)")" == "True" ]] \
  && pass "courses include materials description" || fail "courses missing description"
request POST /api/courses '{"course_name":"Smoke 101","color":"#123ABC","description":"Smoke textbook"}'
expect 201 "POST /api/courses with description"
SMOKE_COURSE_ID="$(json "d['course_id']")"
[[ "$(json "d['description']")" == "Smoke textbook" ]] && pass "course description saved" || fail "course description not saved"
request PATCH "/api/courses/$SMOKE_COURSE_ID" '{"description":"Updated notes"}'
expect 200 "PATCH /api/courses/:id"
request PATCH "/api/courses/$SMOKE_COURSE_ID" '{"color":"blue"}'
expect 400 "PATCH /api/courses/:id invalid color"
request GET "/api/assignments?status=open";           expect 200 "GET /api/assignments?status=open"
[[ "$(json "all(d[i]['priority'] >= d[i+1]['priority'] for i in range(len(d)-1))")" == "True" ]] \
  && pass "open assignments ordered by priority (high first)" || fail "open assignments not ordered by priority"
request GET "/api/assignments?status=completed";      expect 200 "GET /api/assignments?status=completed"
request GET "/api/assignments?status=bogus";          expect 400 "GET /api/assignments?status=bogus"
request GET /api/events;                              expect 200 "GET /api/events"
request GET /api/reminders;                           expect 200 "GET /api/reminders"

# --- Assignment write flow -------------------------------------------------
request POST /api/assignments "{\"title\":\"Smoke test\",\"due_at\":\"$(iso 72)\",\"priority\":5}"
expect 400 "POST /api/assignments priority 5"
request POST /api/assignments "{\"title\":\"\",\"due_at\":\"$(iso 72)\",\"priority\":2}"
expect 400 "POST /api/assignments blank title"
request POST /api/assignments "{\"title\":\"Smoke test assignment\",\"course_id\":\"$COURSE_ID\",\"due_at\":\"$(iso 72)\",\"priority\":3,\"description\":\"Created by tests/smoke.sh\"}"
expect 201 "POST /api/assignments"
ASSIGNMENT_ID="$(json "d['assignment_id']")"
[[ "$(json "any(r['reminder_type']=='automatic_24h' and r['status']=='pending' for r in d['reminder'])")" == "True" ]] \
  && pass "automatic 24-hour reminder scheduled" || fail "automatic 24-hour reminder missing"

request GET "/api/assignments/$ASSIGNMENT_ID";        expect 200 "GET /api/assignments/:id"
request GET "/api/assignments/not-a-uuid";            expect 400 "GET /api/assignments/not-a-uuid"
request GET "/api/assignments/00000000-0000-4000-8000-000000000000"
expect 404 "GET /api/assignments/:id unknown"
request PATCH "/api/assignments/$ASSIGNMENT_ID" '{"priority":1}'
expect 200 "PATCH /api/assignments/:id"
[[ "$(json "d['marked_for_review']")" == "False" ]] && pass "marked_for_review defaults to false" || fail "marked_for_review default wrong"
request PATCH "/api/assignments/$ASSIGNMENT_ID" '{"marked_for_review":true}'
expect 400 "PATCH open assignment marked_for_review"
request POST "/api/assignments/$ASSIGNMENT_ID/reminders" "{\"scheduled_at\":\"$(iso 24)\"}"
expect 201 "POST /api/assignments/:id/reminders"
REMINDER_ID="$(json "d['reminder_id']")"
request PATCH "/api/reminders/$REMINDER_ID" "{\"scheduled_at\":\"$(iso 100)\"}"
expect 400 "PATCH /api/reminders/:id after due date"
request PATCH "/api/reminders/$REMINDER_ID" "{\"scheduled_at\":\"$(iso 30)\"}"
expect 200 "PATCH /api/reminders/:id"
request POST "/api/assignments/$ASSIGNMENT_ID/complete" '{"completion_notes":"Smoke test notes"}'
expect 200 "POST /api/assignments/:id/complete"
[[ "$(json "all(r['status']!='pending' for r in d['reminder'])")" == "True" ]] \
  && pass "pending reminders cancelled on completion" || fail "pending reminders not cancelled"
request POST "/api/assignments/$ASSIGNMENT_ID/complete" '{}'
expect 409 "POST /api/assignments/:id/complete twice"
request PATCH "/api/assignments/$ASSIGNMENT_ID" '{"marked_for_review":true}'
expect 200 "PATCH completed assignment marked_for_review"
[[ "$(json "d['marked_for_review']")" == "True" ]] && pass "review flag saved" || fail "review flag not saved"

# --- Event write flow and conflict check -----------------------------------
START="$(iso 300)"; END="$(iso 301)"
request POST /api/events "{\"title\":\"Smoke test event\",\"event_type\":\"personal_appointment\",\"start_at\":\"$END\",\"end_at\":\"$START\"}"
expect 400 "POST /api/events end before start"
request POST /api/events "{\"title\":\"Smoke test event\",\"event_type\":\"personal_appointment\",\"start_at\":\"$START\",\"end_at\":\"$END\",\"color\":\"#0EA5E9\"}"
expect 201 "POST /api/events"
EVENT_ID="$(json "d['event_id']")"
request POST /api/events/check-conflicts "{\"start_at\":\"$START\",\"end_at\":\"$END\"}"
expect 200 "POST /api/events/check-conflicts"
[[ "$(json "any(c['event_id']=='$EVENT_ID' for c in d['conflicts'])")" == "True" ]] \
  && pass "overlapping event reported as conflict" || fail "overlap not detected"
request GET "/api/events/$EVENT_ID";                  expect 200 "GET /api/events/:id"
request PATCH "/api/events/$EVENT_ID" '{"recurrence_rule":"FREQ=WEEKLY"}'
expect 200 "PATCH /api/events/:id"
request PATCH "/api/events/$EVENT_ID" '{"recurrence_rule":"FREQ=MONTHLY"}'
expect 200 "PATCH /api/events/:id monthly repeat"
request PATCH "/api/events/$EVENT_ID" '{"recurrence_rule":"FREQ=YEARLY"}'
expect 400 "PATCH /api/events/:id unsupported repeat"

# --- Cleanup ---------------------------------------------------------------
request DELETE "/api/events/$EVENT_ID";               expect 204 "DELETE /api/events/:id"
request DELETE "/api/assignments/$ASSIGNMENT_ID";     expect 204 "DELETE /api/assignments/:id"
request GET "/api/assignments/$ASSIGNMENT_ID";        expect 404 "GET deleted assignment"
request DELETE "/api/courses/$SMOKE_COURSE_ID";       expect 204 "DELETE /api/courses/:id"
request POST /api/auth/logout;                        expect 204 "POST /api/auth/logout"

echo "All $PASSED checks passed against $BASE_URL"
