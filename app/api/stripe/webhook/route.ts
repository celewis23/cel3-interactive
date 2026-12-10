import { fulfillMichaelCheckout } from "@/lib/mockups/michaelmillions/fulfillment";
import { NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { sendPaidInvoiceReceipt } from "@/lib/billing/receipts";
import { fulfillMagdalenaCheckout } from "@/lib/mockups/magdalenas-redesign/fulfillment";

import { fulfillEmeraldCheckout } from "@/lib/mockups/emerald-alchemist/fulfillment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_WEBHOOK_SECRET_MAGDALENASMOCKUP]
    .filter((secret): secret is string => Boolean(secret));
  if (!secrets.length) return NextResponse.json({ error: "Webhook is not configured" }, { status: 503 });
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  let event;
  const body = await request.text();
  for (const secret of secrets) {
    try {
      event = stripe.webhooks.constructEvent(body, signature, secret);
      break;
    } catch { /* Another configured endpoint may have signed this event. */ }
  }
  if (!event) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  try {
    if (event.type === "invoice.paid") {
      await sendPaidInvoiceReceipt(event.data.object);
    }
    if (event.type === "checkout.session.completed") {
      await fulfillMagdalenaCheckout(event.data.object);
      await fulfillEmeraldCheckout(event.data.object);
      await fulfillMichaelCheckout(event.data.object);
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe receipt webhook failed", error);
    return NextResponse.json({ error: "Receipt delivery failed; retry required" }, { status: 500 });
  }
}
