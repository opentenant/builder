#!/bin/bash
set -e
export SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "${SCRIPT_DIR}/helpers.sh"

: "${PLATFORM_URL:?PLATFORM_URL not set}"
: "${JWT:?JWT not set (run e2e/get-jwt.sh or export a real JWT)}"
: "${VAULT_URL:?VAULT_URL not set}"
: "${VAULT_TOKEN:?VAULT_TOKEN not set}"

export KUBECONFIG_PATH="${KUBECONFIG_PATH:-$HOME/.kube/config}"
KIND_CLUSTER="${KIND_CLUSTER:-opentenant-e2e}"
NAMESPACE_PREFIX="${NAMESPACE_PREFIX:-opentenant-}"
K8S_CONTEXT="kind-${KIND_CLUSTER}"
PROJECT_ID="${PROJECT_ID:-e2e-proj-$(date +%s)}"
MOUNT="${TENANT_MOUNT:-secret}"
PREFIX="${TENANT_PREFIX:-tenants}"
CHART_SOURCE="${CHART_SOURCE:-./hello-world}"

vault_cmd() { VAULT_ADDR="$VAULT_ADDR" VAULT_TOKEN="$VAULT_TOKEN" vault "$@"; }
echo $(kubectl cluster-info --context "kind-${KIND_CLUSTER}")
# Derive the platform userId from the JWT so Vault paths match.
USER_ID=$(echo "$JWT" | cut -d. -f2 \
  | tr '_-' '/+' \
  | awk '{l=length($0)%4; if(l==2)$0=$0"=="; else if(l==3)$0=$0"="; print}' \
  | base64 -d 2>/dev/null \
  | jq -r '.sub // empty')
[[ -n "$USER_ID" ]] || fail "could not extract sub (userId) from JWT"
ok "userId=${USER_ID}"

# ---- 0. Create API Key for k8s ----
APIKEY_BODY='{"roles":["admin"], "expiration":999999999999}'
APIKEY_JSON=$(call_api POST "/apikey" "$APIKEY_BODY")
export APIKEY=$(echo "$APIKEY_JSON" | jget '.apikey')
echo "apikey: ${APIKEY}"