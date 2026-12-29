// Run server-side on a bounded, already authorized result. Never use this as an access check.
// Supply the effective ISO currency and the signed original amount, before FX conversion.
export type ReviewRow = Readonly<{
  id: string;
  user_id: string;
  account_id: string;
  currency: string;
  date: string;
  amount: number;
  ignored: boolean;
  pending: boolean;
}>;
export type Match = { first: string; second: string; daysApart: number };

// Hints only. A pair is never deleted, merged or hidden automatically.
// Callers must show incomplete results when truncated or when input pages remain.
export function reviewCandidates(rows: readonly ReviewRow[], owner: string, limit = 100) {
  if (!owner.trim() || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000) {
    throw new Error("Invalid review scope");
  }
  const pairs: Match[] = [];
  const buckets = new Map<string, { id: string; day: number }[]>();
  const seen = new Set<string>();
  for (const r of rows) {
    if (r.user_id !== owner || r.pending !== false || r.ignored !== false ||
      !r.account_id || !r.id || !/^[A-Z]{3}$/.test(r.currency) ||
      !Number.isFinite(r.amount) || r.amount === 0 || seen.has(r.id)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) continue;
    const stamp = Date.parse(r.date + "T00:00:00Z");
    if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0, 10) !== r.date) continue;
    seen.add(r.id);
    const key = JSON.stringify([r.account_id, r.currency, r.amount]);
    const group = buckets.get(key) ?? [];
    group.push({id: r.id, day: stamp / 86400000});
    buckets.set(key, group);
  }
  for (const group of buckets.values()) {
    group.sort((a,b) => a.day - b.day || a.id.localeCompare(b.id));
    for (let i = 0; i < group.length; i++) {
      for (let j = i+1; j < group.length; j++) {
        const daysApart = group[j].day - group[i].day;
        if (daysApart > 3) break;
        if (pairs.length >= limit) return {pairs, truncated:true};
        pairs.push({first:group[i].id,second:group[j].id,daysApart});
      }
    }
  }
  return {pairs, truncated:false};
}
