-- Loans of at most 72 hours: list an item to lend, ask for days, pay and place a card hold at the pickup, return.
-- Figma 10.01 to 11.34. Rules: docs/engineering/borrowing-rules.md. Damage and missing items come in the next migration.
--
-- 1. The hold is exactly the value of the item, and the borrower confirms it at the pickup. No hold, no handoff.
-- 2. The return time never moves. Only when the lender did not come, the next meeting counts.
-- 3. The switch "borrowing" closes new listings, requests and pickups. An open loan always goes on to its end.

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available',
  'buy_offer', 'sale_accepted', 'payment_held', 'payment_needed',
  'withdrawal_paid', 'withdrawal_returned', 'bank_changed', 'money_waiting',
  'refund_started', 'refund_returned', 'part_taken', 'dispute_new', 'dispute_won',
  'loan_request', 'loan_days', 'loan_started', 'return_soon', 'loan_overdue', 'item_returned', 'loan_inspect', 'loan_done'
));
alter table app.jobs drop constraint jobs_kind_check;
alter table app.jobs add constraint jobs_kind_check check (kind in (
  'read_seller', 'read_payment', 'take_payment', 'release_payment',
  'send_money', 'send_withdrawal', 'read_withdrawal', 'daily',
  'send_refund', 'read_refund', 'take_back', 'read_dispute', 'compare',
  'forget_payer'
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
  'loans_new', 'loans', 'loan_value_cents', 'loan_days_ahead', 'return_hour', 'inspect_hours', 'hold_hours'
));
-- hold_hours: 48 to inspect, 24 to answer, 12 to decide and 6 for safety. So long the hold must last after the return time.
insert into app.limits (name, most) values ('loans_new', 1), ('loans', 1), ('loan_value_cents', 10000), ('loan_days_ahead', 60),
  ('return_hour', 18), ('inspect_hours', 48), ('hold_hours', 90);

-- A day begins and ends with the clock of the campus, never with the clock of the server.
alter table app.campuses add column time_zone text not null default 'America/Los_Angeles';

-- The listing -----------------------------------------------------------------------------------------------------------
alter table app.items add column lend_cents bigint check (lend_cents >= 0);
alter table app.items add column value_cents bigint check (value_cents > 0);
alter table app.items add column lend_hours int check (lend_hours in (24, 48, 72));
alter table app.items add constraint items_lend check (num_nulls(lend_cents, value_cents, lend_hours) in (0, 3));
alter table app.items drop constraint items_one_way;
alter table app.items add constraint items_one_way check (num_nonnulls(price_cents, swap_kinds, gift_days, lend_cents) = 1);

create table app.blocked_days (
  item_id uuid not null references app.items (id) on delete cascade,
  day date not null,
  is_on boolean not null default true,
  primary key (item_id, day)
);
comment on table app.blocked_days is 'The lender needs the item on these days. Only functions read them.';
alter table app.blocked_days enable row level security;

-- The request -----------------------------------------------------------------------------------------------------------
alter table app.offers add column value_cents bigint check (value_cents > 0);
alter table app.offers add column first_day date;
alter table app.offers add column last_day date check (last_day >= first_day);
-- The lender can offer the same number of days at another time.
alter table app.offers add column idea_first_day date;
alter table app.offers drop constraint offers_kind_check;
alter table app.offers add constraint offers_kind_check check (kind in ('swap', 'gift', 'sale', 'loan'));
alter table app.offers drop constraint offers_price_cents_check;
alter table app.offers add constraint offers_price_cents_check check (price_cents > 0 or (kind = 'loan' and price_cents = 0));
alter table app.offers drop constraint offers_check1;
alter table app.offers add constraint offers_has_price check (
  (kind in ('sale', 'loan')) = (price_cents is not null) and (kind in ('sale', 'loan')) = (fee_cents is not null)
  and (kind = 'loan') = (value_cents is not null) and (kind = 'loan') = (first_day is not null) and (kind = 'loan') = (last_day is not null)
);
alter table app.exchanges drop constraint exchanges_kind_check;
alter table app.exchanges add constraint exchanges_kind_check check (kind in ('swap', 'gift', 'sale', 'loan'));

-- One row for each loan. Its times are facts; `app.loan_json` says what they mean now.
create table app.loans (
  exchange_id uuid primary key references app.exchanges (id),
  campus_id uuid not null references app.campuses (id),
  item_id uuid references app.items (id) on delete set null,
  lender_id uuid references app.students (id) on delete set null,
  borrower_id uuid references app.students (id) on delete set null,
  first_day date not null,
  last_day date not null,
  -- The beginning of the first day, and 6:00 in the evening of the last one.
  pickup_from timestamptz not null,
  return_by timestamptz not null,
  -- Like return_by. Empty after the lender did not come, until both agree on the next meeting.
  due_at timestamptz,
  rental_cents bigint not null check (rental_cents >= 0),
  fee_cents bigint not null check (fee_cents >= 0),
  value_cents bigint not null check (value_cents > 0),
  -- The borrower read on the screen that a later charge is possible, and placed the hold.
  agreed_at timestamptz,
  -- The number of the card at Stripe. Never a name or digits.
  card text check (card like 'pm\_%'),
  picked_up_at timestamptz,
  overdue_at timestamptz,
  absent_at timestamptz,
  returned_at timestamptz,
  inspect_until timestamptz,
  -- "Inspect later" was chosen. Without a choice it means the same.
  inspects boolean not null default false,
  reminders int not null default 0,
  check (last_day >= first_day and return_by > pickup_from and return_by - pickup_from <= interval '73 hours'),
  check ((returned_at is null) = (inspect_until is null)),
  check (returned_at is null or picked_up_at is not null)
);
comment on column app.loans.return_by is 'At most 72 hours, and one more in the night when the clocks change.';
create index loans_item on app.loans (item_id, first_day);
create index loans_lender on app.loans (lender_id);
create index loans_borrower on app.loans (borrower_id);
create index loans_campus on app.loans (campus_id);
create index loans_out on app.loans (due_at) where picked_up_at is not null and returned_at is null;
create index loans_inspected on app.loans (inspect_until) where inspect_until is not null;
alter table app.loans enable row level security;
create policy both_students on app.loans for select to authenticated using ((select auth.uid()) in (lender_id, borrower_id));

-- Only a borrower has a number here. A new hold or a later charge needs the saved card, and only this number finds it.
create table app.payers (
  student_id uuid primary key references app.students (id) on delete cascade,
  customer text not null unique check (customer like 'cus\_%')
);
alter table app.payers enable row level security;

-- A loan has two payments: the price, and the hold of the value.
alter table app.payments add column kind text not null default 'price' check (kind in ('price', 'hold'));
alter table app.payments drop constraint payments_item_cents_check;
alter table app.payments add constraint payments_item_cents_check check (item_cents >= 0);
drop index app.payments_one_open;
create unique index payments_one_open on app.payments (exchange_id, kind)
  where state in ('waiting', 'taking') or (state = 'held' and kind = 'price');

-- Photos of the pickup and photos of the return.
alter table app.exchange_photos add column at_return boolean not null default false;

-- Days ------------------------------------------------------------------------------------------------------------------
create function app.today(p_campus uuid) returns date
language sql stable set search_path = '' as $$ select (now() at time zone time_zone)::date from app.campuses where id = p_campus $$;

create function app.moment_of(p_campus uuid, p_day date, p_hour int) returns timestamptz
language sql stable set search_path = '' as $$
  select (p_day + make_interval(hours => p_hour)) at time zone time_zone from app.campuses where id = p_campus;
$$;

-- The loans that keep an item away. After each one, two days to inspect it. A late item is away until today.
create function app.away(p_item uuid) returns table (first_day date, last_day date)
language sql stable set search_path = '' as $$
  select loan.first_day, 2 + case
    when loan.picked_up_at is not null and loan.returned_at is null then greatest(loan.last_day, app.today(loan.campus_id))
    else loan.last_day end
  from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
  where loan.item_id = p_item and exchange.state = 'open';
$$;

create function app.taken_days(p_item uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(day order by day), '[]') from (
    select day from app.blocked_days where item_id = p_item and is_on
    union select generate_series(first_day, last_day, interval '1 day')::date from app.away(p_item)
  ) as days
  where day >= (select app.today(campus_id) from app.items where id = p_item);
$$;

create function app.check_days(p_item app.items, p_first date, p_last date) returns void
language plpgsql stable set search_path = '' as $$
declare
  today date := app.today(p_item.campus_id);
begin
  if p_first is null or p_last is null or p_first <= today or p_last < p_first or p_last - p_first >= p_item.lend_hours / 24
    or p_last > today + app.most('loan_days_ahead') then
    raise exception 'loan_days_invalid';
  end if;
  if exists (select 1 from app.blocked_days where item_id = p_item.id and is_on and day between p_first and p_last)
    or exists (select 1 from app.away(p_item.id) as other where p_first <= other.last_day and other.first_day <= p_last + 2) then
    raise exception 'days_taken';
  end if;
end;
$$;

-- Rules -----------------------------------------------------------------------------------------------------------------
create function app.loan_fee() returns bigint
language sql stable set search_path = '' as $$ select fixed_cents from app.price_rules where kind = 'loan' $$;

create function app.check_borrowing_open() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from app.feature_flags where name = 'borrowing' and is_on) or app.loan_fee() is null then
    raise exception 'borrowing_closed';
  end if;
  perform app.check_payments_open();
end;
$$;

create function app.check_lend(p_student uuid, p_lend jsonb) returns void
language plpgsql stable set search_path = '' as $$
begin
  perform app.check_borrowing_open();
  perform app.check_seller(p_student);
  if (p_lend ->> 'value_cents')::bigint > app.most('loan_value_cents') then raise exception 'value_too_high'; end if;
  if (p_lend ->> 'cents')::bigint > app.most_cents(p_student, 'deal_cents') then raise exception 'price_too_high'; end if;
end;
$$;

create function app.is_overdue(p_loan app.loans) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_loan.picked_up_at is not null and p_loan.returned_at is null and p_loan.due_at < now(), false);
$$;

-- Why this student cannot borrow now. Empty: nothing stops it.
create function app.borrow_stop(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when bool_or(app.is_overdue(loan)) then 'return_first'
    when count(*) >= app.most('loans' || case when (
      select count(*) from app.exchanges where state = 'done' and p_student in (owner_id, asker_id)
    ) >= app.most('known_after') then '' else '_new' end) then 'one_loan' end
  from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
  where loan.borrower_id = p_student and exchange.state = 'open';
$$;

-- The listing, seen by everybody --------------------------------------------------------------------------------------------
create or replace function app.ways_of(p_item app.items) returns text[]
language sql immutable set search_path = '' as $$
  select array_remove(array[
    case when p_item.price_cents is not null then 'sell' end,
    case when p_item.swap_kinds is not null then 'swap' end,
    case when p_item.gift_days is not null then 'gift' end,
    case when p_item.lend_cents is not null then 'borrow' end
  ], null);
$$;

create function app.item_price(p_item app.items) returns jsonb
language sql stable set search_path = '' as $$
  select case when p_item.lend_cents is null then app.price_json(p_item.price_cents, app.fee_of(p_item.price_cents))
    else app.price_json(p_item.lend_cents, app.loan_fee()) end;
$$;

create or replace function app.clean_filters(p_filters jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  clean jsonb := '{}'::jsonb;
  list record;
  words text;
begin
  if jsonb_typeof(p_filters) is distinct from 'object'
    or p_filters - array['words', 'types', 'sizes', 'ways', 'conditions', 'my_sizes', 'sort'] <> '{}'
    or coalesce(p_filters ->> 'sort', 'newest') not in ('newest', 'my_sizes') then
    raise exception 'filters_invalid';
  end if;
  for list in select * from (values ('types', 'types'), ('conditions', 'conditions'), ('sizes', null), ('ways', null)) as lists (name, kind) loop
    continue when coalesce(p_filters -> list.name, '[]') = '[]';
    if jsonb_typeof(p_filters -> list.name) <> 'array' or jsonb_array_length(p_filters -> list.name) > 10 or exists (
      select 1 from jsonb_array_elements_text(p_filters -> list.name) as answer (value)
      where case
        when list.kind is not null then not app.is_item_choice(list.kind, answer.value)
        when list.name = 'ways' then answer.value not in ('sell', 'swap', 'gift', 'borrow')
        else answer.value !~ '^[A-Za-z0-9 ./-]{1,12}$'
      end
    ) then
      raise exception 'filters_invalid';
    end if;
    clean := clean || jsonb_build_object(list.name, (
      select jsonb_agg(distinct value order by value) from jsonb_array_elements_text(p_filters -> list.name) as answer (value)
    ));
  end loop;
  words := lower(btrim(regexp_replace(left(p_filters ->> 'words', 60), '\s+', ' ', 'g')));
  if words <> '' then clean := clean || jsonb_build_object('words', words); end if;
  if (p_filters ->> 'my_sizes')::boolean then clean := clean || '{"my_sizes": true}'; end if;
  return clean;
exception when data_exception then
  raise exception 'filters_invalid';
end;
$$;

create or replace function app.item_line(p_item app.items, p_viewer uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'title', p_item.title, 'size', p_item.size, 'size_is_estimate', p_item.size_is_estimate,
    'ways', app.ways_of(p_item), 'price', app.item_price(p_item), 'lend_hours', p_item.lend_hours,
    'photo', app.photos_of(p_item.id) #> '{0,id}',
    'saved', exists (select 1 from app.saved_items where item_id = p_item.id and student_id = p_viewer and is_on)
  );
$$;

-- The loan that the lender looks for: the next one that is not finished.
create function app.loan_of(p_item uuid) returns uuid
language sql stable set search_path = '' as $$
  select exchange.id from app.loans loan join app.exchanges exchange on exchange.id = loan.exchange_id
  where loan.item_id = p_item and exchange.state = 'open' order by loan.first_day limit 1;
$$;

create or replace function api.my_items_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', item.id, 'title', item.title, 'size', item.size, 'size_is_estimate', item.size_is_estimate,
    'ways', app.ways_of(item), 'price', app.item_price(item), 'lend_hours', item.lend_hours, 'state', item.state, 'ask_until', item.ask_until, 'published_at', item.published_at,
    'photo', app.photos_of(item.id) #> '{0,id}',
    'offers', (select count(*) from app.offers offer where offer.item_id = item.id and app.offer_state(offer) = 'waiting'),
    'exchange_id', coalesce(exchange.id, app.loan_of(item.id)), 'exchanged_at', exchange.ended_at
  ) order by item.published_at desc, item.id desc), '[]')
  from app.items item
  left join lateral (
    select deal.id, deal.ended_at from app.exchange_items part join app.exchanges deal on deal.id = part.exchange_id
    where part.item_id = item.id and deal.state in ('open', 'done') order by deal.created_at desc limit 1
  ) as exchange on item.state in ('reserved', 'exchanged')
  where item.owner_id = app.member() and item.state <> 'removed';
$$;

create or replace function api.item_v1(p_item_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  item app.items;
  me uuid := app.viewer();
  viewer uuid := app.viewer_campus();
  is_mine boolean;
begin
  select * into item from app.items where id = p_item_id and state <> 'removed';
  is_mine := coalesce(item.owner_id = auth.uid(), false);
  if item.id is null or not (is_mine or (
    item.state = 'active' and (item.ask_until is null or item.ask_until > now()) and case
      when viewer is null then exists (select 1 from app.campuses where id = item.campus_id and is_open)
      else item.campus_id = viewer and item.owner_id <> all (app.blocked_pairs(me))
    end
  )) then
    raise exception 'not_found';
  end if;

  return jsonb_build_object(
    'id', item.id, 'title', item.title, 'type', item.type, 'size', item.size,
    'size_is_estimate', item.size_is_estimate, 'measurements', item.measurements, 'color', item.color,
    'material', item.material, 'brand', item.brand, 'description', item.description, 'condition', item.condition,
    'photos', app.photos_of(item.id), 'ways', app.ways_of(item), 'price', app.item_price(item), 'state', item.state, 'is_mine', is_mine,
    'published_at', item.published_at, 'saved', app.item_line(item, me) -> 'saved',
    'offer_id', (select id from app.offers offer where offer.item_id = item.id and offer.asker_id = me and app.offer_state(offer) = 'waiting'),
    'offers', case when is_mine then (
      select count(*) from app.offers offer where offer.item_id = item.id and app.offer_state(offer) = 'waiting'
    ) else 0 end,
    'exchange_id', case when is_mine then coalesce((
      select part.exchange_id from app.exchange_items part where part.item_id = item.id and part.is_open
    ), app.loan_of(item.id)) end,
    'swap', case when item.swap_kinds is not null then jsonb_build_object(
      'kinds', item.swap_kinds, 'sizes', item.swap_sizes, 'wish', item.swap_wish
    ) end,
    'lend', case when item.lend_cents is not null then
      jsonb_build_object('value_cents', item.value_cents, 'hours', item.lend_hours)
      || case when viewer is null then '{}' else jsonb_build_object('taken_days', app.taken_days(item.id)) end
      || case when is_mine then jsonb_build_object('blocked_days', (
        select coalesce(jsonb_agg(day order by day), '[]') from app.blocked_days where item_id = item.id and is_on and day >= app.today(item.campus_id)
      )) else '{}' end
    end,
    -- Days and places say where a student will be, so a guest does not get them.
    'gift', case when item.gift_days is not null then jsonb_build_object('ask_until', item.ask_until) || case
      when viewer is null then '{}' else jsonb_build_object(
        'days', item.gift_days, 'meet_days', item.gift_meet_days, 'note', item.gift_note,
        'places', (
          select coalesce(jsonb_agg(place.name order by place.position, place.name), '[]')
          from app.campus_places place where place.id = any (item.gift_places) and place.is_open
        )
      ) end end,
    -- The owner changes the listing with these ids.
    'place_ids', case when is_mine then to_jsonb(item.gift_places) end,
    'owner', case when viewer is not null then app.person(item.owner_id) end
  );
end;
$$;

create or replace function app.save_item(p_id uuid, p_key uuid, p_student uuid, p_item jsonb) returns void
language plpgsql volatile set search_path = '' as $$
declare
  campus uuid;
  swap jsonb := nullif(p_item -> 'swap', 'null');
  gift jsonb := nullif(p_item -> 'gift', 'null');
  sell jsonb := nullif(p_item -> 'sell', 'null');
  lend jsonb := nullif(p_item -> 'lend', 'null');
  price bigint;
  places uuid[];
  photo_count int;
begin
  if jsonb_typeof(p_item) is distinct from 'object' or p_item - array[
    'title', 'type', 'size', 'size_is_estimate', 'measurements', 'color', 'material', 'brand', 'description',
    'condition', 'photos', 'swap', 'gift', 'sell', 'lend', 'is_mine_and_genuine'
  ] <> '{}' then
    raise exception 'item_invalid';
  end if;

  if coalesce(btrim(p_item ->> 'title'), '') = '' then raise exception 'title_missing'; end if;
  if p_item ->> 'type' is null then raise exception 'type_missing'; end if;
  if coalesce(btrim(p_item ->> 'size'), '') = '' then raise exception 'size_missing'; end if;
  if p_item ->> 'color' is null then raise exception 'color_missing'; end if;
  if p_item ->> 'condition' is null then raise exception 'condition_missing'; end if;
  if num_nonnulls(swap, gift, sell, lend) = 0 then raise exception 'way_missing'; end if;
  if (p_item ->> 'is_mine_and_genuine')::boolean is not true then raise exception 'promise_missing'; end if;
  photo_count := jsonb_array_length(p_item -> 'photos');
  if coalesce(photo_count, 0) < 2 then raise exception 'photos_missing'; end if;

  if photo_count > 8
    or not app.is_item_choice('types', p_item ->> 'type')
    or not app.is_item_choice('colors', p_item ->> 'color')
    or not app.is_item_choice('conditions', p_item ->> 'condition')
    or (p_item ->> 'material' is not null and not app.is_item_choice('materials', p_item ->> 'material'))
    or swap - array['kinds', 'sizes', 'wish'] <> '{}'
    or gift - array['days', 'meet_days', 'places', 'note'] <> '{}'
    or sell - array['cents'] <> '{}' or (sell is not null and num_nonnulls(swap, gift) > 0)
    or lend - array['cents', 'value_cents', 'hours'] <> '{}' or (lend is not null and num_nonnulls(swap, gift, sell) > 0) then
    raise exception 'item_invalid';
  end if;

  price := (sell ->> 'cents')::bigint;
  if sell is not null and price is null then raise exception 'item_invalid'; end if;
  -- The same price again is no new sale, so a seller can always correct a description.
  if price is distinct from (select price_cents from app.items where id = p_id) and price is not null then
    perform app.check_price(p_student, price);
  end if;
  if lend is not null and not exists (
    select 1 from app.items where id = p_id and lend_cents = (lend ->> 'cents')::bigint and value_cents = (lend ->> 'value_cents')::bigint
  ) then
    perform app.check_lend(p_student, lend);
  end if;

  select campus_id into campus from app.students where id = p_student;
  if gift is not null then
    select coalesce(array_agg(distinct value::uuid), '{}') into places
    from jsonb_array_elements_text(gift -> 'places') as item (value);
    if exists (
      select 1 from unnest(places) as choice (id)
      where not exists (
        select 1 from app.campus_places place
        where place.id = choice.id and place.is_open and place.campus_id = campus
      )
    ) then
      raise exception 'item_invalid';
    end if;
  end if;

  insert into app.items as item (
    id, owner_id, campus_id, request_key, title, type, size, size_is_estimate, measurements, color, material, brand,
    description, condition, swap_kinds, swap_sizes, swap_wish, gift_days, gift_meet_days, gift_places, gift_note, ask_until, price_cents,
    lend_cents, value_cents, lend_hours
  ) values (
    p_id, p_student, campus, p_key, btrim(p_item ->> 'title'), p_item ->> 'type', btrim(p_item ->> 'size'),
    coalesce((p_item ->> 'size_is_estimate')::boolean, false), coalesce(nullif(p_item -> 'measurements', 'null'), '{}'),
    p_item ->> 'color', p_item ->> 'material', nullif(btrim(p_item ->> 'brand'), ''),
    coalesce(btrim(p_item ->> 'description'), ''), p_item ->> 'condition',
    case when swap is not null then app.item_choice_list('swap_kinds', swap -> 'kinds') end,
    case when swap is not null then app.item_choice_list('swap_sizes', swap -> 'sizes') end,
    case when swap is not null then coalesce(btrim(swap ->> 'wish'), '') end,
    (gift ->> 'days')::int,
    case when gift is not null then array(select distinct value from jsonb_array_elements_text(gift -> 'meet_days') as day (value)) end,
    places,
    case when gift is not null then coalesce(btrim(gift ->> 'note'), '') end,
    now() + make_interval(days => (gift ->> 'days')::int), price,
    (lend ->> 'cents')::bigint, (lend ->> 'value_cents')::bigint, (lend ->> 'hours')::int
  )
  on conflict (id) do update set
    title = excluded.title, type = excluded.type, size = excluded.size, size_is_estimate = excluded.size_is_estimate,
    measurements = excluded.measurements, color = excluded.color, material = excluded.material, brand = excluded.brand,
    description = excluded.description, condition = excluded.condition, swap_kinds = excluded.swap_kinds,
    swap_sizes = excluded.swap_sizes, swap_wish = excluded.swap_wish, gift_days = excluded.gift_days,
    gift_meet_days = excluded.gift_meet_days, gift_places = excluded.gift_places, gift_note = excluded.gift_note,
    -- A small correction does not give the gift more time. A new number of days does, and so does saving it after the end.
    ask_until = case
      when item.gift_days = excluded.gift_days and item.ask_until > now() then item.ask_until
      else excluded.ask_until
    end,
    price_cents = excluded.price_cents, lend_cents = excluded.lend_cents, value_cents = excluded.value_cents,
    lend_hours = excluded.lend_hours, changed_at = now();

  update app.photos set item_id = null, position = null
  where item_id = p_id and id not in (
    select (photo.value ->> 'id')::uuid from jsonb_array_elements(p_item -> 'photos') as photo (value)
  );
  update app.photos photo set item_id = p_id, part = chosen.value ->> 'part', position = chosen.position
  from jsonb_array_elements(p_item -> 'photos') with ordinality as chosen (value, position)
  where photo.id = (chosen.value ->> 'id')::uuid and photo.owner_id = p_student and photo.stored_at is not null
    and photo.deleted_at is null and (photo.item_id is null or photo.item_id = p_id);
  if (select count(*) from app.photos where item_id = p_id) <> photo_count then
    raise exception 'photo_unknown';
  end if;
  if exists (select 1 from app.photos where item_id = p_id and part is null) then
    raise exception 'item_invalid';
  end if;
exception
  when data_exception or check_violation or not_null_violation then
    raise exception 'item_invalid';
end;
$$;

-- Only a lender who is ready to earn has visible items to borrow, like a seller.
drop trigger hide_unready on app.items;
create trigger hide_unready before insert or update of state, price_cents, lend_cents on app.items for each row
  when ((new.price_cents is not null or new.lend_cents is not null) and new.state in ('active', 'waiting')) execute function app.hide_unready();
create or replace function app.seller_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  update app.items set state = 'active'
  where owner_id = new.student_id and (price_cents is not null or lend_cents is not null) and state = case when app.can_sell(new.student_id) then 'waiting' else 'active' end;
  if not (select can_finish from app.earning_status(new.student_id)) then
    perform app.end_exchange(id, 'seller_paused', null, null, null) from app.exchanges
    where owner_id = new.student_id and kind in ('sale', 'loan') and state = 'open';
  end if;
  return null;
end;
$$;

create or replace function app.own_item(p_student uuid, p_item_id uuid) returns app.items
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
begin
  select * into item from app.items where id = p_item_id and owner_id = p_student for update;
  if item.id is null then raise exception 'not_found'; end if;
  if item.state in ('reserved', 'exchanged') or app.loan_of(item.id) is not null then raise exception 'item_reserved'; end if;
  if item.state = 'held' then raise exception 'item_held'; end if;
  return item;
end;
$$;

create function api.save_days_v1(p_item_id uuid, p_days date[], p_hours int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  item app.items;
begin
  select * into item from app.items where id = p_item_id and owner_id = me and lend_cents is not null and state <> 'removed' for update;
  if item.id is null then raise exception 'not_found'; end if;
  if p_hours is null or p_hours not in (24, 48, 72) or cardinality(p_days) > 100 then raise exception 'loan_days_invalid'; end if;
  update app.items set lend_hours = p_hours, changed_at = now() where id = item.id;
  update app.blocked_days set is_on = false where item_id = item.id and is_on and day <> all (coalesce(p_days, '{}'));
  insert into app.blocked_days (item_id, day) select distinct item.id, day from unnest(p_days) as day where day is not null
  on conflict (item_id, day) do update set is_on = true;
  return api.item_v1(item.id);
end;
$$;
grant execute on function api.save_days_v1(uuid, date[], int) to authenticated;

-- The request ---------------------------------------------------------------------------------------------------------------
drop function app.new_offer(uuid, uuid, uuid, text, text, text[]);
create function app.new_offer(p_me uuid, p_key uuid, p_item uuid, p_kind text, p_message text, p_days text[], p_first date default null, p_last date default null) returns uuid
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

create function api.request_loan_v1(p_key uuid, p_item_id uuid, p_first_day date, p_last_day date, p_total_cents bigint, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer_id uuid;
  offer app.offers;
begin
  perform app.check_borrowing_open();
  offer_id := app.new_offer(me, p_key, p_item_id, 'loan', p_message, null, p_first_day, p_last_day);
  select * into offer from app.offers where id = offer_id;
  if offer.price_cents + offer.fee_cents is distinct from p_total_cents then raise exception 'price_changed'; end if;
  return jsonb_build_object('id', offer.id);
end;
$$;
grant execute on function api.request_loan_v1(uuid, uuid, date, date, bigint, text) to authenticated;

create or replace function app.offer_json(p_offer app.offers, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_offer.id, 'kind', p_offer.kind, 'state', app.offer_state(p_offer), 'is_mine', p_offer.asker_id = p_me,
    'other', app.person(case when p_offer.asker_id = p_me then p_offer.owner_id else p_offer.asker_id end),
    'item', (select app.card(item) from app.items item where item.id = p_offer.item_id),
    'gives', (
      select coalesce(jsonb_agg(app.card(item) order by item.published_at desc), '[]')
      from app.offer_items given join app.items item on item.id = given.item_id
      where given.offer_id = p_offer.id
    ),
    'message', p_offer.message, 'meet_days', p_offer.meet_days, 'created_at', p_offer.created_at,
    'answer_by', p_offer.answer_by, 'price', app.price_json(p_offer.price_cents, p_offer.fee_cents),
    'loan', case when p_offer.kind = 'loan' then jsonb_build_object(
      'first_day', p_offer.first_day, 'last_day', p_offer.last_day, 'value_cents', p_offer.value_cents,
      'idea', case when p_offer.idea_first_day is not null then jsonb_build_object(
        'first_day', p_offer.idea_first_day, 'last_day', p_offer.idea_first_day + (p_offer.last_day - p_offer.first_day)) end,
      'borrowed', (select count(*) from app.loans where borrower_id = p_offer.asker_id and picked_up_at is not null),
      'late', (select count(*) from app.loans where borrower_id = p_offer.asker_id and overdue_at is not null)
    ) end,
    'exchange_id', (select id from app.exchanges where offer_id = p_offer.id)
  );
$$;

-- Both said yes to these days. The item can still be borrowed on other days, so it is not reserved.
create function app.plan_loan(p_offer app.offers, p_first date) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
  last date := p_first + (p_offer.last_day - p_offer.first_day);
  starts timestamptz := app.moment_of(p_offer.campus_id, p_first, 0);
  ends timestamptz := app.moment_of(p_offer.campus_id, last, app.most('return_hour'));
  exchange uuid;
  other app.offers;
begin
  perform app.check_borrowing_open();
  perform app.check_seller(p_offer.owner_id);
  -- First the item and then the student, always. So two days are never promised twice, and nobody gets two loans at once.
  select * into item from app.items where id = p_offer.item_id for update;
  if item.state not in ('active', 'paused') then raise exception 'item_taken'; end if;
  perform app.check_days(item, p_first, last);
  perform 1 from app.students where id = p_offer.asker_id for update;
  if app.borrow_stop(p_offer.asker_id) is not null then raise exception 'borrower_busy'; end if;

  insert into app.exchanges (campus_id, offer_id, kind, owner_id, asker_id, meet_before)
  values (p_offer.campus_id, p_offer.id, 'loan', p_offer.owner_id, p_offer.asker_id,
    least(app.moment_of(p_offer.campus_id, p_first + 1, 0), ends - interval '1 hour')) returning id into exchange;
  insert into app.exchange_items (exchange_id, item_id, from_id, card, is_open) values (exchange, item.id, item.owner_id, app.card(item), false);
  insert into app.exchange_people (exchange_id, student_id) values (exchange, p_offer.owner_id), (exchange, p_offer.asker_id);
  insert into app.loans (exchange_id, campus_id, item_id, lender_id, borrower_id, first_day, last_day, pickup_from, return_by, due_at,
    rental_cents, fee_cents, value_cents)
  values (exchange, p_offer.campus_id, item.id, p_offer.owner_id, p_offer.asker_id, p_first, last, starts, ends, ends,
    p_offer.price_cents, p_offer.fee_cents, p_offer.value_cents);
  update app.offers set state = 'accepted', answered_at = now() where id = p_offer.id;

  for other in select * from app.offers where item_id = item.id and kind = 'loan' and state = 'waiting' order by id for update loop
    begin
      perform app.check_days(item, other.first_day, other.last_day);
    exception when raise_exception then
      update app.offers set state = 'not_chosen', answered_at = now() where id = other.id;
      perform app.tell(other.asker_id, 'not_chosen', jsonb_build_object('item_id', item.id, 'offer_id', other.id), other.owner_id);
    end;
  end loop;
  return jsonb_build_object('state', 'accepted', 'exchange_id', exchange);
end;
$$;

create or replace function api.answer_offer_v1(p_offer_id uuid, p_accept boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer app.offers;
  exchange uuid;
  wanted uuid[];
  part uuid;
  planned jsonb;
begin
  select * into offer from app.offers where id = p_offer_id and owner_id = me for update;
  if offer.id is null then raise exception 'not_found'; end if;
  if p_accept and offer.state = 'accepted' then
    return jsonb_build_object('state', 'accepted', 'exchange_id', (select id from app.exchanges where offer_id = offer.id));
  end if;
  if not p_accept and offer.state = 'declined' then return jsonb_build_object('state', 'declined'); end if;
  -- A giver can come back to a student who was not chosen the first time.
  if not (app.offer_state(offer) = 'waiting' or (offer.kind = 'gift' and offer.state = 'not_chosen')) then
    raise exception 'offer_ended';
  end if;

  if not p_accept then
    update app.offers set state = 'declined', answered_at = now() where id = offer.id;
    perform app.tell(offer.asker_id, 'offer_declined',
      jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id), me);
    return jsonb_build_object('state', 'declined');
  end if;

  if offer.asker_id = any (app.blocked_pairs(me)) then raise exception 'offer_ended'; end if;
  if offer.kind = 'loan' then
    planned := app.plan_loan(offer, offer.first_day);
    perform app.tell(offer.asker_id, 'offer_accepted', jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id,
      'exchange_id', planned ->> 'exchange_id'), me);
    return planned;
  end if;
  if offer.kind = 'sale' then
    perform app.check_seller(me);
    -- The lock makes a second "yes" of the same seller wait, so the sum is right.
    perform 1 from app.students where id = me for update;
    if offer.price_cents + (
      select coalesce(sum(item_cents), 0) from app.payments
      where seller_id = me and kind = 'price' and state in ('waiting', 'held', 'taking', 'charged') and created_at > now() - interval '30 days'
    ) > app.most_cents(me, 'month_cents') then
      raise exception 'month_limit';
    end if;
  end if;
  select array_agg(id order by id) into wanted from (
    select offer.item_id as id union select item_id from app.offer_items where offer_id = offer.id
  ) as items;
  -- Always in the same order, so two students who accept at the same moment never wait for each other.
  perform 1 from app.items where id = any (wanted) order by id for update;
  if exists (
    select 1 from app.items where id = any (wanted) and not (state = 'active' or (state = 'paused' and owner_id = me))
  ) then
    raise exception 'item_taken';
  end if;

  insert into app.exchanges (campus_id, offer_id, kind, owner_id, asker_id, meet_before)
  values (offer.campus_id, offer.id, offer.kind, me, offer.asker_id, now() + case when offer.kind = 'sale'
    then make_interval(hours => app.most('pay_hours'), days => app.most('sale_meet_days'))
    else make_interval(days => app.most('meet_days')) end)
  returning id into exchange;
  insert into app.exchange_items (exchange_id, item_id, from_id, card)
  select exchange, item.id, item.owner_id, app.card(item) from app.items item where item.id = any (wanted);
  insert into app.exchange_people (exchange_id, student_id) values (exchange, me), (exchange, offer.asker_id);
  update app.items set state = 'reserved', changed_at = now() where id = any (wanted);
  if offer.kind = 'sale' then
    insert into app.payments (campus_id, exchange_id, buyer_id, seller_id, item_cents, fee_cents, total_cents, pay_until)
    values (offer.campus_id, exchange, offer.asker_id, me, offer.price_cents, offer.fee_cents,
      offer.price_cents + offer.fee_cents, now() + make_interval(hours => app.most('pay_hours')));
  end if;
  update app.offers set state = 'accepted', answered_at = now() where id = offer.id;
  foreach part in array wanted loop
    perform app.end_offers(part, offer.id, case when part = offer.item_id then 'not_chosen' else 'item_gone' end);
  end loop;
  perform app.tell(offer.asker_id, case when offer.kind = 'sale' then 'sale_accepted' else 'offer_accepted' end,
    jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id, 'exchange_id', exchange), me);
  return jsonb_build_object('state', 'accepted', 'exchange_id', exchange);
end;
$$;

-- "These days are not possible, but these are."
create function api.suggest_days_v1(p_offer_id uuid, p_first_day date) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer app.offers;
  item app.items;
begin
  select * into offer from app.offers where id = p_offer_id and owner_id = me and kind = 'loan' for update;
  if offer.id is null then raise exception 'not_found'; end if;
  if app.offer_state(offer) <> 'waiting' then raise exception 'offer_ended'; end if;
  select * into item from app.items where id = offer.item_id;
  perform app.check_days(item, p_first_day, p_first_day + (offer.last_day - offer.first_day));
  if offer.idea_first_day is distinct from p_first_day then
    -- Now the borrower needs time to answer.
    update app.offers set idea_first_day = p_first_day, answer_by = least(now() + make_interval(hours => app.most('answer_hours')),
      app.moment_of(offer.campus_id, p_first_day, 12)) where id = offer.id returning * into offer;
    perform app.tell(offer.asker_id, 'loan_days', jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id), me);
  end if;
  return app.offer_json(offer, me);
end;
$$;
grant execute on function api.suggest_days_v1(uuid, date) to authenticated;

create function api.answer_days_v1(p_offer_id uuid, p_take boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer app.offers;
  planned jsonb;
begin
  select * into offer from app.offers where id = p_offer_id and asker_id = me and idea_first_day is not null for update;
  if offer.id is null then raise exception 'not_found'; end if;
  if offer.state = 'accepted' then
    return jsonb_build_object('state', 'accepted', 'exchange_id', (select id from app.exchanges where offer_id = offer.id));
  end if;
  if not p_take then return api.withdraw_offer_v1(offer.id); end if;
  if app.offer_state(offer) <> 'waiting' or offer.owner_id = any (app.blocked_pairs(me)) then raise exception 'offer_ended'; end if;
  planned := app.plan_loan(offer, offer.idea_first_day);
  perform app.tell(offer.owner_id, 'offer_accepted', jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id,
    'exchange_id', planned ->> 'exchange_id'), me);
  return planned;
end;
$$;
grant execute on function api.answer_days_v1(uuid, boolean) to authenticated;

-- The exchange ----------------------------------------------------------------------------------------------------------------
-- The price, like in a sale. The hold of a loan has its own function.
create or replace function app.payment_of(p_exchange uuid) returns app.payments
language sql stable set search_path = '' as $$
  select * from app.payments where exchange_id = p_exchange and kind = 'price' order by created_at desc limit 1;
$$;

create function app.hold_of(p_exchange uuid) returns app.payments
language sql stable set search_path = '' as $$
  select * from app.payments where exchange_id = p_exchange and kind = 'hold'
  order by state in ('held', 'taking') desc, created_at desc limit 1;
$$;

create function app.is_out(p_exchange uuid) returns boolean
language sql stable set search_path = '' as $$ select exists (select 1 from app.loans where exchange_id = p_exchange and picked_up_at is not null) $$;

-- Both, or only the holds: after the handoff the price stays.
create or replace function app.release_payment(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  payment app.payments;
begin
  for payment in
    update app.payments set state = case when intent is null then 'released' else 'releasing' end
    where exchange_id = p_exchange and state in ('waiting', 'held') returning *
  loop
    if payment.intent is not null then
      perform app.add_job('release_payment', payment.intent, jsonb_build_object('intent', payment.intent));
    end if;
  end loop;
end;
$$;

create or replace function app.end_exchange(p_exchange uuid, p_kind text, p_by uuid, p_reason text, p_message text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  person uuid;
begin
  perform 1 from app.exchanges where id = p_exchange for update;
  -- A borrowed item must come back. Nothing ends this loan except the return, or a decision of a person.
  if (select state from app.payment_of(p_exchange)) = 'taking' or app.is_out(p_exchange) then return; end if;
  update app.exchanges set state = 'cancelled', ended_at = now(), end_kind = p_kind, end_by = p_by,
    end_reason = p_reason, end_message = nullif(btrim(p_message), '')
  where id = p_exchange and state = 'open' returning * into exchange;
  if exchange.id is null then return; end if;
  perform app.release_payment(p_exchange);

  -- Who ends it decides later about the own listing. When an item was not as described, its listing waits
  -- until the owner has corrected it. Every other item is free again.
  update app.items item set changed_at = now(), state = case
    when p_kind in ('too_late', 'not_paid', 'seller_paused') then 'active'
    when (p_kind = 'not_as_described') <> (part.from_id is not distinct from p_by) then 'paused'
    else 'active' end
  from app.exchange_items part
  where part.exchange_id = p_exchange and item.id = part.item_id and item.state = 'reserved';
  -- The lender decides when to open these days again.
  if exchange.kind = 'loan' and p_by is not distinct from exchange.owner_id then
    insert into app.blocked_days (item_id, day) select loan.item_id, day::date
    from app.loans loan cross join generate_series(loan.first_day, loan.last_day, interval '1 day') as day
    where loan.exchange_id = p_exchange and loan.item_id is not null on conflict (item_id, day) do update set is_on = true;
  end if;
  update app.exchange_items set is_open = false where exchange_id = p_exchange;
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = p_exchange;

  foreach person in array array_remove(array[exchange.owner_id, exchange.asker_id], null) loop
    if person is distinct from p_by then
      perform app.tell(person, 'exchange_ended', jsonb_build_object('exchange_id', p_exchange,
        'item_id', (select item_id from app.exchange_items where exchange_id = p_exchange limit 1)),
        case when p_kind = 'cancelled' then p_by end);
    end if;
  end loop;
end;
$$;

create or replace function app.my_exchange(p_me uuid, p_id uuid, p_open boolean default true) returns app.exchanges
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
begin
  select * into exchange from app.exchanges where id = p_id and p_me in (owner_id, asker_id) for update;
  if exchange.id is null then raise exception 'not_found'; end if;
  -- Half a day more, so nobody is interrupted during a meetup on the last evening.
  if exchange.state = 'open' and exchange.meet_before < now() - interval '12 hours'
    and not app.is_out(p_id) then
    perform app.end_exchange(p_id, 'too_late', null, null, null);
    select * into exchange from app.exchanges where id = p_id;
  end if;
  if exchange.state = 'open' and exchange.kind = 'sale' and exists (
    select 1 from app.payment_of(p_id) where state in ('waiting', 'ended') and pay_until < now()
  ) then
    perform app.end_exchange(p_id, 'not_paid', null, null, null);
    select * into exchange from app.exchanges where id = p_id;
  end if;
  if p_open and exchange.state <> 'open' then raise exception 'exchange_ended'; end if;
  return exchange;
end;
$$;

create function app.loan_json(p_exchange app.exchanges, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'state', case
      when p_exchange.state = 'cancelled' then 'cancelled'
      when p_exchange.state = 'done' then 'complete'
      when loan.returned_at is not null then 'returned'
      when loan.picked_up_at is not null then 'borrowed'
      else 'planned' end,
    'is_overdue', p_exchange.state = 'open' and app.is_overdue(loan),
    'first_day', loan.first_day, 'last_day', loan.last_day, 'return_by', loan.return_by,
    'value_cents', loan.value_cents, 'rental_cents', loan.rental_cents, 'fee_cents', loan.fee_cents,
    'total_cents', loan.rental_cents + loan.fee_cents, 'picked_up_at', loan.picked_up_at, 'returned_at', loan.returned_at,
    'inspect_until', loan.inspect_until, 'inspects', loan.inspects, 'lender_was_absent', loan.absent_at is not null,
    'hold', (select jsonb_build_object('state', hold.state, 'cents', hold.total_cents, 'until', hold.capture_before)
      from app.hold_of(p_exchange.id) as hold where hold.id is not null)
  ) from app.loans loan where loan.exchange_id = p_exchange.id;
$$;

create or replace function app.exchange_json(p_id uuid, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', exchange.id, 'number', exchange.number, 'kind', exchange.kind, 'state', exchange.state,
    'is_owner', exchange.owner_id is not distinct from p_me, 'other', app.person(app.other(exchange, p_me)),
    'gives', (select coalesce(jsonb_agg(card order by card ->> 'title'), '[]') from app.exchange_items
      where exchange_id = p_id and from_id is not distinct from p_me),
    'receives', (select coalesce(jsonb_agg(card order by card ->> 'title'), '[]') from app.exchange_items
      where exchange_id = p_id and from_id is distinct from p_me),
    'item_id', (select item_id from app.offers where id = exchange.offer_id),
    'review', app.review_json(exchange, p_me),
    'created_at', exchange.created_at, 'meet_before', exchange.meet_before, 'ended_at', exchange.ended_at,
    'payment', (select app.price_json(payment.item_cents, payment.fee_cents) || jsonb_build_object(
      'state', payment.state, 'pay_until', payment.pay_until, 'is_mine', payment.buyer_id is not distinct from p_me
    ) from app.payment_of(p_id) as payment where payment.id is not null),
    'loan', app.loan_json(exchange, p_me),
    'plan', app.plan_json(p_id, 'agreed', p_me), 'idea', app.plan_json(p_id, 'waiting', p_me),
    'changes_left', greatest(app.most('plan_changes') - exchange.plan_changes, 0),
    'may_leave_at', app.wait_until(p_id, p_me),
    'campus', (select short_name from app.campuses where id = exchange.campus_id),
    'police_phone', (select police_phone from app.campuses where id = exchange.campus_id),
    'me', (select app.exchange_person_json(person) from app.exchange_people person
      where person.exchange_id = p_id and person.student_id = p_me),
    'them', (select app.exchange_person_json(person) from app.exchange_people person
      where person.exchange_id = p_id and person.student_id <> p_me),
    -- Who felt unsafe or blocked somebody is protected. The other student reads only that it ended.
    'end', case when exchange.state = 'cancelled' then jsonb_build_object(
      'kind', case
        when exchange.end_kind in ('unsafe', 'blocked') and exchange.end_by is distinct from p_me then 'ended'
        else exchange.end_kind end,
      'by_me', exchange.end_by is not distinct from p_me,
      'message', case when exchange.end_kind in ('unsafe', 'blocked') then null else exchange.end_message end
    ) end
  )
  from app.exchanges exchange where exchange.id = p_id;
$$;

create or replace function app.check_ready(p_exchange app.exchanges, p_me uuid) returns void
language plpgsql stable set search_path = '' as $$
declare
  loan app.loans;
begin
  select * into loan from app.loans where exchange_id = p_exchange.id;
  if loan.picked_up_at is not null then
    if not exists (select 1 from app.exchange_photos where exchange_id = p_exchange.id and at_return and stored_at is not null) then
      raise exception 'photos_first';
    end if;
    return;
  end if;
  if loan.return_by < now() then raise exception 'too_late'; end if;
  if p_exchange.kind = 'loan' and (
    (app.hold_of(p_exchange.id)).state is distinct from 'held' or (app.payment_of(p_exchange.id)).state is distinct from 'held'
  ) then
    raise exception 'payment_first';
  end if;
  if p_exchange.kind = 'sale' and (select state from app.payment_of(p_exchange.id)) is distinct from 'held' then
    raise exception 'payment_first';
  end if;
  if app.receives(p_exchange.id, p_me) and not exists (
    select 1 from app.exchange_people
    where exchange_id = p_exchange.id and student_id = p_me and checked_at is not null
  ) then
    raise exception 'check_first';
  end if;
  if p_exchange.kind in ('swap', 'loan') and exists (
    select 1 from app.exchange_people where exchange_id = p_exchange.id and photos_ok_at is null
  ) then
    raise exception 'photos_first';
  end if;
end;
$$;

create or replace function api.suggest_plan_v1(
  p_exchange_id uuid, p_place_id uuid, p_starts_at timestamptz, p_sign text, p_note text
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
  loan app.loans;
  latest timestamptz := exchange.meet_before;
begin
  select * into loan from app.loans where exchange_id = exchange.id;
  if loan.returned_at is not null then raise exception 'plan_invalid'; end if;
  -- The pickup is on the first day. A plan never moves the return time. After it, both can still meet soon.
  if loan.picked_up_at is null and p_starts_at < loan.pickup_from then raise exception 'plan_invalid'; end if;
  if loan.picked_up_at is not null then
    latest := case when loan.return_by > now() and loan.absent_at is null then loan.return_by else now() + interval '3 days' end;
  end if;
  if exchange.kind = 'sale' and (select state from app.payment_of(exchange.id)) is distinct from 'held' then
    raise exception 'payment_first';
  end if;
  if p_starts_at is null or p_starts_at < now() or p_starts_at > latest
    or length(p_sign) > 100 or length(p_note) > 200 or not exists (
      select 1 from app.campus_places where id = p_place_id and campus_id = exchange.campus_id and is_open
    ) then
    raise exception 'plan_invalid';
  end if;
  if exchange.plan_changes >= app.most('plan_changes')
    and exists (select 1 from app.plans where exchange_id = exchange.id and state = 'agreed') then
    raise exception 'too_many_changes';
  end if;
  update app.plans set state = 'replaced' where exchange_id = exchange.id and state = 'waiting';
  insert into app.plans (exchange_id, by_id, place_id, starts_at, note)
  values (exchange.id, me, p_place_id, p_starts_at, btrim(coalesce(p_note, '')));
  update app.exchange_people set sign = btrim(p_sign)
  where exchange_id = exchange.id and student_id = me and p_sign is not null;
  perform app.tell(app.other(exchange, me), 'plan_new', jsonb_build_object('exchange_id', exchange.id), me);
  return app.exchange_json(exchange.id, me);
end;
$$;

create or replace function api.agree_plan_v1(p_plan_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges;
  plan app.plans;
begin
  select * into plan from app.plans where id = p_plan_id;
  exchange := app.my_exchange(me, plan.exchange_id);
  -- Again, now with the lock: the other student may have suggested something new in this moment.
  select * into plan from app.plans where id = p_plan_id;
  if plan.state = 'agreed' then return app.exchange_json(exchange.id, me); end if;
  if plan.by_id is not distinct from me then raise exception 'not_found'; end if;
  if plan.state <> 'waiting' or plan.starts_at < now() then raise exception 'plan_old'; end if;

  update app.plans set state = 'replaced' where exchange_id = exchange.id and state = 'agreed';
  if found then
    update app.exchanges set plan_changes = plan_changes + 1 where id = exchange.id;
  end if;
  update app.plans set state = 'agreed' where id = plan.id;
  update app.exchange_people set arrived_at = null, late_minutes = null, missed_at = null where exchange_id = exchange.id;
  update app.loans set due_at = plan.starts_at where exchange_id = exchange.id and absent_at is not null and returned_at is null;
  perform app.tell(plan.by_id, 'plan_agreed', jsonb_build_object('exchange_id', exchange.id), me);
  return app.exchange_json(exchange.id, me);
end;
$$;

create or replace function api.missed_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
  other uuid := app.other(exchange, me);
begin
  if exists (
    select 1 from app.exchange_people where exchange_id = exchange.id and student_id = other and missed_at is not null
  ) then
    return app.exchange_json(exchange.id, me);
  end if;
  if coalesce(app.wait_until(exchange.id, me) > now(), true) then raise exception 'too_early'; end if;
  if exists (
    select 1 from app.exchange_people where exchange_id = exchange.id and student_id = other and arrived_at is not null
  ) then
    raise exception 'has_arrived';
  end if;
  -- At the return, the photos show that the borrower was there with the item. Then the loan is not overdue.
  if app.is_out(exchange.id) and me is not distinct from exchange.asker_id then
    perform app.check_ready(exchange, me);
    update app.loans set absent_at = coalesce(absent_at, now()), due_at = null where exchange_id = exchange.id and returned_at is null;
  end if;
  update app.plans set state = 'missed' where exchange_id = exchange.id and state = 'agreed';
  update app.exchange_people set missed_at = now() where exchange_id = exchange.id and student_id = other;
  perform app.tell(other, 'missed', jsonb_build_object('exchange_id', exchange.id), me);
  return app.exchange_json(exchange.id, me);
end;
$$;

create or replace function api.confirm_photos_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if exchange.kind not in ('swap', 'loan') or app.is_out(exchange.id) then raise exception 'nothing_to_check'; end if;
  if exists (
    select 1 from app.exchange_items part where part.exchange_id = exchange.id and not exists (
      select 1 from app.exchange_photos photo
      where photo.exchange_id = exchange.id and photo.item_id = part.item_id and photo.stored_at is not null
    )
  ) then
    raise exception 'photos_missing';
  end if;
  update app.exchange_people set photos_ok_at = now()
  where exchange_id = exchange.id and student_id = me and photos_ok_at is null;
  return app.exchange_json(exchange.id, me);
end;
$$;

create or replace function api.cancel_exchange_v1(p_exchange_id uuid, p_reason text, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
begin
  if exchange.state = 'cancelled' then return app.exchange_json(exchange.id, me); end if;
  if exchange.state = 'done' then raise exception 'exchange_ended'; end if;
  if (select state from app.payment_of(exchange.id)) = 'taking' then raise exception 'payment_running'; end if;
  if app.is_out(exchange.id) then raise exception 'loan_running'; end if;
  if p_reason is null or p_reason not in (
    'found_other',
    'keep', 'damaged', 'cannot_meet', 'not_needed', 'other_student', 'other', 'unsafe',
    'wrong_size', 'hidden_damage', 'a_copy', 'not_the_item'
  ) or length(p_message) > 300 then
    raise exception 'reason_invalid';
  end if;
  perform app.end_exchange(exchange.id, case
    when p_reason = 'unsafe' then 'unsafe'
    when p_reason in ('wrong_size', 'hidden_damage', 'a_copy', 'not_the_item') then 'not_as_described'
    else 'cancelled' end, me, p_reason, p_message);
  if p_reason = 'unsafe' and app.other(exchange, me) is not null then
    insert into app.blocks (student_id, blocked_id) values (me, app.other(exchange, me))
    on conflict (student_id, blocked_id) do update set is_on = true, blocked_at = now();
  end if;
  return app.exchange_json(exchange.id, me);
end;
$$;

create or replace function api.new_exchange_photo_v1(p_student uuid, p_exchange uuid, p_item uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges := app.my_exchange(p_student, p_exchange);
  photo uuid;
  loan app.loans;
begin
  if not exists (
    select 1 from app.exchange_items
    where exchange_id = p_exchange and item_id = p_item and (from_id is distinct from p_student or exchange.kind = 'loan')
  ) then
    raise exception 'not_found';
  end if;
  select * into loan from app.loans where exchange_id = p_exchange;
  if loan.returned_at is not null or (select count(photos_ok_at) from app.exchange_people where exchange_id = exchange.id) = 2 then
    raise exception 'photos_final';
  end if;
  if (select count(*) from app.exchange_photos where exchange_id = p_exchange and item_id = p_item and by_id = p_student
    and at_return = coalesce(loan.picked_up_at is not null, false)) >= 6 then
    raise exception 'too_many_photos';
  end if;
  insert into app.exchange_photos (exchange_id, item_id, by_id, at_return)
  values (p_exchange, p_item, p_student, coalesce(loan.picked_up_at is not null, false)) returning id into photo;
  return photo;
end;
$$;

create or replace function api.exchange_photos_v1(p_student uuid, p_exchange uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.my_exchange(p_student, p_exchange, false);
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'item_id', item_id, 'is_mine', by_id is not distinct from p_student,
      'taken_at', stored_at, 'at_return', at_return) order by at_return, stored_at, id), '[]')
    from app.exchange_photos where exchange_id = p_exchange and stored_at is not null
  );
end;
$$;

create or replace function app.finish_exchange(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  update app.exchanges set state = 'done', ended_at = now() where id = p_exchange;
  update app.items set state = 'exchanged', changed_at = now()
  where id in (select item_id from app.exchange_items where exchange_id = p_exchange)
    and not exists (select 1 from app.loans where exchange_id = p_exchange);
  update app.exchange_items set is_open = false where exchange_id = p_exchange;
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = p_exchange;
end;
$$;

-- Paying at the pickup ------------------------------------------------------------------------------------------------------------
-- First the hold, which the borrower confirms. Then the price, with the same card and without a second question.
create function app.begin_loan_payment(p_exchange app.exchanges, p_total_cents bigint, p_agreed boolean) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
  one app.payments;
  other app.payments := app.payment_of(p_exchange.id);
begin
  select * into loan from app.loans where exchange_id = p_exchange.id;
  if loan.picked_up_at is null and coalesce(other.state, '') <> 'taking' then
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

create function api.save_payer_v1(p_student uuid, p_customer text) returns text
language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into app.payers (student_id, customer) values (p_student, p_customer) on conflict (student_id) do nothing;
  return (select customer from app.payers where student_id = p_student);
end;
$$;
grant execute on function api.save_payer_v1(uuid, text) to service_role;

drop function api.begin_payment_v1(uuid, uuid, bigint);
create function api.begin_payment_v1(p_student uuid, p_exchange uuid, p_total_cents bigint, p_agreed boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges;
  payment app.payments;
begin
  select * into exchange from app.exchanges where id = p_exchange and asker_id = p_student and kind in ('sale', 'loan') for update;
  if exchange.id is null then raise exception 'not_found'; end if;
  if exchange.kind = 'loan' then return app.begin_loan_payment(exchange, p_total_cents, p_agreed); end if;
  payment := app.payment_of(exchange.id);
  if payment.state not in ('held', 'taking', 'charged') then
    if exchange.state <> 'open' or payment.pay_until < now() then raise exception 'exchange_ended'; end if;
    if payment.total_cents is distinct from p_total_cents then raise exception 'price_changed'; end if;
    perform app.check_payments_open();
    if not (select can_finish from app.earning_status(exchange.owner_id)) then raise exception 'seller_not_ready'; end if;
  end if;
  if payment.state = 'ended' then
    insert into app.payments (campus_id, exchange_id, buyer_id, seller_id, item_cents, fee_cents, tax_cents, total_cents, pay_until)
    values (payment.campus_id, exchange.id, payment.buyer_id, payment.seller_id, payment.item_cents, payment.fee_cents,
      payment.tax_cents, payment.total_cents, payment.pay_until) returning * into payment;
  end if;
  return jsonb_build_object('id', payment.id, 'state', payment.state, 'intent', payment.intent,
    'total_cents', payment.total_cents, 'exchange_id', exchange.id,
    'email', (select email from auth.users where id = p_student));
end;
$$;
grant execute on function api.begin_payment_v1(uuid, uuid, bigint, boolean) to service_role;

-- What the phone asks about: the open question first, then the newest payment.
create or replace function api.payment_intent_v1(p_student uuid, p_exchange uuid) returns text
language sql stable security definer set search_path = '' as $$
  select intent from app.payments where exchange_id = p_exchange and p_student in (buyer_id, seller_id)
  order by state = 'waiting' desc, created_at desc limit 1;
$$;

create function app.start_loan(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  update app.loans set picked_up_at = now() where exchange_id = p_exchange;
  -- The return begins from zero: a plan, both arrive, photos and a code.
  update app.exchanges set plan_changes = 0 where id = p_exchange;
  update app.plans set state = 'replaced' where exchange_id = p_exchange and state in ('waiting', 'agreed');
  update app.exchange_people set sign = '', arrived_at = null, late_minutes = null, missed_at = null, checked_at = null,
    photos_ok_at = null, code_hash = null, code_until = null where exchange_id = p_exchange;
  perform app.tell(person, 'loan_started', jsonb_build_object('exchange_id', p_exchange, 'item_id', item_id))
  from app.loans cross join unnest(array[lender_id, borrower_id]) as person where exchange_id = p_exchange;
end;
$$;

create or replace function api.update_payment_v1(p_intent text, p_facts jsonb, p_seen_at timestamptz) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
  exchange app.exchanges;
  about jsonb;
  status text := p_facts ->> 'status';
  loan app.loans;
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
    if exchange.kind = 'loan' then
      perform app.start_loan(exchange.id);
    else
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
  return case when is_short then 'too_short' else payment.state end;
end;
$$;

-- The return -----------------------------------------------------------------------------------------------------------------------
create function app.return_item(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  loan app.loans;
begin
  update app.loans one set returned_at = now(), inspect_until = now() + make_interval(hours => app.most('inspect_hours')),
    overdue_at = case when app.is_overdue(one) then coalesce(overdue_at, now()) else overdue_at end
  where exchange_id = p_exchange returning * into loan;
  update app.plans set state = 'replaced' where exchange_id = p_exchange and state in ('waiting', 'agreed');
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = p_exchange;
  perform app.tell(person, 'item_returned', jsonb_build_object('exchange_id', p_exchange, 'item_id', loan.item_id))
  from unnest(array[loan.lender_id, loan.borrower_id]) as person;
end;
$$;

create function app.complete_loan(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  perform app.finish_exchange(p_exchange);
  perform app.release_payment(p_exchange);
  perform app.tell(person, 'loan_done', jsonb_build_object('exchange_id', p_exchange, 'item_id', item_id))
  from app.loans cross join unnest(array[lender_id, borrower_id]) as person where exchange_id = p_exchange;
end;
$$;

create or replace function api.begin_handoff_v1(p_student uuid, p_exchange uuid, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges := app.my_exchange(p_student, p_exchange, false);
  payment app.payments := app.payment_of(p_exchange);
  result text;
begin
  if exchange.state = 'done' then return jsonb_build_object('result', 'done'); end if;
  if app.is_out(exchange.id) then
    if (select returned_at from app.loans where exchange_id = exchange.id) is null then
      perform app.check_ready(exchange, p_student);
      result := app.try_code(exchange, p_student, p_code);
      if result <> 'ok' then return jsonb_build_object('result', result); end if;
      perform app.return_item(exchange.id);
    end if;
    return jsonb_build_object('result', 'returned');
  end if;
  if exchange.state <> 'open' or exchange.kind not in ('sale', 'loan') then raise exception 'exchange_ended'; end if;
  if payment.state <> 'taking' then
    perform app.check_ready(exchange, p_student);
    result := app.try_code(exchange, p_student, p_code);
    if result <> 'ok' then return jsonb_build_object('result', result); end if;
    update app.payments set state = 'taking' where id = payment.id;
    perform app.add_job('take_payment', payment.intent, jsonb_build_object('intent', payment.intent, 'payment', payment.id));
    update app.jobs set run_at = now() + interval '1 minute' where kind = 'take_payment' and dedupe = payment.intent;
  end if;
  return jsonb_build_object('result', 'paying', 'payment_id', payment.id, 'intent', payment.intent, 'total_cents', payment.total_cents);
end;
$$;

create or replace function api.use_code_v1(p_exchange_id uuid, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  result text;
begin
  if exchange.state = 'done' then return jsonb_build_object('result', 'done'); end if;
  if exchange.state <> 'open' then raise exception 'exchange_ended'; end if;
  if exchange.kind in ('sale', 'loan') then raise exception 'app_too_old'; end if;
  perform app.check_ready(exchange, me);
  result := app.try_code(exchange, me, p_code);
  if result <> 'ok' then return jsonb_build_object('result', result); end if;
  perform app.finish_exchange(exchange.id);
  perform app.tell(app.other(exchange, me), 'exchange_done', jsonb_build_object('exchange_id', exchange.id), me);
  return jsonb_build_object('result', 'done');
end;
$$;

-- "Accept and complete" or "Inspect later".
create function api.finish_return_v1(p_exchange_id uuid, p_accept boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  loan app.loans;
begin
  select * into loan from app.loans where exchange_id = exchange.id and lender_id = me;
  if loan.exchange_id is null then raise exception 'not_found'; end if;
  if loan.returned_at is null then raise exception 'not_returned'; end if;
  if exchange.state = 'open' and p_accept then
    perform app.complete_loan(exchange.id);
  elsif exchange.state = 'open' and not loan.inspects then
    update app.loans set inspects = true where exchange_id = exchange.id;
    perform app.tell(loan.borrower_id, 'loan_inspect', jsonb_build_object('exchange_id', exchange.id, 'item_id', loan.item_id), me);
  end if;
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.finish_return_v1(uuid, boolean) to authenticated;

-- What happens by itself, every few minutes.
create function app.step_loans() returns void
language plpgsql volatile set search_path = '' as $$
declare
  one record;
  loan app.loans;
  about jsonb;
begin
  for one in
    select exchange.id from app.exchanges exchange join app.loans on exchange_id = exchange.id
    where exchange.state = 'open' and (picked_up_at is not null or exchange.meet_before < now() - interval '12 hours')
      and (returned_at is null or inspect_until < now())
    order by exchange.id limit 500
  loop
    -- One loan at a time, and never one that a student changes at this moment. The next round finds it again.
    perform 1 from app.exchanges where id = one.id and state = 'open' for update skip locked;
    continue when not found;
    select * into loan from app.loans where exchange_id = one.id;
    about := jsonb_build_object('exchange_id', one.id, 'item_id', loan.item_id);
    if loan.picked_up_at is null then
      perform app.end_exchange(one.id, 'too_late', null, null, null);
    elsif loan.returned_at is not null then
      perform app.complete_loan(one.id);
    elsif app.is_overdue(loan) then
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

-- The money ------------------------------------------------------------------------------------------------------------------------
-- From when a payment may go to the student who earned it. A loan had its own time to look at the item.
create function app.report_until(p_exchange app.exchanges, p_payment app.payments) returns timestamptz
language sql stable set search_path = '' as $$
  select p_exchange.ended_at + case when p_exchange.kind = 'loan' then interval '0' else make_interval(hours => app.most('report_hours')) end;
$$;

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
      and app.report_until(exchange, payment) <= now()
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
    'report_until', app.report_until(exchange, payment),
    'part', case when exchange.kind = 'loan' then payment.kind end,
    'ready_at', coalesce(transfer.ready_at, greatest(app.report_until(exchange, payment), payment.available_on)),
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
  where (payment.state = 'charged' and p_me in (payment.seller_id, payment.buyer_id)
      -- A rental price of $0 is no line for the lender.
      and (payment.item_cents > 0 or payment.buyer_id is not distinct from p_me))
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

create or replace function app.refund(p_exchange bigint, p_seller_cents bigint, p_fee_cents bigint, p_words text) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  payment app.payments;
  before record;
  tax bigint;
  one app.refunds;
begin
  select * into exchange from app.exchanges where number = p_exchange for update;
  select * into payment from app.payments where exchange_id = exchange.id and state = 'charged' and kind = 'price' for update;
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

-- The account ----------------------------------------------------------------------------------------------------------------------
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
