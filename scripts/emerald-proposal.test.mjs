import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import { AMOUNT_CENTS, PROPOSAL_SLUG, validateBooking, isPaidBooking } from '../lib/mockups/emerald-alchemist/core.mjs';
import * as core from '../lib/mockups/emerald-alchemist/core.mjs';
import { createRequire } from 'node:module';
import { runInThisContext } from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';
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
const request = body => new next.NextRequest('https://cel3interactive.com/api/mockups/emerald-alchemist/proposal/checkout', {
  method: 'POST', headers: { origin: 'https://cel3interactive.com', 'content-type': 'application/json' }, body: JSON.stringify(body),
});

test('questions validate input and enter the existing contact pipeline', async () => {
  const writes=[];
  const { POST }=load('app/api/mockups/emerald-alchemist/proposal/ask/route.ts', {
    'node:crypto': { randomUUID }, 'next/server': next,
    '@/lib/mockups/emerald-alchemist/request': requestModule,
    '@/lib/audit/withActivity': { withActivity: (_route,_method,handler)=>handler },
    '@/lib/sanity.write': { sanityWriteClient: { transaction() { return { create(doc) { writes.push(doc); return this; }, async commit() {} }; } } },
  });
  assert.equal((await POST(request({name:'Extasis Bouton',email:'invalid',message:'Question'}))).status,400);
  assert.equal(writes.length,0);
  assert.equal((await POST(request({name:'Extasis Bouton',email:'extasis@example.com',message:'When can we launch?'}))).status,201);
  assert.equal(writes[0]._type,'pipelineContact');
  assert.equal(writes[0].company,'The Emerald Alchemist');
  assert.match(writes[0].notes,/When can we launch/);
  assert.equal(writes[1]._type,'pipelineActivity');
});

test('request parsing rejects malformed shapes and oversized input', async () => {
  for (const body of [null, [], 'text', { message: 'x'.repeat(9000) }]) await assert.rejects(requestModule.proposalBody(request(body)), requestModule.ProposalInputError);
});

test('checkout pins pricing, receipt address and retry identity on the server', async () => {
  const calls = [];
  const { POST } = load('app/api/mockups/emerald-alchemist/proposal/checkout/route.ts', {
    'node:crypto': { createHash }, 'next/server': next,
    '@/lib/audit/withActivity': { withActivity: (_route, _method, handler) => handler },
    '@/lib/mockups/emerald-alchemist/core.mjs': core,
    '@/lib/mockups/emerald-alchemist/request': requestModule,
    '@/lib/sanity.write': { sanityWriteClient: {
      async createIfNotExists() {}, patch() { return { set() { return { async commit() {} }; } }; },
    } },
    '@/lib/stripe': { stripe: { checkout: { sessions: { async create(params, options) {
      calls.push({ params, options }); return { id: 'cs_test_booking', url: 'https://checkout.stripe.com/test' };
    } } } } },
  });
  for (let i = 0; i < 2; i++) assert.equal((await POST(request({ ...booking, amount: 1 }))).status, 200);
  assert.equal(calls[0].params.line_items[0].price_data.unit_amount, 120000);
  assert.equal(calls[0].params.payment_intent_data.receipt_email, 'client@example.com');
  assert.deepEqual(calls[0].options, calls[1].options);
  assert.equal((await POST(request({ ...booking, paymentPlan: 'split', amount: 1 }))).status, 200);
  assert.equal(calls[2].params.line_items[0].price_data.unit_amount, 60000);
  assert.equal(calls[2].params.metadata.paymentPlan, 'split');
  assert.match(calls[2].params.line_items[0].price_data.product_data.description, /\$600 invoiced upon completion/);
  assert.notEqual(calls[2].options.idempotencyKey, calls[0].options.idempotencyKey);
  assert.equal((await POST(request({ ...booking, paymentPlan: 'invalid' }))).status, 400);
  assert.equal((await POST(request({ ...booking, agreed: false }))).status, 400);
  assert.equal(calls.length, 3);
});

test('fulfillment validates the booking and writes deterministic records atomically', async () => {
  const writes = [];
  const id = 'emerald-booking-' + 'a'.repeat(64);
  const stored = { _id: id, name: 'Client', email: 'client@example.com', direction: 'A', stripeCheckoutSessionId: 'cs_paid' };
  const { fulfillEmeraldCheckout: fulfill } = load('lib/mockups/emerald-alchemist/fulfillment.ts', {
    './core.mjs': core,
    '@/lib/sanityServer': { sanityServer: { async fetch() { return stored; } } },
    '@/lib/sanity.write': { sanityWriteClient: { transaction() {
      const mutations = [];
      return { createIfNotExists(doc) { mutations.push(doc); return this; }, patch(id, update) { mutations.push({ id, update }); return this; }, async commit() { writes.push(mutations); } };
    } } },
  });
  const session = { id: 'cs_paid', metadata: { proposalSlug: PROPOSAL_SLUG, bookingId: id, direction: 'A' }, mode: 'payment', payment_status: 'paid', amount_total: 120000, currency: 'usd' };
  await fulfill({ ...session, payment_status: 'unpaid' });
  assert.equal(writes.length, 0);
  await fulfill(session); await fulfill(session);
  assert.equal(writes.length, 2);
  assert.equal(writes[0][0]._id, writes[1][0]._id);
  assert.equal(writes[0][1]._id, writes[1][1]._id);
  assert.ok(writes[0][2].update.setIfMissing.paidAt);
  assert.equal(writes[0][2].update.set.balanceCents, 0);
  await assert.rejects(fulfill({ ...session, amount_total: 60000, metadata: { ...session.metadata, paymentPlan: 'split' } }), /does not match/);
  stored.paymentPlan = 'split';
  await fulfill({ ...session, amount_total: 60000, customer: 'cus_deposit', metadata: { ...session.metadata, paymentPlan: 'split' } });
  assert.equal(writes[2][2].update.set.status, 'deposit-paid');
  assert.equal(writes[2][2].update.set.amountPaidCents, 60000);
  assert.equal(writes[2][2].update.set.balanceCents, 60000);
  assert.equal(writes[2][0].stripeCustomerId, 'cus_deposit');
  assert.match(writes[2][0].notes, /Send the final \$600 invoice from Billing/);
  stored.paymentPlan = undefined;
  await assert.rejects(fulfill({ ...session, id: 'cs_other' }), /does not match/);
});

const booking = { name: ' Extasis ', email: ' CLIENT@example.com ', direction: 'A', agreed: true, requestId: '12345678-1234-1234-1234-123456789abc' };
test('booking requires contact details, a valid direction and explicit agreement', () => {
  assert.equal(validateBooking(booking).email, 'client@example.com');
  assert.equal(validateBooking(booking).name, 'Extasis');
  for (const change of [{ name: '' }, { email: 'invalid' }, { direction: 'C' }, { paymentPlan: 'invalid' }, { paymentPlan: null }, { agreed: 'true' }, { requestId: '' }]) {
    assert.throws(() => validateBooking({ ...booking, ...change }));
  }
});

test('only the exact paid proposal amount and currency qualify for fulfillment', () => {
  const session = { metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'A' }, mode: 'payment', payment_status: 'paid', amount_total: AMOUNT_CENTS, currency: 'usd' };
  assert.equal(isPaidBooking(session), true);
  const split = { ...session, amount_total: 60000, metadata: { ...session.metadata, paymentPlan: 'split' } };
  assert.equal(isPaidBooking(split), true);
  assert.equal(isPaidBooking({ ...split, amount_total: 120000 }), false);
  assert.equal(isPaidBooking({ ...split, payment_status: 'unpaid' }), false);
  assert.equal(isPaidBooking({ ...session, amount_total: 60000 }), false);
  assert.equal(isPaidBooking({ ...session, metadata: { ...session.metadata, paymentPlan: 'unknown' } }), false);
  for (const change of [{ payment_status: 'unpaid' }, { amount_total: 500 }, { currency: 'eur' }, { mode: 'subscription' }, { metadata: { proposalSlug: 'other', direction: 'A' } }, { metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'C' } }]) {
    assert.equal(isPaidBooking({ ...session, ...change }), false);
  }
});

test('payment confirmation distinguishes deposits from full and legacy payments', async () => {
  let session = { metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'B', paymentPlan: 'split' }, mode: 'payment', payment_status: 'paid', amount_total: 60000, currency: 'usd' };
  const { GET } = load('app/api/mockups/emerald-alchemist/proposal/session/route.ts', {
    'next/server': next,
    '@/lib/stripe': { stripe: { checkout: { sessions: { async retrieve() { return session; } } } } },
    '@/lib/mockups/emerald-alchemist/core.mjs': core,
  });
  const req = new next.NextRequest('https://cel3interactive.com/api/mockups/emerald-alchemist/proposal/session?session_id=cs_test_1234567890');
  let response = await GET(req);
  let result = await response.json();
  assert.equal(result.paid, true);
  assert.equal(result.amountPaidCents, 60000);
  assert.equal(result.balanceCents, 60000);
  assert.match(response.headers.get('cache-control'), /no-store/);
  session = { ...session, amount_total: 120000, metadata: { proposalSlug: PROPOSAL_SLUG, direction: 'B' } };
  response = await GET(req); result = await response.json();
  assert.equal(result.paid, true);
  assert.equal(result.amountPaidCents, 120000);
  assert.equal(result.balanceCents, 0);
});

test('all preview images, fonts, scripts and styles exist locally', () => {
  const base = 'public/mockups/emerald-alchemist/start-here/';
  for (const page of ['index.html', 'a/website/index.html', 'a/app/index.html', 'a/admin/index.html', 'b/website/index.html', 'b/app/index.html', 'b/admin/index.html', 'proposal.html']) {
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
