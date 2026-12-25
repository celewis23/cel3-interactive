import { NextRequest } from "next/server";
import { get } from "@vercel/blob";
import { authenticate, authorizeApp, rateLimit } from "./auth";
import {
  findApp,
  sql,
  type HubApp,
  type HubRelease,
  type Artifact,
} from "./db";
import {
  HubError,
  integer,
  choice,
  channels,
  compatible,
  signManifest,
} from "./core.mjs";
import { json, errorResponse, body, headers } from "./admin-api";
import { ownerDownloadAllowed, ownerDeviceReader } from "./owner-download";
import { installerMime, isOwnerApplication } from './windows.mjs';

export async function reader(
  req: NextRequest,
  app: HubApp,
  channel = "stable",
) {
  if (isOwnerApplication(app.slug) && app.visibility === "public" && ["available", "beta"].includes(app.status) && channel === "stable" && await ownerDeviceReader(req)) return;
  if (
    app.visibility === "public" &&
    ["available", "beta"].includes(app.status) &&
    channel === "stable" &&
    !req.headers.has("authorization")
  )
    return;
  const p = await authenticate(req, "read", app.id);
  authorizeApp(p, app);
  if (!p.channels.includes(channel))
    throw new HubError("Channel forbidden", 403, "forbidden");
}
export function publicApp(app: HubApp) {
  const {
    id,
    slug,
    name,
    subtitle,
    description,
    publisher,
    category,
    platform,
    status,
    launch_url,
    support_url,
    privacy_url,
    documentation_url,
    icon_url,
    features,
    screenshots,
    video_url,
  } = app;
  return {
    id,
    slug,
    name,
    subtitle,
    description,
    publisher,
    category,
    platform,
    status,
    launch_url,
    support_url,
    privacy_url,
    documentation_url,
    icon_url,
    features,
    screenshots,
    video_url,
  };
}
function manifest(req: NextRequest, app: HubApp, r: HubRelease, a: Artifact) {
  const configured = process.env.HUB_PUBLIC_ORIGIN;
  if (process.env.NODE_ENV === "production" && !configured)
    throw new HubError("Configure HUB_PUBLIC_ORIGIN", 503);
  const origin = configured
    ? new URL(configured).origin
    : new URL(req.url).origin;
  if (process.env.NODE_ENV === "production" && !origin.startsWith("https://"))
    throw new HubError("HTTPS public origin required", 503);
  return {
    schemaVersion: 1,
    appId: app.slug,
    applicationId: app.id,
    platform: r.platform,
    issuedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
    release: {
      id: r.id,
      versionName: r.version_name,
      versionCode: Number(r.version_code),
      channel: r.channel,
      packageName: a.package_name,
      minimumSdkVersion: r.minimum_sdk,
      architectures: r.architectures,
      publishedAt: r.published_at,
      required: r.required,
      releaseNotes: r.release_notes,
      artifact: {
        downloadUrl: `${origin}/api/v1/releases/${r.id}/download?channel=${r.channel}`,
        sizeBytes: Number(a.size_bytes),
        sha256: a.sha256,
        signingCertificateSha256: a.signing_sha256,
      },
    },
  };
}
export async function publicApi(req: NextRequest, path: string[]) {
  await rateLimit(req);
  if (
    path[0] === "releases" &&
    path[2] === "download" &&
    req.method === "GET"
  ) {
    const selectedChannel = choice(
      req.nextUrl.searchParams.get("channel") ?? "stable",
      channels,
      "channel",
    );
    const r = (
      await sql.query<HubRelease>(
        "SELECT r.*,c.channel FROM hub_releases r JOIN hub_release_channels c ON c.release_id=r.id WHERE r.id::text=$1 AND r.status='published' AND c.channel=$2",
        [path[1], selectedChannel],
      )
    )[0];
    if (!r) throw new HubError("Release not found", 404);
    const app = await findApp(r.application_id);
    if (!app) throw new HubError("Application not found", 404);
    if (isOwnerApplication(app.slug) && !await ownerDownloadAllowed(req)) throw new HubError("An owner console download access code is required", 403, "download_code_required");
    await reader(req, app, r.channel);
    if (["archived", "discontinued"].includes(app.status))
      throw new HubError("Application unavailable", 404);
    const a = (
      await sql.query<Artifact>(
        "SELECT * FROM hub_artifacts WHERE release_id=$1 AND validated=true",
        [r.id],
      )
    )[0];
    if (!a) throw new HubError("Artifact unavailable", 404);
    const blob = await get(a.pathname, {
      access: "private",
      token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
      useCache: false,
    });
    if (!blob || blob.statusCode !== 200)
      throw new HubError("Artifact unavailable", 503);
    // These are initiated downloads, never confirmed installations or completed bytes.
    await sql.query(
      "INSERT INTO hub_events(application_id,release_id,kind,size_bytes) VALUES($1,$2,'download_started',$3)",
      [app.id, r.id, a.size_bytes],
    );
    return new Response(blob.stream, {
      headers: {
        ...headers,
        "Content-Type": installerMime(app.platform),
        "Content-Disposition": `attachment; filename="${a.filename}"`,
        "Content-Length": String(a.size_bytes),
        "X-Package-SHA256": a.sha256,
      },
    });
  }
  if (path[0] !== "apps" || !path[1])
    throw new HubError("Endpoint not found", 404);
  const app = await findApp(path[1]);
  if (!app) throw new HubError("Application not found", 404);
  if (path[2] === "media" && path[3] && req.method === "GET") {
    if (!(
      app.visibility === "public" &&
      ["available", "beta", "coming_soon", "discontinued"].includes(app.status)
    ))
      await reader(req, app);
    const media = (
      await sql.query<{
        pathname: string;
        content_type: string;
        size_bytes: number;
      }>(
        "SELECT pathname,content_type,size_bytes FROM hub_media WHERE id::text=$1 AND application_id=$2 AND uploaded_at IS NOT NULL",
        [path[3], app.id],
      )
    )[0];
    if (!media) throw new HubError("Image not found", 404);
    const blob = await get(media.pathname, {
      access: "private",
      token: process.env.HUB_BLOB_READ_WRITE_TOKEN,
    });
    if (!blob || blob.statusCode !== 200)
      throw new HubError("Image unavailable", 503);
    return new Response(blob.stream, {
      headers: {
        ...headers,
        "Content-Type": media.content_type,
        "Content-Length": String(media.size_bytes),
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  const channel = choice(
    req.nextUrl.searchParams.get("channel") ?? "stable",
    channels,
    "channel",
  );
  await reader(req, app, channel);
  if (["archived", "discontinued"].includes(app.status))
    throw new HubError("Application unavailable", 404);
  if (path.length === 2 && req.method === "GET")
    return json({ schemaVersion: 1, application: publicApp(app) });
  if (path[2] === "releases" && req.method === "GET") {
    const offset = integer(
      req.nextUrl.searchParams.get("offset") ?? 0,
      "offset",
      0,
      1000000,
    );
    return json({
      schemaVersion: 1,
      releases: await sql.query(
        "SELECT r.id,version_name,version_code,c.channel,release_notes,minimum_sdk,architectures,published_at FROM hub_releases r JOIN hub_release_channels c ON c.release_id=r.id WHERE application_id=$1 AND c.channel=$2 AND status='published' ORDER BY version_code DESC LIMIT 50 OFFSET $3",
        [app.id, channel, offset],
      ),
    });
  }
  if (path[2] === "updates" && req.method === "GET") {
    if (app.platform === 'windows') return windowsUpdates(req, app, channel);
    const q = req.nextUrl.searchParams;
    const query = {
      platform: choice(q.get("platform"), ["android"], "platform"),
      channel,
      versionCode: integer(q.get("versionCode"), "versionCode", 1),
      sdkVersion: integer(q.get("sdkVersion"), "sdkVersion", 1, 10000),
      architecture: q.get("architecture") ?? "",
    };
    if (
      !["arm64-v8a", "armeabi-v7a", "x86", "x86_64", "armeabi"].includes(
        query.architecture,
      )
    )
      throw new HubError("A supported architecture is required");
    const releases = await sql.query<HubRelease>(
      "SELECT r.*,c.channel FROM hub_releases r JOIN hub_release_channels c ON c.release_id=r.id WHERE application_id=$1 AND status='published' AND platform=$2 AND c.channel=$3 AND version_code>$4 AND minimum_app_version<=$4 AND minimum_sdk<=$5 AND (jsonb_array_length(architectures)=0 OR architectures ? $6) ORDER BY version_code DESC LIMIT 1",
      [
        app.id,
        query.platform,
        channel,
        query.versionCode,
        query.sdkVersion,
        query.architecture,
      ],
    );
    const r = releases.find((r) => compatible(r, query));
    await sql.query(
      "INSERT INTO hub_events(application_id,release_id,kind) SELECT $1::uuid,$2::uuid,'update_check' UNION ALL SELECT $1::uuid,$2::uuid,'update_available' WHERE $2::uuid IS NOT NULL",
      [app.id, r?.id ?? null],
    );
    if (!r)
      return json({
        schemaVersion: 1,
        appId: app.slug,
        platform: "android",
        updateAvailable: false,
      });
    const a = (
      await sql.query<Artifact>(
        "SELECT * FROM hub_artifacts WHERE release_id=$1 AND validated=true",
        [r.id],
      )
    )[0];
    if (!a) throw new HubError("Validated artifact unavailable", 503);
    const payload = manifest(req, app, r, a);
    return json({
      schemaVersion: 1,
      appId: app.slug,
      platform: "android",
      updateAvailable: true,
      release: payload.release,
      signedManifest: signManifest(
        payload,
        process.env.HUB_MANIFEST_PRIVATE_KEY,
        process.env.HUB_MANIFEST_KEY_ID,
      ),
    });
  }
  if (
    path[2] === "events" &&
    ["install", "update"].includes(path[3]) &&
    req.method === "POST"
  ) {
    const b = await body(req);
    if (b.consent !== true)
      throw new HubError("Explicit telemetry consent required");
    if (typeof b.releaseId !== "string")
      throw new HubError("Release ID required");
    const rows = await sql.query(
      "INSERT INTO hub_events(application_id,release_id,kind) SELECT $1,r.id,$3 FROM hub_releases r JOIN hub_release_channels c ON c.release_id=r.id WHERE r.id::text=$2 AND application_id=$1 AND status IN ('published','superseded','withdrawn') AND c.channel=$4 RETURNING id",
      [
        app.id,
        b.releaseId,
        path[3] === "install" ? "install_reported" : "update_reported",
        channel,
      ],
    );
    if (!rows.length) throw new HubError("Release not found", 404);
    return json({ accepted: true }, 202);
  }
  throw new HubError("Endpoint not found", 404);
}
async function windowsUpdates(req: NextRequest, app: HubApp, channel: string) {
  const q = req.nextUrl.searchParams;
  choice(q.get('platform'), ['windows'], 'platform');
  const version = integer(q.get('versionCode'), 'version code', 1);
  const build = integer(q.get('osBuild'), 'Windows build', 10240, 1000000);
  const architecture = choice(q.get('architecture'), ['x64'], 'architecture');
  const [release] = await sql.query<HubRelease>("SELECT r.*,c.channel FROM hub_releases r JOIN hub_release_channels c ON c.release_id=r.id WHERE r.application_id=$1 AND r.platform='windows' AND r.status='published' AND c.channel=$2 AND r.version_code>$3 AND r.minimum_app_version<=$3 AND r.minimum_windows_build<=$4 AND r.architectures ? $5 ORDER BY r.version_code DESC LIMIT 1", [app.id, channel, version, build, architecture]);
  if (!release) return json({ schemaVersion: 2, appId: app.slug, platform: 'windows', updateAvailable: false });
  const [artifact] = await sql.query<Artifact>('SELECT * FROM hub_artifacts WHERE release_id=$1 AND validated=true', [release.id]);
  if (!artifact || artifact.validation_metadata?.platform !== 'windows') throw new HubError('Validated Windows installer unavailable', 503);
  const origin = process.env.HUB_PUBLIC_ORIGIN ?? new URL(req.url).origin;
  if (new URL(origin).protocol !== 'https:') throw new HubError('HTTPS Hub origin required', 503);
  const payload = {
    schemaVersion: 2, appId: app.slug, applicationId: app.id, platform: 'windows',
    issuedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 900000).toISOString(),
    release: {
      id: release.id, versionName: release.version_name, versionCode: Number(release.version_code), packageName: app.package_name,
      channel, minimumWindowsBuild: release.minimum_windows_build, architectures: release.architectures,
      releaseNotes: release.release_notes, required: release.required,
      artifact: { downloadUrl: `${origin}/api/v1/releases/${release.id}/download?channel=${channel}`, sizeBytes: Number(artifact.size_bytes), sha256: artifact.sha256,
        installerFormat: 'msi', authenticodeStatus: artifact.validation_metadata.authenticodeStatus, signingCertificateSha256: artifact.signing_sha256 },
    },
  };
  return json({ schemaVersion: 2, appId: app.slug, platform: 'windows', updateAvailable: true,
    signedManifest: signManifest(payload, process.env.HUB_MANIFEST_PRIVATE_KEY, process.env.HUB_MANIFEST_KEY_ID) });
}
export async function handlePublic(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    return await publicApi(req, (await context.params).path);
  } catch (e) {
    return errorResponse(e);
  }
}
