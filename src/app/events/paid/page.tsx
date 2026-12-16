import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import PageHero from "@/components/PageHero";
import { dollars } from "@/lib/clinic";
import { finalizeGatheringCheckout, type GatheringPass } from "@/lib/gathering-passes";
import { gatheringBySlug } from "@/lib/gatherings";
import { isStripeConfigured } from "@/lib/stripe";

export const metadata: Metadata = { title: "Gatherings paid", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function GatheringsPaid({ searchParams }: { searchParams: { session_id?: string } }) {
  const sessionId = searchParams.session_id ?? "";
  if (!isStripeConfigured() || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) redirect("/events");

  let pass: GatheringPass | null = null;
  try {
    pass = await finalizeGatheringCheckout(sessionId);
  } catch (err) {
    console.error("[gatherings] finalize failed", err);
  }
  const paid = pass?.status === "paid";

  return (
    <>
      <PageHero eyebrow="Monthly Gatherings" title={paid ? "You're all set" : "Thank you"} />
      <section className="py-20 bg-forest-800 min-h-[40vh]">
        <div className="max-w-lg mx-auto px-4 text-center panel-lux rounded-xl p-8 space-y-4">
          {paid && pass ? (
            <>
              <p className="text-cream-100 text-lg">
                Thank you, {pass.full_name.split(/\s+/)[0]}. We&apos;ve received {dollars(pass.amount_cents)} for{" "}
                {pass.months.length} {pass.months.length === 1 ? "gathering" : "gatherings"}:
              </p>
              <ul className="text-cream-300 text-sm space-y-1">
                {pass.months.map((m) => {
                  const g = gatheringBySlug(m);
                  return (
                    <li key={m}>
                      <span className="text-cream-100">{g?.month ?? m}</span>
                      {g ? ` — ${g.details}` : ""}
                    </li>
                  );
                })}
              </ul>
              <p className="text-cream-300 text-sm">
                A confirmation email is on its way to {pass.email}. We&apos;ll send each gathering&apos;s date and venue as soon as
                it&apos;s set.
              </p>
            </>
          ) : (
            <p className="text-cream-300">
              We&apos;re confirming your payment. This can take a moment — you&apos;ll get a confirmation email as soon as it
              goes through.
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/events" className="btn-gold px-6 py-3 font-semibold">Back to events</Link>
            <Link href="/memberships" className="px-6 py-3 rounded border border-cream-200/30 text-cream-100 hover:border-gold-400">
              RIHOSO membership
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
