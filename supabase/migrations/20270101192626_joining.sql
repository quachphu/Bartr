-- Part 1: a student joins with a school email. Figma sections 0 and 1.
--
-- Restricted: email, full name, sizes, free times. Only the student and BARTR can see them.
-- We save that the student said "18 or older". We never ask for a birthday.

-- Settings that a person changes in the database, without a new app -----------------------------

create table app.feature_flags (
  name text primary key check (name in ('paid_deals', 'borrowing', 'new_sellers')),
  is_on boolean not null default false
);
comment on table app.feature_flags is 'Everything with money starts off. See docs/engineering/build-plan.md.';
insert into app.feature_flags (name) values ('paid_deals'), ('borrowing'), ('new_sellers');

create table app.price_rules (
  kind text primary key check (kind in ('purchase', 'loan', 'withdrawal')),
  percent_hundredths int not null default 0 check (percent_hundredths between 0 and 10000),
  fixed_cents bigint not null default 0 check (fixed_cents >= 0)
);
comment on table app.price_rules is 'Empty until a person adds the prices. 500 hundredths of a percent is 5%.';

create table app.policy_versions (
  document text not null check (document in ('terms', 'guidelines', 'privacy')),
  version text not null check (length(version) between 1 and 20),
  published_at timestamptz not null default now(),
  primary key (document, version)
);
comment on table app.policy_versions is 'Nobody can join until all three documents are published.';

-- Campuses ---------------------------------------------------------------------------------------

create table app.campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_name text not null,
  is_open boolean not null default false
);

create table app.campus_email_endings (
  ending text primary key check (ending = lower(ending) and ending !~ '[@\s]'),
  campus_id uuid not null references app.campuses (id)
);
-- Our first campus. It stays closed until a person opens it.
with first_campus as (
  insert into app.campuses (name, short_name) values ('California State University, Long Beach', 'CSULB')
  returning id
)
insert into app.campus_email_endings (ending, campus_id) select 'student.csulb.edu', id from first_campus;
create index campus_email_endings_campus on app.campus_email_endings (campus_id);

create table app.campus_places (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references app.campuses (id),
  name text not null,
  note text not null default '',
  area text not null check (area in ('North', 'Center', 'South', 'Near parking')),
  position int not null default 0,
  is_open boolean not null default true,
  unique (campus_id, name)
);
comment on table app.campus_places is 'Public places that a person approved for meetups.';

-- Students ---------------------------------------------------------------------------------------

create table app.students (
  id uuid primary key references auth.users (id) on delete cascade,
  campus_id uuid not null references app.campuses (id),
  first_name text not null check (length(first_name) between 1 and 40),
  last_name text not null check (length(last_name) between 1 and 40),
  preferred_name text not null check (length(preferred_name) between 1 and 40),
  username text not null unique check (username = lower(username)),
  said_over_18_at timestamptz not null default now(),
  promises_at timestamptz,
  wants_news boolean not null default false,
  joined_at timestamptz not null default now()
);
create index students_campus on app.students (campus_id);

create table app.agreements (
  student_id uuid not null references app.students (id) on delete cascade,
  document text not null,
  version text not null,
  agreed_at timestamptz not null default now(),
  primary key (student_id, document, version),
  foreign key (document, version) references app.policy_versions (document, version)
);
create index agreements_document on app.agreements (document, version);

create table app.choices (
  kind text not null check (kind in ('sections', 'fit', 'styles', 'colors', 'occasions', 'goals')),
  value text not null,
  position int not null,
  primary key (kind, value)
);
comment on table app.choices is 'The answers a student can pick. Others may see them, so free text is not possible.';
insert into app.choices (kind, value, position)
select list.kind, answer.value, answer.position
from (values
  ('sections', array['Women’s clothing', 'Men’s clothing', 'All-gender clothing']),
  ('fit', array['Close', 'Regular', 'Relaxed']),
  ('styles', array['Classic', 'Vintage', 'Minimal', 'Streetwear', 'Formal', 'Cozy', 'Preppy', 'Sporty',
    'Bohemian', 'Romantic', 'Business', 'Retro', 'Y2K', 'Handmade']),
  ('colors', array['Black', 'White', 'Navy', 'Camel', 'Green', 'Red', 'Pastels', 'Patterns']),
  ('occasions', array['Everyday', 'Interview', 'Formal event', 'Graduation', 'Cultural event', 'Theater', 'Sports']),
  ('goals', array['Find affordable clothing', 'Clear my closet', 'Borrow for an event', 'Reduce waste'])
) as list (kind, choices)
cross join lateral unnest(list.choices) with ordinality as answer (value, position);

create table app.preferences (
  student_id uuid primary key references app.students (id) on delete cascade,
  sections text[] not null default '{}',
  fit text[] not null default '{}',
  styles text[] not null default '{}',
  colors text[] not null default '{}',
  occasions text[] not null default '{}',
  goals text[] not null default '{}',
  sizes jsonb not null default '{}',
  measurements jsonb not null default '{}',
  free_times text[] not null default '{}',
  places uuid[] not null default '{}',
  show_photo boolean not null default true,
  show_style boolean not null default true,
  show_items boolean not null default true,
  use_saved_items boolean not null default false,
  updated_at timestamptz not null default now()
);

-- The second wall. Phones have no way to these tables, and if that ever changes, a student still
-- reaches only the own rows.
alter table app.feature_flags enable row level security;
alter table app.price_rules enable row level security;
alter table app.policy_versions enable row level security;
alter table app.campuses enable row level security;
alter table app.campus_email_endings enable row level security;
alter table app.campus_places enable row level security;
alter table app.choices enable row level security;
alter table app.students enable row level security;
alter table app.agreements enable row level security;
alter table app.preferences enable row level security;
create policy own_row on app.students for select to authenticated using (id = (select auth.uid()));
create policy own_row on app.agreements for select to authenticated using (student_id = (select auth.uid()));
create policy own_row on app.preferences for select to authenticated using (student_id = (select auth.uid()));

-- Helpers ----------------------------------------------------------------------------------------

-- The campus of an email. Raises an error that the app can explain.
create function app.campus_of_email(p_email text) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  found_id uuid;
  found_open boolean;
begin
  if p_email is null or p_email !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'not_a_school_email';
  end if;
  select campus.id, campus.is_open into found_id, found_open
  from app.campus_email_endings ending
  join app.campuses campus on campus.id = ending.campus_id
  where ending.ending = split_part(lower(p_email), '@', 2);
  if found_id is null then
    raise exception 'not_a_school_email';
  elsif not found_open then
    raise exception 'campus_not_open';
  end if;
  return found_id;
end;
$$;

-- The student who is calling, and only when the account is open.
create function app.member() returns uuid
language plpgsql stable set search_path = '' as $$
declare
  me uuid;
begin
  select id into me from app.students where id = auth.uid() and promises_at is not null;
  if me is null then
    raise exception 'not_joined';
  end if;
  return me;
end;
$$;

-- "available", "taken" or "invalid". The name may belong to the student who asks.
create function app.username_state(p_username text, p_student uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when name.value is null
      or length(name.value) not between 3 and 20
      or name.value !~ '^[a-z][a-z0-9]*([._][a-z0-9]+)*$'
      -- Seven digits or more look like a phone or student number.
      or length(regexp_replace(name.value, '\D', '', 'g')) > 6 then 'invalid'
    when name.value ~ '^(admin|bartr|help|moderator|official|safety|staff|stripe|support|system|team)'
      or exists (
        select 1 from app.students where username = name.value and id is distinct from p_student
      ) then 'taken'
    else 'available'
  end
  from (select lower(p_username) as value) as name;
$$;

create function app.me(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(
    (
      select jsonb_build_object(
        'state', case when student.promises_at is null then 'promises' else 'active' end,
        'preferred_name', student.preferred_name,
        'username', student.username,
        'campus', campus.short_name,
        'news', student.wants_news
      )
      from app.students student
      join app.campuses campus on campus.id = student.campus_id
      where student.id = p_student
    ),
    jsonb_build_object('state', 'new')
  );
$$;

-- A list of texts from the app. Null when the app did not send it.
create function app.picked(p_details jsonb, p_kind text, p_most int) returns text[]
language plpgsql stable set search_path = '' as $$
declare
  answers text[];
begin
  if not p_details ? p_kind then
    return null;
  elsif jsonb_typeof(p_details -> p_kind) <> 'array' then
    raise exception 'preferences_invalid';
  end if;
  select coalesce(array_agg(distinct value), '{}') into answers
  from jsonb_array_elements_text(p_details -> p_kind) as item (value);
  if cardinality(answers) > p_most or exists (
    select 1 from unnest(answers) as answer (value)
    where not exists (select 1 from app.choices where kind = p_kind and choices.value = answer.value)
  ) then
    raise exception 'preferences_invalid';
  end if;
  return answers;
end;
$$;

create function app.sizes_are_valid(p_sizes jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_sizes) = 'object' and not exists (
    select 1 from jsonb_each(p_sizes) as size (size_group, answers)
    where size.size_group not in ('tops', 'us_women', 'chest', 'waist', 'length', 'shoe_system', 'shoes',
        'shoe_width', 'collar', 'sleeve')
      or case
        when jsonb_typeof(size.answers) <> 'array' then true
        else jsonb_array_length(size.answers) > 4 or exists (
          select 1 from jsonb_array_elements(size.answers) as answer (value)
          where jsonb_typeof(answer.value) <> 'string' or (answer.value #>> '{}') !~ '^[A-Za-z0-9. ’]{1,12}$'
        )
      end
  );
$$;

create function app.measurements_are_valid(p_measurements jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select jsonb_typeof(p_measurements) = 'object' and not exists (
    select 1 from jsonb_each(p_measurements) as measure (name, value)
    where case
      when measure.name = 'unit' then measure.value not in ('"in"', '"cm"')
      when measure.name not in ('chest', 'waist', 'hips', 'inside_leg') then true
      when jsonb_typeof(measure.value) <> 'number' then true
      else (measure.value #>> '{}')::numeric not between 1 and 300
    end
  );
$$;

alter table app.preferences add check (app.sizes_are_valid(sizes));
alter table app.preferences add check (app.measurements_are_valid(measurements));

create function app.preferences_of(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'sections', coalesce(mine.sections, '{}'),
    'fit', coalesce(mine.fit, '{}'),
    'styles', coalesce(mine.styles, '{}'),
    'colors', coalesce(mine.colors, '{}'),
    'occasions', coalesce(mine.occasions, '{}'),
    'goals', coalesce(mine.goals, '{}'),
    'sizes', coalesce(mine.sizes, '{}'),
    'measurements', coalesce(mine.measurements, '{}'),
    'free_times', coalesce(mine.free_times, '{}'),
    'show_photo', coalesce(mine.show_photo, true),
    'show_style', coalesce(mine.show_style, true),
    'show_items', coalesce(mine.show_items, true),
    'use_saved_items', coalesce(mine.use_saved_items, false),
    'places', (
      -- A place that closed later disappears from the list by itself.
      select coalesce(jsonb_agg(place.id order by place.position), '[]')
      from app.campus_places place where place.is_open and place.id = any (mine.places)
    ),
    'choices', (
      select jsonb_object_agg(kind, list)
      from (select kind, jsonb_agg(value order by position) as list from app.choices group by kind) as all_choices
    )
  )
  from (select p_student as id) as student
  left join app.preferences mine on mine.student_id = student.id;
$$;

-- The sign-in service asks this before it creates a user. Switch it on in supabase/config.jsonc and,
-- for the hosted project, in Authentication > Hooks.
create function app.before_user_created(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.campus_of_email(event #>> '{user,email}');
  return '{}'::jsonb;
exception when raise_exception then
  return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', sqlerrm));
end;
$$;
grant usage on schema app to supabase_auth_admin;
grant execute on function app.before_user_created(jsonb) to supabase_auth_admin;

-- Doors for the phone ----------------------------------------------------------------------------

-- What the app needs before anybody has an account.
create function api.start_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'switches', (
      select jsonb_object_agg(
        flag.name,
        -- Borrowing uses payments, so it cannot be on alone.
        flag.is_on and (flag.name <> 'borrowing' or exists (
          select 1 from app.feature_flags where name = 'paid_deals' and is_on
        ))
      )
      from app.feature_flags flag
    ),
    'prices', (
      select jsonb_object_agg(kind, jsonb_build_object(
        'percent_hundredths', percent_hundredths, 'fixed_cents', fixed_cents
      ))
      from app.price_rules
    ),
    'policies', (
      select jsonb_object_agg(document, version)
      from (
        select distinct on (document) document, version
        from app.policy_versions where published_at <= now()
        order by document, published_at desc, version desc
      ) as newest
    ),
    'campuses', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', campus.name,
        'is_open', campus.is_open,
        'email_endings', (
          select coalesce(jsonb_agg(ending order by ending), '[]')
          from app.campus_email_endings where campus_id = campus.id
        )
      ) order by campus.name), '[]')
      from app.campuses campus
    )
  );
$$;
grant execute on function api.start_v1() to anon, authenticated;

create function api.me_v1() returns jsonb
language sql stable security definer set search_path = '' as $$ select app.me(auth.uid()) $$;
grant execute on function api.me_v1() to authenticated;

create function api.username_state_v1(p_username text) returns text
language sql stable security definer set search_path = ''
as $$ select app.username_state(p_username, auth.uid()) $$;
grant execute on function api.username_state_v1(text) to authenticated;

create function api.username_ideas_v1(p_name text) returns text[]
language sql stable security definer set search_path = '' as $$
  with base as (
    select case when length(letters) < 2 then 'student' else left(letters, 11) end as word
    from (select lower(regexp_replace(p_name, '[^A-Za-z]', '', 'g')) as letters) as name
  ),
  ideas as (
    select word || ending as username, position
    from base
    cross join unnest(array['.wears', 's.closet', '.style', '.looks']) with ordinality as words (ending, position)
    union all
    select word || '.' || number, number from base cross join generate_series(10, 99) as number
  )
  select coalesce(array_agg(username order by position), '{}')
  from (
    select username, position from ideas
    where app.username_state(username, auth.uid()) = 'available'
    order by position limit 3
  ) as free;
$$;
grant execute on function api.username_ideas_v1(text) to authenticated;

-- Creates the account in one step. Sending it again returns the account that exists.
create function api.join_v1(p_details jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  email text;
  confirmed timestamptz;
  campus uuid;
  first text := btrim(coalesce(p_details ->> 'first_name', ''));
  last text := btrim(coalesce(p_details ->> 'last_name', ''));
  preferred text := btrim(coalesce(p_details ->> 'preferred_name', ''));
  name text := lower(p_details ->> 'username');
  policies jsonb := api.start_v1() -> 'policies';
begin
  if exists (select 1 from app.students where id = me) then
    return app.me(me);
  end if;

  if (p_details ->> 'over_18')::boolean is not true then raise exception 'must_be_18'; end if;
  if first = '' then raise exception 'first_name_missing'; end if;
  if last = '' then raise exception 'last_name_missing'; end if;
  if greatest(length(first), length(last), length(preferred)) > 40 then
    raise exception 'name_too_long';
  end if;

  select users.email, users.email_confirmed_at into email, confirmed from auth.users users where users.id = me;
  campus := app.campus_of_email(email);
  if confirmed is null then raise exception 'email_not_confirmed'; end if;

  if policies is null or not policies ?& array['terms', 'guidelines', 'privacy'] then
    raise exception 'policies_missing';
  elsif not p_details @> policies then
    raise exception 'policies_changed';
  end if;

  if app.username_state(name, me) <> 'available' then
    raise exception using message = 'username_' || app.username_state(name, me);
  end if;

  begin
    insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, wants_news)
    values (me, campus, first, last, coalesce(nullif(preferred, ''), first), name,
      coalesce((p_details ->> 'news')::boolean, false));
  exception when unique_violation then
    -- Two taps or two students at the same moment.
    if exists (select 1 from app.students where id = me) then
      return app.me(me);
    end if;
    raise exception 'username_taken';
  end;

  insert into app.agreements (student_id, document, version)
  select me, document, version from jsonb_each_text(policies) as policy (document, version);
  return app.me(me);
end;
$$;
grant execute on function api.join_v1(jsonb) to authenticated;

create function api.accept_promises_v1() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  update app.students set promises_at = coalesce(promises_at, now()) where id = auth.uid();
  if not found then
    raise exception 'not_joined';
  end if;
  return app.me(auth.uid());
end;
$$;
grant execute on function api.accept_promises_v1() to authenticated;

create function api.campus_places_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(
    jsonb_build_object('id', place.id, 'name', place.name, 'note', place.note, 'area', place.area)
    order by place.position, place.name
  ), '[]')
  from app.campus_places place
  where place.is_open
    and place.campus_id = (select campus_id from app.students where id = app.member());
$$;
grant execute on function api.campus_places_v1() to authenticated;

create function api.preferences_v1() returns jsonb
language sql stable security definer set search_path = '' as $$ select app.preferences_of(app.member()) $$;
grant execute on function api.preferences_v1() to authenticated;

-- Saves only the answers that are sent, so one step never removes another.
create function api.save_preferences_v1(p_changes jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  times text[];
  chosen uuid[];
begin
  if jsonb_typeof(p_changes) is distinct from 'object' or p_changes - array[
    'sections', 'fit', 'styles', 'colors', 'occasions', 'goals', 'sizes', 'measurements', 'free_times',
    'places', 'show_photo', 'show_style', 'show_items', 'use_saved_items'
  ] <> '{}' then
    raise exception 'preferences_invalid';
  end if;

  if p_changes ? 'free_times' then
    select coalesce(array_agg(distinct value), '{}') into times
    from jsonb_array_elements_text(p_changes -> 'free_times') as item (value);
    if exists (
      select 1 from unnest(times) as moment
      where moment !~ '^(mon|tue|wed|thu|fri)_(morning|midday|afternoon)$'
    ) then
      raise exception 'preferences_invalid';
    end if;
  end if;

  if p_changes ? 'places' then
    select coalesce(array_agg(distinct value::uuid), '{}') into chosen
    from jsonb_array_elements_text(p_changes -> 'places') as item (value);
    if exists (
      select 1 from unnest(chosen) as choice (id)
      where not exists (
        select 1 from app.campus_places place
        join app.students student on student.campus_id = place.campus_id
        where place.id = choice.id and place.is_open and student.id = me
      )
    ) then
      raise exception 'preferences_invalid';
    end if;
  end if;

  insert into app.preferences (student_id) values (me) on conflict do nothing;
  update app.preferences set
    sections = coalesce(app.picked(p_changes, 'sections', 3), sections),
    fit = coalesce(app.picked(p_changes, 'fit', 3), fit),
    styles = coalesce(app.picked(p_changes, 'styles', 5), styles),
    colors = coalesce(app.picked(p_changes, 'colors', 8), colors),
    occasions = coalesce(app.picked(p_changes, 'occasions', 7), occasions),
    goals = coalesce(app.picked(p_changes, 'goals', 4), goals),
    sizes = coalesce(p_changes -> 'sizes', sizes),
    measurements = coalesce(p_changes -> 'measurements', measurements),
    free_times = coalesce(times, free_times),
    places = coalesce(chosen, places),
    show_photo = coalesce((p_changes ->> 'show_photo')::boolean, show_photo),
    show_style = coalesce((p_changes ->> 'show_style')::boolean, show_style),
    show_items = coalesce((p_changes ->> 'show_items')::boolean, show_items),
    use_saved_items = coalesce((p_changes ->> 'use_saved_items')::boolean, use_saved_items),
    updated_at = now()
  where student_id = me;

  return app.preferences_of(me);
exception
  -- A wrong kind of value, or a table check that says no.
  when check_violation or data_exception then
    raise exception 'preferences_invalid';
end;
$$;
grant execute on function api.save_preferences_v1(jsonb) to authenticated;
