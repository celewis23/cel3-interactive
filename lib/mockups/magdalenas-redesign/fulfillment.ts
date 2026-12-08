import type Stripe from 'stripe';
import { sanityWriteClient } from '@/lib/sanity.write';
import { sanityServer } from '@/lib/sanityServer';
import { DIRECTIONS, isPaidBooking } from './core.mjs';
export async function fulfillMagdalenaCheckout(session: Stripe.Checkout.Session) {
  if (!isPaidBooking(session)) return;
  const bookingId = session.metadata?.bookingId;
  if (!bookingId || !/^magdalena-booking-[a-f0-9]{64}$/.test(bookingId)) throw new Error('Missing booking reference');
  const booking = await sanityServer.fetch<{ _id: string; name: string; email: string; direction: string; stripeCheckoutSessionId?: string } | null>(
    '*[_type == "magdalenaProposalBooking" && _id == $id][0]', { id: bookingId });
  if (!booking || booking.direction !== session.metadata?.direction || (booking.stripeCheckoutSessionId && booking.stripeCheckoutSessionId !== session.id)) throw new Error('Booking does not match payment');
  const now = new Date().toISOString();
  const contactId = `magdalena-client-${bookingId.slice('magdalena-booking-'.length)}`;
  const direction = DIRECTIONS[booking.direction as keyof typeof DIRECTIONS];
  // Atomic deterministic records make webhook retries safe.
  await sanityWriteClient.transaction()
    .createIfNotExists({ _id: contactId, _type: 'pipelineContact', name: booking.name, email: booking.email,
      company: 'Magdalena’s Botanica', source: 'Magdalena’s Botanica redesign proposal', notes: `Paid $500 in full. ${direction}. Collect clean hero photo and confirm apostrophe.`,
      owner: null, stage: 'won', stageEnteredAt: now, estimatedValue: 500, closedAt: now,
      stripeCustomerId: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null })
    .createIfNotExists({ _id: `magdalena-paid-${session.id}`, _type: 'pipelineActivity', contactId,
      type: 'won', text: `Purchased full website redesign — ${direction}; $500 paid in full.`,
      fromStage: null, toStage: 'won', author: 'Magdalena’s Botanica proposal' })
    .patch(bookingId, { set: { status: 'paid', stripeCheckoutSessionId: session.id }, setIfMissing: { paidAt: now } })
    .commit();
}
