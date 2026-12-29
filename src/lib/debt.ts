// The Debt page's maths. Pure, so `node src/lib/debt.test.ts` runs it.
export const isInterest = (t: { plaid_category?: string | null; name: string }) => t.plaid_category === "BANK_FEES_INTEREST_CHARGE" || /interest charge/i.test(t.name);

export type Promo = { apr: number; months: number }; // a promotional rate for the next `months` months, then the normal APR

/** Month by month until a balance is gone. Null with no rate. never: the payment doesn't cover the interest
 * (with a promo: once the normal rate applies). Interest is estimated monthly on the balance at APR / 12. */
export function payoff(balance: number, apr: number | null, payment: number | null, promo?: Promo | null) {
  if (apr == null || !payment || payment <= 0) return null;
  const rate = apr / 1200;
  const promoMonths = promo && promo.months > 0 ? Math.floor(promo.months) : 0;
  if (!promoMonths && balance > 0 && payment <= balance * rate) return { never: true as const, months: 0, interest: 0 };
  let left = balance, months = 0, interest = 0;
  while (left > 0.005 && months < 1200) {
    const r = months < promoMonths ? promo!.apr / 1200 : rate;
    if (months >= promoMonths && payment <= left * r) return { never: true as const, months: 0, interest: 0 };
    const i = left * r;
    interest += i;
    left = Math.max(0, left + i - payment);
    months++;
  }
  return { never: false as const, months, interest };
}

/** Whole months from today (YYYY-MM-DD) until a promo ends (YYYY-MM-DD). 0 once it has ended. */
export function monthsUntil(today: string, ends: string | null | undefined) {
  if (!ends || !/^\d{4}-\d{2}-\d{2}$/.test(ends)) return 0;
  const [y1, m1, d1] = today.split("-").map(Number), [y2, m2, d2] = ends.split("-").map(Number);
  return Math.max(0, (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0));
}

export type PlanDebt = { id: string; balance: number; apr: number; minimum: number; promo?: Promo | null };
export type Strategy = { order: string[]; months: number; interest: number } | null;

/** Pays every minimum, then puts what is left of `budget` on one debt at a time: the highest rate first (avalanche)
 * or the smallest balance first (snowball). When a debt is paid off, its payment rolls to the next. Null when the
 * budget doesn't cover the minimums or a balance never goes down. An estimate: rates, minimums and new spending change. */
export function strategy(debts: readonly PlanDebt[], budget: number, kind: "avalanche" | "snowball"): Strategy {
  const live = debts.filter((d) => d.balance > 0.005).map((d) => ({ ...d, left: d.balance }));
  if (!live.length) return { order: [], months: 0, interest: 0 };
  if (budget + 1e-9 < live.reduce((s, d) => s + d.minimum, 0)) return null;
  const rateAt = (d: PlanDebt, month: number) => (d.promo && month < d.promo.months ? d.promo.apr : d.apr) / 1200;
  const order: string[] = [];
  let months = 0, interest = 0;
  while (live.some((d) => d.left > 0.005)) {
    if (months >= 1200) return null;
    const open = live.filter((d) => d.left > 0.005);
    for (const d of open) { const i = d.left * rateAt(d, months); interest += i; d.left += i; }
    let cash = budget;
    for (const d of open) { const pay = Math.min(d.minimum, d.left); d.left -= pay; cash -= pay; }
    const target = [...open].filter((d) => d.left > 0.005)
      .sort((a, b) => kind === "avalanche" ? rateAt(b, months) - rateAt(a, months) || a.left - b.left : a.left - b.left || rateAt(b, months) - rateAt(a, months));
    for (const d of target) { if (cash <= 0) break; const pay = Math.min(cash, d.left); d.left -= pay; cash -= pay; }
    months++;
    for (const d of open) if (d.left <= 0.005 && !order.includes(d.id)) order.push(d.id);
  }
  return { order, months, interest };
}

/** "YYYY-MM" n months after "YYYY-MM-DD" or "YYYY-MM". */
export function monthsAfter(from: string, n: number) {
  const d = new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export type DebtRow = { date: string; amount: number; name: string; plaid_category: string | null; account_id: string; key: string | null };
const PAYMENT = new Set(["CREDIT_CARD_PAYMENT", "LOAN_PAYMENTS", "TRANSFER_IN"]);
/** Money arriving on a debt account. A refund on a card is money in too, but it isn't a payment. */
export const isPayment = (r: Pick<DebtRow, "amount" | "key">) => r.amount < 0 && PAYMENT.has(r.key ?? "");

/** Each month's payments and interest. Loans paid from a bank whose loan account isn't linked only show on the bank side
 * (bankLoans); when both sides are linked they're the same money, so the bigger one counts, never both. */
export function debtMonths(rows: DebtRow[], accounts: { id: string; type: string }[], bankLoans: Map<string, number>, months: string[]) {
  const type = new Map(accounts.map((a) => [a.id, a.type]));
  return months.map((month) => {
    const inMonth = rows.filter((r) => r.date.startsWith(month));
    const onCards = inMonth.filter((r) => type.get(r.account_id) === "credit" && isPayment(r)).reduce((s, r) => s - r.amount, 0);
    const onLoans = inMonth.filter((r) => type.get(r.account_id) === "loan" && isPayment(r)).reduce((s, r) => s - r.amount, 0);
    const interest = inMonth.filter((r) => r.amount > 0 && isInterest(r)).reduce((s, r) => s + r.amount, 0);
    return { month, paid: onCards + Math.max(onLoans, bankLoans.get(month) ?? 0), interest };
  });
}

/** One debt's numbers from its own rows: interest charged, and its usual payment over the full months given. */
export function debtFacts(rows: DebtRow[], accountId: string, fullMonths: string[]) {
  const own = rows.filter((r) => r.account_id === accountId);
  const interest = own.filter((r) => r.amount > 0 && isInterest(r)).reduce((s, r) => s + r.amount, 0);
  const recent = own.filter((r) => isPayment(r) && fullMonths.some((m) => r.date.startsWith(m))).reduce((s, r) => s - r.amount, 0);
  const interestRecent = own.filter((r) => r.amount > 0 && isInterest(r) && fullMonths.some((m) => r.date.startsWith(m))).reduce((s, r) => s + r.amount, 0);
  return { interest, usualPayment: fullMonths.length ? recent / fullMonths.length : 0, carrying: interestRecent >= 1 };
}
