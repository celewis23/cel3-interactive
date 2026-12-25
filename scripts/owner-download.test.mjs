import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';
import * as core from '../lib/app-hub/core.mjs';
const require = createRequire(import.meta.url);
function load(file, deps = {}) {
  const output = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const compiled = { exports: {} };
  runInThisContext(`(function(require,module,exports){${output}\n})`, { filename: file })(name => Object.hasOwn(deps, name) ? deps[name] : require(name), compiled, compiled.exports);
  return compiled.exports;
}
process.env.ADMIN_SESSION_SECRET = 'owner-download-test-secret-at-least-32-characters';
process.env.OWNER_CONSOLE_DOWNLOAD_CODE = '9182';
function fixture() {
  let count = 0;
  return load('lib/app-hub/owner-download.ts', {
    './core.mjs': core, './db': { sql: { query: async () => [{ attempts: ++count }] } },
    '@/lib/mobile/devices': { restoreDevice: async token => token === 'a'.repeat(64) ? { kind: 'owner' } : token === 'b'.repeat(64) ? { kind: 'client' } : null },
  });
}
test('code verification, scoped expiring cookie and configuration rotation', () => {
  const gate = fixture();
  assert.equal(gate.correctOwnerDownloadCode('9182'), true);
  for (const code of ['0000', '', 9182, null, '9182 ', 'a'.repeat(129)]) assert.equal(gate.correctOwnerDownloadCode(code), false);
  const grant = gate.createOwnerDownloadGrant();
  assert.equal(gate.verifyOwnerDownloadGrant(grant), true);
  assert.equal(gate.verifyOwnerDownloadGrant(grant + 'x'), false);
  assert.equal(gate.verifyOwnerDownloadGrant(grant + '.extra'), false);
  const originalNow = Date.now;
  try { Date.now = () => originalNow() + 901000; assert.equal(gate.verifyOwnerDownloadGrant(grant), false); } finally { Date.now = originalNow; }
  process.env.OWNER_CONSOLE_DOWNLOAD_CODE = '7281';
  assert.equal(gate.verifyOwnerDownloadGrant(grant), false);
  process.env.OWNER_CONSOLE_DOWNLOAD_CODE = '9182';
});
test('anonymous and client credentials cannot bypass the gate; signed-in owner devices can update', async () => {
  const gate = fixture();
  const request = (token, cookie) => ({ headers: new Headers(token ? { Authorization: 'Bearer ' + token } : {}), cookies: { get: () => cookie ? { value: cookie } : undefined } });
  for (const token of [null, 'device_' + 'b'.repeat(64), 'device_' + 'c'.repeat(64), 'spoofed-installed-app']) assert.equal(await gate.ownerDownloadAllowed(request(token)), false);
  assert.equal(await gate.ownerDownloadAllowed(request('device_' + 'a'.repeat(64))), true);
  assert.equal(await gate.ownerDownloadAllowed(request(null, gate.createOwnerDownloadGrant())), true);
});
test('failed code attempts are limited across requests', async () => {
  const gate = fixture(), req = { headers: new Headers({ 'x-vercel-forwarded-for': '192.0.2.1' }) };
  for (let i = 0; i < 5; i++) await gate.limitOwnerCodeAttempts(req);
  await assert.rejects(() => gate.limitOwnerCodeAttempts(req), error => error.status === 429);
});
test('access endpoint checks origin and issues HttpOnly grants only after a correct code', async () => {
  const gate = fixture();
  const route = load('app/api/apps/cel3-console/access/route.ts', {
    '@/lib/app-hub/owner-download': gate,
    '@/lib/app-hub/admin-api': { body: req => req.json(), errorResponse: error => Response.json({ error: error.message }, { status: error.status ?? 500 }) },
  });
  const request = (code, origin = 'https://example.com') => ({ url: 'https://example.com/api/apps/cel3-console/access', headers: new Headers({ origin }), json: async () => ({ code }) });
  assert.equal((await route.POST(request('9182', 'https://evil.invalid'))).status, 403);
  assert.equal((await route.POST(request('0000'))).status, 403);
  const response = await route.POST(request('9182'));
  assert.equal(response.status, 200); assert.match(response.headers.get('set-cookie'), /HttpOnly/);
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.equal((await response.text()).includes('9182'), false);
});
