import type { UserRole } from "../models/user.model.js";

/**
 * Bounded in-memory TTL cache with singleflight request coalescing and
 * generation-based mutation guards. Avoids external cache infrastructure
 * while eliminating duplicate MongoDB and filesystem reads on hot routes.
 */

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class TtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();
  private readonly generations = new Map<string, number>();

  constructor(private readonly maxEntries = 500) {}

  private gen(key: string): number {
    return this.generations.get(key) ?? 0;
  }

  private bumpKey(key: string): void {
    this.generations.set(key, this.gen(key) + 1);
  }

  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number): T {
    if (ttlMs <= 0) return value;
    if (!this.store.has(key) && this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
    return value;
  }

  delete(key: string): void {
    this.bumpKey(key);
    this.store.delete(key);
    this.inFlight.delete(key);
  }

  deleteByPrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.bumpKey(key);
        this.store.delete(key);
      }
    }
    for (const key of this.inFlight.keys()) {
      if (key.startsWith(prefix)) {
        this.bumpKey(key);
        this.inFlight.delete(key);
      }
    }
    for (const key of this.generations.keys()) {
      if (key.startsWith(prefix)) {
        this.bumpKey(key);
      }
    }
  }

  clear(): void {
    this.store.clear();
    this.inFlight.clear();
    this.generations.clear();
  }

  async getOrLoad<R extends T>(key: string, ttlMs: number, loader: () => Promise<R>): Promise<R> {
    const cached = this.get(key) as R | undefined;
    if (cached !== undefined) return cached;

    const existingFlight = this.inFlight.get(key) as Promise<R> | undefined;
    if (existingFlight) return existingFlight;

    const startGen = this.gen(key);
    const promise = loader()
      .then((value) => {
        // Skip storing if a mutation invalidated this key while the DB query ran.
        if (this.gen(key) === startGen) {
          this.set(key, value, ttlMs);
        }
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(key) === promise) {
          this.inFlight.delete(key);
        }
      });

    this.inFlight.set(key, promise);
    return promise;
  }
}

export const apiReadCache = new TtlCache<unknown>(400);

export interface CachedAuthRecord {
  id: string;
  phone: string;
  role: UserRole;
  sessionId: string;
  deviceId: string;
  sessionExpiresAtMs: number;
}

const AUTH_MICRO_CACHE_TTL_MS = 3_000;
const authTokenCache = new TtlCache<CachedAuthRecord>(2_000);
const authJtiIndex = new Map<string, { userId: string; deviceId: string }>();

export function getCachedAuthRecord(jti: string): CachedAuthRecord | undefined {
  const cached = authTokenCache.get(jti);
  if (!cached) {
    authJtiIndex.delete(jti);
    return undefined;
  }
  if (cached.sessionExpiresAtMs <= Date.now()) {
    authTokenCache.delete(jti);
    authJtiIndex.delete(jti);
    return undefined;
  }
  return cached;
}

export function setCachedAuthRecord(jti: string, record: CachedAuthRecord): void {
  const remainingMs = record.sessionExpiresAtMs - Date.now();
  const ttlMs = Math.min(AUTH_MICRO_CACHE_TTL_MS, remainingMs);
  if (ttlMs <= 0) return;
  if (!authJtiIndex.has(jti) && authJtiIndex.size >= 2_000) {
    const oldest = authJtiIndex.keys().next().value;
    if (oldest !== undefined) authJtiIndex.delete(oldest);
  }
  authJtiIndex.set(jti, { userId: record.id, deviceId: record.deviceId });
  authTokenCache.set(jti, record, ttlMs);
}

export function evictAuthCache(opts: {
  jti?: string;
  jtis?: string[];
  userId?: string;
  deviceId?: string | string[];
}): void {
  if (opts.jti) {
    authTokenCache.delete(opts.jti);
    authJtiIndex.delete(opts.jti);
  }
  if (opts.jtis) {
    for (const jti of opts.jtis) {
      authTokenCache.delete(jti);
      authJtiIndex.delete(jti);
    }
  }
  if (opts.userId || opts.deviceId) {
    const deviceSet = opts.deviceId
      ? new Set(Array.isArray(opts.deviceId) ? opts.deviceId : [opts.deviceId])
      : null;
    for (const [jti, meta] of authJtiIndex.entries()) {
      const matchesUser = opts.userId ? meta.userId === opts.userId : false;
      const matchesDevice = deviceSet ? deviceSet.has(meta.deviceId) : false;
      if (matchesUser || matchesDevice) {
        authTokenCache.delete(jti);
        authJtiIndex.delete(jti);
      }
    }
  }
}
