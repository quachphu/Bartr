-- Part 2: a student lists an item. Figma section 4, and the item pages in section 3.
--
-- Everyone may see an item and its photos. Only verified students of the same campus see who owns it
-- and where to meet. Money is not built yet, so an item can be swapped without cash or given away.

-- Lists and limits that a person can change without a new app --------------------------------------

create table app.item_choices (
  kind text not null check (kind in ('types', 'colors', 'materials', 'conditions', 'swap_kinds', 'swap_sizes')),
  value text not null,
  position int not null,
  primary key (kind, value)
);
insert into app.item_choices (kind, value, position)
select list.kind, answer.value, answer.position
from (values
  ('types', array['Coat', 'Knit', 'Shirt', 'Trousers', 'Dress', 'Shoes', 'Bag', 'Other']),
  ('colors', array['Black', 'White', 'Grey', 'Blue', 'Brown', 'Green', 'Red', 'Another color']),
  ('materials', array['Wool', 'Cotton', 'Linen', 'Silk', 'Synthetic']),
  ('conditions', array['New with tag', 'Like new', 'Good', 'Worn']),
  ('swap_kinds', array['Coats', 'Knits', 'Shirts', 'Trousers', 'Shoes', 'Anything']),
  ('swap_sizes', array['XS', 'S', 'M', 'L', 'XL', 'Any size'])
) as list (kind, choices)
cross join lateral unnest(list.choices) with ordinality as answer (value, position);

create table app.limits (
  name text primary key check (name in ('photos_per_day')),
  most int not null check (most >= 0)
);
comment on table app.limits is 'Protection against robots and large bills. Not a business rule.';
insert into app.limits (name, most) values ('photos_per_day', 100);

-- Items --------------------------------------------------------------------------------------------

create table app.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references app.students (id) on delete cascade,
  campus_id uuid not null references app.campuses (id),
  request_key uuid not null,
  state text not null default 'active' check (state in ('active', 'paused', 'removed')),
  title text not null check (length(title) between 1 and 60),
  type text not null,
  size text not null check (size ~ '^[A-Za-z0-9][A-Za-z0-9 ./-]{0,11}$'),
  size_is_estimate boolean not null default false,
  measurements jsonb not null default '{}',
  color text not null,
  material text,
  brand text check (length(brand) between 1 and 40),
  description text not null default '' check (length(description) <= 500),
  condition text not null,
  -- Swap. Empty when the owner does not offer it.
  swap_kinds text[] check (cardinality(swap_kinds) > 0),
  swap_sizes text[] check (cardinality(swap_sizes) > 0),
  swap_wish text check (length(swap_wish) <= 200),
  -- Give away. Empty when the owner does not offer it.
  gift_days int check (gift_days in (1, 3, 7)),
  gift_meet_days text[] check (cardinality(gift_meet_days) > 0 and gift_meet_days <@ array['mon', 'tue', 'wed', 'thu', 'fri']),
  gift_places uuid[],
  gift_note text check (length(gift_note) <= 200),
  ask_until timestamptz,
  published_at timestamptz not null default clock_timestamp(),
  changed_at timestamptz not null default now(),
  removed_why text check (removed_why in ('keep', 'outside', 'mistake', 'no_offers')),
  unique (owner_id, request_key),
  check (num_nulls(swap_kinds, swap_sizes, swap_wish) in (0, 3)),
  check (num_nulls(gift_days, gift_meet_days, gift_places, gift_note, ask_until) in (0, 5)),
  -- One way at least, and a gift is only a gift.
  check ((swap_kinds is null) <> (gift_days is null))
);
comment on column app.items.size_is_estimate is 'The label is missing, so other students read "About M".';
comment on column app.items.removed_why is 'Private. It helps us to improve.';
create index items_feed on app.items (campus_id, published_at desc, id desc) where state = 'active';
create index items_owner on app.items (owner_id, published_at desc);

create table app.photos (
  id uuid primary key default gen_random_uuid(),
  -- Empty after the account was deleted, so the file is still found and deleted too.
  owner_id uuid references app.students (id) on delete set null,
  item_id uuid references app.items (id) on delete set null,
  part text check (part in ('front', 'back', 'label', 'damage', 'more')),
  position int,
  created_at timestamptz not null default now(),
  stored_at timestamptz,
  deleted_at timestamptz,
  unique (item_id, position) deferrable initially deferred
);
comment on table app.photos is 'The file is listing-photos/<id>.jpg. Anyone with the id can see it; the id cannot be guessed.';
create index photos_owner on app.photos (owner_id, created_at);
create index photos_unused on app.photos (created_at) where item_id is null and deleted_at is null;

alter table app.item_choices enable row level security;
alter table app.limits enable row level security;
alter table app.items enable row level security;
alter table app.photos enable row level security;
create policy own_row on app.items for select to authenticated using (owner_id = (select auth.uid()));
create policy own_row on app.photos for select to authenticated using (owner_id = (select auth.uid()));

-- Helpers ------------------------------------------------------------------------------------------

create function app.is_item_choice(p_kind text, p_value text) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from app.item_choices where kind = p_kind and value = p_value);
$$;

-- A list from the app, without doubles. Every value must be one of our choices.
create function app.item_choice_list(p_kind text, p_values jsonb) returns text[]
language plpgsql stable set search_path = '' as $$
declare
  answers text[];
begin
  select coalesce(array_agg(distinct value), '{}') into answers
  from jsonb_array_elements_text(p_values) as item (value);
  if exists (select 1 from unnest(answers) as value where not app.is_item_choice(p_kind, value)) then
    raise exception 'item_invalid';
  end if;
  return answers;
end;
$$;

-- Width, length and sleeve of the item that lies flat, in inches.
create function app.item_measurements_are_valid(p_measurements jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_measurements) = 'object' and not exists (
    select 1 from jsonb_each(p_measurements) as measure (name, value)
    where case
      when measure.name not in ('width', 'length', 'sleeve') then true
      when jsonb_typeof(measure.value) <> 'number' then true
      else (measure.value #>> '{}')::numeric not between 1 and 100
    end
  );
$$;
alter table app.items add check (app.item_measurements_are_valid(measurements));

create function app.ways_of(p_item app.items) returns text[]
language sql immutable set search_path = '' as $$
  select array_remove(array[
    case when p_item.swap_kinds is not null then 'swap' end,
    case when p_item.gift_days is not null then 'gift' end
  ], null);
$$;

create function app.photos_of(p_item uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'part', part) order by position), '[]')
  from app.photos where item_id = p_item;
$$;

-- Checks everything and saves it in one step: the words, the ways and the photos.
create function app.save_item(p_id uuid, p_key uuid, p_student uuid, p_item jsonb) returns void
language plpgsql volatile set search_path = '' as $$
declare
  campus uuid;
  swap jsonb := nullif(p_item -> 'swap', 'null');
  gift jsonb := nullif(p_item -> 'gift', 'null');
  places uuid[];
  photo_count int;
begin
  if jsonb_typeof(p_item) is distinct from 'object' or p_item - array[
    'title', 'type', 'size', 'size_is_estimate', 'measurements', 'color', 'material', 'brand', 'description',
    'condition', 'photos', 'swap', 'gift', 'is_mine_and_genuine'
  ] <> '{}' then
    raise exception 'item_invalid';
  end if;

  if coalesce(btrim(p_item ->> 'title'), '') = '' then raise exception 'title_missing'; end if;
  if p_item ->> 'type' is null then raise exception 'type_missing'; end if;
  if coalesce(btrim(p_item ->> 'size'), '') = '' then raise exception 'size_missing'; end if;
  if p_item ->> 'color' is null then raise exception 'color_missing'; end if;
  if p_item ->> 'condition' is null then raise exception 'condition_missing'; end if;
  if swap is null and gift is null then raise exception 'way_missing'; end if;
  if (p_item ->> 'is_mine_and_genuine')::boolean is not true then raise exception 'promise_missing'; end if;
  photo_count := jsonb_array_length(p_item -> 'photos');
  if coalesce(photo_count, 0) < 2 then raise exception 'photos_missing'; end if;

  if photo_count > 8
    or not app.is_item_choice('types', p_item ->> 'type')
    or not app.is_item_choice('colors', p_item ->> 'color')
    or not app.is_item_choice('conditions', p_item ->> 'condition')
    or (p_item ->> 'material' is not null and not app.is_item_choice('materials', p_item ->> 'material'))
    or swap - array['kinds', 'sizes', 'wish'] <> '{}'
    or gift - array['days', 'meet_days', 'places', 'note'] <> '{}' then
    raise exception 'item_invalid';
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
    description, condition, swap_kinds, swap_sizes, swap_wish, gift_days, gift_meet_days, gift_places, gift_note, ask_until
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
    now() + make_interval(days => (gift ->> 'days')::int)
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
    changed_at = now();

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

-- The own item, and it must still exist. The lock makes a second change wait for the first.
create function app.own_item(p_student uuid, p_item_id uuid) returns app.items
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
begin
  select * into item from app.items
  where id = p_item_id and owner_id = p_student
  for update;
  if item.id is null then
    raise exception 'not_found';
  end if;
  return item;
end;
$$;

-- Doors for the phone ------------------------------------------------------------------------------

create function api.item_choices_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(kind, list)
  from (select kind, jsonb_agg(value order by position) as list from app.item_choices group by kind) as choices
  where app.member() is not null;
$$;
grant execute on function api.item_choices_v1() to authenticated;

-- The phone makes the key before the first try. The same key always gives the same item.
create function api.publish_item_v1(p_key uuid, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  new_id uuid := gen_random_uuid();
  old_id uuid;
begin
  select id into old_id from app.items where owner_id = me and request_key = p_key;
  if old_id is null then
    begin
      perform app.save_item(new_id, p_key, me, p_item);
    exception when unique_violation then
      -- Two taps at the same moment: the other one was first.
      select id into old_id from app.items where owner_id = me and request_key = p_key;
      if old_id is null then raise exception 'item_invalid'; end if;
    end;
  end if;
  return jsonb_build_object('id', coalesce(old_id, new_id));
end;
$$;
grant execute on function api.publish_item_v1(uuid, jsonb) to authenticated;

create function api.change_item_v1(p_item_id uuid, p_item jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
begin
  if item.state = 'removed' then raise exception 'not_found'; end if;
  perform app.save_item(item.id, item.request_key, item.owner_id, p_item);
  return jsonb_build_object('id', item.id);
end;
$$;
grant execute on function api.change_item_v1(uuid, jsonb) to authenticated;

create function api.pause_item_v1(p_item_id uuid, p_paused boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
  new_state text := case when p_paused then 'paused' else 'active' end;
begin
  if item.state = 'removed' then raise exception 'not_found'; end if;
  update app.items set state = new_state, changed_at = now() where id = item.id;
  return jsonb_build_object('id', item.id, 'state', new_state);
end;
$$;
grant execute on function api.pause_item_v1(uuid, boolean) to authenticated;

create function api.remove_item_v1(p_item_id uuid, p_why text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  item app.items := app.own_item(app.member(), p_item_id);
begin
  if item.state <> 'removed' then
    update app.items set state = 'removed', removed_why = p_why, changed_at = now() where id = item.id;
  end if;
  return jsonb_build_object('id', item.id, 'state', 'removed');
exception when check_violation then
  raise exception 'item_invalid';
end;
$$;
grant execute on function api.remove_item_v1(uuid, text) to authenticated;

create function api.my_items_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', item.id, 'title', item.title, 'size', item.size, 'size_is_estimate', item.size_is_estimate,
    'ways', app.ways_of(item), 'state', item.state, 'ask_until', item.ask_until, 'published_at', item.published_at,
    'photo', app.photos_of(item.id) #> '{0,id}'
  ) order by item.published_at desc, item.id desc), '[]')
  from app.items item
  where item.owner_id = app.member() and item.state <> 'removed';
$$;
grant execute on function api.my_items_v1() to authenticated;

-- The campus of a student with an open account. Empty for a guest.
create function app.viewer_campus() returns uuid
language sql stable set search_path = '' as $$
  select campus_id from app.students where id = auth.uid() and promises_at is not null;
$$;

-- Newest first, 20 at a time. p_after is the last item of the page before.
create function api.feed_v1(p_way text default null, p_after uuid default null) returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select app.viewer_campus() as campus_id),
  page as (
    select item.* from app.items item
    where item.state = 'active'
      -- A student sees the own campus. A guest sees every open campus.
      and item.campus_id in (
        select campus.id from app.campuses campus, viewer
        where campus.id = viewer.campus_id or (viewer.campus_id is null and campus.is_open)
      )
      and (item.ask_until is null or item.ask_until > now())
      and (p_way is null or p_way = any (app.ways_of(item)))
      and (p_after is null or (item.published_at, item.id) < (
        select last.published_at, last.id from app.items last where last.id = p_after
      ))
    order by item.published_at desc, item.id desc
    limit 21
  ),
  numbered as (select page.*, row_number() over (order by published_at desc, id desc) as place from page)
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'id', item.id, 'title', item.title, 'size', item.size, 'size_is_estimate', item.size_is_estimate,
      'ways', app.ways_of(page), 'photo', app.photos_of(item.id) #> '{0,id}'
    ) order by item.place) filter (where item.place <= 20), '[]'),
    'next', case when count(*) > 20 then max(item.id::text) filter (where item.place = 20) end
  )
  from numbered item join page on page.id = item.id;
$$;
grant execute on function api.feed_v1(text, uuid) to anon, authenticated;

create function api.item_v1(p_item_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  item app.items;
  viewer uuid := app.viewer_campus();
  is_mine boolean;
begin
  select * into item from app.items where id = p_item_id and state <> 'removed';
  is_mine := coalesce(item.owner_id = auth.uid(), false);
  if item.id is null or not (is_mine or (
    item.state = 'active' and (item.ask_until is null or item.ask_until > now()) and case
      when viewer is null then exists (select 1 from app.campuses where id = item.campus_id and is_open)
      else item.campus_id = viewer
    end
  )) then
    raise exception 'not_found';
  end if;

  return jsonb_build_object(
    'id', item.id, 'title', item.title, 'type', item.type, 'size', item.size,
    'size_is_estimate', item.size_is_estimate, 'measurements', item.measurements, 'color', item.color,
    'material', item.material, 'brand', item.brand, 'description', item.description, 'condition', item.condition,
    'photos', app.photos_of(item.id), 'ways', app.ways_of(item), 'state', item.state, 'is_mine', is_mine,
    'published_at', item.published_at,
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
    'owner', case when viewer is not null then (
      select jsonb_build_object('preferred_name', preferred_name, 'username', username)
      from app.students where id = item.owner_id
    ) end
  );
end;
$$;
grant execute on function api.item_v1(uuid) to anon, authenticated;

-- Doors for our own server function `listing-photos` --------------------------------------------------

-- A name for the file, before it is stored.
create function api.new_photo_v1(p_student uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  photo uuid;
begin
  if not exists (select 1 from app.students where id = p_student and promises_at is not null) then
    raise exception 'not_joined';
  end if;
  if (select count(*) from app.photos where owner_id = p_student and created_at > now() - interval '1 day')
    >= (select most from app.limits where name = 'photos_per_day') then
    raise exception 'too_many_photos';
  end if;
  insert into app.photos (owner_id) values (p_student) returning id into photo;
  return photo;
end;
$$;
grant execute on function api.new_photo_v1(uuid) to service_role;

create function api.photo_stored_v1(p_photo uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update app.photos set stored_at = coalesce(stored_at, now()) where id = p_photo;
$$;
grant execute on function api.photo_stored_v1(uuid) to service_role;

-- Photos that no listing shows: of a removed item, of a deleted account, or never used for a day.
create function api.photos_to_delete_v1() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from (
    select photo.id from app.photos photo
    left join app.items item on item.id = photo.item_id
    where photo.deleted_at is null and (
      item.state = 'removed' or (item.id is null and photo.created_at < now() - interval '1 day')
    )
    order by photo.created_at limit 50
  ) as old;
$$;
grant execute on function api.photos_to_delete_v1() to service_role;

create function api.photos_deleted_v1(p_photos uuid[]) returns void
language sql volatile security definer set search_path = '' as $$
  update app.photos set deleted_at = now() where id = any (p_photos);
$$;
grant execute on function api.photos_deleted_v1(uuid[]) to service_role;
