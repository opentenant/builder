/* OpenTenantBuilder: React + Three.js.
   <OpenTenantBuilder />                                     offline sandbox (sample costs and DNS)
   <OpenTenantBuilder pin={{ n, repo, pub, ver, d }} />      sandbox with a chart pre-placed on a Hetzner rack
   <OpenTenantBuilder platform={{ api, email, role? }} />    platform mode: api comes from createPlatformApi(liveApis(...) | mockApis())
   Hosts control clusters, DNS/ingress, ESO, the chart whitelist, tenant permissions and host emails.
   Tenants see clusters shared with them and the whitelisted charts, and bind their own domains.
   The role only changes what the UI shows: the server enforces it.
   wheelNeedsCtrl: require Ctrl/Cmd + wheel to zoom, for use inside a scrolling page. */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ResponseError, type ClusterDTO } from "opentenant-platform";
import { Stage } from "./components/3d";
import {
  ClusterPicker,
  DnsPicker,
  DnsTab,
  HostPicker,
  HostSettings,
  LiveDnsTab,
} from "./components/dns";
import { CSS } from "./components/css";
import { Elevation, Logo } from "./components/ui";
import type { Platform, Role } from "./platform";
import {
  CHARTS,
  DNSP,
  HIGH,
  HOSTR,
  HUB,
  PCOL,
  PLATFORM,
  PROF,
  RIP,
  UH,
  appCost,
  cheapest,
  colorFor,
  fmt,
  fqdn,
  isHigh,
  lbl,
  nextId,
  parseChart,
  safeUrl,
  slug,
  uniqHost,
} from "./shared";
import {
  settled,
  type HubPkg,
  type CardItem,
  type ChartMeta,
  type DnsConn,
  type DnsRecord,
  type Infra,
  type PinChart,
  type Rack,
  type RackItem,
  type Ray,
  type Tower,
  type World,
} from "./shared";

const apiMsg = async (e: unknown): Promise<string> => {
  let t = "",
    status = "";
  if (e instanceof ResponseError) {
    status = e.response.status + " ";
    try {
      t = await e.response.clone().text();
    } catch {
      /* body already read */
    }
  }
  let m = "";
  try {
    m = (JSON.parse(t) as { message?: string }).message || "";
  } catch {
    m = t.slice(0, 120);
  }
  return (
    status + (m || (e instanceof Error ? e.message : "") || "request failed")
  );
};
type Tab = "apps" | "platform" | "repos" | "dns" | "settings";
type Tip =
  | "apierr"
  | "eso"
  | "esoinst"
  | "esook"
  | "pinned"
  | "dns1"
  | "conn1"
  | "noprov";
interface Warn {
  n: string;
  h: string;
  c: number;
  alt: { h: string; c: number };
}
interface WlInfo {
  d: string;
  ver: string;
  pub: string;
}
interface Toast {
  msg: string;
  bad?: boolean;
  acts?: [string, () => void][];
}

/* ---------------- Builder ---------------- */
export default function OpenTenantBuilder({
  platform,
  pin,
  wheelNeedsCtrl = false,
}: {
  platform?: Platform;
  pin?: PinChart;
  wheelNeedsCtrl?: boolean;
}) {
  const API = platform?.api ?? null;
  const clusters = useRef<Record<string, string>>(
    {},
  ); /* rack name -> cluster id */
  const nextIp = useRef(40);
  const pickRef = useRef<(x: number, y: number) => number>(() => -1);
  const [w, setW] = useState<World>({
    provs: [],
    place: {},
    order: [],
    dns: null,
    records: [],
  });
  const [drawer, setDrawer] = useState(false),
    [tab, setTab] = useState<Tab>("apps");
  const [zoom, setZoom] = useState(-1),
    [over, setOver] = useState(-1),
    [drag, setDrag] = useState<{ n: string } | null>(null);
  const [picker, setPicker] = useState<"host" | "dns" | null>(
    null,
  ); /* null | 'host' | 'dns' */
  const [warn, setWarn] = useState<Warn | null>(null),
    [tip, setTip] = useState<Tip | null>(null),
    [choose, setChoose] = useState<string | null>(null),
    [err, setErr] = useState("");
  const [q, setQ] = useState(""),
    [search, setSearch] = useState<{
      busy: boolean;
      err: boolean;
      items: CardItem[];
    }>({ busy: false, err: false, items: [] });
  const [log, setLog] = useState<string[] | null>(null),
    [busy, setBusy] = useState(false);
  const [gh, setGh] = useState(false),
    [gl, setGl] = useState(false);
  const [role, setRole] = useState<Role>(
    platform?.role || "tenant",
  ); /* least privilege until the host check says otherwise */
  const [whitelist, setWhitelist] = useState<string[] | null>(null),
    [infra, setInfra] = useState<Record<string, Infra>>({}),
    [esoMsg, setEsoMsg] = useState(""),
    [wlInfo, setWlInfo] = useState<Record<string, WlInfo>>({}),
    [roleReady, setRoleReady] = useState(!!platform?.role);
  const meta = useRef<Record<string, ChartMeta>>({});
  CHARTS.forEach((c) => (meta.current[c.n] ??= { repo: c.repo, ver: c.ver }));
  if (pin)
    meta.current[pin.n] = {
      repo: pin.repo,
      ver: pin.ver || "",
      repoUrl: safeUrl(pin.repoUrl),
    };

  /* ----- derived scene data ----- */
  /* live mode: DNS state and domains come from the cluster (CoreDNS status + tenant bindings), not from sample records */
  const liveRecords = useMemo<DnsRecord[]>(() => {
    if (!API) return [];
    const out: DnsRecord[] = [];
    w.provs.forEach((h) =>
      (infra[h]?.bindings || []).forEach((b) => {
        if (b.boundFQDN)
          out.push({
            id: h + b.projectId,
            fqdn: b.boundFQDN,
            ip: RIP[h],
            svc:
              w.order.find(
                (n) => slug(n) === b.projectId && w.place[n] === h,
              ) || null,
          });
      }),
    );
    return out;
  }, [API, infra, w]);
  const dns = useMemo<DnsConn | null>(
    () =>
      API
        ? w.provs.some((h) => infra[h]?.dns?.installed)
          ? { prov: "CoreDNS", zone: "" }
          : null
        : w.dns,
    [API, infra, w.dns, w.provs],
  );
  const records = API ? liveRecords : w.records;
  const allow = (c: { n: string; repo?: string }) =>
    !API ||
    role === "host" ||
    (whitelist
      ? whitelist.some((x) => x === c.n || x === c.repo + "/" + c.n)
      : false);
  const racks = useMemo<Rack[]>(() => {
    const rs = w.provs.map((h, i) => {
      const on = w.order.filter((n) => w.place[n] === h),
        units = Math.max(2, (on.length >> 1) + 1);
      const items: RackItem[] = on.map((n, k) => ({
        n,
        cost: appCost(n, h),
        color: colorFor(n),
        high: isHigh(n, h),
        ip: `10.42.${i + 1}.${10 + k}`,
        domains: [] as string[],
        slot: k,
      }));
      return {
        h,
        i,
        px: i * 2.5,
        units,
        top: units * UH,
        ip: RIP[h],
        color: PCOL[h] || "#326ce5",
        items,
        extra: [] as string[],
        sub: items.reduce((s, x) => s + x.cost, 0),
      };
    });
    if (dns)
      records.forEach((r) => {
        const rk = rs.find((k) => k.ip === r.ip);
        if (!rk) return;
        const it = r.svc ? rk.items.find((x) => x.n === r.svc) : undefined,
          nm = fqdn(r, dns);
        (it ? it.domains : rk.extra).push(nm);
      });
    return rs;
  }, [w, dns, records]);
  const rays = useMemo<Ray[]>(() => {
    const out: Ray[] = [];
    if (dns)
      racks.forEach((rk) => {
        rk.items.forEach((it) => {
          if (it.domains.length)
            out.push({
              to: [
                rk.px + [0.2, 1.3][it.slot & 1] + 0.45,
                1.2,
                (it.slot >> 1) * UH + 0.92,
              ],
            });
        });
        rk.extra.forEach(() => out.push({ to: [rk.px + 1.2, 1.2, rk.top] }));
      });
    return out;
  }, [racks, dns]);
  const tower = useMemo<Tower>(
    () => ({
      color: dns ? DNSP[dns.prov] : "#8a96a8",
      label: dns
        ? `${dns.prov}${dns.zone ? " · " + dns.zone : ""}`
        : "DNS: not connected",
      empty: API
        ? "Connect a Kubernetes cluster to place your first rack"
        : "Connect a server provider to place your first rack",
    }),
    [dns, API],
  );
  const placed = w.order.filter((n) => w.place[n]);
  const total = placed.reduce((s, n) => s + appCost(n, w.place[n]), 0);

  /* ----- world mutations ----- */
  const syncRec = (
    recs: DnsRecord[],
    dns: DnsConn | null,
    n: string,
    h: string,
  ): DnsRecord[] => {
    if (!dns) return recs;
    const r = recs.find((x) => x.svc === n);
    if (!r)
      return [
        ...recs,
        {
          id: nextId(),
          host: uniqHost(recs, lbl(n)),
          ip: RIP[h],
          svc: n,
          auto: true,
        },
      ];
    return recs.map((x) => (x === r && r.auto ? { ...x, ip: RIP[h] } : x));
  };
  const fail = useCallback(async (e: unknown) => {
    setErr(await apiMsg(e));
    setTip("apierr");
  }, []);
  const unplaceLocal = (n: string) =>
    setW((s) => {
      const place = { ...s.place };
      delete place[n];
      return {
        ...s,
        place,
        order: s.order.filter((x) => x !== n),
        records: s.records.filter((r) => r.svc !== n),
      };
    });

  const loadInfra = useCallback(
    (h: string) => {
      const cid = clusters.current[h];
      if (!API || !cid) return;
      Promise.allSettled([
        API.dnsStatus(cid),
        API.ingressStatus(cid),
        API.listBindings(cid),
      ]).then(([d, i, b]) => {
        const ing = settled(i),
          addr = ing?.loadBalancerIP || ing?.loadBalancerHost;
        if (addr) RIP[h] = addr; /* a real address replaces the sample IP */
        setInfra((x) => ({
          ...x,
          [h]: { dns: settled(d), ingress: ing, bindings: settled(b) ?? [] },
        }));
      });
    },
    [API],
  );
  useEffect(() => {
    if (!API) return;
    if (!platform?.role)
      API.getHosts()
        .then((h) =>
          setRole(
            (h.hostEmails || []).includes(platform?.email ?? "")
              ? "host"
              : "tenant",
          ),
        )
        .catch(() => setRole("tenant"))
        .finally(() => setRoleReady(true));
    API.getCharts()
      .then((c) => setWhitelist(c?.whitelist || []))
      .catch(() => setWhitelist([]));
  }, [API]); // eslint-disable-line
  /* tenants: open the marketplace on the charts the host approved, and fill in details from Artifact Hub */
  const opened = useRef(false);
  useEffect(() => {
    if (API && roleReady && role === "tenant" && whitelist && !opened.current) {
      opened.current = true;
      setDrawer(true);
      setTab("apps");
    }
  }, [API, roleReady, role, whitelist]);
  useEffect(() => {
    if (!API || role === "host" || !whitelist) return;
    const ac = new AbortController(),
      get = (u: string): Promise<unknown> =>
        fetch(u, {
          headers: { Accept: "application/json" },
          signal: ac.signal,
        }).then((r) => (r.ok ? r.json() : null));
    whitelist.map(parseChart).forEach(async (c) => {
      meta.current[c.n] = {
        repo: c.repo,
        repoUrl: "",
        ver: "",
        source: c.source,
      };
      if (c.oci) return;
      try {
        const p = (
          c.repo
            ? await get(
                `${HUB}helm/${encodeURIComponent(c.repo)}/${encodeURIComponent(c.n)}`,
              )
            : (
                (
                  (await get(
                    `${HUB}search?ts_query_web=${encodeURIComponent(c.n)}&kind=0&limit=10`,
                  )) as { packages?: HubPkg[] } | null
                )?.packages || []
              ).find((x) => x.name === c.n)
        ) as HubPkg | null | undefined;
        if (!p?.name) return;
        const r = p.repository || {};
        meta.current[c.n] = {
          repo: r.name || c.repo,
          repoUrl: safeUrl(r.url),
          ver: p.version || "",
          source: c.source,
        };
        setWlInfo((x) => ({
          ...x,
          [c.key]: {
            d: p.description || "",
            ver: p.version || "",
            pub: r.organization_display_name || r.user_alias || r.name || "",
          },
        }));
      } catch {
        /* offline or aborted: the card keeps its basic line */
      }
    });
    return () => ac.abort();
  }, [API, role, whitelist]);
  const installEso = async () => {
    const cid = clusters.current[w.provs[0]];
    if (!API || !cid) return;
    setTip("esoinst");
    try {
      const r = await API.installEso(cid, {});
      setEsoMsg(r.message || "");
      setTip(r.installed && r.ready ? "esook" : "eso");
    } catch (e) {
      void fail(e);
    }
  };

  const placeApp = (n: string, h: string) => {
    setW((s) => ({
      ...s,
      place: { ...s.place, [n]: h },
      order: s.order.includes(n) ? s.order : [...s.order, n],
      records: syncRec(s.records, s.dns, n, h),
    }));
    setWarn(isHigh(n, h) ? { n, h, c: appCost(n, h), alt: cheapest(n) } : null);
    setTip(null);
    setChoose(null);
    if (API && clusters.current[h]) {
      const mt = meta.current[n] || {};
      console.info({ mt });
      API.connect(clusters.current[h], slug(n), {
        chartSource: `${mt.repo}/${mt.source || n || mt.repo}` || n,
        chartVersion: mt.ver || undefined,
        defaultValues: {},
        env: mt.repoUrl ? { chartRepository: mt.repoUrl } : {},
      }).catch((e) => {
        unplaceLocal(n);
        fail(e);
      });
    }
  };
  const unplace = (n: string) => {
    const h = w.place[n];
    unplaceLocal(n);
    if (warn?.n === n) setWarn(null);
    if (API && h && clusters.current[h])
      API.toggle(clusters.current[h], slug(n), "off").catch(
        (e: unknown) => void fail(e),
      ); /* 'off' uninstalls on the next run */
  };
  const connectHost = (h: string) => {
    setW((s) => (s.provs.includes(h) ? s : { ...s, provs: [...s.provs, h] }));
    if (!w.provs.length) {
      setDrawer(true);
      setTip("conn1");
    }
  };
  const quickPlace = (n: string) => {
    if (!w.provs.length) return setPicker("host");
    if (w.provs.length === 1) return placeApp(n, w.provs[0]);
    setChoose(n);
  };
  const adoptCluster = (c: ClusterDTO, given?: string) => {
    const name = given || c.name || c.id;
    if (clusters.current[name]) return;
    clusters.current[name] = c.id;
    HOSTR[name] = HOSTR.Hetzner;
    PCOL[name] = "#326ce5";
    RIP[name] = "198.51.100." + ++nextIp.current;
    connectHost(name);
    loadInfra(name);
  };
  const connectDns = (prov: string, zone: string) => {
    setW((s) => {
      let recs: DnsRecord[] = [];
      s.order.forEach(
        (n) => (recs = syncRec(recs, { prov, zone }, n, s.place[n])),
      );
      return { ...s, dns: { prov, zone }, records: recs };
    });
    setTab("dns");
    setTip("dns1");
    setDrawer(true);
  };
  const setRec = (id: number | string, patch: Partial<DnsRecord>) =>
    setW((s) => ({
      ...s,
      records: s.records.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));

  /* demo: pre-place the pinned chart on a Hetzner rack */
  useEffect(() => {
    if (pin && !API) {
      setW((s) => ({
        ...s,
        provs: ["Hetzner"],
        place: { [pin.n]: "Hetzner" },
        order: [pin.n],
      }));
      setTip("pinned");
    }
  }, []); // eslint-disable-line

  /* ----- live deploy ----- */
  const deploy = async () => {
    if (!API || busy) return;
    const h = w.provs[0],
      cid = h && clusters.current[h];
    if (!cid) return setPicker("host");
    setBusy(true);
    try {
      const e = await API.esoStatus(cid);
      if (!(e.installed && e.ready && e.storeReady !== false)) {
        setEsoMsg(e.message || e.storeMessage || "");
        setTip("eso");
        setBusy(false);
        return;
      }
    } catch (x) {
      setBusy(false);
      return fail(x);
    }
    const push = (l: string) =>
      setLog((p) =>
        [...(p || []), ...String(l).split("\n").filter(Boolean)].slice(-300),
      );
    setLog(["$ opentenant deploy " + h, "  creating run..."]);
    try {
      const run = await API.createRun(cid, "deploy from builder");
      push(`  run ${run.id} created, starting`);
      await API.startRun(run.id);
      let from = new Date(0);
      for (;;) {
        const [r, lg] = await Promise.all([
          API.getRun(run.id),
          API.logs(run.id, from),
        ]);
        (lg?.logs || []).forEach((p) => {
          push(p.logs);
          from = new Date(p.date);
        });
        if (r?.status === "succeeded" || r?.status === "failed") {
          push(`  ${r.status === "failed" ? "!" : "+"} Run ${r.status}`);
          break;
        }
        await new Promise((ok) => setTimeout(ok, 2000));
      }
    } catch (e) {
      push("  ! " + (e instanceof Error ? e.message : "deploy failed"));
      void fail(e);
    }
    setBusy(false);
  };

  /* ----- Artifact Hub search ----- */
  useEffect(() => {
    const t = q.trim();
    if (!t) return setSearch({ busy: false, err: false, items: [] });
    const ac = new AbortController(),
      id = setTimeout(() => {
        setSearch({ busy: true, err: false, items: [] });
        fetch(
          `${HUB}search?ts_query_web=${encodeURIComponent(t)}&kind=0&limit=24`,
          { headers: { Accept: "application/json" }, signal: ac.signal },
        )
          .then((r) => {
            if (!r.ok) throw new Error(String(r.status));
            return r.json() as Promise<{ packages?: HubPkg[] }>;
          })
          .then((d) => {
            const items: CardItem[] = (d.packages || []).flatMap((p) => {
              if (!p.name) return [];
              const r = p.repository || {},
                repo = r.name || "";
              if (!meta.current[p.name] || meta.current[p.name].repo === repo)
                meta.current[p.name] = {
                  repo,
                  repoUrl: safeUrl(r.url),
                  ver: p.version || "",
                };
              return [
                {
                  n: p.name,
                  repo,
                  sub: [
                    repo,
                    p.stars ? "★ " + p.stars : "",
                    p.version ? "v" + p.version : "",
                  ]
                    .filter(Boolean)
                    .join(" · "),
                },
              ];
            });
            setSearch({ busy: false, err: false, items });
          })
          .catch((e: Error) => {
            if (e.name !== "AbortError")
              setSearch({ busy: false, err: true, items: [] });
          });
      }, 320);
    return () => {
      clearTimeout(id);
      ac.abort();
    };
  }, [q]);

  /* ----- drag from the drawer onto a rack ----- */
  const ghostRef = useRef<HTMLDivElement>(null);
  const startDrag = (it: CardItem, e: React.PointerEvent) => {
    const el = e.target as HTMLElement;
    if (e.button > 0 || el.closest("button,a")) return;
    if (e.pointerType !== "mouse" && !String(el.className).includes("grip"))
      return;
    e.preventDefault();
    setDrag({ n: it.n });
    const mv = (ev: { clientX: number; clientY: number }) => {
      if (ghostRef.current)
        ghostRef.current.style.transform = `translate(${ev.clientX + 14}px,${ev.clientY + 14}px)`;
      setOver(pickRef.current(ev.clientX, ev.clientY));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", mv);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const i =
        ev.type === "pointercancel"
          ? -1
          : pickRef.current(ev.clientX, ev.clientY);
      setDrag(null);
      setOver(-1);
      if (ev.type === "pointercancel") return;
      if (i > -1 && racksRef.current[i]) placeApp(it.n, racksRef.current[i].h);
      else if (!racksRef.current.length) setTip("noprov");
    };
    window.addEventListener("pointermove", mv);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    mv(e);
  };
  const racksRef = useRef(racks);
  racksRef.current = racks;

  useEffect(() => {
    if (zoom >= racks.length) setZoom(-1);
  }, [racks.length, zoom]);
  useEffect(() => {
    const k = (e: KeyboardEvent) =>
      e.key === "Escape" &&
      (picker ? setPicker(null) : zoom > -1 && setZoom(-1));
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [picker, zoom]);

  /* ----- drawer content ----- */
  const tenantView = !!API && role !== "host";
  const wlItems = useMemo(
    () =>
      (whitelist || []).map(parseChart).map((c) => {
        const i = wlInfo[c.key];
        return {
          n: c.n,
          repo: c.repo,
          desc: i?.d,
          sub: i
            ? `${i.pub || c.repo || "Helm"} · v${i.ver}`
            : c.oci
              ? "OCI chart"
              : c.repo || "Helm chart",
        };
      }),
    [whitelist, wlInfo],
  );
  const items = useMemo<CardItem[]>(() => {
    if (tab === "apps") {
      if (tenantView) return wlItems;
      if (q.trim()) return search.items.filter(allow);
      const pinned = pin
        ? [
            {
              n: pin.n,
              repo: pin.repo,
              sub: `${pin.pub || pin.repo} · this page${pin.ver ? " · v" + pin.ver : ""}`,
              pin: true,
            },
          ]
        : [];
      return [
        ...pinned,
        ...CHARTS.filter((c) => (!pin || c.n !== pin.n) && allow(c)).map(
          (c) => ({
            n: c.n,
            repo: c.repo,
            sub: `${c.pub} · ★ ${c.st} · v${c.ver}`,
          }),
        ),
      ];
    }
    if (tab === "platform") return PLATFORM;
    if (tab === "repos")
      return [
        ...(gh ? [{ n: "acme-web", sub: "GitHub · acme/web" }] : []),
        ...(gl ? [{ n: "acme-api", sub: "GitLab · acme/api" }] : []),
      ];
    return [];
  }, [tab, q, search, pin, gh, gl, role, whitelist, tenantView, wlItems]); // eslint-disable-line

  const toast = ((): Toast | null => {
    if (choose)
      return {
        msg: `Deploy ${choose} on which ${API ? "cluster" : "provider"}?`,
        acts: [
          ...w.provs.map((h): [string, () => void] => [
            h,
            () => placeApp(choose, h),
          ]),
          ["Cancel", () => setChoose(null)],
        ],
      };
    if (tip === "apierr")
      return {
        bad: true,
        msg: "Platform error: " + (err || "request failed"),
        acts: [
          [
            "Dismiss",
            () => {
              setTip(null);
              setErr("");
            },
          ],
        ],
      };
    if (tip === "eso")
      return {
        bad: true,
        msg: `External Secrets Operator is not ready on ${w.provs[0]}${esoMsg ? " (" + esoMsg + ")" : ""}. Tenants need it to get their Secrets, so a deploy would fail.${role === "host" ? "" : " Ask your host to install it."}`,
        acts: [
          ...(role === "host"
            ? ([["Install it", () => void installEso()]] as [
                string,
                () => void,
              ][])
            : []),
          ["Dismiss", () => setTip(null)],
        ],
      };
    if (tip === "esoinst")
      return {
        msg: "Installing External Secrets Operator. This can take a minute.",
      };
    if (tip === "esook")
      return {
        msg: "External Secrets Operator is ready. Press Deploy again.",
        acts: [["Got it", () => setTip(null)]],
      };
    if (warn) {
      const on = w.provs.includes(warn.alt.h);
      return {
        bad: true,
        msg: `⚠ ${warn.n} would cost ${fmt(warn.c)}/mo on ${warn.h}. On ${warn.alt.h} it is about ${fmt(warn.alt.c)}/mo.`,
        acts: [
          on
            ? ["Move to " + warn.alt.h, () => placeApp(warn.n, warn.alt.h)]
            : ["Connect " + warn.alt.h, () => setPicker("host")],
          ["Keep it here", () => setWarn(null)],
        ],
      };
    }
    if (tip === "pinned" && pin)
      return {
        msg: `${pin.n} is already on a Hetzner rack, the cheapest sample host. Open the marketplace to add more apps.`,
        acts: [["Got it", () => setTip(null)]],
      };
    if (tip === "dns1")
      return {
        msg: `DNS connected. Each app got a hostname on ${w.dns?.zone}. Change the name or the IP in the DNS tab.`,
      };
    if (tip === "conn1")
      return {
        msg: API
          ? "Cluster connected. Drag an app onto the rack, then press Deploy."
          : "Provider connected. Drag an app onto the rack.",
      };
    if (tip === "noprov")
      return {
        msg: API
          ? "Connect a Kubernetes cluster first, then drop apps onto its rack."
          : "Connect a server provider first, then drop apps onto its rack.",
        acts: [["Connect", () => setPicker("host")]],
      };
    return null;
  })();

  /* host: approve a chart for tenants straight from its card */
  const wlEntry = (it: CardItem) => (it.repo ? it.repo + "/" + it.n : it.n);
  const isWl = (it: CardItem) =>
    (whitelist || []).some((x) => x === wlEntry(it) || x === it.n);
  const toggleWl = (it: CardItem) => {
    const cur = whitelist || [],
      next = isWl(it)
        ? cur.filter((x) => x !== wlEntry(it) && x !== it.n)
        : [...cur, wlEntry(it)];
    setWhitelist(next);
    API?.writeCharts(next).catch((e: unknown) => {
      setWhitelist(cur);
      void fail(e);
    });
  };
  const approveBtn = (it: CardItem) =>
    API && role === "host" && tab === "apps" && it.repo ? (
      <button
        type="button"
        className={"ap" + (isWl(it) ? " on" : "")}
        onClick={() => toggleWl(it)}
      >
        {isWl(it) ? "✓ Approved for tenants" : "Approve for tenants"}
      </button>
    ) : null;
  const overName = drag && over > -1 ? racks[over]?.h : null;
  return (
    <div className={"ot" + (drawer ? " drawer" : "")}>
      <style>{CSS}</style>
      <Stage
        racks={racks}
        tower={tower}
        rays={rays}
        zoomRack={zoom}
        overRack={over}
        pickRef={pickRef}
        onRack={setZoom}
        wheelNeedsCtrl={wheelNeedsCtrl}
      >
        {zoom > -1 && racks[zoom] && (
          <Elevation rack={racks[zoom]} onBack={() => setZoom(-1)} />
        )}
      </Stage>

      <div className="ot-top">
        <div className="ot-bar">
          {racks.length > 0 && (
            <>
              <span className="ot-zl">
                {zoom > -1 ? "" : "Zoom into a rack (click, or scroll up)"}
              </span>
              {racks.map((rk, i) => (
                <button
                  type="button"
                  key={rk.h}
                  className={"ot-zb" + (zoom === i ? " on" : "")}
                  aria-label={"Zoom into the " + rk.h + " rack"}
                  onClick={() => setZoom(i)}
                >
                  <Logo n={rk.h} size={16} />
                  {rk.h}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="ot-tot">
          {placed.length
            ? `Total ${fmt(total)}/mo (sample rates)`
            : "No apps placed yet"}
        </div>
        <div className="ot-bar">
          {API && (
            <span className="ot-zl">{role === "host" ? "Host" : "Tenant"}</span>
          )}
          <button
            type="button"
            className="ot-rp"
            onClick={() => setPicker("host")}
          >
            {API
              ? role === "host"
                ? "+ Cluster"
                : "Choose cluster"
              : "+ Server"}
          </button>
          <button
            type="button"
            className="ot-rp b"
            onClick={() =>
              API ? (setTab("dns"), setDrawer(true)) : setPicker("dns")
            }
          >
            {API ? "DNS" : "+ DNS"}
          </button>
          {API && role === "host" && (
            <button
              type="button"
              className="ot-rp"
              onClick={() => {
                setTab("settings");
                setDrawer(true);
              }}
            >
              Settings
            </button>
          )}
          {API && (
            <button
              type="button"
              className="ot-rp c"
              disabled={busy}
              onClick={deploy}
            >
              {busy ? "Deploying…" : "Deploy"}
            </button>
          )}
        </div>
      </div>

      {log && (
        <div className="ot-log">
          <button
            type="button"
            aria-label="Hide deploy log"
            onClick={() => setLog(null)}
          >
            ×
          </button>
          <pre>
            {log.map((l, i) => (
              <span
                key={i}
                className={
                  l[0] === "$"
                    ? "w"
                    : l.startsWith("  +")
                      ? "g"
                      : l.startsWith("  !")
                        ? "r"
                        : ""
                }
              >
                {l + "\n"}
              </span>
            ))}
          </pre>
        </div>
      )}
      {toast && (
        <div className={"ot-toast" + (toast.bad ? " bad" : "")} role="status">
          <div>{toast.msg}</div>
          {toast.acts && (
            <div className="wa">
              {toast.acts.map(([t, f]) => (
                <button type="button" key={t} onClick={f}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        className="ot-dtog"
        onClick={() => setDrawer(!drawer)}
      >
        Marketplace
      </button>
      <aside className="ot-drawer" aria-label="Marketplace menu">
        <div className="dh">
          <span>Marketplace</span>
          <button
            type="button"
            className="pl"
            aria-label="Close menu"
            onClick={() => setDrawer(false)}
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
              onClick={() => setTab(k)}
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
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setQ("")}
            />
            <span
              className={"dstat" + (search.err ? " bad" : "")}
              role="status"
            >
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
                Connect an account to deploy your own code onto a rack. Demo
                only: no real account is linked.
              </div>
              <div className="row">
                {(
                  [
                    ["GitHub", gh, setGh],
                    ["GitLab", gl, setGl],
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
            <LiveDnsTab
              API={API}
              role={role}
              w={w}
              infra={infra}
              clusters={clusters.current}
              load={loadInfra}
              fail={fail}
            />
          )}
          {tab === "settings" && API && role === "host" && (
            <HostSettings
              API={API}
              fail={fail}
              email={platform?.email}
              charts={whitelist || []}
              setCharts={setWhitelist}
            />
          )}
          {tab === "dns" && !API && (
            <DnsTab
              w={w}
              setW={setW}
              setRec={setRec}
              openPicker={() => setPicker("dns")}
              addRecord={() =>
                w.provs.length &&
                setW((s) => ({
                  ...s,
                  records: [
                    ...s.records,
                    {
                      id: nextId(),
                      host: uniqHost(s.records, "www"),
                      ip: RIP[s.provs[0]],
                      svc: null,
                      auto: false,
                    },
                  ],
                }))
              }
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
                  {host && (
                    <em>
                      on {host} · {fmt(appCost(it.n, host))}/mo
                      {isHigh(it.n, host) ? " · high" : ""}
                    </em>
                  )}
                  {approveBtn(it)}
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

      {drag && (
        <div className={"ot-ghost" + (overName ? " ok" : "")} ref={ghostRef}>
          <Logo n={drag.n} size={22} />{" "}
          {overName ? `Drop to deploy on ${overName}` : drag.n}
        </div>
      )}
      {picker && (
        <div
          className="ot-picker"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setPicker(null)}
        >
          <div className="pk">
            {picker === "dns" ? (
              <DnsPicker
                cur={w.dns}
                done={(p, z) => {
                  connectDns(p, z);
                  setPicker(null);
                }}
                close={() => setPicker(null)}
              />
            ) : API ? (
              <ClusterPicker
                API={API}
                role={role}
                used={clusters.current}
                adopt={(c, n) => {
                  adoptCluster(c, n);
                  setPicker(null);
                }}
                fail={fail}
                close={() => setPicker(null)}
              />
            ) : (
              <HostPicker
                provs={w.provs}
                rec={warn?.alt.h}
                done={(h) => {
                  connectHost(h);
                  setPicker(null);
                }}
                close={() => setPicker(null)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
