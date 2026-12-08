import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe';
import { DIRECTIONS, PROPOSAL_SLUG, isPaidBooking, paymentPlan } from '@/lib/mockups/magdalenas-redesign/core.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('session_id');
  if (!id || !/^cs_(test_|live_)?[A-Za-z0-9_]{10,250}$/.test(id)) return NextResponse.json({ error: 'Invalid payment reference.' }, { status: 400 });
  try {
    const session = await stripe.checkout.sessions.retrieve(id);
    if (session.metadata?.proposalSlug !== PROPOSAL_SLUG) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    const plan = paymentPlan(session.metadata.paymentPlan);
    return NextResponse.json({ paid: isPaidBooking(session), amountPaidCents: plan?.amountCents ?? null, balanceCents: plan?.balanceCents ?? null,
      direction: DIRECTIONS[session.metadata.direction as keyof typeof DIRECTIONS] ?? null }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return NextResponse.json({ error: 'Could not verify this payment.' }, { status: 404 }); }
}
