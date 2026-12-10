export const PROPOSAL_SLUG = 'michaelmillions';
export const AMOUNT_CENTS = 240000;
export const PAYMENT_PLANS = Object.freeze({
  full: Object.freeze({ amountCents: AMOUNT_CENTS, balanceCents: 0, label: 'Pay in full', description: '$2,400 paid in full; no remaining balance.' }),
  split: Object.freeze({ amountCents: 120000, balanceCents: 120000, label: 'Two payments', description: '$1,200 now and $1,200 invoiced upon completion. No automatic second charge.' }),
});
// Sessions created before payment plans were introduced are full-payment sessions.
export function paymentPlan(key) {
  const plan = key === undefined ? 'full' : key;
  return typeof plan === 'string' && Object.hasOwn(PAYMENT_PLANS, plan) ? PAYMENT_PLANS[plan] : null;
}
export const DIRECTIONS = Object.freeze({ A: 'Direction A · Pressed Leather', B: 'Direction B · Contact Sheet', U: 'Help me decide' });
export function validateBooking(body) {
  if (!body || typeof body !== 'object') throw new Error('Invalid request.');
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!name || name.length > 120) throw new Error('Please enter your name (up to 120 characters).');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('A valid email address is required.');
  if (!Object.hasOwn(DIRECTIONS, body.direction)) throw new Error('Choose a design direction.');
  if (!paymentPlan(body.paymentPlan)) throw new Error('Choose a payment option.');
  if (body.agreed !== true) throw new Error('Please agree to the proposal scope and payment.');
  if (typeof body.requestId !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.requestId)) throw new Error('Invalid purchase attempt. Please reload and try again.');
  return { name, email, direction: body.direction, requestId: body.requestId, paymentPlan: body.paymentPlan ?? 'full' };
}
export function isPaidBooking(session) {
  return session.metadata?.proposalSlug === PROPOSAL_SLUG
    && Object.hasOwn(DIRECTIONS, session.metadata?.direction)
    && session.mode === 'payment' && session.payment_status === 'paid'
    && Boolean(paymentPlan(session.metadata?.paymentPlan))
    && session.amount_total === paymentPlan(session.metadata?.paymentPlan)?.amountCents && session.currency === 'usd';
}
