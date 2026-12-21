import { defineConfig, loadEnv, createLogger } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";

// Custom logger to silence benign WebSocket proxy disconnect/abort logs (e.g. browser reload/tab close)
const defaultLogger = createLogger();
const originalLoggerError = defaultLogger.error.bind(defaultLogger);

defaultLogger.error = (msg, options) => {
  if (
    msg.includes("ECONNABORTED") ||
    msg.includes("ECONNRESET") ||
    msg.includes("EPIPE") ||
    msg.includes("ws proxy socket error") ||
    msg.includes("ws proxy error")
  ) {
    return;
  }
  originalLoggerError(msg, options);
};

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
    (env["VITE_API_URL"] && env["VITE_API_URL"].startsWith("http") ? env["VITE_API_URL"] : "http://localhost:5001");

  const wsTarget =
    env["VITE_WS_TARGET"] ||
    env["WS_URL"] ||
    (env["VITE_WS_URL"] && (env["VITE_WS_URL"].startsWith("ws://") || env["VITE_WS_URL"].startsWith("wss://"))
      ? env["VITE_WS_URL"]
      : backendTarget.replace(/^http/, "ws"));

  const port = Number(env["VITE_PORT"] || env["PORT"] || 5173);

  return {
    customLogger: defaultLogger,
    resolve: {
      tsconfigPaths: true,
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
    optimizeDeps: {
      // Pre-bundle ALL route/UI dependencies upfront so Vite dev never forces a full page reload on first navigation
      include: [
        "lucide-react",
        "@simplewebauthn/browser",
        "@tanstack/react-query",
        "@tanstack/react-router",
        "@radix-ui/react-alert-dialog",
        "@radix-ui/react-dialog",
        "@radix-ui/react-dropdown-menu",
        "@radix-ui/react-label",
        "@radix-ui/react-popover",
        "@radix-ui/react-select",
        "@radix-ui/react-slot",
        "class-variance-authority",
        "clsx",
        "date-fns",
        "formik",
        "recharts",
        "sonner",
        "tailwind-merge",
        "zod",
        "zustand",
        "zustand/middleware",
      ],
    },
    server: {
      host: true,
      port,
      allowedHosts: true,
      warmup: {
        clientFiles: [
          "./src/routes/**/*.tsx",
          "./src/components/admin-*.tsx",
          "./src/components/order-desk.tsx",
          "./src/components/orders-history-page.tsx",
        ],
      },
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
          secure: false,
          configure: (proxy) => {
            proxy.on("error", (err) => {
              const code = (err as NodeJS.ErrnoException)?.code;
              const msg = err.message || "";
              if (
                code === "ECONNABORTED" ||
                code === "ECONNRESET" ||
                code === "EPIPE" ||
                msg.includes("ECONNABORTED") ||
                msg.includes("ECONNRESET") ||
                msg.includes("EPIPE")
              ) {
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
              const code = (err as NodeJS.ErrnoException)?.code;
              const msg = err.message || "";
              if (
                code === "ECONNABORTED" ||
                code === "ECONNRESET" ||
                code === "EPIPE" ||
                msg.includes("ECONNABORTED") ||
                msg.includes("ECONNRESET") ||
                msg.includes("EPIPE")
              ) {
                return;
              }
              console.warn("[vite] ws proxy error:", msg);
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
      ...(command === "build"
        ? [
            nitro({
              defaultPreset: env["NITRO_PRESET"] || process.env["NITRO_PRESET"] || "node_server",
            }),
          ]
        : []),
    ],
  };
});
