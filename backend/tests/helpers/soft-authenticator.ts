import crypto from "crypto";
import { isoBase64URL, isoCBOR } from "@simplewebauthn/server/helpers";

/**
 * Minimal software WebAuthn platform authenticator (ES256 / P-256) for tests.
 *
 * It produces byte-for-byte valid "none"-attestation registrations and signed assertions, so the
 * backend's REAL verification (@simplewebauthn/server) runs: origin, RP ID hash, challenge,
 * user-verification flag, signature and counter are all checked exactly as in production.
 * Each instance represents one physical device ("Laptop A", "Laptop B", ...).
 */
export class SoftAuthenticator {
  readonly credentialId = crypto.randomBytes(32);
  private readonly keys = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  private counter = 0;

  constructor(
    readonly origin: string,
    readonly rpId: string,
    readonly label = "device"
  ) {}

  get id(): string {
    return isoBase64URL.fromBuffer(new Uint8Array(this.credentialId));
  }

  private clientData(type: "webauthn.create" | "webauthn.get", challenge: string, originOverride?: string) {
    return Buffer.from(JSON.stringify({ type, challenge, origin: originOverride ?? this.origin, crossOrigin: false }));
  }

  private authData(withCredential: boolean): Buffer {
    const rpIdHash = crypto.createHash("sha256").update(this.rpId).digest();
    // UP (0x01) + UV (0x04); AT (0x40) when attested credential data is included
    const flags = Buffer.from([0x01 | 0x04 | (withCredential ? 0x40 : 0)]);
    this.counter += 1;
    const counter = Buffer.alloc(4);
    counter.writeUInt32BE(this.counter);
    if (!withCredential) return Buffer.concat([rpIdHash, flags, counter]);

    const jwk = this.keys.publicKey.export({ format: "jwk" }) as { x: string; y: string };
    const coseKey = new Map<number, unknown>([
      [1, 2], // kty: EC2
      [3, -7], // alg: ES256
      [-1, 1], // crv: P-256
      [-2, new Uint8Array(Buffer.from(jwk.x, "base64url"))],
      [-3, new Uint8Array(Buffer.from(jwk.y, "base64url"))],
    ]);
    const credIdLen = Buffer.alloc(2);
    credIdLen.writeUInt16BE(this.credentialId.length);
    return Buffer.concat([
      rpIdHash,
      flags,
      counter,
      Buffer.alloc(16), // AAGUID (zeros = unknown model)
      credIdLen,
      this.credentialId,
      Buffer.from(isoCBOR.encode(coseKey as any)),
    ]);
  }

  /** Answer to navigator.credentials.create(options). */
  register(options: { challenge: string }, opts: { originOverride?: string } = {}) {
    const clientDataJSON = this.clientData("webauthn.create", options.challenge, opts.originOverride);
    const attestationObject = isoCBOR.encode(
      new Map<string, unknown>([
        ["fmt", "none"],
        ["attStmt", new Map()],
        ["authData", new Uint8Array(this.authData(true))],
      ]) as any
    );
    return {
      id: this.id,
      rawId: this.id,
      type: "public-key" as const,
      authenticatorAttachment: "platform" as const,
      clientExtensionResults: {},
      response: {
        clientDataJSON: clientDataJSON.toString("base64url"),
        attestationObject: Buffer.from(attestationObject).toString("base64url"),
        transports: ["internal"],
      },
    };
  }

  /** Answer to navigator.credentials.get(options). */
  authenticate(options: { challenge: string }) {
    const clientDataJSON = this.clientData("webauthn.get", options.challenge);
    const authenticatorData = this.authData(false);
    const clientDataHash = crypto.createHash("sha256").update(clientDataJSON).digest();
    const signature = crypto.sign("sha256", Buffer.concat([authenticatorData, clientDataHash]), this.keys.privateKey);
    return {
      id: this.id,
      rawId: this.id,
      type: "public-key" as const,
      authenticatorAttachment: "platform" as const,
      clientExtensionResults: {},
      response: {
        clientDataJSON: clientDataJSON.toString("base64url"),
        authenticatorData: authenticatorData.toString("base64url"),
        signature: signature.toString("base64url"),
      },
    };
  }
}
