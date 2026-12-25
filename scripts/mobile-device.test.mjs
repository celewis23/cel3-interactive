import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';
const require = createRequire(import.meta.url);
function load(path, deps = {}) {
  const { outputText } = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const compiled = { exports: {} };
  runInThisContext(`(function(require,module,exports){${outputText}\n})`, { filename: path })(name => Object.hasOwn(deps, name) ? deps[name] : require(name), compiled, compiled.exports);
  return compiled.exports;
}
process.env.ADMIN_SESSION_SECRET = 'mobile-test-session-secret-with-at-least-32-characters';
process.env.ADMIN_USERNAME = 'owner@test.invalid';
process.env.ADMIN_PASSWORD = 'test-password';
process.env.ADMIN_PIN = 'test-pin';
const admin = load('lib/admin/auth.ts'), portal = load('lib/portal/auth.ts');
function fixture() {
  const docs = new Map();
  const user = { email: 'client@test.invalid', status: 'active', passwordHash: 'first-hash', passwordSalt: 'salt' };
  const devices = load('lib/mobile/devices.ts', {
    '@/lib/admin/auth': admin, '@/lib/portal/auth': portal,
    '@/lib/sanityServer': { sanityServer: { getDocument: async id => docs.get(id) ?? null, fetch: async (_q, params) => params.id === 'adminCredentials.owner' ? null : user } },
    '@/lib/sanity.write': { sanityWriteClient: { create: async doc => { docs.set(doc._id, doc); return doc; }, patch: id => ({ set: data => ({ commit: async () => { Object.assign(docs.get(id), data); } }) }) } },
  });
  return { docs, user, devices };
}
test('native credentials survive ordinary session expiry without storing plaintext credentials', async () => {
  const { devices, docs } = fixture();
  const token = await devices.enrollDevice('owner', null);
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(JSON.stringify([...docs.values()]).includes(token), false);
  assert.equal(JSON.stringify([...docs.values()]).includes(process.env.ADMIN_PASSWORD), false);
  const originalNow = Date.now;
  try {
    Date.now = () => originalNow() + 5 * 365 * 24 * 60 * 60 * 1000;
    const restored = await devices.restoreDevice(token);
    const session = admin.verifySessionToken(restored.session);
    assert.equal(session.step, 'full'); assert.ok(session.deviceId.startsWith('mobileDevice.'));
  } finally { Date.now = originalNow; }
});
test('explicit sign-out revokes a device without revoking another device', async () => {
  const { devices } = fixture();
  const first = await devices.enrollDevice('owner', null), second = await devices.enrollDevice('owner', null);
  const restored = await devices.restoreDevice(first);
  await devices.revokeDeviceId(restored.deviceId);
  assert.equal(await devices.restoreDevice(first), null);
  assert.equal((await devices.restoreDevice(second)).kind, 'owner');
});
test('client credentials are bound to the account and revoked on suspension or password changes', async () => {
  const { devices, user } = fixture();
  const token = await devices.enrollDevice('client', 'client-1');
  const restored = await devices.restoreDevice(token);
  assert.equal(restored.name, portal.PORTAL_COOKIE);
  assert.equal(portal.verifyPortalSessionToken(restored.session).userId, 'client-1');
  user.status = 'suspended'; assert.equal(await devices.restoreDevice(token), null);
  user.status = 'active'; user.passwordHash = 'new-hash'; assert.equal(await devices.restoreDevice(token), null);
});
test('invalid and unknown credentials cannot mint web sessions', async () => {
  const { devices } = fixture();
  for (const token of ['', 'a'.repeat(63), 'z'.repeat(64), 'a'.repeat(64)]) assert.equal(await devices.restoreDevice(token), null);
});
test('device registration rejects partial owner sessions, cross-site calls and client identity substitution', async () => {
  const { devices } = fixture();
  const route = load('app/api/mobile/device/route.ts', { '@/lib/admin/auth': admin, '@/lib/portal/auth': portal, '@/lib/mobile/devices': devices });
  const request = (kind, token, origin = 'https://example.com') => ({
    url: 'https://example.com/api/mobile/device', headers: new Headers({ origin }),
    cookies: { get: name => ({ value: name === admin.COOKIE_NAME ? token : portal.createPortalSessionToken('client-1', 'client@test.invalid') }) },
    json: async () => ({ kind, userId: 'another-client' }),
  });
  assert.equal((await route.POST(request('owner', admin.createSessionToken('partial')))).status, 401);
  assert.equal((await route.POST(request('owner', admin.createStaffSessionToken('staff', 'admin')))).status, 401);
  assert.equal((await route.POST(request('owner', admin.createSessionToken('full'), 'https://evil.invalid'))).status, 403);
  const response = await route.POST(request('client', '')); assert.equal(response.status, 200);
  const restored = await devices.restoreDevice((await response.json()).token);
  assert.equal(portal.verifyPortalSessionToken(restored.session).userId, 'client-1');
});
