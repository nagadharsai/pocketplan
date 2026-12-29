import Link from "next/link";
import { CategoryCheck, type Checks } from "@/components/CategoryCheck";
import { ReviewPairs, type PairView } from "@/components/ReviewPairs";
import { accountName, categories, getUser, today } from "@/lib/data";
import { fmtFor, ymd } from "@/lib/format";
import { homeCurrency, REVIEW_COLS, splitReview, toReviewRow, type DbRow, type Decision } from "@/lib/review";
import { fetchChecks } from "@/lib/unsure";

export const metadata = { title: "Review" };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const WINDOW = 120; // days per page
const OVERLAP = 3; // a pair can straddle a page boundary, so each page reaches 3 days past its start
const CAP = 2000; // rows per page; past this the page says more remain

// Review: categories PocketPlan is unsure about, and possible duplicates. Nothing changes until the person decides.
export default async function Review({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const sp = await searchParams;
  const now = await today();
  const end = DAY.test(sp.before ?? "") ? sp.before! : ymd(now);
  const start = ymd(new Date(Date.parse(end + "T00:00:00Z") - (WINDOW + OVERLAP) * 864e5));
  const { supabase, user } = await getUser();
  if (!user) return null;
  const home = homeCurrency(user.user_metadata?.profile);

  const [{ data: rows, count, error }, { data: decisions, error: decError }, cats, checks] = await Promise.all([
    // Own rows only, even when a partner shares accounts. Pending and ignored rows are skipped by the helper too.
    supabase.from("transactions").select(REVIEW_COLS, { count: "exact" }).eq("user_id", user.id).eq("pending", false).eq("ignored", false)
      .gte("date", start).lte("date", end).order("date", { ascending: false }).order("id").limit(CAP),
    supabase.from("review_decisions").select("first_id, second_id, decision, excluded_id, created_at").eq("user_id", user.id).limit(5000),
    categories(),
    fetchChecks(supabase, user.id, ymd(now)),
  ]);
  if (error) throw new Error(error.message);
  // Before migration 0032 runs the decisions table is missing: show pairs, and say decisions can't be saved yet.
  const noTable = !!decError;
  const { open, held, truncated } = splitReview((rows as DbRow[] | null ?? []).map((r) => toReviewRow(r, home)), user.id, (decisions ?? []) as Decision[], 100);
  const more = truncated || (count ?? 0) > CAP;

  // Names and accounts for the rows in the shown pairs only.
  const ids = [...new Set([...open, ...held].flatMap((p) => [p.first, p.second]))];
  const { data: detail } = ids.length
    ? await supabase.from("transactions").select("id, date, amount, name, merchant_name, custom_name, currency, account:accounts(name, custom_name, mask)").in("id", ids).eq("user_id", user.id)
    : { data: [] };
  type Detail = { id: string; date: string; amount: number; name: string; merchant_name: string | null; custom_name: string | null; currency: string | null; account: { name: string; custom_name: string | null; mask: string | null } | null };
  const byId = new Map(((detail ?? []) as unknown as Detail[]).map((d) => [d.id, d]));
  const fmt = fmtFor(user.user_metadata?.profile ?? {});
  const view = (p: { first: string; second: string; daysApart: number }): PairView | null => {
    const a = byId.get(p.first), b = byId.get(p.second);
    if (!a || !b) return null;
    const side = (d: Detail) => ({
      id: d.id, date: d.date, name: d.custom_name || d.merchant_name || d.name,
      amount: new Intl.NumberFormat(fmt.locale, { style: "currency", currency: (d.currency ?? home).toUpperCase() }).format(Number(d.amount)),
      account: d.account ? `${accountName(d.account)}${d.account.mask ? ` ··${d.account.mask}` : ""}` : "",
    });
    return { first: side(a), second: side(b), daysApart: p.daysApart };
  };
  const openViews = open.map(view).filter((v): v is PairView => !!v);
  const heldViews = held.map(view).filter((v): v is PairView => !!v);
  const older = ymd(new Date(Date.parse(start + "T00:00:00Z") + OVERLAP * 864e5 - 864e5));

  return (
    <div className="space-y-5">
      <div className="px-1 space-y-1">
        <h1 className="text-2xl font-semibold">Review</h1>
        <p className="text-sm text-muted">Check what PocketPlan is unsure about. Nothing is merged, hidden or deleted until you choose.</p>
      </div>
      {checks.total > 0 ? <CategoryCheck initial={checks as Checks} cats={cats} /> : <div className="card p-5 text-sm text-muted">Every category from the last 90 days looks right.</div>}
      <ReviewPairs open={openViews} held={heldViews} saveable={!noTable} />
      <div className="flex flex-wrap justify-between gap-2 px-1 text-sm text-muted">
        <span>Showing {end === ymd(now) ? "the last" : "the"} {WINDOW} days{end === ymd(now) ? "" : ` up to ${end}`}.{more ? " More pairs remain: decide these first or look further back." : ""}</span>
        <span className="flex gap-4">
          {end !== ymd(now) && <Link href="/review" className="underline underline-offset-2">Latest</Link>}
          <Link href={`/review?before=${older}`} className="underline underline-offset-2">Older</Link>
        </span>
      </div>
    </div>
  );
}
