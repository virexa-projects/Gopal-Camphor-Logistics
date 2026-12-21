import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryReplSet, MongoMemoryServer } from "mongodb-memory-server-core";
import request from "supertest";
import type { Express } from "express";
import { SoftAuthenticator } from "./soft-authenticator.js";

export const ORIGIN = "http://localhost:5173";
export const RP_ID = "localhost";

let server: MongoMemoryReplSet | MongoMemoryServer | null = null;

/**
 * Boots an in-memory MongoDB and builds every index up front.
 * Default: replica set (transactions supported). `standalone: true` mirrors the production VPS,
 * where transactions are unavailable and the compensation paths must keep data consistent.
 */
export async function startDatabase(opts: { standalone?: boolean } = {}): Promise<void> {
  server = opts.standalone
    ? await MongoMemoryServer.create()
    : await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" } });
  await mongoose.connect(server.getUri(), { dbName: "device_auth_test" });
  const models = await import("./models.js");
  // Unique partial indexes ARE the concurrency guarantees under test: they must exist first.
  await Promise.all(models.ALL_MODELS.map((m) => m.syncIndexes()));
}

export async function stopDatabase(): Promise<void> {
  await mongoose.disconnect();
  await server?.stop();
}

export async function resetDatabase(): Promise<void> {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

export async function createUser(fields: { phone: string; password?: string; role?: string; name?: string }) {
  const { User } = await import("../../src/models/user.model.js");
  return User.create({
    phone: fields.phone,
    password: await bcrypt.hash(fields.password ?? "secret123", 4),
    role: fields.role ?? "marketing",
    name: fields.name ?? `User ${fields.phone.slice(-4)}`,
  });
}

/** A browser on one device: its own cookie jar + its own authenticator. */
export class Browser {
  readonly agent: ReturnType<typeof request.agent>;
  constructor(
    app: Express,
    readonly authenticator: SoftAuthenticator
  ) {
    this.agent = request.agent(app);
  }

  post(path: string, body?: unknown) {
    return this.agent.post(path).set("Origin", ORIGIN).send(body as object);
  }
  get(path: string) {
    return this.agent.get(path).set("Origin", ORIGIN);
  }

  /** Last session JWT issued to this browser (to simulate an attacker re-using a copied token). */
  lastSessionToken: string | undefined;

  async password(phone: string, password = "secret123") {
    return this.post("/api/auth/login", { phone, password });
  }

  /** Runs the full sign-in: password, then passkey in the requested mode. */
  async signIn(phone: string, mode: "authenticate" | "register", password = "secret123") {
    const login = await this.password(phone, password);
    if (login.status !== 200) return login;
    const opts = await this.post("/api/auth/device/options", { mode });
    if (opts.status !== 200) return opts;
    const response =
      mode === "register" ? this.authenticator.register(opts.body.options) : this.authenticator.authenticate(opts.body.options);
    const verify = await this.post("/api/auth/device/verify", { mode, response });
    const setCookie = ([] as string[]).concat(verify.headers["set-cookie"] || []);
    const token = setCookie.map((c) => /^token=([^;]+)/.exec(c)?.[1]).find(Boolean);
    if (token) this.lastSessionToken = token;
    return verify;
  }
}

export function newDevice(label: string) {
  return new SoftAuthenticator(ORIGIN, RP_ID, label);
}
