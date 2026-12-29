import { NextResponse } from "next/server";
import { homeCurrency, pairKey, parseAction, REVIEW_COLS, stillAPair, toReviewRow, type DbRow } from "@/lib/review";
import { sameOrigin } from "@/lib/setup";
import { createClient } from "@/utils/supabase/server";

// Review decisions for a possible duplicate pair: keep both, hold for later, exclude one (marks it ignored, never
// deletes it), or undo the last decision. Runs as the signed-in user, so RLS applies; every id is rechecked
// against that user, and the pair must still match at commit time. A newer edit is kept and reported as a conflict.
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const action = parseAction(await request.json().catch(() => null));
  if (!action) return NextResponse.json({ error: "That request isn't valid." }, { status: 400 });

  if (action.action === "undo") {
    const { data: last, error } = await supabase.from("review_decisions").select("id, decision, excluded_id")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) return NextResponse.json({ error: "Couldn't load your last decision." }, { status: 500 });
    if (!last) return NextResponse.json({ error: "Nothing to undo." }, { status: 404 });
    let conflict = false;
    if (last.decision === "exclude" && last.excluded_id) {
      // Only clear ignored if it is still set: if it was changed since, that newer edit wins.
      const { data: back } = await supabase.from("transactions").update({ ignored: false })
        .eq("id", last.excluded_id).eq("user_id", user.id).eq("ignored", true).select("id");
      conflict = !back?.length;
    }
    const { error: delError } = await supabase.from("review_decisions").delete().eq("id", last.id).eq("user_id", user.id);
    if (delError) return NextResponse.json({ error: "Couldn't undo. Try again." }, { status: 500 });
    return NextResponse.json({ ok: true, conflict, message: conflict ? "Undone. That transaction was already changed, so the newer edit was kept." : "Undone." });
  }

  const [first, second] = pairKey(action.first, action.second);
  const { data: rows, error } = await supabase.from("transactions").select(REVIEW_COLS).in("id", [first, second]).eq("user_id", user.id);
  if (error) return NextResponse.json({ error: "Couldn't load those transactions." }, { status: 500 });
  const home = homeCurrency(user.user_metadata?.profile);
  const byId = new Map((rows as DbRow[] | null ?? []).map((r) => [r.id, toReviewRow(r, home)]));
  if (!stillAPair(byId.get(first), byId.get(second), user.id))
    return NextResponse.json({ error: "These two no longer match. One was changed or removed. Refresh to see the latest." }, { status: 409 });

  if (action.action === "exclude") {
    const { data: hidden } = await supabase.from("transactions").update({ ignored: true })
      .eq("id", action.exclude!).eq("user_id", user.id).eq("ignored", false).select("id");
    if (!hidden?.length) return NextResponse.json({ error: "That transaction was already changed. Refresh to see the latest." }, { status: 409 });
  }
  const { error: saveError } = await supabase.from("review_decisions").insert({
    user_id: user.id, first_id: first, second_id: second, decision: action.action,
    excluded_id: action.action === "exclude" ? action.exclude : null,
  });
  if (saveError) {
    // Roll the exclude back so a failed save never leaves a row hidden without a decision to undo.
    if (action.action === "exclude") await supabase.from("transactions").update({ ignored: false }).eq("id", action.exclude!).eq("user_id", user.id);
    const dup = saveError.code === "23505";
    return NextResponse.json({ error: dup ? "You already decided this pair. Refresh to see the latest." : "Couldn't save that. Try again." }, { status: dup ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}
