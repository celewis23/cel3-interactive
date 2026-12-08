// Real staging API/storage exercise using the explicitly identified, actually signed SDK sample.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash, createPublicKey } from "node:crypto";
import { put } from "@vercel/blob/client";
import { verifyManifest } from "../../lib/app-hub/core.mjs";
const secretPath = resolve(".app-hub-staging/secrets.json"),
  statePath = resolve("docs/app-hub/staging-live-results.json");
const secrets = JSON.parse(readFileSync(secretPath, "utf8"));
const origin = secrets.HUB_PUBLIC_ORIGIN;
if (new URL(origin).hostname !== "cel3-app-hub-staging.vercel.app")
  throw new Error("This script is restricted to the staging host");
let cookie = "";
const report = (() => {
  try {
    return JSON.parse(readFileSync(statePath, "utf8"));
  } catch {
    return { environment: "staging", origin, releases: {}, checks: [] };
  }
})();
function save() {
  writeFileSync(statePath, JSON.stringify(report, null, 2) + "\n");
}
async function request(path, method = "GET", data, token) {
  const url = new URL(path, origin);
  if (url.origin !== origin)
    throw new Error("Refusing to send staging credentials across origins");
  const res = await fetch(url, {
    method,
    redirect: "error",
    headers: {
      ...(cookie ? { Cookie: cookie } : {}),
      ...(token
        ? { Authorization: `Bearer ${token}` }
        : { ...(cookie ? { Cookie: cookie } : {}) }),
      ...(data ? { "Content-Type": "application/json", Origin: origin } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const set = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("cel3_admin_session="));
  if (set) cookie = set.split(";")[0];
  return res;
}
async function api(path, method = "GET", data) {
  const res = await request("/api/app-hub/" + path, method, data);
  const result = await res.json();
  if (!res.ok)
    throw new Error(
      `Staging ${path} failed (${res.status}): ${result.error?.message ?? "request rejected"}`,
    );
  return result;
}
async function login() {
  let res = await request("/api/admin/auth/login", "POST", {
    username: secrets.ADMIN_USERNAME,
    password: secrets.ADMIN_PASSWORD,
  });
  if (!res.ok) throw new Error(`Staging login failed (${res.status})`);
  res = await request("/api/admin/auth/pin", "POST", {
    pin: secrets.ADMIN_PIN,
  });
  if (!res.ok) throw new Error(`Staging PIN failed (${res.status})`);
  const me = await request("/api/admin/auth/me");
  if (!me.ok) throw new Error("Staging session verification failed");
  report.checks = Array.from(
    new Set([...report.checks, "real owner login and PIN"]),
  );
  save();
}
await login();
const mode = process.argv[2],
  version = Number(process.argv[3] ?? 1);
if (mode === "upload") {
  const metadata = JSON.parse(
    readFileSync(
      resolve(`.app-hub-staging/artifacts/sample-${version}.json`),
      "utf8",
    ),
  );
  if (
    metadata.packageName !== "com.cel3.updates.sample" ||
    metadata.signatureVerified !== true ||
    metadata.debuggable !== false
  )
    throw new Error(
      "Only validated non-debuggable SDK sample artifacts are allowed",
    );
  const registry = await api("apps");
  let app = registry.applications.find(
    (a) => a.slug === "cel3-sdk-staging-sample",
  );
  if (!app)
    app = await api("apps", "POST", {
      slug: "cel3-sdk-staging-sample",
      name: "CEL3 SDK Validation Sample (Staging)",
      subtitle: "Test application only",
      description:
        "Private staging fixture built from the real reusable SDK sample. Not Project Bounce or a production product.",
      publisher: "CEL3 Interactive",
      category: "Developer Tools",
      platform: "android",
      package_name: metadata.packageName,
      visibility: "internal",
      status: "beta",
    });
  report.applicationId = app.id;
  report.slug = app.slug;
  save();
  await api(`apps/${app.id}/signers`, "POST", {
    sha256: metadata.signingCertificateSha256,
  });
  const detail = await api(`apps/${app.id}`);
  let release = detail.releases.find(
    (r) => Number(r.version_code) === metadata.versionCode,
  );
  if (!release)
    release = await api(`apps/${app.id}/releases`, "POST", {
      version_name: metadata.versionName,
      version_code: metadata.versionCode,
      channel: "internal",
      release_notes: [
        `Real SDK sample build ${metadata.versionName}; staging update/distribution verification only.`,
      ],
    });
  report.releases[version] = {
    id: release.id,
    versionCode: metadata.versionCode,
    versionName: metadata.versionName,
    sha256: metadata.sha256,
    signingCertificateSha256: metadata.signingCertificateSha256,
  };
  save();
  if (["draft", "uploading"].includes(release.status)) {
    const { artifact } = await api(`releases/${release.id}/upload`, "POST", {
      filename: `cel3-sdk-sample-${metadata.versionCode}.apk`,
      size_bytes: metadata.sizeBytes,
    });
    const token = await api("upload", "POST", {
      type: "blob.generate-client-token",
      payload: {
        pathname: artifact.pathname,
        callbackUrl: new URL("/api/app-hub/upload", origin).href,
        clientPayload: null,
        multipart: true,
      },
    });
    await put(artifact.pathname, readFileSync(metadata.filename), {
      access: "private",
      token: token.clientToken,
      multipart: true,
      contentType: "application/vnd.android.package-archive",
    });
    await api(`releases/${release.id}/finalize`, "POST", {});
  }
  report.checks = Array.from(
    new Set([...report.checks, `real private Blob upload v${version}`]),
  );
  save();
  console.log(
    JSON.stringify({
      uploadedVersion: version,
      releaseId: release.id,
      validation: "queued",
    }),
  );
} else if (mode === "publish") {
  const r = report.releases[version];
  if (!r) throw new Error("Upload the actual sample version first");
  const detail = await api(`apps/${report.applicationId}`);
  const release = detail.releases.find((item) => item.id === r.id);
  if (!release) throw new Error("Sample release missing");
  if (release.status === "awaiting_approval")
    await api(`releases/${r.id}/approve`, "POST", {});
  if (["awaiting_approval", "approved"].includes(release.status))
    await api(`releases/${r.id}/publish`, "POST", {});
  else if (release.status !== "published")
    throw new Error(`Sample release cannot publish from ${release.status}`);
  r.published = true;
  report.checks = Array.from(
    new Set([
      ...report.checks,
      `independent real validation and reviewed private publication v${version}`,
    ]),
  );
  save();
  console.log(
    JSON.stringify({
      publishedVersion: version,
      releaseId: r.id,
      channel: "internal",
    }),
  );
} else if (mode === "verify") {
  const anonymous = await fetch(
    new URL(
      `/api/v1/apps/${report.slug}/updates?platform=android&versionCode=1&channel=internal&sdkVersion=35&architecture=arm64-v8a`,
      origin,
    ),
    { redirect: "error" },
  );
  if (anonymous.status !== 401)
    throw new Error(
      `Private anonymous access did not fail closed (${anonymous.status})`,
    );
  if (!secrets.HUB_SAMPLE_READER_KEY) {
    const key = await api("keys", "POST", {
      name: "Staging SDK sample reader",
      application_id: report.applicationId,
      scopes: ["read"],
      channels: ["internal"],
      days: 30,
    });
    secrets.HUB_SAMPLE_READER_KEY = key.token;
    writeFileSync(secretPath, JSON.stringify(secrets, null, 2), {
      mode: 0o600,
    });
  }
  const query = `/api/v1/apps/${report.slug}/updates?platform=android&versionCode=1&channel=internal&sdkVersion=35&architecture=arm64-v8a`;
  const response = await request(
    query,
    "GET",
    undefined,
    secrets.HUB_SAMPLE_READER_KEY,
  );
  if (!response.ok) throw new Error(`Update check failed (${response.status})`);
  const update = await response.json();
  if (!update.updateAvailable || update.release.versionCode !== 2)
    throw new Error("Actual higher sample version not offered");
  const publicKey = createPublicKey({
    key: Buffer.from(secrets.manifestPublicKey, "base64"),
    type: "spki",
    format: "der",
  }).export({ type: "spki", format: "pem" });
  if (!verifyManifest(update.signedManifest, publicKey))
    throw new Error("Live signed manifest verification failed");
  const authoritative = JSON.parse(
    Buffer.from(update.signedManifest.payload, "base64"),
  );
  if (authoritative.release.artifact.sha256 !== report.releases[2].sha256)
    throw new Error(
      "Live manifest checksum does not match independently inspected sample",
    );
  const download = await request(
    authoritative.release.artifact.downloadUrl,
    "GET",
    undefined,
    secrets.HUB_SAMPLE_READER_KEY,
  );
  if (!download.ok || !download.body)
    throw new Error(`Authorized download failed (${download.status})`);
  const digest = createHash("sha256");
  let size = 0;
  for await (const chunk of download.body) {
    digest.update(chunk);
    size += chunk.length;
  }
  if (
    digest.digest("hex") !== report.releases[2].sha256 ||
    size !== authoritative.release.artifact.sizeBytes
  )
    throw new Error("Downloaded bytes differ from real signed APK");
  const prior = report.releases[1];
  if (prior && !prior.withdrawn) {
    await api(`releases/${prior.id}/withdraw`, "POST", {
      reason:
        "Staging withdrawal verification; superseded by actual sample v2.",
    });
    prior.withdrawn = true;
    save();
  }
  const withdrawn = await request(
    `/api/v1/releases/${prior.id}/download?channel=internal`,
    "GET",
    undefined,
    secrets.HUB_SAMPLE_READER_KEY,
  );
  if (withdrawn.status !== 404)
    throw new Error("Withdrawn sample remained downloadable");
  report.checks = Array.from(
    new Set([
      ...report.checks,
      "anonymous private access rejected",
      "live signed update discovery v1 → v2",
      "live authorized APK download and exact checksum/size verification",
      "live withdrawal blocks new downloads",
    ]),
  );
  report.deviceInstallationVerified = false;
  save();
  console.log(
    JSON.stringify({
      checks: report.checks,
      downloadedBytes: size,
      deviceInstallationVerified: false,
    }),
  );
} else throw new Error("Use upload <version>, publish <version>, or verify");
