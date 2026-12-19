/* Data, types and pure helpers shared by the builder, the scene and the panels. */
export const HUB = "https://artifacthub.io/api/v1/packages/";

export type Cat = "mon" | "sec" | "ci" | "net" | "db" | "";
export interface Chart {
  n: string;
  pub: string;
  repo: string;
  st: string;
  ver: string;
  cat: Cat;
}
export const CHARTS: Chart[] = [
  {
    n: "kube-prometheus-stack",
    pub: "Prometheus",
    repo: "prometheus-community",
    st: "1.24K",
    ver: "93.3.1",
    cat: "mon",
  },
  {
    n: "cert-manager",
    pub: "cert-manager",
    repo: "cert-manager",
    st: "999",
    ver: "1.21.3",
    cat: "sec",
  },
  {
    n: "argo-cd",
    pub: "Argo Project",
    repo: "argo",
    st: "866",
    ver: "10.18.1",
    cat: "ci",
  },
  {
    n: "ingress-nginx",
    pub: "Kubernetes",
    repo: "ingress-nginx",
    st: "814",
    ver: "4.15.1",
    cat: "net",
  },
  {
    n: "prometheus",
    pub: "Prometheus",
    repo: "prometheus-community",
    st: "559",
    ver: "29.47.2",
    cat: "mon",
  },
  {
    n: "redis",
    pub: "Bitnami",
    repo: "bitnami",
    st: "507",
    ver: "28.3.12",
    cat: "db",
  },
  {
    n: "traefik",
    pub: "Traefik Labs",
    repo: "traefiklabs",
    st: "432",
    ver: "42.4.1",
    cat: "net",
  },
  {
    n: "postgresql",
    pub: "Bitnami",
    repo: "bitnami",
    st: "431",
    ver: "18.12.20",
    cat: "db",
  },
  {
    n: "kubernetes-dashboard",
    pub: "Helm",
    repo: "k8s-dashboard",
    st: "365",
    ver: "7.14.0",
    cat: "",
  },
  {
    n: "loki",
    pub: "Grafana",
    repo: "grafana",
    st: "332",
    ver: "7.6.0",
    cat: "mon",
  },
  {
    n: "metrics-server",
    pub: "Kubernetes SIGs",
    repo: "metrics-server",
    st: "320",
    ver: "3.14.0",
    cat: "mon",
  },
  {
    n: "vault",
    pub: "HashiCorp",
    repo: "hashicorp",
    st: "299",
    ver: "0.34.1",
    cat: "sec",
  },
];
const CATC: Record<Cat, string> = {
  mon: "#f58220",
  sec: "#e0457b",
  ci: "#7c5cff",
  net: "#14b8a6",
  db: "#3ecf8e",
  "": "#64748b",
};
const PALS = [
  "#7c5cff",
  "#14b8a6",
  "#f58220",
  "#e0457b",
  "#3ecf8e",
  "#2f6bff",
  "#d97706",
  "#64748b",
];
export const PLATFORM: { n: string; sub: string }[] = [
  { n: "Keycloak", sub: "Keycloak · Single sign-on, one realm per tenant" },
  { n: "Vault", sub: "HashiCorp · One secrets path and policy per tenant" },
  { n: "Otari", sub: "Mozilla AI · One endpoint for your coding agent" },
];
const KNOWN: Record<string, string> = {
  Keycloak: "#00a5c9",
  Vault: "#ffcf25",
  vault: "#ffcf25",
  "acme-web": "#64748b",
};
CHARTS.forEach((c) => (KNOWN[c.n] = CATC[c.cat]));

/* mutable on purpose: platform clusters register themselves as racks at runtime */
export type Rates = [
  number,
  number,
  number,
]; /* $ per vCPU, GB RAM and GB disk per month */
export const HOSTR: Record<string, Rates> = {
  Hetzner: [3.2, 0.9, 0.05],
  OVHcloud: [4, 1.1, 0.06],
  AWS: [24, 3.2, 0.11],
};
export const PCOL: Record<string, string> = {
  Hetzner: "#d50c2d",
  OVHcloud: "#123f6d",
  AWS: "#2b3a4d",
};
export const RIP: Record<string, string> = {
  Hetzner: "203.0.113.10",
  OVHcloud: "198.51.100.20",
  AWS: "192.0.2.30",
};
export const DEMO_HOSTS = ["AWS", "Hetzner", "OVHcloud"];
export const PROF: Record<string, Rates> = {
  "kube-prometheus-stack": [2, 4, 50],
  "cert-manager": [0.1, 0.2, 0],
  "argo-cd": [0.5, 1, 5],
  "ingress-nginx": [0.2, 0.3, 0],
  prometheus: [1, 2, 30],
  redis: [0.25, 0.5, 8],
  traefik: [0.2, 0.25, 0],
  postgresql: [1, 2, 40],
  loki: [1, 2, 50],
  "metrics-server": [0.1, 0.2, 0],
  vault: [0.5, 1, 10],
  Keycloak: [1, 1.5, 10],
  Vault: [0.5, 1, 10],
  Otari: [0.5, 0.5, 5],
};
export const DNSP: Record<string, string> = {
  CoreDNS: "#1c7ed6",
  Cloudflare: "#f6821f",
  "Route 53": "#8c4fff",
  "Hetzner DNS": "#d50c2d",
  "OVHcloud DNS": "#123f6d",
};
export const HIGH = 25;
export const UH = 1.1;

/* ---------------- types ---------------- */
export interface DnsConn {
  prov: string;
  zone: string;
}
export interface DnsRecord {
  id: number | string;
  host?: string;
  fqdn?: string;
  ip: string;
  svc: string | null;
  auto?: boolean;
}
export interface World {
  provs: string[];
  place: Record<string, string>;
  order: string[];
  dns: DnsConn | null;
  records: DnsRecord[];
}
export interface RackItem {
  n: string;
  cost: number;
  color: string;
  high: boolean;
  ip: string;
  domains: string[];
  slot: number;
}
export interface Rack {
  h: string;
  i: number;
  px: number;
  units: number;
  top: number;
  ip: string;
  color: string;
  items: RackItem[];
  extra: string[];
  sub: number;
}
export interface Tower {
  color: string;
  label: string;
  empty: string;
}
export interface Ray {
  to: [number, number, number];
}
export interface CardItem {
  n: string;
  repo?: string;
  sub: string;
  desc?: string;
  pin?: boolean;
}
export interface ChartMeta {
  repo: string;
  repoUrl?: string;
  ver: string;
  source?: string;
}
export interface PinChart {
  n: string;
  repo: string;
  pub?: string;
  ver?: string;
  d?: string;
  repoUrl?: string;
}

/* ---------------- helpers ---------------- */
export const slug = (s: string): string =>
  String(s)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");
export const lbl = (s: string): string =>
  slug(s).replace(/^-+|-+$/g, "") || "app";
export const fmt = (n: number): string =>
  "$" + (n >= 100 ? Math.round(n) : n.toFixed(2));
const hashN = (s: string): number => {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return h;
};
export const colorFor = (n: string): string =>
  KNOWN[n] || PALS[hashN(String(n)) % PALS.length];
export const lum = (h: string): number =>
  (0.2126 * parseInt(h.slice(1, 3), 16) +
    0.7152 * parseInt(h.slice(3, 5), 16) +
    0.0722 * parseInt(h.slice(5, 7), 16)) /
  255;
export const safeUrl = (u?: string | null): string =>
  /^https?:\/\//i.test(u || "") ? (u as string) : "";
export const cleanZone = (z: string): string =>
  String(z || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "");
export const okZone = (z: string): boolean =>
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(z);
export const appCost = (n: string, h: string): number => {
  const p = PROF[n] || [0.3, 0.5, 5],
    r = HOSTR[h];
  return p[0] * r[0] + p[1] * r[1] + p[2] * r[2];
};
export const cheapest = (n: string): { h: string; c: number } =>
  Object.keys(HOSTR)
    .map((h) => ({ h, c: appCost(n, h) }))
    .sort((a, b) => a.c - b.c)[0];
export const isHigh = (n: string, h: string): boolean =>
  appCost(n, h) > HIGH && cheapest(n).h !== h;
export const fqdn = (r: DnsRecord, dns: DnsConn): string =>
  r.fqdn || (r.host && r.host !== "@" ? r.host + "." : "") + dns.zone;
let RID = 0;
export const nextId = (): number => ++RID;
export const uniqHost = (recs: DnsRecord[], base: string): string => {
  let h = base,
    i = 2;
  while (recs.some((r) => r.host === h)) h = base + "-" + i++;
  return h;
};

/** A whitelist entry is an OCI url, "repo/chart" (Artifact Hub), or a bare chart name. */
export interface ParsedChart {
  key: string;
  n: string;
  repo: string;
  source: string;
  oci?: boolean;
}
export const parseChart = (e: string): ParsedChart => {
  const t = String(e).trim();
  if (/^oci:\/\//i.test(t))
    return {
      key: t,
      n: t.replace(/\/+$/, "").split("/").pop() || t,
      repo: "",
      source: t,
      oci: true,
    };
  const m = /^([^/]+)\/([^/]+)$/.exec(t);
  return m
    ? { key: t, n: m[2], repo: m[1], source: m[2] }
    : { key: t, n: t, repo: "", source: t };
};

/* per-cluster state loaded from the platform */
import type {
  DnsStatusDTO,
  IngressStatusDTO,
  TenantBindingDTO,
} from "opentenant-platform";
export interface Infra {
  dns?: DnsStatusDTO;
  ingress?: IngressStatusDTO;
  bindings: TenantBindingDTO[];
}
export type Fail = (e: unknown) => void | Promise<void>;

/** The value of a fulfilled Promise.allSettled entry, or undefined. */
export const settled = <T>(r: PromiseSettledResult<T>): T | undefined =>
  r.status === "fulfilled" ? r.value : undefined;

/* the parts of Artifact Hub's package JSON the builder reads */
export interface HubRepo {
  name?: string;
  url?: string;
  organization_display_name?: string;
  user_alias?: string;
}
export interface HubPkg {
  name?: string;
  version?: string;
  description?: string;
  stars?: number;
  repository?: HubRepo;
}
