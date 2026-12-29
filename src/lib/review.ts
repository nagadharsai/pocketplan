// Review page: possible duplicates, split by what the person already decided. Pure, relative imports only,
// so `node src/lib/review.test.ts` runs it. Access control is the caller's job: rows and decisions must
// already be the signed-in owner's (RLS plus an explicit user_id filter in the query).
import { reviewCandidates, type Match, type ReviewRow } from "./review-candidates.ts";

export type Decision = { first_id: string; second_id: string; decision: "keep" | "hold" | "exclude"; excluded_id: string | null; created_at: string };
export type ReviewAction = { action: "keep" | "hold" | "exclude"; first: string; second: string; exclude?: string } | { action: "undo" };

/** Pairs are stored once, smallest id first, so the same two rows always map to one decision. */
export const pairKey = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/** open: needs a decision. held: "decide later". keep and exclude pairs are done and stay out of the list. */
export function splitReview(rows: readonly ReviewRow[], owner: string, decisions: readonly Decision[], limit = 100) {
  const { pairs, truncated } = reviewCandidates(rows, owner, limit);
  const decided = new Map(decisions.map((d) => [d.first_id + "|" + d.second_id, d.decision]));
  const open: Match[] = [];
  const held: Match[] = [];
  for (const p of pairs) {
    const [a, b] = pairKey(p.first, p.second);
    const d = decided.get(a + "|" + b);
    if (!d) open.push(p);
    else if (d === "hold") held.push(p);
  }
  return { open, held, truncated };
}

/** The home currency, as the database's home_currency() reads it: profile.currency when it is a 3-letter code, else USD. */
export const homeCurrency = (profile: { currency?: unknown } | undefined) =>
  typeof profile?.currency === "string" && /^[a-z]{3}$/i.test(profile.currency) ? profile.currency.toUpperCase() : "USD";

export type DbRow = { id: string; user_id: string; account_id: string; currency: string | null; date: string; amount: number | string; ignored: boolean; pending: boolean };
export const REVIEW_COLS = "id, user_id, account_id, currency, date, amount, ignored, pending";
/** A null currency means the home currency (migration 0015). Amounts stay signed and in major units. */
export const toReviewRow = (r: DbRow, home: string): ReviewRow =>
  ({ ...r, currency: (r.currency ?? home).toUpperCase(), amount: Number(r.amount) });

const UUID =/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validates a request body. Never trusts it for ownership: the route rechecks every id against the signed-in user. */
export function parseAction(body: unknown): ReviewAction | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (b.action === "undo") return { action: "undo" };
  if (b.action !== "keep" && b.action !== "hold" && b.action !== "exclude") return null;
  if (typeof b.first !== "string" || typeof b.second !== "string" || !UUID.test(b.first) || !UUID.test(b.second) || b.first === b.second) return null;
  if (b.action === "exclude") {
    if (typeof b.exclude !== "string" || (b.exclude !== b.first && b.exclude !== b.second)) return null;
    return { action: "exclude", first: b.first, second: b.second, exclude: b.exclude };
  }
  return { action: b.action, first: b.first, second: b.second };
}

/** The ids, three days either side, that a pair must still match at commit time: same owner, account, currency, amount. */
export function stillAPair(a: ReviewRow | undefined, b: ReviewRow | undefined, owner: string) {
  if (!a || !b || a.user_id !== owner || b.user_id !== owner) return false;
  return reviewCandidates([a, b], owner, 1).pairs.length === 1;
}
