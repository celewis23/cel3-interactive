import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/admin/permissions";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  if (!requireAuth(req)) return NextResponse.json({ error: "Sign in to download the Android console" }, { status: 401 });
  return NextResponse.redirect(new URL("/api/apps/cel3-console/download", req.url));
}
