import { randomBytes, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { head, get } from "@vercel/blob";
import sharp from "sharp";
import { authenticate, authorizeApp, rateLimit } from "./auth";
import { installerMime } from './windows.mjs';
import {
  sql,
  transaction,
  findApp,
  type HubApp,
  type HubRelease,
  type Artifact,
} from "./db";
import {
  HubError,
  text,
  integer,
  choice,
  safeUrl,
  fingerprint,
  channels,
  digest,
  assertValidation,
  signManifest,
} from "./core.mjs";

export const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers });
export async function body(req: Request): Promise<Record<string, unknown>> {
  const reader = req.body?.getReader();
  if (!reader) throw new HubError("JSON body required");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const r = await reader.read();
    if (r.done) break;
    size += r.value.length;
    if (size > 65536) {
      await reader.cancel();
      throw new HubError("Request too large", 413);
    }
    chunks.push(r.value);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString());
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error();
    return value;
  } catch {
    throw new HubError("Invalid JSON");
  }
}
function strings(value: unknown, max = 50): string[] {
  if (!Array.isArray(value) || value.length > max)
    throw new HubError("Invalid text list");
  return value.map((v) => text(v, "list item", 2000));
}
function applicationInput(b: Record<string, unknown>) {
  const slug = text(b.slug, "slug", 80);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new HubError("Invalid slug");
  const platform = choice(b.platform, ["android", "web", "windows"], "platform");
  const packageName = b.package_name
    ? text(b.package_name, "package name", 200)
    : null;
  if (
    packageName &&
    !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(packageName)
  )
    throw new HubError("Invalid Android package name");
  return [
    slug,
    text(b.name, "name"),
    text(b.subtitle, "subtitle", 200, true),
    text(b.description, "description", 20000, true),
    text(b.publisher ?? "CEL3 Interactive", "publisher"),
    text(b.category ?? "Utilities", "category"),
    platform,
    choice(
      b.visibility ?? "private",
      ["public", "private", "internal"],
      "visibility",
    ),
    choice(
      b.status ?? "draft",
      ["draft", "available", "beta", "coming_soon", "discontinued", "archived"],
      "status",
    ),
    packageName,
    safeUrl(b.launch_url),
    safeUrl(b.support_url),
    safeUrl(b.privacy_url),
    safeUrl(b.documentation_url),
    safeUrl(b.icon_url),
    JSON.stringify(strings(b.features ?? [])),
    JSON.stringify(strings(b.screenshots ?? []).map(safeUrl)),
    safeUrl(b.video_url),
  ];
}
async function releaseFor(id: string) {
  const r = (
    await sql.query<HubRelease>(
      "SELECT * FROM hub_releases WHERE id::text=$1",
      [id],
    )
  )[0];
  if (!r) throw new HubError("Release not found", 404, "not_found");
  const app = await findApp(r.application_id);
  if (!app) throw new HubError("Application not found", 404);
  return { r, app };
}
export async function adminApi(
  req: NextRequest,
  path: string[],
): Promise<Response> {
  const method = req.method;
  // Worker API is key-only; a normal administrator session cannot submit validation claims.
  if (path[0] === "worker") return workerApi(req, path);
  const appHint = path[0] === "apps" && path[1] ? await findApp(path[1]) : null;
  const releaseHint =
    path[0] === "releases" && path[1] ? await releaseFor(path[1]) : null;
  const appId = appHint?.id ?? releaseHint?.app.id;
  const action =
    path[0] === "keys"
      ? "credentials"
      : method === "GET"
        ? path[0] === "releases" && path[2] === "validation"
          ? "write"
          : "read"
        : path[0] === "keys"
          ? "credentials"
          : path[0] === "publish-due" ||
              [
                "approve",
                "publish",
                "withdraw",
                "schedule",
                "promote",
              ].includes(path[2])
            ? "publish"
            : "write";
  const p = await authenticate(req, action, appId);
  if (p.applicationId && !appId)
    throw new HubError(
      "This credential requires an application-specific endpoint",
      403,
    );
  await rateLimit(req);
  if (appHint) authorizeApp(p, appHint);
  if (releaseHint) authorizeApp(p, releaseHint.app);
  if (path[0] === "publish-due" && method === "POST") {
    signManifest(
      { check: true },
      process.env.HUB_MANIFEST_PRIVATE_KEY,
      process.env.HUB_MANIFEST_KEY_ID,
    );
    const result = await transaction<HubRelease>(p.actor, [
      {
        query:
          "UPDATE hub_releases r SET status='published',published_at=now() FROM hub_applications a WHERE a.id=r.application_id AND a.organization_id=$1 AND r.status='scheduled' AND r.scheduled_at<=now() AND r.channel=ANY($2::text[]) RETURNING r.*",
        params: [p.organizationId, p.channels],
      },
    ]);
    return json({ published: result[0].map((r) => r.id) });
  }
  if (path[0] === "overview" && method === "GET") {
    const result = await sql.query(
      `SELECT
      (SELECT count(*) FROM hub_applications WHERE organization_id=$1) AS applications,
      (SELECT count(*) FROM hub_applications WHERE organization_id=$1 AND status='draft') AS drafts,
      (SELECT count(*) FROM hub_applications WHERE organization_id=$1 AND status='available') AS published_applications,
      count(*) FILTER(WHERE r.status='published') AS active_releases,
      count(*) FILTER(WHERE r.status='awaiting_approval') AS pending_approvals,
      count(*) FILTER(WHERE r.status='validation_failed') AS failed_validations,
      coalesce(sum(a.size_bytes) FILTER(WHERE a.uploaded_at IS NOT NULL),0) +
      (SELECT coalesce(sum(m.size_bytes),0) FROM hub_media m JOIN hub_applications p2 ON p2.id=m.application_id WHERE p2.organization_id=$1 AND m.uploaded_at IS NOT NULL) AS storage_bytes
      FROM hub_releases r JOIN hub_applications p ON p.id=r.application_id LEFT JOIN hub_artifacts a ON a.release_id=r.id WHERE p.organization_id=$1`,
      [p.organizationId],
    );
    const events = await sql.query(
      "SELECT e.kind,count(*) AS count,coalesce(sum(e.size_bytes),0) AS bytes FROM hub_events e JOIN hub_applications p ON p.id=e.application_id WHERE p.organization_id=$1 GROUP BY e.kind",
      [p.organizationId],
    );
    const audit = await sql.query(
      "SELECT * FROM hub_audit WHERE organization_id=$1 ORDER BY id DESC LIMIT 30",
      [p.organizationId],
    );
    return json({
      overview: result[0],
      events,
      audit,
      storageConfigured: !!process.env.HUB_BLOB_READ_WRITE_TOKEN,
      signingConfigured: !!process.env.HUB_MANIFEST_PRIVATE_KEY,
    });
  }
  if (path[0] === "apps" && path.length === 1) {
    if (method === "GET") {
      const offset = integer(
        req.nextUrl.searchParams.get("offset") ?? 0,
        "offset",
        0,
        1000000,
      );
      return json({
        applications: await sql.query<HubApp>(
          "SELECT * FROM hub_applications WHERE organization_id=$1 AND ($2::text IS NULL OR id::text=$2) ORDER BY created_at DESC LIMIT 100 OFFSET $3",
          [p.organizationId, p.applicationId, offset],
        ),
      });
    }
    if (method === "POST") {
      if (p.applicationId)
        throw new HubError(
          "Application-scoped credentials cannot register applications",
          403,
        );
      const values = applicationInput(await body(req));
      const result = await transaction<HubApp>(p.actor, [
        {
          query: `INSERT INTO hub_applications(organization_id,slug,name,subtitle,description,publisher,category,platform,visibility,status,package_name,launch_url,support_url,privacy_url,documentation_url,icon_url,features,screenshots,video_url)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb,$18::jsonb,$19) RETURNING *`,
          params: [p.organizationId, ...values],
        },
      ]);
      return json(result[0][0], 201);
    }
  }
  if (path[0] === "apps" && path.length === 2 && appHint) {
    if (method === "GET")
      return json({
        application: appHint,
        releases: await sql.query(
          "SELECT r.*,(SELECT jsonb_agg(c.channel ORDER BY c.channel) FROM hub_release_channels c WHERE c.release_id=r.id) AS channels,a.filename,a.size_bytes,a.sha256,a.signing_sha256,a.validated,j.result AS validation_result FROM hub_releases r LEFT JOIN hub_artifacts a ON a.release_id=r.id LEFT JOIN hub_validation_jobs j ON j.release_id=r.id WHERE r.application_id=$1 ORDER BY version_code DESC LIMIT 100",
          [appHint.id],
        ),
        signers: await sql.query(
          "SELECT sha256,created_at FROM hub_signing_identities WHERE application_id=$1",
          [appHint.id],
        ),
      });
    if (method === "PATCH") {
      const b = await body(req);
      const values = applicationInput({ ...appHint, ...b });
      if (
        b.package_name !== undefined &&
        b.package_name !== appHint.package_name
      ) {
        if (
          (
            await sql.query(
              "SELECT 1 FROM hub_releases WHERE application_id=$1 LIMIT 1",
              [appHint.id],
            )
          ).length
        )
          throw new HubError(
            "Package identity is locked after the first release",
            409,
          );
      }
      const result = await transaction<HubApp>(p.actor, [
        {
          query: `UPDATE hub_applications SET slug=$2,name=$3,subtitle=$4,description=$5,publisher=$6,category=$7,platform=$8,visibility=$9,status=$10,package_name=$11,launch_url=$12,support_url=$13,privacy_url=$14,documentation_url=$15,icon_url=$16,features=$17::jsonb,screenshots=$18::jsonb,video_url=$19,updated_at=now() WHERE id=$1 RETURNING *`,
          params: [appHint.id, ...values],
        },
      ]);
      return json(result[0][0]);
    }
  }
  if (
    path[0] === "apps" &&
    path[2] === "signers" &&
    appHint &&
    method === "POST"
  ) {
    const elevated = await authenticate(req, "publish", appHint.id);
    authorizeApp(elevated, appHint);
    const sha = fingerprint((await body(req)).sha256);
    await transaction(p.actor, [
      {
        query:
          "INSERT INTO hub_signing_identities(application_id,sha256) VALUES($1,$2) ON CONFLICT DO NOTHING",
        params: [appHint.id, sha],
      },
      {
        query:
          "INSERT INTO hub_audit(organization_id,actor,action,entity_id,detail) VALUES($1,$2,'signer.registered',$3,$4::jsonb)",
        params: [
          p.organizationId,
          p.actor,
          appHint.id,
          JSON.stringify({ sha256: sha }),
        ],
      },
    ]);
    return json({ sha256: sha }, 201);
  }
  if (
    path[0] === "apps" &&
    path[2] === "media" &&
    appHint &&
    method === "POST"
  ) {
    if (!process.env.HUB_BLOB_READ_WRITE_TOKEN)
      throw new HubError("Private media storage is not configured", 503);
    if (path.length === 3) {
      const b = await body(req);
      const mime = choice(
        b.content_type,
        ["image/png", "image/jpeg", "image/webp"],
        "image type",
      );
      const kind = choice(b.kind, ["icon", "screenshot"], "media kind");
      const rows = await sql.query(
        "INSERT INTO hub_media(application_id,pathname,kind,content_type,size_bytes) VALUES($1,$2,$3,$4,$5) RETURNING *",
        [
          appHint.id,
          `app-hub/media/${appHint.id}/${randomUUID()}.${mime.split("/")[1]}`,
          kind,
          mime,
          integer(b.size_bytes, "image size", 1, 10000000),
        ],
      );
      return json({ media: rows[0] }, 201);
    }
    if (path[4] === "finalize") {
      const media = (
        await sql.query<{
          id: string;
          pathname: string;
          kind: string;
          content_type: string;
          size_bytes: number;
          uploaded_at: string | null;
        }>("SELECT * FROM hub_media WHERE id::text=$1 AND application_id=$2", [
          path[3],
          appHint.id,
        ])
      )[0];
      if (!media) throw new HubError("Image reservation not found", 404);
      if (media.uploaded_at) return json({ completed: true });
      const blob = await get(media.pathname, {
        access: "private",
        token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
        useCache: false,
      });
      if (!blob || blob.statusCode !== 200)
        throw new HubError("Image upload unavailable", 409);
      const chunks: Uint8Array[] = [];
      let length = 0;
      const reader = blob.stream.getReader();
      while (true) {
        const item = await reader.read();
        if (item.done) break;
        length += item.value.length;
        if (length > media.size_bytes) {
          await reader.cancel();
          throw new HubError("Image exceeds reservation");
        }
        chunks.push(item.value);
      }
      if (length !== media.size_bytes)
        throw new HubError("Image size mismatch");
      const meta = await sharp(Buffer.concat(chunks), {
        limitInputPixels: 20000000,
      })
        .metadata()
        .catch(() => {
          throw new HubError("Invalid raster image");
        });
      if (
        !["png", "jpeg", "webp"].includes(meta.format ?? "") ||
        `image/${meta.format}` !== media.content_type
      )
        throw new HubError("Image content does not match its declared type");
      const origin = process.env.HUB_PUBLIC_ORIGIN ?? new URL(req.url).origin;
      const url = `${origin}/api/v1/apps/${appHint.id}/media/${media.id}`;
      await transaction(p.actor, [
        {
          query: "UPDATE hub_media SET uploaded_at=now() WHERE id=$1",
          params: [media.id],
        },
        {
          query:
            media.kind === "icon"
              ? "UPDATE hub_applications SET icon_url=$2,updated_at=now() WHERE id=$1"
              : "UPDATE hub_applications SET screenshots=screenshots||jsonb_build_array($2::text),updated_at=now() WHERE id=$1",
          params: [appHint.id, url],
        },
      ]);
      return json({ completed: true, url });
    }
  }
  if (
    path[0] === "apps" &&
    path[2] === "releases" &&
    appHint &&
    method === "POST"
  ) {
    if (!["android", "windows"].includes(appHint.platform) || !appHint.package_name)
      throw new HubError(
        "Register the actual native application identity first",
        409,
      );
    const b = await body(req);
    const channel = choice(b.channel ?? "internal", channels, "channel");
    if (!p.channels.includes(channel))
      throw new HubError("Channel forbidden", 403);
    const result = await transaction<HubRelease>(p.actor, [
      {
        query: `INSERT INTO hub_releases(application_id,version_name,version_code,channel,release_notes,required,minimum_app_version,created_by,platform)
      VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9) RETURNING *`,
        params: [
          appHint.id,
          text(b.version_name, "version name", 100),
          integer(b.version_code, "version code", 1),
          channel,
          JSON.stringify(strings(b.release_notes ?? [], 100)),
          b.required === true,
          integer(b.minimum_app_version ?? 0, "minimum app version"),
          p.actor,
          appHint.platform,
        ],
      },
    ]);
    return json(result[0][0], 201);
  }
  if (path[0] === "releases" && releaseHint) {
    const { r, app } = releaseHint;
    if (!p.channels.includes(r.channel))
      throw new HubError("Channel forbidden", 403);
    if (path[2] === "validation" && method === "GET")
      return json({
        releaseId: r.id,
        status: r.status,
        validation:
          (
            await sql.query(
              "SELECT status,result,completed_at FROM hub_validation_jobs WHERE release_id=$1",
              [r.id],
            )
          )[0] ?? null,
      });
    const b = method === "POST" ? await body(req) : {};
    if (path[2] === "promote" && method === "POST") {
      if (r.status !== "published")
        throw new HubError(
          "Only published validated releases can be promoted",
          409,
        );
      const channel = choice(b.channel, channels, "channel");
      if (!p.channels.includes(channel))
        throw new HubError("Channel forbidden", 403);
      await transaction(p.actor, [
        {
          query:
            "INSERT INTO hub_release_channels(release_id,channel) VALUES($1,$2) ON CONFLICT DO NOTHING",
          params: [r.id, channel],
        },
        {
          query:
            "INSERT INTO hub_audit(organization_id,actor,action,entity_id,detail) VALUES($1,$2,'release.promoted',$3,$4::jsonb)",
          params: [
            p.organizationId,
            p.actor,
            r.id,
            JSON.stringify({ channel }),
          ],
        },
      ]);
      return json({ releaseId: r.id, channel });
    }
    if (path[2] === "upload" && method === "POST") {
      if (!process.env.HUB_BLOB_READ_WRITE_TOKEN)
        throw new HubError(
          "Configure private Blob storage",
          503,
          "not_configured",
        );
      if (!["draft", "uploading"].includes(r.status))
        throw new HubError("Release is not uploadable", 409);
      const old = (
        await sql.query<Artifact>(
          "SELECT * FROM hub_artifacts WHERE release_id=$1",
          [r.id],
        )
      )[0];
      if (old) return json({ artifact: old, uploadUrl: "/api/app-hub/upload" });
      const filename = text(b.filename, "filename", 180);
      if (!(app.platform === 'windows' ? /^[a-zA-Z0-9._-]+\.msi$/i : /^[a-zA-Z0-9._-]+\.apk$/i).test(filename))
        throw new HubError(
          "Use the platform's installer extension and a filename containing only letters, numbers, dots, underscores and hyphens",
        );
      const result = await transaction<Artifact>(p.actor, [
        {
          query:
            "INSERT INTO hub_artifacts(release_id,pathname,filename,size_bytes) VALUES($1,$2,$3,$4) RETURNING *",
          params: [
            r.id,
            `app-hub/${app.id}/${r.id}/${randomUUID()}.apk`,
            filename,
            integer(b.size_bytes, "file size", 1, 536870912),
          ],
        },
        {
          query:
            "UPDATE hub_releases SET status='uploading' WHERE id=$1 AND status='draft'",
          params: [r.id],
        },
      ]);
      return json(
        { artifact: result[0][0], uploadUrl: "/api/app-hub/upload" },
        201,
      );
    }
    if (path[2] === "finalize" && method === "POST") {
      if (r.status !== "uploading") return json({ status: r.status });
      const a = (
        await sql.query<Artifact>(
          "SELECT * FROM hub_artifacts WHERE release_id=$1",
          [r.id],
        )
      )[0];
      if (!a) throw new HubError("No upload reservation", 409);
      const blob = await head(a.pathname, {
        token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
      });
      if (blob.size !== Number(a.size_bytes) || blob.pathname !== a.pathname)
        throw new HubError("Uploaded size or pathname mismatch", 409);
      if (
        !new URL(blob.url).hostname.endsWith(".private.blob.vercel-storage.com")
      )
        throw new HubError("APK store must be private", 503);
      await transaction(p.actor, [
        {
          query:
            "UPDATE hub_artifacts SET storage_url=$2,uploaded_at=now() WHERE id=$1 AND uploaded_at IS NULL",
          params: [a.id, blob.url],
        },
        {
          query:
            "UPDATE hub_releases SET status='validation_pending' WHERE id=$1 AND status='uploading'",
          params: [r.id],
        },
        {
          query:
            "INSERT INTO hub_validation_jobs(release_id) VALUES($1) ON CONFLICT DO NOTHING",
          params: [r.id],
        },
      ]);
      return json({ status: "validation_pending" });
    }
    if (
      ["approve", "publish", "withdraw", "schedule", "archive"].includes(
        path[2],
      ) &&
      method === "POST"
    ) {
      const target = path[2];
      let query: string;
      let params: unknown[];
      if (target === "approve") {
        query =
          "UPDATE hub_releases SET status='approved',approved_by=$2 WHERE id=$1 AND status='awaiting_approval' RETURNING *";
        params = [r.id, p.actor];
      } else if (target === "publish") {
        signManifest(
          { check: true },
          process.env.HUB_MANIFEST_PRIVATE_KEY,
          process.env.HUB_MANIFEST_KEY_ID,
        );
        query =
          "UPDATE hub_releases SET status='published',published_at=now() WHERE id=$1 AND status IN ('approved','scheduled') AND (scheduled_at IS NULL OR scheduled_at<=now()) RETURNING *";
        params = [r.id];
      } else if (target === "schedule") {
        const date = new Date(text(b.scheduled_at, "publication date"));
        if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now())
          throw new HubError("Choose a future publication date");
        query =
          "UPDATE hub_releases SET status='scheduled',scheduled_at=$2 WHERE id=$1 AND status='approved' RETURNING *";
        params = [r.id, date.toISOString()];
      } else if (target === "withdraw") {
        query =
          "UPDATE hub_releases SET status='withdrawn',withdrawn_at=now(),withdrawal_reason=$2 WHERE id=$1 AND status IN ('published','scheduled','superseded') RETURNING *";
        params = [r.id, text(b.reason, "withdrawal reason", 2000)];
      } else {
        query =
          "UPDATE hub_releases SET status='archived' WHERE id=$1 AND status IN ('draft','validation_failed','withdrawn') RETURNING *";
        params = [r.id];
      }
      const result = await transaction<HubRelease>(p.actor, [
        { query, params },
      ]);
      if (!result[0][0])
        throw new HubError("Release transition unavailable", 409, "conflict");
      return json(result[0][0]);
    }
  }
  if (path[0] === "keys") {
    if (method === "GET")
      return json({
        keys: await sql.query(
          "SELECT id,name,application_id,scopes,channels,expires_at,revoked_at FROM hub_api_keys WHERE organization_id=$1 ORDER BY created_at DESC LIMIT 100",
          [p.organizationId],
        ),
      });
    if (method === "POST" && path.length === 1) {
      const b = await body(req);
      const scopes = strings(b.scopes ?? ["read"]);
      if (
        scopes.some(
          (s) =>
            !["read", "write", "publish", "worker", "credentials"].includes(s),
        )
      )
        throw new HubError("Invalid scopes");
      const allowedChannels = strings(b.channels ?? ["internal"]);
      if (allowedChannels.some((c) => !channels.includes(c)))
        throw new HubError("Invalid channels");
      const applicationId = b.application_id
        ? text(b.application_id, "application ID")
        : null;
      if (applicationId) {
        const app = await findApp(applicationId);
        if (!app) throw new HubError("Application not found", 404);
        authorizeApp(p, app);
      }
      const token = `cel3_${randomBytes(32).toString("hex")}`;
      const days = integer(b.days ?? 30, "expiry days", 1, 90);
      const result = await transaction<{ id: string }>(p.actor, [
        {
          query:
            "INSERT INTO hub_api_keys(organization_id,application_id,name,token_hash,scopes,channels,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+make_interval(days=>$7)) RETURNING id",
          params: [
            p.organizationId,
            applicationId,
            text(b.name, "key name"),
            digest(token),
            scopes,
            allowedChannels,
            days,
          ],
        },
        {
          query:
            "INSERT INTO hub_audit(organization_id,actor,action,entity_id) VALUES($1,$2,'credential.created','api-key')",
          params: [p.organizationId, p.actor],
        },
      ]);
      return json({ id: result[0][0].id, token }, 201);
    }
    if (method === "DELETE" && path[1]) {
      await transaction(p.actor, [
        {
          query:
            "UPDATE hub_api_keys SET revoked_at=now() WHERE id::text=$1 AND organization_id=$2",
          params: [path[1], p.organizationId],
        },
        {
          query:
            "INSERT INTO hub_audit(organization_id,actor,action,entity_id) VALUES($1,$2,'credential.revoked',$3)",
          params: [p.organizationId, p.actor, path[1]],
        },
      ]);
      return json({ revoked: true });
    }
  }
  throw new HubError("Endpoint not found", 404, "not_found");
}

async function workerApi(req: NextRequest, path: string[]) {
  if (!req.headers.get("authorization"))
    throw new HubError("Worker API credential required", 401);
  const p = await authenticate(req, "worker");
  await rateLimit(req, 60);
  if (path[1] === "claim" && req.method === "POST") {
    const input = await body(req);
    const platforms = strings(input.platforms ?? ['android']);
    if (!platforms.length || platforms.some(platform => !['android','windows'].includes(platform))) throw new HubError('Invalid validator platforms');
    const token = randomBytes(32).toString("hex");
    const result = await transaction<{ id: string; release_id: string }>(
      p.actor,
      [
        {
          query: `UPDATE hub_validation_jobs SET status='running',claimed_by=$2,claim_token_hash=$3,lease_until=now()+interval '10 minutes'
      WHERE id=(SELECT j.id FROM hub_validation_jobs j JOIN hub_releases r ON r.id=j.release_id JOIN hub_applications a ON a.id=r.application_id
      WHERE a.organization_id=$1 AND r.platform=ANY($4::text[]) AND (j.status='pending' OR (j.status='running' AND j.lease_until<now())) ORDER BY j.created_at FOR UPDATE OF j SKIP LOCKED LIMIT 1) RETURNING id,release_id`,
          params: [p.organizationId, p.keyId, digest(token), platforms],
        },
      ],
    );
    const job = result[0][0];
    if (!job) return json({ job: null });
    await transaction(p.actor, [
      {
        query:
          "UPDATE hub_releases SET status='validating' WHERE id=$1 AND status='validation_pending'",
        params: [job.release_id],
      },
    ]);
    const { r, app } = await releaseFor(job.release_id);
    const a = (
      await sql.query<Artifact>(
        "SELECT * FROM hub_artifacts WHERE release_id=$1",
        [r.id],
      )
    )[0];
    return json({
      job: {
        id: job.id,
        claimToken: token,
        release: r,
        application: { id: app.id, package_name: app.package_name, platform: app.platform },
        sizeBytes: a.size_bytes,
      },
    });
  }
  const job = (
    await sql.query<{ id: string; release_id: string }>(
      `SELECT j.id,j.release_id FROM hub_validation_jobs j JOIN hub_releases r ON r.id=j.release_id JOIN hub_applications a ON a.id=r.application_id
    WHERE j.id::text=$1 AND j.status='running' AND j.claimed_by=$2 AND j.claim_token_hash=$3 AND j.lease_until>now() AND a.organization_id=$4`,
      [
        path[1],
        p.keyId,
        digest(req.headers.get("x-hub-claim") ?? ""),
        p.organizationId,
      ],
    )
  )[0];
  if (!job) throw new HubError("Job claim expired or unavailable", 409);
  const { r, app } = await releaseFor(job.release_id);
  const a = (
    await sql.query<Artifact>(
      "SELECT * FROM hub_artifacts WHERE release_id=$1",
      [r.id],
    )
  )[0];
  if (path[2] === "download" && req.method === "GET") {
    const blob = await get(a.pathname, {
      access: "private",
      token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
      useCache: false,
    });
    if (!blob || blob.statusCode !== 200)
      throw new HubError("Artifact unavailable", 503);
    return new Response(blob.stream, {
      headers: {
        ...headers,
        "Content-Type": installerMime(app.platform),
        "Content-Length": String(a.size_bytes),
      },
    });
  }
  if (path[2] === "result" && req.method === "POST") {
    const report = await body(req);
    let validationError: string | null = null;
    try {
      assertValidation(report, {
        ...r,
        ...a,
        package_name: app.package_name,
        signers: (
          await sql.query<{ sha256: string }>(
            "SELECT sha256 FROM hub_signing_identities WHERE application_id=$1",
            [app.id],
          )
        ).map((s) => s.sha256),
      });
    } catch (e) {
      validationError = (e as Error).message;
    }
    const passed = !validationError;
    // Lock/recheck the claim in the same transaction as storing the result.
    await transaction(p.actor, [
      {
        query:
          "SELECT 1 / (CASE WHEN count(*)=1 THEN 1 ELSE 0 END) FROM (SELECT id FROM hub_validation_jobs WHERE id=$1 AND status='running' AND claim_token_hash=$2 AND lease_until>now() FOR UPDATE) claimed",
        params: [job.id, digest(req.headers.get("x-hub-claim") ?? "")],
      },
      ...(passed
        ? [
            {
              query:
            "UPDATE hub_artifacts SET sha256=$2,signing_sha256=$3,package_name=$4,validated=true,validation_metadata=$5::jsonb WHERE id=$1",
              params: [
                a.id,
                report.sha256,
                r.platform === 'windows' && report.authenticodeStatus === 'unsigned' ? null : fingerprint(report.signingCertificateSha256),
                report.packageName,
                JSON.stringify(r.platform === 'windows' ? report : {}),
              ],
            },
            {
              query:
                "UPDATE hub_releases SET minimum_sdk=$2,architectures=$3::jsonb,minimum_windows_build=$4 WHERE id=$1",
              params: [
                r.id,
                r.platform === 'windows' ? null : report.minimumSdkVersion,
                JSON.stringify(report.architectures),
                r.platform === 'windows' ? report.minimumWindowsBuild : null,
              ],
            },
          ]
        : []),
      {
        query:
          "UPDATE hub_validation_jobs SET status=$2,result=$3::jsonb,completed_at=now() WHERE id=$1",
        params: [
          job.id,
          passed ? "passed" : "failed",
          JSON.stringify(passed ? report : { error: validationError }),
        ],
      },
      {
        query:
          "UPDATE hub_releases SET status=$2 WHERE id=$1 AND status='validating'",
        params: [r.id, passed ? "awaiting_approval" : "validation_failed"],
      },
    ]);
    return json({ passed, error: validationError });
  }
  throw new HubError("Endpoint not found", 404);
}

export async function handleAdmin(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    return await adminApi(req, (await context.params).path);
  } catch (e) {
    return errorResponse(e);
  }
}
export function errorResponse(e: unknown) {
  if (e instanceof HubError)
    return json({ error: { code: e.code, message: e.message } }, e.status);
  const code = (e as { code?: string })?.code;
  if (code === "23505")
    return json(
      {
        error: {
          code: "conflict",
          message: "This application slug or release version already exists",
        },
      },
      409,
    );
  if (code === "P0001")
    return json(
      {
        error: {
          code: "conflict",
          message: "Release transition or artifact change rejected",
        },
      },
      409,
    );
  console.error(
    "App Hub request failed",
    code ?? (e instanceof Error ? e.name : "unknown"),
  );
  return json(
    {
      error: {
        code: "unavailable",
        message:
          "App Hub is unavailable. Check database migration and service configuration.",
      },
    },
    503,
  );
}
