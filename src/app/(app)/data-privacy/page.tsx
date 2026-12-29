import { ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { HideAmountsToggle } from "@/components/PrivacyMask";
import { accountName, getUser } from "@/lib/data";
import { plural } from "@/lib/format";
import { modeOf } from "@/lib/privacy";

export const metadata = { title: "Data & privacy" };

const AI_TEXT = {
  off: "Off. PocketPlan makes no AI calls at all.",
  summary: "Summary only. A cloud model gets rounded totals with names replaced by placeholders. Never rows, merchants, exact balances or statements.",
  local: "Local model. Full detail goes only to a model running on your own computer. Cloud models still get the summary only.",
} as const;

// Data & privacy: what PocketPlan keeps, where, and the controls over it. Reuses the existing flows in Settings for
// disconnecting banks and clearing data; each of those asks for confirmation before it changes anything.
export default async function DataPrivacy() {
  const { supabase, user } = await getUser();
  if (!user) return null;
  const [{ data: manual }, { count: linked }] = await Promise.all([
    supabase.from("accounts").select("id, name, custom_name, mask").eq("user_id", user.id).eq("manual", true).order("name"),
    supabase.from("plaid_items").select("id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  // Import history: how many rows each manual account got from statement files, and the latest date among them.
  const history = await Promise.all((manual ?? []).map(async (a) => {
    const [{ count }, { data: last }] = await Promise.all([
      supabase.from("transactions").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("account_id", a.id).not("import_key", "is", null),
      supabase.from("transactions").select("date").eq("user_id", user.id).eq("account_id", a.id).not("import_key", "is", null).order("date", { ascending: false }).limit(1),
    ]);
    return { id: a.id, label: `${accountName(a)}${a.mask ? ` ··${a.mask}` : ""}`, rows: count ?? 0, latest: (last?.[0]?.date as string | undefined) ?? null };
  }));
  const mode = modeOf(user.user_metadata);

  const row = "flex items-center gap-3 px-6 py-4 border-b border-line last:border-0";
  return (
    <div className="max-w-2xl space-y-4">
      <section className="card p-6 space-y-3">
        <h2 className="card-title">Where your data lives</h2>
        <ul className="text-sm space-y-2 list-disc pl-5">
          <li>Your accounts and transactions are stored in your own PocketPlan database. Row-level security keeps each person&apos;s rows to themselves.</li>
          <li>Statement files are read in this browser. The file itself, its name and any PDF password are never uploaded. When you confirm an import, the transaction details are saved to your database.</li>
          <li>{linked ? `${plural(linked, "bank connection")} read transactions through a secure link. It can't move money.` : "No bank is linked. Linking is optional."}</li>
          <li>Hiding amounts only changes what this screen shows. It doesn&apos;t change what is stored or who can see it.</li>
        </ul>
      </section>

      <section className="card p-6 space-y-2">
        <h2 className="card-title">AI processing</h2>
        <p className="text-sm">{AI_TEXT[mode]}</p>
        <Link href="/settings#ai" className="text-sm underline underline-offset-2">Change in Settings</Link>
      </section>

      <section className="card p-6"><HideAmountsToggle /></section>

      <section className="card overflow-hidden">
        <h2 className="card-title px-6 pt-5 pb-2">Import history</h2>
        {!history.length && <p className="px-6 pb-5 text-sm text-muted">No imported accounts yet. Import a statement from Transactions or Accounts.</p>}
        {history.map((h) => (
          <div key={h.id} className={row}>
            <span className="flex-1 min-w-0 truncate font-medium">{h.label}</span>
            <span className="text-sm text-muted shrink-0">{plural(h.rows, "imported row")}{h.latest ? `, latest ${h.latest}` : ""}</span>
          </div>
        ))}
      </section>

      <section className="card overflow-hidden">
        <h2 className="card-title px-6 pt-5 pb-2">Your controls</h2>
        <a href="/api/export" download className={`row-hover ${row}`}>
          <Download size={18} className="text-muted shrink-0" />
          <span className="flex-1"><span className="block font-medium">Download my transactions</span><span className="block text-sm text-muted">A CSV of your own rows. Made on request and not kept.</span></span>
        </a>
        <Link href="/accounts" className={`row-hover ${row}`}>
          <span className="flex-1"><span className="block font-medium">Disconnect a bank or delete an imported account</span><span className="block text-sm text-muted">On Accounts: remove a linked bank under Connections, or open an imported account to delete it.</span></span>
          <ChevronRight size={18} className="text-muted shrink-0" />
        </Link>
        <Link href="/settings#database" className={`row-hover ${row}`}>
          <span className="flex-1"><span className="block font-medium">Delete my data</span><span className="block text-sm text-muted">Clear my data deletes your accounts, transactions, budgets, rules, plans and chats. It asks you to confirm first.</span></span>
          <ChevronRight size={18} className="text-muted shrink-0" />
        </Link>
      </section>

      <section className="card p-6 space-y-2">
        <h2 className="card-title">How long things are kept</h2>
        <p className="text-sm">Everything stays until you delete it. Review decisions store only which two rows you compared and what you chose, never names or amounts. AI questions sent to your own computer are deleted as soon as they are answered.</p>
      </section>
    </div>
  );
}
