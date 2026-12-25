import { createHash, randomBytes } from "node:crypto";
import { sanityServer } from "@/lib/sanityServer";
import { sanityWriteClient } from "@/lib/sanity.write";
import { createSessionToken, COOKIE_NAME } from "@/lib/admin/auth";
import { createPortalSessionToken, PORTAL_COOKIE } from "@/lib/portal/auth";

export type DeviceKind = "owner" | "client";
type Device = { _id: string; kind: DeviceKind; userId: string | null; credentialVersion: string; revoked: boolean };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const deviceId = (token: string) => `mobileDevice.${digest(token)}`;

// A device credential has no inactivity expiry. It is revoked on sign-out,
// account suspension/removal, or credential changes; passwords never reach the app.
async function identity(kind: DeviceKind, userId: string | null) {
  if (kind === "owner") {
    if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_SESSION_SECRET) return null;
    const credentials = await sanityServer.fetch<{ passwordHash: string; passwordSalt: string } | null>(
      `*[_id == $id][0]{passwordHash,passwordSalt}`, { id: "adminCredentials.owner" },
    );
    return { email: process.env.ADMIN_USERNAME, version: digest(JSON.stringify([
      process.env.ADMIN_USERNAME, credentials?.passwordHash ?? process.env.ADMIN_PASSWORD,
      credentials?.passwordSalt, process.env.ADMIN_PIN, process.env.ADMIN_SESSION_SECRET,
    ])) };
  }
  if (!userId) return null;
  const user = await sanityServer.fetch<{ email: string; status: string; passwordHash?: string; passwordSalt?: string } | null>(
    `*[_type == "clientPortalUser" && _id == $id][0]{email,status,passwordHash,passwordSalt}`, { id: userId },
  );
  if (!user || user.status !== "active") return null;
  return { email: user.email, version: digest(JSON.stringify([user.email, user.passwordHash, user.passwordSalt, process.env.PORTAL_SESSION_SECRET, process.env.ADMIN_SESSION_SECRET])) };
}

export async function enrollDevice(kind: DeviceKind, userId: string | null) {
  const account = await identity(kind, userId);
  if (!account) return null;
  const token = randomBytes(32).toString("hex");
  await sanityWriteClient.create({
    _id: deviceId(token), _type: "mobileDevice", kind, userId,
    credentialVersion: account.version, revoked: false, createdAt: new Date().toISOString(),
  });
  return token;
}

export async function restoreDevice(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const device = await sanityServer.getDocument<Device>(deviceId(token));
  if (!device || device.revoked || !["owner", "client"].includes(device.kind)) return null;
  const account = await identity(device.kind, device.userId);
  if (!account || account.version !== device.credentialVersion) return null;
  const name = device.kind === "owner" ? COOKIE_NAME : PORTAL_COOKIE;
  const session = device.kind === "owner" ? createSessionToken("full", device._id)
    : createPortalSessionToken(device.userId!, account.email, device._id);
  return { kind: device.kind, name, session, deviceId: device._id };
}

export async function revokeDevice(token: string) {
  if (/^[a-f0-9]{64}$/.test(token)) await revokeDeviceId(deviceId(token));
}

export async function revokeDeviceId(id?: string) {
  if (id && /^mobileDevice\.[a-f0-9]{64}$/.test(id)) {
    await sanityWriteClient.patch(id).set({ revoked: true }).commit();
  }
}
