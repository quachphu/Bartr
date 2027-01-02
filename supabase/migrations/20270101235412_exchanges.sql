-- Part 5 without money: swap offers, requests for a gift, the meetup and the code. Figma sections 7, 8, 9, 12, 13.
--
-- offer -> exchange -> plan -> photos (swap) -> check -> code -> done.
-- One item is in one open exchange. The database refuses a second one, also when two people press together.

-- Rules from the approved design. A person can change them without a new app. ------------------------

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes'
));
insert into app.limits (name, most) values
  ('offers_per_day', 30), ('answer_hours', 48), ('meet_days', 7), ('wait_minutes', 15), ('plan_changes', 2);
comment on table app.limits is 'Limits against robots and large bills, and the times of an exchange.';

create function app.most(p_name text) returns int
language sql stable set search_path = '' as $$ select most from app.limits where name = p_name $$;

alter table app.campuses add column police_phone text check (police_phone ~ '^[+0-9 ()-]{3,20}$');
comment on column app.campuses.police_phone is 'Shown when somebody does not feel safe. A person checks it. Empty hides the line.';

-- Items that are promised or gone --------------------------------------------------------------------

alter table app.items drop constraint items_state_check;
alter table app.items add constraint items_state_check
  check (state in ('active', 'paused', 'removed', 'reserved', 'exchanged'));

-- Offers ---------------------------------------------------------------------------------------------

create table app.offers (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references app.campuses (id),
  kind text not null check (kind in ('swap', 'gift')),
  item_id uuid not null references app.items (id) on delete cascade,
  owner_id uuid not null references app.students (id) on delete cascade,
  asker_id uuid not null references app.students (id) on delete cascade,
  request_key uuid not null,
  message text not null default '' check (length(message) <= 500),
  meet_days text[] not null default '{}' check (meet_days <@ array['mon', 'tue', 'wed', 'thu', 'fri']),
  state text not null default 'waiting' check (state in (
    'waiting', 'accepted', 'declined', 'withdrawn', 'too_late', 'not_chosen', 'item_gone'
  )),
  created_at timestamptz not null default clock_timestamp(),
  -- Empty for a gift: its owner takes the time that the choice needs.
  answer_by timestamptz,
  answered_at timestamptz,
  unique (asker_id, request_key),
  check (owner_id <> asker_id)
);
create unique index offers_one_open on app.offers (item_id, asker_id) where state = 'waiting';
create index offers_item on app.offers (item_id, created_at);
create index offers_owner on app.offers (owner_id) where state = 'waiting';
create index offers_asker on app.offers (asker_id, created_at);

-- What the asker gives in a swap.
create table app.offer_items (
  offer_id uuid not null references app.offers (id) on delete cascade,
  item_id uuid not null references app.items (id) on delete cascade,
  primary key (offer_id, item_id)
);
create index offer_items_item on app.offer_items (item_id);

-- Exchanges ------------------------------------------------------------------------------------------

create table app.exchanges (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity (start with 1001) unique,
  campus_id uuid not null references app.campuses (id),
  offer_id uuid unique references app.offers (id) on delete set null,
  kind text not null check (kind in ('swap', 'gift')),
  -- The record stays for the other student when one account is deleted.
  owner_id uuid references app.students (id) on delete set null,
  asker_id uuid references app.students (id) on delete set null,
  state text not null default 'open' check (state in ('open', 'done', 'cancelled')),
  created_at timestamptz not null default now(),
  meet_before timestamptz not null,
  plan_changes int not null default 0,
  ended_at timestamptz,
  end_kind text check (end_kind in ('cancelled', 'not_as_described', 'unsafe', 'blocked', 'too_late')),
  end_by uuid references app.students (id) on delete set null,
  end_reason text,
  end_message text check (length(end_message) <= 300),
  check ((state = 'open') = (ended_at is null)),
  check ((state = 'cancelled') = (end_kind is not null))
);
create index exchanges_owner on app.exchanges (owner_id, created_at desc);
create index exchanges_asker on app.exchanges (asker_id, created_at desc);
create index exchanges_open on app.exchanges (meet_before) where state = 'open';
create index exchanges_end_by on app.exchanges (end_by);

create table app.exchange_items (
  exchange_id uuid not null references app.exchanges (id) on delete cascade,
  item_id uuid references app.items (id) on delete set null,
  from_id uuid references app.students (id) on delete set null,
  -- The listing as both students agreed on it.
  card jsonb not null,
  is_open boolean not null default true,
  unique (exchange_id, item_id)
);
create unique index exchange_items_one_open on app.exchange_items (item_id) where is_open;
create index exchange_items_from on app.exchange_items (from_id);

create table app.exchange_people (
  exchange_id uuid not null references app.exchanges (id) on delete cascade,
  student_id uuid not null references app.students (id) on delete cascade,
  sign text not null default '' check (length(sign) <= 100),
  arrived_at timestamptz,
  late_minutes int check (late_minutes in (5, 10, 15)),
  missed_at timestamptz,
  checked_at timestamptz,
  photos_ok_at timestamptz,
  code_hash text,
  code_until timestamptz,
  code_tries int not null default 0,
  primary key (exchange_id, student_id)
);
comment on column app.exchange_people.sign is 'How the other student recognizes this one.';
create index exchange_people_student on app.exchange_people (student_id);

create table app.plans (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references app.exchanges (id) on delete cascade,
  by_id uuid references app.students (id) on delete set null,
  place_id uuid not null references app.campus_places (id),
  starts_at timestamptz not null,
  note text not null default '' check (length(note) <= 200),
  state text not null default 'waiting' check (state in ('waiting', 'agreed', 'replaced', 'missed')),
  created_at timestamptz not null default clock_timestamp()
);
-- One suggestion and one agreed plan at a time.
create unique index plans_one on app.plans (exchange_id, state) where state in ('waiting', 'agreed');
create index plans_exchange on app.plans (exchange_id);
create index plans_by on app.plans (by_id);
create index plans_place on app.plans (place_id);

-- The state of both items at the handoff. The file is exchange-photos/<id>.jpg in a private bucket.
create table app.exchange_photos (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references app.exchanges (id) on delete cascade,
  item_id uuid references app.items (id) on delete set null,
  by_id uuid references app.students (id) on delete set null,
  created_at timestamptz not null default now(),
  stored_at timestamptz
);
create index exchange_photos_exchange on app.exchange_photos (exchange_id);
create index exchange_photos_item on app.exchange_photos (item_id);
create index exchange_photos_by on app.exchange_photos (by_id);

alter table app.offers enable row level security;
alter table app.offer_items enable row level security;
alter table app.exchanges enable row level security;
alter table app.exchange_items enable row level security;
alter table app.exchange_people enable row level security;
alter table app.plans enable row level security;
alter table app.exchange_photos enable row level security;
create policy both_students on app.offers for select to authenticated
  using ((select auth.uid()) in (owner_id, asker_id));
create policy both_students on app.offer_items for select to authenticated
  using (exists (select 1 from app.offers where id = offer_id));
create policy both_students on app.exchanges for select to authenticated
  using ((select auth.uid()) in (owner_id, asker_id));
create policy both_students on app.exchange_items for select to authenticated
  using (exists (select 1 from app.exchanges where id = exchange_id));
-- Never the row of the other student: it holds the code.
create policy own_row on app.exchange_people for select to authenticated using (student_id = (select auth.uid()));
create policy both_students on app.plans for select to authenticated
  using (exists (select 1 from app.exchanges where id = exchange_id));
create policy both_students on app.exchange_photos for select to authenticated
  using (exists (select 1 from app.exchanges where id = exchange_id));

-- Alerts say who did it ------------------------------------------------------------------------------

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done'
));
alter table app.notices add column from_id uuid references app.students (id) on delete cascade;
create index notices_from on app.notices (from_id);

drop function app.tell(uuid, text, jsonb);
create function app.tell(p_student uuid, p_kind text, p_about jsonb, p_from uuid default null) returns void
language sql volatile set search_path = '' as $$
  insert into app.notices (student_id, kind, about, from_id)
  select p_student, p_kind, p_about, p_from where p_student is not null;
$$;

create or replace function api.notices_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', notice.id, 'kind', notice.kind, 'about', notice.about, 'created_at', notice.created_at,
    'is_new', notice.read_at is null, 'title', item.title, 'photo', app.photos_of(item.id) #> '{0,id}',
    'name', person.preferred_name
  ) order by notice.created_at desc), '[]')
  from (
    select * from app.notices where student_id = app.member() order by created_at desc limit 50
  ) as notice
  left join app.items item on item.id = (notice.about ->> 'item_id')::uuid
  left join app.students person on person.id = notice.from_id;
$$;

-- Helpers --------------------------------------------------------------------------------------------

create function app.person(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'preferred_name', coalesce(student.preferred_name, 'A former student'), 'username', student.username,
    'exchanges', (
      select count(*) from app.exchanges where state = 'done' and p_student in (owner_id, asker_id)
    )
  ) from (select p_student as id) as one left join app.students student on student.id = one.id;
$$;

create function app.card(p_item app.items) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'title', p_item.title, 'size', p_item.size, 'size_is_estimate', p_item.size_is_estimate,
    'condition', p_item.condition, 'photo', app.photos_of(p_item.id) #> '{0,id}'
  );
$$;

-- Nobody has to clean up: an offer whose time is over reads as "too late".
create function app.offer_state(p_offer app.offers) returns text
language sql stable set search_path = '' as $$
  select case when p_offer.state = 'waiting' and p_offer.answer_by < now() then 'too_late' else p_offer.state end;
$$;

create function app.offer_json(p_offer app.offers, p_me uuid) returns jsonb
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
    'answer_by', p_offer.answer_by,
    'exchange_id', (select id from app.exchanges where offer_id = p_offer.id)
  );
$$;

-- Ends offers and tells the students who made them.
create function app.end_offers(p_item uuid, p_except uuid, p_state text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  offer app.offers;
  is_wanted boolean;
begin
  for offer in
    select * from app.offers
    where state = 'waiting' and id is distinct from p_except
      and (item_id = p_item or exists (select 1 from app.offer_items where offer_id = offers.id and item_id = p_item))
    order by id for update
  loop
    is_wanted := offer.item_id = p_item;
    update app.offers set state = case when is_wanted then p_state else 'item_gone' end, answered_at = now()
    where id = offer.id;
    -- The owner of the wanted item hears when an offered item is gone, and the other way round.
    perform app.tell(
      case when is_wanted then offer.asker_id else offer.owner_id end,
      case when is_wanted then p_state else 'item_gone' end,
      jsonb_build_object('item_id', p_item, 'offer_id', offer.id),
      case when is_wanted then offer.owner_id else offer.asker_id end
    );
  end loop;
end;
$$;

create function app.end_exchange(p_exchange uuid, p_kind text, p_by uuid, p_reason text, p_message text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  exchange app.exchanges;
  person uuid;
begin
  update app.exchanges set state = 'cancelled', ended_at = now(), end_kind = p_kind, end_by = p_by,
    end_reason = p_reason, end_message = nullif(btrim(p_message), '')
  where id = p_exchange and state = 'open' returning * into exchange;
  if exchange.id is null then return; end if;

  -- Who ends it decides later about the own listing. When an item was not as described, its listing waits
  -- until the owner has corrected it. Every other item is free again.
  update app.items item set changed_at = now(), state = case
    when p_kind = 'too_late' then 'active'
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

-- The exchange of this student. The lock makes the other phone wait. An old one ends here.
create function app.my_exchange(p_me uuid, p_id uuid, p_open boolean default true) returns app.exchanges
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
  if p_open and exchange.state <> 'open' then raise exception 'exchange_ended'; end if;
  return exchange;
end;
$$;

create function app.other(p_exchange app.exchanges, p_me uuid) returns uuid
language sql immutable set search_path = '' as $$
  select case when p_exchange.owner_id = p_me then p_exchange.asker_id else p_exchange.owner_id end;
$$;

create function app.plan_json(p_exchange uuid, p_state text, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', plan.id, 'starts_at', plan.starts_at, 'note', plan.note, 'is_mine', plan.by_id is not distinct from p_me,
    'place', jsonb_build_object('id', place.id, 'name', place.name, 'note', place.note)
  )
  from app.plans plan join app.campus_places place on place.id = plan.place_id
  where plan.exchange_id = p_exchange and plan.state = p_state;
$$;

-- From when on a student who waits may leave. Who came late waits just as long.
create function app.wait_until(p_exchange uuid, p_student uuid) returns timestamptz
language sql stable set search_path = '' as $$
  select greatest(plan.starts_at, person.arrived_at) + make_interval(mins => app.most('wait_minutes'))
  from app.plans plan join app.exchange_people person using (exchange_id)
  where plan.exchange_id = p_exchange and plan.state = 'agreed' and person.student_id = p_student
    and person.arrived_at is not null;
$$;

create function app.exchange_person_json(p_person app.exchange_people) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'sign', p_person.sign, 'arrived_at', p_person.arrived_at, 'late_minutes', p_person.late_minutes,
    'missed', p_person.missed_at is not null, 'checked_at', p_person.checked_at,
    'photos_ok', p_person.photos_ok_at is not null, 'photos_ok_at', p_person.photos_ok_at
  );
$$;

-- Everything that the pages of an exchange need, from the side of this student.
create function app.exchange_json(p_id uuid, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', exchange.id, 'number', exchange.number, 'kind', exchange.kind, 'state', exchange.state,
    'is_owner', exchange.owner_id is not distinct from p_me, 'other', app.person(app.other(exchange, p_me)),
    'gives', (select coalesce(jsonb_agg(card order by card ->> 'title'), '[]') from app.exchange_items
      where exchange_id = p_id and from_id is not distinct from p_me),
    'receives', (select coalesce(jsonb_agg(card order by card ->> 'title'), '[]') from app.exchange_items
      where exchange_id = p_id and from_id is distinct from p_me),
    'created_at', exchange.created_at, 'meet_before', exchange.meet_before, 'ended_at', exchange.ended_at,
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

-- Does this student receive something here?
create function app.receives(p_exchange uuid, p_student uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from app.exchange_items where exchange_id = p_exchange and from_id is distinct from p_student
  );
$$;

-- Before the code: who receives something has checked it, and in a swap both confirmed the photos.
create function app.check_ready(p_exchange app.exchanges, p_me uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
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

create function app.code_hash(p_exchange uuid, p_code text) returns text
language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_exchange || ':' || p_code, 'UTF8')), 'hex');
$$;

-- Saves an offer once. The checks that both kinds share are here.
create function app.new_offer(p_me uuid, p_key uuid, p_item uuid, p_kind text, p_message text, p_days text[]) returns uuid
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
  if length(p_message) > 500 then raise exception 'message_too_long'; end if;

  -- The lock makes a second request of the same student wait, so the count is right.
  perform 1 from app.students where id = p_me for update;
  if (select count(*) from app.offers where asker_id = p_me and created_at > now() - interval '1 day')
    >= app.most('offers_per_day') then
    raise exception 'too_many_offers';
  end if;
  update app.offers set state = 'too_late' where item_id = p_item and asker_id = p_me and state = 'waiting' and answer_by < now();
  begin
    insert into app.offers (campus_id, kind, item_id, owner_id, asker_id, request_key, message, meet_days, answer_by)
    values (item.campus_id, p_kind, p_item, item.owner_id, p_me, p_key, btrim(coalesce(p_message, '')),
      coalesce(p_days, '{}'), case when p_kind = 'swap' then now() + make_interval(hours => app.most('answer_hours')) end)
    returning id into new_id;
  exception when unique_violation then
    raise exception 'already_asked';
  end;
  perform app.tell(item.owner_id, case p_kind when 'swap' then 'swap_offer' else 'gift_request' end,
    jsonb_build_object('item_id', p_item, 'offer_id', new_id), p_me);
  return new_id;
end;
$$;

-- Doors: offers --------------------------------------------------------------------------------------

create function api.offer_swap_v1(p_key uuid, p_item_id uuid, p_give uuid[], p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer uuid;
begin
  offer := app.new_offer(me, p_key, p_item_id, 'swap', p_message, null);
  if not exists (select 1 from app.offer_items where offer_id = offer) then
    if coalesce(cardinality(p_give), 0) not between 1 and 5 or exists (
      select 1 from unnest(p_give) as given (id) where not exists (
        select 1 from app.items item where item.id = given.id and item.owner_id = me and item.state = 'active'
      )
    ) then
      raise exception 'give_invalid';
    end if;
    insert into app.offer_items (offer_id, item_id) select distinct offer, given.id from unnest(p_give) as given (id);
  end if;
  return jsonb_build_object('id', offer);
end;
$$;
grant execute on function api.offer_swap_v1(uuid, uuid, uuid[], text) to authenticated;

create function api.request_gift_v1(p_key uuid, p_item_id uuid, p_message text, p_days text[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  if coalesce(cardinality(p_days), 0) = 0 or not p_days <@ array['mon', 'tue', 'wed', 'thu', 'fri'] then
    raise exception 'days_invalid';
  end if;
  return jsonb_build_object('id', app.new_offer(me, p_key, p_item_id, 'gift', p_message, p_days));
end;
$$;
grant execute on function api.request_gift_v1(uuid, uuid, text, text[]) to authenticated;

create function api.offer_v1(p_offer_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.member();
  answer jsonb;
begin
  select app.offer_json(offer, me) into answer from app.offers offer
  where offer.id = p_offer_id and me in (offer.owner_id, offer.asker_id);
  if answer is null then raise exception 'not_found'; end if;
  return answer;
end;
$$;
grant execute on function api.offer_v1(uuid) to authenticated;

create function api.withdraw_offer_v1(p_offer_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  offer app.offers;
begin
  select * into offer from app.offers where id = p_offer_id and asker_id = me for update;
  if offer.id is null then raise exception 'not_found'; end if;
  if offer.state = 'accepted' then raise exception 'offer_ended'; end if;
  update app.offers set state = 'withdrawn', answered_at = now() where id = offer.id and state in ('waiting', 'not_chosen');
  return jsonb_build_object('state', 'withdrawn');
end;
$$;
grant execute on function api.withdraw_offer_v1(uuid) to authenticated;

-- Everybody who would like to have my item: the latest request of each student.
create function api.item_offers_v1(p_item_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  if not exists (select 1 from app.items where id = p_item_id and owner_id = me and state <> 'removed') then
    raise exception 'not_found';
  end if;
  return (
    select coalesce(jsonb_agg(app.offer_json(latest, me) order by latest.created_at), '[]')
    from (
      select distinct on (asker_id) * from app.offers
      where item_id = p_item_id and asker_id <> all (app.blocked_pairs(me))
      order by asker_id, created_at desc
    ) as latest
    where app.offer_state(latest) = 'waiting' or (latest.kind = 'gift' and latest.state = 'not_chosen')
  );
end;
$$;
grant execute on function api.item_offers_v1(uuid) to authenticated;

-- "Yes" makes the exchange and reserves every item in one step.
create function api.answer_offer_v1(p_offer_id uuid, p_accept boolean) returns jsonb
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
  values (offer.campus_id, offer.id, offer.kind, me, offer.asker_id, now() + make_interval(days => app.most('meet_days')))
  returning id into exchange;
  insert into app.exchange_items (exchange_id, item_id, from_id, card)
  select exchange, item.id, item.owner_id, app.card(item) from app.items item where item.id = any (wanted);
  insert into app.exchange_people (exchange_id, student_id) values (exchange, me), (exchange, offer.asker_id);
  update app.items set state = 'reserved', changed_at = now() where id = any (wanted);
  update app.offers set state = 'accepted', answered_at = now() where id = offer.id;
  foreach part in array wanted loop
    perform app.end_offers(part, offer.id, case when part = offer.item_id then 'not_chosen' else 'item_gone' end);
  end loop;
  perform app.tell(offer.asker_id, 'offer_accepted',
    jsonb_build_object('item_id', offer.item_id, 'offer_id', offer.id, 'exchange_id', exchange), me);
  return jsonb_build_object('state', 'accepted', 'exchange_id', exchange);
end;
$$;
grant execute on function api.answer_offer_v1(uuid, boolean) to authenticated;

-- Doors: exchanges -----------------------------------------------------------------------------------

create function api.my_exchanges_v1() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  perform app.my_exchange(me, id, false) from app.exchanges
  where state = 'open' and me in (owner_id, asker_id) and meet_before < now() - interval '12 hours';
  return jsonb_build_object(
    'offers', (
      select coalesce(jsonb_agg(app.offer_json(offer, me) order by offer.answer_by nulls last, offer.created_at), '[]')
      from app.offers offer where me in (offer.owner_id, offer.asker_id) and app.offer_state(offer) = 'waiting'
        and case when offer.owner_id = me then offer.asker_id else offer.owner_id end <> all (app.blocked_pairs(me))
    ),
    'exchanges', (
      select coalesce(jsonb_agg(app.exchange_json(recent.id, me) order by recent.ended_at desc nulls first, recent.created_at desc), '[]')
      from (
        select id, created_at, ended_at from app.exchanges where me in (owner_id, asker_id)
        order by ended_at desc nulls first limit 50
      ) as recent
    )
  );
end;
$$;
grant execute on function api.my_exchanges_v1() to authenticated;

create function api.exchange_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  -- First the lock and the end of an old exchange, then a new look at it.
  perform app.my_exchange(me, p_exchange_id, false);
  return app.exchange_json(p_exchange_id, me);
end;
$$;
grant execute on function api.exchange_v1(uuid) to authenticated;

-- Places and the times that suit both. It never says when only the other student is free.
create function api.plan_choices_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
  mine app.preferences;
  theirs app.preferences;
  gift app.items;
begin
  select * into mine from app.preferences where student_id = me;
  select * into theirs from app.preferences where student_id = app.other(exchange, me);
  select item.* into gift from app.items item join app.exchange_items part on part.item_id = item.id
  where part.exchange_id = exchange.id and item.gift_days is not null limit 1;
  return jsonb_build_object(
    'places', (
      select coalesce(jsonb_agg(jsonb_build_object('id', place.id, 'name', place.name, 'note', place.note) order by
        (place.id = any (coalesce(mine.places, '{}')))::int + (place.id = any (coalesce(theirs.places, '{}')))::int
          + 2 * (place.id = any (coalesce(gift.gift_places, '{}')))::int desc, place.position, place.name), '[]')
      from app.campus_places place where place.campus_id = exchange.campus_id and place.is_open
    ),
    'my_times', coalesce(mine.free_times, '{}'),
    'both_times', array(
      select unnest(coalesce(mine.free_times, '{}')) intersect select unnest(coalesce(theirs.free_times, '{}'))
    ),
    'gift_days', gift.gift_meet_days
  );
end;
$$;
grant execute on function api.plan_choices_v1(uuid) to authenticated;

create function api.suggest_plan_v1(
  p_exchange_id uuid, p_place_id uuid, p_starts_at timestamptz, p_sign text, p_note text
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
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
grant execute on function api.suggest_plan_v1(uuid, uuid, timestamptz, text, text) to authenticated;

create function api.agree_plan_v1(p_plan_id uuid) returns jsonb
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
  perform app.tell(plan.by_id, 'plan_agreed', jsonb_build_object('exchange_id', exchange.id), me);
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.agree_plan_v1(uuid) to authenticated;

create function api.late_v1(p_exchange_id uuid, p_minutes int) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if p_minutes is null or p_minutes not in (5, 10, 15) then raise exception 'plan_invalid'; end if;
  if not exists (select 1 from app.plans where exchange_id = exchange.id and state = 'agreed') then
    raise exception 'no_plan';
  end if;
  update app.exchange_people set late_minutes = p_minutes where exchange_id = exchange.id and student_id = me;
  perform app.tell(app.other(exchange, me), 'late', jsonb_build_object('exchange_id', exchange.id, 'minutes', p_minutes), me);
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.late_v1(uuid, int) to authenticated;

create function api.arrive_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if not exists (select 1 from app.plans where exchange_id = exchange.id and state = 'agreed') then
    raise exception 'no_plan';
  end if;
  update app.exchange_people set arrived_at = now()
  where exchange_id = exchange.id and student_id = me and arrived_at is null;
  if found then
    perform app.tell(app.other(exchange, me), 'arrived', jsonb_build_object('exchange_id', exchange.id), me);
  end if;
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.arrive_v1(uuid) to authenticated;

-- The other student did not arrive. The exchange stays open, so both can find another day.
create function api.missed_v1(p_exchange_id uuid) returns jsonb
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
  update app.plans set state = 'missed' where exchange_id = exchange.id and state = 'agreed';
  update app.exchange_people set missed_at = now() where exchange_id = exchange.id and student_id = other;
  perform app.tell(other, 'missed', jsonb_build_object('exchange_id', exchange.id), me);
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.missed_v1(uuid) to authenticated;

create function api.check_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if not app.receives(exchange.id, me) then raise exception 'nothing_to_check'; end if;
  update app.exchange_people set checked_at = now()
  where exchange_id = exchange.id and student_id = me and checked_at is null;
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.check_v1(uuid) to authenticated;

create function api.confirm_photos_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
begin
  if exchange.kind <> 'swap' then raise exception 'nothing_to_check'; end if;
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
grant execute on function api.confirm_photos_v1(uuid) to authenticated;

-- Six numbers for one minute. Only their hash is kept.
create function api.show_code_v1(p_exchange_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id);
  code text;
  until timestamptz := now() + interval '1 minute';
begin
  perform app.check_ready(exchange, me);
  -- gen_random_uuid is made from strong random bits. Postgres has no other strong source without an extension.
  code := lpad(((('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint) % 1000000)::text, 6, '0');
  update app.exchange_people set code_hash = app.code_hash(exchange.id, code), code_until = until, code_tries = 0
  where exchange_id = exchange.id and student_id = me;
  return jsonb_build_object('code', code, 'until', until);
end;
$$;
grant execute on function api.show_code_v1(uuid) to authenticated;

-- The code of the other student. It is an answer and not an error, so a wrong try is counted.
create function api.use_code_v1(p_exchange_id uuid, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  shown app.exchange_people;
begin
  if exchange.state = 'done' then return jsonb_build_object('result', 'done'); end if;
  if exchange.state <> 'open' then raise exception 'exchange_ended'; end if;
  perform app.check_ready(exchange, me);
  select * into shown from app.exchange_people
  where exchange_id = exchange.id and student_id = app.other(exchange, me) for update;
  if shown.code_until is not null and (shown.code_until < now() or shown.code_tries >= 5) then
    return jsonb_build_object('result', 'old');
  end if;
  if shown.code_hash is distinct from app.code_hash(exchange.id, p_code) then
    update app.exchange_people set code_tries = code_tries + 1
    where exchange_id = exchange.id and student_id = shown.student_id;
    return jsonb_build_object('result', 'wrong');
  end if;

  update app.exchanges set state = 'done', ended_at = now() where id = exchange.id;
  update app.items set state = 'exchanged', changed_at = now()
  where id in (select item_id from app.exchange_items where exchange_id = exchange.id);
  update app.exchange_items set is_open = false where exchange_id = exchange.id;
  update app.exchange_people set code_hash = null, code_until = null where exchange_id = exchange.id;
  perform app.tell(shown.student_id, 'exchange_done', jsonb_build_object('exchange_id', exchange.id), me);
  return jsonb_build_object('result', 'done');
end;
$$;
grant execute on function api.use_code_v1(uuid, text) to authenticated;

create function api.cancel_exchange_v1(p_exchange_id uuid, p_reason text, p_message text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
begin
  if exchange.state = 'cancelled' then return app.exchange_json(exchange.id, me); end if;
  if exchange.state = 'done' then raise exception 'exchange_ended'; end if;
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
grant execute on function api.cancel_exchange_v1(uuid, text, text) to authenticated;

-- Doors for our own server function `exchange-photos` ------------------------------------------------

create function api.new_exchange_photo_v1(p_student uuid, p_exchange uuid, p_item uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange app.exchanges := app.my_exchange(p_student, p_exchange);
  photo uuid;
begin
  if not exists (
    select 1 from app.exchange_items
    where exchange_id = p_exchange and item_id = p_item and from_id is distinct from p_student
  ) then
    raise exception 'not_found';
  end if;
  if (select count(photos_ok_at) from app.exchange_people where exchange_id = exchange.id) = 2 then
    raise exception 'photos_final';
  end if;
  if (select count(*) from app.exchange_photos where exchange_id = p_exchange and item_id = p_item) >= 6 then
    raise exception 'too_many_photos';
  end if;
  insert into app.exchange_photos (exchange_id, item_id, by_id) values (p_exchange, p_item, p_student) returning id into photo;
  return photo;
end;
$$;
grant execute on function api.new_exchange_photo_v1(uuid, uuid, uuid) to service_role;

create function api.exchange_photo_stored_v1(p_photo uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  exchange uuid;
begin
  update app.exchange_photos set stored_at = now() where id = p_photo returning exchange_id into exchange;
  -- Both look again, because there is something new to see.
  update app.exchange_people set photos_ok_at = null where exchange_id = exchange;
end;
$$;
grant execute on function api.exchange_photo_stored_v1(uuid) to service_role;

create function api.exchange_photos_v1(p_student uuid, p_exchange uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.my_exchange(p_student, p_exchange, false);
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'item_id', item_id, 'is_mine', by_id is not distinct from p_student,
      'taken_at', stored_at) order by stored_at, id), '[]')
    from app.exchange_photos where exchange_id = p_exchange and stored_at is not null
  );
end;
$$;
grant execute on function api.exchange_photos_v1(uuid, uuid) to service_role;

-- The same doors as before, with more behind them ----------------------------------------------------

-- New: an item that is promised stays as it is.
create or replace function app.own_item(p_student uuid, p_item_id uuid) returns app.items
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
begin
  select * into item from app.items where id = p_item_id and owner_id = p_student for update;
  if item.id is null then raise exception 'not_found'; end if;
  if item.state in ('reserved', 'exchanged') then raise exception 'item_reserved'; end if;
  return item;
end;
$$;

-- New: students with an open offer are told about a change, and offers of the old way end.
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
  elsif (item.title, item.size, item.condition, item.description, item.measurements)
    is distinct from (changed.title, changed.size, changed.condition, changed.description, changed.measurements) then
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

-- New: open offers for a removed item end.
create or replace function api.remove_item_v1(p_item_id uuid, p_why text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
begin
  if item.state <> 'removed' then
    update app.items set state = 'removed', removed_why = p_why, changed_at = now() where id = item.id;
    perform app.end_offers(item.id, null, 'item_gone');
  end if;
  return jsonb_build_object('id', item.id, 'state', 'removed');
exception when check_violation then
  raise exception 'item_invalid';
end;
$$;

-- New: how many students wait for an answer, and the exchange of an item that is promised or gone.
create or replace function api.my_items_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', item.id, 'title', item.title, 'size', item.size, 'size_is_estimate', item.size_is_estimate,
    'ways', app.ways_of(item), 'state', item.state, 'ask_until', item.ask_until, 'published_at', item.published_at,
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

-- New: my open offer, and how many students wait when it is my own item.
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
    'photos', app.photos_of(item.id), 'ways', app.ways_of(item), 'state', item.state, 'is_mine', is_mine,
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

-- New: a block also ends what both students have open together.
create or replace function api.block_student_v1(p_username text, p_blocked boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  other uuid;
begin
  select id into other from app.students
  where username = lower(p_username) and id <> me and campus_id = (select campus_id from app.students where id = me);
  if other is null then raise exception 'not_found'; end if;
  if p_blocked then
    insert into app.blocks as old (student_id, blocked_id) values (me, other)
    on conflict (student_id, blocked_id) do update
      set is_on = true, blocked_at = case when old.is_on then old.blocked_at else now() end;
    update app.offers set state = 'declined', answered_at = now()
    where state = 'waiting' and ((owner_id = me and asker_id = other) or (owner_id = other and asker_id = me));
    perform app.end_exchange(id, 'blocked', me, null, null) from app.exchanges
    where state = 'open' and ((owner_id = me and asker_id = other) or (owner_id = other and asker_id = me));
  else
    update app.blocks set is_on = false where student_id = me and blocked_id = other;
  end if;
  return jsonb_build_object('blocked', p_blocked);
end;
$$;
