import "server-only";
import { brandonCopy, escapeHtml } from "@/lib/email";
import { upcomingEvents } from "@/lib/events";

/**
 * The welcome letter every new member gets the moment their $120 payment goes through.
 * Sent from membership@rihoso.com; replies land in that inbox.
 *
 * "Here's what's coming up" lists the upcoming dated events straight from EVENTS in
 * src/lib/events.ts — the same list the Events page shows — so adding a gathering there
 * adds it to the letter, and past events drop off on their own.
 * Edit the rest of the wording here — each string is one paragraph.
 */

type Block = { title?: string; text: string; link?: { label: string; href: string } };

function eventBlocks(): Block[] {
  const dated = upcomingEvents().filter((e) => !e.recurring);
  return dated.map((e) => ({
    title: e.shortTitle ?? e.title,
    text: [e.date, e.time, e.location].filter(Boolean).join(" · ") + (e.price ? `. ${e.price}.` : "."),
  }));
}

function letter(firstName: string, base: string) {
  const events = eventBlocks();
  const blocks: Block[] = [
    { text: `Hi ${firstName},` },
    {
      text: "Thank you for joining the Rhode Island Horological Society. Whether you're a lifelong collector, a working watchmaker, or just starting to fall for the craft, we're glad you're here.",
    },
  ];
  if (events.length) {
    blocks.push(
      { text: "We get together every month, and as a member you pay half price. Here's what's coming up:" },
      ...events,
      {
        text: "Full details, and the option to pay in advance for any of the 2027 gatherings, are on",
        link: { label: "rihoso.com/events", href: `${base}/events` },
      }
    );
  } else {
    blocks.push({
      title: "Monthly gatherings",
      text: "we get together every month, and as a member you pay half price. Dates and venues are posted on",
      link: { label: "rihoso.com/events", href: `${base}/events` },
    });
  }
  blocks.push(
    {
      title: "The Watch Exchange",
      text: "our watches-only marketplace is open on rihoso.com, and as a member you sell at a reduced 5% fee.",
    },
    {
      title: "Watchmaking Clinic",
      text: "learn how a watch works and put one together alongside a RIHOSO watchmaker. Members pay $50 per person, and it makes a great gift.",
    },
    {
      text: "Every dollar RIHOSO raises goes back into the foundation, funding scholarships and our operations, so your membership directly supports the next generation of watchmakers.",
    },
    { text: "If you have ideas for events, topics, or anything you'd like to see from RIHOSO, just reply to this email. I read every one." },
    { text: events.length ? "Hope you're as excited as we are. See you at our next gathering." : "Hope you're as excited as we are." }
  );
  return blocks;
}

const P = 'style="font-size:16px;line-height:1.6;margin:0 0 18px"';

export function welcomeEmail({ to, fullName, memberUntil, base }: { to: string; fullName: string; memberUntil: string; base: string }) {
  const firstName = fullName.trim().split(/\s+/)[0] || "there";
  const blocks = letter(firstName, base);
  const htmlBlocks = blocks
    .map((b) => {
      const title = b.title ? `<strong>${escapeHtml(b.title)}</strong> — ` : "";
      const link = b.link ? ` <a href="${escapeHtml(b.link.href)}" style="color:#8a6d1f">${escapeHtml(b.link.label)}</a>.` : "";
      return `<p ${P}>${title}${escapeHtml(b.text)}${link}</p>`;
    })
    .join("\n");
  const textBlocks = blocks
    .map((b) => `${b.title ? `${b.title} — ` : ""}${b.text}${b.link ? ` ${b.link.label}.` : ""}`)
    .join("\n\n");

  const html = `
<div style="background:#f5f0e8;padding:24px 12px">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border-top:4px solid #1a2e1a;font-family:Georgia,serif;color:#1a2e1a">
    <div style="padding:24px 28px 8px;text-align:center">
      <div style="font-size:22px;letter-spacing:4px;font-weight:bold">RIHOSO</div>
      <div style="font-size:11px;letter-spacing:2px;color:#8a6d1f;text-transform:uppercase">Rhode Island Horological Society</div>
    </div>
    <div style="padding:20px 28px 8px">
      ${htmlBlocks}
      <p ${P}>Warm regards,</p>
      <p style="font-size:16px;line-height:1.5;margin:0 0 24px">
        Brandon Salomon<br/>
        Founder, Rhode Island Horological Society<br/>
        <a href="mailto:membership@rihoso.com" style="color:#8a6d1f">membership@rihoso.com</a> | <a href="${escapeHtml(base)}" style="color:#8a6d1f">rihoso.com</a>
      </p>
    </div>
    <div style="padding:14px 28px 22px;border-top:1px solid #e8e0d0;font-size:12px;color:#777;line-height:1.5">
      Your membership is active until ${escapeHtml(memberUntil)} and doesn't renew automatically — we'll email you before it ends.
    </div>
  </div>
</div>`;

  const text = `${textBlocks}

Warm regards,

Brandon Salomon
Founder, Rhode Island Horological Society
membership@rihoso.com | rihoso.com

—
Your membership is active until ${memberUntil} and doesn't renew automatically — we'll email you before it ends.`;

  return {
    from: process.env.WELCOME_FROM_EMAIL || '"Brandon Salomon, RIHOSO" <membership@rihoso.com>',
    to: [to],
    bcc: brandonCopy(),
    reply_to: "membership@rihoso.com",
    subject: "Welcome to RIHOSO — thank you for joining",
    html,
    text,
  };
}

export async function sendWelcomeEmail(args: Parameters<typeof welcomeEmail>[0]) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[welcome] RESEND_API_KEY is not set — welcome email not sent");
    return { ok: false as const };
  }
  const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(welcomeEmail(args)),
  });
  if (!res.ok) console.error("[welcome] Resend error", res.status, await res.text().catch(() => ""));
  return { ok: res.ok };
}
