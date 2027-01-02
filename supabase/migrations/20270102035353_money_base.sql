-- The base of every payment: work that waits, the ledger, and the company reserve.
-- Rules: docs/engineering/payments.md and docs/engineering/payment-recovery.md.

-- Work that talks to Stripe ------------------------------------------------------------------------------

-- A change in the database never waits for Stripe. It adds a job in the same step, and the worker does it.
create table app.jobs (
  id bigint primary key generated always as identity,
  kind text not null check (kind in ('read_seller')),
  -- The same work has the same words here, so it is added once.
  dedupe text not null check (length(dedupe) between 1 and 200),
  -- Only ids. Never a name, an email or an answer of Stripe.
  payload jsonb not null,
  state text not null default 'waiting' check (state in ('waiting', 'working', 'done', 'needs_person')),
  tries int not null default 0,
  run_at timestamptz not null default now(),
  claimed_at timestamptz,
  last_problem text,
  created_at timestamptz not null default now(),
  done_at timestamptz,
  unique (kind, dedupe)
);
alter table app.jobs enable row level security;
comment on table app.jobs is 'Work for the worker. needs_person: it failed 10 times, and somebody must look.';
create index jobs_open on app.jobs (run_at) where state in ('waiting', 'working');
create index jobs_for_people on app.jobs (id) where state = 'needs_person';

-- False when this work is here already, also when it is done.
create function app.add_job(p_kind text, p_dedupe text, p_payload jsonb) returns boolean
language sql volatile set search_path = '' as $$
  with added as (
    insert into app.jobs (kind, dedupe, payload) values (p_kind, p_dedupe, p_payload)
    on conflict (kind, dedupe) do nothing returning 1
  )
  select exists (select 1 from added);
$$;

-- "skip locked": two workers at the same moment never get the same job. A worker that says nothing for 5 minutes stopped.
create function api.claim_jobs_v1(p_most int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  answer jsonb;
begin
  update app.jobs set state = 'needs_person', last_problem = 'worker_stopped'
  where state = 'working' and claimed_at < now() - interval '5 minutes' and tries >= 10;
  with next as (
    select id from app.jobs
    where (state = 'waiting' and run_at <= now())
      or (state = 'working' and claimed_at < now() - interval '5 minutes')
    order by run_at, id limit least(p_most, 50) for update skip locked
  ), taken as (
    update app.jobs job set state = 'working', claimed_at = now(), tries = job.tries + 1
    from next where job.id = next.id returning job.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'try', tries, 'payload', payload) order by run_at, id), '[]')
  into answer from taken;
  return answer;
end;
$$;
grant execute on function api.claim_jobs_v1(int) to service_role;

-- No problem means done. After a problem it waits 1, 2, 4, 8 minutes and so on.
create function api.finish_job_v1(p_id bigint, p_try int, p_problem text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  after text;
begin
  update app.jobs set
    state = case when p_problem is null then 'done' when tries >= 10 then 'needs_person' else 'waiting' end,
    done_at = case when p_problem is null then now() end,
    run_at = now() + interval '1 minute' * (2 ^ (tries - 1)),
    last_problem = case when p_problem ~ '^[a-z]+(_[a-z]+)*$' and length(p_problem) <= 40 then p_problem
      when p_problem is not null then 'unknown' end
  where id = p_id and state = 'working' and tries = p_try
  returning state into after;
  return coalesce(after, 'too_late');
end;
$$;
grant execute on function api.finish_job_v1(bigint, int, text) to service_role;

-- Adds the work that only the clock starts. A message from Stripe can be lost, so we read each seller again.
create function api.plan_work_v1() returns void
language sql volatile security definer set search_path = '' as $$
  select app.add_job('read_seller', stripe_account_id || ' ' || extract(epoch from coalesce(seen_at, created_at)),
    jsonb_build_object('account', stripe_account_id))
  from app.payout_accounts account
  where stripe_account_id is not null
    and app.earning_state(account) in ('checking', 'ready', 'action_needed', 'paused')
    and coalesce(seen_at, created_at) < now() - case
      when checking_at > now() - interval '1 day' then interval '1 hour' else interval '1 day' end;
$$;
grant execute on function api.plan_work_v1() to service_role;

-- The ledger -----------------------------------------------------------------------------------------------

-- Plus is money that is there, or that somebody owes us. Minus is money that we owe somebody, or earned.
-- So every entry, and the whole ledger, adds up to zero.
--   stripe_balance     BARTR's balance at Stripe. Student money is in it too
--   student_payable    earned by a student, and still in BARTR's balance
--   seller_balances    the balances of all sellers at Stripe
--   student_available  the part of one student in them. The student can withdraw it
--   student_debt       what a student owes after a refund
--   refund_due         the refund of a buyer that did not reach the card
--   sales_tax          for the state. Never ours
--   company_...        fees, costs, losses, and what the founders paid in
create function app.accounts_of(p_kind text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'charge' then array['stripe_balance', 'student_payable', 'company_fees', 'sales_tax']
    when 'transfer' then array['student_payable', 'stripe_balance', 'seller_balances', 'student_available']
    when 'transfer_back' then array['student_available', 'seller_balances', 'stripe_balance', 'student_payable', 'student_debt']
    when 'withdrawal' then array['student_available', 'seller_balances', 'stripe_balance', 'company_fees']
    when 'withdrawal_returned' then array['student_available', 'seller_balances', 'stripe_balance', 'company_fees']
    when 'refund' then array['stripe_balance', 'student_payable', 'student_debt', 'company_fees', 'sales_tax']
    when 'refund_returned' then array['stripe_balance', 'refund_due']
    when 'dispute' then array['stripe_balance', 'student_payable', 'student_debt', 'company_fees', 'sales_tax']
    when 'dispute_won' then array['stripe_balance', 'student_payable', 'student_debt', 'company_fees', 'sales_tax']
    when 'debt_paid' then array['student_debt', 'student_payable', 'stripe_balance']
    -- Costs and losses are for the company. No money of a student is in these three.
    when 'stripe_cost' then array['stripe_balance', 'company_costs']
    when 'loss' then array['stripe_balance', 'student_debt', 'company_losses']
    when 'company_money' then array['stripe_balance', 'company_paid_in']
    when 'tax_paid' then array['stripe_balance', 'sales_tax']
  end;
$$;
create function app.has_owner(p_account text) returns boolean
language sql immutable set search_path = '' as $$
  select p_account in ('student_payable', 'student_available', 'student_debt', 'refund_due');
$$;

create table app.ledger_entries (
  id bigint primary key generated always as identity,
  kind text not null check (app.accounts_of(kind) is not null),
  -- What it is about, for example the number of a payment. One entry for each kind and number.
  ref text not null check (length(ref) between 1 and 200),
  posted_at timestamptz not null default now(),
  unique (kind, ref)
);
create index ledger_entries_time on app.ledger_entries (kind, posted_at);

create table app.ledger_lines (
  id bigint primary key generated always as identity,
  entry_id bigint not null references app.ledger_entries (id),
  account text not null,
  -- The number of a student. It is no foreign key on purpose: the books stay when a student leaves, and the
  -- number names nobody then.
  owner_id uuid,
  amount_cents bigint not null check (amount_cents <> 0),
  check (app.has_owner(account) = (owner_id is not null))
);
create index ledger_lines_entry on app.ledger_lines (entry_id);
create index ledger_lines_owner on app.ledger_lines (owner_id, id) where owner_id is not null;

-- The sum of the lines, so a balance is one row, and its lock makes two payments wait for each other.
create table app.ledger_balances (
  account text not null,
  owner_id uuid,
  balance_cents bigint not null default 0,
  unique nulls not distinct (account, owner_id),
  constraint enough_money check (case
    when account in ('student_payable', 'student_available', 'refund_due', 'sales_tax') then balance_cents <= 0
    when account in ('student_debt', 'seller_balances') then balance_cents >= 0
    else true end)
);
alter table app.ledger_entries enable row level security;
alter table app.ledger_lines enable row level security;
alter table app.ledger_balances enable row level security;

create function app.refuse_ledger_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'ledger_is_final' using hint = 'Book a new entry that corrects the old one.';
end;
$$;
create trigger final before update or delete on app.ledger_entries
  for each statement execute function app.refuse_ledger_change();
create trigger final before update or delete on app.ledger_lines
  for each statement execute function app.refuse_ledger_change();

create function app.balance_of(p_account text, p_owner uuid default null) returns bigint
language sql stable set search_path = '' as $$
  select coalesce((
    select balance_cents from app.ledger_balances where account = p_account and owner_id is not distinct from p_owner
  ), 0);
$$;

-- The only way to write the ledger. True: booked. False: the same entry was here already.
-- Each line: {"account": "student_payable", "owner": "the number of the student", "cents": -2500}
create function app.post_entry(p_kind text, p_ref text, p_lines jsonb) returns boolean
language plpgsql volatile set search_path = '' as $$
declare
  entry bigint;
  line record;
begin
  if app.accounts_of(p_kind) is null or coalesce(p_ref, '') = '' or coalesce(jsonb_typeof(p_lines), '') <> 'array'
    or jsonb_array_length(p_lines) = 0 or exists (
      select 1 from jsonb_to_recordset(p_lines) as given (account text, owner uuid, cents bigint)
      where given.account is null or given.account <> all (app.accounts_of(p_kind)) or coalesce(given.cents, 0) = 0
        or app.has_owner(given.account) <> (given.owner is not null)
    ) then
    raise exception 'entry_invalid';
  end if;
  if (select sum(given.cents) from jsonb_to_recordset(p_lines) as given (cents bigint)) <> 0 then
    raise exception 'entry_not_zero';
  end if;

  insert into app.ledger_entries (kind, ref) values (p_kind, p_ref) on conflict (kind, ref) do nothing returning id into entry;
  if entry is null then
    if exists (
      select 1 from (
        select account, owner_id, amount_cents from app.ledger_lines
        where entry_id = (select id from app.ledger_entries where kind = p_kind and ref = p_ref)
        union all
        select account, owner, -cents from jsonb_to_recordset(p_lines) as given (account text, owner uuid, cents bigint)
      ) as both_sides
      group by account, owner_id having sum(amount_cents) <> 0
    ) then
      raise exception 'entry_changed';
    end if;
    return false;
  end if;
  insert into app.ledger_lines (entry_id, account, owner_id, amount_cents)
  select entry, account, owner, cents from jsonb_to_recordset(p_lines) as given (account text, owner uuid, cents bigint);

  -- Always in the same order, so two entries at the same moment never wait for each other in a circle.
  for line in
    select account, owner_id, sum(amount_cents) as cents from app.ledger_lines where entry_id = entry
    group by account, owner_id order by account, owner_id
  loop
    insert into app.ledger_balances (account, owner_id) values (line.account, line.owner_id) on conflict do nothing;
    update app.ledger_balances set balance_cents = balance_cents + line.cents
    where account = line.account and owner_id is not distinct from line.owner_id;
  end loop;
  return true;
exception when check_violation then
  raise exception 'not_enough_money';
end;
$$;

-- Every night this must be empty.
create function app.ledger_problems() returns table (problem text, about text)
language sql stable set search_path = '' as $$
  select 'entry_not_zero', entry.kind || ' ' || entry.ref
  from app.ledger_entries entry left join app.ledger_lines line on line.entry_id = entry.id
  group by entry.id having coalesce(sum(line.amount_cents), 1) <> 0
  union all
  select 'balance_wrong', account || coalesce(' ' || owner_id, '')
  from (
    select account, owner_id, balance_cents as cents from app.ledger_balances
    union all select account, owner_id, -amount_cents from app.ledger_lines
  ) as both_sides
  group by account, owner_id having sum(cents) <> 0;
$$;

-- The company reserve ------------------------------------------------------------------------------------------

create table app.reserve_rule (
  only_one boolean primary key default true check (only_one),
  floor_cents bigint not null check (floor_cents > 0),
  percent_hundredths int not null default 500 check (percent_hundredths between 0 and 10000)
);
alter table app.reserve_rule enable row level security;
comment on table app.reserve_rule is 'Empty until the owner decides the floor. While it is empty, no paid deal begins.';

-- green, yellow: add money within 3 days. red: no new paid deals. not_covered: student money was used, call the owner.
create function app.reserve_status() returns table (company_cents bigint, smallest_cents bigint, level text)
language sql stable set search_path = '' as $$
  select company, smallest, case
    when company < 0 then 'not_covered'
    when smallest is null or company * 2 < smallest then 'red'
    when company < smallest then 'yellow'
    else 'green' end
  from (
    select coalesce(sum(balance_cents) filter (
        where account in ('stripe_balance', 'student_payable', 'refund_due', 'sales_tax')), 0)::bigint as company,
      (select floor_cents + (
        select coalesce(sum(line.amount_cents), 0)::bigint * percent_hundredths / 10000
        from app.ledger_entries entry join app.ledger_lines line on line.entry_id = entry.id
        where entry.kind = 'transfer' and entry.posted_at > now() - interval '120 days' and line.account = 'seller_balances'
      ) from app.reserve_rule)
      + coalesce(sum(balance_cents) filter (where account = 'student_debt'), 0)::bigint as smallest
    from app.ledger_balances
  ) as sums;
$$;

-- Every door that begins a paid deal asks here first. Refunds, withdrawals and open deals never ask.
create function app.check_payments_open() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from app.feature_flags where name = 'paid_deals' and is_on) then
    raise exception 'payments_closed';
  end if;
  if (select level from app.reserve_status()) in ('red', 'not_covered') then raise exception 'payments_paused'; end if;
end;
$$;
