import React, { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import OpenTenantBuilder from "./components/OpenTenantBuilder";
import SignIn from "./components/SignIn";
import {
  BASE_PATH,
  ROLE_OVERRIDE,
  clearApiKey,
  createPlatformApi,
  liveApis,
  supabase,
  type Platform,
} from "./api/platform";
import { Provider } from "react-redux";

import { store } from "./store/store";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";

const queryClient = new QueryClient();

type Mode = "tenant" | "host" | "sandbox" | "live";
const MODES: [Mode, string][] = [...([["live", "Live"]] as [Mode, string][])];
const DEMO_EMAIL = {
  tenant: "tenant@demo.dev",
  host: "host@demo.dev",
} as const;

export default function App() {
  const [mode, setMode] = useState<Mode>("live");
  const [session, setSession] = useState<Session | null | undefined>(
    undefined,
  ); /* undefined = still loading */
  const [rev, setRev] =
    useState(0); /* bump to remount after resetting the demo data */
  const live = mode === "live";

  useEffect(() => {
    if (!supabase) {
      setSession(null);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => {
      if (!s) clearApiKey();
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const email = session?.user?.email;
  const platform = useMemo<Platform | undefined>(() => {
    if (live && session)
      return {
        api: createPlatformApi(liveApis(BASE_PATH)),
        email,
        role: ROLE_OVERRIDE,
      };
    return undefined;
  }, [mode, live, session, email, ROLE_OVERRIDE]);

  let body: React.ReactNode;
  if (mode === "sandbox") body = <OpenTenantBuilder key="sandbox" />;
  else if (mode === "tenant" || mode === "host")
    body = <OpenTenantBuilder key={mode + rev} platform={platform} />;
  else if (session === undefined) body = <p className="note">Loading…</p>;
  else if (!session) body = <SignIn />;
  else body = <OpenTenantBuilder key={email} platform={platform} />;

  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <div className="shell">
          <header>
            <strong>OpenTenant</strong>
            <span className="sp" />
            <div className="seg" role="group" aria-label="Mode">
              {MODES.map(([k, t]) => (
                <button
                  type="button"
                  key={k}
                  className={mode === k ? "on" : ""}
                  onClick={() => setMode(k)}
                >
                  {t}
                </button>
              ))}
            </div>
            {(mode === "tenant" || mode === "host") && (
              <>
                <span className="who">{DEMO_EMAIL[mode]}</span>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => {
                    setRev((r) => r + 1);
                  }}
                >
                  Reset demo data
                </button>
              </>
            )}
            {live && session && (
              <>
                <span className="who">{email}</span>
                <button
                  type="button"
                  className="ghost"
                  onClick={() => supabase?.auth.signOut()}
                >
                  Sign out
                </button>
              </>
            )}
          </header>
          <main>{body}</main>
        </div>
      </QueryClientProvider>
    </Provider>
  );
}
