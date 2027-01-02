-- Part 8: personal information, a copy of the data, and leaving BARTR. Figma 16.02 to 16.44.

-- What was reported, as it was at that moment. A later change or a deleted account does not remove it.
alter table app.cases add column evidence jsonb;
create function app.keep_evidence() returns trigger
language plpgsql volatile set search_path = '' as $$
begin
  new.evidence := jsonb_strip_nulls(jsonb_build_object(
    'username', (select username from app.students where id = new.about_id),
    'item', (
      select jsonb_build_object('title', title, 'description', description, 'photos', (
        select coalesce(jsonb_agg(photo.id), '[]') from app.photos photo where photo.item_id = item.id
      )) from app.items item where item.id = new.item_id
    ),
    'messages', (
      select jsonb_agg(jsonb_build_object(
        'by_reported', from_id is not distinct from new.about_id, 'body', body, 'sent_at', sent_at
      ) order by sent_at)
      from (select * from app.messages where chat_id = new.chat_id order by sent_at desc limit 100) as message
    )
  ));
  return new;
end;
$$;
create trigger keep_evidence before insert on app.cases for each row execute function app.keep_evidence();

-- Why students leave. Without a name, so nobody can find out who wrote it.
create table app.goodbyes (
  id uuid primary key default gen_random_uuid(),
  why text[] not null,
  left_on date not null default current_date
);
alter table app.goodbyes enable row level security;

-- A paused student who deletes the account and comes back is still paused. We keep a fingerprint of the
-- email, not the email.
create table app.paused_emails (
  email_hash text primary key,
  paused_why text
);
alter table app.paused_emails enable row level security;
comment on table app.paused_emails is 'The privacy policy has to name it.';

create function app.email_hash(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select encode(sha256(convert_to(lower(email), 'UTF8')), 'hex') from auth.users where id = p_student;
$$;

create function app.still_paused() returns trigger
language plpgsql volatile set search_path = '' as $$
begin
  new.paused_why := coalesce(new.paused_why, (
    select paused_why from app.paused_emails where email_hash = app.email_hash(new.id)
  ));
  return new;
end;
$$;
create trigger still_paused before insert on app.students for each row execute function app.still_paused();

-- The page for a new username promises: once every 30 days.
alter table app.students add column username_changed_at timestamptz;
alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days'
));
insert into app.limits (name, most) values ('username_days', 30);

-- Doors ------------------------------------------------------------------------------------------------

create function app.account_json(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'first_name', student.first_name, 'last_name', student.last_name, 'preferred_name', student.preferred_name,
    'username', student.username, 'email', users.email, 'campus', campus.name,
    'email_confirmed_at', users.email_confirmed_at, 'joined_at', student.joined_at,
    'said_over_18_at', student.said_over_18_at, 'news', student.wants_news,
    'ai_allowed', student.ai_allowed, 'ai_answered_at', student.ai_answered_at,
    'agreements', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'document', document, 'version', version, 'agreed_at', agreed_at
      ) order by document, agreed_at desc), '[]')
      from app.agreements where student_id = student.id
    )
  )
  from app.students student
  join app.campuses campus on campus.id = student.campus_id
  join auth.users users on users.id = student.id
  where student.id = p_student;
$$;

create function api.my_account_v1() returns jsonb
language sql stable security definer set search_path = '' as $$ select app.account_json(app.member()) $$;
grant execute on function api.my_account_v1() to authenticated;

-- Changes only what is sent.
create function api.change_account_v1(p_changes jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  first text := btrim(p_changes ->> 'first_name');
  last text := btrim(p_changes ->> 'last_name');
  preferred text := btrim(p_changes ->> 'preferred_name');
  name text := lower(p_changes ->> 'username');
  old app.students;
begin
  if jsonb_typeof(p_changes) is distinct from 'object'
    or p_changes - array['first_name', 'last_name', 'preferred_name', 'username', 'news'] <> '{}' then
    raise exception 'account_invalid';
  end if;
  if first = '' then raise exception 'first_name_missing'; end if;
  if last = '' then raise exception 'last_name_missing'; end if;
  if greatest(length(first), length(last), length(preferred)) > 40 then raise exception 'name_too_long'; end if;
  if name is not null and app.username_state(name, me) <> 'available' then
    raise exception using message = 'username_' || app.username_state(name, me);
  end if;
  select * into old from app.students where id = me for update;
  if name = old.username then
    name := null;
  elsif name is not null and old.username_changed_at > now() - make_interval(days => app.most('username_days')) then
    raise exception 'username_too_soon';
  end if;
  update app.students set
    username_changed_at = case when name is null then username_changed_at else now() end,
    first_name = coalesce(first, first_name), last_name = coalesce(last, last_name),
    preferred_name = coalesce(nullif(preferred, ''), preferred_name), username = coalesce(name, username),
    wants_news = coalesce((p_changes ->> 'news')::boolean, wants_news)
  where id = me;
  return app.account_json(me);
exception when unique_violation then
  raise exception 'username_taken';
end;
$$;
grant execute on function api.change_account_v1(jsonb) to authenticated;

-- A copy for the student. Only what belongs to them: not the words or names of others.
create function api.my_data_v1() returns jsonb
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
grant execute on function api.my_data_v1() to authenticated;

-- Overwrites the chosen parts, so nothing of them is left. The account and open exchanges stay.
-- Saved items are not here: a row is the whole data, and removing rows needs the yes of a person.
create function api.forget_v1(p_what text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  if p_what is null or not p_what <@ array['saved_searches', 'sizes', 'style', 'times'] then
    raise exception 'account_invalid';
  end if;
  update app.preferences set
    sizes = case when 'sizes' = any (p_what) then '{}' else sizes end,
    measurements = case when 'sizes' = any (p_what) then '{}' else measurements end,
    fit = case when 'sizes' = any (p_what) then '{}' else fit end,
    styles = case when 'style' = any (p_what) then '{}' else styles end,
    colors = case when 'style' = any (p_what) then '{}' else colors end,
    occasions = case when 'style' = any (p_what) then '{}' else occasions end,
    free_times = case when 'times' = any (p_what) then '{}' else free_times end,
    places = case when 'times' = any (p_what) then '{}' else places end,
    updated_at = now()
  where student_id = me;
  if 'saved_searches' = any (p_what) then
    update app.saved_searches set is_on = false, informs = false, filters = jsonb_build_object('forgotten', id)
    where student_id = me;
  end if;
end;
$$;
grant execute on function api.forget_v1(text[]) to authenticated;

-- Only our server asks, after it checked the code from the email. Then it deletes the user, and the
-- tables follow.
create function api.leave_v1(p_student uuid, p_why text[] default '{}') returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  student app.students;
begin
  select * into student from app.students where id = p_student for update;
  if student.id is null then return; end if;
  if exists (select 1 from app.exchanges where state = 'open' and student.id in (owner_id, asker_id)) then
    raise exception 'exchanges_open';
  end if;
  perform app.end_offers(id, null, 'item_gone') from app.items
  where owner_id = student.id and state in ('active', 'paused');
  update app.items set state = 'removed', changed_at = now()
  where owner_id = student.id and state in ('active', 'paused', 'held');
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
grant execute on function api.leave_v1(uuid, text[]) to service_role;

-- New: photos that an open report needs stay, also after the account is gone.
create or replace function api.photos_to_delete_v1() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from (
    select photo.id from app.photos photo
    left join app.items item on item.id = photo.item_id
    where photo.deleted_at is null and (
      item.state = 'removed' or (item.id is null and photo.created_at < now() - interval '1 day')
    ) and not exists (
      select 1 from app.cases where closed_at is null and evidence #> '{item,photos}' ? photo.id::text
    )
    order by photo.created_at limit 50
  ) as old;
$$;
