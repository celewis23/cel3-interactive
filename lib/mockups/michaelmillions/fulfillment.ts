import type Stripe from 'stripe';
import { sanityWriteClient } from '@/lib/sanity.write';
import { sanityServer } from '@/lib/sanityServer';
import { DIRECTIONS, isPaidBooking, paymentPlan } from './core.mjs';
export async function fulfillMichaelCheckout(session: Stripe.Checkout.Session) {
  if (!isPaidBooking(session)) return;
  const bookingId = session.metadata?.bookingId;
  if (!bookingId || !/^michael-booking-[a-f0-9]{64}$/.test(bookingId)) throw new Error('Missing booking reference');
  const booking = await sanityServer.fetch<{ _id: string; name: string; email: string; direction: string; paymentPlan?: string; stripeCheckoutSessionId?: string } | null>(
    '*[_type == "michaelProposalBooking" && _id == $id][0]', { id: bookingId });
  if (!booking || booking.direction !== session.metadata?.direction || (booking.paymentPlan ?? 'full') !== (session.metadata?.paymentPlan ?? 'full') || (booking.stripeCheckoutSessionId && booking.stripeCheckoutSessionId !== session.id)) throw new Error('Booking does not match payment');
  const plan = paymentPlan(booking.paymentPlan)!;
  const paymentSummary = plan.balanceCents ? '$1,200 deposit paid; $1,200 balance due upon completion. Send the final $1,200 invoice from Billing when the redesign is complete; no automatic second charge.' : '$2,400 paid in full.';
  const now = new Date().toISOString();
  const contactId = `michael-client-${bookingId.slice('michael-booking-'.length)}`;
  const direction = DIRECTIONS[booking.direction as keyof typeof DIRECTIONS];
  // Atomic deterministic records make webhook retries safe.
  await sanityWriteClient.transaction()
    .createIfNotExists({ _id: contactId, _type: 'pipelineContact', name: booking.name, email: booking.email,
      company: 'Michael Millions', source: 'Michael Millions redesign proposal', notes: `${paymentSummary} ${direction}. Collect track titles, merch details and show dates. Care plan: $35/month starting at launch, arranged separately; no subscription created at checkout.`,
      owner: null, stage: 'won', stageEnteredAt: now, estimatedValue: 2400, closedAt: now,
      stripeCustomerId: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null })
    .createIfNotExists({ _id: `michael-paid-${session.id}`, _type: 'pipelineActivity', contactId,
      type: 'won', text: `Purchased album website build — ${direction}; ${paymentSummary}`,
      fromStage: null, toStage: 'won', author: 'Michael Millions proposal' })
    .patch(bookingId, { set: { status: plan.balanceCents ? 'deposit-paid' : 'paid', stripeCheckoutSessionId: session.id,
      amountPaidCents: plan.amountCents, balanceCents: plan.balanceCents, paymentPlan: booking.paymentPlan ?? 'full',
      stripeCustomerId: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null }, setIfMissing: { paidAt: now } })
    .commit();
}
