"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { dollars } from "@/lib/clinic";
import { GATHERING_PRICE, gatheringUnitCents, type MonthlyGathering } from "@/lib/gatherings";

const label = "block text-sm text-cream-200 mb-1";
const inputClass =
  "w-full bg-forest-950/60 border border-forest-600/50 rounded px-4 py-3 text-cream-100 placeholder-cream-400 focus:outline-none focus:border-gold-400/60 transition-colors";
const smallBtn =
  "px-4 py-2 rounded border border-gold-400/50 text-gold-300 text-sm hover:bg-gold-400 hover:text-forest-950 transition-colors disabled:opacity-50 disabled:pointer-events-none";

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong.");
  return json;
}

export default function GatheringPrepay({ months }: { months: MonthlyGathering[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [member, setMember] = useState(false);
  const [codeId, setCodeId] = useState("");
  const [code, setCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [memberMsg, setMemberMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("payment") === "cancelled") {
      setError("Payment was cancelled — nothing was charged. You can try again below.");
    }
  }, []);

  const unit = gatheringUnitCents(member && verified);
  const total = unit * selected.length;
  const allChosen = selected.length === months.length;

  function toggle(slug: string) {
    setSelected((list) => (list.includes(slug) ? list.filter((s) => s !== slug) : [...list, slug]));
  }

  function resetMember() {
    setCodeId("");
    setCode("");
    setVerified(false);
    setMemberMsg("");
  }

  async function sendCode() {
    setBusy(true);
    resetMember();
    try {
      const { codeId: id } = await post("/api/clinic/member-code", { action: "send", email, purpose: "gathering" });
      setCodeId(id);
      setMemberMsg(`Code sent to ${email.trim()}. Enter it below.`);
    } catch (err) {
      setMemberMsg(err instanceof Error ? err.message : "Couldn't send the code.");
    }
    setBusy(false);
  }

  async function verifyCode() {
    setBusy(true);
    setMemberMsg("");
    try {
      await post("/api/clinic/member-code", { action: "verify", codeId, email, code });
      setVerified(true);
    } catch (err) {
      setMemberMsg(err instanceof Error ? err.message : "Couldn't check the code.");
    }
    setBusy(false);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    if (selected.length === 0) {
      setError("Please choose at least one month.");
      return;
    }
    if (member && !verified) {
      setError(`Please verify your membership, or untick "I'm a RIHOSO member" to pay ${dollars(GATHERING_PRICE.standardCents)} per gathering.`);
      return;
    }
    const f = new FormData(e.currentTarget);
    setSending(true);
    try {
      const { url } = await post("/api/events/prepay", {
        fullName: f.get("fullName"),
        email,
        phone: f.get("phone"),
        months: selected,
        member: member && verified,
        codeId: member ? codeId : "",
        website: f.get("website"),
      });
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset>
        <div className="flex items-center justify-between gap-4 mb-3">
          <legend className="font-display text-xl text-cream-50">Choose your months</legend>
          <button
            type="button"
            className="text-sm text-gold-400 hover:text-gold-300 underline-offset-4 hover:underline"
            onClick={() => setSelected(allChosen ? [] : months.map((m) => m.slug))}
          >
            {allChosen ? "Clear all" : "Select all"}
          </button>
        </div>
        <ul className="grid sm:grid-cols-2 gap-3">
          {months.map((m) => {
            const on = selected.includes(m.slug);
            return (
              <li key={m.slug}>
                <label
                  className={`flex items-start gap-3 rounded-lg border px-4 py-3 cursor-pointer transition-colors ${
                    on ? "border-gold-400/70 bg-gold-400/10" : "border-forest-600/50 bg-forest-950/40 hover:border-gold-400/40"
                  }`}
                >
                  <input type="checkbox" checked={on} onChange={() => toggle(m.slug)} className="mt-1 accent-[#c9a84c]" />
                  <span className="flex-1">
                    <span className="block font-display text-cream-50">{m.month}</span>
                    <span className="block text-sm text-cream-400">{m.details}</span>
                  </span>
                  <span className="text-sm text-gold-300 whitespace-nowrap">{dollars(unit)}</span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="font-display text-xl text-cream-50 mb-2">Your details</legend>
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="gp-name" className={label}>Name</label>
            <input id="gp-name" name="fullName" required maxLength={120} autoComplete="name" className={inputClass} />
          </div>
          <div>
            <label htmlFor="gp-phone" className={label}>Phone (optional)</label>
            <input id="gp-phone" name="phone" type="tel" maxLength={40} autoComplete="tel" className={inputClass} />
          </div>
        </div>
        <div>
          <label htmlFor="gp-email" className={label}>Email</label>
          <input
            id="gp-email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (codeId || verified) resetMember();
            }}
            className={inputClass}
          />
        </div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

        <label className="flex items-center gap-3 text-cream-200">
          <input
            type="checkbox"
            checked={member}
            onChange={(e) => {
              setMember(e.target.checked);
              resetMember();
            }}
            className="accent-[#c9a84c]"
          />
          I&apos;m a RIHOSO member ({dollars(GATHERING_PRICE.memberCents)} instead of {dollars(GATHERING_PRICE.standardCents)} per gathering)
        </label>
        {member && (
          <div className="rounded-lg border border-gold-400/20 bg-forest-950/40 p-4 space-y-3">
            {verified ? (
              <p className="text-gold-300 text-sm">Membership verified — member rate applied.</p>
            ) : (
              <>
                <p className="text-sm text-cream-300">We&apos;ll email a 6-digit code to the address above to confirm your membership.</p>
                <div className="flex flex-wrap items-center gap-3">
                  <button type="button" className={smallBtn} disabled={busy || !email.trim()} onClick={sendCode}>
                    {codeId ? "Send a new code" : "Email me a code"}
                  </button>
                  {codeId && (
                    <>
                      <input
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit code"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className={`${inputClass} w-36 py-2`}
                      />
                      <button type="button" className={smallBtn} disabled={busy || code.replace(/\D/g, "").length !== 6} onClick={verifyCode}>
                        Verify
                      </button>
                    </>
                  )}
                </div>
                {memberMsg && <p className="text-sm text-cream-300">{memberMsg}</p>}
              </>
            )}
          </div>
        )}
      </fieldset>

      <div className="rounded-lg border border-gold-400/20 bg-forest-950/40 px-5 py-4 flex items-center justify-between">
        <span className="text-cream-200">
          {selected.length} {selected.length === 1 ? "gathering" : "gatherings"} × {dollars(unit)}
        </span>
        <span className="font-display text-2xl text-gold-foil">{dollars(total)}</span>
      </div>

      {error && <p role="alert" className="text-red-300 text-sm">{error}</p>}

      <button
        type="submit"
        disabled={sending}
        className="btn-gold w-full sm:w-auto px-8 py-3 tracking-widest uppercase text-sm disabled:opacity-60"
      >
        {sending ? "Opening secure payment…" : selected.length ? `Pay ${dollars(total)}` : "Choose months to pay"}
      </button>
      <p className="text-xs text-cream-400">
        Payment is taken securely by Stripe. You&apos;ll get an email confirming the months you paid for, and we&apos;ll send each
        gathering&apos;s date and venue as soon as it&apos;s set.
      </p>
    </form>
  );
}
