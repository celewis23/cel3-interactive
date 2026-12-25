import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
} from "node:crypto";
import { assertWindowsValidation } from './windows.mjs';

export class HubError extends Error {
  constructor(message, status = 400, code = "invalid_request") {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const channels = ["internal", "alpha", "beta", "stable", "enterprise"];
export function text(value, label, max = 200, optional = false) {
  if (optional && (value === undefined || value === null || value === ""))
    return "";
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw new HubError(`Invalid ${label}`);
  return value.trim();
}
export function integer(value, label, min = 0, max = 2100000000) {
  if (typeof value === "string" && !/^\d+$/.test(value))
    throw new HubError(`Invalid ${label}`);
  const n =
    typeof value === "number" || typeof value === "string"
      ? Number(value)
      : NaN;
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw new HubError(`Invalid ${label}`);
  return n;
}
export function choice(value, values, label) {
  if (!values.includes(value)) throw new HubError(`Invalid ${label}`);
  return value;
}
export function safeUrl(value) {
  if (!value) return null;
  let u;
  try {
    u = new URL(text(value, "URL", 2000));
  } catch {
    throw new HubError("Invalid HTTPS URL");
  }
  if (u.protocol !== "https:" || u.username || u.password)
    throw new HubError("URLs must use HTTPS without credentials");
  return u.href;
}
export function fingerprint(value) {
  const v = text(value, "certificate fingerprint", 100)
    .replaceAll(":", "")
    .toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(v))
    throw new HubError("Expected a SHA-256 certificate fingerprint");
  return v;
}
export function compatible(release, query) {
  return (
    release.status === "published" &&
    release.platform === query.platform &&
    release.channel === query.channel &&
    Number(release.version_code) > query.versionCode &&
    Number(release.minimum_sdk) <= query.sdkVersion &&
    query.versionCode >= Number(release.minimum_app_version) &&
    (release.architectures.length === 0 ||
      release.architectures.includes(query.architecture))
  );
}
export function assertValidation(report, expected) {
  if (expected.platform === 'windows') return assertWindowsValidation(report, expected);
  if (report.signatureVerified !== true || report.debuggable !== false)
    throw new HubError(
      "APK signature must verify and APK must not be debuggable",
    );
  if (
    report.packageName !== expected.package_name ||
    String(report.versionCode) !== String(expected.version_code) ||
    report.versionName !== expected.version_name
  )
    throw new HubError("APK identity or version does not match registration");
  if (
    integer(report.sizeBytes, "size", 1, 536870912) !==
    Number(expected.size_bytes)
  )
    throw new HubError("APK size mismatch");
  if (!/^[a-f0-9]{64}$/.test(report.sha256))
    throw new HubError("Invalid package checksum");
  if (!expected.signers.includes(fingerprint(report.signingCertificateSha256)))
    throw new HubError("Untrusted signing certificate");
  integer(report.minimumSdkVersion, "minimum SDK", 1, 10000);
  if (
    !Array.isArray(report.architectures) ||
    report.architectures.some(
      (a) =>
        !["arm64-v8a", "armeabi-v7a", "x86", "x86_64", "armeabi"].includes(a),
    )
  )
    throw new HubError("Invalid APK architectures");
  return report;
}
export function signManifest(payload, privateKey, keyId) {
  if (!privateKey || !keyId)
    throw new HubError(
      "Manifest signing is not configured",
      503,
      "not_configured",
    );
  const key = createPrivateKey(privateKey.replaceAll("\\n", "\n"));
  if (key.asymmetricKeyType !== "ed25519")
    throw new HubError("Manifest key must be Ed25519", 503);
  const bytes = Buffer.from(JSON.stringify(payload));
  return {
    keyId,
    payload: bytes.toString("base64"),
    signature: sign(null, bytes, key).toString("base64"),
  };
}
export function verifyManifest(envelope, publicKey) {
  return verify(
    null,
    Buffer.from(envelope.payload, "base64"),
    createPublicKey(publicKey),
    Buffer.from(envelope.signature, "base64"),
  );
}
