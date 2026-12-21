/**
 * Models whose indexes the device-authorization tests depend on; the harness builds them
 * up front (Mongoose otherwise builds indexes lazily in the background).
 */
import { User } from "../../src/models/user.model.js";
import { Device } from "../../src/models/device.model.js";
import { DeviceRequest } from "../../src/models/device-request.model.js";
import { DeviceSession } from "../../src/models/device-session.model.js";
import { DeviceAudit } from "../../src/models/device-audit.model.js";
import { AuthChallenge } from "../../src/models/auth-challenge.model.js";
import { SecuritySettings } from "../../src/models/security-settings.model.js";

export const ALL_MODELS = [User, Device, DeviceRequest, DeviceSession, DeviceAudit, AuthChallenge, SecuritySettings] as const;
