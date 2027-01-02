-- Part 7: messages between two students, and reviews after an exchange. Figma 13.02 to 13.41, 8.10, 8.11, 14.02.

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days'
));
insert into app.limits (name, most) values ('chats_per_day', 30), ('messages_per_day', 500), ('review_days', 7);

-- Messages -------------------------------------------------------------------------------------------

-- One chat for one item and the student who asks about it. Nobody can write without an item.
create table app.chats (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references app.campuses (id),
  item_id uuid not null references app.items (id) on delete cascade,
  owner_id uuid not null references app.students (id) on delete cascade,
  asker_id uuid not null references app.students (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz,
  owner_read_at timestamptz,
  asker_read_at timestamptz,
  unique (item_id, asker_id),
  check (owner_id <> asker_id)
);
create index chats_owner on app.chats (owner_id, last_at desc);
create index chats_asker on app.chats (asker_id, last_at desc);

create table app.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references app.chats (id) on delete cascade,
  from_id uuid not null references app.students (id) on delete cascade,
  request_key uuid not null,
  body text not null check (length(body) between 1 and 1000),
  sent_at timestamptz not null default clock_timestamp(),
  unique (from_id, request_key)
);
create index messages_chat on app.messages (chat_id, sent_at desc);
create index messages_from on app.messages (from_id, sent_at);

-- Words that are never sent. A person fills the list. We do not publish it, so it is not in this file.
create table app.refused_words (word text primary key check (word = lower(btrim(word)) and word <> ''));

alter table app.chats enable row level security;
alter table app.messages enable row level security;
alter table app.refused_words enable row level security;
create policy both_students on app.chats for select to authenticated
  using ((select auth.uid()) in (owner_id, asker_id));
create policy both_students on app.messages for select to authenticated
  using (exists (select 1 from app.chats where id = chat_id));

create function app.check_words(p_text text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if exists (
    select 1 from app.refused_words
    where regexp_split_to_array(lower(p_text), '[^[:alnum:]]+') && array[word]
      or (word ~ '[^[:alnum:]]' and position(word in lower(p_text)) > 0)
  ) then
    raise exception 'words_refused';
  end if;
end;
$$;

-- Reviews --------------------------------------------------------------------------------------------

create table app.reviews (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references app.exchanges (id) on delete cascade,
  -- The review stays when its writer leaves BARTR. It goes when the student leaves whom it is about.
  by_id uuid references app.students (id) on delete set null,
  about_id uuid not null references app.students (id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  tags text[] not null default '{}' check (tags <@ array['On time', 'As described', 'Friendly', 'Clean']),
  comment text not null default '' check (length(comment) <= 300),
  -- Our team can take a review away, for example after a report.
  state text not null default 'shown' check (state in ('shown', 'removed')),
  written_at timestamptz not null default now(),
  unique (exchange_id, by_id)
);
create index reviews_about on app.reviews (about_id, written_at desc);
create index reviews_by on app.reviews (by_id);
alter table app.reviews enable row level security;
-- Only the own one. The other one may still be a secret.
create policy own_row on app.reviews for select to authenticated using (by_id = (select auth.uid()));

-- Both wrote, or the days for it are over. So nobody can answer a bad review with a bad review.
create function app.shown_reviews(p_student uuid) returns setof app.reviews
language sql stable set search_path = '' as $$
  select review.* from app.reviews review join app.exchanges exchange on exchange.id = review.exchange_id
  where review.about_id = p_student and review.state = 'shown' and (
    exchange.ended_at < now() - make_interval(days => app.most('review_days'))
    or (select count(*) from app.reviews where exchange_id = exchange.id) = 2
  );
$$;

create function app.rating(p_student uuid) returns text
language sql stable set search_path = '' as $$
  select round(avg(stars), 1)::text from app.shown_reviews(p_student);
$$;

create or replace function app.person(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'preferred_name', coalesce(student.preferred_name, 'A former student'), 'username', student.username,
    'exchanges', (
      select count(*) from app.exchanges where state = 'done' and p_student in (owner_id, asker_id)
    ),
    'rating', app.rating(p_student)
  ) from (select p_student as id) as one left join app.students student on student.id = one.id;
$$;

-- New: the item of the chat, and my review.
create function app.review_json(p_exchange app.exchanges, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'mine', mine.answer,
    'can_write', p_exchange.state = 'done' and mine.answer is null and app.other(p_exchange, p_me) is not null
      and p_exchange.ended_at > now() - make_interval(days => app.most('review_days'))
  ) from (select (
    select jsonb_build_object('stars', stars, 'tags', tags, 'comment', comment)
    from app.reviews where exchange_id = p_exchange.id and by_id = p_me
  ) as answer) as mine;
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

-- Doors: messages ------------------------------------------------------------------------------------

-- The chat of this student, or an error that looks the same for a wrong address and for a chat of others.
create function app.my_chat(p_me uuid, p_id uuid) returns app.chats
language plpgsql stable set search_path = '' as $$
declare
  chat app.chats;
begin
  select * into chat from app.chats where id = p_id and p_me in (owner_id, asker_id);
  if chat.id is null then raise exception 'not_found'; end if;
  return chat;
end;
$$;

create function app.can_write(p_chat app.chats) returns boolean
language sql stable set search_path = '' as $$
  select p_chat.asker_id <> all (app.blocked_pairs(p_chat.owner_id));
$$;

-- Without a name: I ask about the item of somebody else. With a name: I am the owner and answer a student.
create function api.open_chat_v1(p_item_id uuid, p_username text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  item app.items;
  asker uuid := me;
  chat uuid;
begin
  select * into item from app.items where id = p_item_id;
  if item.owner_id = me then
    select id into asker from app.students where username = lower(p_username) and id <> me;
  end if;
  select id into chat from app.chats where item_id = item.id and asker_id = asker;
  if chat is not null then return jsonb_build_object('id', chat); end if;

  if not exists (select 1 from app.offers where item_id = item.id and owner_id = item.owner_id and asker_id = asker) then
    if item.owner_id = me then raise exception 'not_found'; end if;
    item := app.visible_item(me, p_item_id);
    if item.owner_id = me then raise exception 'not_found'; end if;
  end if;
  if asker is null then raise exception 'not_found'; end if;
  perform 1 from app.students where id = me for update;
  if (select count(*) from app.chats where me in (owner_id, asker_id) and created_at > now() - interval '1 day')
    >= app.most('chats_per_day') then
    raise exception 'too_many_chats';
  end if;
  insert into app.chats (campus_id, item_id, owner_id, asker_id)
  values (item.campus_id, item.id, item.owner_id, asker)
  on conflict (item_id, asker_id) do update set item_id = excluded.item_id
  returning id into chat;
  return jsonb_build_object('id', chat);
end;
$$;
grant execute on function api.open_chat_v1(uuid, text) to authenticated;

create function app.message_json(p_message app.messages, p_me uuid) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_message.id, 'is_mine', p_message.from_id = p_me, 'body', p_message.body, 'sent_at', p_message.sent_at
  );
$$;

-- The last 200 messages. Opening the chat marks them as read.
create function api.chat_v1(p_chat_id uuid) returns jsonb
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
    'item', (select app.card(item) || jsonb_build_object('state', item.state, 'ways', app.ways_of(item))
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
grant execute on function api.chat_v1(uuid) to authenticated;

create function api.send_message_v1(p_key uuid, p_chat_id uuid, p_body text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  chat app.chats := app.my_chat(me, p_chat_id);
  words text := btrim(coalesce(p_body, ''), E' \n\r\t');
  message app.messages;
begin
  select * into message from app.messages where from_id = me and request_key = p_key;
  if message.id is not null then return app.message_json(message, me); end if;
  if words = '' then raise exception 'message_empty'; end if;
  if length(words) > 1000 then raise exception 'message_too_long'; end if;
  if not app.can_write(chat) then raise exception 'chat_closed'; end if;
  perform app.check_words(words);
  perform 1 from app.students where id = me for update;
  if (select count(*) from app.messages where from_id = me and sent_at > now() - interval '1 day')
    >= app.most('messages_per_day') then
    raise exception 'too_many_messages';
  end if;
  insert into app.messages (chat_id, from_id, request_key, body) values (chat.id, me, p_key, words)
  on conflict (from_id, request_key) do update set request_key = excluded.request_key
  returning * into message;
  update app.chats set last_at = message.sent_at where id = chat.id;
  return app.message_json(message, me);
end;
$$;
grant execute on function api.send_message_v1(uuid, uuid, text) to authenticated;

create function api.my_chats_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', chat.id,
    'other', app.person(case when chat.owner_id = me.id then chat.asker_id else chat.owner_id end),
    'item', (select app.card(item) from app.items item where item.id = chat.item_id),
    'last', (select app.message_json(message, me.id) from app.messages message
      where message.chat_id = chat.id order by message.sent_at desc limit 1),
    'unread', (select count(*) from app.messages message where message.chat_id = chat.id and message.from_id <> me.id
      and message.sent_at > coalesce(case when chat.owner_id = me.id then chat.owner_read_at else chat.asker_read_at end, '-infinity'))
  ) order by chat.last_at desc), '[]')
  from (select app.member() as id) as me
  cross join lateral (
    select * from app.chats where me.id in (owner_id, asker_id) and last_at is not null order by last_at desc limit 100
  ) as chat;
$$;
grant execute on function api.my_chats_v1() to authenticated;

-- Doors: reviews -------------------------------------------------------------------------------------

create function api.review_v1(p_exchange_id uuid, p_stars int, p_tags text[], p_comment text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  words text := btrim(coalesce(p_comment, ''));
begin
  if exists (select 1 from app.reviews where exchange_id = exchange.id and by_id = me) then
    return app.exchange_json(exchange.id, me);
  end if;
  if not (app.review_json(exchange, me) ->> 'can_write')::boolean then raise exception 'review_closed'; end if;
  if p_stars is null or p_stars not between 1 and 5 or length(words) > 300
    or not coalesce(p_tags, '{}') <@ array['On time', 'As described', 'Friendly', 'Clean'] then
    raise exception 'review_invalid';
  end if;
  perform app.check_words(words);
  insert into app.reviews (exchange_id, by_id, about_id, stars, tags, comment)
  values (exchange.id, me, app.other(exchange, me), p_stars, coalesce(p_tags, '{}'), words);
  return app.exchange_json(exchange.id, me);
end;
$$;
grant execute on function api.review_v1(uuid, int, text[], text) to authenticated;

-- New: how many exchanges, the average and the last reviews.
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
