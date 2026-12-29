// Dates are day keys from the app's calendar. The RPC returns grouped home-currency amounts.
export type DaySpend = { day: string; spend: number };
export type OverviewTrend = { current: number[]; previous: number[] };
export function overviewTrend(rows: DaySpend[], asOf: string): OverviewTrend {
  const end = new Date(asOf + "T00:00:00Z");
  if (!Number.isFinite(end.getTime()) || end.toISOString().slice(0,10) !== asOf) throw new Error("Invalid day");
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 0));
  const amounts = new Map(rows.map(r => [r.day, r.spend]));
  function series(date: Date, count: number) {
    const prefix = date.toISOString().slice(0,8);
    const keys = Array.from({length: count}, (_, i) => prefix + String(i+1).padStart(2,"0"));
    return keys.some(k => amounts.has(k)) ? keys.map(k => amounts.get(k) ?? 0) : [];
  }
  return {
    current: series(end, end.getUTCDate()),
    previous: series(last, Math.min(last.getUTCDate(), end.getUTCDate())),
  };
}
export function plotAmounts(values: number[], cumulative: boolean) {
  let total = 0;
  return cumulative ? values.map(v => (total += v)) : values.slice();
}
