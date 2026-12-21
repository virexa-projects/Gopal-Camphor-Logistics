import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 30,
        gcTime: 1000 * 60 * 10,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 1000 * 30,
  });

  // A stale code chunk (after a hot update or new deploy) can fail to load;
  // reload once so the browser fetches the fresh version instead of a blank screen.
  if (typeof window !== "undefined") {
    const win = window as Window & { __gkChunkReload?: boolean };
    if (!win.__gkChunkReload) {
      win.__gkChunkReload = true;
      const KEY = "gk-chunk-reload-at";
      const handle = (msg: string) => {
        if (
          !/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
            msg
          )
        ) {
          return;
        }
        const last = Number(sessionStorage.getItem(KEY) || 0);
        if (Date.now() - last < 10000) return;
        sessionStorage.setItem(KEY, String(Date.now()));
        window.location.reload();
      };
      window.addEventListener("error", (e: ErrorEvent) =>
        handle(String(e.message || (e.error as Error | undefined)?.message || ""))
      );
      window.addEventListener("unhandledrejection", (e: PromiseRejectionEvent) => {
        const reason = e.reason as { message?: string } | undefined;
        handle(String(reason?.message || reason || ""));
      });
      window.addEventListener("vite:preloadError", () =>
        handle("Failed to fetch dynamically imported module")
      );
    }
  }

  return router;
};
