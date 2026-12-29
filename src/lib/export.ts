// "Download my data" on Data & privacy: the person's own transactions as CSV. Pure, so `node src/lib/export.test.ts` runs it.
export type ExportRow = {
  date: string; amount: number | string; name: string; merchant_name: string | null; custom_name: string | null;
  currency: string | null; note: string | null; ignored: boolean; pending: boolean; manual: boolean;
  category: { label: string } | null; account: { name: string; custom_name: string | null } | null;
};

export const EXPORT_COLS = "date, amount, name, merchant_name, custom_name, currency, note, ignored, pending, manual, category:categories(label), account:accounts(name, custom_name)";
const HEAD = ["Date", "Description", "Merchant", "Amount", "Currency", "Category", "Account", "Note", "Source", "Status"];

/** One CSV cell. A cell that a spreadsheet would run as a formula (=, +, -, @, tab, CR) gets a leading quote mark. */
export function cell(v: string | number | null | undefined) {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** PocketPlan's sign: positive is money out. The file says so in its header row, and amounts are not flipped. */
export function toCsv(rows: readonly ExportRow[], home: string) {
  const lines = [HEAD.join(",")];
  for (const r of rows) {
    lines.push([
      r.date, r.custom_name || r.name, r.merchant_name, Number(r.amount).toFixed(2), (r.currency ?? home).toUpperCase(),
      r.category?.label, r.account ? r.account.custom_name || r.account.name : "", r.note,
      r.manual ? "Manual or imported" : "Linked bank", r.pending ? "Pending" : r.ignored ? "Hidden" : "Posted",
    ].map(cell).join(","));
  }
  return lines.join("\r\n") + "\r\n";
}
