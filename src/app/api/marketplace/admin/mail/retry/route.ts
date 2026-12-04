import { NextResponse } from "next/server";
import { clean } from "@/lib/email";
import { renderEmail, renderPersonal, sendEach, type Message } from "@/lib/member-mail";
import { isAdmin } from "@/lib/orders";
import { siteUrl } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Admin only. Re-sends an announcement to just the people it failed for (for example when
 * Resend's daily quota ran out partway through). People who already got it are never emailed again.
 */
export async function POST(request: Request) {
  const { user } = await getUser();
  if (!user || !(await isAdmin(user.id))) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const campaignId = clean(data.campaignId, 60);
  if (!campaignId) return NextResponse.json({ error: "Missing announcement." }, { status: 400 });

  const admin = createAdminClient();
  // Claim the announcement so a double-click or second tab can't retry it twice at once.
  const { data: campaign, error: claimError } = await admin
    .from("email_campaigns")
    .update({ status: "sending" })
    .eq("id", campaignId)
    .in("status", ["partial", "failed"])
    .select("id, subject, body, cta_label, cta_url, audience, sent_count")
    .maybeSingle();
  if (claimError) return NextResponse.json({ error: "Couldn't start the retry." }, { status: 500 });
  if (!campaign) return NextResponse.json({ error: "Nothing to retry — it's already sending or fully sent." }, { status: 409 });

  const { data: failedRows } = await admin
    .from("email_deliveries")
    .select("id, email, name")
    .eq("campaign_id", campaign.id)
    .not("error", "is", null);
  const failed = failedRows ?? [];

  // Anyone who unsubscribed since the first send is dropped, not emailed.
  const { data: unsubs } = failed.length
    ? await admin.from("email_unsubscribes").select("email").in("email", failed.map((f) => f.email))
    : { data: [] as { email: string }[] };
  const unsubscribed = new Set((unsubs ?? []).map((u) => u.email));
  const toSend = failed.filter((f) => !unsubscribed.has(f.email));

  const msg: Message = {
    subject: campaign.subject,
    body: campaign.body,
    ctaLabel: campaign.cta_label ?? undefined,
    ctaUrl: campaign.cta_url ?? undefined,
  };
  const personal = String(campaign.audience).startsWith("one:");
  const base = siteUrl(request);
  let results: Awaited<ReturnType<typeof sendEach>> = [];
  try {
    if (toSend.length) {
      results = await sendEach(
        toSend.map((p) => {
          const person = { email: p.email, name: p.name ?? "" };
          return personal ? renderPersonal(msg, person) : renderEmail(msg, person, base);
        })
      );
    }
  } catch (e) {
    console.error("[member-mail] retry failed", e);
    await admin.from("email_campaigns").update({ status: "partial" }).eq("id", campaign.id);
    return NextResponse.json({ error: "Couldn't reach the email service. Nothing was sent." }, { status: 502 });
  }

  const rowId = new Map(toSend.map((p) => [p.email, p.id]));
  for (const r of results) {
    await admin
      .from("email_deliveries")
      .update({ resend_id: r.id ?? null, error: r.error ? r.error.slice(0, 500) : null })
      .eq("id", rowId.get(r.email)!);
  }
  if (unsubscribed.size) {
    await admin
      .from("email_deliveries")
      .update({ error: "Unsubscribed before retry — not sent" })
      .eq("campaign_id", campaign.id)
      .in("email", Array.from(unsubscribed));
  }

  const nowSent = results.filter((r) => !r.error).length;
  const stillFailed = results.length - nowSent;
  const sentTotal = (campaign.sent_count ?? 0) + nowSent;
  await admin
    .from("email_campaigns")
    .update({
      sent_count: sentTotal,
      failed_count: stillFailed,
      status: stillFailed === 0 ? "sent" : sentTotal === 0 ? "failed" : "partial",
      finished_at: new Date().toISOString(),
    })
    .eq("id", campaign.id);

  if (toSend.length && nowSent === 0) {
    const quota = results.some((r) => r.error?.includes("daily_quota_exceeded") || r.error?.includes("quota"));
    return NextResponse.json(
      {
        error: quota
          ? "The email service's daily limit is still reached. Nothing was sent — try again later."
          : "The email service didn't accept the retry. Nothing was sent.",
      },
      { status: 502 }
    );
  }
  return NextResponse.json({ ok: true, sent: nowSent, failed: stillFailed, skipped: unsubscribed.size });
}
