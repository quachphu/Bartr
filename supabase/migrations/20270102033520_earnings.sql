-- Who can earn money. Figma F5 and section 15. Rules: docs/engineering/seller-accounts.md.
--
-- Stripe checks the person. We keep only what Stripe answered, never a birthday, an SSN or a bank account.
-- One function decides: app.earning_status. Nobody else reads the facts.

create table app.payout_accounts (
  id uuid primary key default gen_random_uuid(),
  -- Empty after the student left BARTR. The account at Stripe still exists then.
  student_id uuid unique references app.students (id) on delete set null,
  stripe_account_id text unique check (stripe_account_id like 'acct\_%'),
  -- Stripe never lets us change this. So we save it, in case new accounts are different one day.
  dashboard text not null default 'express' check (dashboard in ('express')),
  -- What we sent with the first attempt. Every new attempt sends exactly the same, until the account exists.
  first_details jsonb,
  transfers text not null default 'restricted'
    check (transfers in ('active', 'pending', 'rejected', 'restricted', 'unsupported')),
  payouts text not null default 'restricted'
    check (payouts in ('active', 'pending', 'rejected', 'restricted', 'unsupported')),
  waits_for_student boolean not null default true,
  waits_for_stripe boolean not null default false,
  is_closed boolean not null default false,
  -- Only the kind of each open question, so the app can name it. Never an answer.
  asks text[] not null default '{}' check (asks <@ array[
    'name', 'birthday', 'tax_number', 'address', 'contact', 'bank', 'photo_id', 'terms', 'other'
  ]),
  deadline timestamptz,
  -- When we asked Stripe. An older answer never replaces a newer one.
  seen_at timestamptz,
  first_ready_at timestamptz,
  -- Since when only Stripe has something to do.
  checking_at timestamptz,
  created_at timestamptz not null default now(),
  check ((stripe_account_id is null) = (first_details is not null))
);
alter table app.payout_accounts enable row level security;
create policy own_row on app.payout_accounts for select to authenticated using (student_id = (select auth.uid()));
comment on table app.payout_accounts is 'What Stripe answered about a seller. "Ready" is not a check of the identity by BARTR.';

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available'
));

create function app.earning_state(p_account app.payout_accounts) returns text
language sql immutable set search_path = '' as $$
  select case
    when p_account.stripe_account_id is null then 'not_started'
    when p_account.is_closed or 'rejected' in (p_account.transfers, p_account.payouts)
      or 'unsupported' in (p_account.transfers, p_account.payouts) then 'not_available'
    when p_account.transfers = 'active' and p_account.payouts = 'active' then case
      when not p_account.waits_for_student then 'ready'
      when p_account.first_ready_at is null then 'not_finished'
      else 'action_needed' end
    when p_account.first_ready_at is not null then 'paused'
    when p_account.waits_for_student then 'not_finished'
    when p_account.waits_for_stripe or 'pending' in (p_account.transfers, p_account.payouts) then 'checking'
    else 'paused'
  end;
$$;

-- start: publish to sell or lend, accept a paid offer. finish: the handoff of an accepted exchange.
-- send: the money of a finished exchange. The answer may be old: `seen_at` says from when it is.
create function app.earning_status(p_student uuid)
returns table (state text, can_start boolean, can_finish boolean, can_send boolean, can_withdraw boolean, seen_at timestamptz)
language sql stable set search_path = '' as $$
  select coalesce(app.earning_state(account), 'not_started'),
    coalesce(app.earning_state(account) = 'ready', false),
    coalesce(account.transfers = 'active' and account.payouts = 'active' and not account.is_closed, false),
    coalesce(account.transfers = 'active' and not account.is_closed, false),
    coalesce(account.payouts = 'active' and not account.is_closed, false),
    account.seen_at
  from (select p_student as id) as one left join app.payout_accounts account on account.student_id = one.id;
$$;

-- Doors for our own server functions ---------------------------------------------------------------------

-- The details for Stripe, or the account that exists already. Who began can finish when the switch is off.
create function api.begin_earnings_v1(p_student uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  account app.payout_accounts;
  student app.students;
begin
  select * into student from app.students where id = p_student and promises_at is not null for update;
  if student.id is null then raise exception 'not_joined'; end if;
  select * into account from app.payout_accounts where student_id = student.id;
  if account.stripe_account_id is null then
    if student.paused_why is not null then raise exception 'account_paused'; end if;
    if not exists (select 1 from app.feature_flags where name = 'new_sellers' and is_on) then
      raise exception 'earnings_closed';
    end if;
    insert into app.payout_accounts as old (student_id, first_details)
    values (student.id, jsonb_build_object(
      'email', (select email from auth.users where id = student.id),
      'first_name', student.first_name, 'last_name', student.last_name
    ))
    on conflict (student_id) do update set first_details = old.first_details
    returning * into account;
  end if;
  return jsonb_build_object('account', account.stripe_account_id) || coalesce(account.first_details, '{}');
end;
$$;
grant execute on function api.begin_earnings_v1(uuid) to service_role;

-- Returns the account that is saved, also when another request was first.
create function api.save_payout_account_v1(p_student uuid, p_account text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  saved text;
begin
  update app.payout_accounts set stripe_account_id = p_account, first_details = null
  where student_id = p_student and stripe_account_id is null;
  select stripe_account_id into saved from app.payout_accounts where student_id = p_student;
  return saved;
end;
$$;
grant execute on function api.save_payout_account_v1(uuid, text) to service_role;

-- Returns the state now. Empty for an account that is not ours.
create function api.update_payout_account_v1(p_account text, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  account app.payout_accounts;
  before text;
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
    asks = array(select jsonb_array_elements_text(p_facts -> 'asks')), seen_at = p_seen_at
  where id = account.id returning * into account;
  after := app.earning_state(account);
  update app.payout_accounts set
    first_ready_at = case when after = 'ready' then coalesce(first_ready_at, now()) else first_ready_at end,
    checking_at = case when after = 'checking' then coalesce(checking_at, now()) end
  where id = account.id;
  if after <> before and after in ('ready', 'action_needed', 'paused', 'not_available') then
    perform app.tell(account.student_id, 'earnings_' || after, '{}');
  end if;
  return after;
end;
$$;
grant execute on function api.update_payout_account_v1(text, jsonb, timestamptz) to service_role;

-- The account whose state the student asks for. Empty when there is none.
create function api.payout_account_v1(p_student uuid) returns text
language sql stable security definer set search_path = '' as $$
  select stripe_account_id from app.payout_accounts where student_id = p_student;
$$;
grant execute on function api.payout_account_v1(uuid) to service_role;

-- Door for the phone ---------------------------------------------------------------------------------------

create function api.my_earnings_setup_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'state', status.state, 'asks', coalesce(account.asks, '{}'), 'deadline', account.deadline,
    'checking_at', account.checking_at
  )
  from (select app.member() as id) as me
  cross join lateral app.earning_status(me.id) as status
  left join app.payout_accounts account on account.student_id = me.id;
$$;
grant execute on function api.my_earnings_setup_v1() to authenticated;
