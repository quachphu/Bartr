-- A student sees, changes, copies and deletes the own data, and leaves BARTR.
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
select plan(39);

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

select pg_temp.add('blazer', pg_temp.maya());
insert into app.policy_versions (document, version) values ('terms', '1'), ('guidelines', '1'), ('privacy', '1');
insert into app.agreements (student_id, document, version) values (pg_temp.maya(), 'terms', '1');
create function pg_temp.change(student uuid, changes jsonb) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.change_account_v1(%L)', changes)) $$;
create function pg_temp.leave(student uuid, why text[] default '{}') returns jsonb
language sql as $$ select pg_temp.server(format('to_jsonb(api.leave_v1(%L, %L))', student, why)) $$;

-- Seeing and changing --------------------------------------------------------------------------------
select is(pg_temp.ask(null, 'api.my_account_v1()'), '"42501"', 'a guest has no account');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_account_v1()') ->> 'last_name', 'Secret', 'a student sees the own full name');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_account_v1()') ->> 'email', '1@example.edu', 'and the own email');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_account_v1()') #>> '{agreements,0,document}', 'terms', 'and what they agreed to');
select is(pg_temp.change(pg_temp.maya(), '{"last_name": " Rivera "}') ->> 'last_name', 'Rivera', 'the name can be corrected');
select is(pg_temp.change(pg_temp.maya(), '{"last_name": " "}'), '"last_name_missing"', 'but not be empty');
select is(pg_temp.change(pg_temp.maya(), '{"username": "noor.wears"}'), '"username_taken"', 'a username belongs to one student');
select is(pg_temp.change(pg_temp.maya(), '{"about": "  Simple pieces that last. "}') ->> 'about', 'Simple pieces that last.', 'a few words about me');
select is(pg_temp.ask(pg_temp.noor(), 'api.student_v1(''maya.wears'')') ->> 'about', 'Simple pieces that last.', 'other students read them');
select is((
  select count(*)::int from unnest(array['Call 562 555 0100', 'me@example.org', 'see www.example.org', 'https://example.org/x', 'pay to @maya-pays']) as words
  where pg_temp.change(pg_temp.maya(), jsonb_build_object('about', words)) = '"about_contact"'
), 5, 'no phone number, address or link, so everybody stays in the app');
select is(pg_temp.change(pg_temp.maya(), jsonb_build_object('about', repeat('a', 161))), '"about_too_long"', 'and not too many');
insert into app.refused_words values ('badword');
select is(pg_temp.change(pg_temp.maya(), '{"about": "I am a badword"}'), '"words_refused"', 'and no refused words');
select is(pg_temp.change(pg_temp.maya(), '{"about": ""}') ->> 'about', '', 'empty again');
select is(pg_temp.change(pg_temp.maya(), '{"username": "x"}'), '"username_invalid"', 'and follows the rules');
select is(pg_temp.change(pg_temp.maya(), '{"username": "maya.style"}') ->> 'username', 'maya.style', 'a free one is possible');
select is(pg_temp.change(pg_temp.maya(), '{"username": "maya.again"}'), '"username_too_soon"', 'but only once every 30 days');
select is(pg_temp.change(pg_temp.maya(), '{"username": "maya.style", "preferred_name": "May"}') ->> 'preferred_name', 'May', 'the other name can change at any time');
select is(pg_temp.change(pg_temp.maya(), '{"news": true}') ->> 'news', 'true', 'news can be switched on');
select is(pg_temp.change(pg_temp.maya(), '{"paused_why": null}'), '"account_invalid"', 'nothing else can be changed here');

-- A copy of everything ------------------------------------------------------------------------------
select pg_temp.add('coat', pg_temp.noor(), '{"title": "Camel coat"}');
select pg_temp.keep('chat', pg_temp.ask(pg_temp.maya(), format('api.open_chat_v1(%L)', pg_temp.id('coat'))));
select pg_temp.ask(pg_temp.maya(), format('api.send_message_v1(gen_random_uuid(), %L, %L)', pg_temp.id('chat'), 'Mine alone'));
select pg_temp.ask(pg_temp.noor(), format('api.send_message_v1(gen_random_uuid(), %L, %L)', pg_temp.id('chat'), 'Words of Noor'));
select is(pg_temp.ask(pg_temp.maya(), 'api.my_data_v1()') #>> '{items,0,title}', 'Navy wool blazer', 'the copy has my items');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_data_v1()')::text ~ 'Mine alone', true, 'and the messages that I wrote');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_data_v1()')::text ~ 'Words of Noor|Secret', false, 'but nothing that belongs to somebody else');

-- Deleting a part -----------------------------------------------------------------------------------
select pg_temp.ask(pg_temp.maya(), 'api.save_preferences_v1(''{"sizes": {"tops": ["M"]}, "free_times": ["mon_morning"]}'')');
update app.preferences set styles = '{Classic}', sizes = '{"tops": ["M"]}' where student_id = pg_temp.maya();
insert into app.saved_searches (student_id, filters) values (pg_temp.maya(), '{"words": "secret wish"}');
select is(pg_temp.ask(pg_temp.maya(), 'api.forget_v1(''{sizes,nonsense}'')'), '"account_invalid"', 'only the parts of the list');
select pg_temp.ask(pg_temp.maya(), 'api.forget_v1(''{sizes,saved_searches}'')');
select is((select sizes::text from app.preferences where student_id = pg_temp.maya()), '{}', 'the sizes are gone');
select is((select styles::text from app.preferences where student_id = pg_temp.maya()), '{Classic}', 'the style is still there');
select is((select count(*) from app.saved_searches where filters::text ~ 'secret wish' or is_on)::int, 0, 'the words of a saved search are really gone');

-- Leaving -------------------------------------------------------------------------------------------
select is(pg_temp.ask(pg_temp.maya(), format('to_jsonb(api.leave_v1(%L, ''{}''))', pg_temp.maya())), '"42501"', 'a phone cannot delete without our server and the code');
select pg_temp.keep('offer', pg_temp.swap(pg_temp.noor(), 'blazer', '{coat}'));
select pg_temp.keep('deal', pg_temp.reply(pg_temp.maya(), 'offer', true));
select is(pg_temp.leave(pg_temp.maya()), '"exchanges_open"', 'not while somebody counts on the student');
select pg_temp.do(pg_temp.maya(), 'cancel_exchange_v1', 'deal', ', ''cannot_meet'', ''''');
select pg_temp.keep('report', pg_temp.ask(pg_temp.noor(), format('api.report_v1(gen_random_uuid(), %L, ''disrespectful'', '''')', jsonb_build_object('chat_id', pg_temp.id('chat')))));
select is(pg_temp.leave(pg_temp.maya(), '{moving,nonsense}') #>> '{}', '', 'leaving works');
select is((select why from app.goodbyes), '{moving}', 'the reasons are kept without a name');
-- The sign-in service deletes the user after that. Everything else follows.
delete from auth.users where id = pg_temp.maya();
select is((select count(*) from app.students where id = pg_temp.maya())::int, 0, 'the student is gone');
select is((select count(*) from app.messages)::int, 0, 'and the chat');
select is((select evidence::text ~ 'Mine alone' from app.cases where id = pg_temp.id('report')), true, 'our team can still read what was reported');
select is(pg_temp.see(pg_temp.noor(), 'deal') #>> '{other,preferred_name}', 'A former student', 'the other student keeps the record');
select is(pg_temp.leave(pg_temp.maya()) #>> '{}', '', 'doing it twice is no problem');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_account_v1()'), '"not_joined"', 'an old session opens nothing');

-- A pause does not end by leaving and coming back -----------------------------------------------------
select app.pause_student('eli.wears', 'You did not arrive at two meetups.');
select pg_temp.leave(pg_temp.new());
delete from auth.users where id = pg_temp.new();
insert into auth.users (id, email, email_confirmed_at) values ('a0000000-0000-4000-8000-000000000009', '4@example.edu', now());
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at)
values ('a0000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000001', 'Eli', 'Secret', 'Eli', 'eli.again', now());
select is((select paused_why from app.students where username = 'eli.again'), 'You did not arrive at two meetups.', 'the same email is still paused');
select is((select string_agg(email_hash, '') ~ '@' from app.paused_emails), false, 'we do not keep the email itself');
select app.resume_student('eli.again');
select pg_temp.leave('a0000000-0000-4000-8000-000000000009');
select is((select count(*) from app.paused_emails where paused_why is not null)::int, 0, 'an open account leaves nothing behind');

select * from finish();
rollback;
