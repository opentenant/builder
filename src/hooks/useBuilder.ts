import { useEffect, useMemo, useRef } from "react";
import {
  getApiKey,
  ROLE_OVERRIDE,
  type Platform,
  type Role,
} from "../api/platform";
import {
  DNSP,
  PCOL,
  RIP,
  UH,
  World,
  colorFor,
  fqdn,
  safeUrl,
  slug,
} from "../shared";
import {
  settled,
  type DnsConn,
  type DnsRecord,
  type PinChart,
  type Rack,
  type RackItem,
  type Ray,
  type Tower,
} from "../shared";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { useClusterData } from "../hooks/useClusterData";
import {
  setChartMeta,
  setDrawer,
  setInfra,
  setPicker,
  setRole,
  setRoleReady,
  setTab,
  setW,
  setWhitelist,
  setZoom,
} from "../store/slices/ui";
import { useQuery } from "@tanstack/react-query";
import { SupabaseTenantDTO } from "opentenant-platform";
import { useFail } from "./useFail";
export function useBuilder({
  pin,
  API,
}: {
  pin?: PinChart;
  API?: Platform["api"];
}) {
  const clusters = useAppSelector((state) => state.cluster.clusterId);
  const { clusterData } = useClusterData({ API });
  const clusterShared = clusterData?.shared === true ? "shared" : "private";
  const w = useAppSelector((state) => state.ui.w);
  const infra = useAppSelector((state) => state.ui.infra);
  const roleReady = useAppSelector((state) => state.ui.roleReady);
  const role = useAppSelector((state) => state.ui.role);
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const drag = useAppSelector((state) => state.ui.drag);
  const zoom = useAppSelector((state) => state.ui.zoom);
  const over = useAppSelector((state) => state.ui.over);
  const picker = useAppSelector((state) => state.ui.picker);
  const meta = useAppSelector((state) => state.ui.meta);
  const clusterDns = useAppSelector((state) => state.cluster.dns);
  const bindings = useAppSelector((state) => state.cluster.bindings);
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (pin)
      dispatch(
        setChartMeta({
          ...meta,
          [pin.n]: {
            repo: pin.repo,
            ver: pin.ver || "",
            repoUrl: safeUrl(pin.repoUrl),
          },
        }),
      );
  }, [pin]);
  const rack = w.provs[0]; // one cluster at a time
  const hydrated = useRef<string | undefined>(undefined);
  const { fail } = useFail();

  const { data: tenants, error: tenantsError } = useQuery({
    queryKey: ["tenants", clusters],
    enabled: API !== undefined && clusters !== undefined,
    queryFn: async () =>
      (await (
        await API!.listTenants(clusters!)
      ).raw.json()) as SupabaseTenantDTO[],
  });

  useEffect(() => {
    if (tenantsError) void fail(tenantsError);
  }, [tenantsError, fail]);

  /* initial display: copy the deployed tenants onto the rack, once per cluster */
  useEffect(() => {
    if (!clusters || !rack || !tenants || hydrated.current === clusters) return;
    hydrated.current = clusters;
    const place = { ...w.place };
    const order = [...w.order];
    tenants.forEach((t) => {
      // slug(n) must equal the project id, so remove and DNS binding still work
      const n = t.name && slug(t.name) === t.id ? t.name : t.id;
      place[n] = rack;
      if (!order.includes(n)) order.push(n);
    });
    dispatch(setW({ ...w, place, order }));
  }, [clusters, rack, tenants, w, dispatch]);
  
  /* ----- derived scene data ----- */
  /* live mode: DNS state and domains come from the cluster (CoreDNS status + tenant bindings), not from sample records */
  const liveRecords = useMemo<DnsRecord[]>(() => {
    if (!API) return [];
    const out: DnsRecord[] = [];
    w.provs.forEach((h) =>
      (bindings || []).forEach((b) => {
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
  }, [API, bindings, w]);
  const dns = useMemo<DnsConn | null>(
    () =>
      API
        ? clusterDns?.installed
          ? { prov: "CoreDNS", zone: "" }
          : null
        : w.dns,
    [API, clusterDns, w.dns],
  );
  const records = liveRecords;
  const racks = useMemo<Rack[]>(() => {
    const rs = w.provs.map((h, i) => {
      const on = w.order.filter((n) => w.place[n] === h),
        units = Math.max(2, (on.length >> 1) + 1);
      const items: RackItem[] = on.map((n, k) => ({
        n,
        cost: 0,
        color: colorFor(n),
        high: false,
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

  useMemo(() => {
    const cid = clusters;
    if (!API || !cid) return;
    Promise.allSettled([
      API.dnsStatus(cid, clusterShared),
      API.ingressStatus(cid, clusterShared),
      API.listBindings(cid),
    ]).then(([d, i, b]) => {
      const ing = settled(i);
      dispatch(
        setInfra({
          ...infra,
          [clusters]: {
            dns: settled(d),
            ingress: ing,
            bindings: settled(b) ?? [],
          },
        }),
      );
    });
  }, [API, clusters]);
  useEffect(() => {
    if (!API) return;
    getApiKey()
      .then(() => {
        dispatch(setRole(ROLE_OVERRIDE as Role));
        API.getCharts()
          .then((c) => dispatch(setWhitelist(c?.whitelist || [])))
          .catch(() => dispatch(setWhitelist([])));
      })
      .catch(() => dispatch(setRole("tenant")))
      .finally(() => dispatch(setRoleReady(true)));
  }, [API]);

  const opened = useRef(false);

  /* ----- drag from the drawer onto a rack ----- */
  const ghostRef = useRef<HTMLDivElement>(null);
  const racksRef = useRef(racks);
  racksRef.current = racks;
  useEffect(() => {
    if (API && roleReady && role === "tenant" && whitelist && !opened.current) {
      opened.current = true;
      setDrawer(true);
      setTab("apps");
    }
  }, [API, roleReady, role, whitelist]);

  useEffect(() => {
    if (zoom >= racks.length) dispatch(setZoom(-1));
  }, [racks.length, zoom]);

  useEffect(() => {
    const k = (e: KeyboardEvent) =>
      e.key === "Escape" &&
      (picker ? dispatch(setPicker(null)) : zoom > -1 && dispatch(setZoom(-1)));
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [picker, zoom]);

  const overName = drag && over > -1 ? racks[over]?.h : null;
  return { racks, ghostRef, racksRef, overName, tower, rays };
}
