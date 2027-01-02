-- The seller's part of a sale, and the way to the bank. Figma 15.01 to 15.09, 15.21 to 15.34.
-- Rules: docs/engineering/payments.md. Cases 20 to 25, 32, 33 and 40 to 44 in docs/engineering/stripe-cases.md.
--
-- charged -> the report time ends, no report is open -> transfer -> the card money arrives -> ready -> withdraw -> bank.
-- No function here asks for the switch "paid_deals". What a student earned can always leave.

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days',
  'letters_per_day', 'letters_per_sender', 'campus_requests_per_day',
  'applications_per_day', 'applications_per_sender',
  'pay_hours', 'sale_meet_days', 'known_after', 'least_cents', 'deal_cents_new', 'deal_cents', 'month_cents_new', 'month_cents',
  'report_hours', 'bank_wait_hours'
));
-- Proposals. The team decides them before paid_deals is switched on.
insert into app.limits (name, most) values ('report_hours', 24), ('bank_wait_hours', 72);

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available',
  'buy_offer', 'sale_accepted', 'payment_held', 'payment_needed',
  'withdrawal_paid', 'withdrawal_returned', 'bank_changed', 'money_waiting'
));
alter table app.jobs drop constraint jobs_kind_check;
alter table app.jobs add constraint jobs_kind_check check (kind in (
  'read_seller', 'read_payment', 'take_payment', 'release_payment',
  'send_money', 'send_withdrawal', 'read_withdrawal', 'daily'
));

-- Where the money came from at Stripe, and when it arrives in our balance.
alter table app.payments add column charge text check (charge ~ '^(ch|py)_');
alter table app.payments add column available_on timestamptz;

-- Only the number of the bank account at Stripe, to see that it changed. Never a name or digits.
alter table app.payout_accounts add column bank_id text;
-- Empty for the first bank account. It did not replace another one.
alter table app.payout_accounts add column bank_since timestamptz;
-- This one returned a withdrawal. We do not try it again.
alter table app.payout_accounts add column bank_refused text;

-- Money that leaves our balance and goes to a seller's balance at Stripe ------------------------------------

create table app.withdrawals (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references app.students (id) on delete set null,
  -- For the books. It stays when the student leaves, and the number names nobody then.
  owner_id uuid not null,
  request_key uuid not null unique,
  account text not null,
  bank_id text,
  total_cents bigint not null check (total_cents > 0),
  cost_cents bigint not null check (cost_cents >= 0 and cost_cents < total_cents),
  -- waiting: our worker sends it. sent: on its way. paid: the bank has it. returned: everything is back.
  state text not null default 'waiting' check (state in ('waiting', 'sent', 'paid', 'returned')),
  stripe_id text unique check (stripe_id like 'po\_%'),
  -- After a clear "no" of Stripe, the next try needs a new key. After no answer, the same key.
  refusals int not null default 0,
  arrives_on timestamptz,
  why text check (why ~ '^[a-z_]{1,60}$'),
  created_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  ended_at timestamptz,
  seen_at timestamptz
);
alter table app.withdrawals enable row level security;
create policy own_row on app.withdrawals for select to authenticated using (student_id = (select auth.uid()));
create unique index withdrawals_one_open on app.withdrawals (owner_id) where state in ('waiting', 'sent');
create index withdrawals_student on app.withdrawals (student_id, created_at desc);
create index withdrawals_owner on app.withdrawals (owner_id, created_at desc);
create index withdrawals_to_read on app.withdrawals (seen_at) where state in ('sent', 'paid');

create table app.transfers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references app.students (id) on delete set null,
  owner_id uuid not null,
  account text not null,
  -- The part of a sale, or the cost of a withdrawal that the bank returned.
  payment_id uuid unique references app.payments (id),
  withdrawal_id uuid unique references app.withdrawals (id),
  amount_cents bigint not null check (amount_cents > 0),
  -- What we took back from it, for example the cost of a withdrawal.
  back_cents bigint not null default 0 check (back_cents between 0 and amount_cents),
  stripe_id text unique check (stripe_id like 'tr\_%'),
  refusals int not null default 0,
  created_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  ready_at timestamptz,
  check (num_nonnulls(payment_id, withdrawal_id) = 1),
  check (num_nonnulls(stripe_id, sent_at, ready_at) in (0, 3))
);
alter table app.transfers enable row level security;
create policy own_row on app.transfers for select to authenticated using (student_id = (select auth.uid()));
create index transfers_student on app.transfers (student_id);
create index transfers_owner on app.transfers (owner_id, sent_at);

-- Stripe has no fee on a withdrawal for our kind of account. So we take the cost back from older transfers.
create table app.costs_taken (
  id uuid primary key default gen_random_uuid(),
  withdrawal_id uuid not null references app.withdrawals (id),
  transfer_id uuid not null references app.transfers (id),
  amount_cents bigint not null check (amount_cents > 0),
  stripe_id text unique check (stripe_id like 'trr\_%'),
  unique (withdrawal_id, transfer_id)
);
alter table app.costs_taken enable row level security;
create index costs_taken_transfer on app.costs_taken (transfer_id);

-- A report about this exchange that nobody decided yet.
create function app.open_case(p_exchange uuid) returns app.cases
language sql stable set search_path = '' as $$
  select * from app.cases where exchange_id = p_exchange and kind = 'problem' and closed_at is null order by created_at limit 1;
$$;

-- The parts of finished sales that may go now. A report stops only its own payment, and a paused seller waits.
create function app.plan_transfers() returns void
language plpgsql volatile set search_path = '' as $$
declare
  one record;
begin
  for one in
    insert into app.transfers (student_id, owner_id, account, payment_id, amount_cents)
    select payment.seller_id, payment.seller_id, account.stripe_account_id, payment.id, payment.item_cents
    from app.payments payment
    join app.exchanges exchange on exchange.id = payment.exchange_id
    join app.payout_accounts account on account.student_id = payment.seller_id
    where payment.state = 'charged' and payment.charge is not null
      and exchange.ended_at < now() - make_interval(hours => app.most('report_hours'))
      and not exists (select 1 from app.transfers where payment_id = payment.id)
      and (app.open_case(exchange.id)).id is null
      and (select can_send from app.earning_status(payment.seller_id))
    order by exchange.ended_at limit 100
    on conflict (payment_id) do nothing returning id
  loop
    perform app.add_job('send_money', one.id::text, jsonb_build_object('transfer', one.id));
  end loop;
end;
$$;
create index payments_charged on app.payments (exchange_id) where state = 'charged';

create function api.transfer_to_send_v1(p_transfer uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', transfer.id, 'state', case when transfer.stripe_id is null then 'waiting' else 'sent' end,
    'cents', transfer.amount_cents, 'account', transfer.account, 'charge', payment.charge,
    'exchange_id', payment.exchange_id, 'refusals', transfer.refusals
  )
  from app.transfers transfer left join app.payments payment on payment.id = transfer.payment_id
  where transfer.id = p_transfer;
$$;
grant execute on function api.transfer_to_send_v1(uuid) to service_role;

create function api.transfer_sent_v1(p_transfer uuid, p_stripe_id text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  transfer app.transfers;
begin
  select * into transfer from app.transfers where id = p_transfer for update;
  if transfer.id is null then raise exception 'not_found'; end if;
  if transfer.stripe_id is not null then return 'sent'; end if;
  update app.transfers set stripe_id = p_stripe_id, sent_at = now(),
    ready_at = greatest(now(), (select available_on from app.payments where id = transfer.payment_id))
  where id = transfer.id;
  -- A cost that goes back was booked when the bank returned the money.
  if transfer.payment_id is not null then
    perform app.post_entry('transfer', transfer.id::text, jsonb_build_array(
      jsonb_build_object('account', 'student_payable', 'owner', transfer.owner_id, 'cents', transfer.amount_cents),
      jsonb_build_object('account', 'stripe_balance', 'cents', -transfer.amount_cents),
      jsonb_build_object('account', 'seller_balances', 'cents', transfer.amount_cents),
      jsonb_build_object('account', 'student_available', 'owner', transfer.owner_id, 'cents', -transfer.amount_cents)));
  end if;
  return 'sent';
end;
$$;
grant execute on function api.transfer_sent_v1(uuid, text) to service_role;

-- Stripe said a clear "no", so nothing was made with this key. Returns how often it happened.
create function api.stripe_refused_v1(p_what text, p_id uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  times int;
begin
  if p_what = 'transfer' then
    update app.transfers set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  elsif p_what = 'withdrawal' then
    update app.withdrawals set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  end if;
  return times;
end;
$$;
grant execute on function api.stripe_refused_v1(text, uuid) to service_role;

-- What a student can withdraw now --------------------------------------------------------------------------------

-- ready: in the student's balance at Stripe, and the card money arrived. soon: earned, and not there yet.
create function app.earnings_of(p_student uuid) returns table (ready_cents bigint, soon_cents bigint)
language sql stable set search_path = '' as $$
  select available - coming, payable + coming
  from (
    select -app.balance_of('student_available', p_student) as available, -app.balance_of('student_payable', p_student) as payable, (
      select coalesce(sum(amount_cents), 0)::bigint from app.transfers
      where owner_id = p_student and (ready_at > now() or (stripe_id is null and withdrawal_id is not null))
    ) as coming
  ) as sums;
$$;

-- "200" cents for each withdrawal, or empty while nobody decided it.
create function app.withdrawal_cost(p_cents bigint) returns bigint
language sql stable set search_path = '' as $$
  select (p_cents * percent_hundredths + 5000) / 10000 + fixed_cents from app.price_rules where kind = 'withdrawal';
$$;

-- The amount leaves the earnings in this moment, so a second tap or a second phone finds nothing. The worker does the rest.
-- Why a student cannot withdraw now. The app says it on the first page, and the request checks it again.
create function app.withdrawal_stop(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when not status.can_withdraw then 'withdrawals_paused'
    when student.paused_why is not null then 'account_paused'
    when app.withdrawal_cost(0) is null then 'withdrawals_closed'
    when exists (select 1 from app.withdrawals where owner_id = p_student and state in ('waiting', 'sent')) then 'withdrawal_open'
    when seller.bank_refused = seller.bank_id then 'bank_refused'
    when seller.bank_since > now() - make_interval(hours => app.most('bank_wait_hours')) then 'bank_new'
  end
  from app.students student
  cross join lateral app.earning_status(student.id) as status
  left join app.payout_accounts seller on seller.student_id = student.id
  where student.id = p_student;
$$;

create function api.request_withdrawal_v1(p_key uuid, p_cents bigint, p_cost_cents bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  seller app.payout_accounts;
  one app.withdrawals;
  cost bigint := app.withdrawal_cost(p_cents);
  stop text;
  left_cents bigint;
  part record;
begin
  select * into seller from app.payout_accounts where student_id = me for update;
  select * into one from app.withdrawals where request_key = p_key;
  if one.owner_id = me then return jsonb_build_object('id', one.id); end if;
  if one.id is not null then raise exception 'not_found'; end if;

  stop := app.withdrawal_stop(me);
  if stop is not null then raise exception '%', stop; end if;
  if seller.seen_at < now() - interval '10 minutes' then raise exception 'earnings_old'; end if;
  if cost is distinct from p_cost_cents then raise exception 'cost_changed'; end if;
  if p_cents is null or p_cents <= cost then raise exception 'amount_too_small'; end if;
  if p_cents > (select ready_cents from app.earnings_of(me)) then raise exception 'not_enough_ready'; end if;

  insert into app.withdrawals (student_id, owner_id, request_key, account, bank_id, total_cents, cost_cents)
  values (me, me, p_key, seller.stripe_account_id, seller.bank_id, p_cents, cost) returning * into one;
  perform app.post_entry('withdrawal', one.id::text, app.withdrawal_lines(one, 1));

  left_cents := cost;
  for part in
    select id, amount_cents - back_cents as rest from app.transfers
    where owner_id = me and account = one.account and ready_at <= now() and back_cents < amount_cents
    order by sent_at, created_at for update
  loop
    exit when left_cents = 0;
    insert into app.costs_taken (withdrawal_id, transfer_id, amount_cents) values (one.id, part.id, least(part.rest, left_cents));
    update app.transfers set back_cents = back_cents + least(part.rest, left_cents) where id = part.id;
    left_cents := left_cents - least(part.rest, left_cents);
  end loop;
  if left_cents > 0 then raise exception 'not_enough_ready'; end if;
  perform app.add_job('send_withdrawal', one.id::text, jsonb_build_object('withdrawal', one.id));
  return jsonb_build_object('id', one.id);
end;
$$;
grant execute on function api.request_withdrawal_v1(uuid, bigint, bigint) to authenticated;

-- 1: the money leaves. -1: it comes back, with the cost.
create function app.withdrawal_lines(p_one app.withdrawals, p_way int) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_agg(line) from (values
    (jsonb_build_object('account', 'student_available', 'owner', p_one.owner_id, 'cents', p_way * p_one.total_cents), p_one.total_cents),
    (jsonb_build_object('account', 'seller_balances', 'cents', -p_way * p_one.total_cents), p_one.total_cents),
    (jsonb_build_object('account', 'stripe_balance', 'cents', p_way * p_one.cost_cents), p_one.cost_cents),
    (jsonb_build_object('account', 'company_fees', 'cents', -p_way * p_one.cost_cents), p_one.cost_cents)
  ) as lines (line, cents) where cents <> 0;
$$;

-- Doors for the worker --------------------------------------------------------------------------------------------

create function api.withdrawal_to_send_v1(p_withdrawal uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', one.id, 'state', one.state, 'stripe_id', one.stripe_id, 'bank_cents', one.total_cents - one.cost_cents,
    'account', one.account, 'refusals', one.refusals, 'costs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', cost.id, 'transfer', transfer.stripe_id, 'cents', cost.amount_cents, 'stripe_id', cost.stripe_id
      ) order by cost.id), '[]')
      from app.costs_taken cost join app.transfers transfer on transfer.id = cost.transfer_id where cost.withdrawal_id = one.id
    )
  ) from app.withdrawals one where one.id = p_withdrawal;
$$;
grant execute on function api.withdrawal_to_send_v1(uuid) to service_role;

create function api.withdrawal_at_stripe_v1(p_withdrawal uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('account', account, 'stripe_id', stripe_id) from app.withdrawals where id = p_withdrawal;
$$;
grant execute on function api.withdrawal_at_stripe_v1(uuid) to service_role;

create function api.cost_taken_v1(p_id uuid, p_stripe_id text) returns text
language sql volatile security definer set search_path = '' as $$
  update app.costs_taken set stripe_id = p_stripe_id where id = p_id and stripe_id is null;
  select 'saved';
$$;
grant execute on function api.cost_taken_v1(uuid, text) to service_role;

-- The only door that changes a withdrawal after Stripe spoke. It gets facts:
-- {"stripe_id": "po_...", "status": "pending", "arrives_on": "...", "why": null}. "refused": Stripe never made it.
create function api.update_withdrawal_v1(p_withdrawal uuid, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  one app.withdrawals;
  status text := p_facts ->> 'status';
  reason text := case when p_facts ->> 'why' ~ '^[a-z_]{1,60}$' then p_facts ->> 'why' when p_facts ->> 'why' is not null then 'unknown' end;
  taken bigint;
  back uuid;
begin
  select * into one from app.withdrawals where id = p_withdrawal for update;
  if one.id is null then return null; end if;
  if one.state = 'returned' or one.seen_at >= p_seen_at then return one.state; end if;
  -- "refused" is only true while nothing was made.
  if status = 'refused' and one.stripe_id is not null then return one.state; end if;

  if status in ('failed', 'canceled', 'refused') then
    perform app.post_entry('withdrawal_returned', one.id::text, app.withdrawal_lines(one, -1));
    -- The cost that Stripe took already goes back with a new transfer. The rest was never taken.
    select coalesce(sum(amount_cents), 0) into taken from app.costs_taken where withdrawal_id = one.id and stripe_id is not null;
    update app.transfers transfer set back_cents = back_cents - cost.amount_cents from app.costs_taken cost
    where cost.withdrawal_id = one.id and cost.stripe_id is null and transfer.id = cost.transfer_id;
    if taken > 0 then
      insert into app.transfers (student_id, owner_id, account, withdrawal_id, amount_cents)
      values (one.student_id, one.owner_id, one.account, one.id, taken) returning id into back;
      perform app.add_job('send_money', back::text, jsonb_build_object('transfer', back));
    end if;
    if status = 'failed' then
      update app.payout_accounts set bank_refused = one.bank_id where stripe_account_id = one.account;
    end if;
    update app.withdrawals set state = 'returned', why = coalesce(reason, 'unknown'), ended_at = now(), seen_at = p_seen_at,
      stripe_id = coalesce(stripe_id, p_facts ->> 'stripe_id') where id = one.id;
    perform app.tell(one.student_id, 'withdrawal_returned', jsonb_build_object('withdrawal_id', one.id));
    return 'returned';
  end if;

  update app.withdrawals set stripe_id = coalesce(stripe_id, p_facts ->> 'stripe_id'), seen_at = p_seen_at,
    sent_at = coalesce(sent_at, now()), arrives_on = coalesce((p_facts ->> 'arrives_on')::timestamptz, arrives_on),
    state = case when status = 'paid' then 'paid' else 'sent' end,
    ended_at = case when status = 'paid' then coalesce(ended_at, now()) end
  where id = one.id;
  if status = 'paid' and one.state <> 'paid' then
    perform app.tell(one.student_id, 'withdrawal_paid', jsonb_build_object('withdrawal_id', one.id));
  end if;
  return case when status = 'paid' then 'paid' else 'sent' end;
end;
$$;
grant execute on function api.update_withdrawal_v1(uuid, jsonb, timestamptz) to service_role;

-- Money that nobody withdraws ---------------------------------------------------------------------------------------

-- The oldest money is withdrawn first. So this is the day of the oldest transfer that is still there.
create function app.oldest_money(p_owner uuid) returns timestamptz
language sql stable set search_path = '' as $$
  select min(sent_at) from (
    select sent_at, sum(amount_cents) over (order by sent_at, created_at, id) as until_here
    from app.transfers where owner_id = p_owner and sent_at is not null and payment_id is not null
  ) as transfer
  where until_here > (
    select coalesce(sum(amount_cents), 0) from app.transfers where owner_id = p_owner and sent_at is not null and payment_id is not null
  ) + app.balance_of('student_available', p_owner);
$$;

create table app.money_reminders (
  owner_id uuid not null,
  since timestamptz not null,
  months int not null,
  sent_at timestamptz not null default now(),
  primary key (owner_id, since, months)
);
alter table app.money_reminders enable row level security;

-- For a person of our team, until the staff tool exists. Stripe keeps money in the United States for at most 2 years.
create function app.old_money() returns table (owner_id uuid, username text, cents bigint, since timestamptz)
language sql stable set search_path = '' as $$
  select sum.owner_id, student.username, -sum.balance_cents, app.oldest_money(sum.owner_id)
  from app.ledger_balances sum left join app.students student on student.id = sum.owner_id
  where sum.account = 'student_available' and sum.balance_cents < 0 and app.oldest_money(sum.owner_id) < now() - interval '18 months';
$$;

-- Once a day.
create function api.daily_v1() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  one record;
begin
  for one in
    select owner_id, app.oldest_money(owner_id) as since from app.ledger_balances
    where account = 'student_available' and balance_cents < 0
  loop
    insert into app.money_reminders (owner_id, since, months)
    select one.owner_id, one.since, max(months) from unnest(array[6, 11]) as months
    where one.since < now() - make_interval(months => months) having count(*) > 0
    on conflict do nothing;
    if found then
      perform app.tell(id, 'money_waiting', '{}') from app.students where id = one.owner_id;
    end if;
  end loop;
end;
$$;
grant execute on function api.daily_v1() to service_role;

-- The page "Payments" ----------------------------------------------------------------------------------------------------

create function app.money_lines(p_me uuid) returns table (line jsonb, moment timestamptz)
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', payment.id, 'kind', case when payment.seller_id is not distinct from p_me then 'sold' else 'bought' end,
    'state', case
      when payment.state <> 'charged' then 'held'
      when payment.buyer_id is not distinct from p_me then 'paid'
      when transfer.ready_at <= now() then 'ready'
      when transfer.stripe_id is not null then 'soon'
      when app.reads_case(report, p_me) then 'review'
      when not (select can_send from app.earning_status(p_me)) then 'paused'
      else 'soon' end,
    'cents', case when payment.seller_id is not distinct from p_me then payment.item_cents else -payment.total_cents end,
    'title', item.title, 'photo', app.photos_of(item.id) #> '{0,id}', 'number', exchange.number, 'exchange_id', exchange.id,
    'name', app.person(case when payment.seller_id is not distinct from p_me then payment.buyer_id else payment.seller_id end) ->> 'preferred_name',
    'began_at', payment.created_at, 'confirmed_at', exchange.ended_at,
    'report_until', exchange.ended_at + make_interval(hours => app.most('report_hours')),
    'ready_at', coalesce(transfer.ready_at, greatest(exchange.ended_at + make_interval(hours => app.most('report_hours')), payment.available_on)),
    'case_id', case when app.reads_case(report, p_me) then report.id end
  ), coalesce(exchange.ended_at, payment.created_at)
  from app.payments payment
  join app.exchanges exchange on exchange.id = payment.exchange_id
  join app.offers offer on offer.id = exchange.offer_id
  join app.items item on item.id = offer.item_id
  left join app.transfers transfer on transfer.payment_id = payment.id
  cross join lateral app.open_case(exchange.id) as report
  where (payment.state = 'charged' and p_me in (payment.seller_id, payment.buyer_id))
    or (payment.state in ('held', 'taking') and payment.buyer_id = p_me)
  union all
  select jsonb_build_object(
    'id', id, 'kind', 'withdrawal', 'state', case state when 'waiting' then 'sending' when 'sent' then 'sending' else state end,
    'cents', -total_cents, 'cost_cents', cost_cents, 'bank_cents', total_cents - cost_cents, 'began_at', created_at, 'sent_at', sent_at,
    'arrives_on', arrives_on, 'ended_at', ended_at, 'why', why
  ), created_at
  from app.withdrawals where student_id = p_me;
$$;

create function api.my_money_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ready_cents', sums.ready_cents, 'soon_cents', sums.soon_cents,
    'holds_cents', (select coalesce(sum(total_cents), 0) from app.payments where buyer_id = me.id and state in ('held', 'taking')),
    'cost_cents', app.withdrawal_cost(sums.ready_cents), 'setup', (select state from app.earning_status(me.id)),
    'stop', app.withdrawal_stop(me.id),
    'withdrawal_id', (select id from app.withdrawals where student_id = me.id and state in ('waiting', 'sent')),
    'lines', (
      select coalesce(jsonb_agg(line order by moment desc), '[]')
      from (select * from app.money_lines(me.id) order by moment desc limit 200) as newest
    )
  )
  from (select app.member() as id) as me cross join lateral app.earnings_of(me.id) as sums;
$$;
grant execute on function api.my_money_v1() to authenticated;

-- Older functions that learn something new ----------------------------------------------------------------------------------

-- New: we see when the bank account changes, and tell the student.
create or replace function api.update_payout_account_v1(p_account text, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  account app.payout_accounts;
  before text;
  bank text := p_facts ->> 'bank';
  after text;
begin
  select * into account from app.payout_accounts where stripe_account_id = p_account for update;
  if account.id is null then return null; end if;
  before := app.earning_state(account);
  if account.seen_at >= p_seen_at then return before; end if;

  update app.payout_accounts set transfers = p_facts ->> 'transfers', payouts = p_facts ->> 'payouts',
    waits_for_student = (p_facts ->> 'waits_for_student')::boolean,
    waits_for_stripe = (p_facts ->> 'waits_for_stripe')::boolean,
    is_closed = (p_facts ->> 'is_closed')::boolean, deadline = (p_facts ->> 'deadline')::timestamptz,
    asks = array(select jsonb_array_elements_text(p_facts -> 'asks')), seen_at = p_seen_at,
    bank_since = case when bank is not null and bank_id <> bank then now() else bank_since end,
    bank_id = coalesce(bank, bank_id)
  where id = account.id returning * into account;
  after := app.earning_state(account);
  update app.payout_accounts set
    first_ready_at = case when after = 'ready' then coalesce(first_ready_at, now()) else first_ready_at end,
    checking_at = case when after = 'checking' then coalesce(checking_at, now()) end
  where id = account.id;
  if account.bank_since = now() and bank is not null then
    perform app.tell(account.student_id, 'bank_changed', '{}');
  end if;
  if after <> before and after in ('ready', 'action_needed', 'paused', 'not_available') then
    perform app.tell(account.student_id, 'earnings_' || after, '{}');
  end if;
  return after;
end;
$$;

-- New: we keep where the money is, for the transfer to the seller.
create or replace function api.update_payment_v1(p_intent text, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
  exchange app.exchanges;
  about jsonb;
  status text := p_facts ->> 'status';
begin
  -- First the exchange and then the payment, like everywhere else, so two doors never wait for each other.
  select deal.* into exchange from app.exchanges deal join app.payments on exchange_id = deal.id
  where intent = p_intent for update of deal;
  select * into payment from app.payments where intent = p_intent for update;
  if payment.id is null then return null; end if;
  if payment.seen_at >= p_seen_at or payment.state in ('charged', 'released', 'ended') then return payment.state; end if;
  about := jsonb_build_object('exchange_id', exchange.id, 'item_id', (
    select item_id from app.exchange_items where exchange_id = exchange.id limit 1
  ));

  if status = 'succeeded' then
    if (p_facts ->> 'captured_cents')::bigint is distinct from payment.total_cents then raise exception 'amount_differs'; end if;
    -- It cannot happen with our own code. If a person took the money at Stripe, a person must also decide.
    if exchange.state <> 'open' then raise exception 'charged_after_end'; end if;
    perform app.post_entry('charge', payment.id::text, (
      select jsonb_agg(line) from (values
        (jsonb_build_object('account', 'stripe_balance', 'cents', payment.total_cents), payment.total_cents),
        (jsonb_build_object('account', 'student_payable', 'owner', payment.seller_id, 'cents', -payment.item_cents), payment.item_cents),
        (jsonb_build_object('account', 'company_fees', 'cents', -payment.fee_cents), payment.fee_cents),
        (jsonb_build_object('account', 'sales_tax', 'cents', -payment.tax_cents), payment.tax_cents)
      ) as lines (line, cents) where cents <> 0
    ));
    if (p_facts ->> 'cost_cents')::bigint > 0 then
      perform app.post_entry('stripe_cost', payment.id::text, jsonb_build_array(
        jsonb_build_object('account', 'company_costs', 'cents', (p_facts ->> 'cost_cents')::bigint),
        jsonb_build_object('account', 'stripe_balance', 'cents', -(p_facts ->> 'cost_cents')::bigint)));
    end if;
    payment.state := 'charged';
    payment.charge := p_facts ->> 'charge';
    payment.available_on := (p_facts ->> 'available_on')::timestamptz;
    perform app.finish_exchange(exchange.id);
    perform app.tell(exchange.owner_id, 'exchange_done', about);
    perform app.tell(exchange.asker_id, 'exchange_done', about);
  elsif status = 'canceled' then
    if payment.state = 'releasing' then
      payment.state := 'released';
    else
      payment.state := 'ended';
      payment.pay_until := now() + make_interval(hours => app.most('pay_hours'));
      perform app.tell(exchange.asker_id, 'payment_needed', about);
    end if;
  elsif status = 'requires_capture' then
    payment.capture_before := (p_facts ->> 'capture_before')::timestamptz;
    if payment.state = 'waiting' then
      payment.state := 'held';
      -- One day before the hold ends, everything must be over.
      update app.exchanges set meet_before = least(now() + make_interval(days => app.most('sale_meet_days')),
        payment.capture_before - interval '1 day') where id = exchange.id;
      perform app.tell(exchange.owner_id, 'payment_held', about, exchange.asker_id);
    end if;
  end if;
  update app.payments set state = payment.state, pay_until = payment.pay_until, capture_before = payment.capture_before,
    charge = payment.charge, available_on = payment.available_on, seen_at = p_seen_at where id = payment.id;
  return payment.state;
end;
$$;

-- New: transfers, questions about withdrawals, and the daily work.
create or replace function api.plan_work_v1() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  old record;
begin
  perform app.add_job('read_seller', stripe_account_id || ' ' || extract(epoch from coalesce(seen_at, created_at)),
    jsonb_build_object('account', stripe_account_id))
  from app.payout_accounts account
  where stripe_account_id is not null
    and app.earning_state(account) in ('checking', 'ready', 'action_needed', 'paused')
    and coalesce(seen_at, created_at) < now() - case
      when checking_at > now() - interval '1 day' then interval '1 hour' else interval '1 day' end;

  for old in
    select exchange.id, case when exchange.meet_before < now() - interval '12 hours' then 'too_late' else 'not_paid' end as why
    from app.exchanges exchange cross join lateral app.payment_of(exchange.id) as payment
    where exchange.state = 'open' and exchange.kind = 'sale' and payment.state <> 'taking' and (
      exchange.meet_before < now() - interval '12 hours'
      or (payment.state in ('waiting', 'ended') and payment.pay_until < now())
    ) order by exchange.id limit 100
  loop
    perform app.end_exchange(old.id, old.why, null, null, null);
  end loop;

  -- The phone was closed in the middle of paying, and the message of Stripe was lost.
  perform app.add_job('read_payment', intent || ' ' || date_trunc('hour', now()), jsonb_build_object('intent', intent))
  from app.payments where state = 'waiting' and intent is not null and created_at < now() - interval '10 minutes';

  perform app.plan_transfers();
  -- A bank can return the money some days after "paid".
  perform app.add_job('read_withdrawal', id || ' ' || extract(epoch from seen_at), jsonb_build_object('withdrawal', id))
  from app.withdrawals where (state = 'sent' and seen_at < now() - interval '6 hours')
    or (state = 'paid' and seen_at < now() - interval '1 day' and ended_at > now() - interval '10 days');
  perform app.add_job('daily', current_date::text, '{}');
end;
$$;

-- New: nobody leaves while money is on its way to the bank.
create or replace function api.leave_v1(p_student uuid, p_why text[] default '{}') returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  student app.students;
begin
  select * into student from app.students where id = p_student for update;
  if student.id is null then return; end if;
  if exists (select 1 from app.exchanges where state = 'open' and student.id in (owner_id, asker_id)) then
    raise exception 'exchanges_open';
  end if;
  if exists (select 1 from app.ledger_balances where owner_id = student.id and balance_cents <> 0)
    or exists (select 1 from app.withdrawals where owner_id = student.id and state in ('waiting', 'sent')) then
    raise exception 'money_inside';
  end if;
  perform app.end_offers(id, null, 'item_gone') from app.items
  where owner_id = student.id and state in ('active', 'paused', 'waiting');
  update app.items set state = 'removed', changed_at = now()
  where owner_id = student.id and state in ('active', 'paused', 'held', 'waiting');
  insert into app.goodbyes (why) select array_agg(reason) from unnest(p_why) as reason
  where reason in ('moving', 'privacy', 'other_service', 'bad_experience', 'other') having count(*) > 0;
  if student.paused_why is not null then
    insert into app.paused_emails (email_hash, paused_why) values (app.email_hash(student.id), student.paused_why)
    on conflict (email_hash) do update set paused_why = excluded.paused_why;
  else
    update app.paused_emails set paused_why = null where email_hash = app.email_hash(student.id);
  end if;
end;
$$;

-- New: my withdrawals.
create or replace function api.my_data_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'made_at', now(),
    'account', app.account_json(me.id),
    'preferences', app.preferences_of(me.id) - 'choices',
    'items', (
      select coalesce(jsonb_agg(to_jsonb(item) - array['search', 'owner_id', 'campus_id', 'request_key'] ||
        jsonb_build_object('photos', app.photos_of(item.id)) order by item.published_at desc), '[]')
      from app.items item where item.owner_id = me.id
    ),
    'saved_items', (
      select coalesce(jsonb_agg(item.title order by saved.saved_at desc), '[]')
      from app.saved_items saved join app.items item on item.id = saved.item_id
      where saved.student_id = me.id and saved.is_on
    ),
    'saved_searches', (
      select coalesce(jsonb_agg(filters order by saved_at desc), '[]')
      from app.saved_searches where student_id = me.id and is_on
    ),
    'offers_and_requests', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'kind', kind, 'state', state, 'my_message', message, 'created_at', created_at
      ) order by created_at desc), '[]') from app.offers where asker_id = me.id
    ),
    'exchanges', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'number', exchange.number, 'kind', exchange.kind, 'state', exchange.state,
        'created_at', exchange.created_at, 'ended_at', exchange.ended_at,
        'i_gave', (
          select coalesce(jsonb_agg(card -> 'title'), '[]') from app.exchange_items
          where exchange_id = exchange.id and from_id = me.id
        )
      ) order by exchange.created_at desc), '[]')
      from app.exchanges exchange where me.id in (exchange.owner_id, exchange.asker_id)
    ),
    'payments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'i_paid', buyer_id is not distinct from me.id, 'item_cents', item_cents, 'fee_cents', fee_cents,
        'tax_cents', tax_cents, 'total_cents', total_cents, 'state', state, 'created_at', created_at
      ) order by created_at desc), '[]') from app.payments where me.id in (buyer_id, seller_id)
    ),
    'withdrawals', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'total_cents', total_cents, 'cost_cents', cost_cents, 'state', state, 'created_at', created_at, 'ended_at', ended_at
      ) order by created_at desc), '[]') from app.withdrawals where student_id = me.id
    ),
    'messages_i_wrote', (
      select coalesce(jsonb_agg(jsonb_build_object('body', body, 'sent_at', sent_at) order by sent_at), '[]')
      from app.messages where from_id = me.id
    ),
    'reviews_i_wrote', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'stars', stars, 'tags', tags, 'comment', comment, 'written_at', written_at
      ) order by written_at), '[]') from app.reviews where by_id = me.id
    ),
    'reviews_about_me', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'stars', stars, 'tags', tags, 'comment', comment, 'written_at', written_at
      ) order by written_at), '[]') from app.shown_reviews(me.id)
    ),
    'reports_and_questions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'number', app.case_number(one), 'reason', reason, 'words', words, 'created_at', created_at, 'answer', outcome
      ) order by created_at), '[]') from app.cases one where from_id = me.id
    )
  )
  from (select app.member() as id) as me;
$$;
