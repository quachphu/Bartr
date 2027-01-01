-- Part 3: a student finds an item. Figma sections 2 and 3.
--
-- Search, filters, saved items and searches, alerts inside the app, the page of another student,
-- hiding an item and blocking a student. Nothing here is visible to another student.

-- Words that find an item -------------------------------------------------------------------------

-- Students use other names for the same type. Only words that fit every item of the type.
create function app.other_names(p_type text) returns text
language sql immutable set search_path = '' as $$
  select case p_type
    when 'Coat' then 'jacket' when 'Knit' then 'sweater' when 'Shirt' then 'top' when 'Trousers' then 'pants'
    when 'Shoes' then 'footwear' when 'Bag' then 'purse' else '' end;
$$;

alter table app.items add column search tsvector not null generated always as (
  to_tsvector('pg_catalog.english', title || ' ' || type || ' ' || app.other_names(type) || ' ' || color || ' '
    || coalesce(material, '') || ' ' || coalesce(brand, '') || ' ' || description)
) stored;
create index items_search on app.items using gin (search) where state = 'active';

-- "Green woo" finds a green wool coat. Every word must fit, and the start of a word is enough.
create function app.search_words(p_words text) returns tsquery
language sql immutable set search_path = '' as $$
  select nullif(to_tsquery('pg_catalog.english', coalesce(string_agg(word || ':*', ' & '), '')), ''::tsquery)
  from (
    select word from regexp_split_to_table(lower(left(p_words, 60)), '[^[:alnum:]]+') as word where word <> '' limit 6
  ) as words;
$$;

-- My sizes, as "Shirt M" or "Shoes 9". Only groups that belong to the type of clothing count.
create function app.fitting(p_sizes jsonb) returns text[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(distinct choice.value || ' ' || size.value), '{}')
  from app.item_choices choice
  cross join lateral unnest(case choice.value
    when 'Shoes' then array['shoes']
    when 'Trousers' then array['tops', 'waist', 'us_women']
    when 'Bag' then array[]::text[]
    else array['tops', 'chest', 'us_women', 'collar']
  end) as size_group
  cross join lateral jsonb_array_elements_text(coalesce(p_sizes -> size_group, '[]')) as size (value)
  where choice.kind = 'types';
$$;

-- What a student keeps ----------------------------------------------------------------------------

create table app.saved_items (
  student_id uuid not null references app.students (id) on delete cascade,
  item_id uuid not null references app.items (id) on delete cascade,
  saved_at timestamptz not null default now(),
  is_on boolean not null default true,
  primary key (student_id, item_id)
);
create index saved_items_item on app.saved_items (item_id);

create table app.hidden_items (
  student_id uuid not null references app.students (id) on delete cascade,
  item_id uuid not null references app.items (id) on delete cascade,
  is_on boolean not null default true,
  primary key (student_id, item_id)
);
create index hidden_items_item on app.hidden_items (item_id);

create table app.saved_searches (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references app.students (id) on delete cascade,
  filters jsonb not null,
  informs boolean not null default true,
  is_on boolean not null default true,
  saved_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  unique (student_id, filters)
);

create table app.blocks (
  student_id uuid not null references app.students (id) on delete cascade,
  blocked_id uuid not null references app.students (id) on delete cascade,
  blocked_at timestamptz not null default now(),
  is_on boolean not null default true,
  primary key (student_id, blocked_id),
  check (student_id <> blocked_id)
);
create index blocks_blocked on app.blocks (blocked_id);

-- What happened while the student was away. The phone finds the words for each kind.
create table app.notices (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references app.students (id) on delete cascade,
  kind text not null check (kind in ('search_match')),
  about jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp(),
  read_at timestamptz
);
create index notices_student on app.notices (student_id, created_at desc);

alter table app.saved_items enable row level security;
alter table app.hidden_items enable row level security;
alter table app.saved_searches enable row level security;
alter table app.blocks enable row level security;
alter table app.notices enable row level security;
create policy own_row on app.saved_items for select to authenticated using (student_id = (select auth.uid()));
create policy own_row on app.hidden_items for select to authenticated using (student_id = (select auth.uid()));
create policy own_row on app.saved_searches for select to authenticated using (student_id = (select auth.uid()));
create policy own_row on app.blocks for select to authenticated using (student_id = (select auth.uid()));
create policy own_row on app.notices for select to authenticated using (student_id = (select auth.uid()));

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches'
));
insert into app.limits (name, most) values ('saved_searches', 20);

-- Helpers ------------------------------------------------------------------------------------------

-- A block works in both directions, and nobody is told.
create function app.blocked_pairs(p_student uuid) returns uuid[]
language sql stable set search_path = '' as $$
  select coalesce(array_agg(case when student_id = p_student then blocked_id else student_id end), '{}')
  from app.blocks where is_on and p_student in (student_id, blocked_id);
$$;

create function app.tell(p_student uuid, p_kind text, p_about jsonb) returns void
language sql volatile set search_path = '' as $$
  insert into app.notices (student_id, kind, about) values (p_student, p_kind, p_about);
$$;

-- Only filters that exist, without the empty ones, so the same search always looks the same.
create function app.clean_filters(p_filters jsonb) returns jsonb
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
        when list.name = 'ways' then answer.value not in ('swap', 'gift')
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

create function app.texts(p_list jsonb) returns text[]
language sql immutable set search_path = '' as $$
  select array_agg(value) from jsonb_array_elements_text(p_list) as item (value);
$$;

-- The items that this person may see and that fit, in order. Home, the search, saved searches and the
-- alerts all ask here, so they always agree. A guest (null) sees every open campus.
create function app.find_items(
  p_viewer uuid, p_filters jsonb, p_most int, p_by_size boolean default false,
  p_after uuid default null, p_since timestamptz default null, p_only uuid default null
) returns table (id uuid, place bigint)
language plpgsql stable set search_path = '' set plan_cache_mode = force_custom_plan as $$
declare
  campuses uuid[];
  blocked uuid[] := app.blocked_pairs(p_viewer);
  hidden uuid[];
  -- What fits this student, such as "Shirt M".
  mine text[] := '{}'::text[];
  words tsquery := app.search_words(p_filters ->> 'words');
  types text[] := app.texts(p_filters -> 'types');
  sizes text[] := app.texts(p_filters -> 'sizes');
  ways text[] := app.texts(p_filters -> 'ways');
  conditions text[] := app.texts(p_filters -> 'conditions');
  only_mine boolean := coalesce((p_filters ->> 'my_sizes')::boolean, false);
  last_at timestamptz;
  last_fits boolean;
begin
  if p_viewer is null then
    select array_agg(campus.id) into campuses from app.campuses campus where campus.is_open;
  else
    select array[student.campus_id] into campuses from app.students student where student.id = p_viewer;
    select coalesce(app.fitting(answers.sizes), '{}') into mine
    from (select p_viewer as id) as viewer left join app.preferences answers on answers.student_id = viewer.id;
    select array_agg(item_id) into hidden from app.hidden_items where student_id = p_viewer and is_on;
  end if;
  if p_after is not null then
    select item.published_at, (item.type || ' ' || btrim(split_part(item.size, '/', 1)) = any (mine)) into last_at, last_fits
    from app.items item where item.id = p_after;
  end if;

  if p_by_size and mine <> '{}' then
    return query
      select item.id, row_number() over (
        order by (item.type || ' ' || btrim(split_part(item.size, '/', 1)) = any (mine)) desc, item.published_at desc, item.id desc)
      from app.items item
      where item.state = 'active' and item.campus_id = any (campuses) and item.owner_id <> all (blocked)
        and (item.ask_until is null or item.ask_until > now())
        and (hidden is null or item.id <> all (hidden))
        and (words is null or item.search @@ words)
        and (types is null or item.type = any (types))
        and (sizes is null or btrim(split_part(item.size, '/', 1)) = any (sizes))
        and (conditions is null or item.condition = any (conditions))
        and (ways is null or app.ways_of(item) && ways)
        and (not only_mine or (item.type || ' ' || btrim(split_part(item.size, '/', 1)) = any (mine)))
        and (p_after is null or ((item.type || ' ' || btrim(split_part(item.size, '/', 1)) = any (mine)), item.published_at, item.id) < (last_fits, last_at, p_after))
      order by 2 limit p_most;
  else
    return query
      select item.id, row_number() over (order by item.published_at desc, item.id desc)
      from app.items item
      where item.state = 'active' and item.campus_id = any (campuses) and item.owner_id <> all (blocked)
        and (item.ask_until is null or item.ask_until > now())
        and (hidden is null or item.id <> all (hidden))
        and (words is null or item.search @@ words)
        and (types is null or item.type = any (types))
        and (sizes is null or btrim(split_part(item.size, '/', 1)) = any (sizes))
        and (conditions is null or item.condition = any (conditions))
        and (ways is null or app.ways_of(item) && ways)
        and (not only_mine or (item.type || ' ' || btrim(split_part(item.size, '/', 1)) = any (mine)))
        and (p_since is null or item.published_at > p_since)
        and (p_only is null or item.id = p_only)
        and (p_after is null or (item.published_at, item.id) < (last_at, p_after))
      order by item.published_at desc, item.id desc limit p_most;
  end if;
end;
$$;

-- One item in a list. The heart is filled when this person saved it.
create function app.item_line(p_item app.items, p_viewer uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_item.id, 'title', p_item.title, 'size', p_item.size, 'size_is_estimate', p_item.size_is_estimate,
    'ways', app.ways_of(p_item), 'photo', app.photos_of(p_item.id) #> '{0,id}',
    'saved', exists (select 1 from app.saved_items where item_id = p_item.id and student_id = p_viewer and is_on)
  );
$$;

-- The caller when the account is finished. Empty for a guest.
create function app.viewer() returns uuid
language sql stable set search_path = '' as $$
  select id from app.students where id = auth.uid() and promises_at is not null;
$$;

-- An item that this student may see now, or an error.
create function app.visible_item(p_student uuid, p_item_id uuid) returns app.items
language plpgsql stable set search_path = '' as $$
declare
  item app.items;
begin
  select * into item from app.items where id = p_item_id and state = 'active'
    and campus_id = (select campus_id from app.students where id = p_student)
    and owner_id <> all (app.blocked_pairs(p_student))
    and (ask_until is null or ask_until > now());
  if item.id is null then raise exception 'not_found'; end if;
  return item;
end;
$$;

-- Everybody who waits for an item like this one finds an alert. Each search finds only what its student may see.
create function app.tell_searchers(p_item uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  search app.saved_searches;
begin
  for search in
    select saved.* from app.saved_searches saved
    join app.students student on student.id = saved.student_id
    join app.items item on item.id = p_item and item.campus_id = student.campus_id and item.owner_id <> student.id
    where saved.is_on and saved.informs
  loop
    if exists (select 1 from app.find_items(search.student_id, search.filters, 1, p_only => p_item)) then
      perform app.tell(search.student_id, 'search_match', jsonb_build_object('item_id', p_item, 'search_id', search.id));
    end if;
  end loop;
end;
$$;

-- Doors for the phone ------------------------------------------------------------------------------

-- No phone uses the first version yet, so it does not stay.
drop function api.feed_v1(text, uuid);

-- 20 items at a time. p_after is the last item of the page before. The count stops at 100.
create function api.feed_v2(p_filters jsonb default '{}', p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.viewer();
  filters jsonb := app.clean_filters(p_filters);
  answer jsonb;
begin
  with found as (
    select * from app.find_items(me, filters, 101, coalesce(p_filters ->> 'sort', '') = 'my_sizes', p_after)
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(app.item_line(item, me) order by found.place) filter (where found.place <= 20), '[]'),
    'next', case when count(*) > 20 then max(item.id::text) filter (where found.place = 20) end,
    'count', count(*)
  ) into answer
  from found join app.items item on item.id = found.id;
  return answer;
end;
$$;
grant execute on function api.feed_v2(jsonb, uuid) to anon, authenticated;

create function api.save_item_v1(p_item_id uuid, p_saved boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  if p_saved then
    insert into app.saved_items as old (student_id, item_id) values (me, (app.visible_item(me, p_item_id)).id)
    on conflict (student_id, item_id) do update
      set is_on = true, saved_at = case when old.is_on then old.saved_at else now() end;
  else
    update app.saved_items set is_on = false where student_id = me and item_id = p_item_id;
  end if;
  return jsonb_build_object('saved', p_saved);
end;
$$;
grant execute on function api.save_item_v1(uuid, boolean) to authenticated;

-- An item that left stays here with a note, so the student knows what happened to it.
create function api.saved_items_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app.item_line(item, saved.student_id) || jsonb_build_object(
    'is_gone', item.state <> 'active' or coalesce(item.ask_until <= now(), false)
  ) order by saved.saved_at desc), '[]')
  from app.saved_items saved
  join app.items item on item.id = saved.item_id
  where saved.student_id = app.member() and saved.is_on and item.owner_id <> all (app.blocked_pairs(saved.student_id));
$$;
grant execute on function api.saved_items_v1() to authenticated;

create function api.hide_item_v1(p_item_id uuid, p_hidden boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  insert into app.hidden_items (student_id, item_id, is_on)
  select me, id, p_hidden from app.items where id = p_item_id
  on conflict (student_id, item_id) do update set is_on = excluded.is_on;
  return jsonb_build_object('hidden', p_hidden);
end;
$$;
grant execute on function api.hide_item_v1(uuid, boolean) to authenticated;

create function app.searches_of(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'filters', filters, 'informs', informs,
    'new_items', (select count(*) from app.find_items(p_student, filters, 10, p_since => seen_at))
  ) order by saved_at desc, id), '[]')
  from app.saved_searches where student_id = p_student and is_on;
$$;

create function api.my_searches_v1() returns jsonb
language sql stable security definer set search_path = '' as $$ select app.searches_of(app.member()) $$;
grant execute on function api.my_searches_v1() to authenticated;

create function api.save_search_v1(p_filters jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  clean jsonb := app.clean_filters(p_filters);
begin
  if clean = '{}' then raise exception 'filters_invalid'; end if;
  -- The lock makes a second request of the same student wait, so the count is right.
  perform 1 from app.students where id = me for update;
  if (select count(*) from app.saved_searches where student_id = me and is_on and filters <> clean)
    >= (select most from app.limits where name = 'saved_searches') then
    raise exception 'too_many_searches';
  end if;
  insert into app.saved_searches (student_id, filters) values (me, clean)
  on conflict (student_id, filters) do update set is_on = true, informs = true, seen_at = now();
  return app.searches_of(me);
end;
$$;
grant execute on function api.save_search_v1(jsonb) to authenticated;

-- "informs" turns the alert on or off, "seen" clears the number, "removed" takes the search away.
create function api.change_search_v1(p_search_id uuid, p_change text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  update app.saved_searches set
    informs = case p_change when 'inform' then true when 'silent' then false else informs end,
    seen_at = case p_change when 'seen' then now() else seen_at end,
    is_on = p_change <> 'removed',
    filters = case p_change when 'removed' then jsonb_build_object('removed', id) else filters end
  where id = p_search_id and student_id = me and is_on;
  return app.searches_of(me);
end;
$$;
grant execute on function api.change_search_v1(uuid, text) to authenticated;

create function api.notices_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', notice.id, 'kind', notice.kind, 'about', notice.about, 'created_at', notice.created_at,
    'is_new', notice.read_at is null, 'title', item.title, 'photo', app.photos_of(item.id) #> '{0,id}'
  ) order by notice.created_at desc), '[]')
  from (
    select * from app.notices where student_id = app.member() order by created_at desc limit 50
  ) as notice
  left join app.items item on item.id = (notice.about ->> 'item_id')::uuid;
$$;
grant execute on function api.notices_v1() to authenticated;

create function api.notices_read_v1() returns void
language sql volatile security definer set search_path = '' as $$
  update app.notices set read_at = now() where student_id = app.member() and read_at is null;
$$;
grant execute on function api.notices_read_v1() to authenticated;

-- What a verified student sees of another one. Never the full name, the email, sizes or free times.
create function api.student_v1(p_username text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.member();
  other app.students;
  mine app.preferences;
  is_blocked boolean;
begin
  select student.* into other from app.students student
  where student.username = lower(p_username) and student.promises_at is not null
    and student.campus_id = (select campus_id from app.students where id = me);
  is_blocked := exists (select 1 from app.blocks where student_id = me and blocked_id = other.id and is_on);
  if other.id is null or (not is_blocked and other.id = any (app.blocked_pairs(me))) then
    raise exception 'not_found';
  end if;
  select * into mine from app.preferences where student_id = other.id;
  return jsonb_build_object(
    'username', other.username, 'preferred_name', other.preferred_name, 'joined_at', other.joined_at,
    'is_me', other.id = me, 'is_blocked', is_blocked,
    'styles', case when not is_blocked and coalesce(mine.show_style, true) then coalesce(mine.styles, '{}') else '{}' end,
    'items', case when not is_blocked and coalesce(mine.show_items, true) then (
      select coalesce(jsonb_agg(app.item_line(item, me) order by item.published_at desc, item.id desc), '[]')
      from (
        select * from app.items
        where owner_id = other.id and state = 'active' and (ask_until is null or ask_until > now())
        order by published_at desc limit 60
      ) as item
    ) else '[]' end
  );
end;
$$;
grant execute on function api.student_v1(text) to authenticated;

create function api.block_student_v1(p_username text, p_blocked boolean) returns jsonb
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
  else
    update app.blocks set is_on = false where student_id = me and blocked_id = other;
  end if;
  return jsonb_build_object('blocked', p_blocked);
end;
$$;
grant execute on function api.block_student_v1(text, boolean) to authenticated;

create function api.blocked_students_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'username', student.username, 'preferred_name', student.preferred_name, 'blocked_at', block.blocked_at
  ) order by block.blocked_at desc), '[]')
  from app.blocks block join app.students student on student.id = block.blocked_id
  where block.student_id = app.member() and block.is_on;
$$;
grant execute on function api.blocked_students_v1() to authenticated;

-- The same doors as before, with more behind them ---------------------------------------------------

-- New: everybody who saved a search like this finds an alert.
create or replace function api.publish_item_v1(p_key uuid, p_item jsonb) returns jsonb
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
      perform app.tell_searchers(new_id);
    exception when unique_violation then
      -- Two taps at the same moment: the other one was first.
      select id into old_id from app.items where owner_id = me and request_key = p_key;
      if old_id is null then raise exception 'item_invalid'; end if;
    end;
  end if;
  return jsonb_build_object('id', coalesce(old_id, new_id));
end;
$$;

-- New: nobody sees the item of a blocked student, and the heart.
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
