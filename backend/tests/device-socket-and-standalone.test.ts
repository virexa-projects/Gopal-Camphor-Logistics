import http from "http";
import type { AddressInfo } from "net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";
import app from "../src/app.js";
import { initWebSocket, WS_CLOSE_REVOKED } from "../src/websocket.js";
import { Device } from "../src/models/device.model.js";
import { DeviceRequest } from "../src/models/device-request.model.js";
import { Browser, createUser, newDevice, resetDatabase, startDatabase, stopDatabase } from "./helpers/harness.js";

/**
 * Runs on a STANDALONE MongoDB (like production): no transactions, so approval safety relies on
 * conditional updates + unique partial indexes + compensation. Also covers the realtime channel.
 */
const ADMIN_PHONE = "9100000001";
const USER_PHONE = "9100000002";

let server: http.Server;
let wsUrl: string;

beforeAll(async () => {
  await startDatabase({ standalone: true });
  server = http.createServer(app);
  initWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  wsUrl = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await stopDatabase();
});

let admin: Browser;
let laptopA: Browser;

beforeEach(async () => {
  await resetDatabase();
  await createUser({ phone: ADMIN_PHONE, role: "admin", name: "Admin" });
  await createUser({ phone: USER_PHONE, name: "Field User" });
  admin = new Browser(app, newDevice("Admin laptop"));
  expect((await admin.signIn(ADMIN_PHONE, "register")).status).toBe(200);
  laptopA = new Browser(app, newDevice("Laptop A"));
  expect((await laptopA.signIn(USER_PHONE, "register")).status).toBe(200);
});

function openSocket(token: string): Promise<{ ws: WebSocket; messages: any[]; closed: Promise<number> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl, { headers: { Cookie: `token=${token}` } });
    const messages: any[] = [];
    const closed = new Promise<number>((r) => ws.on("close", (code) => r(code)));
    ws.on("message", (raw) => messages.push(JSON.parse(String(raw))));
    ws.on("open", () => resolve({ ws, messages, closed }));
    ws.on("error", reject);
  });
}

const waitFor = async (check: () => boolean, ms = 3000) => {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > ms) throw new Error("timed out waiting for condition");
    await new Promise((r) => setTimeout(r, 25));
  }
};

describe("realtime channel", () => {
  it("admins get an instant alert with the request details", async () => {
    const adminSocket = await openSocket(admin.lastSessionToken!);
    const laptopB = new Browser(app, newDevice("Laptop B"));
    expect((await laptopB.signIn(USER_PHONE, "register")).status).toBe(202);

    await waitFor(() => adminSocket.messages.some((m) => m.type === "DEVICE_REQUEST_CREATED"));
    const alert = adminSocket.messages.find((m) => m.type === "DEVICE_REQUEST_CREATED").data;
    expect(alert).toMatchObject({ phone: USER_PHONE, userName: "Field User", type: "replacement", status: "pending" });
    expect(alert.ip).toBeTruthy();
    expect(alert.existingDevice).toBeTruthy();
    expect(alert.attemptedAt).toBeTruthy();
    adminSocket.ws.close();
  });

  it("non-admin sockets never receive device alerts", async () => {
    const userSocket = await openSocket(laptopA.lastSessionToken!);
    await new Browser(app, newDevice("Laptop B")).signIn(USER_PHONE, "register");
    await new Promise((r) => setTimeout(r, 200));
    expect(userSocket.messages.some((m) => String(m.type).startsWith("DEVICE_"))).toBe(false);
    userSocket.ws.close();
  });

  it("approving Laptop B disconnects Laptop A's open socket and blocks reconnects", async () => {
    const aSocket = await openSocket(laptopA.lastSessionToken!);
    const laptopB = new Browser(app, newDevice("Laptop B"));
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await DeviceRequest.findOne({ status: "pending" }).lean();
    expect((await admin.post(`/api/devices/requests/${pending!._id}/approve`)).status).toBe(200);

    expect(await aSocket.closed).toBe(WS_CLOSE_REVOKED);
    // reconnect with the old token is refused
    const retry = new WebSocket(wsUrl, { headers: { Cookie: `token=${laptopA.lastSessionToken}` } });
    const code = await new Promise<number>((r) => retry.on("close", (c) => r(c)));
    expect(code).toBe(4001);
  });
});

describe("standalone MongoDB (no transactions)", () => {
  it("concurrent approvals still leave exactly one approved device", async () => {
    const laptopB = new Browser(app, newDevice("Laptop B"));
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await DeviceRequest.findOne({ status: "pending" }).lean();
    const results = await Promise.all([1, 2, 3].map(() => admin.post(`/api/devices/requests/${pending!._id}/approve`)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
    expect(await Device.countDocuments({ userId: pending!.userId, status: "approved" })).toBe(1);
    expect((await laptopB.signIn(USER_PHONE, "authenticate")).status).toBe(200);
  });

  it("approval of a vanished device is rolled back and the old device keeps working", async () => {
    const laptopB = new Browser(app, newDevice("Laptop B"));
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await DeviceRequest.findOne({ status: "pending" }).lean();
    await Device.updateOne({ _id: pending!.deviceId }, { $set: { status: "rejected" } }); // simulate a race
    const res = await admin.post(`/api/devices/requests/${pending!._id}/approve`);
    expect(res.status).toBe(409);
    expect((await DeviceRequest.findById(pending!._id).lean())!.status).toBe("pending");
    expect(await Device.countDocuments({ userId: pending!.userId, status: "approved" })).toBe(1);
    expect((await laptopA.get("/api/auth/me")).status).toBe(200);
  });
});
