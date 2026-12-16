import { NextResponse } from "next/server";
import { clean } from "@/lib/email";
import { startGatheringCheckout } from "@/lib/gathering-passes";
import { UserError } from "@/lib/orders";
import { isStripeConfigured, siteUrl } from "@/lib/stripe";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";

/** Saves a monthly-gathering pass and returns the Stripe Checkout URL. Prices are recalculated on the server. */
export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isStripeConfigured()) {
    return NextResponse.json({ error: "Paying in advance isn't available yet — please check back soon." }, { status: 503 });
  }
  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  if (clean(data.website, 200)) return NextResponse.json({ error: "Invalid request" }, { status: 400 }); // honeypot

  const months = Array.isArray(data.months) ? data.months.slice(0, 12).map((m) => clean(m, 10)) : [];
  try {
    const { url } = await startGatheringCheckout(
      {
        fullName: clean(data.fullName, 120),
        email: clean(data.email, 200),
        phone: clean(data.phone, 40),
        months,
        member: data.member === true,
        codeId: clean(data.codeId, 40),
      },
      siteUrl(request)
    );
    return NextResponse.json({ ok: true, url });
  } catch (err) {
    if (err instanceof UserError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error("[gatherings] checkout failed", err);
    return NextResponse.json({ error: "Couldn't start payment. Please try again." }, { status: 502 });
  }
}
