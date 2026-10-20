import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

/**
 * Vite Configuration for TanStack Start & React (Rule 1 & Rule 9).
 * Dynamically loads environment variables via loadEnv for proxy targets and server host.
 */
export default defineConfig(({ command, mode }) => {
  // Load environment variables from .env files
  const env = loadEnv(mode, process.cwd(), "");

  const backendTarget =
    env["VITE_BACKEND_TARGET"] ||
    env["BACKEND_URL"] ||
    (env["VITE_API_URL"] && env["VITE_API_URL"].startsWith("http") ? env["VITE_API_URL"] : "http://localhost:5000");

  const wsTarget =
    env["VITE_WS_TARGET"] ||
    env["WS_URL"] ||
    (env["VITE_WS_URL"] && (env["VITE_WS_URL"].startsWith("ws://") || env["VITE_WS_URL"].startsWith("wss://"))
      ? env["VITE_WS_URL"]
      : backendTarget.replace(/^http/, "ws"));

  const port = Number(env["VITE_PORT"] || env["PORT"] || 5173);

  return {
    resolve: {
      alias: {
        "@": "/src",
      },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    server: {
      host: true,
      port,
      allowedHosts: true,
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          configure: (proxy) => {
            proxy.on("error", (err) => {
              if ((err as NodeJS.ErrnoException)?.code === "ECONNABORTED" || (err as NodeJS.ErrnoException)?.code === "ECONNRESET") {
                return;
              }
            });
          },
        },
        "/uploads": {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
        },
        "/ws": {
          target: wsTarget,
          ws: true,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on("error", (err) => {
              if ((err as NodeJS.ErrnoException)?.code === "ECONNABORTED" || (err as NodeJS.ErrnoException)?.code === "ECONNRESET") {
                return;
              }
              console.warn("[vite] ws proxy error:", err.message);
            });
          },
        },
      },
    },
    plugins: [
      tanstackStart({
        server: { entry: "server" },
      }),
      viteReact(),
      tailwindcss(),
      tsconfigPaths(),
      ...(command === "build"
        ? [
            nitro({
              defaultPreset: "cloudflare-module",
            }),
          ]
        : []),
    ],
  };
});
