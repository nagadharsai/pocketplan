"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMoney } from "@/components/Money";
import { createClient } from "@/utils/supabase/client";

type Field = "apr" | "debt_payment" | "promo_apr" | "promo_ends" | "min_payment" | "due_day" | "statement_balance";
export type DebtDetails = { apr: number | null; payment: number | null; promoApr: number | null; promoEnds: string | null; minimum: number | null; dueDay: number | null; statement: number | null };

// What a statement says about one debt, which bank feeds don't give. Each box saves when you leave it.
// Only estimates use these. PocketPlan never pays, schedules or contacts anyone.
export function DebtFields({ id, details, guess }: { id: string; details: DebtDetails; guess: number }) {
  const router = useRouter();
  const { symbol } = useMoney();
  const str = (v: number | string | null) => (v == null ? "" : String(v));
  const [v, setV] = useState<Record<Field, string>>({
    apr: str(details.apr), debt_payment: str(details.payment), promo_apr: str(details.promoApr), promo_ends: str(details.promoEnds),
    min_payment: str(details.minimum), due_day: str(details.dueDay), statement_balance: str(details.statement),
  });
  const [err, setErr] = useState("");
  const [more, setMore] = useState(details.promoApr != null || details.minimum != null || details.dueDay != null || details.statement != null);

  async function save(field: Field) {
    const raw = v[field].trim();
    let value: number | string | null = raw === "" ? null : field === "promo_ends" ? raw : Number(raw);
    if (value !== null) {
      const bad =
        field === "promo_ends" ? !/^\d{4}-\d{2}-\d{2}$/.test(raw)
        : field === "apr" || field === "promo_apr" ? !((value as number) >= 0 && (value as number) <= 100)
        : field === "due_day" ? !(Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 31)
        : !((value as number) >= 0 && (value as number) <= 1e7);
      if (bad) return setErr(field === "due_day" ? "A due day is 1 to 31." : field.includes("apr") ? "A rate is between 0 and 100." : field === "promo_ends" ? "Pick the date the promotional rate ends." : "That amount doesn't look right.");
      if (field === "due_day") value = Math.round(value as number);
    }
    setErr("");
    const { error } = await createClient().from("accounts").update({ [field]: value }).eq("id", id);
    if (error) return setErr(/column|schema/i.test(error.message) ? "Restart PocketPlan to add these fields, then try again." : "Couldn't save that. Try again.");
    router.refresh();
  }

  const box = "flex items-center border border-line rounded-xl px-3 h-10 bg-surface focus-within:border-ink";
  const input = "w-full text-sm text-ink tabular outline-none bg-transparent";
  const num = (field: Field, label: string, opts: { unit?: "%" | "money"; placeholder?: string; decimal?: boolean }) => (
    <label className="space-y-1 text-xs text-muted block">{label}
      <span className={box}>
        {opts.unit === "money" && <span className="text-sm text-muted mr-1">{symbol}</span>}
        <input inputMode={opts.decimal === false ? "numeric" : "decimal"} value={v[field]} placeholder={opts.placeholder} aria-label={label}
          onChange={(e) => setV({ ...v, [field]: e.target.value.replace(opts.decimal === false ? /\D/g : /[^\d.]/g, "") })} onBlur={() => save(field)} className={input} />
        {opts.unit === "%" && <span className="text-sm text-muted">%</span>}
      </span>
    </label>
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 max-w-md">
        {num("apr", "Interest rate (APR)", { unit: "%", placeholder: "24.99" })}
        {num("debt_payment", "Monthly payment", { unit: "money", placeholder: guess >= 1 ? String(Math.round(guess)) : "0" })}
      </div>
      {more ? (
        <div className="grid grid-cols-2 gap-3 max-w-md">
          {num("min_payment", "Minimum payment", { unit: "money", placeholder: "0" })}
          {num("due_day", "Due day of the month", { placeholder: "15", decimal: false })}
          {num("statement_balance", "Statement balance", { unit: "money", placeholder: "0" })}
          <span />
          {num("promo_apr", "Promotional rate", { unit: "%", placeholder: "0" })}
          <label className="space-y-1 text-xs text-muted block">Promotional rate ends
            <span className={box}>
              <input type="date" value={v.promo_ends} aria-label="Promotional rate ends" onChange={(e) => setV({ ...v, promo_ends: e.target.value })} onBlur={() => save("promo_ends")} className={input} />
            </span>
          </label>
        </div>
      ) : (
        <button type="button" className="text-sm underline underline-offset-2" onClick={() => setMore(true)}>Add minimum, due date or a promotional rate</button>
      )}
      {err && <p className="text-sm text-bad" role="alert">{err}</p>}
    </div>
  );
}
