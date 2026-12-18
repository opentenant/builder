# OpenTenant builder (TypeScript)

React + Three.js front end for the OpenTenant Platform, typed against the published `opentenant-platform` SDK.
Hosts manage clusters, DNS, ingress, ESO and the chart whitelist. Tenants deploy whitelisted charts to clusters shared with them and bind their own domains.

    npm install
    npm run dev          # demo modes work with no env vars
    npm run typecheck
    npm run build

## Modes
Tenant demo, Host demo (in-memory platform in `src/mockSdk.ts`), Sandbox (original offline sample), and Live (needs `.env`, see `.env.example`).

## Auth
- Reads send the Supabase JWT.
- Writes (POST, PUT, DELETE) also send an API key. The app creates it itself: `POST {VITE_PLATFORM_URL}/apikey` with `Authorization: Bearer <jwt>`, reads `apikey` from the response, keeps it in `sessionStorage` for the tab, and sends it in `VITE_API_KEY_HEADER`. On a 401 it mints a new key and repeats the write once. Signing out clears it.
- The host/tenant role in the UI only changes what is shown. The server enforces it when the key is created.

## Layout
- `src/platform.ts` env, Supabase, API key minting, real SDK wiring (`liveApis`) and the adapter (`createPlatformApi`)
- `src/mockSdk.ts` typed in-memory platform for the demos
- `src/shared.ts` data, types, helpers
- `src/OpenTenantBuilder.tsx` the builder; `src/components/` scene (`3d.tsx`), panels (`dns.tsx`), small parts (`ui.tsx`), styles (`css.ts`), `SignIn.tsx`
