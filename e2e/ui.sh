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
CHART_OCI="${E2E_CHART_OCI:-oci://registry-1.docker.io/bitnamicharts/nginx}"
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

VITE_PLATFORM_URL=/api PLATFORM_TARGET="$PLATFORM_URL" 
VITE_SUPABASE_URL="$SUPABASE_URL" VITE_SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" 
npx vite --host 127.0.0.1 --port "$UI_PORT" --strictPort > "$UI_LOG" 2>&1 &

# ── 6. run the browser tests ───────────────────────────────────────────
export UI_URL="http://127.0.0.1:${UI_PORT}"
export E2E_HOST_EMAIL="$HOST_EMAIL" E2E_TENANT_EMAIL="$TENANT_EMAIL"
export E2E_SHARED_CLUSTER="$SHARED_NAME" E2E_KUBECONFIG_PATH="$KUBECONFIG_FILE"
export E2E_CHART_OCI="$CHART_OCI" E2E_CHART_NAME="$CHART_NAME"
export E2E_TENANT_FQDN="${E2E_TENANT_FQDN:-${CHART_NAME}.${SUPABASE_FQDN}.nip.io}"
export KUBE_CONTEXT="kind-${KIND_CLUSTER}"
export E2E_NAMESPACE="${NAMESPACE_PREFIX:-opentenant-}${CHART_NAME}"

npx playwright install chromium >/dev/null
npx playwright test
ok "ui e2e passed"
