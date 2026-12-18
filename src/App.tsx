import React, { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import OpenTenantBuilder from "./OpenTenantBuilder";
import SignIn from "./components/SignIn";
import { resetMock, mockApis, setMockRole } from "./mockSdk";
import {
  BASE_PATH,
  ROLE_OVERRIDE,
  clearApiKey,
  createPlatformApi,
  liveApis,
  supabase,
  type Platform,
} from "./platform";

type Mode = "tenant" | "host" | "sandbox" | "live";
const CAN_GO_LIVE = !!(BASE_PATH && supabase);
const MODES: [Mode, string][] = [
  ["tenant", "Tenant demo"],
  ["host", "Host demo"],
  ["sandbox", "Sandbox"],
  ...(CAN_GO_LIVE ? ([["live", "Live"]] as [Mode, string][]) : []),
];
const DEMO_EMAIL = {
  tenant: "tenant@demo.dev",
  host: "host@demo.dev",
} as const;

export default function App() {
  const [mode, setMode] = useState<Mode>("tenant");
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
    if (mode === "tenant" || mode === "host") {
      setMockRole(mode);
      return {
        api: createPlatformApi(mockApis()),
        email: DEMO_EMAIL[mode],
        role: mode,
      };
    }
    if (live && session)
      return {
        api: createPlatformApi(liveApis(BASE_PATH)),
        email,
        role: ROLE_OVERRIDE,
      };
    return undefined;
  }, [mode, live, session, email]);

  let body: React.ReactNode;
  if (mode === "sandbox") body = <OpenTenantBuilder key="sandbox" />;
  else if (mode === "tenant" || mode === "host")
    body = <OpenTenantBuilder key={mode + rev} platform={platform} />;
  else if (session === undefined) body = <p className="note">Loading…</p>;
  else if (!session) body = <SignIn />;
  else body = <OpenTenantBuilder key={email} platform={platform} />;

  return (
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
                resetMock();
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
  );
}
