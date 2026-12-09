import { findApp } from "@/lib/app-hub/db";

export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const app = await findApp(slug);
  if (!app || app.visibility !== "public" || !["available", "beta", "coming_soon", "discontinued"].includes(app.status)) {
    return new Response(null, { status: 404 });
  }
  return Response.json({
    name: app.name,
    start_url: `/apps/${encodeURIComponent(app.slug)}`,
    scope: `/apps/${encodeURIComponent(app.slug)}`,
    display: "browser",
    prefer_related_applications: false,
    related_applications: app.platform === "android" && app.package_name ? [{ platform: "play", id: app.package_name }] : [],
  }, { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } });
}
