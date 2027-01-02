-- A few words that a student writes about themselves. Other students read them on the profile.
alter table app.students add column about text not null default '' check (length(about) <= 160);

create or replace function app.account_json(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'first_name', student.first_name, 'last_name', student.last_name, 'preferred_name', student.preferred_name,
    'username', student.username, 'about', student.about, 'email', users.email, 'campus', campus.name,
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

-- New: about.
create or replace function api.change_account_v1(p_changes jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  first text := btrim(p_changes ->> 'first_name');
  last text := btrim(p_changes ->> 'last_name');
  preferred text := btrim(p_changes ->> 'preferred_name');
  name text := lower(p_changes ->> 'username');
  about_me text := btrim(p_changes ->> 'about', E' \n\r\t');
  old app.students;
begin
  if jsonb_typeof(p_changes) is distinct from 'object'
    or p_changes - array['first_name', 'last_name', 'preferred_name', 'username', 'news', 'about'] <> '{}' then
    raise exception 'account_invalid';
  end if;
  if first = '' then raise exception 'first_name_missing'; end if;
  if last = '' then raise exception 'last_name_missing'; end if;
  if greatest(length(first), length(last), length(preferred)) > 40 then raise exception 'name_too_long'; end if;
  if name is not null and app.username_state(name, me) <> 'available' then
    raise exception using message = 'username_' || app.username_state(name, me);
  end if;
  if length(about_me) > 160 then raise exception 'about_too_long'; end if;
  -- A phone number, an address, a link or the name of a payment account moves a deal out of BARTR.
  if about_me ~* '(://|www\.|@|\.(com|org|net|edu|me|io|app)\y|[0-9][0-9 ().-]{5,}[0-9])' then
    raise exception 'about_contact';
  end if;
  if about_me <> '' then perform app.check_words(about_me); end if;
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
    about = coalesce(about_me, about),
    wants_news = coalesce((p_changes ->> 'news')::boolean, wants_news)
  where id = me;
  return app.account_json(me);
exception when unique_violation then
  raise exception 'username_taken';
end;
$$;

-- New: about.
create or replace function api.student_v1(p_username text) returns jsonb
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
    'about', case when is_blocked then '' else other.about end,
    'exchanges', (select count(*) from app.exchanges where state = 'done' and other.id in (owner_id, asker_id)),
    'rating', app.rating(other.id),
    'review_count', (select count(*) from app.shown_reviews(other.id)),
    'reviews', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', review.id, 'name', coalesce(writer.preferred_name, 'A former student'), 'stars', review.stars,
        'tags', review.tags, 'comment', review.comment, 'written_at', review.written_at
      ) order by review.written_at desc, review.id), '[]')
      from (select * from app.shown_reviews(other.id) order by written_at desc limit 30) as review
      left join app.students writer on writer.id = review.by_id
    ),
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
