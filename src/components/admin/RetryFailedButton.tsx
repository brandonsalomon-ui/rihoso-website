"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Re-sends an announcement only to the people it failed for. */
export default function RetryFailedButton({ campaignId, failedCount }: { campaignId: string; failedCount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function retry() {
    const people = `${failedCount} ${failedCount === 1 ? "person" : "people"}`;
    if (!confirm(`Re-send this to the ${people} it didn't reach?\n\nPeople who already got it won't get it again.`)) return;
    setBusy(true);
    setNote(null);
    const res = await fetch("/api/marketplace/admin/mail/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ campaignId }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setNote({ ok: false, text: json.error || "Nothing was sent." });
    setNote({
      ok: !json.failed,
      text: `Sent to ${json.sent}${json.failed ? `, ${json.failed} still failed` : ""}${json.skipped ? `, ${json.skipped} unsubscribed skipped` : ""}.`,
    });
    router.refresh();
  }

  return (
    <span className="block mt-1">
      <button
        type="button"
        onClick={retry}
        disabled={busy}
        className="text-xs border border-gold-400/60 text-gold-300 rounded px-2 py-1 hover:bg-gold-400/10 disabled:opacity-50"
      >
        {busy ? "Sending…" : `Retry ${failedCount} failed`}
      </button>
      {note && <span className={`block text-xs mt-1 ${note.ok ? "text-cream-300" : "text-red-300"}`}>{note.text}</span>}
    </span>
  );
}
