import { z } from "zod";

/**
 * Validation for the device (passkey) endpoints. WebAuthn payloads are validated for shape and
 * size here; the cryptographic verification happens in @simplewebauthn/server.
 */
const b64url = z.string().max(16384).regex(/^[A-Za-z0-9_-]*$/, "Invalid base64url value");

const credentialBase = {
  id: b64url.min(1),
  rawId: b64url.min(1),
  type: z.literal("public-key"),
  authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
  clientExtensionResults: z.record(z.unknown()).default({}),
};

export const registrationResponseSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: b64url,
    attestationObject: b64url,
    authenticatorData: b64url.optional(),
    transports: z.array(z.string().max(32)).max(10).optional(),
    publicKeyAlgorithm: z.number().optional(),
    publicKey: b64url.optional(),
  }),
});

export const authenticationResponseSchema = z.object({
  ...credentialBase,
  response: z.object({
    clientDataJSON: b64url,
    authenticatorData: b64url,
    signature: b64url,
    userHandle: b64url.optional(),
  }),
});

export const deviceOptionsSchema = z.object({
  mode: z.enum(["authenticate", "register"]),
});

export const deviceVerifySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("register"), response: registrationResponseSchema }),
  z.object({ mode: z.literal("authenticate"), response: authenticationResponseSchema }),
]);

export const rejectRequestSchema = z.object({
  reason: z.string().trim().max(300).optional().default(""),
});

export const revokeDeviceSchema = z.object({
  reason: z.string().trim().max(300).optional().default(""),
});

export const devicePolicySchema = z.object({
  autoApproveFirstDevice: z.boolean().optional(),
  repeatedAttemptAlertThreshold: z.number().int().min(2).max(50).optional(),
});

export type DeviceOptionsInput = z.infer<typeof deviceOptionsSchema>;
export type DeviceVerifyInput = z.infer<typeof deviceVerifySchema>;
export type DevicePolicyInput = z.infer<typeof devicePolicySchema>;
