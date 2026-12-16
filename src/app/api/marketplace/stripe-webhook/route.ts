import { NextResponse } from "next/server";
import { finalizeClinicCheckout } from "@/lib/clinic-bookings";
import { finalizeDonationCheckout } from "@/lib/donations";
import { finalizeGatheringCheckout } from "@/lib/gathering-passes";
import { finalizeMembershipCheckout } from "@/lib/memberships";
import { finalizeCheckout } from "@/lib/orders";
import { finalizePartnerCheckout } from "@/lib/repair-partners";
import { finalizeServiceCheckout } from "@/lib/services";
import { getStripe, siteUrl } from "@/lib/stripe";

export const runtime = "nodejs";

/** Stripe → RIHOSO: confirms paid checkouts even if the buyer closes the browser. */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
  const signature = request.headers.get("stripe-signature") ?? "";
  const payload = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 400 });
  }
  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      const session = event.data.object;
      if (session.metadata?.kind === "service") await finalizeServiceCheckout(session.id, siteUrl(request));
      else if (session.metadata?.kind === "clinic") await finalizeClinicCheckout(session.id);
      else if (session.metadata?.kind === "membership") await finalizeMembershipCheckout(session.id, siteUrl(request));
      else if (session.metadata?.kind === "repair_partner") await finalizePartnerCheckout(session.id, siteUrl(request));
      else if (session.metadata?.kind === "donation") await finalizeDonationCheckout(session.id);
      else if (session.metadata?.kind === "gathering") await finalizeGatheringCheckout(session.id);
      else await finalizeCheckout(session.id, siteUrl(request));
    }
  } catch (err) {
    console.error("[webhook] failed", event.type, err);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
