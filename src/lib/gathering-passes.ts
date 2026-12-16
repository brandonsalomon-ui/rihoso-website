import "server-only";
import { brandonCopy, EMAIL_RE, sendNotification } from "@/lib/email";
import { dollars } from "@/lib/clinic";
import { isMemberEmail, isRecentlyVerifiedCode, normalizeEmail, sendEmail } from "@/lib/clinic-bookings";
import { todayInRI } from "@/lib/events";
import { gatheringBySlug, gatheringUnitCents, openGatherings } from "@/lib/gatherings";
import { UserError } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

export type GatheringPassInput = {
  fullName: string;
  email: string;
  phone: string;
  months: string[];
  member: boolean;
  codeId: string;
};

export type GatheringPass = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  member: boolean;
  months: string[];
  unit_cents: number;
  amount_cents: number;
  status: "pending" | "paid" | "cancelled" | "refunded";
  stripe_checkout_session_id: string | null;
  paid_at: string | null;
  created_at: string;
};

const COLUMNS =
  "id, full_name, email, phone, member, months, unit_cents, amount_cents, status, stripe_checkout_session_id, paid_at, created_at";

function monthList(slugs: string[]) {
  return slugs.map((s) => {
    const g = gatheringBySlug(s);
    return g ? `${g.month} — ${g.details}` : s;
  });
}

/** Validates the form, re-checks membership, saves the pass and opens Stripe Checkout. */
export async function startGatheringCheckout(input: GatheringPassInput, base: string) {
  const email = normalizeEmail(input.email);
  if (!input.fullName) throw new UserError("Please enter your name.");
  if (!EMAIL_RE.test(email)) throw new UserError("Please enter a valid email address.");
  if (input.phone && input.phone.replace(/\D/g, "").length < 7) throw new UserError("Please enter a valid phone number.");

  const open = new Set(openGatherings(todayInRI()).map((g) => g.slug));
  const months = Array.from(new Set(input.months)).filter((m) => open.has(m)).sort();
  if (months.length === 0) throw new UserError("Please choose at least one month.");

  if (input.member) {
    if (!(await isRecentlyVerifiedCode(input.codeId, email))) {
      throw new UserError("Your member check has expired. Please verify your membership again, or untick \"I'm a RIHOSO member\".");
    }
    if (!(await isMemberEmail(email))) throw new UserError("That email no longer has an active RIHOSO membership.");
  }

  const unit = gatheringUnitCents(input.member);
  const admin = createAdminClient();
  const { data: row, error } = await admin
    .from("gathering_passes")
    .insert({
      full_name: input.fullName,
      email,
      phone: input.phone || null,
      member: input.member,
      months,
      unit_cents: unit,
      amount_cents: unit * months.length,
    })
    .select("id")
    .single();
  if (error) throw error;

  const rate = input.member ? "member" : "nonmember";
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    line_items: months.map((slug) => ({
      quantity: 1,
      price_data: {
        currency: "usd",
        unit_amount: unit,
        product_data: { name: `RIHOSO Monthly Gathering — ${gatheringBySlug(slug)?.month ?? slug} (${rate})` },
      },
    })),
    payment_intent_data: {
      description: `RIHOSO monthly gatherings — ${input.fullName} (${months.join(", ")})`,
      metadata: { kind: "gathering", pass_id: row.id },
    },
    metadata: { kind: "gathering", pass_id: row.id },
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    success_url: `${base}/events/paid?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/events?payment=cancelled#prepay`,
  });
  await admin.from("gathering_passes").update({ stripe_checkout_session_id: session.id }).eq("id", row.id);
  if (!session.url) throw new Error("Stripe did not return a checkout URL");
  return { url: session.url };
}

/** Confirms a paid gathering pass. Safe to call more than once (webhook and the thank-you page). */
export async function finalizeGatheringCheckout(sessionId: string) {
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.metadata?.kind !== "gathering" || !session.metadata.pass_id) return null;
  const admin = createAdminClient();
  const { data: existing } = await admin.from("gathering_passes").select(COLUMNS).eq("id", session.metadata.pass_id).maybeSingle();
  const row = existing as GatheringPass | null;
  if (!row || row.status !== "pending" || session.payment_status !== "paid") return row;

  const { data: updated } = await admin
    .from("gathering_passes")
    .update({
      status: "paid",
      paid_at: new Date().toISOString(),
      stripe_checkout_session_id: session.id,
      stripe_payment_intent_id: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
    })
    .eq("id", row.id)
    .eq("status", "pending")
    .select(COLUMNS)
    .maybeSingle();
  if (!updated) {
    const { data: again } = await admin.from("gathering_passes").select(COLUMNS).eq("id", row.id).maybeSingle();
    return again as GatheringPass | null;
  }
  const p = updated as GatheringPass;
  const months = monthList(p.months);
  const rate = `${dollars(p.unit_cents)} per gathering (${p.member ? "member" : "nonmember"})`;

  await sendNotification({
    subject: `Monthly gatherings paid: ${p.full_name} (${p.months.length} ${p.months.length === 1 ? "month" : "months"})`,
    replyTo: p.email,
    rows: [
      ["Name", p.full_name],
      ["Email", p.email],
      ["Phone", p.phone ?? ""],
      ["Paid", `${dollars(p.amount_cents)} — ${rate}`],
      ["Months", months.join("\n")],
      ["Stripe payment", p.stripe_checkout_session_id ?? ""],
    ],
  });

  const first = p.full_name.split(/\s+/)[0] || p.full_name;
  await sendEmail({
    to: p.email,
    bcc: brandonCopy(),
    subject: "You're paid up for RIHOSO's monthly gatherings",
    paragraphs: [
      `Dear ${first}, thank you — your place at the RIHOSO monthly gatherings below is paid.`,
      "We'll email you the date, time and venue of each gathering as soon as it's set. Questions? Just reply to this email.",
      "With warm regards,\nThe Rhode Island Horological Society",
    ],
    table: [
      ["Paid", `${dollars(p.amount_cents)} — ${rate}`],
      ["Gatherings", months.join("\n")],
    ],
  });
  return p;
}
