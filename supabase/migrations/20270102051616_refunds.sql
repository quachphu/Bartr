-- Money that goes back to a buyer, what a seller then owes, disputes at a bank, and the daily comparison with Stripe.
-- Figma 15.36 to 15.39. Rules: docs/engineering/payment-recovery.md. Cases 45 to 58 in docs/engineering/stripe-cases.md.
--
-- 1. A refund never waits for the money of the seller.
-- 2. What the seller does not have any more is written down. New earnings pay it first.
-- 3. While a bank decides, the seller loses nothing. This one payment waits.
-- No function here asks for the switch "paid_deals".

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available',
  'buy_offer', 'sale_accepted', 'payment_held', 'payment_needed',
  'withdrawal_paid', 'withdrawal_returned', 'bank_changed', 'money_waiting',
  'refund_started', 'refund_returned', 'part_taken', 'dispute_new', 'dispute_won'
));
alter table app.jobs drop constraint jobs_kind_check;
alter table app.jobs add constraint jobs_kind_check check (kind in (
  'read_seller', 'read_payment', 'take_payment', 'release_payment',
  'send_money', 'send_withdrawal', 'read_withdrawal', 'daily',
  'send_refund', 'read_refund', 'take_back', 'read_dispute', 'compare'
));

-- New in the books: "disputed" is money that a bank took from us until it decides.
create or replace function app.accounts_of(p_kind text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'charge' then array['stripe_balance', 'student_payable', 'company_fees', 'sales_tax']
    when 'transfer' then array['student_payable', 'stripe_balance', 'seller_balances', 'student_available']
    when 'transfer_back' then array['student_available', 'seller_balances', 'stripe_balance', 'student_debt']
    when 'withdrawal' then array['student_available', 'seller_balances', 'stripe_balance', 'company_fees']
    when 'withdrawal_returned' then array['student_available', 'seller_balances', 'stripe_balance', 'company_fees']
    when 'refund' then array['stripe_balance', 'student_payable', 'student_debt', 'company_fees', 'sales_tax']
    when 'refund_returned' then array['stripe_balance', 'refund_due']
    when 'refund_settled' then array['refund_due', 'company_paid_in']
    when 'dispute' then array['stripe_balance', 'disputed']
    when 'dispute_won' then array['stripe_balance', 'disputed']
    when 'dispute_lost' then array['disputed', 'student_payable', 'student_debt', 'company_fees', 'sales_tax']
    when 'debt_paid' then array['student_debt', 'student_payable', 'stripe_balance']
    -- Costs and losses are for the company. No money of a student is in these three.
    when 'stripe_cost' then array['stripe_balance', 'company_costs']
    when 'loss' then array['stripe_balance', 'student_debt', 'company_losses']
    when 'company_money' then array['stripe_balance', 'company_paid_in']
    when 'tax_paid' then array['stripe_balance', 'sales_tax']
  end;
$$;

create table app.refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references app.payments (id),
  buyer_id uuid references app.students (id) on delete set null,
  -- Stays after the student left. It names nobody then.
  owner_id uuid not null,
  seller_cents bigint not null check (seller_cents >= 0),
  fee_cents bigint not null check (fee_cents >= 0),
  tax_cents bigint not null check (tax_cents >= 0),
  total_cents bigint not null check (total_cents > 0 and total_cents = seller_cents + fee_cents + tax_cents),
  -- The reason. Both students read it.
  words text not null check (length(words) between 1 and 500),
  -- waiting: Stripe does not have it yet. sent: on its way. done: Stripe sent it. returned: the bank sent it back.
  -- settled: our team paid it in another way.
  state text not null default 'waiting' check (state in ('waiting', 'sent', 'done', 'returned', 'settled')),
  stripe_id text unique check (stripe_id ~ '^(re|pyr)_'),
  refusals int not null default 0,
  why text check (length(why) <= 60),
  seen_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  ended_at timestamptz
);
alter table app.refunds enable row level security;
create policy own_row on app.refunds for select to authenticated using (buyer_id = (select auth.uid()));
create index refunds_payment on app.refunds (payment_id);
create index refunds_buyer on app.refunds (buyer_id);
create index refunds_open on app.refunds (seen_at) where state in ('waiting', 'sent', 'done', 'returned');

create table app.disputes (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references app.payments (id),
  stripe_id text not null unique check (stripe_id ~ '^(dp|du)_'),
  state text not null default 'open' check (state in ('open', 'won', 'lost')),
  reason text not null check (length(reason) <= 60),
  needs_answer boolean not null,
  answer_by timestamptz,
  -- What the bank holds at this moment, and the fees of Stripe that we booked.
  booked_cents bigint not null default 0 check (booked_cents >= 0),
  fee_cents bigint not null default 0 check (fee_cents >= 0),
  seen_at timestamptz not null,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
alter table app.disputes enable row level security;
create index disputes_payment on app.disputes (payment_id);
create index disputes_open on app.disputes (seen_at) where state = 'open' or booked_cents > 0;

-- The part that a seller gives back. open_cents: what the seller did not have any more.
create table app.taken_parts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references app.students (id) on delete set null,
  owner_id uuid not null,
  payment_id uuid not null references app.payments (id),
  refund_id uuid unique references app.refunds (id),
  dispute_id uuid unique references app.disputes (id),
  part_cents bigint not null check (part_cents > 0),
  open_cents bigint not null check (open_cents between 0 and part_cents),
  created_at timestamptz not null default clock_timestamp(),
  check (num_nonnulls(refund_id, dispute_id) = 1)
);
alter table app.taken_parts enable row level security;
create policy own_row on app.taken_parts for select to authenticated using (student_id = (select auth.uid()));
create index taken_parts_student on app.taken_parts (student_id);
create index taken_parts_payment on app.taken_parts (payment_id);
create index taken_parts_open on app.taken_parts (owner_id, created_at) where open_cents > 0;

-- Money that we ask Stripe to move from a seller back to us.
create table app.transfer_backs (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references app.transfers (id),
  amount_cents bigint not null check (amount_cents > 0),
  stripe_id text unique check (stripe_id like 'trr\_%'),
  refusals int not null default 0,
  created_at timestamptz not null default clock_timestamp()
);
alter table app.transfer_backs enable row level security;
create index transfer_backs_transfer on app.transfer_backs (transfer_id);

-- The part of a sale that the seller never gets: refunded before the transfer, or used for an open amount.
alter table app.payments add column kept_cents bigint not null default 0 check (kept_cents between 0 and item_cents);

-- What a seller owes -----------------------------------------------------------------------------------------------------

-- The oldest open part first.
create function app.pay_open_parts(p_owner uuid, p_cents bigint) returns void
language plpgsql volatile set search_path = '' as $$
declare
  rest bigint := p_cents;
  part record;
begin
  for part in
    select id, open_cents from app.taken_parts where owner_id = p_owner and open_cents > 0 order by created_at, id for update
  loop
    exit when rest = 0;
    update app.taken_parts set open_cents = open_cents - least(part.open_cents, rest) where id = part.id;
    rest := rest - least(part.open_cents, rest);
  end loop;
end;
$$;

-- Takes what is open from the money that is ready in the seller's balance. Never more than that, so the balance of
-- a student at Stripe never falls below zero. Booked at once, so the student cannot withdraw it meanwhile.
create function app.collect_open_parts(p_owner uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  rest bigint;
  part record;
  back uuid;
begin
  perform 1 from app.payout_accounts where student_id = p_owner for update;
  rest := least(app.balance_of('student_debt', p_owner), (select ready_cents from app.earnings_of(p_owner)));
  if rest <= 0 then return; end if;
  for part in
    select id, amount_cents - back_cents as left_cents from app.transfers transfer
    where owner_id = p_owner and ready_at <= now() and back_cents < amount_cents
      -- The bank may still decide about this money.
      and not exists (select 1 from app.disputes where payment_id = transfer.payment_id and state = 'open')
    order by sent_at, created_at for update
  loop
    exit when rest = 0;
    insert into app.transfer_backs (transfer_id, amount_cents) values (part.id, least(part.left_cents, rest)) returning id into back;
    update app.transfers set back_cents = back_cents + least(part.left_cents, rest) where id = part.id;
    perform app.post_entry('transfer_back', back::text, jsonb_build_array(
      jsonb_build_object('account', 'student_available', 'owner', p_owner, 'cents', least(part.left_cents, rest)),
      jsonb_build_object('account', 'seller_balances', 'cents', -least(part.left_cents, rest)),
      jsonb_build_object('account', 'stripe_balance', 'cents', least(part.left_cents, rest)),
      jsonb_build_object('account', 'student_debt', 'owner', p_owner, 'cents', -least(part.left_cents, rest))));
    perform app.pay_open_parts(p_owner, least(part.left_cents, rest));
    perform app.add_job('take_back', back::text, jsonb_build_object('back', back));
    rest := rest - least(part.left_cents, rest);
  end loop;
end;
$$;

-- The seller's share of a refund or of a lost dispute. Returns the lines for the books.
create function app.take_from_seller(p_payment app.payments, p_cents bigint, p_refund uuid, p_dispute uuid) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  transfer app.transfers;
  owner uuid;
  kept bigint := 0;
begin
  if p_cents = 0 then return '[]'::jsonb; end if;
  select * into transfer from app.transfers where payment_id = p_payment.id;
  owner := coalesce(transfer.owner_id, p_payment.seller_id);
  if transfer.id is null then
    kept := least(p_cents, p_payment.item_cents - p_payment.kept_cents);
    update app.payments set kept_cents = kept_cents + kept where id = p_payment.id;
  end if;
  insert into app.taken_parts (student_id, owner_id, payment_id, refund_id, dispute_id, part_cents, open_cents)
  values (p_payment.seller_id, owner, p_payment.id, p_refund, p_dispute, p_cents, p_cents - kept);
  perform app.tell(p_payment.seller_id, 'part_taken', jsonb_build_object('part_id', (
    select id from app.taken_parts where refund_id = p_refund or dispute_id = p_dispute
  ))) where p_payment.seller_id is not null;
  return jsonb_build_array(
    jsonb_build_object('account', 'student_payable', 'owner', owner, 'cents', kept),
    jsonb_build_object('account', 'student_debt', 'owner', owner, 'cents', p_cents - kept));
end;
$$;
-- The books refuse a line without an amount.
create function app.real_lines(p_lines jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_agg(line) from jsonb_array_elements(p_lines) as line where (line ->> 'cents')::bigint <> 0;
$$;

-- For a person of our team, in the SQL editor, until the staff tool exists -----------------------------------------------

-- app.refund(1042, 2500, 350, 'The lining was torn.'): the number of the exchange, the seller's part, our fee, the reason.
create function app.refund(p_exchange bigint, p_seller_cents bigint, p_fee_cents bigint, p_words text) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  payment app.payments;
  before record;
  tax bigint;
  one app.refunds;
begin
  select * into exchange from app.exchanges where number = p_exchange for update;
  select * into payment from app.payments where exchange_id = exchange.id and state = 'charged' for update;
  if payment.id is null then raise exception 'nothing_to_refund'; end if;
  if exists (select 1 from app.disputes where payment_id = payment.id and (state <> 'won' or booked_cents > 0)) then
    raise exception 'dispute_open' using hint = 'The bank gives the money back. A refund would pay the buyer twice.';
  end if;
  if exists (select 1 from app.refunds where payment_id = payment.id and created_at > now() - interval '10 minutes') then
    raise exception 'refund_just_made' using hint = 'Please look at app.refunds first.';
  end if;
  select coalesce(sum(seller_cents), 0) as seller, coalesce(sum(fee_cents), 0) as fee, coalesce(sum(tax_cents), 0) as tax
  into before from app.refunds where payment_id = payment.id;
  if coalesce(p_seller_cents, -1) < 0 or coalesce(p_fee_cents, -1) < 0 or p_seller_cents + p_fee_cents = 0
    or before.seller + p_seller_cents > payment.item_cents or before.fee + p_fee_cents > payment.fee_cents then
    raise exception 'refund_too_large';
  end if;
  -- The tax follows the rest. The last refund takes what is left of it.
  tax := case when before.seller + before.fee + p_seller_cents + p_fee_cents = payment.item_cents + payment.fee_cents
    then payment.tax_cents - before.tax
    else payment.tax_cents * (p_seller_cents + p_fee_cents) / (payment.item_cents + payment.fee_cents) end;

  insert into app.refunds (payment_id, buyer_id, owner_id, seller_cents, fee_cents, tax_cents, total_cents, words)
  values (payment.id, payment.buyer_id, coalesce(payment.buyer_id, payment.id), p_seller_cents, p_fee_cents, tax,
    p_seller_cents + p_fee_cents + tax, p_words) returning * into one;
  perform app.post_entry('refund', one.id::text, app.real_lines(jsonb_build_array(
    jsonb_build_object('account', 'stripe_balance', 'cents', -one.total_cents),
    jsonb_build_object('account', 'company_fees', 'cents', one.fee_cents),
    jsonb_build_object('account', 'sales_tax', 'cents', one.tax_cents)
  ) || app.take_from_seller(payment, one.seller_cents, one.id, null)));
  perform app.add_job('send_refund', one.id::text, jsonb_build_object('refund', one.id));
  perform app.tell(one.buyer_id, 'refund_started', jsonb_build_object('refund_id', one.id)) where one.buyer_id is not null;
  perform app.collect_open_parts(part.owner_id) from app.taken_parts part where part.refund_id = one.id;
  return one.id;
end;
$$;

-- After "returned": the buyer got the money in another way, from the company's bank.
create function app.refund_settled(p_refund uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  one app.refunds;
begin
  update app.refunds set state = 'settled', ended_at = now() where id = p_refund and state = 'returned' returning * into one;
  if one.id is null then raise exception 'not_found'; end if;
  perform app.post_entry('refund_settled', one.id::text, jsonb_build_array(
    jsonb_build_object('account', 'refund_due', 'owner', one.owner_id, 'cents', one.total_cents),
    jsonb_build_object('account', 'company_paid_in', 'cents', -one.total_cents)));
end;
$$;

-- The company pays what a seller still owes.
create function app.close_debt(p_username text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  owner uuid := (select id from app.students where username = lower(p_username));
  debt bigint := app.balance_of('student_debt', owner);
begin
  if owner is null or debt = 0 then raise exception 'not_found'; end if;
  perform app.post_entry('loss', 'debt ' || owner || ' ' || clock_timestamp(), jsonb_build_array(
    jsonb_build_object('account', 'student_debt', 'owner', owner, 'cents', -debt),
    jsonb_build_object('account', 'company_losses', 'cents', debt)));
  perform app.pay_open_parts(owner, debt);
end;
$$;

-- Doors for the worker ---------------------------------------------------------------------------------------------------------

create function api.refund_to_send_v1(p_refund uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', one.id, 'state', one.state, 'stripe_id', one.stripe_id, 'intent', payment.intent,
    'cents', one.total_cents, 'refusals', one.refusals)
  from app.refunds one join app.payments payment on payment.id = one.payment_id where one.id = p_refund;
$$;
grant execute on function api.refund_to_send_v1(uuid) to service_role;

-- {"stripe_id": "re_...", "refund": "our number, from the metadata", "status": "succeeded", "why": null}
create function api.update_refund_v1(p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  one app.refunds;
  status text := p_facts ->> 'status';
  after text;
begin
  select * into one from app.refunds
  where stripe_id = p_facts ->> 'stripe_id' or id::text = p_facts ->> 'refund' order by stripe_id nulls last limit 1 for update;
  -- Somebody made it in the Dashboard of Stripe. A person must book it.
  if one.id is null then raise exception 'refund_unknown'; end if;
  if one.state in ('returned', 'settled') or one.seen_at >= p_seen_at then return one.state; end if;
  after := case when status in ('failed', 'canceled') then 'returned' when status = 'succeeded' then 'done' else 'sent' end;
  update app.refunds set state = after, stripe_id = coalesce(stripe_id, p_facts ->> 'stripe_id'), seen_at = p_seen_at,
    sent_at = coalesce(sent_at, now()), ended_at = case when after <> 'sent' then coalesce(case when after = 'done' then ended_at end, now()) end,
    why = case when p_facts ->> 'why' ~ '^[a-z_]{1,60}$' then p_facts ->> 'why' end
  where id = one.id;
  if after = 'returned' then
    perform app.post_entry('refund_returned', one.id::text, jsonb_build_array(
      jsonb_build_object('account', 'stripe_balance', 'cents', one.total_cents),
      jsonb_build_object('account', 'refund_due', 'owner', one.owner_id, 'cents', -one.total_cents)));
    perform app.tell(one.buyer_id, 'refund_returned', jsonb_build_object('refund_id', one.id)) where one.buyer_id is not null;
  end if;
  return after;
end;
$$;
grant execute on function api.update_refund_v1(jsonb, timestamptz) to service_role;

create function api.back_to_take_v1(p_back uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', back.id, 'transfer', transfer.stripe_id, 'cents', back.amount_cents,
    'stripe_id', back.stripe_id, 'refusals', back.refusals)
  from app.transfer_backs back join app.transfers transfer on transfer.id = back.transfer_id where back.id = p_back;
$$;
grant execute on function api.back_to_take_v1(uuid) to service_role;

create function api.back_taken_v1(p_id uuid, p_stripe_id text) returns text
language sql volatile security definer set search_path = '' as $$
  update app.transfer_backs set stripe_id = p_stripe_id where id = p_id and stripe_id is null;
  select 'saved';
$$;
grant execute on function api.back_taken_v1(uuid, text) to service_role;

create or replace function api.stripe_refused_v1(p_what text, p_id uuid) returns int
language plpgsql volatile security definer set search_path = '' as $$
declare
  times int;
begin
  if p_what = 'transfer' then
    update app.transfers set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  elsif p_what = 'withdrawal' then
    update app.withdrawals set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  elsif p_what = 'refund' then
    update app.refunds set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  elsif p_what = 'back' then
    update app.transfer_backs set refusals = refusals + 1 where id = p_id and stripe_id is null returning refusals into times;
  end if;
  return times;
end;
$$;

-- The only door that changes a dispute. It gets facts:
-- {"stripe_id": "dp_...", "intent": "pi_...", "status": "needs_response", "reason": "...", "taken_cents": what the bank holds
-- now, "fee_cents": all fees until now, "answer_by": "..."}. A question of a bank ("warning_...") takes no money.
create function api.update_dispute_v1(p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
  one app.disputes;
  status text := p_facts ->> 'status';
  taken bigint := (p_facts ->> 'taken_cents')::bigint;
  fee bigint := (p_facts ->> 'fee_cents')::bigint;
  after text := case when status = 'lost' then 'lost' when status in ('won', 'warning_closed', 'prevented') then 'won' else 'open' end;
  part bigint;
  tax bigint;
  is_new boolean;
begin
  perform 1 from app.exchanges deal join app.payments on exchange_id = deal.id where intent = p_facts ->> 'intent' for update of deal;
  select * into payment from app.payments where intent = p_facts ->> 'intent' for update;
  if payment.id is null then raise exception 'payment_unknown'; end if;
  insert into app.disputes (payment_id, stripe_id, reason, needs_answer, seen_at)
  values (payment.id, p_facts ->> 'stripe_id', left(coalesce(p_facts ->> 'reason', 'general'), 60), false, p_seen_at - interval '1 second')
  on conflict (stripe_id) do nothing;
  is_new := found;
  select * into one from app.disputes where stripe_id = p_facts ->> 'stripe_id' for update;
  if one.seen_at >= p_seen_at or one.state = 'lost' then return one.state; end if;

  if fee <> one.fee_cents then
    perform app.post_entry('stripe_cost', 'dispute ' || one.id || ' ' || fee, jsonb_build_array(
      jsonb_build_object('account', 'company_costs', 'cents', fee - one.fee_cents),
      jsonb_build_object('account', 'stripe_balance', 'cents', one.fee_cents - fee)));
  end if;
  if taken > 0 and one.booked_cents = 0 then
    perform app.post_entry('dispute', one.id::text, jsonb_build_array(
      jsonb_build_object('account', 'stripe_balance', 'cents', -taken),
      jsonb_build_object('account', 'disputed', 'cents', taken)));
    one.booked_cents := taken;
  elsif taken = 0 and one.booked_cents > 0 and after = 'won' then
    perform app.post_entry('dispute_won', one.id::text, jsonb_build_array(
      jsonb_build_object('account', 'stripe_balance', 'cents', one.booked_cents),
      jsonb_build_object('account', 'disputed', 'cents', -one.booked_cents)));
    one.booked_cents := 0;
  end if;
  if after = 'lost' and one.booked_cents > 0 then
    -- The whole payment: each part as it was paid. Only a part of it: the same share of everything.
    part := least(
      payment.item_cents - (select coalesce(sum(part_cents), 0) from app.taken_parts where payment_id = payment.id),
      one.booked_cents * payment.item_cents / payment.total_cents);
    tax := least(
      payment.tax_cents - (select coalesce(sum(tax_cents), 0) from app.refunds where payment_id = payment.id),
      one.booked_cents * payment.tax_cents / payment.total_cents);
    perform app.post_entry('dispute_lost', one.id::text, app.real_lines(jsonb_build_array(
      jsonb_build_object('account', 'disputed', 'cents', -one.booked_cents),
      jsonb_build_object('account', 'sales_tax', 'cents', tax),
      jsonb_build_object('account', 'company_fees', 'cents', one.booked_cents - part - tax)
    ) || app.take_from_seller(payment, part, null, one.id)));
    one.booked_cents := 0;
  end if;
  update app.disputes set state = after, reason = left(coalesce(p_facts ->> 'reason', 'general'), 60),
    needs_answer = status in ('needs_response', 'warning_needs_response'), answer_by = (p_facts ->> 'answer_by')::timestamptz,
    booked_cents = one.booked_cents, fee_cents = fee, seen_at = p_seen_at,
    ended_at = case when after <> 'open' then coalesce(ended_at, now()) end
  where id = one.id;
  if payment.seller_id is not null then
    if is_new and after = 'open' then
      perform app.tell(payment.seller_id, 'dispute_new', jsonb_build_object('payment_id', payment.id));
    elsif after = 'won' and one.state = 'open' and not is_new then
      perform app.tell(payment.seller_id, 'dispute_won', jsonb_build_object('payment_id', payment.id));
    end if;
  end if;
  perform app.collect_open_parts(taken_part.owner_id) from app.taken_parts taken_part where taken_part.dispute_id = one.id;
  return after;
end;
$$;
grant execute on function api.update_dispute_v1(jsonb, timestamptz) to service_role;

-- The comparison with Stripe ------------------------------------------------------------------------------------------------------

-- One line for each place where our books and Stripe did not say the same. ended_at: a person found the reason.
create table app.differences (
  id bigint primary key generated always as identity,
  place text not null,
  ours_cents bigint not null,
  stripe_cents bigint not null,
  times int not null default 1,
  since timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  ended_at timestamptz
);
alter table app.differences enable row level security;
create unique index differences_open on app.differences (place) where ended_at is null;

-- What must be at Stripe now: our books, and the work that we booked and Stripe did not do yet.
-- "platform" is the balance of BARTR, and "acct_..." the balance of one seller.
create function api.expected_v1(p_place text) returns bigint
language sql stable security definer set search_path = '' as $$
  with costs as (
    select cost.amount_cents, one.account from app.costs_taken cost join app.withdrawals one on one.id = cost.withdrawal_id
    where cost.stripe_id is null and one.state <> 'returned'
  ), backs as (
    select back.amount_cents, transfer.account from app.transfer_backs back join app.transfers transfer on transfer.id = back.transfer_id
    where back.stripe_id is null
  ), gifts as (
    select amount_cents, account from app.transfers where withdrawal_id is not null and stripe_id is null
  )
  select case when p_place = 'platform' then
    app.balance_of('stripe_balance')
    + (select coalesce(sum(total_cents), 0) from app.refunds where stripe_id is null)
    - (select coalesce(sum(amount_cents), 0) from costs) - (select coalesce(sum(amount_cents), 0) from backs)
    + (select coalesce(sum(amount_cents), 0) from gifts)
  else
    (select coalesce(sum(-app.balance_of('student_available', owner)), 0)
      from (select distinct owner_id from app.transfers where account = p_place) as sellers (owner))
    + (select coalesce(sum(amount_cents), 0) from costs where account = p_place)
    + (select coalesce(sum(amount_cents), 0) from backs where account = p_place)
    - (select coalesce(sum(amount_cents), 0) from gifts where account = p_place)
    + (select coalesce(sum(total_cents - cost_cents), 0) from app.withdrawals where account = p_place and state = 'waiting' and stripe_id is null)
  end::bigint;
$$;
grant execute on function api.expected_v1(text) to service_role;

create function api.compared_v1(p_place text, p_ours_cents bigint, p_stripe_cents bigint) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_ours_cents = p_stripe_cents then
    update app.differences set ended_at = now() where place = p_place and ended_at is null;
    return 'same';
  end if;
  insert into app.differences (place, ours_cents, stripe_cents) values (p_place, p_ours_cents, p_stripe_cents)
  on conflict (place) where ended_at is null do update set ours_cents = excluded.ours_cents, stripe_cents = excluded.stripe_cents,
    times = app.differences.times + 1, seen_at = now();
  return 'differs';
end;
$$;
grant execute on function api.compared_v1(text, bigint, bigint) to service_role;

-- Everything in the money that waits for a person. Empty is good. Look at it every day: docs/engineering/payments-runbook.md.
create function app.needs_person() returns table (what text, about text, since timestamptz, until timestamptz)
language sql stable set search_path = '' as $$
  select 'dispute', 'D-' || exchange.number || ' ' || one.stripe_id || ' ' || one.reason, one.created_at, one.answer_by
  from app.disputes one join app.payments payment on payment.id = one.payment_id join app.exchanges exchange on exchange.id = payment.exchange_id
  where one.state = 'open' and one.needs_answer
  union all
  select case when one.state = 'returned' then 'refund_returned' else 'refund_slow' end,
    'D-' || exchange.number || ' ' || one.id || coalesce(' ' || one.why, ''), one.created_at, null
  from app.refunds one join app.payments payment on payment.id = one.payment_id join app.exchanges exchange on exchange.id = payment.exchange_id
  where one.state = 'returned' or (one.state in ('waiting', 'sent') and one.created_at < now() - interval '3 days')
  union all
  select 'difference', format('%s: ours %s, Stripe %s', place, ours_cents, stripe_cents), since, null
  from app.differences where ended_at is null and times > 1
  union all
  select 'job', format('%s %s: %s', kind, id, last_problem), created_at, null from app.jobs where state = 'needs_person'
  union all
  select 'ledger', problem || ' ' || about, null, null from app.ledger_problems()
  union all
  select 'reserve', level, null, null from app.reserve_status()
  where level <> 'green' and exists (select 1 from app.feature_flags where name = 'paid_deals' and is_on)
  union all
  select 'old_debt', coalesce(student.username, part.owner_id::text) || ' ' || sum(part.open_cents), min(part.created_at), null
  from app.taken_parts part left join app.students student on student.id = part.owner_id
  where part.open_cents > 0 group by part.owner_id, student.username having min(part.created_at) < now() - interval '120 days'
  union all
  select 'old_money', coalesce(username, owner_id::text) || ' ' || cents, since, null from app.old_money();
$$;

-- Older functions that learn something new -----------------------------------------------------------------------------------------

-- New: while a bank decides, this payment is not ready.
create or replace function app.earnings_of(p_student uuid) returns table (ready_cents bigint, soon_cents bigint)
language sql stable set search_path = '' as $$
  select greatest(available - coming - waiting, 0), payable + coming + least(waiting, available - coming)
  from (
    select -app.balance_of('student_available', p_student) as available, -app.balance_of('student_payable', p_student) as payable, (
      select coalesce(sum(amount_cents), 0)::bigint from app.transfers
      where owner_id = p_student and (ready_at > now() or (stripe_id is null and withdrawal_id is not null))
    ) as coming, (
      select coalesce(sum(amount_cents - back_cents), 0)::bigint from app.transfers transfer
      where owner_id = p_student and ready_at <= now()
        and exists (select 1 from app.disputes where payment_id = transfer.payment_id and state = 'open')
    ) as waiting
  ) as sums;
$$;

-- New: an open amount of the seller is paid first, a refunded part is never sent, and a dispute stops its payment.
create or replace function app.plan_transfers() returns void
language plpgsql volatile set search_path = '' as $$
declare
  one record;
  rest bigint;
  used bigint;
  transfer uuid;
begin
  for one in
    select payment.id, payment.seller_id, account.stripe_account_id as account
    from app.payments payment
    join app.exchanges exchange on exchange.id = payment.exchange_id
    join app.payout_accounts account on account.student_id = payment.seller_id
    where payment.state = 'charged' and payment.charge is not null and payment.kept_cents < payment.item_cents
      and exchange.ended_at < now() - make_interval(hours => app.most('report_hours'))
      and not exists (select 1 from app.transfers where payment_id = payment.id)
      and not exists (select 1 from app.disputes where payment_id = payment.id and state = 'open')
      and (app.open_case(exchange.id)).id is null
      and (select can_send from app.earning_status(payment.seller_id))
    order by exchange.ended_at limit 100
  loop
    select item_cents - kept_cents into rest from app.payments where id = one.id for update;
    continue when rest = 0 or exists (select 1 from app.transfers where payment_id = one.id);
    used := least(rest, app.balance_of('student_debt', one.seller_id));
    if used > 0 then
      perform app.post_entry('debt_paid', one.id::text, jsonb_build_array(
        jsonb_build_object('account', 'student_debt', 'owner', one.seller_id, 'cents', -used),
        jsonb_build_object('account', 'student_payable', 'owner', one.seller_id, 'cents', used)));
      update app.payments set kept_cents = kept_cents + used where id = one.id;
      perform app.pay_open_parts(one.seller_id, used);
    end if;
    continue when rest = used;
    insert into app.transfers (student_id, owner_id, account, payment_id, amount_cents)
    values (one.seller_id, one.seller_id, one.account, one.id, rest - used) returning id into transfer;
    perform app.add_job('send_money', transfer::text, jsonb_build_object('transfer', transfer));
  end loop;
  -- Money that was on its way when the refund was decided has arrived now.
  perform app.collect_open_parts(owner_id) from (
    select owner_id from app.ledger_balances where account = 'student_debt' and balance_cents > 0 order by owner_id
  ) as sellers;
end;
$$;

create or replace function app.withdrawal_stop(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when not status.can_withdraw then 'withdrawals_paused'
    when student.paused_why is not null then 'account_paused'
    when app.balance_of('student_debt', p_student) > 0 then 'debt_open'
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

create or replace function app.money_lines(p_me uuid) returns table (line jsonb, moment timestamptz)
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', payment.id, 'kind', case when payment.seller_id is not distinct from p_me then 'sold' else 'bought' end,
    'state', case
      when payment.state <> 'charged' then 'held'
      when payment.buyer_id is not distinct from p_me then 'paid'
      when exists (select 1 from app.disputes where payment_id = payment.id and state = 'open') then 'dispute'
      when transfer.id is null and payment.kept_cents = payment.item_cents then case when exists (
        select 1 from app.taken_parts where payment_id = payment.id) then 'returned' else 'ready' end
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
    'case_id', case when app.reads_case(report, p_me) then report.id end,
    'dispute', (
      select jsonb_build_object('since', created_at, 'is_answered', not needs_answer) from app.disputes
      where payment_id = payment.id and state = 'open' and payment.seller_id is not distinct from p_me order by created_at desc limit 1
    )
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
  from app.withdrawals where student_id = p_me
  union all
  select jsonb_build_object(
    'id', one.id, 'kind', 'refund', 'state', case one.state when 'waiting' then 'sending' when 'sent' then 'sending' else one.state end,
    'cents', one.total_cents, 'title', item.title, 'photo', app.photos_of(item.id) #> '{0,id}', 'number', exchange.number,
    'exchange_id', exchange.id, 'name', app.person(payment.seller_id) ->> 'preferred_name', 'words', one.words,
    'began_at', one.created_at, 'sent_at', one.sent_at, 'ended_at', one.ended_at
  ), one.created_at
  from app.refunds one join app.payments payment on payment.id = one.payment_id join app.exchanges exchange on exchange.id = payment.exchange_id
  join app.offers offer on offer.id = exchange.offer_id join app.items item on item.id = offer.item_id
  where one.buyer_id = p_me
  union all
  select jsonb_build_object(
    'id', part.id, 'kind', 'back', 'state', case when part.open_cents > 0 then 'open' else 'done' end,
    'cents', -part.part_cents, 'open_cents', part.open_cents, 'title', item.title, 'photo', app.photos_of(item.id) #> '{0,id}',
    'number', exchange.number, 'exchange_id', exchange.id, 'name', app.person(payment.buyer_id) ->> 'preferred_name',
    'why', case when part.refund_id is null then 'dispute' else 'refund' end, 'words', refund.words, 'began_at', part.created_at
  ), part.created_at
  from app.taken_parts part join app.payments payment on payment.id = part.payment_id join app.exchanges exchange on exchange.id = payment.exchange_id
  join app.offers offer on offer.id = exchange.offer_id join app.items item on item.id = offer.item_id
  left join app.refunds refund on refund.id = part.refund_id
  where part.student_id = p_me;
$$;

create or replace function api.my_money_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'ready_cents', sums.ready_cents, 'soon_cents', sums.soon_cents,
    'holds_cents', (select coalesce(sum(total_cents), 0) from app.payments where buyer_id = me.id and state in ('held', 'taking')),
    'cost_cents', app.withdrawal_cost(sums.ready_cents), 'setup', (select state from app.earning_status(me.id)),
    'stop', app.withdrawal_stop(me.id), 'debt_cents', app.balance_of('student_debt', me.id),
    'withdrawal_id', (select id from app.withdrawals where student_id = me.id and state in ('waiting', 'sent')),
    'lines', (
      select coalesce(jsonb_agg(line order by moment desc), '[]')
      from (select * from app.money_lines(me.id) order by moment desc limit 200) as newest
    )
  )
  from (select app.member() as id) as me cross join lateral app.earnings_of(me.id) as sums;
$$;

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
    'refunds', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'amount_cents', total_cents, 'state', state, 'reason', words, 'created_at', created_at
      ) order by created_at desc), '[]') from app.refunds where buyer_id = me.id
    ),
    'parts_i_gave_back', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'amount_cents', part_cents, 'open_cents', open_cents, 'created_at', created_at
      ) order by created_at desc), '[]') from app.taken_parts where student_id = me.id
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
    or exists (select 1 from app.withdrawals where owner_id = student.id and state in ('waiting', 'sent'))
    or exists (select 1 from app.refunds where buyer_id = student.id and state in ('waiting', 'sent')) then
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
  -- A bank can send a refund back until 30 days later, and some messages of Stripe are lost.
  perform app.add_job('read_refund', id || ' ' || extract(epoch from seen_at), jsonb_build_object('refund', stripe_id))
  from app.refunds where state in ('sent', 'done') and seen_at < now() - interval '1 day' and sent_at > now() - interval '60 days';
  perform app.add_job('read_dispute', id || ' ' || extract(epoch from seen_at), jsonb_build_object('dispute', stripe_id))
  from app.disputes where (state = 'open' or booked_cents > 0) and seen_at < now() - interval '1 day';
  -- Once a day, and again an hour after a difference: money that moved at this moment is no difference then.
  perform app.add_job('compare', place || ' ' || current_date, jsonb_build_object('place', place)) from (
    select 'platform' where exists (select 1 from app.payments where state = 'charged')
    union select account from app.transfers transfer where sent_at > now() - interval '30 days' or app.balance_of('student_available', owner_id) <> 0
  ) as places (place);
  perform app.add_job('compare', place || ' ' || date_trunc('hour', now()), jsonb_build_object('place', place))
  from app.differences where ended_at is null and times = 1 and seen_at < now() - interval '1 hour';
  perform app.add_job('daily', current_date::text, '{}');
end;
$$;

create or replace function api.record_stripe_event_v1(p_id text, p_type text, p_object_id text, p_created_at timestamptz, p_livemode boolean)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into app.stripe_events (id, type, object_id, created_at, livemode)
  values (p_id, p_type, p_object_id, p_created_at, p_livemode) on conflict (id) do nothing;
  if not found then return false; end if;
  if p_type like 'payment\_intent.%' then
    perform app.add_job('read_payment', p_id, jsonb_build_object('intent', p_object_id));
  elsif p_type like 'refund.%' then
    perform app.add_job('read_refund', p_id, jsonb_build_object('refund', p_object_id));
  elsif p_type like 'charge.dispute.%' then
    perform app.add_job('read_dispute', p_id, jsonb_build_object('dispute', p_object_id));
  end if;
  return true;
end;
$$;
