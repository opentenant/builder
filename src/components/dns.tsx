import React, { useEffect, useState } from "react";
import {
  ResponseError,
  type ClusterDTO,
  type SetTenantBindingDTO,
  type TenantBindingDTO,
} from "opentenant-platform";
import {
  DEMO_HOSTS,
  DNSP,
  HOSTR,
  RIP,
  cleanZone,
  fmt,
  fqdn,
  okZone,
  settled,
  slug,
} from "../shared";
import type { DnsConn, DnsRecord, Fail, Infra, World } from "../shared";
import type { PlatformApi, Role } from "../api/platform";
import { Logo } from "./ui";
import { useAppSelector } from "../store/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { useClusterData } from "../hooks/useClusterData";
import { useFail } from "../hooks/useFail";

/* ---------------- pickers and tabs ---------------- */
export function HostPicker({
  provs,
  rec,
  done,
  close,
}: {
  provs: string[];
  rec?: string;
  done: (h: string) => void;
  close: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <>
      <b className="pt">Connect a server provider</b>
      <p className="cn">Pick one. Demo only: no real account is linked.</p>
      {DEMO_HOSTS.map((h) => (
        <div key={h} className={"pr2" + (rec === h ? " rec" : "")}>
          <Logo n={h} />
          <div className="tx">
            <b>{h}</b>
            <span>
              {(rec === h ? "Cheapest for your apps · " : "") +
                "from " +
                fmt(HOSTR[h][0]) +
                " per vCPU per month (sample)"}
            </span>
          </div>
          <button
            type="button"
            className="pc"
            disabled={provs.includes(h) || busy === h}
            onClick={() => {
              setBusy(h);
              setTimeout(() => done(h), 900);
            }}
          >
            {provs.includes(h)
              ? "Connected"
              : busy === h
                ? "Connecting…"
                : "Connect"}
          </button>
        </div>
      ))}
      <button type="button" className="pc ghb" onClick={close}>
        Cancel
      </button>
    </>
  );
}
export function ClusterPicker({
  API,
  role,
  used,
  adopt,
  fail,
  close,
}: {
  API: PlatformApi;
  role: Role;
  used: string | undefined;
  adopt: (c: ClusterDTO, name?: string) => void;
  fail: Fail;
  close: () => void;
}) {
  const [list, setList] = useState<ClusterDTO[] | null>(null),
    [form, setForm] = useState(false),
    [note, setNote] = useState("");
  const [shared, setShared] = useState(true),
    [name, setName] = useState("prod-eu"),
    [cfg, setCfg] = useState(""),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    let ok = true;
    (role === "host" ? API.listClusters() : API.listSharedClusters())
      .then((l: ClusterDTO[]) => {
        if (!ok) return;
        const a = Array.isArray(l) ? l : [];
        setList(a);
        if (!a.length && role === "host") {
          setNote("No clusters are connected to your account yet.");
          setForm(true);
        }
      })
      .catch((e: unknown) => {
        if (ok) {
          setList([]);
          setNote(
            `Could not load clusters (${e instanceof Error ? e.message : "request failed"}).`,
          );
          setForm(role === "host");
        }
      });
    return () => {
      ok = false;
    };
  }, [API, role]);
  const submit = async () => {
    const n = name
        .trim()
        .replace(/[^A-Za-z0-9_-]/g, "-")
        .slice(0, 24),
      c = cfg.trim();
    if (!n) return setErr("Give the cluster a name.");
    if (used)
      return setErr("A cluster with that name is already on the canvas.");
    if (!c) return setErr("Paste a kubeconfig.");
    setErr("");
    setBusy(true);
    try {
      const r = await API.registerCluster(n, c, shared);
      if (!r?.valid)
        throw new Error("The platform could not reach that cluster.");
      adopt(r, n);
    } catch (e) {
      setBusy(false);
      setErr(
        e instanceof Error ? e.message : "Could not register the cluster.",
      );
      if (e instanceof ResponseError) void fail(e);
    }
  };
  if (!list)
    return (
      <>
        <b className="pt">Your clusters</b>
        <p className="cn">Loading clusters from the platform…</p>
        <button type="button" className="pc ghb" onClick={close}>
          Cancel
        </button>
      </>
    );
  if (form)
    return (
      <>
        <b className="pt">Connect a new cluster</b>
        {note && <p className="cn">{note}</p>}
        <p className="cn">
          The platform validates the kubeconfig, pings the API server and stores
          it in Vault. It is never shown again. Certificates must be embedded,
          not file paths.
        </p>
        <input
          className="zin"
          value={name}
          aria-label="Cluster name"
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setName(e.target.value)}
        />
        <textarea
          className="zin"
          rows={7}
          value={cfg}
          aria-label="Kubeconfig"
          placeholder="Paste a kubeconfig (YAML)"
          spellCheck={false}
          onChange={(e) => setCfg(e.target.value)}
          style={{
            width: "100%",
            font: "12px ui-monospace,monospace",
            resize: "vertical",
          }}
        />
        <label className="cn">
          <input
            type="checkbox"
            checked={shared}
            onChange={(e) => setShared(e.target.checked)}
          />{" "}
          Share with tenants so they can deploy here
        </label>
        <div className="cn hi">{err}</div>
        <button type="button" className="pc" disabled={busy} onClick={submit}>
          {busy ? "Connecting…" : "Connect"}
        </button>
        {list.length > 0 && (
          <button
            type="button"
            className="pc ghb"
            onClick={() => setForm(false)}
          >
            ← Back to my clusters
          </button>
        )}
        <button type="button" className="pc ghb" onClick={close}>
          Cancel
        </button>
      </>
    );
  return (
    <>
      <b className="pt">
        {role === "host" ? "Your clusters" : "Clusters shared with you"}
      </b>
      {note && <p className="cn">{note}</p>}
      {!list.length && !note && (
        <p className="cn">
          No clusters are shared with you yet. Ask your host to share one.
        </p>
      )}
      {list.map((c) => {
        const n = c.name || c.id,
          on = !!used;
        return (
          <div key={c.id} className="pr2">
            <Logo n="Kubernetes" />
            <div className="tx">
              <b>{n}</b>
              <span>
                {c.valid === false
                  ? "Not reachable right now"
                  : "Registered with the platform"}
              </span>
            </div>
            <button
              type="button"
              className="pc"
              disabled={on}
              onClick={() => adopt(c)}
            >
              {on ? "On the canvas" : "Use"}
            </button>
          </div>
        );
      })}
      {role === "host" && (
        <button
          type="button"
          className="cta"
          onClick={() => {
            setNote("");
            setForm(true);
          }}
        >
          + Connect a new cluster
        </button>
      )}
      <button type="button" className="pc ghb" onClick={close}>
        Cancel
      </button>
    </>
  );
}
export function DnsPicker({
  cur,
  done,
  close,
}: {
  cur: DnsConn | null;
  done: (prov: string, zone: string) => void;
  close: () => void;
}) {
  const [zone, setZone] = useState(cur?.zone || "example.com"),
    [err, setErr] = useState(""),
    [busy, setBusy] = useState<string | null>(null);
  return (
    <>
      <b className="pt">Connect a DNS provider</b>
      <p className="cn">
        Enter the domain you want to manage, then pick a provider. Demo only: no
        real account is linked.
      </p>
      <input
        className="zin"
        value={zone}
        aria-label="Your domain"
        spellCheck={false}
        autoComplete="off"
        onChange={(e) => setZone(e.target.value)}
      />
      <div className="cn hi">{err}</div>
      {Object.keys(DNSP)
        .filter((p) => p !== "CoreDNS")
        .map((p) => (
          <div key={p} className="pr2">
            <Logo n={p} />
            <div className="tx">
              <b>{p}</b>
              <span>Creates an A record for each app (sample)</span>
            </div>
            <button
              type="button"
              className="pc"
              disabled={cur?.prov === p || busy === p}
              onClick={() => {
                const z = cleanZone(zone);
                if (!okZone(z))
                  return setErr("Enter a domain like example.com");
                setErr("");
                setBusy(p);
                setTimeout(() => done(p, z), 900);
              }}
            >
              {cur?.prov === p
                ? "Connected"
                : busy === p
                  ? "Connecting…"
                  : "Connect"}
            </button>
          </div>
        ))}
      <button type="button" className="pc ghb" onClick={close}>
        Cancel
      </button>
    </>
  );
}
export function DnsTab({
  w,
  setW,
  setRec,
  openPicker,
  addRecord,
}: {
  w: World;
  setW: React.Dispatch<React.SetStateAction<World>>;
  setRec: (id: number | string, patch: Partial<DnsRecord>) => void;
  openPicker: () => void;
  addRecord: () => void;
}) {
  const d = w.dns;
  if (!d)
    return (
      <>
        <div className="cn">
          Connect a DNS provider to point domains at the IP addresses of your
          servers. Demo only: no real account is linked.
        </div>
        <button type="button" className="cta" onClick={openPicker}>
          + Connect a DNS provider
        </button>
      </>
    );
  return (
    <>
      <div className="mc rh">
        <Logo n={d.prov} />
        <div className="mt2">
          <b>{d.prov}</b>
          <span>
            {w.records.length} record{w.records.length === 1 ? "" : "s"}
          </span>
        </div>
        <button
          type="button"
          className="pl"
          aria-label={"Disconnect " + d.prov}
          onClick={() => setW((s) => ({ ...s, dns: null, records: [] }))}
        >
          ×
        </button>
      </div>
      <div className="rc">
        <label className="rn">Domain</label>
        <input
          className="rin"
          key={d.zone}
          defaultValue={d.zone}
          aria-label="Domain"
          spellCheck={false}
          onBlur={(e) => {
            const z = cleanZone(e.target.value);
            if (okZone(z))
              setW((s) => (s.dns ? { ...s, dns: { ...s.dns, zone: z } } : s));
            else e.target.value = d.zone;
          }}
        />
      </div>
      {!w.provs.length && (
        <div className="cn">
          Connect a server provider to get IP addresses to point at.
        </div>
      )}
      {w.records.map((r) => (
        <div className="rc" key={r.id}>
          <div className="rl">
            <input
              className="rin"
              key={r.host}
              defaultValue={r.host}
              aria-label="Hostname"
              spellCheck={false}
              onBlur={(e) =>
                setRec(r.id, {
                  host:
                    e.target.value
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9.@-]/g, "")
                      .replace(/^[.-]+|[.-]+$/g, "") || "@",
                })
              }
            />
            <span className="rz">.{d.zone}</span>
            <button
              type="button"
              className="pl"
              aria-label="Remove record"
              onClick={() =>
                setW((s) => ({
                  ...s,
                  records: s.records.filter((x) => x.id !== r.id),
                }))
              }
            >
              ×
            </button>
          </div>
          <div className="rl">
            <span className="ra">→</span>
            <select
              className="rin rsel"
              aria-label="IP address"
              value={r.ip}
              onChange={(e) =>
                setRec(r.id, { ip: e.target.value, auto: false })
              }
            >
              {w.provs.map((h) => (
                <option key={h} value={RIP[h]}>
                  {RIP[h]} · {h}
                </option>
              ))}
              {!w.provs.some((h) => RIP[h] === r.ip) && (
                <option value={r.ip}>{r.ip} (no server)</option>
              )}
            </select>
          </div>
          <div className="rn">
            {fqdn(r, d)} · {r.svc || "manual"}
          </div>
        </div>
      ))}
      <button
        type="button"
        className="cta"
        disabled={!w.provs.length}
        onClick={addRecord}
      >
        + Add record
      </button>
    </>
  );
}

/* ---------------- live DNS + ingress (per cluster) ---------------- */
export function BindRow({
  n,
  b,
  busy,
  save,
  remove,
}: {
  n: string;
  b?: TenantBindingDTO;
  busy: boolean;
  save: (n: string, body: SetTenantBindingDTO) => void;
  remove: (n: string) => void;
}) {
  const [fq, setFq] = useState(b?.boundFQDN || ""),
    [port, setPort] = useState(String(b?.boundPort || 80));
  return (
    <div className="rc">
      <div className="rn">
        <b>{n}</b>
        {b ? " · bound" : " · no domain yet"}
      </div>
      <div className="rl">
        <input
          className="rin"
          value={fq}
          placeholder="api.acme.example.com"
          aria-label={n + " domain"}
          spellCheck={false}
          onChange={(e) => setFq(e.target.value)}
        />
        <input
          className="rin"
          style={{ flex: "0 0 64px" }}
          value={port}
          inputMode="numeric"
          aria-label={n + " port"}
          onChange={(e) => setPort(e.target.value)}
        />
      </div>
      <div className="rl">
        <button
          type="button"
          className="pc"
          disabled={busy}
          onClick={() =>
            okZone(cleanZone(fq)) &&
            save(n, { boundFQDN: cleanZone(fq), boundPort: Number(port) || 80 })
          }
        >
          {b ? "Update" : "Bind"}
        </button>
        {b && (
          <button
            type="button"
            className="pc ghb"
            disabled={busy}
            onClick={() => remove(n)}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
/* "https://203.0.113.5:6443" -> "203.0.113.5"; hostnames and loopback give "" */
const ipFromEndpoint = (endpoint?: string): string => {
  if (!endpoint) return "";
  try {
    const url = endpoint.includes("://") ? endpoint : `https://${endpoint}`;
    const host = new URL(url).hostname;
    const isIpv4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(host);
    return isIpv4 && !/^(127\.|0\.)/.test(host) ? host : "";
  } catch {
    return "";
  }
};

export function LiveDnsTab({ API }: { API: PlatformApi }) {
  const [h, setH] = useState(""),
    [busy, setBusy] = useState(""),
    [poolInput, setPool] = useState<string | null>(null), // null = not edited yet
    [msg, setMsg] = useState("");
  const cid = useAppSelector((state) => state.cluster.clusterId);
  const shared = useAppSelector((state) => state.cluster.clusterShared);
  const role = useAppSelector((state) => state.ui.role);
  const w = useAppSelector((state) => state.ui.w);
  const { fail } = useFail();
  const {
    dns: d,
    ingress: g,
    bindings,
  } = useAppSelector((state) => state.cluster);
  const { clusterData } = useClusterData({ API });
  const queryClient = useQueryClient();

  const cur = w.provs.includes(h) ? h : w.provs[0];
  if (!cur)
    return (
      <div className="cn">
        Choose a cluster first. DNS and ingress are set up per cluster.
      </div>
    );
  if (!cid) return null;

  const host = role === "host";
  const endpointIp = ipFromEndpoint(clusterData?.endpoint);
  const pool = poolInput ?? (endpointIp ? `${endpointIp}/32` : "");
  const needsAddress = !g?.loadBalancerIP && !g?.loadBalancerHost;
  const apps = w.order.filter((n) => w.place[n] === cur);

  const state = (s?: { installed: boolean; ready: boolean }) =>
    !s
      ? "unknown"
      : !s.installed
        ? "not installed"
        : s.ready
          ? "ready"
          : "starting";

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setMsg("");
    try {
      const r = (await fn()) as
        { message?: string; dns?: boolean; ingress?: boolean } | undefined;
      setMsg(
        r?.message ||
          (r && "dns" in r
            ? `DNS ${r.dns ? "ok" : "pending"}, ingress ${r.ingress ? "ok" : "pending"}`
            : ""),
      );
    } catch (e) {
      void fail(e);
    }
    await queryClient.invalidateQueries({ queryKey: ["clusterData_" + cid] });
    setBusy("");
  };

  const installIngress = () =>
    run("ing", () =>
      API.installIngress(
        cid,
        pool.trim()
          ? { metallb: { addresses: pool.split(/[,\s]+/).filter(Boolean) } }
          : {},
        shared,
      ),
    );

  return (
    <>
      {w.provs.length > 1 && (
        <select
          className="rin rsel"
          aria-label="Cluster"
          value={cur}
          onChange={(e) => setH(e.target.value)}
        >
          {w.provs.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      )}

      <div className="mc">
        <div className="mt2">
          <b>CoreDNS · {state(d)}</b>
          <span>
            {d?.serviceClusterIP
              ? "Service " + d.serviceClusterIP
              : "Resolves tenant domains inside the cluster"}
            {d?.version ? " · v" + d.version : ""}
          </span>
        </div>
        {host && !d?.installed && (
          <button
            type="button"
            className="pc"
            disabled={!!busy}
            onClick={() => run("dns", () => API.installDns(cid, {}, shared))}
          >
            {busy === "dns" ? "Installing…" : "Install CoreDNS"}
          </button>
        )}
      </div>

      <div className="mc">
        <div className="mt2">
          <b>Ingress · {state(g)}</b>
          <span>
            {g?.loadBalancerIP || g?.loadBalancerHost
              ? "Public address " + (g.loadBalancerIP || g.loadBalancerHost)
              : g?.installed
                ? "Waiting for a load balancer address"
                : "Routes tenant domains to services"}
            {g?.ingressClass ? " · " + g.ingressClass : ""}
          </span>
        </div>
        {host && needsAddress && (
          <button
            type="button"
            className="pc"
            disabled={!!busy || (!!g?.installed && !pool.trim())}
            onClick={installIngress}
          >
            {busy === "ing"
              ? "Installing…"
              : g?.installed
                ? "Add address pool"
                : "Install Ingress"}
          </button>
        )}
      </div>

      {host && needsAddress && (
        <input
          className="rin"
          value={pool}
          placeholder="MetalLB address pool, if the cluster has no load balancer (optional)"
          aria-label="MetalLB address pool"
          spellCheck={false}
          onChange={(e) => setPool(e.target.value)}
        />
      )}
      {host && needsAddress && poolInput === null && endpointIp && (
        <div className="cn">
          Prefilled with the cluster's API address. Change it if ingress needs a
          different IP, or clear it if your provider supplies the load balancer.
        </div>
      )}

      {!host && (!d?.installed || !g?.installed) && (
        <div className="cn">
          The host has not finished setting up DNS and ingress on this cluster,
          so domains cannot be bound yet.
        </div>
      )}
      {msg && (
        <div className="cn" role="status">
          {msg}
        </div>
      )}
      {apps.length === 0 && (
        <div className="cn">
          Place an app on this cluster to give it a domain.
        </div>
      )}
      {apps.map((n) => {
        const b = (bindings || []).find((x) => x.projectId === slug(n));
        return (
          <BindRow
            key={n + (b?.boundFQDN || "")}
            n={n}
            b={b}
            busy={!!busy || !d?.installed || !g?.installed}
            save={(a, body) =>
              run("b" + a, () => API.setBinding(cid, slug(a), body))
            }
            remove={(a) => run("b" + a, () => API.deleteBinding(cid, slug(a)))}
          />
        );
      })}
    </>
  );
}
export function ChipList({
  title,
  help,
  items,
  placeholder,
  check,
  onChange,
  locked = [],
}: {
  title: string;
  help: string;
  items: string[];
  placeholder: string;
  check?: (t: string) => string;
  onChange: (next: string[]) => void;
  locked?: string[];
}) {
  const [v, setV] = useState(""),
    [err, setErr] = useState("");
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const t = v.trim();
    if (!t) return;
    const bad = check && check(t);
    if (bad) return setErr(bad);
    if (items.includes(t)) return setErr("Already in the list.");
    setErr("");
    setV("");
    onChange([...items, t]);
  };
  return (
    <div className="rc">
      <b>{title}</b>
      <div className="rn">{help}</div>
      <div className="chips">
        {items.length ? (
          items.map((x) => (
            <span className="chip" key={x}>
              {x}
              {locked.includes(x) ? (
                <em>you</em>
              ) : (
                <button
                  type="button"
                  aria-label={"Remove " + x}
                  onClick={() => onChange(items.filter((y) => y !== x))}
                >
                  ×
                </button>
              )}
            </span>
          ))
        ) : (
          <span className="rn">None yet</span>
        )}
      </div>
      <form className="rl" onSubmit={add}>
        <input
          className="rin"
          value={v}
          placeholder={placeholder}
          aria-label={"Add to " + title}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            setV(e.target.value);
            setErr("");
          }}
        />
        <button type="submit" className="pc">
          Add
        </button>
      </form>
      {err && <div className="cn hi">{err}</div>}
    </div>
  );
}
export function HostSettings({
  API,
  fail,
  email,
  charts,
  setCharts,
}: {
  API: PlatformApi;
  fail: Fail;
  email?: string;
  charts: string[];
  setCharts: (c: string[]) => void;
}) {
  const [perms, setPerms] = useState<string[] | null>(null),
    [hosts, setHosts] = useState<string[] | null>(null),
    [msg, setMsg] = useState("");
  useEffect(() => {
    Promise.allSettled([API.getSettings(), API.getHosts()]).then(([s, h]) => {
      setPerms(settled(s)?.tenantPermissions || []);
      setHosts(settled(h)?.hostEmails || []);
    });
  }, [API]);
  const commit =
    (
      cur: string[],
      set: (v: string[]) => void,
      fn: (next: string[]) => Promise<unknown>,
    ) =>
    async (next: string[]) => {
      set(next);
      setMsg("");
      try {
        await fn(next);
        setMsg("Saved.");
      } catch (e) {
        set(cur);
        void fail(e);
      }
    };
  if (!perms || !hosts) return <div className="cn">Loading settings…</div>;
  return (
    <>
      <ChipList
        title="Chart whitelist"
        help="Charts tenants may deploy: an oci:// URL, repo/chart, or a chart name. You can also approve charts from the Apps tab."
        items={charts}
        placeholder="openbao/openbao"
        onChange={commit(charts, setCharts, API.writeCharts)}
      />
      <ChipList
        title="Tenant permissions"
        help="Roles a tenant may request when creating an API key."
        items={perms}
        placeholder="Role name"
        onChange={commit(perms, setPerms, API.writeSettings)}
      />
      <ChipList
        title="Hosts"
        help="People with host access, by email. You cannot remove yourself."
        items={hosts}
        locked={email ? [email] : []}
        placeholder="name@company.com"
        check={(t: string) =>
          /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t) ? "" : "Enter an email address."
        }
        onChange={commit(hosts, setHosts, (next: string[]) =>
          API.writeHosts(
            email && !next.includes(email) ? [email, ...next] : next,
          ),
        )}
      />
      {msg && (
        <div className="cn" role="status">
          {msg}
        </div>
      )}
    </>
  );
}
