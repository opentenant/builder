import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

/* Dev proxy: set VITE_PLATFORM_URL=/api and PLATFORM_TARGET=https://your-platform to avoid CORS while developing. */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react()],
    server: env.PLATFORM_TARGET
      ? { proxy: { "/api": { target: env.PLATFORM_TARGET, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/api/, "") } } }
      : {},
  };
});
