import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { withActivity } from '@/lib/audit/withActivity';
import { sanityWriteClient } from '@/lib/sanity.write';
import { AMOUNT_CENTS, DIRECTIONS, PROPOSAL_SLUG, validateBooking, paymentPlan } from '@/lib/mockups/michaelmillions/core.mjs';
import { proposalBody, ProposalInputError } from '@/lib/mockups/michaelmillions/request';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function checkout(req: NextRequest) {
  try {
    const body = await proposalBody(req);
    let input;
    try { input = validateBooking(body); } catch (error) { throw new ProposalInputError((error as Error).message); }
    const direction = DIRECTIONS[input.direction as keyof typeof DIRECTIONS];
    const plan = paymentPlan(input.paymentPlan)!;
    const fingerprint = createHash('sha256').update(JSON.stringify({ ...input, proposalVersion: '2026-12-10-1200' })).digest('hex');
    const bookingId = `michael-booking-${fingerprint}`;
    await sanityWriteClient.createIfNotExists({ _id: bookingId, _type: 'michaelProposalBooking',
      proposalSlug: PROPOSAL_SLUG, name: input.name, email: input.email, direction: input.direction,
      amountCents: plan.amountCents, totalCents: AMOUNT_CENTS, balanceCents: plan.balanceCents, paymentPlan: input.paymentPlan,
      status: 'pending', agreedAt: new Date().toISOString(), proposalVersion: '2026-12-10-1200' });
    const origin = 'https://cel3interactive.com';
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', customer_email: input.email, customer_creation: 'always',
      billing_address_collection: 'required', payment_method_types: ['card'],
      line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: plan.amountCents,
        product_data: { name: input.paymentPlan === 'split' ? 'Michael Millions — Doing Just Fine & Keep Dealing EP website deposit (50%)' : 'Michael Millions — Doing Just Fine & Keep Dealing EP website', description: `${direction}. ${plan.description}` } } }],
      metadata: { proposalSlug: PROPOSAL_SLUG, bookingId, direction: input.direction, paymentPlan: input.paymentPlan, amountCents: String(plan.amountCents), balanceCents: String(plan.balanceCents), totalCents: String(AMOUNT_CENTS) },
      payment_intent_data: { receipt_email: input.email, metadata: { proposalSlug: PROPOSAL_SLUG, bookingId, direction: input.direction, paymentPlan: input.paymentPlan } },
      success_url: `${origin}/mockups/michaelmillions/proposal?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/mockups/michaelmillions/proposal?canceled=1`,
    }, { idempotencyKey: `michael-${fingerprint}` });
    if (!session.url) throw new Error('Missing Checkout URL');
    await sanityWriteClient.patch(bookingId).set({ stripeCheckoutSessionId: session.id }).commit();
    return NextResponse.json({ url: session.url });
  } catch (error) {
    if (error instanceof ProposalInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error('MICHAEL_CHECKOUT_ERR', error);
    return NextResponse.json({ error: 'Could not open secure payment. Please try again.' }, { status: 500 });
  }
}
export const POST = withActivity('/api/mockups/michaelmillions/proposal/checkout', 'POST', checkout);
