import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextRequest } from "next/server";
import { restoreDevice } from "@/lib/mobile/devices";
import { sql } from "./db";
import { HubError } from "./core.mjs";

export const OWNER_DOWNLOAD_COOKIE = "cel3_owner_download";
export const OWNER_DOWNLOAD_PAGE = "/apps/cel3-console/download";
export const OWNER_DOWNLOAD_TTL = 15 * 60;
const hash = (value: string) => createHash("sha256").update(value).digest();
function configuration() {
  const code = process.env.OWNER_CONSOLE_DOWNLOAD_CODE;
  const secret = process.env.ADMIN_SESSION_SECRET;
  if (!code || !secret || secret.length < 32) throw new HubError("Owner downloads are temporarily unavailable", 503);
  return { code, key: createHmac("sha256", secret).update("owner-download-v1:" + code).digest() };
}
export function correctOwnerDownloadCode(code: unknown) {
  const configured = configuration();
  return typeof code === "string" && code.length <= 128 && timingSafeEqual(hash(code), hash(configured.code));
}
export function createOwnerDownloadGrant() {
  const payload = Buffer.from(JSON.stringify({ app: "cel3-console", exp: Date.now() + OWNER_DOWNLOAD_TTL * 1000, nonce: randomBytes(16).toString("hex") })).toString("base64url");
  return payload + "." + createHmac("sha256", configuration().key).update(payload).digest("hex");
}
export function verifyOwnerDownloadGrant(token?: string) {
  try {
    if (!token || token.length > 512) return false;
    const parts = token.split(".");
    if (parts.length !== 2 || !/^[a-f0-9]{64}$/.test(parts[1])) return false;
    const expected = createHmac("sha256", configuration().key).update(parts[0]).digest();
    if (!timingSafeEqual(Buffer.from(parts[1], "hex"), expected)) return false;
    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    return payload.app === "cel3-console" && Number.isFinite(payload.exp) && payload.exp > Date.now() && payload.exp <= Date.now() + OWNER_DOWNLOAD_TTL * 1000;
  } catch { return false; }
}
export async function ownerDeviceReader(req: NextRequest) {
  const bearer = req.headers.get("authorization") ?? "";
  if (!/^Bearer device_[a-f0-9]{64}$/.test(bearer)) return false;
  return (await restoreDevice(bearer.slice("Bearer device_".length)))?.kind === "owner";
}
export async function ownerDownloadAllowed(req: NextRequest) {
  return verifyOwnerDownloadGrant(req.cookies.get(OWNER_DOWNLOAD_COOKIE)?.value) || await ownerDeviceReader(req);
}
export async function limitOwnerCodeAttempts(req: NextRequest) {
  const ip = (req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-forwarded-for") || "local").split(",")[0].slice(0, 100);
  const bucket = hash(`owner-download:${ip}:${Math.floor(Date.now() / 900000)}`).toString("hex");
  const [row] = await sql.query<{ attempts: number }>("INSERT INTO hub_rate_limits(bucket) VALUES($1) ON CONFLICT(bucket) DO UPDATE SET attempts=hub_rate_limits.attempts+1 RETURNING attempts", [bucket]);
  if (Number(row.attempts) > 5) throw new HubError("Too many attempts. Please try again in 15 minutes.", 429, "rate_limited");
}
