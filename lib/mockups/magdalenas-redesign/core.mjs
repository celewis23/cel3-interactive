export const PROPOSAL_SLUG = 'magdalenas-redesign';
export const AMOUNT_CENTS = 50000;
export const DIRECTIONS = Object.freeze({ A: 'Option A · Ivory', B: 'Option B · Linen & Espresso', U: 'Help me decide' });
export function validateBooking(body) {
  if (!body || typeof body !== 'object') throw new Error('Invalid request.');
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!name || name.length > 120) throw new Error('Please enter your name (up to 120 characters).');
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('A valid email address is required.');
  if (!Object.hasOwn(DIRECTIONS, body.direction)) throw new Error('Choose a design direction.');
  if (body.agreed !== true) throw new Error('Please agree to the proposal scope and payment.');
  if (typeof body.requestId !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.requestId)) throw new Error('Invalid purchase attempt. Please reload and try again.');
  return { name, email, direction: body.direction, requestId: body.requestId };
}
export function isPaidBooking(session) {
  return session.metadata?.proposalSlug === PROPOSAL_SLUG
    && Object.hasOwn(DIRECTIONS, session.metadata?.direction)
    && session.mode === 'payment' && session.payment_status === 'paid'
    && session.amount_total === AMOUNT_CENTS && session.currency === 'usd';
}
