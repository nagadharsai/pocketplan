import { allRows } from "@/lib/data";
import { EXPORT_COLS, toCsv, type ExportRow } from "@/lib/export";
import { homeCurrency } from "@/lib/review";
import { createClient } from "@/utils/supabase/server";

// Data & privacy, "Download my transactions": the signed-in person's own rows (never a partner's shared ones) as CSV.
// Built on request, never stored, and marked so no browser or proxy cache keeps a copy.
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Not signed in", { status: 401, headers: { "cache-control": "no-store" } });
  const rows = await allRows<ExportRow>((from, to) =>
    supabase.from("transactions").select(EXPORT_COLS).eq("user_id", user.id).order("date", { ascending: false }).order("id").range(from, to));
  return new Response(toCsv(rows, homeCurrency(user.user_metadata?.profile)), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="pocketplan-transactions.csv"',
      "cache-control": "no-store, private",
      "x-content-type-options": "nosniff",
    },
  });
}
