import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  Configuration,
  ConfApi,
  DnsApi,
  K8sApi,
  TenantApi,
  TFApi,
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
export let ROLE_OVERRIDE: Role | undefined = undefined;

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

async function mintAdminApiKey() {
  const res = await ApiKeyApiInstance?.apiKeyControllerCreate({
    createApiKeyBodyDTO: { roles: ["admin"], expiration: 9999999999 },
  });
  const body = res as { apikey: string; data: { roles: string[] } };
  return body;
}

async function mintTenantApiKey() {
  const res = await ApiKeyApiInstance?.apiKeyControllerCreate({
    createApiKeyBodyDTO: {
      roles: ["k8s:r", "conf:charts"],
      expiration: 9999999999,
    },
  });
  const body = res as { apikey: string; data: { roles: string[] } };
  return body;
}

async function mintApiKey(): Promise<string> {
  const { data } = await supabase!.auth.getSession();
  if (!data.session) throw new Error("Signed out");
  const stored = sessionStorage.getItem(KEY_STORE);
  if (stored) {
    const s = JSON.parse(stored) as {
      user: string;
      key: string;
      roles: string[];
    };
    // console.info({ s });
    if (s.roles?.[0] === "admin") ROLE_OVERRIDE = "host";

    if (s.user === data.session.user.id) return s.key;
  }
  let body: { apikey: string; data: { roles: string[] } } | undefined;
  try {
    body = await mintAdminApiKey();
    ROLE_OVERRIDE = "host";
  } catch (err) {
    console.error("mint admin api key error", err);
    try {
      body = await mintTenantApiKey();
      ROLE_OVERRIDE = "tenant";
    } catch (err) {
      console.error("mint tenant api key error", err);
    }
  }
  if (!body?.apikey) throw new Error("The platform did not return an API key");
  sessionStorage.setItem(
    KEY_STORE,
    JSON.stringify({
      user: data.session.user.id,
      key: body.apikey,
      roles: body.data.roles,
    }),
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
  k8s: K8sApi;
  dns: DnsApi;
  conf: ConfApi;
  tenants: TenantApi;
  runs: TFApi;
  role: Role | undefined;
}

/** Real SDK instances. Every request carries the JWT; writes also carry the API key. */
export function liveApis(basePath: string): Apis {
  const middleware: Middleware = {
    pre: async (ctx) => {
      const isApiKeyManaged =
        ctx.url.search("conf") > -1 ||
        (ctx.url.search("k8s") > -1 && ctx.url.search("terraform") == -1);
      const headers = new Headers(ctx.init.headers);
      if (isApiKeyManaged)
        headers.set("Authorization", "Bearer " + (await getApiKey()));
      else headers.set("Authorization", "Bearer " + (await getToken()));
      return { url: ctx.url, init: { ...ctx.init, headers } };
    },
  };
  const conf = new Configuration({ basePath, middleware: [middleware] });
  ApiKeyApiInstance = new ApiKeyApi(conf);
  //THIS ENABLES BACKGROUND FETCH OF APIKEY FOR ROLE MATCHING
  getApiKey(); // eslint-disable-line
  return {
    k8s: new K8sApi(conf),
    dns: new DnsApi(conf),
    conf: new ConfApi(conf),
    tenants: new TenantApi(conf),
    runs: new TFApi(conf),
    role: ROLE_OVERRIDE,
  };
}

/* ---------------- adapter: short names and one place to fix a renamed parameter ---------------- */
export function createPlatformApi(a: Apis) {
  return {
    listClusters: () => a.k8s.k8sControllerListClusters(),
    listSharedClusters: () => a.k8s.k8sControllerListSharedClusters(),
    getSharedCluster: (clusterId: string) =>
      a.k8s.k8sControllerGetSharedCluster({ clusterId }),
    getCluster: (clusterId: string) =>
      a.k8s.k8sControllerGetCluster({ clusterId }),
    registerCluster: (name: string, kubeconfig: string, shared: boolean) =>
      a.k8s.k8sControllerRegisterCluster({
        registerClusterDTO: { name, kubeconfig, shared },
      }),
    esoStatus: (clusterId: string, shared: "private" | "shared") =>
      a.k8s.k8sControllerGetEsoStatus({ clusterId, shared }),
    installEso: (
      clusterId: string,
      installEsoDTO: InstallEsoDTO = {},
      shared: "private" | "shared",
    ) => a.k8s.k8sControllerInstallEso({ clusterId, installEsoDTO, shared }),

    dnsStatus: (clusterId: string, shared: "private" | "shared") =>
      a.dns.dnsControllerGetDnsStatus({ clusterId, shared }),
    ingressStatus: (clusterId: string, shared: "private" | "shared") =>
      a.dns.dnsControllerGetIngressStatus({ clusterId, shared }),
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
      shared: "private" | "shared",
    ) =>
      a.dns.dnsControllerInstallCoreDns({
        clusterId,
        installCoreDnsDTO,
        shared,
      }),
    listTenants: (clusterId: string) =>
      a.tenants.tenantControllerListTenantsRaw({ id: clusterId, clusterId }),
    installIngress: (
      clusterId: string,
      installIngressDTO: InstallIngressDTO = {},
      shared: "private" | "shared",
    ) =>
      a.dns.dnsControllerInstallIngress({
        clusterId,
        installIngressDTO,
        shared,
      }),
    // getCluster(clusterId:string, shared: "private" | "shared" ) => {a.k8s.k8sControllerGetEsoStatus({ clusterId, shared })},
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
    createRun: (clusterId: string, title: string, shared: boolean) =>
      a.runs.tFControllerCreateRun({
        tfRunDTO: {
          clusterId,
          title,
          shared: shared === true ? true : false,
          _public: false,
          status: "created" as TfRunDTOStatusEnum,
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
    logs: (id: string, from: string) =>
      a.runs.tFControllerRenderLogs({
        id,
        direction: "ASC",
        from,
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
