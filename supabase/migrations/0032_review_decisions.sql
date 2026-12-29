-- Review: what the person decided about a possible duplicate pair (src/lib/review-candidates.ts, /review).
-- keep: both are real, stop asking. hold: decide later. exclude: one row was marked ignored (excluded_id).
-- Only ids and the decision are stored, never names, amounts or statement text. Owner-only RLS.
-- Undo deletes the latest decision and, for exclude, clears ignored again if nobody changed it since.
create table if not exists public.review_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  first_id uuid not null references public.transactions on delete cascade,
  second_id uuid not null references public.transactions on delete cascade,
  decision text not null check (decision in ('keep', 'hold', 'exclude')),
  excluded_id uuid references public.transactions on delete cascade,
  created_at timestamptz not null default now(),
  check (first_id < second_id),
  check ((decision = 'exclude') = (excluded_id is not null)),
  check (excluded_id is null or excluded_id in (first_id, second_id)),
  unique (user_id, first_id, second_id)
);
create index if not exists review_decisions_user on public.review_decisions (user_id, created_at desc);

alter table public.review_decisions enable row level security;
drop policy if exists "own" on public.review_decisions;
-- Both rows must be the person's own: a decision can never point at someone else's transaction.
create policy "own" on public.review_decisions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.transactions t where t.id = first_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.transactions t where t.id = second_id and t.user_id = (select auth.uid()))
  );

grant select, insert, delete on public.review_decisions to authenticated;
grant all on public.review_decisions to service_role;
