import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/admin/permissions";

export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const denied = await requirePermission(req, "meterwise", "view");
  if (denied) return denied;
  return NextResponse.redirect(new URL("/api/apps/cel3-console/download", req.url));
}
