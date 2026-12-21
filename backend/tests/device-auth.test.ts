import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import jwt from "jsonwebtoken";
import request from "supertest";
import app from "../src/app.js";
import { Device } from "../src/models/device.model.js";
import { DeviceRequest } from "../src/models/device-request.model.js";
import { DeviceAudit } from "../src/models/device-audit.model.js";
import { AuthChallenge } from "../src/models/auth-challenge.model.js";
import { SecuritySettings } from "../src/models/security-settings.model.js";
import { NEW_DEVICE_BLOCKED_MESSAGE } from "../src/services/device-auth.service.js";
import { Browser, createUser, newDevice, ORIGIN, resetDatabase, startDatabase, stopDatabase } from "./helpers/harness.js";

/**
 * End-to-end device authorization scenarios (spec section 13), driven over HTTP with real
 * WebAuthn cryptography from a software authenticator per "device".
 */

const ADMIN_PHONE = "9000000001";
const USER_PHONE = "9000000002";

let admin: Browser;

async function setupAdmin() {
  await createUser({ phone: ADMIN_PHONE, role: "admin", name: "Admin" });
  admin = new Browser(app, newDevice("Admin laptop"));
  const res = await admin.signIn(ADMIN_PHONE, "register");
  expect(res.status).toBe(200);
}

async function pendingRequestFor(phone: string) {
  const list = await admin.get("/api/devices/requests?status=pending");
  expect(list.status).toBe(200);
  return list.body.data.find((r: any) => r.userId?.phone === phone);
}

beforeAll(() => startDatabase());
afterAll(stopDatabase);
beforeEach(async () => {
  await resetDatabase();
  await setupAdmin();
  await createUser({ phone: USER_PHONE, name: "Field User" });
});

describe("first device (Laptop A)", () => {
  it("password alone gives no session; passkey registration approves the first device", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    const login = await laptopA.password(USER_PHONE);
    expect(login.status).toBe(200);
    expect(login.body).toMatchObject({ step: "device", deviceMode: "register" });
    expect(login.body.user).toBeUndefined();
    // the pre-auth cookie must not unlock any API
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);

    const res = await laptopA.signIn(USER_PHONE, "register");
    expect(res.status).toBe(200);
    expect(res.body.user.phone).toBe(USER_PHONE);
    expect(res.body.user).toHaveProperty("companyName");
    expect(res.body.user).toHaveProperty("gstin");
    expect((await laptopA.get("/api/auth/me")).status).toBe(200);
    expect(await Device.countDocuments({ status: "approved", "info.os": { $exists: true } })).toBe(2); // admin + user
  });

  it("first device needs admin approval when the policy says so", async () => {
    await SecuritySettings.updateOne({ key: "device-policy" }, { $set: { autoApproveFirstDevice: false } }, { upsert: true });
    const laptopA = new Browser(app, newDevice("Laptop A"));
    const res = await laptopA.signIn(USER_PHONE, "register");
    expect(res.status).toBe(202);
    expect(res.body.code).toBe("DEVICE_PENDING");
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);

    const pending = await pendingRequestFor(USER_PHONE);
    expect(pending.type).toBe("first_device");
    expect((await admin.post(`/api/devices/requests/${pending._id}/approve`)).status).toBe(200);
    expect((await laptopA.signIn(USER_PHONE, "authenticate")).status).toBe(200);
  });

  it("repeat login from Laptop A signs a fresh challenge every time", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    const again = await laptopA.signIn(USER_PHONE, "authenticate");
    expect(again.status).toBe(200);
    const third = await laptopA.signIn(USER_PHONE, "authenticate");
    expect(third.status).toBe(200);
    expect(await AuthChallenge.countDocuments()).toBe(0); // every challenge consumed
  });
});

describe("second device (Laptop B) with the same password", () => {
  let laptopA: Browser;
  let laptopB: Browser;

  beforeEach(async () => {
    laptopA = new Browser(app, newDevice("Laptop A"));
    expect((await laptopA.signIn(USER_PHONE, "register")).status).toBe(200);
    laptopB = new Browser(app, newDevice("Laptop B"));
  });

  it("is blocked, gets the exact message, and creates one pending request + audit entry", async () => {
    const login = await laptopB.password(USER_PHONE);
    expect(login.body.deviceMode).toBe("authenticate"); // browser tries the known passkey first
    // Laptop B has no such passkey; its own unknown key is refused
    const unknown = await laptopB.signIn(USER_PHONE, "authenticate");
    expect(unknown.status).toBe(401);
    expect(unknown.body.code).toBe("UNKNOWN_DEVICE");

    const res = await laptopB.signIn(USER_PHONE, "register");
    expect(res.status).toBe(202);
    expect(res.body.message).toBe(NEW_DEVICE_BLOCKED_MESSAGE);
    expect((await laptopB.get("/api/auth/me")).status).toBe(401);

    const pending = await pendingRequestFor(USER_PHONE);
    expect(pending).toMatchObject({ type: "replacement", status: "pending", attemptCount: 1 });
    expect(pending.previousDeviceId).toBeTruthy();
    expect(pending.info.os).toBeDefined();
    expect(await DeviceAudit.countDocuments({ event: "request_created" })).toBe(1);
    // Laptop A is untouched
    expect((await laptopA.get("/api/auth/me")).status).toBe(200);
  });

  it("repeated attempts fold into the same pending request", async () => {
    await laptopB.signIn(USER_PHONE, "register");
    const laptopB2 = new Browser(app, newDevice("Laptop B again"));
    await laptopB2.signIn(USER_PHONE, "register");
    expect(await DeviceRequest.countDocuments({ status: "pending" })).toBe(1);
    const req = await DeviceRequest.findOne({ status: "pending" }).lean();
    expect(req!.attemptCount).toBe(2);
    expect(await Device.countDocuments({ status: "superseded" })).toBe(1);
  });

  it("a pending device that signs in again is told it is still pending", async () => {
    await laptopB.signIn(USER_PHONE, "register");
    const again = await laptopB.signIn(USER_PHONE, "authenticate");
    expect(again.status).toBe(403);
    expect(again.body.code).toBe("DEVICE_PENDING");
  });

  it("admin approval swaps devices: B works, A's old JWT and passkey are dead", async () => {
    await laptopB.signIn(USER_PHONE, "register");
    const stolenA = laptopA.lastSessionToken!;
    const pending = await pendingRequestFor(USER_PHONE);

    const approve = await admin.post(`/api/devices/requests/${pending._id}/approve`);
    expect(approve.status).toBe(200);

    // Laptop A: existing session invalid immediately, also when the JWT is replayed by hand
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);
    const replay = await request(app).get("/api/auth/me").set("Cookie", `token=${stolenA}`);
    expect(replay.status).toBe(401);
    // Laptop A's passkey is revoked
    const aLogin = await laptopA.signIn(USER_PHONE, "authenticate");
    expect(aLogin.status).toBe(403);
    expect(aLogin.body.code).toBe("DEVICE_REVOKED");

    // Laptop B is now the only device
    expect((await laptopB.signIn(USER_PHONE, "authenticate")).status).toBe(200);
    const devices = await Device.find({ "info.userAgent": { $exists: true } }).lean();
    const userDevices = devices.filter((d) => String(d.userId) === String(pending.userId._id));
    expect(userDevices.filter((d) => d.status === "approved")).toHaveLength(1);
    expect(userDevices.filter((d) => d.status === "revoked")).toHaveLength(1); // history kept

    const decided = await DeviceRequest.findById(pending._id).lean();
    expect(decided!.decidedBy).toBeTruthy();
    expect(decided!.decidedAt).toBeTruthy();
  });

  it("admin rejection keeps Laptop A and tells Laptop B why", async () => {
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await pendingRequestFor(USER_PHONE);
    const reject = await admin.post(`/api/devices/requests/${pending._id}/reject`, { reason: "Not company phone" });
    expect(reject.status).toBe(200);

    const bAgain = await laptopB.signIn(USER_PHONE, "authenticate");
    expect(bAgain.status).toBe(403);
    expect(bAgain.body.code).toBe("DEVICE_REJECTED");
    expect(bAgain.body.message).toContain("Not company phone");
    expect((await laptopA.get("/api/auth/me")).status).toBe(200);
    expect(await DeviceAudit.countDocuments({ event: "request_rejected" })).toBe(1);
  });

  it("concurrent admin approvals: exactly one wins", async () => {
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await pendingRequestFor(USER_PHONE);
    const [r1, r2] = await Promise.all([
      admin.post(`/api/devices/requests/${pending._id}/approve`),
      admin.post(`/api/devices/requests/${pending._id}/approve`),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect(await Device.countDocuments({ userId: pending.userId._id, status: "approved" })).toBe(1);
  });

  it("concurrent new-device logins from several devices never duplicate pending requests", async () => {
    const browsers = [1, 2, 3, 4].map((n) => new Browser(app, newDevice(`Device ${n}`)));
    const results = await Promise.all(browsers.map((b) => b.signIn(USER_PHONE, "register")));
    results.forEach((r) => expect(r.status).toBe(202));
    expect(await DeviceRequest.countDocuments({ status: "pending" })).toBe(1);
    expect(await Device.countDocuments({ status: "pending" })).toBe(1);
    expect(await Device.countDocuments({ status: "superseded" })).toBe(3);
  });

  it("admin revoke ends the session immediately", async () => {
    const device = await Device.findOne({ status: "approved", userId: { $ne: null } }).sort({ _id: -1 }).lean();
    const res = await admin.post(`/api/devices/${device!._id}/revoke`, { reason: "lost phone" });
    expect(res.status).toBe(200);
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);
  });

  it("authorize replacement lets the next new device in without a request", async () => {
    expect(await pendingRequestFor(USER_PHONE)).toBeUndefined();
    const { User } = await import("../src/models/user.model.js");
    const u = await User.findOne({ phone: USER_PHONE }).lean();
    expect((await admin.post(`/api/devices/users/${u!._id}/authorize-replacement`)).status).toBe(200);
    expect((await laptopB.signIn(USER_PHONE, "register")).status).toBe(200);
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);
  });
});

describe("challenge security", () => {
  it("rejects a replayed assertion (single-use challenge)", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    await laptopA.password(USER_PHONE);
    const opts = await laptopA.post("/api/auth/device/options", { mode: "authenticate" });
    const response = laptopA.authenticator.authenticate(opts.body.options);
    expect((await laptopA.post("/api/auth/device/verify", { mode: "authenticate", response })).status).toBe(200);
    const replay = await laptopA.post("/api/auth/device/verify", { mode: "authenticate", response });
    expect(replay.status).toBeGreaterThanOrEqual(400);
  });

  it("rejects an expired challenge", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    await laptopA.password(USER_PHONE);
    const opts = await laptopA.post("/api/auth/device/options", { mode: "authenticate" });
    await AuthChallenge.updateMany({}, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    const response = laptopA.authenticator.authenticate(opts.body.options);
    const res = await laptopA.post("/api/auth/device/verify", { mode: "authenticate", response });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("CHALLENGE_EXPIRED");
  });

  it("registration with a forged origin fails and stores nothing", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.password(USER_PHONE);
    const opts = await laptopA.post("/api/auth/device/options", { mode: "register" });
    const response = laptopA.authenticator.register(opts.body.options, { originOverride: "https://evil.example" });
    const res = await laptopA.post("/api/auth/device/verify", { mode: "register", response });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("REGISTRATION_INVALID");
    expect(await Device.countDocuments({ "info.browser": { $exists: true }, status: { $ne: "approved" } })).toBe(0);
  });

  it("refuses passkey ceremonies from a non-whitelisted Origin header", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.password(USER_PHONE);
    const res = await laptopA.agent.post("/api/auth/device/options").set("Origin", "https://evil.example").send({ mode: "register" });
    expect(res.status).toBe(403);
  });

  it("device step without the pre-auth cookie is refused", async () => {
    const res = await request(app).post("/api/auth/device/options").set("Origin", ORIGIN).send({ mode: "register" });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("PREAUTH_REQUIRED");
  });
});

describe("session invalidation", () => {
  it("logout revokes the JWT server-side (copied token is useless)", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    const token = laptopA.lastSessionToken!;
    await laptopA.post("/api/auth/logout");
    const res = await request(app).get("/api/auth/me").set("Cookie", `token=${token}`);
    expect(res.status).toBe(401);
  });

  it("legacy JWTs issued before device binding are rejected", async () => {
    const { User } = await import("../src/models/user.model.js");
    const u = await User.findOne({ phone: USER_PHONE }).lean();
    const legacy = jwt.sign({ id: String(u!._id), phone: USER_PHONE, role: "marketing" }, process.env.JWT_SECRET!, { expiresIn: "7d" });
    expect((await request(app).get("/api/auth/me").set("Cookie", `token=${legacy}`)).status).toBe(401);
  });

  it("admin password reset ends sessions; same device signs in with the new password", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    const { User } = await import("../src/models/user.model.js");
    const u = await User.findOne({ phone: USER_PHONE }).lean();
    const reset = await admin.agent.patch(`/api/staff/${u!._id}/reset-password`).set("Origin", ORIGIN).send({ password: "newpass456" });
    expect(reset.status).toBe(200);
    expect((await laptopA.get("/api/auth/me")).status).toBe(401);
    expect((await laptopA.signIn(USER_PHONE, "authenticate", "newpass456")).status).toBe(200);
  });
});

describe("admin RBAC", () => {
  it("non-admin users cannot use the device dashboard API", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    for (const path of ["/api/devices/requests", "/api/devices", "/api/devices/audit", "/api/devices/policy"]) {
      expect((await laptopA.get(path)).status).toBe(403);
    }
    expect((await laptopA.post("/api/devices/requests/000000000000000000000000/approve")).status).toBe(403);
    expect((await request(app).get("/api/devices/requests")).status).toBe(401);
  });

  it("audit history records the full lifecycle in order", async () => {
    const laptopA = new Browser(app, newDevice("Laptop A"));
    await laptopA.signIn(USER_PHONE, "register");
    const laptopB = new Browser(app, newDevice("Laptop B"));
    await laptopB.signIn(USER_PHONE, "register");
    const pending = await pendingRequestFor(USER_PHONE);
    await admin.post(`/api/devices/requests/${pending._id}/approve`);
    await laptopB.signIn(USER_PHONE, "authenticate");

    const res = await admin.get(`/api/devices/audit?userId=${pending.userId._id}`);
    const events = res.body.data.map((e: any) => e.event).reverse();
    expect(events).toEqual(["device_registered", "request_created", "request_approved", "login_success"]);
    const approved = res.body.data.find((e: any) => e.event === "request_approved");
    expect(approved.actorId.phone).toBe(ADMIN_PHONE);
  });

  it("blocks an administrator from deleting another administrator while allowing marketing staff deletion", async () => {
    const otherAdmin = await createUser({ phone: "9000000099", role: "admin", name: "Co-Admin" });
    const staff = await createUser({ phone: "9000000098", role: "marketing", name: "Temp Staff" });

    const delAdminRes = await admin.agent.delete(`/api/staff/${otherAdmin._id}`).set("Origin", ORIGIN);
    expect(delAdminRes.status).toBe(403);
    expect(delAdminRes.body.message).toMatch(/administrator accounts cannot be deleted/i);

    const delStaffRes = await admin.agent.delete(`/api/staff/${staff._id}`).set("Origin", ORIGIN);
    expect(delStaffRes.status).toBe(200);
  });
});
