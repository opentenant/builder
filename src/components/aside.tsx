import React, { useRef } from "react";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import {
  setDrawer,
  setGh,
  setGl,
  setSearchQuery,
  setTab,
  setWhitelist,
} from "../store/slices/ui";
import { Platform } from "../api/platform";
import { CardItem, PinChart, Rack } from "../shared";
import { useAside } from "../hooks/useAside";
import { Tab } from "./types";
import { Logo } from "./ui";
import { useFail } from "../hooks/useFail";
import { HostSettings, LiveDnsTab } from "./dns";
export function BuilderAside(props: {
  platform?: Platform;
  ghostRef: ReturnType<typeof useRef<HTMLDivElement | null>>;
  pickRef: ReturnType<typeof useRef<(x: number, y: number) => number>>;
  racksRef: ReturnType<typeof useRef<Rack[]>>;
  pin?: PinChart;
}) {
  const platform = props.platform;
  const API = platform?.api;
  const dispatch = useAppDispatch();
  const q = useAppSelector((state) => state.ui.searchQuery);
  const search = useAppSelector((state) => state.ui.search);
  const tab = useAppSelector((state) => state.ui.tab);
  const gl = useAppSelector((state) => state.ui.gl);
  const gh = useAppSelector((state) => state.ui.gh);
  const infra = useAppSelector((state) => state.ui.infra);
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const role = useAppSelector((state) => state.ui.role);
  const w = useAppSelector((state) => state.ui.w);
  const { tenantView, isWl, toggleWl, quickPlace, startDrag, unplace, items } =
    useAside({ ...props, API });
  const { fail } = useFail();
  return (
    <aside className="ot-drawer" aria-label="Marketplace menu">
      <div className="dh">
        <span>Marketplace</span>
        <button
          type="button"
          className="pl"
          aria-label="Close menu"
          onClick={() => dispatch(setDrawer(false))}
        >
          ×
        </button>
      </div>
      <div className="dt">
        {(
          (tenantView
            ? [
                ["apps", "Charts"],
                ["dns", "DNS"],
              ]
            : [
                ["apps", "Apps"],
                ["platform", "Platform"],
                ["repos", "Repos"],
                ["dns", "DNS"],
                ...(API ? [["settings", "Settings"]] : []),
              ]) as [Tab, string][]
        ).map(([k, t]) => (
          <button
            type="button"
            key={k}
            className={"tab" + (tab === k ? " on" : "")}
            onClick={() => dispatch(setTab(k))}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "apps" && !tenantView && (
        <div className="dsearch">
          <input
            type="search"
            value={q}
            placeholder="Search Helm charts on Artifact Hub"
            aria-label="Search Helm charts"
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => dispatch(setSearchQuery(e.target.value))}
            onKeyDown={(e) =>
              e.key === "Escape" && dispatch(setSearchQuery(""))
            }
          />
          <span className={"dstat" + (search.err ? " bad" : "")} role="status">
            {!q.trim()
              ? ""
              : search.busy
                ? "Searching…"
                : search.err
                  ? "Offline"
                  : search.items.length
                    ? search.items.length + " found"
                    : "No match"}
          </span>
        </div>
      )}
      <div className="dl">
        {tab === "apps" && q.trim() && !search.busy && search.err && (
          <div className="cn">
            Could not reach Artifact Hub. Check your connection and try again.
          </div>
        )}
        {tab === "apps" &&
          q.trim() &&
          !search.busy &&
          !search.err &&
          !search.items.length && (
            <div className="cn">
              No Helm charts matched “{q.trim()}”. Try a shorter or different
              term.
            </div>
          )}
        {tab === "apps" && tenantView && whitelist === null && (
          <div className="cn">Loading available charts…</div>
        )}
        {tab === "apps" && tenantView && whitelist?.length === 0 && (
          <div className="cn">
            Your host has not made any charts available yet.
          </div>
        )}
        {tab === "apps" && tenantView && (whitelist?.length ?? 0) > 0 && (
          <div className="cn">
            Charts your host has made available. Drag one onto a cluster rack,
            or press +.
          </div>
        )}
        {tab === "repos" && (
          <>
            <div className="cn">
              Connect an account to deploy your own code onto a rack. Demo only:
              no real account is linked.
            </div>
            <div className="row">
              {(
                [
                  ["GitHub", gh, (i) => dispatch(setGh(i))],
                  ["GitLab", gl, (i) => dispatch(setGl(i))],
                ] as [string, boolean, (v: boolean) => void][]
              ).map(([t, on, set]) => (
                <button
                  type="button"
                  key={t}
                  className={"act" + (on ? " done" : "")}
                  onClick={() => set(!on)}
                >
                  <Logo n={t} size={18} />
                  {on ? t + " connected" : "Connect " + t}
                </button>
              ))}
            </div>
          </>
        )}
        {tab === "dns" && API && (
          <LiveDnsTab API={API} role={role} w={w} infra={infra} fail={fail} />
        )}
        {tab === "settings" && API && role === "host" && (
          <HostSettings
            API={API}
            fail={fail}
            email={platform?.email}
            charts={whitelist || []}
            setCharts={(c) => dispatch(setWhitelist(c))}
          />
        )}
        {items.map((it) => {
          const host = w.place[it.n];
          return (
            <div
              key={it.n + (it.repo || "")}
              className={"mc" + (it.pin ? " pin" : "")}
              onPointerDown={(e) => startDrag(it, e)}
            >
              <span className="grip">⋮⋮</span>
              <Logo n={it.n} />
              <div className="mt2">
                <b>{it.n}</b>
                <span>{it.sub}</span>
                {it.desc && <span className="ds">{it.desc}</span>}
                <ApproveButton
                  it={it}
                  isWl={isWl}
                  toggleWl={toggleWl}
                  role={role}
                />
              </div>
              <button
                type="button"
                className="pl"
                aria-label={"Deploy " + it.n}
                onClick={() => quickPlace(it.n)}
              >
                +
              </button>
              {host && (
                <button
                  type="button"
                  className="pl"
                  aria-label={"Remove " + it.n}
                  onClick={() => unplace(it.n)}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      <div className="dsrc">
        {tenantView && tab === "apps"
          ? "Only charts your host approved are listed."
          : {
              apps: "Apps: Helm charts from Artifact Hub (snapshot Nov 18, 2026, search is live). Drag one onto a rack, or press +.",
              platform: "Platform services run once for every tenant.",
              repos: "Repos: demo only, no account is linked.",
              dns: API
                ? "DNS and ingress run on each cluster. Hosts install them, tenants bind their own domains."
                : "Sample IPs use documentation ranges. Nothing is sent to a DNS provider.",
              settings:
                "Host settings: which charts tenants may deploy, what roles tenants may request, who is a host.",
            }[tab]}
      </div>
    </aside>
  );
}

function ApproveButton({
  it,
  toggleWl,
  isWl,
  role,
}: {
  it: CardItem;
  toggleWl: ReturnType<typeof useAside>["toggleWl"];
  isWl: ReturnType<typeof useAside>["isWl"];
  role: "host" | "tenant";
}) {
  if (role !== "host") return;

  return (
    <button
      type="button"
      className={"ap" + (isWl(it) ? " on" : "")}
      onClick={() => toggleWl(it)}
    >
      {isWl(it) ? "✓ Approved for tenants" : "Approve for tenants"}
    </button>
  );
}
