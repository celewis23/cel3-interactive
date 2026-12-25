import { NextRequest, NextResponse } from "next/server";
import { body, errorResponse } from "@/lib/app-hub/admin-api";
import { correctOwnerDownloadCode, createOwnerDownloadGrant, limitOwnerCodeAttempts, OWNER_DOWNLOAD_COOKIE, OWNER_DOWNLOAD_TTL } from "@/lib/app-hub/owner-download";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  if (req.headers.get("origin") !== new URL(req.url).origin || req.headers.get("sec-fetch-site") === "cross-site") return NextResponse.json({ error: "Same-origin request required" }, { status: 403, headers });
  try {
    await limitOwnerCodeAttempts(req);
    const input = await body(req);
    if (!correctOwnerDownloadCode(input.code)) return NextResponse.json({ error: "Incorrect access code" }, { status: 403, headers });
    const response = NextResponse.json({ ok: true }, { headers });
    response.cookies.set(OWNER_DOWNLOAD_COOKIE, createOwnerDownloadGrant(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: OWNER_DOWNLOAD_TTL });
    return response;
  } catch (error) { return errorResponse(error); }
}
