/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_PLATFORM_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  readonly VITE_API_KEY_HEADER?: string;
  readonly VITE_ROLE?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
