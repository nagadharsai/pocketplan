-- More of what a statement says about a debt, typed by the person on the Debt page (DebtFields.tsx).
-- promo_apr and promo_ends: a promotional rate and the day it ends; after that the normal apr applies.
-- min_payment: the statement's minimum. due_day: the day of the month the payment is due (1-31).
-- statement_balance: the last statement's balance, kept apart from the live balance.
-- All optional and the owner's own (accounts RLS). Estimates use them; nothing is paid or scheduled.
alter table public.accounts add column if not exists promo_apr numeric check (promo_apr >= 0 and promo_apr <= 100);
alter table public.accounts add column if not exists promo_ends date;
alter table public.accounts add column if not exists min_payment numeric check (min_payment >= 0);
alter table public.accounts add column if not exists due_day smallint check (due_day between 1 and 31);
alter table public.accounts add column if not exists statement_balance numeric check (statement_balance >= 0);
grant update (promo_apr, promo_ends, min_payment, due_day, statement_balance) on public.accounts to authenticated;
