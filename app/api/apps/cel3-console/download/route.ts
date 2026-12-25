import { NextRequest, NextResponse } from "next/server";
import { sql } from "@/lib/app-hub/db";
import { ownerDownloadAllowed, OWNER_DOWNLOAD_PAGE } from "@/lib/app-hub/owner-download";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const platform = req.nextUrl.searchParams.get("platform") === "windows" ? "windows" : "android";
  if (!await ownerDownloadAllowed(req)) return NextResponse.redirect(new URL(`${OWNER_DOWNLOAD_PAGE}?platform=${platform}`, req.url));
  const [release] = await sql.query<{ id: string }>("SELECT r.id FROM hub_releases r JOIN hub_applications p ON p.id=r.application_id JOIN hub_release_channels c ON c.release_id=r.id JOIN hub_artifacts a ON a.release_id=r.id WHERE p.slug=$1 AND p.visibility='public' AND p.status IN ('available','beta') AND r.status='published' AND c.channel='stable' AND a.validated=true ORDER BY r.version_code DESC LIMIT 1", [platform === "windows" ? "cel3-console-windows" : "cel3-console"]);
  if (!release) return NextResponse.json({ error: "No owner console release is available" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  const response = NextResponse.redirect(new URL(`/api/v1/releases/${release.id}/download`, req.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
