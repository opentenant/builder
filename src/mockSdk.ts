/* In-memory stand-in for the platform, typed against the real SDK, so the demo runs the host and tenant flows with no backend.
   The data is shared between roles: a chart a host approves shows up when you switch to the tenant. */
import {
  ResponseError,
  type ClusterDTO,
  type DnsStatusDTO,
  type EsoStatusDTO,
  type IngressStatusDTO,
  type LogPiece,
  type TenantBindingDTO,
  type TF,
} from "opentenant-platform";
import type { Apis, Role } from "./platform";

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const now = () => Date.now();
interface Run {
  id: string;
  clusterId: string;
  t0: number;
  lines: string[];
}
interface Db {
  role: Role;
  whitelist: string[];
  perms: string[];
  hosts: string[];
  clusters: ClusterDTO[];
  dns: Record<string, DnsStatusDTO>;
  ingress: Record<string, IngressStatusDTO>;
  eso: Record<string, EsoStatusDTO>;
  bindings: Record<string, TenantBindingDTO[]>;
  tenants: Record<string, string[]>;
  runs: Record<string, Run>;
}
const fresh = (): Db => ({
  role: "tenant",
  whitelist: ["opentenant", "openbao/openbao"],
  perms: ["tenant:deploy"],
  hosts: ["host@demo.dev"],
  clusters: [
    {
      id: "c1",
      name: "eu-shared",
      endpoint: "https://eu-shared.demo:6443",
      serverVersion: "v1.31.2",
      valid: true,
      shared: true,
      createdAt: now(),
      updatedAt: now(),
      lastValidatedAt: now(),
    },
    {
      id: "c2",
      name: "host-private",
      endpoint: "https://host-private.demo:6443",
      serverVersion: "v1.30.5",
      valid: true,
      shared: false,
      createdAt: now(),
      updatedAt: now(),
      lastValidatedAt: now(),
    },
  ],
  dns: {
    c1: {
      installed: true,
      ready: true,
      namespace: "kube-system",
      serviceClusterIP: "10.96.0.10",
      version: "1.36.1",
    },
  },
  ingress: {
    c1: {
      installed: true,
      ready: true,
      namespace: "traefik",
      ingressClass: "traefik",
      loadBalancerIP: "203.0.113.50",
      metalbInstalled: true,
    },
  },
  eso: {
    c1: {
      installed: true,
      ready: true,
      storeReady: true,
      namespace: "external-secrets",
      storeName: "vault-backend",
      version: "0.18.2",
    },
  },
  bindings: {},
  tenants: {},
  runs: {},
});
let db = fresh();
export const setMockRole = (r: Role) => {
  db.role = r;
};
export const resetMock = () => {
  const r = db.role;
  db = fresh();
  db.role = r;
};

const deny = (msg: string) =>
  new ResponseError(
    new Response(JSON.stringify({ message: msg }), { status: 403 }),
    msg,
  );
const needHost = (what: string) => {
  if (db.role !== "host") throw deny(`Only hosts can ${what}.`);
};
const canUse = (id: string) => {
  const c = db.clusters.find((x) => x.id === id);
  if (!c || (db.role !== "host" && !c.shared))
    throw deny("That cluster is not shared with you.");
  return c;
};

export function mockApis(): Apis {
  return {
    k8s: {
      async k8sControllerListClusters() {
        await sleep(250);
        return db.role === "host" ? db.clusters : [];
      },
      async k8sControllerListSharedClusters() {
        await sleep(250);
        return db.clusters.filter((c) => c.shared);
      },
      async k8sControllerRegisterCluster({ registerClusterDTO: d }) {
        await sleep(700);
        needHost("register clusters");
        const c: ClusterDTO = {
          id: "c" + (db.clusters.length + 1),
          name: d.name,
          endpoint: `https://${d.name}.demo:6443`,
          serverVersion: "v1.31.0",
          valid: true,
          shared: d.shared,
          createdAt: now(),
          updatedAt: now(),
          lastValidatedAt: now(),
        };
        db.clusters.push(c);
        return c;
      },
      async k8sControllerGetEsoStatus({ clusterId }) {
        await sleep(200);
        canUse(clusterId);
        return (
          db.eso[clusterId] ?? {
            installed: false,
            ready: false,
            namespace: "external-secrets",
            storeName: "vault-backend",
            message: "External Secrets Operator is not installed",
          }
        );
      },
      async k8sControllerInstallEso({ clusterId }) {
        await sleep(1500);
        needHost("install External Secrets Operator");
        return (db.eso[clusterId] = {
          installed: true,
          ready: true,
          storeReady: true,
          namespace: "external-secrets",
          storeName: "vault-backend",
          version: "0.18.2",
        });
      },
    },
    dns: {
      async dnsControllerGetDnsStatus({ clusterId }) {
        await sleep(150);
        canUse(clusterId);
        return (
          db.dns[clusterId] ?? {
            installed: false,
            ready: false,
            namespace: "kube-system",
          }
        );
      },
      async dnsControllerGetIngressStatus({ clusterId }) {
        await sleep(150);
        canUse(clusterId);
        return (
          db.ingress[clusterId] ?? {
            installed: false,
            ready: false,
            namespace: "traefik",
            ingressClass: "traefik",
          }
        );
      },
      async dnsControllerListBindings({ clusterId }) {
        await sleep(150);
        canUse(clusterId);
        return db.bindings[clusterId] ?? [];
      },
      async dnsControllerSetBinding({
        clusterId,
        projectId,
        setTenantBindingDTO: b,
      }) {
        await sleep(600);
        canUse(clusterId);
        const rest = (db.bindings[clusterId] ?? []).filter(
          (x) => x.projectId !== projectId,
        );
        db.bindings[clusterId] = [
          ...rest,
          {
            projectId,
            userId: "demo",
            clusterId,
            boundFQDN: b.boundFQDN,
            boundPort: b.boundPort,
            namespace: "opentenant-" + projectId,
            serviceName: projectId,
          },
        ];
        return {
          dns: true,
          ingress: true,
          boundFQDN: b.boundFQDN,
          boundPort: b.boundPort,
          message: `${b.boundFQDN} now routes to ${projectId}.`,
        };
      },
      async dnsControllerDeleteBinding({ clusterId, projectId }) {
        await sleep(400);
        canUse(clusterId);
        db.bindings[clusterId] = (db.bindings[clusterId] ?? []).filter(
          (x) => x.projectId !== projectId,
        );
        return { deleted: true };
      },
      async dnsControllerInstallCoreDns({ clusterId }) {
        await sleep(1200);
        needHost("install CoreDNS");
        return (db.dns[clusterId] = {
          installed: true,
          ready: true,
          namespace: "kube-system",
          serviceClusterIP: "10.96.0.10",
          version: "1.36.1",
        });
      },
      async dnsControllerInstallIngress({ clusterId, installIngressDTO: d }) {
        await sleep(1500);
        needHost("install the ingress");
        return (db.ingress[clusterId] = {
          installed: true,
          ready: true,
          namespace: "traefik",
          ingressClass: "traefik",
          loadBalancerIP: "203.0.113." + (60 + db.clusters.length),
          metalbInstalled: !!d.metallb,
        });
      },
    },
    conf: {
      async confControllerGetCharts() {
        await sleep(150);
        return { whitelist: db.whitelist };
      },
      async confControllerWriteCharts({ charts }) {
        await sleep(250);
        needHost("change the chart whitelist");
        db.whitelist = charts.whitelist;
        return { tenantPermissions: db.perms };
      },
      async confControllerGetSettings() {
        await sleep(150);
        needHost("read settings");
        return { tenantPermissions: db.perms };
      },
      async confControllerWriteSettings({ settings }) {
        await sleep(250);
        needHost("change tenant permissions");
        db.perms = settings.tenantPermissions;
        return settings;
      },
      async confControllerGetHosts() {
        await sleep(150);
        needHost("read the host list");
        return { hostEmails: db.hosts } as never;
      },
      async confControllerWriteHosts({ hosts }) {
        await sleep(250);
        needHost("change the host list");
        db.hosts = hosts.hostEmails;
        return { tenantPermissions: db.perms };
      },
    },
    tenants: {
      async tenantControllerConnectProject({
        clusterId,
        projectId,
        connectProjectDTO: b,
      }) {
        await sleep(500);
        canUse(clusterId);
        if (
          !db.whitelist.some(
            (w) => w === b.chartSource || w.split("/").pop() === b.chartSource,
          )
        )
          throw deny(`${b.chartSource} is not on the chart whitelist.`);
        const l = (db.tenants[clusterId] ??= []);
        if (!l.includes(projectId)) l.push(projectId);
      },
      async tenantControllerToggleTenant({
        clusterId,
        id,
        status,
      }: {
        clusterId: string;
        id: string;
        status: "on" | "off";
      }) {
        await sleep(300);
        canUse(clusterId);
        if (status === "off")
          db.tenants[clusterId] = (db.tenants[clusterId] ?? []).filter(
            (x) => x !== id,
          );
      },
    },
    runs: {
      async tFControllerCreateRun({ tfRunDTO: d }) {
        await sleep(300);
        canUse(d.clusterId);
        const id = "run-" + (Object.keys(db.runs).length + 1),
          t0 = now();
        const rel = (db.tenants[d.clusterId] ?? []).map(
          (p) => `  + helm_release.${p} will be created`,
        );
        const lines = [
          "$ terraform init",
          "  + Installing providers",
          "$ terraform plan",
          ...rel,
          `Plan: ${rel.length} to add, 0 to change, 0 to destroy.`,
          "$ terraform apply",
          ...rel.map((l) => l.replace("will be created", "created")),
          "  + Apply complete",
        ];
        db.runs[id] = { id, clusterId: d.clusterId, t0, lines };
        return {
          id,
          title: d.title,
          project: "demo",
          status: "running",
          cluster: d.clusterId,
          _public: false,
          userId: "demo",
          progress: 0,
          data: {},
          result: {},
          date: new Date(t0),
        } satisfies TF;
      },
      async tFControllerStartRun() {
        await sleep(200);
        return {} as TF;
      },
      async tFControllerGetRun({ runId }) {
        await sleep(150);
        const r = db.runs[runId];
        return {
          id: runId,
          title: "",
          project: "demo",
          status:
            now() - r.t0 > r.lines.length * 800 + 400 ? "succeeded" : "running",
          cluster: r.clusterId,
          _public: false,
          userId: "demo",
          progress: 0,
          data: {},
          result: {},
          date: new Date(r.t0),
        };
      },
      async tFControllerRenderLogs({ id, from }) {
        await sleep(150);
        const r = db.runs[id],
          f = new Date(from).getTime();
        const logs: LogPiece[] = r.lines
          .map((l, i) => ({
            id: `${id}-${i}`,
            logs: l,
            tf: id,
            userId: "demo",
            date: new Date(r.t0 + (i + 1) * 800),
          }))
          .filter((p) => p.date.getTime() > f && p.date.getTime() <= now());
        return { logs };
      },
    },
  };
}
