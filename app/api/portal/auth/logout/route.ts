import { withActivity } from "@/lib/audit/withActivity";
import { NextRequest, NextResponse } from "next/server";
import { PORTAL_COOKIE, verifyPortalSessionToken } from "@/lib/portal/auth";
import { revokeDeviceId } from "@/lib/mobile/devices";

export const runtime = "nodejs";

async function handleActivityPOST(req: NextRequest) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return NextResponse.json({ error: "Same-origin request required" }, { status: 403 });
  await revokeDeviceId(verifyPortalSessionToken(req.cookies.get(PORTAL_COOKIE)?.value ?? "")?.deviceId);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(PORTAL_COOKIE, "", { maxAge: 0, path: "/" });
  return res;
}

export const POST = withActivity("/api/portal/auth/logout", "POST", handleActivityPOST);
