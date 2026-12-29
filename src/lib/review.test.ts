import assert from "node:assert/strict";
import { pairKey, parseAction, splitReview, stillAPair, type Decision } from "./review.ts";
import type { ReviewRow } from "./review-candidates.ts";

// Invented rows only. Ids are fixed UUIDs so pair order is stable.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n: number, date: string, over: Partial<ReviewRow> = {}): ReviewRow =>
  ({ id: id(n), user_id: "owner-a", account_id: "acct-1", currency: "USD", date, amount: 6.35, ignored: false, pending: false, ...over });

const rows = [row(1, "2040-03-03"), row(2, "2040-03-03"), row(3, "2040-03-06"), row(4, "2040-03-10"), row(5, "2040-03-01", { amount: -6.35 })];
const dec = (a: number, b: number, decision: Decision["decision"]): Decision =>
  ({ first_id: id(a), second_id: id(b), decision, excluded_id: decision === "exclude" ? id(b) : null, created_at: "2040-03-11T00:00:00Z" });

// 0 days and 3 days apart are offered, 4 days are not, opposite sign stays separate.
{
  const r = splitReview(rows, "owner-a", []);
  assert.deepEqual(r.open.map((p) => [p.first, p.second, p.daysApart]), [[id(1), id(2), 0], [id(1), id(3), 3], [id(2), id(3), 3]]);
  assert.equal(r.held.length, 0);
  assert.equal(r.truncated, false);
}

// keep and exclude drop out, hold moves to its own list, decisions are matched in either order.
{
  const r = splitReview(rows, "owner-a", [dec(1, 2, "keep"), dec(1, 3, "hold"), dec(2, 3, "exclude")]);
  assert.equal(r.open.length, 0);
  assert.deepEqual(r.held.map((p) => [p.first, p.second]), [[id(1), id(3)]]);
}

// Another owner's rows never pair, even with the same account id.
assert.equal(splitReview(rows.map((x) => ({ ...x, user_id: "owner-b" })), "owner-a", []).open.length, 0);

// A cap reports that more remain.
assert.equal(splitReview(rows, "owner-a", [], 1).truncated, true);

assert.deepEqual(pairKey(id(2), id(1)), [id(1), id(2)]);

// Request bodies: only known actions, real-looking ids, and an excluded id that is one of the pair.
assert.deepEqual(parseAction({ action: "undo" }), { action: "undo" });
assert.deepEqual(parseAction({ action: "keep", first: id(1), second: id(2) }), { action: "keep", first: id(1), second: id(2) });
assert.equal(parseAction({ action: "exclude", first: id(1), second: id(2), exclude: id(3) }), null);
assert.equal(parseAction({ action: "keep", first: id(1), second: id(1) }), null);
assert.equal(parseAction({ action: "delete", first: id(1), second: id(2) }), null);
assert.equal(parseAction({ action: "keep", first: "1 or 1=1", second: id(2) }), null);
assert.equal(parseAction(null), null);

// At commit time the pair is rechecked: an edit that changes the amount, or another owner, breaks it.
assert.equal(stillAPair(rows[0], rows[1], "owner-a"), true);
assert.equal(stillAPair(rows[0], { ...rows[1], amount: 7 }, "owner-a"), false);
assert.equal(stillAPair(rows[0], { ...rows[1], user_id: "owner-b" }, "owner-a"), false);
assert.equal(stillAPair(rows[0], { ...rows[1], ignored: true }, "owner-a"), false);
assert.equal(stillAPair(rows[0], undefined, "owner-a"), false);

console.log("review ok");
