import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySessionToken } from "@/lib/admin/auth";
import { PORTAL_COOKIE, verifyPortalSessionToken } from "@/lib/portal/auth";
import { enrollDevice, restoreDevice, revokeDevice } from "@/lib/mobile/devices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
function bearer(req: NextRequest) { return req.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""; }

export async function POST(req: NextRequest) {
  if (req.headers.get("origin") !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Same-origin request required" }, { status: 403, headers });
  }
  const body = await req.json().catch(() => null);
  const kind = body?.kind;
  let userId: string | null = null;
  if (kind === "owner") {
    const session = verifySessionToken(req.cookies.get(COOKIE_NAME)?.value ?? "");
    if (session?.step !== "full" || session.staffId) return NextResponse.json({ error: "Owner sign-in required" }, { status: 401, headers });
  } else if (kind === "client") {
    const session = verifyPortalSessionToken(req.cookies.get(PORTAL_COOKIE)?.value ?? "");
    if (!session) return NextResponse.json({ error: "Client sign-in required" }, { status: 401, headers });
    userId = session.userId;
  } else return NextResponse.json({ error: "Invalid app" }, { status: 400, headers });
  const token = await enrollDevice(kind, userId);
  if (!token) return NextResponse.json({ error: "Account unavailable" }, { status: 403, headers });
  return NextResponse.json({ token }, { headers });
}

export async function GET(req: NextRequest) {
  const device = await restoreDevice(bearer(req));
  if (!device) return NextResponse.json({ error: "Device sign-in revoked" }, { status: 401, headers });
  const response = NextResponse.json({ kind: device.kind }, { headers });
  response.cookies.set(device.name, device.session, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 24 * 60 * 60,
  });
  return response;
}

export async function DELETE(req: NextRequest) {
  await revokeDevice(bearer(req));
  return NextResponse.json({ ok: true }, { headers });
}
