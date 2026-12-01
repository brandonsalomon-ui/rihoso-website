import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { clean } from "@/lib/email";
import { formatDate, refundMembership } from "@/lib/memberships";
import { sendWelcomeEmail } from "@/lib/welcome-email";
import { UserError, approveReturn, getOrder, isAdmin, partialRefund, refundOrder, releaseOrder, verifyReceipt } from "@/lib/orders";
import { siteUrl } from "@/lib/stripe";
import { approvePartner, declinePartner, markFeePaid, setPartnerActive } from "@/lib/repair-partners";
import { cancelServiceRequest, quoteRepair } from "@/lib/services";
import { createAdminClient, findUserIdByEmail, getUserEmail } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

const UUID = /^[0-9a-f-]{36}$/i;

/** Decisions on money are explained in writing to both parties. */
function requireNote(data: Record<string, unknown>) {
  const note = clean(data.note, 4000);
  if (note.length < 10) throw new UserError("Please write the decision and the reason — both parties receive it.");
  return note;
}

/** RIHOSO admin actions. Every request is checked against the admins table. */
export async function POST(request: Request) {
  const { user } = await getUser();
  if (!user || !(await isAdmin(user.id))) return NextResponse.json({ error: "Not allowed." }, { status: 403 });

  let data: Record<string, unknown>;
  try {
    data = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const action = String(data.action ?? "");
  const id = clean(data.id, 40);
  if (!UUID.test(id)) return NextResponse.json({ error: "Missing id." }, { status: 400 });
  const admin = createAdminClient();
  const base = siteUrl(request);

  try {
    switch (action) {
      case "send_welcome": {
        // Re-sends the welcome letter to a member (e.g. someone who joined before the letter existed).
        const { data: m } = await admin
          .from("memberships")
          .select("full_name, period_end")
          .eq("user_id", id)
          .eq("status", "paid")
          .order("period_end", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!m) throw new UserError("No paid membership found for this person.");
        const email = await getUserEmail(id);
        if (!email) throw new UserError("This member has no email address on file.");
        const sent = await sendWelcomeEmail({ to: email, fullName: m.full_name as string, memberUntil: formatDate(m.period_end as string), base });
        if (!sent.ok) throw new UserError("The email service didn't accept it — try again in a minute.");
        return NextResponse.json({ ok: true, sentTo: email });
      }
      case "change_email": {
        // Moves a person's account (and so their membership) to a new email address, e.g. when a
        // spouse signed them up with her own email. They sign in with the new address from now on.
        const next = clean(data.email, 200).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(next)) throw new UserError("Please enter a valid email address.");
        const current = (await getUserEmail(id))?.toLowerCase();
        if (!current) throw new UserError("Couldn't find this person's account.");
        if (current === next) throw new UserError("That's already their email.");
        const taken = await findUserIdByEmail(next);
        if (taken) {
          throw new UserError(
            `${next} already has its own rihoso.com account, so it can't be moved there automatically — the two accounts need merging by hand.`
          );
        }
        const { error } = await admin.auth.admin.updateUserById(id, { email: next, email_confirm: true });
        if (error) throw error;
        // Keep their announcement preference: if the old address had unsubscribed, so has the new one.
        const { data: unsub } = await admin.from("email_unsubscribes").select("email").eq("email", current).maybeSingle();
        if (unsub) await admin.from("email_unsubscribes").upsert({ email: next }, { onConflict: "email", ignoreDuplicates: true });
        console.info("[admin] email changed", { userId: id, from: current, to: next, by: user.id });
        return NextResponse.json({ ok: true, email: next });
      }
      case "set_member": {
        const { error } = await admin.from("profiles").update({ is_member: data.value === true }).eq("id", id);
        if (error) throw error;
        break;
      }
      case "refund": {
        await refundOrder(id, base, requireNote(data));
        break;
      }
      case "release": {
        await releaseOrder(id, base, "admin", requireNote(data));
        break;
      }
      case "approve_return": {
        await approveReturn(id, base, requireNote(data));
        break;
      }
      case "partial_refund": {
        const cents = Math.round(parseFloat(String(data.amount ?? "").replace(/[$,]/g, "")) * 100);
        await partialRefund(id, cents, base, requireNote(data));
        break;
      }
      case "verify_delivery": {
        await verifyReceipt(id, "admin", base);
        break;
      }
      case "verify_return": {
        const order = await getOrder(id);
        if (!order || order.status !== "disputed" || !order.return_approved_at || !order.return_shipped_at) {
          throw new UserError("No shipped return to verify on this order.");
        }
        if (!order.return_received_at) {
          await admin.from("orders").update({ return_received_at: new Date().toISOString() }).eq("id", id);
        }
        break;
      }
      case "blog_status": {
        const value = data.value === "hidden" ? "hidden" : "published";
        const { data: post, error } = await admin.from("blog_posts").update({ status: value }).eq("id", id).select("slug").single();
        if (error) throw error;
        revalidatePath("/blog");
        revalidatePath(`/blog/${post.slug}`);
        break;
      }
      case "refund_membership": {
        await refundMembership(id, base, data.override === true);
        break;
      }
      case "quote": {
        const cents = Math.round(parseFloat(String(data.amount ?? "").replace(/[$,]/g, "")) * 100);
        await quoteRepair(id, cents, clean(data.note, 4000), base);
        break;
      }
      case "partner_approve": {
        await approvePartner(id, base);
        break;
      }
      case "partner_decline": {
        await declinePartner(id, clean(data.note, 2000), base);
        break;
      }
      case "partner_active": {
        await setPartnerActive(id, data.value === true);
        break;
      }
      case "partner_fee_paid": {
        await markFeePaid(id, data.value === true);
        break;
      }
      case "cancel_service": {
        await cancelServiceRequest(id, base);
        break;
      }
      case "service_status": {
        const status = String(data.status ?? "");
        if (!["in_progress", "complete"].includes(status)) {
          throw new UserError("Unknown status.");
        }
        const notes = clean(data.notes, 4000);
        const { data: req, error } = await admin
          .from("service_requests")
          .update({ status, result_notes: notes || null })
          .eq("id", id)
          .select("type, listing_id")
          .single();
        if (error) throw error;
        // Validation results show on the listing.
        if (req.type === "validation" && req.listing_id) {
          const outcome = String(data.outcome ?? "");
          if (status === "in_progress") {
            await admin.from("listings").update({ validation_status: "in_progress" }).eq("id", req.listing_id);
          } else if (status === "complete" && (outcome === "passed" || outcome === "concerns")) {
            await admin.from("listings").update({ validation_status: outcome, validation_notes: notes || null }).eq("id", req.listing_id);
          }
        }
        break;
      }
      default:
        throw new UserError("Unknown action.");
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof UserError) return NextResponse.json({ error: err.message }, { status: 409 });
    console.error("[admin] action failed", action, err);
    return NextResponse.json({ error: "Something went wrong." }, { status: 502 });
  }
}
