import { NextRequest } from "next/server";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { authenticate, authorizeApp, rateLimit } from "@/lib/app-hub/auth";
import { sql, findApp, type Artifact } from "@/lib/app-hub/db";
import { body, json, errorResponse } from "@/lib/app-hub/admin-api";
import { HubError } from "@/lib/app-hub/core.mjs";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  try {
    const input = (await body(req)) as unknown as HandleUploadBody;
    if (input.type !== "blob.generate-client-token")
      throw new HubError("Use explicit upload finalization", 400);
    const payload = await handleUpload({
      request: req,
      body: input,
      token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname) => {
        const a =
          (
            await sql.query<
              Artifact & {
                application_id: string;
                status: string;
                content_type?: string;
              }
            >(
              "SELECT a.*,r.application_id,r.status FROM hub_artifacts a JOIN hub_releases r ON r.id=a.release_id WHERE a.pathname=$1",
              [pathname],
            )
          )[0] ??
          (
            await sql.query<
              Artifact & {
                application_id: string;
                status: string;
                content_type?: string;
              }
            >(
              "SELECT *,CASE WHEN uploaded_at IS NULL THEN 'uploading' ELSE 'complete' END AS status FROM hub_media WHERE pathname=$1",
              [pathname],
            )
          )[0];
        if (!a) throw new HubError("Upload reservation not found", 404);
        const p = await authenticate(req, "write", a.application_id);
        const app = await findApp(a.application_id);
        if (!app) throw new HubError("Application not found", 404);
        authorizeApp(p, app);
        await rateLimit(req, 30);
        if (a.status !== "uploading" || a.storage_url)
          throw new HubError("Upload reservation is closed", 409);
        await sql.query(
          "INSERT INTO hub_audit(organization_id,actor,action,entity_id) VALUES($1,$2,'upload.token_issued',$3)",
          [p.organizationId, p.actor, a.id],
        );
        return {
          addRandomSuffix: false,
          allowOverwrite: false,
          maximumSizeInBytes: Number(a.size_bytes),
          allowedContentTypes: a.content_type
            ? [a.content_type]
            : [
                "application/vnd.android.package-archive",
                "application/octet-stream",
              ],
          validUntil: Date.now() + 15 * 60 * 1000,
        };
      },
    });
    return json(payload);
  } catch (e) {
    return errorResponse(e);
  }
}
