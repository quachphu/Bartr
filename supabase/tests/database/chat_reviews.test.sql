-- Messages between two students about one item, and reviews after an exchange.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

-- Calls a function as a guest (null) or as a student. Returns its answer, or the error.
create function pg_temp.ask(student uuid, statement text) returns jsonb
language plpgsql as $$
declare
  answer jsonb;
begin
  perform set_config('request.jwt.claim.sub', coalesce(student::text, ''), true);
  perform set_config(
    'request.jwt.claims',
    case when student is null then '' else json_build_object('sub', student)::text end,
    true
  );
  execute format('set local role %I', case when student is null then 'anon' else 'authenticated' end);
  execute 'select to_jsonb((' || statement || '))' into answer;
  reset role;
  return answer;
exception when others then
  return to_jsonb(case when sqlstate = 'P0001' then sqlerrm else sqlstate end);
end;
$$;

-- What our own functions on the server may do.
create function pg_temp.server(statement text) returns jsonb
language plpgsql as $$
declare
  answer jsonb;
begin
  set local role service_role;
  execute 'select to_jsonb((' || statement || '))' into answer;
  reset role;
  return answer;
exception when others then
  return to_jsonb(case when sqlstate = 'P0001' then sqlerrm else sqlstate end);
end;
$$;

create function pg_temp.maya() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.noor() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000002'::uuid $$;
create function pg_temp.far() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000003'::uuid $$;
create function pg_temp.new() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000004'::uuid $$;

-- A photo that is saved and not used yet.
create function pg_temp.photo(student uuid) returns uuid
language plpgsql as $$
declare
  photo uuid := (pg_temp.server(format('api.new_photo_v1(%L)', student)) #>> '{}')::uuid;
begin
  perform pg_temp.server(format('api.photo_stored_v1(%L)', photo));
  return photo;
end;
$$;

-- A complete listing with two new photos and some parts changed.
create function pg_temp.item(student uuid, changes jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'title', 'Navy wool blazer', 'type', 'Coat', 'size', 'M', 'size_is_estimate', false,
    'measurements', '{}'::jsonb, 'color', 'Blue', 'material', 'Wool', 'brand', null,
    'description', 'Single-breasted blazer. Fully lined.', 'condition', 'Like new',
    'swap', '{"kinds": ["Coats", "Knits"], "sizes": ["M"], "wish": "A warm coat"}'::jsonb,
    'is_mine_and_genuine', true
  ) || case when changes ? 'photos' then '{}' else jsonb_build_object('photos', jsonb_build_array(
    jsonb_build_object('id', pg_temp.photo(student), 'part', 'front'),
    jsonb_build_object('id', pg_temp.photo(student), 'part', 'back')
  )) end || changes;
$$;

create function pg_temp.publish(student uuid, item jsonb, key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.publish_item_v1(%L, %L::jsonb)', key, item)) $$;


-- The database keeps one time for the whole test, so the clock moves by changing what was written.
select plan(54);

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true),
  ('c0000000-0000-4000-8000-000000000002', 'Far Away College', 'Far', true);
insert into app.campus_places (id, campus_id, name, note, area) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Library entrance', 'Wide steps', 'Center'),
  ('b0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Far gate', '', 'Center');
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 4) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
  (pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', 'Maya', 'Secret', 'Maya', 'maya.wears', now()),
  (pg_temp.noor(), 'c0000000-0000-4000-8000-000000000001', 'Noor', 'Secret', 'Noor', 'noor.wears', now()),
  (pg_temp.far(), 'c0000000-0000-4000-8000-000000000002', 'Ana', 'Secret', 'Ana', 'ana.wears', now()),
  (pg_temp.new(), 'c0000000-0000-4000-8000-000000000001', 'Eli', 'Secret', 'Eli', 'eli.wears', now());
update app.limits set most = 1000 where name = 'photos_per_day';

create temporary table made (name text primary key, id uuid);
create function pg_temp.id(which text) returns uuid language sql as $$ select id from made where name = which $$;
create function pg_temp.keep(which text, answer jsonb) returns jsonb
language sql as $$
  insert into made values (which, (coalesce(answer ->> 'id', answer ->> 'exchange_id'))::uuid)
  on conflict (name) do update set id = excluded.id;
  select answer;
$$;
create function pg_temp.add(which text, student uuid, changes jsonb default '{}') returns jsonb
language sql as $$ select pg_temp.keep(which, pg_temp.publish(student, pg_temp.item(student, changes))) $$;
create function pg_temp.state(which text) returns text language sql as $$ select state from app.items where id = pg_temp.id(which) $$;
create function pg_temp.swap(student uuid, wanted text, give text[], key uuid default gen_random_uuid(), words text default 'Hello') returns jsonb
language sql as $$
  select pg_temp.ask(student, format('api.offer_swap_v1(%L, %L, %L, %L)', key, pg_temp.id(wanted),
    array(select pg_temp.id(name) from unnest(give) as name), words));
$$;
create function pg_temp.request(student uuid, wanted text, days text default '{tue}') returns jsonb
language sql as $$
  select pg_temp.ask(student, format('api.request_gift_v1(%L, %L, %L, %L)', gen_random_uuid(), pg_temp.id(wanted), 'Please', days));
$$;
create function pg_temp.reply(student uuid, offer text, yes boolean) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.answer_offer_v1(%L, %L)', pg_temp.id(offer), yes)) $$;
-- Calls a function whose first value is the exchange.
create function pg_temp.do(student uuid, door text, exchange text, rest text default '') returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.%s(%L%s)', door, pg_temp.id(exchange), rest)) $$;
create function pg_temp.see(student uuid, exchange text) returns jsonb
language sql as $$ select pg_temp.do(student, 'exchange_v1', exchange) $$;
create function pg_temp.news(student uuid) returns jsonb
language sql as $$ select pg_temp.ask(student, 'api.notices_v1()') #> '{0,kind}' $$;
-- A plan for a moment that is some hours from now.
create function pg_temp.plan(student uuid, exchange text, hours numeric, place int default 1) returns jsonb
language sql as $$
  select pg_temp.do(student, 'suggest_plan_v1', exchange, format(', %L, %L, %L, %L',
    'b0000000-0000-4000-8000-00000000000' || place, now() + make_interval(mins => (hours * 60)::int), 'Green sweater', ''));
$$;
create function pg_temp.agree(student uuid, exchange text) returns jsonb
language sql as $$
  select pg_temp.ask(student, format('api.agree_plan_v1(%L)', (select id from app.plans where exchange_id = pg_temp.id(exchange) and state = 'waiting')));
$$;
create function pg_temp.picture(student uuid, exchange text, item text) returns jsonb
language plpgsql as $$
declare
  photo jsonb := pg_temp.server(format('api.new_exchange_photo_v1(%L, %L, %L)', student, pg_temp.id(exchange), pg_temp.id(item)));
begin
  if photo #>> '{}' ~ '^[0-9a-f-]{36}$' then perform pg_temp.server(format('api.exchange_photo_stored_v1(%L)', photo #>> '{}')); end if;
  return photo;
end;
$$;

select pg_temp.add('coat', pg_temp.noor(), '{"title": "Camel coat", "size": "S"}');
select pg_temp.add('blazer', pg_temp.maya(), '{"title": "Navy wool blazer"}');
select pg_temp.add('far', pg_temp.far(), '{"title": "Far coat"}');

create function pg_temp.open(student uuid, item text, username text default null) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.open_chat_v1(%L, %L)', pg_temp.id(item), username)) $$;
create function pg_temp.send(student uuid, chat text, words text, key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.send_message_v1(%L, %L, %L)', key, pg_temp.id(chat), words)) $$;
create function pg_temp.read(student uuid, chat text) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.chat_v1(%L)', pg_temp.id(chat))) $$;
create function pg_temp.chats(student uuid) returns jsonb
language sql as $$ select pg_temp.ask(student, 'api.my_chats_v1()') $$;

-- Opening a chat ------------------------------------------------------------------------------------
select is(pg_temp.open(null, 'coat'), '"42501"', 'a guest cannot write to anybody');
select pg_temp.keep('chat', pg_temp.open(pg_temp.maya(), 'coat'));
select isnt(pg_temp.id('chat'), null, 'a student asks about an item');
select is(pg_temp.open(pg_temp.maya(), 'coat') ->> 'id', pg_temp.id('chat')::text, 'there is one chat for one item and one student');
select is(pg_temp.open(pg_temp.maya(), 'far'), '"not_found"', 'not about an item of another campus');
select is(pg_temp.open(pg_temp.noor(), 'coat', 'eli.wears'), '"not_found"', 'the owner cannot write to somebody who never asked');
select is(pg_temp.open(pg_temp.noor(), 'coat', 'maya.wears') ->> 'id', pg_temp.id('chat')::text, 'the owner opens the chat with a student who asked');
select is(pg_temp.open(pg_temp.noor(), 'coat'), '"not_found"', 'nobody writes to themself');
select is(pg_temp.chats(pg_temp.noor()), '[]', 'an empty chat is not in the list');

-- Writing and reading --------------------------------------------------------------------------------
select is(pg_temp.send(pg_temp.maya(), 'chat', '  Is the coat still available? ', 'e0000000-0000-4000-8000-000000000001') ->> 'body', 'Is the coat still available?', 'a message is sent without the spaces around it');
select pg_temp.send(pg_temp.maya(), 'chat', 'Is the coat still available?', 'e0000000-0000-4000-8000-000000000001');
select is(jsonb_array_length(pg_temp.read(pg_temp.maya(), 'chat') -> 'messages'), 1, 'sending the same message twice sends it once');
select is(pg_temp.send(pg_temp.maya(), 'chat', '   '), '"message_empty"', 'an empty message is not sent');
select is(pg_temp.send(pg_temp.maya(), 'chat', repeat('a', 1001)), '"message_too_long"', 'a very long message is not sent');
select is(pg_temp.send(pg_temp.new(), 'chat', 'Hello'), '"not_found"', 'another student cannot write here');
select is(pg_temp.read(pg_temp.new(), 'chat'), '"not_found"', 'and cannot read it');
select is(pg_temp.read(pg_temp.far(), 'chat'), '"not_found"', 'nor can a student of another campus');
select is((pg_temp.chats(pg_temp.noor()) #>> '{0,unread}')::int, 1, 'the owner sees one new message');
select is((pg_temp.chats(pg_temp.maya()) #>> '{0,unread}')::int, 0, 'my own message is not new to me');
select is(pg_temp.read(pg_temp.noor(), 'chat') #>> '{messages,0,is_mine}', 'false', 'the owner reads the message of the other student');
select is((pg_temp.chats(pg_temp.noor()) #>> '{0,unread}')::int, 0, 'after that it is not new any more');
select pg_temp.send(pg_temp.noor(), 'chat', 'Yes, it is.');
select is(pg_temp.chats(pg_temp.maya()) #>> '{0,last,body}', 'Yes, it is.', 'the list shows the last message');
select is(pg_temp.read(pg_temp.maya(), 'chat') #>> '{messages,1,body}', 'Yes, it is.', 'messages are in the order of time');
select is(pg_temp.read(pg_temp.maya(), 'chat') #>> '{item,title}', 'Camel coat', 'the chat knows its item');
select is(pg_temp.read(pg_temp.maya(), 'chat')::text ~ 'Secret|example.edu', false, 'no full name and no email');

-- Words that a person put on the list ---------------------------------------------------------------
insert into app.refused_words (word) values ('badword');
select is(pg_temp.send(pg_temp.maya(), 'chat', 'You are a BadWord!'), '"words_refused"', 'a refused word is not sent');
select is(pg_temp.send(pg_temp.maya(), 'chat', 'badwording is another word') ->> 'body', 'badwording is another word', 'only whole words count');

-- Limits --------------------------------------------------------------------------------------------
update app.limits set most = 3 where name = 'messages_per_day';
select pg_temp.send(pg_temp.maya(), 'chat', 'One');
select is(pg_temp.send(pg_temp.maya(), 'chat', 'Two'), '"too_many_messages"', 'nobody writes like a robot');
update app.limits set most = 500 where name = 'messages_per_day';
update app.limits set most = 1 where name = 'chats_per_day';
select pg_temp.add('scarf', pg_temp.noor(), '{"title": "Red scarf"}');
select is(pg_temp.open(pg_temp.maya(), 'scarf'), '"too_many_chats"', 'nobody opens many chats in one day');
update app.limits set most = 30 where name = 'chats_per_day';

-- A block ends the chat for both --------------------------------------------------------------------
select is(pg_temp.read(pg_temp.maya(), 'chat') ->> 'can_write', 'true', 'both can write');
select pg_temp.ask(pg_temp.noor(), 'api.block_student_v1(''maya.wears'', true)');
select is(pg_temp.send(pg_temp.maya(), 'chat', 'Hello?'), '"chat_closed"', 'a blocked student cannot write');
select is(pg_temp.send(pg_temp.noor(), 'chat', 'Hello?'), '"chat_closed"', 'and the one who blocked cannot either');
select is(pg_temp.read(pg_temp.maya(), 'chat') ->> 'can_write', 'false', 'the page knows it');
select pg_temp.ask(pg_temp.noor(), 'api.block_student_v1(''maya.wears'', false)');
select is(pg_temp.read(pg_temp.maya(), 'chat') ->> 'can_write', 'true', 'after unblocking both can write again');

-- An exchange and its chat --------------------------------------------------------------------------
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'coat', '{blazer}'));
select pg_temp.keep('deal', pg_temp.reply(pg_temp.noor(), 'offer', true));
select is(pg_temp.see(pg_temp.maya(), 'deal') ->> 'item_id', pg_temp.id('coat')::text, 'the exchange knows the item of its chat');
select is(pg_temp.open(pg_temp.maya(), 'coat') ->> 'id', pg_temp.id('chat')::text, 'the chat continues while the item is reserved');
select is(pg_temp.open(pg_temp.noor(), 'coat', 'maya.wears') ->> 'id', pg_temp.id('chat')::text, 'for both students');
select is(pg_temp.read(pg_temp.maya(), 'chat') ->> 'exchange_id', pg_temp.id('deal')::text, 'the chat leads to the exchange');

-- Reviews -------------------------------------------------------------------------------------------
create function pg_temp.review(student uuid, stars int, tags text[] default '{}', words text default '') returns jsonb
language sql as $$ select pg_temp.do(student, 'review_v1', 'deal', format(', %L, %L, %L', stars, tags, words)) $$;
select is(pg_temp.review(pg_temp.maya(), 5), '"review_closed"', 'nobody reviews an exchange that is not finished');
update app.exchanges set state = 'done', ended_at = now() where id = pg_temp.id('deal');
select is(pg_temp.see(pg_temp.maya(), 'deal') #>> '{review,can_write}', 'true', 'after the exchange a review is possible');
select is(pg_temp.review(pg_temp.maya(), 6), '"review_invalid"', 'five stars are the most');
select is(pg_temp.review(pg_temp.maya(), 5, '{Rich}'), '"review_invalid"', 'only the words of the list');
select is(pg_temp.review(pg_temp.maya(), 5, '{}', 'What a badword'), '"words_refused"', 'refused words are not in reviews');
select is(pg_temp.review(pg_temp.new(), 1), '"not_found"', 'only the two students can review');
select is(pg_temp.review(pg_temp.maya(), 4, '{"On time", "Friendly"}', 'A lovely coat.') #>> '{review,mine,stars}', '4', 'a review is saved');
select is(pg_temp.review(pg_temp.maya(), 1) #>> '{review,mine,stars}', '4', 'it cannot be changed afterwards');
select is(pg_temp.see(pg_temp.noor(), 'deal') ->> 'review', '{"mine": null, "can_write": true}', 'the other student does not learn about it');
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') -> 'reviews', '[]', 'nobody sees it while the other one can still write');
select pg_temp.review(pg_temp.noor(), 5, '{Clean}');
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') #>> '{reviews,0,comment}', 'A lovely coat.', 'when both have written, both are visible');
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') ->> 'rating', '4.0', 'the average has one decimal');
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') ->> 'exchanges', '1', 'the page counts finished exchanges');
select is(pg_temp.see(pg_temp.maya(), 'deal') #>> '{other,rating}', '4.0', 'and the other pages show it');

-- One of two wrote, and the time is over.
update app.reviews set state = 'removed' where by_id = pg_temp.maya();
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') ->> 'rating', null, 'a review that our team removed does not count');
select pg_temp.add('bag', pg_temp.noor(), '{"title": "Canvas bag"}');
select pg_temp.add('belt', pg_temp.maya(), '{"title": "Brown belt"}');
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'bag', '{belt}'));
select pg_temp.keep('deal', pg_temp.reply(pg_temp.noor(), 'offer', true));
update app.exchanges set state = 'done', ended_at = now() - interval '6 days' where id = pg_temp.id('deal');
select pg_temp.review(pg_temp.maya(), 3);
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') ->> 'rating', null, 'one review waits');
update app.exchanges set ended_at = now() - interval '8 days' where id = pg_temp.id('deal');
select is(pg_temp.ask(pg_temp.new(), 'api.student_v1(''noor.wears'')') ->> 'rating', '3.0', 'after 7 days it is visible');
select is(pg_temp.review(pg_temp.noor(), 1), '"review_closed"', 'and nobody can answer it with a bad one');

select * from finish();
rollback;
