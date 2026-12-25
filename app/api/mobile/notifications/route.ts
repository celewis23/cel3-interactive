import { NextRequest, NextResponse } from "next/server";
import { restoreDevice } from "@/lib/mobile/devices";
import { GET as ownerFeed } from "@/app/api/admin/notifications/feed/route";
import { GET as clientFeed } from "@/app/api/notifications/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const device = await restoreDevice(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  if (!device) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const internal = new NextRequest(new URL(device.kind === "owner" ? "/api/admin/notifications/feed" : "/api/notifications", req.url), {
    headers: { cookie: `${device.name}=${device.session}` },
  });
  const response = await (device.kind === "owner" ? ownerFeed(internal) : clientFeed(internal));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
