-- Selling: the price, the card hold, and the handoff. Figma sections 4, 5 and 6, and frame 5.32.
-- Rules: docs/engineering/payments.md. Cases 18 to 34 in docs/engineering/stripe-cases.md.
--
-- offer -> "yes" -> the buyer confirms the payment -> plan -> check -> code -> the money is taken -> done.
-- A hold is not money, so the ledger begins at the handoff. Only app.feature_flags.paid_deals opens all this.

-- Numbers that a person can change ------------------------------------------------------------------------

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days',
  'letters_per_day', 'letters_per_sender', 'campus_requests_per_day',
  'applications_per_day', 'applications_per_sender',
  'pay_hours', 'sale_meet_days', 'known_after', 'least_cents', 'deal_cents_new', 'deal_cents', 'month_cents_new', 'month_cents'
));
-- Proposals. The team decides them before paid_deals is switched on: docs/engineering/payment-recovery.md, "Limits".
insert into app.limits (name, most) values
  ('pay_hours', 24), ('sale_meet_days', 5), ('known_after', 3), ('least_cents', 100),
  ('deal_cents_new', 10000), ('deal_cents', 20000), ('month_cents_new', 30000), ('month_cents', 100000);

-- Items with a price ---------------------------------------------------------------------------------------

alter table app.items add column price_cents bigint check (price_cents > 0);
alter table app.items drop constraint items_check2;
alter table app.items add constraint items_one_way check (num_nonnulls(price_cents, swap_kinds, gift_days) = 1);
alter table app.items drop constraint items_state_check;
-- waiting: for sale, and Stripe has an open question for the seller. Nobody else sees it until then.
alter table app.items add constraint items_state_check
  check (state in ('active', 'paused', 'removed', 'reserved', 'exchanged', 'held', 'waiting'));

create function app.can_sell(p_student uuid) returns boolean
language sql stable set search_path = '' as $$ select can_start from app.earning_status(p_student) $$;

-- One rule for every way in which a listing can come back: only a seller who is ready has visible prices.
create function app.hide_unready() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.state := case when app.can_sell(new.owner_id) then 'active' else 'waiting' end;
  return new;
end;
$$;
create trigger hide_unready before insert or update of state, price_cents on app.items for each row
  when (new.price_cents is not null and new.state in ('active', 'waiting')) execute function app.hide_unready();

-- The fee, rounded to the nearest cent. Empty while nobody decided the prices.
create function app.fee_of(p_cents bigint) returns bigint
language sql stable set search_path = '' as $$
  select (p_cents * percent_hundredths + 5000) / 10000 + fixed_cents from app.price_rules where kind = 'purchase';
$$;
create function app.price_json(p_cents bigint, p_fee_cents bigint) returns jsonb
language sql immutable set search_path = '' as $$
  select case when p_cents is not null then jsonb_build_object(
    'item_cents', p_cents, 'fee_cents', p_fee_cents, 'total_cents', p_cents + p_fee_cents) end;
$$;

-- A student with some finished exchanges has higher limits.
create function app.most_cents(p_student uuid, p_what text) returns bigint
language sql stable set search_path = '' as $$
  select app.most(p_what || case when (
    select count(*) from app.exchanges where state = 'done' and p_student in (owner_id, asker_id)
  ) >= app.most('known_after') then '' else '_new' end);
$$;

-- Before a price is saved, and before a "yes". "earnings_old": our server asks Stripe first, then the app tries again.
create function app.check_seller(p_student uuid) returns void
language plpgsql stable set search_path = '' as $$
declare
  status record;
begin
  perform app.check_payments_open();
  if app.fee_of(1) is null then raise exception 'payments_closed'; end if;
  select * into status from app.earning_status(p_student);
  if not status.can_start then raise exception 'earnings_first'; end if;
  if status.seen_at < now() - interval '10 minutes' then raise exception 'earnings_old'; end if;
end;
$$;
create function app.check_price(p_student uuid, p_cents bigint) returns void
language plpgsql stable set search_path = '' as $$
begin
  perform app.check_seller(p_student);
  if p_cents < app.most('least_cents') then raise exception 'price_too_low'; end if;
  if p_cents > app.most_cents(p_student, 'deal_cents') then raise exception 'price_too_high'; end if;
end;
$$;

-- What a seller must know before writing a price.
create function api.selling_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('state', (select state from app.earning_status(me.id)),
    'least_cents', app.most('least_cents'), 'most_cents', app.most_cents(me.id, 'deal_cents'))
  from (select app.member() as id) as me;
$$;
grant execute on function api.selling_v1() to authenticated;

-- Payments ---------------------------------------------------------------------------------------------------

alter table app.offers drop constraint offers_kind_check;
alter table app.offers add constraint offers_kind_check check (kind in ('swap', 'gift', 'sale'));
-- What both agreed on. A new price or a new fee never changes an offer.
alter table app.offers add column price_cents bigint check (price_cents > 0);
alter table app.offers add column fee_cents bigint check (fee_cents >= 0);
alter table app.offers add check ((kind = 'sale') = (price_cents is not null) and (kind = 'sale') = (fee_cents is not null));
alter table app.exchanges drop constraint exchanges_kind_check;
alter table app.exchanges add constraint exchanges_kind_check check (kind in ('swap', 'gift', 'sale'));
alter table app.exchanges drop constraint exchanges_end_kind_check;
alter table app.exchanges add constraint exchanges_end_kind_check check (end_kind in (
  'cancelled', 'not_as_described', 'unsafe', 'blocked', 'too_late', 'not_paid', 'seller_paused'
));

create table app.payments (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references app.campuses (id),
  exchange_id uuid not null references app.exchanges (id),
  buyer_id uuid references app.students (id) on delete set null,
  seller_id uuid references app.students (id) on delete set null,
  item_cents bigint not null check (item_cents > 0),
  fee_cents bigint not null check (fee_cents >= 0),
  -- Zero until a tax adviser says what to collect. It has its own line from the first day.
  tax_cents bigint not null default 0 check (tax_cents >= 0),
  total_cents bigint not null check (total_cents = item_cents + fee_cents + tax_cents),
  -- waiting: the buyer must confirm. held: the bank holds the amount. taking: both confirmed, we take the money.
  -- charged: it was taken. releasing, released: cancelled, nothing was charged. ended: the hold ended by itself.
  state text not null default 'waiting' check (state in (
    'waiting', 'held', 'taking', 'charged', 'releasing', 'released', 'ended'
  )),
  -- The number at Stripe.
  intent text unique check (intent like 'pi\_%'),
  pay_until timestamptz not null,
  -- After this moment the bank ends the hold. Stripe tells us, we never calculate it.
  capture_before timestamptz,
  seen_at timestamptz,
  created_at timestamptz not null default clock_timestamp()
);
alter table app.payments enable row level security;
create policy both_students on app.payments for select to authenticated using ((select auth.uid()) in (buyer_id, seller_id));
create unique index payments_one_open on app.payments (exchange_id) where state in ('waiting', 'held', 'taking');
create index payments_exchange on app.payments (exchange_id, created_at desc);
create index payments_buyer on app.payments (buyer_id, created_at desc);
create index payments_seller on app.payments (seller_id, created_at desc);
create index payments_campus on app.payments (campus_id);
create index payments_unpaid on app.payments (pay_until) where state in ('waiting', 'ended');

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused',
  'earnings_ready', 'earnings_action_needed', 'earnings_paused', 'earnings_not_available',
  'buy_offer', 'sale_accepted', 'payment_held', 'payment_needed'
));
alter table app.jobs drop constraint jobs_kind_check;
alter table app.jobs add constraint jobs_kind_check check (kind in (
  'read_seller', 'read_payment', 'take_payment', 'release_payment'
));

-- The newest payment of an exchange. An older one ended.
create function app.payment_of(p_exchange uuid) returns app.payments
language sql stable set search_path = '' as $$
  select * from app.payments where exchange_id = p_exchange order by created_at desc limit 1;
$$;

-- Ends a hold. Nothing was charged.
create function app.release_payment(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  payment app.payments;
begin
  update app.payments set state = case when intent is null then 'released' else 'releasing' end
  where exchange_id = p_exchange and state in ('waiting', 'held') returning * into payment;
  if payment.intent is not null then
    perform app.add_job('release_payment', payment.intent, jsonb_build_object('intent', payment.intent));
  end if;
end;
$$;

-- New: an item can be for sale.
create or replace function app.ways_of(p_item app.items) returns text[]
language sql immutable set search_path = '' as $$
  select array_remove(array[
    case when p_item.price_cents is not null then 'sell' end,
    case when p_item.swap_kinds is not null then 'swap' end,
    case when p_item.gift_days is not null then 'gift' end
  ], null);
$$;

-- New: "Buy" is a way to search.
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
        when list.name = 'ways' then answer.value not in ('sell', 'swap', 'gift')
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

-- New: the full price.
create or replace function app.item_line(p_item app.items, p_viewer uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'title', p_item.title, 'size', p_item.size, 'size_is_estimate', p_item.size_is_estimate,
    'ways', app.ways_of(p_item), 'price', app.price_json(p_item.price_cents, app.fee_of(p_item.price_cents)), 'photo', app.photos_of(p_item.id) #> '{0,id}',
    'saved', exists (select 1 from app.saved_items where item_id = p_item.id and student_id = p_viewer and is_on)
  );
$$;

-- New: the full price.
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
    'photos', app.photos_of(item.id), 'ways', app.ways_of(item), 'price', app.price_json(item.price_cents, app.fee_of(item.price_cents)), 'state', item.state, 'is_mine', is_mine,
    'published_at', item.published_at, 'saved', app.item_line(item, me) -> 'saved',
    'offer_id', (select id from app.offers offer where offer.item_id = item.id and offer.asker_id = me and app.offer_state(offer) = 'waiting'),
    'offers', case when is_mine then (
      select count(*) from app.offers offer where offer.item_id = item.id and app.offer_state(offer) = 'waiting'
    ) else 0 end,
    'exchange_id', case when is_mine then (
      select part.exchange_id from app.exchange_items part where part.item_id = item.id and part.is_open
    ) end,
    'swap', case when item.swap_kinds is not null then jsonb_build_object(
      'kinds', item.swap_kinds, 'sizes', item.swap_sizes, 'wish', item.swap_wish
    ) end,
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

-- New: the full price.
create or replace function api.my_items_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', item.id, 'title', item.title, 'size', item.size, 'size_is_estimate', item.size_is_estimate,
    'ways', app.ways_of(item), 'price', app.price_json(item.price_cents, app.fee_of(item.price_cents)), 'state', item.state, 'ask_until', item.ask_until, 'published_at', item.published_at,
    'photo', app.photos_of(item.id) #> '{0,id}',
    'offers', (select count(*) from app.offers offer where offer.item_id = item.id and app.offer_state(offer) = 'waiting'),
    'exchange_id', exchange.id, 'exchanged_at', exchange.ended_at
  ) order by item.published_at desc, item.id desc), '[]')
  from app.items item
  left join lateral (
    select deal.id, deal.ended_at from app.exchange_items part join app.exchanges deal on deal.id = part.exchange_id
    where part.item_id = item.id and deal.state in ('open', 'done') order by deal.created_at desc limit 1
  ) as exchange on item.state in ('reserved', 'exchanged')
  where item.owner_id = app.member() and item.state <> 'removed';
$$;

-- New: the full price.
create or replace function api.chat_v1(p_chat_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  chat app.chats := app.my_chat(me, p_chat_id);
begin
  update app.chats set
    owner_read_at = case when owner_id = me then clock_timestamp() else owner_read_at end,
    asker_read_at = case when asker_id = me then clock_timestamp() else asker_read_at end
  where id = chat.id
    and last_at > coalesce(case when owner_id = me then owner_read_at else asker_read_at end, '-infinity');
  return jsonb_build_object(
    'id', chat.id, 'is_owner', chat.owner_id = me,
    'other', app.person(case when chat.owner_id = me then chat.asker_id else chat.owner_id end),
    'item', (select app.card(item) || jsonb_build_object('state', item.state, 'ways', app.ways_of(item), 'price', app.price_json(item.price_cents, app.fee_of(item.price_cents)))
      from app.items item where item.id = chat.item_id),
    'exchange_id', (
      select exchange.id from app.exchanges exchange join app.offers offer on offer.id = exchange.offer_id
      where offer.item_id = chat.item_id and offer.asker_id = chat.asker_id
      order by exchange.created_at desc limit 1
    ),
    'can_write', app.can_write(chat),
    'messages', (
      select coalesce(jsonb_agg(app.message_json(message, me) order by message.sent_at), '[]')
      from (
        select * from app.messages where chat_id = chat.id order by sent_at desc limit 200
      ) as message
    )
  );
end;
$$;

-- New: a listing can have a price.
create or replace function app.save_item(p_id uuid, p_key uuid, p_student uuid, p_item jsonb) returns void
language plpgsql volatile set search_path = '' as $$
declare
  campus uuid;
  swap jsonb := nullif(p_item -> 'swap', 'null');
  gift jsonb := nullif(p_item -> 'gift', 'null');
  sell jsonb := nullif(p_item -> 'sell', 'null');
  price bigint;
  places uuid[];
  photo_count int;
begin
  if jsonb_typeof(p_item) is distinct from 'object' or p_item - array[
    'title', 'type', 'size', 'size_is_estimate', 'measurements', 'color', 'material', 'brand', 'description',
    'condition', 'photos', 'swap', 'gift', 'sell', 'is_mine_and_genuine'
  ] <> '{}' then
    raise exception 'item_invalid';
  end if;

  if coalesce(btrim(p_item ->> 'title'), '') = '' then raise exception 'title_missing'; end if;
  if p_item ->> 'type' is null then raise exception 'type_missing'; end if;
  if coalesce(btrim(p_item ->> 'size'), '') = '' then raise exception 'size_missing'; end if;
  if p_item ->> 'color' is null then raise exception 'color_missing'; end if;
  if p_item ->> 'condition' is null then raise exception 'condition_missing'; end if;
  if swap is null and gift is null and sell is null then raise exception 'way_missing'; end if;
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
    or sell - array['cents'] <> '{}' or (sell is not null and num_nonnulls(swap, gift) > 0) then
    raise exception 'item_invalid';
  end if;

  price := (sell ->> 'cents')::bigint;
  if sell is not null and price is null then raise exception 'item_invalid'; end if;
  -- The same price again is no new sale, so a seller can always correct a description.
  if price is distinct from (select price_cents from app.items where id = p_id) and price is not null then
    perform app.check_price(p_student, price);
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
    description, condition, swap_kinds, swap_sizes, swap_wish, gift_days, gift_meet_days, gift_places, gift_note, ask_until, price_cents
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
    now() + make_interval(days => (gift ->> 'days')::int), price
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
    price_cents = excluded.price_cents, changed_at = now();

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

-- New: a new price is a change that the buyers hear about.
create or replace function api.change_item_v1(p_item_id uuid, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
  changed app.items;
begin
  if item.state = 'removed' then raise exception 'not_found'; end if;
  perform app.save_item(item.id, item.request_key, item.owner_id, p_item);
  select * into changed from app.items where id = item.id;
  if app.ways_of(item) <> app.ways_of(changed) then
    perform app.end_offers(item.id, null, 'item_gone');
  elsif (item.title, item.size, item.condition, item.description, item.measurements, item.price_cents)
    is distinct from (changed.title, changed.size, changed.condition, changed.description, changed.measurements, changed.price_cents) then
    perform app.tell(case when offer.item_id = item.id then offer.asker_id else offer.owner_id end, 'item_changed',
      jsonb_build_object('item_id', item.id, 'offer_id', offer.id), item.owner_id)
    from app.offers offer
    where app.offer_state(offer) = 'waiting' and (offer.item_id = item.id or exists (
      select 1 from app.offer_items where offer_id = offer.id and item_id = item.id
    ));
  end if;
  return jsonb_build_object('id', item.id);
end;
$$;

-- New: it returns the state that is true, because a listing with a price can be "waiting".
create or replace function api.pause_item_v1(p_item_id uuid, p_paused boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
  new_state text := case when p_paused then 'paused' else 'active' end;
begin
  if item.state = 'removed' then raise exception 'not_found'; end if;
  update app.items set state = new_state, changed_at = now() where id = item.id returning state into new_state;
  return jsonb_build_object('id', item.id, 'state', new_state);
end;
$$;

-- New: also a listing that waits.
create or replace function app.hold_item(p_item uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  owner uuid;
begin
  update app.items set state = 'held', changed_at = now() where id = p_item and state in ('active', 'paused', 'waiting')
  returning owner_id into owner;
  if owner is not null then
    perform app.end_offers(p_item, null, 'item_gone');
    perform app.tell(owner, 'item_held', jsonb_build_object('item_id', p_item));
  end if;
end;
$$;

-- New: also a listing that waits.
create or replace function app.pause_student(p_username text, p_why text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  student uuid;
begin
  update app.students set paused_why = p_why where username = lower(p_username) returning id into student;
  if student is null or p_why is null then raise exception 'not_found'; end if;
  perform app.end_offers(id, null, 'item_gone') from app.items where owner_id = student and state in ('active', 'paused', 'waiting');
  update app.items set state = 'held', changed_at = now() where owner_id = student and state in ('active', 'paused', 'waiting');
  update app.offers set state = 'withdrawn', answered_at = now() where asker_id = student and state = 'waiting';
  perform app.tell(student, 'account_paused', '{}');
end;
$$;

-- Offers and the "yes" ---------------------------------------------------------------------------------------

-- New: the price of an offer.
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
    'exchange_id', (select id from app.exchanges where offer_id = p_offer.id)
  );
$$;

-- New: an offer to buy.
create or replace function app.new_offer(p_me uuid, p_key uuid, p_item uuid, p_kind text, p_message text, p_days text[]) returns uuid
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
  new_id uuid;
begin
  select id into new_id from app.offers where asker_id = p_me and request_key = p_key;
  if new_id is not null then return new_id; end if;
  if exists (select 1 from app.items where id = p_item and owner_id = p_me) then raise exception 'own_item'; end if;
  item := app.visible_item(p_me, p_item);
  if p_kind = 'swap' and item.swap_kinds is null then raise exception 'not_for_swap'; end if;
  if p_kind = 'gift' and item.gift_days is null then raise exception 'not_for_free'; end if;
  if p_kind = 'sale' and item.price_cents is null then raise exception 'not_for_sale'; end if;
  if length(p_message) > 500 then raise exception 'message_too_long'; end if;

  -- The lock makes a second request of the same student wait, so the count is right.
  perform 1 from app.students where id = p_me for update;
  if (select count(*) from app.offers where asker_id = p_me and created_at > now() - interval '1 day')
    >= app.most('offers_per_day') then
    raise exception 'too_many_offers';
  end if;
  update app.offers set state = 'too_late' where item_id = p_item and asker_id = p_me and state = 'waiting' and answer_by < now();
  begin
    insert into app.offers (campus_id, kind, item_id, owner_id, asker_id, request_key, message, meet_days, answer_by, price_cents, fee_cents)
    values (item.campus_id, p_kind, p_item, item.owner_id, p_me, p_key, btrim(coalesce(p_message, '')),
      coalesce(p_days, '{}'), case when p_kind <> 'gift' then now() + make_interval(hours => app.most('answer_hours')) end,
      case when p_kind = 'sale' then item.price_cents end, case when p_kind = 'sale' then app.fee_of(item.price_cents) end)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'already_asked';
  end;
  perform app.tell(item.owner_id, case p_kind when 'swap' then 'swap_offer' when 'sale' then 'buy_offer' else 'gift_request' end,
    jsonb_build_object('item_id', p_item, 'offer_id', new_id), p_me);
  return new_id;
end;
$$;

-- The buyer sends the total that the phone showed. Nothing is paid until the seller says yes.
create function api.offer_to_buy_v1(p_key uuid, p_item_id uuid, p_total_cents bigint, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer_id uuid;
  offer app.offers;
begin
  perform app.check_payments_open();
  offer_id := app.new_offer(me, p_key, p_item_id, 'sale', p_message, null);
  select * into offer from app.offers where id = offer_id;
  if offer.price_cents + offer.fee_cents is distinct from p_total_cents then raise exception 'price_changed'; end if;
  if offer.price_cents > app.most_cents(me, 'deal_cents') then raise exception 'price_too_high'; end if;
  return jsonb_build_object('id', offer.id);
end;
$$;
grant execute on function api.offer_to_buy_v1(uuid, uuid, bigint, text) to authenticated;

-- New: "yes" to a buyer starts the time to pay. Only a seller who is ready can say it.
create or replace function api.answer_offer_v1(p_offer_id uuid, p_accept boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer app.offers;
  exchange uuid;
  wanted uuid[];
  part uuid;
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
  if offer.kind = 'sale' then
    perform app.check_seller(me);
    -- The lock makes a second "yes" of the same seller wait, so the sum is right.
    perform 1 from app.students where id = me for update;
    if offer.price_cents + (
      select coalesce(sum(item_cents), 0) from app.payments
      where seller_id = me and state in ('waiting', 'held', 'taking', 'charged') and created_at > now() - interval '30 days'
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

-- The exchange ------------------------------------------------------------------------------------------------

-- New: the payment.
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

-- New: the hold ends too. While the money is taken, an exchange cannot end.
create or replace function app.end_exchange(p_exchange uuid, p_kind text, p_by uuid, p_reason text, p_message text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  person uuid;
begin
  perform 1 from app.exchanges where id = p_exchange for update;
  if (select state from app.payment_of(p_exchange)) = 'taking' then return; end if;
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

-- New: the time to pay is over.
create or replace function app.my_exchange(p_me uuid, p_id uuid, p_open boolean default true) returns app.exchanges
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
begin
  select * into exchange from app.exchanges where id = p_id and p_me in (owner_id, asker_id) for update;
  if exchange.id is null then raise exception 'not_found'; end if;
  -- Half a day more, so nobody is interrupted during a meetup on the last evening.
  if exchange.state = 'open' and exchange.meet_before < now() - interval '12 hours' then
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

-- New: in a sale, the card is held first.
create or replace function app.check_ready(p_exchange app.exchanges, p_me uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_exchange.kind = 'sale' and (select state from app.payment_of(p_exchange.id)) is distinct from 'held' then
    raise exception 'payment_first';
  end if;
  if app.receives(p_exchange.id, p_me) and not exists (
    select 1 from app.exchange_people
    where exchange_id = p_exchange.id and student_id = p_me and checked_at is not null
  ) then
    raise exception 'check_first';
  end if;
  if p_exchange.kind = 'swap' and exists (
    select 1 from app.exchange_people where exchange_id = p_exchange.id and photos_ok_at is null
  ) then
    raise exception 'photos_first';
  end if;
end;
$$;

-- New: in a sale, the card is held first.
create or replace function api.suggest_plan_v1(
  p_exchange_id uuid, p_place_id uuid, p_starts_at timestamptz, p_sign text, p_note text
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if exchange.kind = 'sale' and (select state from app.payment_of(exchange.id)) is distinct from 'held' then
    raise exception 'payment_first';
  end if;
  if p_starts_at is null or p_starts_at < now() or p_starts_at > exchange.meet_before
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

-- New: nobody cancels while the money is taken.
create or replace function api.cancel_exchange_v1(p_exchange_id uuid, p_reason text, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
begin
  if exchange.state = 'cancelled' then return app.exchange_json(exchange.id, me); end if;
  if exchange.state = 'done' then raise exception 'exchange_ended'; end if;
  if (select state from app.payment_of(exchange.id)) = 'taking' then raise exception 'payment_running'; end if;
  if p_reason is null or p_reason not in (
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

-- The code of the other student: ok, wrong or old. A wrong try is counted, so it is an answer and not an error.
create function app.try_code(p_exchange app.exchanges, p_me uuid, p_code text) returns text
language plpgsql volatile set search_path = '' as $$
declare
  shown app.exchange_people;
begin
  select * into shown from app.exchange_people
  where exchange_id = p_exchange.id and student_id = app.other(p_exchange, p_me) for update;
  if shown.code_until is not null and (shown.code_until < now() or shown.code_tries >= 5) then return 'old'; end if;
  if shown.code_hash is distinct from app.code_hash(p_exchange.id, p_code) then
    update app.exchange_people set code_tries = code_tries + 1
    where exchange_id = p_exchange.id and student_id = shown.student_id;
    return 'wrong';
  end if;
  return 'ok';
end;
$$;
create function app.finish_exchange(p_exchange uuid) returns void
language plpgsql volatile set search_path = '' as $$
begin
  update app.exchanges set state = 'done', ended_at = now() where id = p_exchange;
  update app.items set state = 'exchanged', changed_at = now()
  where id in (select item_id from app.exchange_items where exchange_id = p_exchange);
  update app.exchange_items set is_open = false where exchange_id = p_exchange;
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = p_exchange;
end;
$$;

-- New: a sale has its own door, because the money comes first.
create or replace function api.use_code_v1(p_exchange_id uuid, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  result text;
begin
  if exchange.state = 'done' then return jsonb_build_object('result', 'done'); end if;
  if exchange.state <> 'open' then raise exception 'exchange_ended'; end if;
  if exchange.kind = 'sale' then raise exception 'app_too_old'; end if;
  perform app.check_ready(exchange, me);
  result := app.try_code(exchange, me, p_code);
  if result <> 'ok' then return jsonb_build_object('result', result); end if;
  perform app.finish_exchange(exchange.id);
  perform app.tell(app.other(exchange, me), 'exchange_done', jsonb_build_object('exchange_id', exchange.id), me);
  return jsonb_build_object('result', 'done');
end;
$$;

-- Doors for our own server functions ----------------------------------------------------------------------------

-- What the buyer pays, and the email for the receipt. The amount comes from here and never from the phone. After a hold that ended, it is a new payment.
create function api.begin_payment_v1(p_student uuid, p_exchange uuid, p_total_cents bigint) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges;
  payment app.payments;
begin
  select * into exchange from app.exchanges where id = p_exchange and asker_id = p_student and kind = 'sale' for update;
  if exchange.id is null then raise exception 'not_found'; end if;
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
grant execute on function api.begin_payment_v1(uuid, uuid, bigint) to service_role;

-- Returns the number that is saved. 'exchange_ended': somebody cancelled in this moment, and the worker ends the payment.
create function api.save_payment_intent_v1(p_payment uuid, p_intent text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  payment app.payments;
begin
  select * into payment from app.payments where id = p_payment for update;
  if payment.intent is not null then return payment.intent; end if;
  if payment.state <> 'waiting' then
    update app.payments set intent = p_intent, state = 'releasing' where id = payment.id;
    perform app.add_job('release_payment', p_intent, jsonb_build_object('intent', p_intent));
    return 'exchange_ended';
  end if;
  update app.payments set intent = p_intent where id = payment.id;
  return p_intent;
end;
$$;
grant execute on function api.save_payment_intent_v1(uuid, text) to service_role;

-- The number at Stripe of the buyer's open payment, so our server can ask how it is.
create function api.payment_intent_v1(p_student uuid, p_exchange uuid) returns text
language sql stable security definer set search_path = '' as $$
  select payment.intent from app.exchanges exchange cross join lateral app.payment_of(exchange.id) as payment
  where exchange.id = p_exchange and p_student in (exchange.owner_id, exchange.asker_id);
$$;
grant execute on function api.payment_intent_v1(uuid, uuid) to service_role;

-- Both are at the meetup, and the code is right. Now the money is taken, and only then the exchange is done.
-- The job does the same work again when the phone or our function stops in the middle.
create function api.begin_handoff_v1(p_student uuid, p_exchange uuid, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges := app.my_exchange(p_student, p_exchange, false);
  payment app.payments := app.payment_of(p_exchange);
  result text;
begin
  if exchange.state = 'done' then return jsonb_build_object('result', 'done'); end if;
  if exchange.state <> 'open' or exchange.kind <> 'sale' then raise exception 'exchange_ended'; end if;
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
grant execute on function api.begin_handoff_v1(uuid, uuid, text) to service_role;

-- The only door that changes a payment after Stripe spoke, and the only one that books a charge. It gets facts:
-- {"status": "requires_capture", "captured_cents": 0, "capture_before": "...", "cost_cents": null}
create function api.update_payment_v1(p_intent text, p_facts jsonb, p_seen_at timestamptz) returns text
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
    seen_at = p_seen_at where id = payment.id;
  return payment.state;
end;
$$;
grant execute on function api.update_payment_v1(text, jsonb, timestamptz) to service_role;

-- New: a message about a payment adds work.
create or replace function api.record_stripe_event_v1(p_id text, p_type text, p_object_id text, p_created_at timestamptz, p_livemode boolean)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into app.stripe_events (id, type, object_id, created_at, livemode)
  values (p_id, p_type, p_object_id, p_created_at, p_livemode) on conflict (id) do nothing;
  if not found then return false; end if;
  if p_type like 'payment\_intent.%' then
    perform app.add_job('read_payment', p_id, jsonb_build_object('intent', p_object_id));
  end if;
  return true;
end;
$$;

-- New: deals whose time is over end by themselves, also when nobody opens the app. And lost messages about payments.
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
end;
$$;

-- When Stripe changes its answer about a seller: listings hide or come back, and open deals end when nobody could be paid.
create function app.seller_changed() returns trigger
language plpgsql set search_path = '' as $$
begin
  update app.items set state = 'active'
  where owner_id = new.student_id and price_cents is not null and state = case when app.can_sell(new.student_id) then 'waiting' else 'active' end;
  if not (select can_finish from app.earning_status(new.student_id)) then
    perform app.end_exchange(id, 'seller_paused', null, null, null) from app.exchanges
    where owner_id = new.student_id and kind = 'sale' and state = 'open';
  end if;
  return null;
end;
$$;
create trigger seller_changed after update of transfers, payouts, waits_for_student, is_closed on app.payout_accounts
  for each row when (new.student_id is not null) execute function app.seller_changed();

-- The account -------------------------------------------------------------------------------------------------------

-- New: nobody leaves with money inside.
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
  if exists (select 1 from app.ledger_balances where owner_id = student.id and balance_cents <> 0) then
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

-- New: my payments.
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
