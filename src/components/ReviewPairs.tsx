"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/Toast";

type Side = { id: string; date: string; name: string; amount: string; account: string };
export type PairView = { first: Side; second: Side; daysApart: number };

// Possible duplicates: same account, currency and signed amount within 3 days. Two equal purchases can both be
// real, so the person always chooses. Exclude marks one row ignored (it stays in the database and undo brings it back).
export function ReviewPairs({ open, held, saveable }: { open: PairView[]; held: PairView[]; saveable: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0); // decisions made on this page, so Undo shows only after one

  async function send(body: object) {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const out = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!res.ok) return toast(out.error ?? "Couldn't save that. Try again.");
      toast(out.message ?? "Saved");
      setDone((n) => ("action" in body && body.action === "undo" ? Math.max(0, n - 1) : n + 1));
      router.refresh();
    } catch {
      toast("Couldn't reach PocketPlan. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const pair = (p: PairView, isHeld: boolean) => {
    const ids = { first: p.first.id, second: p.second.id };
    return (
      <li key={p.first.id + p.second.id} className="py-4 space-y-3">
        <p className="text-xs text-muted">{p.daysApart === 0 ? "Same day" : `${p.daysApart} day${p.daysApart === 1 ? "" : "s"} apart`}. Same account and amount.</p>
        <div className="grid grid-cols-1 @xl:grid-cols-2 gap-2">
          {[p.first, p.second].map((s) => (
            <div key={s.id} className="rounded-xl border border-line p-3 text-sm space-y-0.5">
              <div className="flex justify-between gap-3"><span className="font-medium truncate">{s.name}</span><span className="tabular pp-amount shrink-0">{s.amount}</span></div>
              <div className="text-muted text-xs">{s.date}{s.account ? ` · ${s.account}` : ""}</div>
            </div>
          ))}
        </div>
        {saveable && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Decide this pair">
            <button disabled={busy} className="btn" onClick={() => send({ action: "keep", ...ids })}>Keep both</button>
            {!isHeld && <button disabled={busy} className="btn" onClick={() => send({ action: "hold", ...ids })}>Decide later</button>}
            <button disabled={busy} className="btn" onClick={() => send({ action: "exclude", ...ids, exclude: p.second.id })}>Exclude the second one</button>
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="card p-5 space-y-2" aria-labelledby="dupes">
      <div className="flex justify-between items-center gap-3">
        <h2 id="dupes" className="card-title">Possible duplicates</h2>
        {saveable && done > 0 && <button disabled={busy} className="text-sm underline underline-offset-2" onClick={() => send({ action: "undo" })}>Undo last decision</button>}
      </div>
      {!saveable && <p className="text-sm text-bad">Decisions can&apos;t be saved yet. Restart PocketPlan so it can add the review table, then try again.</p>}
      {!open.length && !held.length && <p className="text-sm text-muted">No possible duplicates in this period.</p>}
      {!!open.length && <ul className="divide-y divide-line">{open.map((p) => pair(p, false))}</ul>}
      {!!held.length && (
        <>
          <h3 className="text-sm font-medium pt-3">Held for later</h3>
          <ul className="divide-y divide-line">{held.map((p) => pair(p, true))}</ul>
        </>
      )}
    </section>
  );
}
