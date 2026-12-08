import fs from "node:fs/promises";
import { createHash, createPublicKey } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import { verifyManifest } from "../../lib/app-hub/core.mjs";
const secrets = JSON.parse(
  await fs.readFile(".app-hub-staging/secrets.json", "utf8"),
);
const fixture = JSON.parse(
  await fs.readFile("docs/app-hub/staging-live-results.json", "utf8"),
);
const origin = secrets.HUB_PUBLIC_ORIGIN;
if (origin !== "https://cel3-app-hub-staging.vercel.app")
  throw Error("Staging only");
async function request(path) {
  const url = new URL(path, origin);
  if (url.origin !== origin) throw Error("Cross-origin credential destination");
  const r = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(120000),
    headers: { Authorization: `Bearer ${secrets.HUB_SAMPLE_READER_KEY}` },
  });
  if (!r.ok) throw Error("Staging request status " + r.status);
  return r;
}
const update = await (
  await request(
    `/api/v1/apps/${fixture.slug}/updates?platform=android&versionCode=1&channel=internal&sdkVersion=35&architecture=arm64-v8a`,
  )
).json();
const publicKey = createPublicKey({
  key: Buffer.from(secrets.manifestPublicKey, "base64"),
  type: "spki",
  format: "der",
}).export({ type: "spki", format: "pem" });
if (!verifyManifest(update.signedManifest, publicKey))
  throw Error("Manifest signature mismatch");
const release = JSON.parse(
  Buffer.from(update.signedManifest.payload, "base64"),
).release;
const downloads = await Promise.all(
  [false, false, true].map(async (slow) => {
    const started = performance.now();
    const r = await request(release.artifact.downloadUrl);
    const hash = createHash("sha256");
    let bytes = 0;
    for await (const chunk of r.body) {
      hash.update(chunk);
      bytes += chunk.length;
      if (slow) await setTimeout(50);
    }
    if (
      bytes !== release.artifact.sizeBytes ||
      hash.digest("hex") !== fixture.releases[2].sha256
    )
      throw Error("Concurrent stream corruption");
    return {
      bytes,
      slowReader: slow,
      durationMs: Math.round(performance.now() - started),
    };
  }),
);
const report = {
  checkedAt: new Date().toISOString(),
  environment: "staging",
  concurrentDownloads: downloads.length,
  downloads,
  allChecksumsVerified: true,
  largestSupportedArtifactTested: false,
  scope:
    "Actual 4.7 MB sample with three concurrent authorized streams, one delayed reader; not a 512 MB capacity qualification",
};
await fs.writeFile(
  "docs/app-hub/staging-delivery-results.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report));
