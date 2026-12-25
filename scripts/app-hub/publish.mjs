// Creates a draft and uploads only. Approval/publication require separate credentials and explicit calls.
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { put } from "@vercel/blob/client";
const origin = process.env.HUB_PUBLIC_ORIGIN,
  key = process.env.HUB_PUBLISHER_KEY,
  appId = process.env.HUB_APPLICATION_ID;
const windows = process.env.HUB_PLATFORM === 'windows';
const filename = windows ? process.env.HUB_MSI_PATH : process.env.HUB_APK_PATH;
if (!origin || !key || !appId || !filename)
  throw new Error(
    "Missing HUB_PUBLIC_ORIGIN, HUB_PUBLISHER_KEY, HUB_APPLICATION_ID or HUB_APK_PATH",
  );
if (
  new URL(origin).protocol !== "https:" &&
  new URL(origin).hostname !== "localhost"
)
  throw new Error("HTTPS required");
async function api(path, data) {
  const res = await fetch(new URL(`/api/app-hub/${path}`, origin), {
    method: "POST",
    redirect: "error",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error?.message ?? "Release API failed");
  return result;
}
const release = await api(`apps/${appId}/releases`, {
  version_name: process.env.HUB_VERSION_NAME,
  version_code: Number(process.env.HUB_VERSION_CODE),
  channel: process.env.HUB_CHANNEL || "internal",
  release_notes: (process.env.HUB_RELEASE_NOTES || "")
    .split("\n")
    .filter(Boolean),
});
const { artifact } = await api(`releases/${release.id}/upload`, {
  filename: basename(filename),
  size_bytes: statSync(filename).size,
});
const token = await api("upload", {
  type: "blob.generate-client-token",
  payload: {
    pathname: artifact.pathname,
    callbackUrl: new URL("/api/app-hub/upload", origin).href,
    clientPayload: null,
    multipart: true,
  },
});
await put(artifact.pathname, readFileSync(filename), {
  access: "private",
  token: token.clientToken,
  multipart: true,
  contentType: windows ? "application/octet-stream" : "application/vnd.android.package-archive",
});
await api(`releases/${release.id}/finalize`, {});
console.log(
  `Draft ${release.id} uploaded. Validation and publication approval are still required.`,
);
if (process.env.HUB_WAIT_FOR_VALIDATION === "true") {
  const deadline = Date.now() + 9 * 60000;
  let passed = false;
  while (Date.now() < deadline) {
    const res = await fetch(
      new URL(`/api/app-hub/releases/${release.id}/validation`, origin),
      { redirect: "error", headers: { Authorization: `Bearer ${key}` } },
    );
    if (!res.ok)
      throw new Error(`Cannot retrieve validation status (${res.status})`);
    const result = await res.json();
    if (result.status === "awaiting_approval") {
      passed = true;
      console.log(
        "Independent validation passed. A release manager must approve and publish this release.",
      );
      break;
    }
    if (result.status === "validation_failed")
      throw new Error("Independent validation failed");
    await new Promise((resolve) => setTimeout(resolve, 15000));
  }
  if (!passed)
    throw new Error(
      "Validation is still pending. Start the trusted validator, then review this draft in the console.",
    );
}
