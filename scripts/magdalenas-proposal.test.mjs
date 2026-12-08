import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { AMOUNT_CENTS, PROPOSAL_SLUG, validateBooking, isPaidBooking } from '../lib/mockups/magdalenas-redesign/core.mjs';
import * as core from '../lib/mockups/magdalenas-redesign/core.mjs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { createHash } from 'node:crypto';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const next = require('next/server');
function load(file, deps) {
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
  const loaded = { exports: {} };
  runInThisContext(`(function(require,module,exports){${outputText}\n})`)(name => {
    if (name in deps) return deps[name];
    throw new Error(`Unexpected dependency ${name}`);
  }, loaded, loaded.exports);
  return loaded.exports;
}
const requestModule = load('lib/mockups/magdalenas-redesign/request.ts', {});
const request = body => new next.NextRequest('https://cel3interactive.com/api/mockups/magdalenas-redesign/proposal/checkout', {
  method: 'POST', headers: { origin: 'https://cel3interactive.com', 'content-type': 'application/json' }, body: JSON.stringify(body),
});

test('request parsing rejects malformed shapes and oversized input', async () => {
  for (const body of [null, [], 'text', { message: 'x'.repeat(9000) }]) await assert.rejects(requestModule.proposalBody(request(body)), requestModule.ProposalInputError);
});

test('checkout pins pricing, receipt address and retry identity on the server', async () => {
  const calls = [];
  const { POST } = load('app/api/mockups/magdalenas-redesign/proposal/checkout/route.ts', {
    'node:crypto': { createHash }, 'next/server': next,
    '@/lib/audit/withActivity': { withActivity: (_route, _method, handler) => handler },
    '@/lib/mockups/magdalenas-redesign/core.mjs': core,
    '@/lib/mockups/magdalenas-redesign/request': requestModule,
    '@/lib/sanity.write': { sanityWriteClient: {
      async createIfNotExists() {}, patch() { return { set() { return { async commit() {} }; } }; },
    } },
    '@/lib/stripe': { stripe: { checkout: { sessions: { async create(params, options) {
      calls.push({ params, options }); return { id: 'cs_test_booking', url: 'https://checkout.stripe.com/test' };
    } } } } },
  });
  for (let i = 0; i < 2; i++) assert.equal((await POST(request({ ...booking, amount: 1 }))).status, 200);
  assert.equal(calls[0].params.line_items[0].price_data.unit_amount, 50000);
  assert.equal(calls[0].params.payment_intent_data.receipt_email, 'client@example.com');
  assert.deepEqual(calls[0].options, calls[1].options);
  assert.equal((await POST(request({ ...booking, agreed: false }))).status, 400);
  assert.equal(calls.length, 2);
});

test('fulfillment validates the booking and writes deterministic records atomically', async () => {
  const writes = [];
  const id = 'magdalena-booking-' + 'a'.repeat(64);
  const stored = { _id: id, name: 'Client', email: 'client@example.com', direction: 'A', stripeCheckoutSessionId: 'cs_paid' };
  const { fulfillMagdalenaCheckout: fulfill } = load('lib/mockups/magdalenas-redesign/fulfillment.ts', {
    './core.mjs': core,
    '@/lib/sanityServer': { sanityServer: { async fetch() { return stored; } } },
    '@/lib/sanity.write': { sanityWriteClient: { transaction() {
      const mutations = [];
      return { createIfNotExists(doc) { mutations.push(doc); return this; }, patch(id, update) { mutations.push({ id, update }); return this; }, async commit() { writes.push(mutations); } };
    } } },
  });
  const session = { id: 'cs_paid', metadata: { proposalSlug: PROPOSAL_SLUG, bookingId: id, direction: 'A' }, mode: 'payment', payment_status: 'paid', amount_total: 50000, currency: 'usd' };
  await fulfill({ ...session, payment_status: 'unpaid' });
  assert.equal(writes.length, 0);
  await fulfill(session); await fulfill(session);
  assert.equal(writes.length, 2);
  assert.equal(writes[0][0]._id, writes[1][0]._id);
  assert.equal(writes[0][1]._id, writes[1][1]._id);
  assert.ok(writes[0][2].update.setIfMissing.paidAt);
  await assert.rejects(fulfill({ ...session, id: 'cs_other' }), /does not match/);
});

const booking = { name: ' Extasis ', email: ' CLIENT@example.com ', direction: 'A', agreed: true, requestId: '12345678-1234-1234-1234-123456789abc' };
test('booking requires contact details, a valid direction and explicit agreement', () => {
  assert.equal(validateBooking(booking).email, 'client@example.com');
  assert.equal(validateBooking(booking).name, 'Extasis');
  for (const change of [{ name: '' }, { email: 'invalid' }, { direction: 'C' }, { agreed: 'true' }, { requestId: '' }]) {
    assert.throws(() => validateBooking({ ...booking, ...change }));
  }
});

test('only the exact paid proposal amount and currency qualify for fulfillment', () => {
  const session = { metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'A' }, mode: 'payment', payment_status: 'paid', amount_total: AMOUNT_CENTS, currency: 'usd' };
  assert.equal(isPaidBooking(session), true);
  for (const change of [{ payment_status: 'unpaid' }, { amount_total: 500 }, { currency: 'eur' }, { mode: 'subscription' }, { metadata: { proposalSlug: 'other', direction: 'A' } }, { metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'C' } }]) {
    assert.equal(isPaidBooking({ ...session, ...change }), false);
  }
});

test('all preview images, fonts, scripts and styles exist locally', () => {
  const base = 'public/mockups/magdalenas-redesign/start-here/';
  for (const page of ['index.html', 'option-a.html', 'option-b.html', 'logo.html', 'proposal.html']) {
    const html = readFileSync(base + page, 'utf8');
    for (const [, url] of html.matchAll(/(?:src|href)="(\/mockups\/[^"?]+\.(?:png|jpg|css|js))"/g)) {
      assert.ok(existsSync('public' + url), `${page}: missing ${url}`);
    }
  }
  const css = readFileSync(base + 'vendor/google-fonts/fonts.css', 'utf8');
  for (const [, file] of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
    assert.ok(existsSync(base + 'vendor/google-fonts/' + file), `missing font ${file}`);
  }
});
