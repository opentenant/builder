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
HOST_JWT=$TOKEN
HOST_EMAIL=$E2E_EMAIL
ok "users ready: host=${HOST_EMAIL} tenant=${TENANT_EMAIL}"

# ── 2. host API key, then host-only configuration ──────────────────────
export JWT="$HOST_JWT"
# APIKEY=$(call_api POST "/apikey" '{"roles":["admin"], "expiration":999999999999}' | jget '.apikey')
# [[ -n "$APIKEY" ]] || fail "no API key returned for the host"
# export APIKEY

# log "▶  configuring whitelist, tenant permissions and hosts"
# HOSTS_NOW=$(call_api_k8s GET "/conf/hosts" | jq -c '.hostEmails // []')
# call_api_k8s POST "/conf/hosts" "$(jq -nc --argjson e "$HOSTS_NOW" --arg h "$HOST_EMAIL" '{hostEmails: ($e + [$h] | unique)}')" >/dev/null
# call_api_k8s POST "/conf/charts" "$(jq -nc --arg c "$CHART_OCI" '{whitelist: [$c]}')" >/dev/null
# # the builder asks for an "admin" key for every user, so tenants must be allowed to hold that role
# call_api_k8s POST "/conf/settings" '{"tenantPermissions":["admin"]}' >/dev/null
# ok "host configured (whitelist: ${CHART_OCI})"

# # ── 3. a shared cluster for the tenant (reuse it on re-runs) ───────────
# KUBECONFIG_FILE="$OUT_DIR/kubeconfig.yaml"
# kind get kubeconfig --name "$KIND_CLUSTER" > "$KUBECONFIG_FILE"
# CID=$(call_api_k8s GET "/k8s/clusters" | jq -r --arg n "$SHARED_NAME" '[.[] | select(.name == $n)][0].id // empty')
# if [[ -z "$CID" ]]; then
#   CLUSTER_JSON=$(call_api_k8s POST "/k8s/clusters" "$(jq -nc --arg n "$SHARED_NAME" --rawfile kc "$KUBECONFIG_FILE" '{name:$n, kubeconfig:$kc, shared:true}')")
#   CID=$(echo "$CLUSTER_JSON" | jget '.id')
#   [[ "$(echo "$CLUSTER_JSON" | jget '.valid')" == "true" ]] || fail "shared cluster registered but invalid: $CLUSTER_JSON"
# fi
# [[ -n "$CID" ]] || fail "no shared cluster id"
# ok "shared cluster ${SHARED_NAME} (${CID})"

# # ── 4. ESO, CoreDNS and ingress on that cluster (skipped when already ready) ──
# STATUS=$(call_api_k8s GET "/k8s/clusters/$CID/eso/status?namespace=${ESO_NAMESPACE}&storeName=${STORE_NAME}")
# if [[ "$(echo "$STATUS" | jget '.ready')" != "true" || "$(echo "$STATUS" | jget '.storeReady')" != "true" ]]; then
#   log "installing ESO"
#   call_api_k8s POST "/k8s/clusters/$CID/eso/install" "$(jq -nc --arg ns "$ESO_NAMESPACE" --arg v "$ESO_VERSION" --arg s "$STORE_NAME" '{namespace:$ns, version:$v, storeName:$s}')" >/dev/null
# fi
# [[ "$(call_api_k8s GET "/k8s/clusters/$CID/dns/status" | jget '.ready')" == "true" ]] \
#   || call_api_k8s POST "/k8s/clusters/$CID/dns/install" '{}' >/dev/null
# if [[ "$(call_api_k8s GET "/k8s/clusters/$CID/ingress/status" | jget '.ready')" != "true" ]]; then
#   log "installing ingress"
#   call_api_k8s POST "/k8s/clusters/$CID/ingress/install" "$(jq -nc --arg a "${SUPABASE_FQDN}-${SUPABASE_FQDN}" '{serviceType:"LoadBalancer", metallb:{addresses:[$a]}}')" >/dev/null
# fi
# LB=""
# for _ in $(seq 1 60); do
#   LB=$(call_api_k8s GET "/k8s/clusters/$CID/ingress/status" | jq -r '.loadBalancerIP // .loadBalancerHost // empty')
#   [[ -n "$LB" ]] && break; sleep 2
# done
# [[ -n "$LB" ]] || fail "ingress never got a load balancer address"
# ok "ESO, CoreDNS and ingress ready (ingress at ${LB})"

# ── 5. start the UI against the platform (same origin through the vite proxy, so no CORS) ──
[[ -d "$UI_DIR" ]] || fail "UI_DIR '$UI_DIR' not found (set UI_DIR to the builder project)"
[[ -d "$UI_DIR/node_modules" ]] || (cd "$UI_DIR" && npm ci --no-audit --no-fund)
UI_LOG="${UI_LOG:-/tmp/ui-dev.log}"
(cd "$UI_DIR" && \
  VITE_PLATFORM_URL=/api PLATFORM_TARGET="$PLATFORM_URL" \
  VITE_SUPABASE_URL="$SUPABASE_URL" VITE_SUPABASE_ANON_KEY="$SUPABASE_ANON_KEY" \
  npx vite --host 127.0.0.1 --port "$UI_PORT" --strictPort > "$UI_LOG" 2>&1) &
UI_PID=$!
trap 'kill $UI_PID 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do curl -sf -o /dev/null "http://127.0.0.1:${UI_PORT}/" && break; sleep 1; done
curl -sf -o /dev/null "http://127.0.0.1:${UI_PORT}/" || { tail -40 "$UI_LOG" >&2; fail "UI dev server did not start"; }
ok "UI up on :${UI_PORT}"

# ── 6. run the browser tests ───────────────────────────────────────────
export UI_URL="http://127.0.0.1:${UI_PORT}"
export E2E_HOST_EMAIL="$HOST_EMAIL" E2E_TENANT_EMAIL="$TENANT_EMAIL"
export E2E_SHARED_CLUSTER="$SHARED_NAME" E2E_KUBECONFIG_PATH="$KUBECONFIG_FILE"
export E2E_CHART_OCI="$CHART_OCI" E2E_CHART_NAME="$CHART_NAME"
export E2E_TENANT_FQDN="${E2E_TENANT_FQDN:-${CHART_NAME}.${SUPABASE_FQDN}.nip.io}"
export KUBE_CONTEXT="kind-${KIND_CLUSTER}"
export E2E_NAMESPACE="${NAMESPACE_PREFIX:-opentenant-}${CHART_NAME}"

cd "$SCRIPT_DIR/ui"
[[ -d node_modules ]] || npm ci --no-audit --no-fund
npx playwright install chromium >/dev/null
if ! npx playwright test; then
  echo "--- UI dev server log ---" >&2; tail -40 "$UI_LOG" >&2
  fail "ui e2e failed (report: e2e/ui/playwright-report)"
fi
ok "ui e2e passed"
