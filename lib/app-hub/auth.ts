import { NextRequest } from "next/server";
import { getSessionInfo, requirePermission } from "@/lib/admin/permissions";
import { HubError, digest } from "./core.mjs";
import { sql } from "./db";

export type Principal = {
  actor: string;
  organizationId: string;
  applicationId: string | null;
  scopes: string[];
  channels: string[];
  keyId?: string;
};
const roleActions: Record<string, string[]> = {
  admin: ["read", "write", "publish", "credentials"],
  developer: ["read", "write"],
  reviewer: ["read", "publish"],
  analyst: ["read"],
};
export async function authenticate(
  req: NextRequest,
  action = "read",
  applicationId?: string,
): Promise<Principal> {
  const bearer = req.headers.get("authorization");
  if (bearer) {
    const token = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
    if (!/^cel3_[a-f0-9]{64}$/.test(token))
      throw new HubError("Unauthorized", 401, "unauthorized");
    const key = (
      await sql.query<{
        id: string;
        organization_id: string;
        application_id: string | null;
        scopes: string[];
        channels: string[];
      }>(
        "SELECT * FROM hub_api_keys WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>now()",
        [digest(token)],
      )
    )[0];
    if (
      !key ||
      !key.scopes.includes(action) ||
      (key.application_id && key.application_id !== applicationId)
    )
      throw new HubError("Forbidden", 403, "forbidden");
    return {
      actor: `key:${key.id}`,
      organizationId: key.organization_id,
      applicationId: key.application_id,
      scopes: key.scopes,
      channels: key.channels,
      keyId: key.id,
    };
  }
  if (
    !process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET.length < 32
  )
    throw new HubError(
      "Configure a strong ADMIN_SESSION_SECRET before using App Hub",
      503,
      "not_configured",
    );
  const session = getSessionInfo(req);
  if (!session) throw new HubError("Unauthorized", 401, "unauthorized");
  const permission = await requirePermission(
    req,
    "appHub",
    action === "read" ? "view" : action === "write" ? "edit" : "manage",
  );
  if (permission) throw new HubError("Forbidden", 403, "forbidden");
  if (req.method !== "GET" && req.method !== "HEAD") {
    if (
      req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new HubError("Same-origin request required", 403, "csrf_rejected");
  }
  const requestedOrg = req.headers.get("x-hub-organization");
  if (session.isOwner) {
    const org = (
      await sql.query<{ id: string }>(
        "SELECT id FROM hub_organizations WHERE id::text=$1 OR ($1='' AND slug='cel3-interactive')",
        [requestedOrg ?? ""],
      )
    )[0];
    if (!org) throw new HubError("Organization not found", 404);
    return {
      actor: "owner",
      organizationId: org.id,
      applicationId: null,
      scopes: roleActions.admin,
      channels: ["internal", "alpha", "beta", "stable", "enterprise"],
    };
  }
  const activeStaff = await sql.query(
    "SELECT 1 FROM app_documents WHERE id=$1 AND document->>'_type'='staffMember' AND document->>'status'='active'",
    [session.staffId],
  );
  if (!activeStaff.length)
    throw new HubError("Active staff membership required", 403, "forbidden");
  const memberships = await sql.query<{
    organization_id: string;
    role: string;
  }>(
    "SELECT organization_id,role FROM hub_memberships WHERE staff_id=$1 AND ($2='' OR organization_id::text=$2) ORDER BY organization_id LIMIT 1",
    [session.staffId, requestedOrg ?? ""],
  );
  const m = memberships[0];
  if (!m || !roleActions[m.role]?.includes(action))
    throw new HubError("Organization permission required", 403, "forbidden");
  return {
    actor: `staff:${session.staffId}`,
    organizationId: m.organization_id,
    applicationId: null,
    scopes: roleActions[m.role],
    channels: ["internal", "alpha", "beta", "stable", "enterprise"],
  };
}
export function authorizeApp(
  p: Principal,
  app: { id: string; organization_id: string },
) {
  if (
    p.organizationId !== app.organization_id ||
    (p.applicationId && p.applicationId !== app.id)
  )
    throw new HubError("Application not found", 404, "not_found");
}
export async function rateLimit(req: NextRequest, limit = 120) {
  const ip = (
    req.headers.get("x-vercel-forwarded-for") ||
    req.headers.get("x-forwarded-for") ||
    "local"
  )
    .split(",")[0]
    .slice(0, 100);
  const bucket = digest(`${ip}:${Math.floor(Date.now() / 60000)}`);
  const row = (
    await sql.query<{ attempts: number }>(
      "INSERT INTO hub_rate_limits(bucket) VALUES($1) ON CONFLICT(bucket) DO UPDATE SET attempts=hub_rate_limits.attempts+1 RETURNING attempts",
      [bucket],
    )
  )[0];
  if (row.attempts > limit)
    throw new HubError("Too many requests", 429, "rate_limited");
}
