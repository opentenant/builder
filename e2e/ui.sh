#!/usr/bin/env bash
# e2e/ui.sh — browser e2e (Playwright) for the builder UI, host and tenant flows, against the real platform.
# Runs after tenant.sh/dns.sh in the same job, so kind, Vault, ESO and the ingress already exist.
# Requires: PLATFORM_URL SUPABASE_URL SUPABASE_ANON_KEY SUPABASE_SERVICE_KEY SUPABASE_FQDN
# Optional: UI_DIR (default ../ui), UI_PORT, KIND_CLUSTER, E2E_CHART_OCI, SKIP_UI_E2E=1
set -euo pipefail
SCRIPT_DIR="${SCRIPT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
source "${SCRIPT_DIR}/helpers.sh"

[[ "${SKIP_UI_E2E:-0}" == "1" ]] && { log "SKIP_UI_E2E=1, skipping ui e2e"; exit 0; }
: "${PLATFORM_URL:?}" "${SUPABASE_URL:?}" "${SUPABASE_ANON_KEY:?}" "${SUPABASE_SERVICE_KEY:?}" "${SUPABASE_FQDN:?}"
command -v kind >/dev/null && command -v kubectl >/dev/null && command -v jq >/dev/null || fail "kind, kubectl and jq are required"

ROOT="$(cd "$SCRIPT_DIR" && pwd)"
UI_DIR="${ROOT}"
UI_PORT="${UI_PORT:-5173}"
KIND_CLUSTER="${KIND_CLUSTER:-opentenant-e2e}"
HOST_EMAIL="${ADMIN_EMAIL:-e2e@opentenant.test}"
TENANT_EMAIL="${E2E_TENANT_EMAIL:-tenant@opentenant.org}"
export E2E_PASSWORD="${E2E_PASSWORD:-e2e-password-do-not-use-in-prod}"
CHART_OCI="${E2E_CHART_OCI:-oci://registry-1.docker.io/bitnamicharts/redis}"
CHART_NAME="${CHART_OCI##*/}"
SHARED_NAME="${KIND_CLUSTER:-ui-e2e-shared}"
ESO_NAMESPACE="${ESO_NAMESPACE:-external-secrets}"
ESO_VERSION="${ESO_VERSION:-0.18.2}"
STORE_NAME="${CLUSTER_SECRET_STORE_NAME:-vault-backend}"
OUT_DIR="${E2E_OUT_DIR:-/tmp/ui-e2e}"; mkdir -p "$OUT_DIR"

# ── 1. users: a host (ADMIN_EMAIL) and a tenant ────────────────────────
log "▶  ensuring host and tenant users"
HOST_JWT=$JWT
HOST_EMAIL=$E2E_EMAIL
ok "users ready: host=${HOST_EMAIL} tenant=${TENANT_EMAIL}"

export VITE_PLATFORM_URL=http://${SUPABASE_FQDN}:7001 
export PLATFORM_TARGET=https://artifacthub.io/api 
export VITE_SUPABASE_URL="$SUPABASE_URL" 
export VITE_SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" 

yarn
npx vite --host 0.0.0.0 --port "$UI_PORT" &
sleep 10
# ── 6. run the browser tests ───────────────────────────────────────────
export UI_URL="http://${SUPABASE_FQDN}:${UI_PORT}"
export E2E_HOST_EMAIL="$HOST_EMAIL" 
export E2E_TENANT_EMAIL="$TENANT_EMAIL"
export E2E_SHARED_CLUSTER="$SHARED_NAME"
export E2E_CHART_OCI="$CHART_OCI" 
export E2E_CHART_NAME="$CHART_NAME"
export E2E_TENANT_FQDN="${E2E_TENANT_FQDN:-${CHART_NAME}.${SUPABASE_FQDN}.nip.io}"
export KUBE_CONTEXT="kind-${KIND_CLUSTER}"
export E2E_NAMESPACE="${NAMESPACE_PREFIX:-opentenant-}${CHART_NAME}"
export KUBECONFIG_PATH="${KUBECONFIG_PATH:-$HOME/.kube/config}"


EMAIL="${E2E_EMAIL:-e2e@opentenant.test}"
PASSWORD="${E2E_PASSWORD:-e2e-password-do-not-use-in-prod}"

# Create user if missing (idempotent — Supabase returns 422 on duplicate).
curl -sS -o /dev/null -X POST "${SUPABASE_URL}/auth/v1/admin/users" \
  -H "apikey: ${SUPABASE_SERVICE_KEY}" \
  -H "Authorization: Bearer ${SUPABASE_SERVICE_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${E2E_TENANT_EMAIL}\",\"password\":\"${PASSWORD}\",\"email_confirm\":true}" \
  || true

# Sign in.
export TENANT_TOKEN=$(curl -sS -X POST "${SUPABASE_URL}/auth/v1/token?grant_type=password" \
  -H "apikey: ${SUPABASE_ANON_KEY}" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${E2E_TENANT_EMAIL}\",\"password\":\"${PASSWORD}\"}" \
  | jq -r '.access_token // empty')


npx playwright install --with-deps
npx playwright test
ok "ui e2e passed"
