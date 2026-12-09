// Read-only public distribution checks; never uploads or publishes a release.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash, createPublicKey } from 'node:crypto';
import { verifyManifest } from '../../lib/app-hub/core.mjs';

const origin = 'https://cel3interactive.com';
const slug = 'project-bounce';
const expectedCode = Number(process.env.BOUNCE_EXPECTED_VERSION_CODE || 8);
const checks = [];
const pin = JSON.parse(readFileSync('docs/app-hub/production-manifest-public-key.json', 'utf8'));
const publicKey = createPublicKey({ key: Buffer.from(pin.x509Ed25519PublicKeyBase64, 'base64'), type: 'spki', format: 'der' });
async function get(path, expected = 200) {
  const response = await fetch(new URL(path, origin), { redirect: 'error', signal: AbortSignal.timeout(60000) });
  assert.equal(response.status, expected, `${path}: expected ${expected}, got ${response.status}`);
  return response;
}
async function update(code, sdk = 35, channel = 'stable', status = 200) {
  return (await get(`/api/v1/apps/${slug}/updates?platform=android&versionCode=${code}&channel=${channel}&sdkVersion=${sdk}&architecture=arm64-v8a`, status)).json();
}
const specification = await (await get('/app-hub/openapi.json')).json();
assert.deepEqual(specification, JSON.parse(readFileSync('public/app-hub/openapi.json', 'utf8')));
checks.push('deployed API contract matches source');
for (const path of ['/apps', '/apps?q=Project%20Bounce', '/apps?platform=android&category=Health%20%26%20Fitness', 'https://apps.cel3interactive.com/']) {
  const html = await (await get(path)).text();
  assert.match(html, /href="\/apps\/project-bounce"/);
}
checks.push('catalog, search, category/platform filter and apps subdomain list Project Bounce');
const html = await (await get('/apps/' + slug)).text();
assert.match(html, /Download APK/);
assert.match(html, /4\.1\.1/);
checks.push('public detail page includes download and current version');
const { application } = await (await get('/api/v1/apps/' + slug)).json();
assert.equal(application.status, 'available');
assert.equal(application.name, 'Project Bounce');
assert.ok(application.icon_url);
assert.ok(application.screenshots.length);
for (const url of [application.icon_url, ...application.screenshots]) {
  const response = await get(url);
  assert.match(response.headers.get('content-type'), /^image\//);
  assert.ok((await response.arrayBuffer()).byteLength > 100);
}
checks.push('anonymous app metadata, actual icon and screenshot delivery');
const offer = await update(expectedCode - 1);
assert.equal(offer.updateAvailable, true);
assert.equal(offer.signedManifest.keyId, pin.keyId);
const pem = publicKey.export({ type: 'spki', format: 'pem' });
assert.equal(verifyManifest(offer.signedManifest, pem), true);
const payload = JSON.parse(Buffer.from(offer.signedManifest.payload, 'base64'));
assert.equal(payload.release.versionCode, expectedCode);
assert.equal(payload.release.channel, 'stable');
assert.equal(payload.release.packageName, 'com.projectbounce.app');
assert.equal(payload.release.artifact.signingCertificateSha256, 'c81212ddb074d7737c21ec27e207be83662e2fa62467bb286f0e3e3a25115a00');
const tampered = { ...offer.signedManifest, payload: Buffer.from(JSON.stringify({ ...payload, appId: 'tampered' })).toString('base64') };
assert.equal(verifyManifest(tampered, pem), false);
checks.push('anonymous stable update discovery, production signature/pin, package/signer and tamper rejection');
assert.equal((await update(expectedCode)).updateAvailable, false);
assert.equal((await update(expectedCode + 1)).updateAvailable, false);
assert.equal((await update(expectedCode - 1, 25)).updateAvailable, false);
await update(expectedCode - 1, 35, 'internal', 401);
checks.push('no update at current/newer version, SDK incompatibility filtering, internal channel remains protected');
const download = await get(payload.release.artifact.downloadUrl);
assert.match(download.headers.get('content-type'), /application\/vnd.android.package-archive/);
assert.match(download.headers.get('content-disposition'), /attachment/);
const bytes = Buffer.from(await download.arrayBuffer());
const sha256 = createHash('sha256').update(bytes).digest('hex');
assert.equal(bytes.length, payload.release.artifact.sizeBytes);
assert.equal(sha256, payload.release.artifact.sha256);
assert.equal(download.headers.get('x-package-sha256'), sha256);
// Serverless delivery may use chunked transfer and omit Content-Length.
if (download.headers.has('content-length')) assert.equal(Number(download.headers.get('content-length')), bytes.length);
const localFile = process.env.BOUNCE_LOCAL_APK;
if (localFile) assert.equal(createHash('sha256').update(readFileSync(localFile)).digest('hex'), sha256);
checks.push('public APK download, exact size/hash/headers and optional local signed artifact comparison');
const report = {
  date: '2026-12-08', origin, apiVersion: specification.info.version,
  applicationId: application.id, slug, version: payload.release.versionName, versionCode: expectedCode,
  releaseId: payload.release.id, sizeBytes: bytes.length, sha256,
  signingCertificateSha256: payload.release.artifact.signingCertificateSha256,
  checks, deviceInstallationVerified: false, dataPreservationVerifiedOnDevice: false,
};
if (process.env.BOUNCE_REPORT_PATH) writeFileSync(process.env.BOUNCE_REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
