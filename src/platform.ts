import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  Configuration,
  ConfApi,
  DnsApi,
  K8sApi,
  TenantApi,
  TFApi,
  TFControllerRenderLogsDirectionEnum,
  TfRunDTOStatusEnum,
  ApiKeyApi,
  type ConnectProjectDTO,
  type Hosts,
  type InstallCoreDnsDTO,
  type InstallEsoDTO,
  type InstallIngressDTO,
  type Middleware,
  type SetTenantBindingDTO,
} from "opentenant-platform";

export type Role = "host" | "tenant";

const env = import.meta.env;
export const BASE_PATH = env.VITE_PLATFORM_URL || "";
export const API_KEY_HEADER = env.VITE_API_KEY_HEADER || "x-api-key";
export const ROLE_OVERRIDE: Role | undefined =
  env.VITE_ROLE === "host" || env.VITE_ROLE === "tenant"
    ? env.VITE_ROLE
    : undefined;

export const supabase: SupabaseClient | null =
  env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY
    ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
    : null;

/* ---------------- auth: JWT for reads, an API key (minted for the signed-in user) for writes ---------------- */
export async function getToken(): Promise<string> {
  const { data } = await supabase!.auth.getSession();
  if (!data.session) throw new Error("Signed out");
  return data.session.access_token;
}

const KEY_STORE = "ot_api_key";
let keyPromise: Promise<string> | null = null;
let ApiKeyApiInstance: ApiKeyApi | undefined;
async function mintApiKey(): Promise<string> {
  const { data } = await supabase!.auth.getSession();
  if (!data.session) throw new Error("Signed out");
  const stored = sessionStorage.getItem(KEY_STORE);
  if (stored) {
    const s = JSON.parse(stored) as { user: string; key: string };
    if (s.user === data.session.user.id) return s.key;
  }
  const res = await ApiKeyApiInstance?.apiKeyControllerCreate({
    createApiKeyBodyDTO: { roles: ["admin"], expiration: 9999999999 },
  });
  console.info({ apikey: res });
  const body = res as { apikey: string };
  if (!body.apikey) throw new Error("The platform did not return an API key");
  sessionStorage.setItem(
    KEY_STORE,
    JSON.stringify({ user: data.session.user.id, key: body.apikey }),
  );
  return body.apikey;
}
/** One shared request, minted on first write and reused for the rest of the session. */
export const getApiKey = (): Promise<string> =>
  (keyPromise ??= mintApiKey().catch((e) => {
    keyPromise = null;
    throw e;
  }));
export const clearApiKey = (): void => {
  keyPromise = null;
  sessionStorage.removeItem(KEY_STORE);
};

/* ---------------- the SDK, as the builder uses it ---------------- */
export interface Apis {
  k8s: Pick<
    K8sApi,
    | "k8sControllerListClusters"
    | "k8sControllerListSharedClusters"
    | "k8sControllerRegisterCluster"
    | "k8sControllerGetEsoStatus"
    | "k8sControllerInstallEso"
  >;
  dns: Pick<
    DnsApi,
    | "dnsControllerGetDnsStatus"
    | "dnsControllerGetIngressStatus"
    | "dnsControllerListBindings"
    | "dnsControllerSetBinding"
    | "dnsControllerDeleteBinding"
    | "dnsControllerInstallCoreDns"
    | "dnsControllerInstallIngress"
  >;
  conf: Pick<
    ConfApi,
    | "confControllerGetCharts"
    | "confControllerWriteCharts"
    | "confControllerGetSettings"
    | "confControllerWriteSettings"
    | "confControllerGetHosts"
    | "confControllerWriteHosts"
  >;
  tenants: Pick<
    TenantApi,
    "tenantControllerConnectProject" | "tenantControllerToggleTenant"
  >;
  runs: Pick<
    TFApi,
    | "tFControllerCreateRun"
    | "tFControllerStartRun"
    | "tFControllerGetRun"
    | "tFControllerRenderLogs"
  >;
}

const isWrite = (m?: string) =>
  !["GET", "HEAD", "OPTIONS"].includes((m || "GET").toUpperCase());

/** Real SDK instances. Every request carries the JWT; writes also carry the API key. */
export function liveApis(basePath: string): Apis {
  const stamp = (h: Headers, key: string) => {
    if (API_KEY_HEADER.toLowerCase() === "authorization")
      h.set("Authorization", "Bearer " + key);
    else h.set(API_KEY_HEADER, key);
  };
  const middleware: Middleware = {
    pre: async (ctx) => {
      // console.info('middle ctx', ctx)
      const isApiKeyManaged =
        ctx.url.search("conf") > -1 || ctx.url.search("k8s") > -1;
      const headers = new Headers(ctx.init.headers);
      if (isApiKeyManaged)
        headers.set("Authorization", "Bearer " + (await getApiKey()));
      else headers.set("Authorization", "Bearer " + (await getToken()));
      return { url: ctx.url, init: { ...ctx.init, headers } };
    },
    /* a key that expired or was revoked: mint a new one and repeat the write once */
    post: async (ctx) => {
      if (ctx.response.status !== 401 || !isWrite(ctx.init.method)) return;
      clearApiKey();
      const headers = new Headers(ctx.init.headers);
      stamp(headers, await getApiKey());
      return ctx.fetch(ctx.url, { ...ctx.init, headers });
    },
  };
  const conf = new Configuration({ basePath, middleware: [middleware] });
  ApiKeyApiInstance = new ApiKeyApi(conf);
  return {
    k8s: new K8sApi(conf),
    dns: new DnsApi(conf),
    conf: new ConfApi(conf),
    tenants: new TenantApi(conf),
    runs: new TFApi(conf),
  };
}

/* ---------------- adapter: short names and one place to fix a renamed parameter ---------------- */
export function createPlatformApi(a: Apis) {
  return {
    listClusters: () => a.k8s.k8sControllerListClusters(),
    listSharedClusters: () => a.k8s.k8sControllerListSharedClusters(),
    registerCluster: (name: string, kubeconfig: string, shared: boolean) =>
      a.k8s.k8sControllerRegisterCluster({
        registerClusterDTO: { name, kubeconfig, shared },
      }),
    esoStatus: (clusterId: string) =>
      a.k8s.k8sControllerGetEsoStatus({ clusterId }),
    installEso: (clusterId: string, installEsoDTO: InstallEsoDTO = {}) =>
      a.k8s.k8sControllerInstallEso({ clusterId, installEsoDTO }),

    dnsStatus: (clusterId: string) =>
      a.dns.dnsControllerGetDnsStatus({ clusterId }),
    ingressStatus: (clusterId: string) =>
      a.dns.dnsControllerGetIngressStatus({ clusterId }),
    listBindings: (clusterId: string) =>
      a.dns.dnsControllerListBindings({ clusterId }),
    setBinding: (
      clusterId: string,
      projectId: string,
      setTenantBindingDTO: SetTenantBindingDTO,
    ) =>
      a.dns.dnsControllerSetBinding({
        clusterId,
        projectId,
        setTenantBindingDTO,
      }),
    deleteBinding: (clusterId: string, projectId: string) =>
      a.dns.dnsControllerDeleteBinding({ clusterId, projectId }),
    installDns: (
      clusterId: string,
      installCoreDnsDTO: InstallCoreDnsDTO = {},
    ) => a.dns.dnsControllerInstallCoreDns({ clusterId, installCoreDnsDTO }),
    installIngress: (
      clusterId: string,
      installIngressDTO: InstallIngressDTO = {},
    ) => a.dns.dnsControllerInstallIngress({ clusterId, installIngressDTO }),

    getCharts: () => a.conf.confControllerGetCharts(),
    writeCharts: (whitelist: string[]) =>
      a.conf.confControllerWriteCharts({ charts: { whitelist } }),
    getSettings: () => a.conf.confControllerGetSettings(),
    writeSettings: (tenantPermissions: string[]) =>
      a.conf.confControllerWriteSettings({ settings: { tenantPermissions } }),
    /* the spec declares GET /conf/hosts as returning Settings, but the body is { hostEmails } */
    getHosts: async () =>
      (await a.conf.confControllerGetHosts()) as unknown as Partial<Hosts>,
    writeHosts: (hostEmails: string[]) =>
      a.conf.confControllerWriteHosts({ hosts: { hostEmails } }),

    connect: (
      clusterId: string,
      projectId: string,
      connectProjectDTO: ConnectProjectDTO,
    ) =>
      a.tenants.tenantControllerConnectProject({
        clusterId,
        projectId,
        connectProjectDTO,
      }),
    toggle: (clusterId: string, id: string, status: "on" | "off") =>
      a.tenants.tenantControllerToggleTenant({ clusterId, id, status }),
    createRun: (clusterId: string, title: string) =>
      a.runs.tFControllerCreateRun({
        tfRunDTO: {
          clusterId,
          title,
          _public: false,
          status: TfRunDTOStatusEnum.Running,
          startedAt: Date.now(),
        },
      }),
    /* the spec has no body for PUT /k8s/terraform/runs, so the run id goes through initOverrides */
    startRun: (id: string) =>
      a.runs.tFControllerStartRun({
        body: JSON.stringify({ id }),
        headers: { "Content-Type": "application/json" },
      }),
    getRun: (runId: string) => a.runs.tFControllerGetRun({ runId }),
    logs: (id: string, from: Date) =>
      a.runs.tFControllerRenderLogs({
        id,
        direction: TFControllerRenderLogsDirectionEnum.Asc,
        from: from.toISOString(),
      }),
  };
}
export type PlatformApi = ReturnType<typeof createPlatformApi>;

/** What the builder receives in live and demo-with-roles modes. */
export interface Platform {
  api: PlatformApi;
  email?: string;
  role?: Role;
}
