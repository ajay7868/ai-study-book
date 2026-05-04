#!/usr/bin/env bash
# Post-deploy smoke checks. Usage:
#   API_BASE=https://api.example.com FRONTEND_URL=https://www.example.com ./scripts/smoke-check.sh
set -euo pipefail

API_BASE="${API_BASE:-}"
FRONTEND_URL="${FRONTEND_URL:-}"

if [[ -z "$API_BASE" ]]; then
  echo "ERROR: Set API_BASE (e.g. https://api.example.com)" >&2
  exit 1
fi

# Normalize: accept with or without /api suffix
if [[ "$API_BASE" == */api ]]; then
  HEALTH_URL="${API_BASE}/health"
else
  HEALTH_URL="${API_BASE}/api/health"
fi

echo "==> GET $HEALTH_URL"
code="$(curl -sS -o /tmp/smoke-health.json -w '%{http_code}' "$HEALTH_URL" || true)"
if [[ "$code" != "200" ]]; then
  echo "ERROR: Expected HTTP 200 from health, got $code" >&2
  cat /tmp/smoke-health.json 2>/dev/null || true
  exit 1
fi
grep -q '"success":true' /tmp/smoke-health.json || { echo "ERROR: health body missing success:true" >&2; cat /tmp/smoke-health.json; exit 1; }
echo "OK: API health"

if [[ -n "$FRONTEND_URL" ]]; then
  echo "==> GET $FRONTEND_URL"
  fcode="$(curl -sS -o /dev/null -w '%{http_code}' "$FRONTEND_URL" || true)"
  if [[ "$fcode" != "200" ]]; then
    echo "WARN: Frontend returned HTTP $fcode (check Nginx config, DNS, and TLS)" >&2
  else
    echo "OK: Frontend HTTP 200"
  fi
fi

echo "Smoke check finished."
