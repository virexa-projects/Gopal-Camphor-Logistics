import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { gzipResponseMiddleware } from "../src/utils/compression.js";
import {
  TtlCache,
  evictAuthCache,
  getCachedAuthRecord,
  setCachedAuthRecord,
} from "../src/utils/read-cache.js";

describe("read-cache and auth micro-cache", () => {
  it("coalesces concurrent getOrLoad calls into one DB loader and prevents stale writes after invalidation", async () => {
    const cache = new TtlCache<string>(10);
    let resolveSlow!: (v: string) => void;
    const slowPromise = new Promise<string>((r) => {
      resolveSlow = r;
    });
    const loader = vi.fn(() => slowPromise);

    const p1 = cache.getOrLoad("products:active", 5_000, loader);
    const p2 = cache.getOrLoad("products:active", 5_000, loader);
    expect(loader).toHaveBeenCalledTimes(1);

    // Simulate a mutation invalidating the cache while the initial read is still in flight.
    cache.deleteByPrefix("products:");
    resolveSlow("stale-value");

    await expect(p1).resolves.toBe("stale-value");
    await expect(p2).resolves.toBe("stale-value");
    // The stale in-flight value must not remain cached after invalidation.
    expect(cache.get("products:active")).toBeUndefined();
  });

  it("evicts cached auth sessions immediately by userId, deviceId, or jti", () => {
    const expiresAt = Date.now() + 60_000;
    setCachedAuthRecord("jti-1", {
      id: "user-1",
      phone: "9000000001",
      role: "marketing",
      sessionId: "jti-1",
      deviceId: "dev-1",
      sessionExpiresAtMs: expiresAt,
    });
    expect(getCachedAuthRecord("jti-1")?.phone).toBe("9000000001");

    evictAuthCache({ userId: "user-1" });
    expect(getCachedAuthRecord("jti-1")).toBeUndefined();
  });
});

describe("gzipResponseMiddleware", () => {
  it("compresses JSON payloads >= 1KB while skipping small responses and Excel downloads", async () => {
    const app = express();
    app.use(gzipResponseMiddleware);
    app.get("/large-json", (_req, res) => {
      res.json({ items: Array.from({ length: 80 }, (_, i) => ({ id: i, name: `Product ${i}` })) });
    });
    app.get("/small-json", (_req, res) => {
      res.json({ ok: true });
    });
    app.get("/xlsx", (_req, res) => {
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.send(Buffer.alloc(2048, 0x50));
    });

    const largeRes = await request(app).get("/large-json").set("Accept-Encoding", "gzip");
    expect(largeRes.status).toBe(200);
    expect(largeRes.headers["content-encoding"]).toBe("gzip");
    expect(largeRes.body.items).toHaveLength(80);

    const smallRes = await request(app).get("/small-json").set("Accept-Encoding", "gzip");
    expect(smallRes.status).toBe(200);
    expect(smallRes.headers["content-encoding"]).toBeUndefined();

    const xlsxRes = await request(app).get("/xlsx").set("Accept-Encoding", "gzip");
    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers["content-encoding"]).toBeUndefined();
  });
});

