import React, { useEffect, useMemo, useRef } from "react";
import { type ClusterDTO } from "opentenant-platform";
import { Stage } from "../components/3d";
import { CSS } from "../components/css";
import { Elevation, Logo } from "../components/ui";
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
  appCost,
  colorFor,
  fqdn,
  isHigh,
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
import { setRunId } from "../store/slices/cluster";
import { useClusterData } from "../hooks/useClusterData";
import { Log } from "../components/log";
import { BuilderAside } from "../components/aside";
import {
  setBusy,
  setChartMeta,
  setDrawer,
  setEsoMsg,
  setInfra,
  setPicker,
  setRole,
  setRoleReady,
  setTab,
  setTip,
  setWhitelist,
  setZoom,
} from "../store/slices/ui";
import { useFail } from "../hooks/useFail";
import { TopPicker } from "../components/toppicker";
import { ToastUI } from "../components/toast";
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
  const clusters = useAppSelector((state) => state.cluster.clusterId);
  const { isPending, clusterData } = useClusterData({ API });
  const clusterShared = clusterData?.shared === true ? "shared" : "private";
  const dispatch = useAppDispatch();
  const pickRef = useRef<(x: number, y: number) => number>(() => -1);
  const w = useAppSelector((state) => state.ui.w);
  const infra = useAppSelector((state) => state.ui.infra);
  const roleReady = useAppSelector((state) => state.ui.roleReady);
  const busy = useAppSelector((state) => state.ui.busy);
  const role = useAppSelector((state) => state.ui.role);
  const whitelist = useAppSelector((state) => state.ui.whitelist);
  const drag = useAppSelector((state) => state.ui.drag);
  const zoom = useAppSelector((state) => state.ui.zoom);
  const over = useAppSelector((state) => state.ui.over);
  const picker = useAppSelector((state) => state.ui.picker);
  const drawer = useAppSelector((state) => state.ui.drawer);
  const meta = useAppSelector((state) => state.ui.meta);
  const { fail } = useFail();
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

  useMemo(() => {
    const cid = clusters;
    if (!API || !cid) return;
    Promise.allSettled([
      API.dnsStatus(cid, clusterShared),
      API.ingressStatus(cid, clusterShared),
      API.listBindings(cid),
    ]).then(([d, i, b]) => {
      console.info("loadInfra", d, i, b);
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
      .then((h) => {
        // console.info("role", h, ROLE_OVERRIDE);
        dispatch(setRole(ROLE_OVERRIDE as Role));
        API.getCharts()
          .then((c) => dispatch(setWhitelist(c?.whitelist || [])))
          .catch(() => dispatch(setWhitelist([])));
      })
      .catch(() => dispatch(setRole("tenant")))
      .finally(() => dispatch(setRoleReady(true)));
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

  /* ----- live deploy ----- */
  const deploy = async () => {
    if (!API || busy || isPending) return;
    const cid = clusters;
    if (!cid) return;
    dispatch(setBusy(true));
    try {
      const e = await API.esoStatus(
        cid,
        clusterData?.shared ? "shared" : "private",
      );
      if (!(e.installed && e.ready && e.storeReady !== false)) {
        dispatch(setEsoMsg(e.message || e.storeMessage || ""));
        dispatch(setTip("eso"));
        dispatch(setBusy(false));
        return;
      }
    } catch (x) {
      dispatch(setBusy(false));
      return fail("eso status error:" + JSON.stringify(x), cid, clusterShared);
    }
    try {
      const sh = clusterShared === "shared" ? true : false;
      console.info({ shared: sh });
      const run = await API.createRun(cid, "deploy from builder", sh);
      await API.startRun(run.id);
      dispatch(setRunId({ runId: run.id }));
    } catch (e) {
      void fail(e, cid, clusterShared);
    }
    dispatch(setBusy(false));
  };

  /* ----- drag from the drawer onto a rack ----- */
  const ghostRef = useRef<HTMLDivElement>(null);
  const racksRef = useRef(racks);
  racksRef.current = racks;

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
          <Elevation rack={racks[zoom]} onBack={() => dispatch(setZoom(-1))} />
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
                  onClick={() => dispatch(setZoom(i))}
                >
                  <Logo n={rk.h} size={16} />
                  {rk.h}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="ot-bar">
          {API && (
            <span className="ot-zl">{role === "host" ? "Host" : "Tenant"}</span>
          )}
          <button
            type="button"
            className="ot-rp"
            onClick={() => dispatch(setPicker("host"))}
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
              API
                ? (dispatch(setTab("dns")), dispatch(setDrawer(true)))
                : dispatch(setPicker("dns"))
            }
          >
            {API ? "DNS" : "+ DNS"}
          </button>
          {API && role === "host" && (
            <button
              type="button"
              className="ot-rp"
              onClick={() => {
                dispatch(setTab("settings"));
                dispatch(setDrawer(true));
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
      <Log API={API} />
      <ToastUI API={API} />
      <button
        type="button"
        className="ot-dtog"
        onClick={() => dispatch(setDrawer(!drawer))}
      >
        Marketplace
      </button>
      <BuilderAside
        ghostRef={ghostRef}
        platform={platform}
        pickRef={pickRef}
        racksRef={racksRef}
        pin={pin}
      />

      {drag && (
        <div className={"ot-ghost" + (overName ? " ok" : "")} ref={ghostRef}>
          <Logo n={drag.n} size={22} />{" "}
          {overName ? `Drop to deploy on ${overName}` : drag.n}
        </div>
      )}
      <TopPicker API={API} />
    </div>
  );
}
