-- Damage, a missing item, what a person decides, and a card hold that ends before the decision.
-- Figma 10.27, 10.28, 10.34, 10.48 to 10.52, 11.15, 11.16, 11.20, 11.32 to 11.34. Rules: docs/engineering/borrowing-rules.md.
--
-- 1. Only `app.settle_loan` decides an amount: both students agree, or a person of our team decides. It is never above the value.
-- 2. `app.collect` takes exactly what was decided, and nothing else. No other function takes a part of a hold.
-- 3. A hold that ends without a decision is released. Time alone never takes money.
-- 4. BARTR does not pay for a borrower. The lender gets an amount only after the borrower's card paid it.

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available',
  'buy_offer', 'sale_accepted', 'payment_held', 'payment_needed',
  'withdrawal_paid', 'withdrawal_returned', 'bank_changed', 'money_waiting',
  'refund_started', 'refund_returned', 'part_taken', 'dispute_new', 'dispute_won',
  'loan_request', 'loan_days', 'loan_started', 'return_soon', 'loan_overdue', 'item_returned', 'loan_inspect', 'loan_done',
  'damage_reported', 'loan_broken', 'loan_lost', 'loan_missing', 'loan_decided', 'review_asked', 'new_hold', 'hold_ended',
  'charge_planned', 'amount_open', 'amount_paid'
));
alter table app.jobs drop constraint jobs_kind_check;
alter table app.jobs add constraint jobs_kind_check check (kind in (
  'read_seller', 'read_payment', 'take_payment', 'release_payment',
  'send_money', 'send_withdrawal', 'read_withdrawal', 'daily',
  'send_refund', 'read_refund', 'take_back', 'read_dispute', 'compare',
  'forget_payer',
  'take_part', 'try_hold', 'charge_later', 'forget_card'
));
alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days',
  'letters_per_day', 'letters_per_sender', 'campus_requests_per_day',
  'applications_per_day', 'applications_per_sender',
  'pay_hours', 'sale_meet_days', 'known_after', 'least_cents', 'deal_cents_new', 'deal_cents', 'month_cents_new', 'month_cents',
  'report_hours', 'bank_wait_hours',
  'loans_new', 'loans', 'loan_value_cents', 'loan_days_ahead', 'return_hour', 'inspect_hours', 'hold_hours',
  'loan_answer_hours', 'missing_hours', 'loan_review_days', 'object_hours', 'again_days'
));
-- The owner set these on the day of docs/engineering/borrowing-rules.md.
insert into app.limits (name, most) values ('loan_answer_hours', 24), ('missing_hours', 24), ('loan_review_days', 3),
  ('object_hours', 48), ('again_days', 3);

-- A case about a loan. stain, small_damage, serious_damage: from the lender. lost, stolen, broken: from the borrower.
-- missing: opened by itself. "broken" only tells the lender early. Every other one stops the loan until it is decided.
alter table app.cases drop constraint cases_kind_check;
alter table app.cases add constraint cases_kind_check check (kind in ('report', 'problem', 'image', 'help', 'data', 'review', 'contact', 'loan'));
alter table app.cases drop constraint cases_check3;
alter table app.cases add constraint cases_has_words check (kind in ('report', 'problem', 'loan') or words <> '');
alter table app.cases drop constraint cases_reason_fits_kind;
alter table app.cases add constraint cases_reason_fits_kind check (case kind
  when 'report' then reason in ('stolen', 'pay_outside', 'disrespectful', 'not_allowed')
  when 'problem' then reason in ('not_as_described', 'no_show', 'damaged', 'unsafe', 'other')
  when 'image' then reason = 'image'
  when 'help' then reason in ('exchange', 'account', 'app', 'other')
  when 'data' then reason in ('full_name', 'school_email', 'exchange_record', 'review', 'copy', 'other')
  when 'review' then reason = 'paused'
  when 'contact' then reason in (
    'exchange', 'account', 'safety', 'privacy', 'accessibility', 'security', 'legal', 'press', 'partnership', 'other'
  )
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
  when 'loan' then reason in ('stain', 'small_damage', 'serious_damage', 'missing', 'lost', 'stolen', 'broken')
end);
alter table app.cases add column asked_cents bigint check (asked_cents > 0);
create unique index cases_one_claim on app.cases (exchange_id) where kind = 'loan' and reason <> 'broken' and closed_at is null;

create table app.loan_decisions (
  id bigint primary key generated always as identity,
  exchange_id uuid not null references app.loans (exchange_id),
  -- Of the value of the item. 0: nothing is taken.
  decided_cents bigint not null check (decided_cents >= 0),
  words text not null check (length(words) between 1 and 1000),
  -- The borrower agreed with the lender. Otherwise a person of our team decided.
  by_both boolean not null,
  decided_at timestamptz not null default now(),
  review_until timestamptz not null
);
create index loan_decisions_exchange on app.loan_decisions (exchange_id, id desc);
alter table app.loan_decisions enable row level security;

-- Each student can ask once that another person looks at it.
create table app.loan_reviews (
  exchange_id uuid not null references app.loans (exchange_id),
  student_id uuid not null references app.students (id) on delete cascade,
  words text not null default '' check (length(words) <= 2000),
  asked_at timestamptz not null default now(),
  -- Empty until the next decision.
  decision_id bigint references app.loan_decisions (id),
  primary key (exchange_id, student_id)
);
create index loan_reviews_student on app.loan_reviews (student_id);
create index loan_reviews_decision on app.loan_reviews (decision_id);
alter table app.loan_reviews enable row level security;

alter table app.loans add column new_hold_at timestamptz;
alter table app.loans add column hold_tried_at timestamptz;
alter table app.loans add column hold_ended_at timestamptz;

-- later: a decided amount that the saved card pays after the hold ended. open: this card refused two times.
alter table app.payments drop constraint payments_kind_check;
alter table app.payments add constraint payments_kind_check check (kind in ('price', 'hold', 'later'));
alter table app.payments drop constraint payments_state_check;
alter table app.payments add constraint payments_state_check
  check (state in ('waiting', 'held', 'taking', 'charged', 'releasing', 'released', 'ended', 'open') and (state <> 'open' or kind = 'later'));
alter table app.payments add column refusals int not null default 0 check (refusals between 0 and 2);
create index payments_later on app.payments (pay_until) where kind = 'later' and state = 'waiting';
create index payments_open on app.payments (buyer_id) where state = 'open';

-- Small questions -------------------------------------------------------------------------------------------------------------------
create function app.claim_of(p_exchange uuid) returns app.cases
language sql stable set search_path = '' as $$
  select * from app.cases where exchange_id = p_exchange and kind = 'loan' and reason <> 'broken' and closed_at is null;
$$;

create function app.decision_of(p_exchange uuid) returns app.loan_decisions
language sql stable set search_path = '' as $$
  select * from app.loan_decisions where exchange_id = p_exchange order by id desc limit 1;
$$;

create function app.is_reviewed(p_exchange uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from app.loan_reviews where exchange_id = p_exchange and decision_id is null);
$$;

create function app.close_loan_cases(p_exchange uuid, p_action boolean, p_outcome text) returns void
language sql volatile set search_path = '' as $$
  update app.cases set closed_at = now(), took_action = p_action, outcome = p_outcome
  where exchange_id = p_exchange and kind = 'loan' and closed_at is null;
$$;

-- An open amount stops buying and borrowing. Everything else still works.
create or replace function app.borrow_stop(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when exists (select 1 from app.payments where buyer_id = p_student and state = 'open') then 'amount_open'
    when bool_or(app.is_overdue(loan)) then 'return_first'
    when count(*) >= app.most('loans' || case when (
      select count(*) from app.exchanges where state = 'done' and p_student in (owner_id, asker_id)
    ) >= app.most('known_after') then '' else '_new' end) then 'one_loan' end
  from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
  where loan.borrower_id = p_student and exchange.state = 'open';
$$;

create or replace function app.new_offer(p_me uuid, p_key uuid, p_item uuid, p_kind text, p_message text, p_days text[], p_first date default null, p_last date default null) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
  new_id uuid;
  stop text;
begin
  select id into new_id from app.offers where asker_id = p_me and request_key = p_key;
  if new_id is not null then return new_id; end if;
  if exists (select 1 from app.items where id = p_item and owner_id = p_me) then raise exception 'own_item'; end if;
  item := app.visible_item(p_me, p_item);
  if p_kind = 'swap' and item.swap_kinds is null then raise exception 'not_for_swap'; end if;
  if p_kind = 'gift' and item.gift_days is null then raise exception 'not_for_free'; end if;
  if p_kind = 'sale' and item.price_cents is null then raise exception 'not_for_sale'; end if;
  if p_kind = 'loan' then
    if item.lend_cents is null then raise exception 'not_to_borrow'; end if;
    stop := app.borrow_stop(p_me);
    if stop is not null then raise exception '%', stop; end if;
    perform app.check_days(item, p_first, p_last);
  end if;
  if p_kind = 'sale' and app.borrow_stop(p_me) = 'amount_open' then raise exception 'amount_open'; end if;
  if length(p_message) > 500 then raise exception 'message_too_long'; end if;

  -- The lock makes a second request of the same student wait, so the count is right.
  perform 1 from app.students where id = p_me for update;
  if (select count(*) from app.offers where asker_id = p_me and created_at > now() - interval '1 day')
    >= app.most('offers_per_day') then
    raise exception 'too_many_offers';
  end if;
  update app.offers set state = 'too_late' where item_id = p_item and asker_id = p_me and state = 'waiting' and answer_by < now();
  begin
    insert into app.offers (campus_id, kind, item_id, owner_id, asker_id, request_key, message, meet_days, answer_by, price_cents, fee_cents,
      value_cents, first_day, last_day)
    values (item.campus_id, p_kind, p_item, item.owner_id, p_me, p_key, btrim(coalesce(p_message, '')),
      coalesce(p_days, '{}'), case when p_kind <> 'gift' then least(now() + make_interval(hours => app.most('answer_hours')),
        -- Not later than noon of the first day.
        case when p_kind = 'loan' then app.moment_of(item.campus_id, p_first, 12) end) end,
      case p_kind when 'sale' then item.price_cents when 'loan' then item.lend_cents end,
      case p_kind when 'sale' then app.fee_of(item.price_cents) when 'loan' then app.loan_fee() end,
      case when p_kind = 'loan' then item.value_cents end, p_first, p_last)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'already_asked';
  end;
  perform app.tell(item.owner_id, case p_kind when 'swap' then 'swap_offer' when 'sale' then 'buy_offer' when 'loan' then 'loan_request' else 'gift_request' end,
    jsonb_build_object('item_id', p_item, 'offer_id', new_id), p_me);
  return new_id;
end;
$$;

-- The cases ------------------------------------------------------------------------------------------------------------------------------
create or replace function app.reads_case(p_case app.cases, p_student uuid) returns boolean
language sql immutable set search_path = '' as $$
  select p_case.from_id = p_student
    or (p_case.kind in ('problem', 'loan') and p_case.reason <> 'unsafe' and p_case.about_id = p_student);
$$;

create or replace function app.new_case(p_key uuid, p_case jsonb) returns app.cases
language plpgsql volatile set search_path = '' as $$
declare
  me uuid := auth.uid();
  one app.cases;
begin
  select * into one from app.cases where request_key = p_key and from_id is not distinct from me;
  if one.id is not null then return one; end if;
  if p_case ->> 'kind' = 'contact' then
    -- One at a time, so two letters cannot both be the last one that is allowed.
    perform pg_advisory_xact_lock(hashtext('app.letters'));
    if (
      select count(*) >= app.most('letters_per_day')
        or count(*) filter (where contact = p_case ->> 'contact') >= app.most('letters_per_sender')
      from app.cases where kind = 'contact' and created_at > now() - interval '1 day'
    ) then
      raise exception 'too_many_cases';
    end if;
  -- A private image is never refused because of a number.
  elsif p_case ->> 'kind' <> 'image' then
    if me is not null then perform 1 from app.students where id = me for update; end if;
    if (
      select count(*) from app.cases where from_id is not distinct from me and kind not in ('image', 'contact')
        and created_at > now() - interval '1 day'
    ) >= app.most(case when me is null then 'guest_reports_per_day' else 'cases_per_day' end) then
      raise exception 'too_many_cases';
    end if;
  end if;
  insert into app.cases (
    request_key, kind, from_id, campus_id, about_id, item_id, chat_id, exchange_id, reason, words, contact,
    signature, may_be_minor, asked_cents
  ) values (
    p_key, p_case ->> 'kind', me, (p_case ->> 'campus_id')::uuid, (p_case ->> 'about_id')::uuid,
    (p_case ->> 'item_id')::uuid, (p_case ->> 'chat_id')::uuid, (p_case ->> 'exchange_id')::uuid,
    p_case ->> 'reason', btrim(coalesce(p_case ->> 'words', ''), E' \n\r\t'), btrim(p_case ->> 'contact'),
    btrim(p_case ->> 'signature'), coalesce((p_case ->> 'may_be_minor')::boolean, false), (p_case ->> 'asked_cents')::bigint
  ) returning * into one;
  return one;
exception when check_violation or not_null_violation then
  raise exception 'case_invalid';
end;
$$;

create or replace function app.case_json(p_case app.cases, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_case.id, 'number', app.case_number(p_case), 'kind', p_case.kind, 'reason', p_case.reason,
    'words', p_case.words, 'is_mine', p_case.from_id is not distinct from p_me,
    'state', case when p_case.closed_at is null then 'open' else 'closed' end,
    'created_at', p_case.created_at, 'exchange_id', p_case.exchange_id,
    'item', (select app.card(item) from app.items item where item.id = p_case.item_id),
    'other', case when p_case.kind in ('problem', 'loan') then
      app.person(case when p_case.from_id = p_me then p_case.about_id else p_case.from_id end)
    end,
    'asks_other', p_case.kind in ('problem', 'loan') and p_case.reason not in ('unsafe', 'broken'),
    'asked_cents', p_case.asked_cents,
    'answer_by', p_case.created_at + make_interval(hours => app.most(case p_case.kind when 'loan' then 'loan_answer_hours' else 'case_answer_hours' end)),
    'can_answer', p_case.kind in ('problem', 'loan') and p_case.reason <> 'broken' and p_case.about_id is not distinct from p_me
      and p_case.answered_at is null and p_case.closed_at is null,
    'answer', p_case.answer, 'agrees', p_case.agrees, 'answered_at', p_case.answered_at,
    'closed_at', p_case.closed_at, 'took_action', p_case.took_action, 'outcome', p_case.outcome
  );
$$;

create function api.report_damage_v1(p_key uuid, p_exchange_id uuid, p_kind text, p_cents bigint, p_words text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  loan app.loans;
  is_lender boolean;
  about jsonb;
begin
  select * into loan from app.loans where exchange_id = exchange.id;
  if loan.exchange_id is null then raise exception 'not_found'; end if;
  if exists (select 1 from app.cases where request_key = p_key and from_id = me) then return app.exchange_json(exchange.id, me); end if;
  is_lender := loan.lender_id is not distinct from me;
  if p_kind is null or p_kind <> all (case when is_lender then array['stain', 'small_damage', 'serious_damage'] else array['broken', 'lost', 'stolen'] end) then
    raise exception 'report_invalid';
  end if;
  if exchange.state <> 'open' then raise exception 'loan_complete'; end if;
  if is_lender and loan.returned_at is null then raise exception 'not_returned'; end if;
  if is_lender and loan.inspect_until < now() then raise exception 'too_late'; end if;
  if not is_lender and (loan.picked_up_at is null or loan.returned_at is not null) then raise exception 'report_invalid'; end if;
  if p_cents is not null and (not is_lender or p_cents < 1 or p_cents > loan.value_cents) then raise exception 'amount_invalid'; end if;
  if p_kind <> 'broken' and (app.claim_of(exchange.id)).id is not null then raise exception 'already_reported'; end if;

  perform app.new_case(p_key, jsonb_build_object('kind', 'loan', 'reason', p_kind, 'words', p_words, 'campus_id', exchange.campus_id,
    'about_id', app.other(exchange, me), 'item_id', loan.item_id, 'exchange_id', exchange.id, 'asked_cents', p_cents));
  about := jsonb_build_object('exchange_id', exchange.id, 'item_id', loan.item_id);
  perform app.tell(app.other(exchange, me), case when is_lender then 'damage_reported' when p_kind = 'broken' then 'loan_broken' else 'loan_lost' end, about, me);
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.report_damage_v1(uuid, uuid, text, bigint, text) to authenticated;

-- Deciding ---------------------------------------------------------------------------------------------------------------------------------
-- Brings what the card paid to what was decided. It can run again at any time.
create function app.collect(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
  paid app.payments;
  hold app.payments;
  need bigint;
  back bigint;
begin
  select * into loan from app.loans where exchange_id = p_exchange;
  need := (app.decision_of(p_exchange)).decided_cents;
  -- Stripe works on the last decision at this moment. Its answer calls this function again.
  if need is null or exists (select 1 from app.payments where exchange_id = p_exchange and kind <> 'price' and state = 'taking') then return; end if;
  for paid in select * from app.payments where exchange_id = p_exchange and kind <> 'price' and state = 'charged' order by created_at for update loop
    back := paid.item_cents - (select coalesce(sum(seller_cents), 0) from app.refunds where payment_id = paid.id);
    if back > need then
      perform app.refund_payment(paid, back - need, 0, (app.decision_of(p_exchange)).words);
      back := need;
    end if;
    need := need - back;
  end loop;

  hold := app.hold_of(p_exchange);
  if need > 0 and hold.state = 'held' and hold.capture_before > now() + interval '10 minutes' then
    update app.payments set state = 'taking', item_cents = need, total_cents = need where id = hold.id;
    perform app.add_job('take_part', hold.intent, jsonb_build_object('intent', hold.intent, 'cents', need));
    need := 0;
  end if;
  -- An older plan for another amount ends here, and so does every hold that we do not need.
  if not exists (select 1 from app.payments where exchange_id = p_exchange and kind = 'later' and state in ('waiting', 'open') and item_cents = need) then
    perform app.release_payment(p_exchange);
    if need > 0 then
      insert into app.payments (campus_id, exchange_id, kind, buyer_id, seller_id, item_cents, fee_cents, total_cents, pay_until)
      values (loan.campus_id, p_exchange, 'later', loan.borrower_id, loan.lender_id, need, 0, need, now() + make_interval(hours => app.most('object_hours')));
      perform app.tell(loan.borrower_id, 'charge_planned', jsonb_build_object('exchange_id', p_exchange, 'item_id', loan.item_id));
    end if;
  end if;
end;
$$;

create function app.settle_loan(p_exchange uuid, p_cents bigint, p_words text, p_by_both boolean) returns void
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
  decision bigint;
begin
  select * into loan from app.loans where exchange_id = p_exchange;
  if p_cents is null or p_cents < 0 or p_cents > loan.value_cents then raise exception 'amount_invalid'; end if;
  insert into app.loan_decisions (exchange_id, decided_cents, words, by_both, review_until)
  values (p_exchange, p_cents, p_words, p_by_both, now() + make_interval(days => app.most('loan_review_days'))) returning id into decision;
  update app.loan_reviews set decision_id = decision where exchange_id = p_exchange and decision_id is null;
  if exists (select 1 from app.exchanges where id = p_exchange and state = 'open') then
    perform app.close_loan_cases(p_exchange, p_cents > 0, p_words);
    perform app.finish_exchange(p_exchange);
    -- Who paid the full value of an item that did not come back may keep it.
    update app.items set state = 'exchanged', changed_at = now() where id = loan.item_id and loan.returned_at is null and p_cents = loan.value_cents;
  end if;
  perform app.collect(p_exchange);
  perform app.tell(person, 'loan_decided', jsonb_build_object('exchange_id', p_exchange, 'item_id', loan.item_id))
  from unnest(array[loan.lender_id, loan.borrower_id]) as person;
end;
$$;

-- For a person of our team, in the SQL editor: app.decide_loan(<number of the exchange>, <cents>, '<the reason, for both>').
-- The same function answers a review.
create function app.decide_loan(p_number bigint, p_cents bigint, p_words text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  claim app.cases;
begin
  select * into exchange from app.exchanges where number = p_number for update;
  claim := app.claim_of(exchange.id);
  -- A lower amount is always possible, for example when a lost item was found.
  if claim.id is null and not app.is_reviewed(exchange.id)
    and not coalesce(p_cents < (app.decision_of(exchange.id)).decided_cents, false) then
    raise exception 'nothing_to_decide';
  end if;
  if claim.answered_at is null and claim.created_at > now() - make_interval(hours => app.most('loan_answer_hours')) then
    raise exception 'too_early' using hint = 'The other student has 24 hours to answer.';
  end if;
  perform app.settle_loan(exchange.id, p_cents, p_words, false);
end;
$$;

create or replace function api.answer_case_v1(p_case_id uuid, p_words text, p_agrees boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  one app.cases;
begin
  -- First the exchange and then the case, like everywhere else.
  perform 1 from app.exchanges where id = (select exchange_id from app.cases where id = p_case_id and kind = 'loan') for update;
  one := app.my_case(me, p_case_id);
  if one.about_id is distinct from me or one.reason = 'broken' then raise exception 'not_found'; end if;
  if one.answered_at is not null then return app.case_json(one, me); end if;
  if one.closed_at is not null then raise exception 'case_closed'; end if;
  if not coalesce(p_agrees, false) and btrim(coalesce(p_words, '')) = '' then raise exception 'case_invalid'; end if;
  update app.cases set answer = btrim(coalesce(p_words, '')), agrees = coalesce(p_agrees, false), answered_at = now()
  where id = one.id returning * into one;
  -- Both want the same amount, so nobody has to decide.
  if one.kind = 'loan' and one.agrees and one.asked_cents is not null then
    perform app.settle_loan(one.exchange_id, one.asked_cents, coalesce(nullif(one.answer, ''), 'You both agreed on this amount.'), true);
    return app.case_json(app.my_case(me, one.id), me);
  end if;
  perform app.tell(one.from_id, 'problem_answered', jsonb_build_object('case_id', one.id, 'item_id', one.item_id)
    || case when one.kind = 'loan' then jsonb_build_object('exchange_id', one.exchange_id) else '{}' end, me);
  return app.case_json(one, me);
end;
$$;

create or replace function app.decide(p_number int, p_action boolean, p_outcome text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  one app.cases;
begin
  if exists (select 1 from app.cases where number = p_number and kind = 'loan') then
    raise exception 'use_decide_loan' using hint = 'app.decide_loan(<number of the exchange>, <cents>, <reason>)';
  end if;
  update app.cases set closed_at = now(), took_action = p_action, outcome = p_outcome
  where number = p_number and closed_at is null returning * into one;
  if one.id is null then raise exception 'not_found'; end if;
  perform app.tell(one.from_id, 'case_decided', jsonb_build_object('case_id', one.id, 'item_id', one.item_id));
  if one.kind = 'problem' and one.reason <> 'unsafe' then
    perform app.tell(one.about_id, 'case_decided', jsonb_build_object('case_id', one.id, 'item_id', one.item_id));
  end if;
end;
$$;

create function api.ask_review_v1(p_exchange_id uuid, p_words text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  decision app.loan_decisions := app.decision_of(p_exchange_id);
begin
  if decision.id is null then raise exception 'not_found'; end if;
  if not exists (select 1 from app.loan_reviews where exchange_id = exchange.id and student_id = me) then
    if decision.review_until < now() then raise exception 'too_late'; end if;
    if length(p_words) > 2000 then raise exception 'message_too_long'; end if;
    insert into app.loan_reviews (exchange_id, student_id, words) values (exchange.id, me, btrim(coalesce(p_words, '')));
    perform app.tell(app.other(exchange, me), 'review_asked', jsonb_build_object('exchange_id', exchange.id,
      'item_id', (select item_id from app.loans where exchange_id = exchange.id)), me);
  end if;
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.ask_review_v1(uuid, text) to authenticated;

-- The same refund as before, now also for a part of a hold.
create function app.refund_payment(payment app.payments, p_seller_cents bigint, p_fee_cents bigint, p_words text) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  before record;
  tax bigint;
  one app.refunds;
begin
  if exists (select 1 from app.disputes where payment_id = payment.id and (state <> 'won' or booked_cents > 0)) then
    raise exception 'dispute_open' using hint = 'The bank gives the money back. A refund would pay the buyer twice.';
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

create or replace function app.refund(p_exchange bigint, p_seller_cents bigint, p_fee_cents bigint, p_words text) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  payment app.payments;
begin
  select * into exchange from app.exchanges where number = p_exchange for update;
  select * into payment from app.payments where exchange_id = exchange.id and state = 'charged' and kind = 'price' for update;
  if payment.id is null then raise exception 'nothing_to_refund'; end if;
  if exists (select 1 from app.refunds where payment_id = payment.id and created_at > now() - interval '10 minutes') then
    raise exception 'refund_just_made' using hint = 'Please look at app.refunds first.';
  end if;
  return app.refund_payment(payment, p_seller_cents, p_fee_cents, p_words);
end;
$$;

-- The card hold -------------------------------------------------------------------------------------------------------------------------------
-- Once for each loan. The old hold stays until the new one works, or until its own end.
create function app.ask_new_hold(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
begin
  update app.loans set new_hold_at = now() where exchange_id = p_exchange and new_hold_at is null returning * into loan;
  if loan.exchange_id is null then return; end if;
  insert into app.payments (campus_id, exchange_id, kind, buyer_id, seller_id, item_cents, fee_cents, total_cents, pay_until)
  values (loan.campus_id, p_exchange, 'hold', loan.borrower_id, loan.lender_id, loan.value_cents, 0, loan.value_cents, now() + interval '2 days');
  perform app.tell(loan.borrower_id, 'new_hold', jsonb_build_object('exchange_id', p_exchange, 'item_id', loan.item_id));
end;
$$;

create or replace function app.release_payment(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  payment app.payments;
begin
  for payment in
    update app.payments set state = case when intent is null then 'released' else 'releasing' end
    where exchange_id = p_exchange and state in ('waiting', 'held', 'open') returning *
  loop
    if payment.intent is not null then
      perform app.add_job('release_payment', payment.intent, jsonb_build_object('intent', payment.intent));
    end if;
  end loop;
end;
$$;

create or replace function app.return_item(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
begin
  update app.loans one set returned_at = now(), inspect_until = now() + make_interval(hours => app.most('inspect_hours')),
    overdue_at = case when app.is_overdue(one) then coalesce(overdue_at, now()) else overdue_at end
  where exchange_id = p_exchange returning * into loan;
  update app.plans set state = 'replaced' where exchange_id = p_exchange and state in ('waiting', 'agreed');
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = p_exchange;
  -- A late item came back. The case is over, and the lender looks at the item like after every return.
  perform app.close_loan_cases(p_exchange, false, 'The item came back.') where (app.claim_of(p_exchange)).id is not null;
  if (app.hold_of(p_exchange)).capture_before < now() + make_interval(hours => app.most('hold_hours')) then
    perform app.ask_new_hold(p_exchange);
  end if;
  perform app.tell(person, 'item_returned', jsonb_build_object('exchange_id', p_exchange, 'item_id', loan.item_id))
  from unnest(array[loan.lender_id, loan.borrower_id]) as person;
end;
$$;

create or replace function app.complete_loan(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform app.close_loan_cases(p_exchange, false, 'The lender accepted the return.');
  perform app.finish_exchange(p_exchange);
  perform app.release_payment(p_exchange);
  perform app.tell(person, 'loan_done', jsonb_build_object('exchange_id', p_exchange, 'item_id', item_id))
  from app.loans cross join unnest(array[lender_id, borrower_id]) as person where exchange_id = p_exchange;
end;
$$;

create or replace function app.begin_loan_payment(p_exchange app.exchanges, p_total_cents bigint, p_agreed boolean) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
  one app.payments;
  other app.payments := app.payment_of(p_exchange.id);
  asked app.payments;
begin
  select * into loan from app.loans where exchange_id = p_exchange.id;
  -- After the pickup: a new hold, or an amount that the saved card refused.
  select * into asked from app.payments where exchange_id = p_exchange.id
    and loan.picked_up_at is not null and ((kind = 'hold' and state = 'waiting') or state = 'open') order by created_at desc limit 1;
  if asked.id is not null then
    if asked.total_cents is distinct from p_total_cents then raise exception 'price_changed'; end if;
    one := asked;
  elsif loan.picked_up_at is null and coalesce(other.state, '') <> 'taking' then
    if p_exchange.state <> 'open' or loan.return_by < now() then raise exception 'exchange_ended'; end if;
    if loan.rental_cents + loan.fee_cents is distinct from p_total_cents then raise exception 'price_changed'; end if;
    perform app.check_borrowing_open();
    if not (select can_finish from app.earning_status(loan.lender_id)) then raise exception 'seller_not_ready'; end if;
    if exists (select 1 from app.exchange_people where exchange_id = p_exchange.id and photos_ok_at is null) then raise exception 'photos_first'; end if;
    if loan.agreed_at is null and p_agreed is not true then raise exception 'agree_first'; end if;
    update app.loans set agreed_at = coalesce(agreed_at, now()) where exchange_id = p_exchange.id;
    one := app.hold_of(p_exchange.id);
    if one.state is null or one.state not in ('waiting', 'held') then
      insert into app.payments (campus_id, exchange_id, kind, buyer_id, seller_id, item_cents, fee_cents, total_cents, pay_until)
      values (loan.campus_id, p_exchange.id, 'hold', loan.borrower_id, loan.lender_id, loan.value_cents, 0, loan.value_cents, loan.return_by)
      returning * into one;
    end if;
    if one.state = 'held' then
      one := other;
      if one.state is null or one.state not in ('waiting', 'held') then
        insert into app.payments (campus_id, exchange_id, buyer_id, seller_id, item_cents, fee_cents, total_cents, pay_until)
        values (loan.campus_id, p_exchange.id, loan.borrower_id, loan.lender_id, loan.rental_cents, loan.fee_cents,
          loan.rental_cents + loan.fee_cents, loan.return_by) returning * into one;
      end if;
    end if;
  else
    one := other;
  end if;
  return jsonb_build_object('id', one.id, 'kind', one.kind, 'state', one.state, 'intent', one.intent, 'total_cents', one.total_cents,
    'exchange_id', p_exchange.id, 'email', (select email from auth.users where id = loan.borrower_id),
    'customer', (select customer from app.payers where student_id = loan.borrower_id),
    'card', case when one.kind = 'price' then loan.card end);
end;
$$;

create or replace function api.save_payment_intent_v1(p_payment uuid, p_intent text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
begin
  select * into payment from app.payments where id = p_payment for update;
  if payment.intent is not null then return payment.intent; end if;
  if payment.state not in ('waiting', 'open') then
    update app.payments set intent = p_intent, state = 'releasing' where id = payment.id;
    perform app.add_job('release_payment', p_intent, jsonb_build_object('intent', p_intent));
    return 'exchange_ended';
  end if;
  update app.payments set intent = p_intent where id = payment.id;
  return p_intent;
end;
$$;

create or replace function api.payment_intent_v1(p_student uuid, p_exchange uuid) returns text
language sql stable security definer set search_path = '' as $$
  select intent from app.payments where exchange_id = p_exchange and p_student in (buyer_id, seller_id)
  order by state in ('waiting', 'open') desc, created_at desc limit 1;
$$;

create or replace function api.update_payment_v1(p_intent text, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
  exchange app.exchanges;
  about jsonb;
  status text := p_facts ->> 'status';
  loan app.loans;
  old app.payments;
  is_short boolean := false;
begin
  -- First the exchange and then the payment, like everywhere else, so two doors never wait for each other.
  select deal.* into exchange from app.exchanges deal join app.payments on exchange_id = deal.id
  where intent = p_intent for update of deal;
  select * into payment from app.payments where intent = p_intent for update;
  if payment.id is null then return null; end if;
  if payment.seen_at >= p_seen_at or payment.state in ('charged', 'released', 'ended') then return payment.state; end if;
  select * into loan from app.loans where exchange_id = exchange.id;
  about := jsonb_build_object('exchange_id', exchange.id, 'item_id', (
    select item_id from app.exchange_items where exchange_id = exchange.id limit 1
  ));

  if status = 'succeeded' then
    if (p_facts ->> 'captured_cents')::bigint is distinct from payment.total_cents then raise exception 'amount_differs'; end if;
    -- It cannot happen with our own code. If a person took the money at Stripe, a person must also decide.
    if exchange.state <> 'open' and payment.kind = 'price' then raise exception 'charged_after_end'; end if;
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
    if payment.kind = 'later' then
      perform app.tell(person, 'amount_paid', about) from unnest(array[loan.lender_id, loan.borrower_id]) as person;
    elsif payment.kind = 'price' and exchange.kind = 'loan' then
      perform app.start_loan(exchange.id);
    elsif payment.kind = 'price' then
      perform app.finish_exchange(exchange.id);
      perform app.tell(exchange.owner_id, 'exchange_done', about);
      perform app.tell(exchange.asker_id, 'exchange_done', about);
    end if;
  elsif status = 'canceled' then
    if payment.state = 'releasing' then
      payment.state := 'released';
    else
      payment.state := 'ended';
      payment.pay_until := now() + make_interval(hours => app.most('pay_hours'));
      perform app.tell(exchange.asker_id, 'payment_needed', about) where exchange.kind = 'sale';
    end if;
  elsif status = 'requires_capture' then
    payment.capture_before := (p_facts ->> 'capture_before')::timestamptz;
    if payment.state = 'waiting' and payment.kind = 'hold' then
      payment.state := 'held';
      if loan.picked_up_at is null and coalesce(payment.capture_before < loan.return_by + make_interval(hours => app.most('hold_hours')), true) then
        is_short := true;
        payment.state := 'releasing';
        perform app.add_job('release_payment', p_intent, jsonb_build_object('intent', p_intent));
      else
        update app.loans set card = p_facts ->> 'card' where exchange_id = exchange.id;
        -- The new hold works, so the old one ends now.
        for old in update app.payments set state = 'releasing' where exchange_id = exchange.id and kind = 'hold' and state = 'held'
          and id <> payment.id returning * loop
          perform app.add_job('release_payment', old.intent, jsonb_build_object('intent', old.intent));
        end loop;
      end if;
    elsif payment.state = 'waiting' and exchange.kind = 'loan' then
      payment.state := 'held';
      perform app.tell(exchange.owner_id, 'payment_held', about, exchange.asker_id);
    elsif payment.state = 'waiting' then
      payment.state := 'held';
      -- One day before the hold ends, everything must be over.
      update app.exchanges set meet_before = least(now() + make_interval(days => app.most('sale_meet_days')),
        payment.capture_before - interval '1 day') where id = exchange.id;
      perform app.tell(exchange.owner_id, 'payment_held', about, exchange.asker_id);
    end if;
  end if;
  update app.payments set state = payment.state, pay_until = payment.pay_until, capture_before = payment.capture_before,
    charge = payment.charge, available_on = payment.available_on, seen_at = p_seen_at where id = payment.id;
  -- The card paid, or the bank ended the hold before. Both can change what is still to do.
  if payment.kind <> 'price' and payment.state in ('charged', 'ended') then perform app.collect(exchange.id); end if;
  return case when is_short then 'too_short' else payment.state end;
end;
$$;

-- What our server may ask a saved card for, without the student: one new hold, or a decided amount after its 48 hours. Empty: not now.
create function api.card_to_try_v1(p_payment uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', payment.id, 'kind', payment.kind, 'state', payment.state, 'intent', payment.intent, 'total_cents', payment.total_cents,
    'exchange_id', payment.exchange_id, 'email', student.email, 'customer', payer.customer, 'card', loan.card, 'refusals', payment.refusals)
  from app.payments payment join app.loans loan using (exchange_id)
  left join app.payers payer on payer.student_id = payment.buyer_id left join auth.users student on student.id = payment.buyer_id
  where payment.id = p_payment and payment.state = 'waiting' and loan.picked_up_at is not null
    and (payment.kind = 'hold' or (payment.kind = 'later' and payment.pay_until <= now() and not app.is_reviewed(payment.exchange_id)));
$$;
grant execute on function api.card_to_try_v1(uuid) to service_role;

-- `p_refusals` is the number that this try knew, so the same "no" counts once. A refused new hold changes nothing: the old one stays.
create function api.card_refused_v1(p_payment uuid, p_refusals int) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
  exchange uuid;
begin
  select deal.id into exchange from app.exchanges deal join app.payments on exchange_id = deal.id where payments.id = p_payment for update of deal;
  select * into payment from app.payments where id = p_payment for update;
  if payment.kind = 'later' and payment.state = 'waiting' and payment.refusals = p_refusals then
    update app.payments set refusals = refusals + 1, state = case when refusals = 0 then 'waiting' else 'open' end,
      pay_until = now() + make_interval(days => app.most('again_days')) where id = payment.id returning * into payment;
    if payment.state = 'open' then
      perform app.tell(person, 'amount_open', jsonb_build_object('exchange_id', exchange, 'item_id', item_id))
      from app.loans cross join unnest(array[lender_id, borrower_id]) as person where exchange_id = exchange;
    end if;
  end if;
  return payment.state;
end;
$$;
grant execute on function api.card_refused_v1(uuid, int) to service_role;

-- What happens by itself --------------------------------------------------------------------------------------------------------------------------
create function app.open_missing_case(p_loan app.loans) returns void
language plpgsql volatile set search_path = '' as $$
begin
  insert into app.cases (request_key, kind, campus_id, from_id, about_id, item_id, exchange_id, reason)
  values (gen_random_uuid(), 'loan', p_loan.campus_id, p_loan.lender_id, p_loan.borrower_id, p_loan.item_id, p_loan.exchange_id, 'missing');
  -- Nobody else should ask for an item that nobody can give.
  update app.items set state = 'paused', changed_at = now() where id = p_loan.item_id and state = 'active';
  perform app.end_offers(p_loan.item_id, null, 'item_gone');
  perform app.tell(person, 'loan_missing', jsonb_build_object('exchange_id', p_loan.exchange_id, 'item_id', p_loan.item_id))
  from unnest(array[p_loan.lender_id, p_loan.borrower_id]) as person;
end;
$$;

-- Counted back from the moment when the bank ends the hold: 36 hours, 24 hours and 6 hours. See docs/engineering/borrowing-rules.md.
create function app.step_hold(p_loan app.loans) returns void
language plpgsql volatile set search_path = '' as $$
declare
  hold app.payments := app.hold_of(p_loan.exchange_id);
  rest interval := hold.capture_before - now();
  asked uuid;
begin
  if hold.state = 'held' and rest <= interval '6 hours' then
    -- A decided amount was already taken at the moment of the decision. So here nobody decided, and nothing is taken.
    perform app.release_payment(p_loan.exchange_id);
  elsif hold.state = 'held' then
    if rest <= interval '36 hours' then perform app.ask_new_hold(p_loan.exchange_id); end if;
    if rest <= interval '24 hours' and p_loan.hold_tried_at is null and p_loan.card is not null then
      select id into asked from app.payments where exchange_id = p_loan.exchange_id and kind = 'hold' and state = 'waiting';
      if asked is not null then
        update app.loans set hold_tried_at = now() where exchange_id = p_loan.exchange_id;
        perform app.add_job('try_hold', asked::text, jsonb_build_object('payment', asked));
      end if;
    end if;
    return;
  end if;
  if p_loan.hold_ended_at is null then
    update app.loans set hold_ended_at = now() where exchange_id = p_loan.exchange_id;
    perform app.tell(person, 'hold_ended', jsonb_build_object('exchange_id', p_loan.exchange_id, 'item_id', p_loan.item_id))
    from unnest(array[p_loan.lender_id, p_loan.borrower_id]) as person;
  end if;
end;
$$;

create or replace function app.step_loans() returns void
language plpgsql volatile set search_path = '' as $$
declare
  one record;
  loan app.loans;
  about jsonb;
  claim app.cases;
begin
  for one in
    select exchange.id from app.exchanges exchange join app.loans on exchange_id = exchange.id
    where exchange.state = 'open' and (picked_up_at is not null or exchange.meet_before < now() - interval '12 hours')
    order by exchange.id limit 500
  loop
    -- One loan at a time, and never one that a student changes at this moment. The next round finds it again.
    perform 1 from app.exchanges where id = one.id and state = 'open' for update skip locked;
    continue when not found;
    select * into loan from app.loans where exchange_id = one.id;
    about := jsonb_build_object('exchange_id', one.id, 'item_id', loan.item_id);
    if loan.picked_up_at is null then
      perform app.end_exchange(one.id, 'too_late', null, null, null);
      continue;
    end if;
    claim := app.claim_of(one.id);
    if loan.returned_at is not null then
      if claim.id is null and loan.inspect_until < now() then
        perform app.complete_loan(one.id);
        continue;
      end if;
    elsif app.is_overdue(loan) then
      if claim.id is null and loan.due_at < now() - make_interval(hours => app.most('missing_hours')) then
        perform app.open_missing_case(loan);
      end if;
      if loan.overdue_at is null then
        update app.loans set overdue_at = now() where exchange_id = one.id;
        perform app.tell(person, 'loan_overdue', about) from unnest(array[loan.lender_id, loan.borrower_id]) as person;
      end if;
    elsif loan.absent_at is null and loan.reminders < 2 and loan.return_by < now() + interval '2 hours' then
      update app.loans set reminders = 2 where exchange_id = one.id;
      perform app.tell(loan.borrower_id, 'return_soon', about);
    elsif loan.absent_at is null and loan.reminders < 1 and loan.return_by < now() + interval '1 day' and loan.picked_up_at < loan.return_by - interval '1 day' then
      update app.loans set reminders = 1 where exchange_id = one.id;
      perform app.tell(loan.borrower_id, 'return_soon', about);
    end if;
    perform app.step_hold(loan);
  end loop;
end;
$$;

-- Decided amounts whose 48 hours are over, and saved cards that nobody needs any more.
create function app.step_cards() returns void
language plpgsql volatile set search_path = '' as $$
declare
  one record;
begin
  perform app.add_job('charge_later', id || ' ' || refusals, jsonb_build_object('payment', id)) from app.payments payment
  where kind = 'later' and state = 'waiting' and pay_until <= now() and not app.is_reviewed(exchange_id);
  for one in
    select loan.exchange_id, loan.card from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
    where loan.card is not null and exchange.state <> 'open' and not app.is_reviewed(exchange.id)
      and not exists (select 1 from app.loan_decisions where exchange_id = exchange.id and review_until > now())
      and not exists (select 1 from app.payments where exchange_id = exchange.id and kind <> 'price' and state in ('waiting', 'held', 'taking', 'open'))
    limit 200
  loop
    update app.loans set card = null where exchange_id = one.exchange_id;
    perform app.add_job('forget_card', one.card, jsonb_build_object('card', one.card));
  end loop;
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

  perform app.step_loans();
  perform app.step_cards();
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

-- What both read ------------------------------------------------------------------------------------------------------------------------------------
create or replace function app.loan_json(p_exchange app.exchanges, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'state', case
      when p_exchange.state = 'cancelled' then 'cancelled'
      when p_exchange.state = 'done' then 'complete'
      when claim.reason in ('missing', 'lost', 'stolen') then 'missing'
      when claim.id is not null then 'reported'
      when loan.returned_at is not null then 'returned'
      when loan.picked_up_at is not null then 'borrowed'
      else 'planned' end,
    'is_overdue', p_exchange.state = 'open' and app.is_overdue(loan),
    'first_day', loan.first_day, 'last_day', loan.last_day, 'return_by', loan.return_by,
    'value_cents', loan.value_cents, 'rental_cents', loan.rental_cents, 'fee_cents', loan.fee_cents,
    'total_cents', loan.rental_cents + loan.fee_cents, 'picked_up_at', loan.picked_up_at, 'returned_at', loan.returned_at,
    'inspect_until', loan.inspect_until, 'inspects', loan.inspects, 'lender_was_absent', loan.absent_at is not null,
    'hold', (select jsonb_build_object('state', hold.state, 'cents', hold.total_cents, 'until', hold.capture_before,
      'asks_new', exists (select 1 from app.payments where exchange_id = p_exchange.id and loan.picked_up_at is not null and kind = 'hold' and state = 'waiting'))
      from app.hold_of(p_exchange.id) as hold where hold.id is not null),
    'case', case when claim.id is not null then app.case_json(claim, p_me) end,
    'decision', (select jsonb_build_object('cents', decision.decided_cents, 'words', decision.words, 'by_both', decision.by_both,
      'decided_at', decision.decided_at, 'review_until', decision.review_until, 'asked', mine.exchange_id is not null,
      'can_ask', mine.exchange_id is null and decision.review_until > now(), 'is_open', app.is_reviewed(p_exchange.id))
      from app.decision_of(p_exchange.id) as decision
      left join app.loan_reviews mine on mine.exchange_id = p_exchange.id and mine.student_id = p_me where decision.id is not null),
    'charge', (select jsonb_build_object('state', state, 'cents', total_cents, 'at', pay_until, 'refusals', refusals) from app.payments
      where exchange_id = p_exchange.id and kind = 'later' and state in ('waiting', 'open', 'charged') order by created_at desc limit 1)
  ) from app.loans loan cross join lateral app.claim_of(p_exchange.id) as claim where loan.exchange_id = p_exchange.id;
$$;

-- An amount for damage waits until nobody can ask for a review any more.
create or replace function app.report_until(p_exchange app.exchanges, p_payment app.payments) returns timestamptz
language sql stable set search_path = '' as $$
  select case
    when p_payment.kind = 'price' then p_exchange.ended_at + case when p_exchange.kind = 'loan' then interval '0' else make_interval(hours => app.most('report_hours')) end
    when not app.is_reviewed(p_exchange.id) then (app.decision_of(p_exchange.id)).review_until end;
$$;

create or replace function app.needs_person() returns table (what text, about text, since timestamptz, until timestamptz)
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
  select case when hold.state = 'held' and hold.capture_before <= now() + interval '12 hours' then 'loan_decision_now' else 'loan_decision' end,
    'D-' || exchange.number || ' ' || claim.reason || coalesce(' ' || claim.asked_cents, ''), claim.created_at,
    case when hold.state = 'held' then hold.capture_before end
  from app.cases claim join app.exchanges exchange on exchange.id = claim.exchange_id cross join lateral app.hold_of(exchange.id) as hold
  where claim.kind = 'loan' and claim.reason <> 'broken' and claim.closed_at is null
    and (claim.answered_at is not null or claim.created_at < now() - make_interval(hours => app.most('loan_answer_hours')))
  union all
  select 'loan_review', 'D-' || exchange.number, min(asked_at), null
  from app.loan_reviews join app.exchanges exchange on exchange.id = exchange_id where decision_id is null group by exchange.number
  union all
  -- The lender did not come to the return, and there is no new meeting. Or the two students cannot meet, because one blocked the other.
  select case when loan.due_at is null then 'loan_lender_absent' else 'loan_blocked' end, 'D-' || exchange.number, loan.picked_up_at, loan.return_by
  from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
  where exchange.state = 'open' and loan.picked_up_at is not null and loan.returned_at is null and (
    (loan.due_at is null and loan.absent_at < now() - interval '24 hours') or loan.lender_id = any (app.blocked_pairs(loan.borrower_id))
  )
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
    or exists (select 1 from app.refunds where buyer_id = student.id and state in ('waiting', 'sent'))
    or exists (select 1 from app.payments where student.id in (buyer_id, seller_id) and kind <> 'price'
      and (state in ('waiting', 'taking') or (state = 'open' and buyer_id = student.id)))
    or exists (select 1 from app.loans where student.id in (lender_id, borrower_id) and app.is_reviewed(exchange_id)) then
    raise exception 'money_inside';
  end if;
  -- Who leaves does not wait any more for an amount that somebody else did not pay.
  perform app.release_payment(exchange_id) from app.payments where seller_id = student.id and state = 'open';
  -- Stripe deletes the saved card together with this number.
  perform app.add_job('forget_payer', customer, jsonb_build_object('customer', customer)) from app.payers where student_id = student.id;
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
    'loans', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'i_lent', lender_id is not distinct from me.id, 'first_day', first_day, 'return_by', return_by, 'value_cents', value_cents,
        'rental_cents', rental_cents, 'fee_cents', fee_cents, 'picked_up_at', picked_up_at, 'returned_at', returned_at
      ) order by return_by desc), '[]') from app.loans where me.id in (lender_id, borrower_id)
    ),
    'decisions_about_loans', (
      select coalesce(jsonb_agg(jsonb_build_object('amount_cents', decided_cents, 'reason', words, 'decided_at', decided_at) order by decided_at), '[]')
      from app.loan_decisions join app.loans using (exchange_id) where me.id in (lender_id, borrower_id)
    ),
    'payments', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'i_paid', buyer_id is not distinct from me.id, 'kind', kind, 'item_cents', item_cents, 'fee_cents', fee_cents,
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
