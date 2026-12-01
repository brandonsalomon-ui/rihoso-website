"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Admin: move someone's rihoso.com account (and their membership) to a different email address.
 * Opens a small inline form instead of a browser prompt.
 */
export default function ChangeEmailButton({ userId, name, email }: { userId: string; name: string; email: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const next = value.trim().toLowerCase();
    if (!next) return;
    if (!confirm(`Move ${name || email} from ${email} to ${next}?\n\nThey'll sign in with ${next} from now on. Their membership moves with them.`)) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/marketplace/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "change_email", id: userId, email: next }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.error || "Failed");
      return;
    }
    setDone(`Moved to ${json.email ?? next}`);
    setOpen(false);
    setValue("");
    router.refresh();
  }

  if (!open) {
    return (
      <span className="inline-flex flex-col items-end">
        <button
          onClick={() => {
            setOpen(true);
            setDone("");
          }}
          className="border border-cream-200/30 text-cream-100 hover:border-gold-400 px-3 py-1.5 rounded text-xs font-semibold"
        >
          Change email
        </button>
        {done && <span className="text-xs text-gold-300 mt-1">{done}</span>}
      </span>
    );
  }

  return (
    <form onSubmit={save} className="inline-flex flex-col items-end gap-1.5">
      <input
        type="email"
        required
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="New email address"
        aria-label={`New email address for ${name || email}`}
        className="w-56 bg-forest-950/60 border border-forest-600/50 rounded px-2 py-1 text-xs text-cream-100 placeholder-cream-400 focus:outline-none focus:border-gold-400/60"
      />
      <span className="inline-flex gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError("");
          }}
          className="text-xs text-cream-300 hover:text-gold-300"
        >
          Cancel
        </button>
        <button type="submit" disabled={busy} className="btn-gold px-3 py-1 rounded text-xs font-semibold disabled:opacity-60">
          {busy ? "…" : "Save"}
        </button>
      </span>
      {error && <span className="text-xs text-red-300 max-w-56 text-right">{error}</span>}
    </form>
  );
}
