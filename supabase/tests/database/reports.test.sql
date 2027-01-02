-- Everything a student or a guest tells our team, and what our team decides.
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
select plan(60);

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

create function pg_temp.report(student uuid, about jsonb, reason text default 'not_allowed', key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.report_v1(%L, %L, %L, %L)', key, about, reason, 'Please look')) $$;
create function pg_temp.coat() returns jsonb language sql as $$ select jsonb_build_object('item_id', pg_temp.id('coat')) $$;
create function pg_temp.case_of(student uuid, which text) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.case_v1(%L)', pg_temp.id(which))) $$;
create function pg_temp.number_of(which text) returns int language sql as $$ select number from app.cases where id = pg_temp.id(which) $$;
-- Two more students of the same campus.
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(5, 6) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001', 'Kim', 'Secret', 'Kim', 'kim' || n, now()
from generate_series(5, 6) as n;
create function pg_temp.kim(n int) returns uuid language sql as $$ select ('a0000000-0000-4000-8000-00000000000' || n)::uuid $$;

-- Reports -------------------------------------------------------------------------------------------
select pg_temp.keep('report', pg_temp.report(pg_temp.maya(), pg_temp.coat(), 'not_allowed', 'e0000000-0000-4000-8000-000000000001'));
select is(pg_temp.case_of(pg_temp.maya(), 'report') ->> 'number' ~ '^R-[0-9]{4,}$', true, 'a report has a number');
select is(pg_temp.report(pg_temp.maya(), pg_temp.coat(), 'not_allowed', 'e0000000-0000-4000-8000-000000000001') ->> 'id', pg_temp.id('report')::text, 'sending it twice makes one report');
select is(pg_temp.report(pg_temp.maya(), '{}'), '"not_found"', 'a report is about something');
select is(pg_temp.report(pg_temp.maya(), pg_temp.coat(), 'ugly'), '"case_invalid"', 'only the reasons of the list');
select is(pg_temp.report(pg_temp.noor(), pg_temp.coat()), '"not_found"', 'nobody reports the own item');
select is(pg_temp.ask(pg_temp.maya(), format('api.item_v1(%L)', pg_temp.id('coat'))) ->> 'title', 'Camel coat', 'the page still opens with a link');
select is(pg_temp.ask(pg_temp.maya(), 'api.feed_v2(null, null)')::text ~ 'Camel coat', false, 'the student does not see the item in lists any more');
select is(pg_temp.state('coat'), 'active', 'one report does not hide it from everybody');
select is(pg_temp.news(pg_temp.noor()), null, 'the owner is not told about a report');
select is(pg_temp.case_of(pg_temp.noor(), 'report'), '"not_found"', 'and cannot open it');
select is((pg_temp.report(null, pg_temp.coat()) ->> 'number') ~ '^R-', true, 'a guest can report too');
select is(pg_temp.report(null, '{"username": "noor.wears"}'), '"not_found"', 'but only what guests can see');
select pg_temp.report(null, pg_temp.coat()), pg_temp.report(null, pg_temp.coat()), pg_temp.report(null, pg_temp.coat());
select pg_temp.report(pg_temp.maya(), pg_temp.coat(), 'stolen');
select is(pg_temp.state('coat'), 'active', 'reports of guests and of one student do not add up');
select pg_temp.report(pg_temp.kim(5), pg_temp.coat()), pg_temp.report(pg_temp.kim(6), pg_temp.coat());
select is(pg_temp.state('coat'), 'held', 'after three different students it waits for our team');
select is(pg_temp.news(pg_temp.noor()), '"item_held"', 'the owner learns that we look at it');
select is(pg_temp.ask(pg_temp.noor(), format('api.remove_item_v1(%L, ''other'')', pg_temp.id('coat'))), '"item_held"', 'the owner cannot remove what we look at');
select is(pg_temp.ask(pg_temp.noor(), format('api.pause_item_v1(%L, false)', pg_temp.id('coat'))), '"item_held"', 'or show it again');
select is(pg_temp.ask(pg_temp.noor(), 'api.my_items_v1()') #>> '{0,state}', 'held', 'the owner sees it in the own list');
select is((pg_temp.report(pg_temp.maya(), '{"username": "noor.wears"}', 'disrespectful') ->> 'number') ~ '^R-', true, 'a student can be reported');
update app.limits set most = 1 where name = 'guest_reports_per_day';
select is(pg_temp.report(null, pg_temp.coat()), '"not_found"', 'a hidden item has no page for guests');
select pg_temp.add('scarf', pg_temp.noor(), '{"title": "Red scarf"}');
select is(pg_temp.report(null, jsonb_build_object('item_id', pg_temp.id('scarf'))), '"too_many_cases"', 'guests together have a limit');
select is((pg_temp.ask(null, 'api.image_request_v1(gen_random_uuid(), ''A photo in a chat'', ''me@example.org'', false, ''Maya Secret'', true)') ->> 'number') ~ '^I-', true, 'a private image can always be reported, without an account');
select is(pg_temp.ask(null, 'api.image_request_v1(gen_random_uuid(), ''A photo'', '''', false, ''Maya Secret'', true)'), '"case_invalid"', 'with a way to answer');

-- A problem with an exchange ------------------------------------------------------------------------
select pg_temp.add('blazer', pg_temp.maya());
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'scarf', '{blazer}'));
select pg_temp.keep('deal', pg_temp.reply(pg_temp.noor(), 'offer', true));
create function pg_temp.problem(student uuid, reason text, key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.problem_v1(%L, %L, %L, %L)', key, pg_temp.id('deal'), reason, 'The lining is torn.')) $$;
select is(pg_temp.problem(pg_temp.new(), 'damaged'), '"not_found"', 'only the two students can report a problem');
select pg_temp.keep('problem', pg_temp.problem(pg_temp.maya(), 'damaged'));
select is(pg_temp.problem(pg_temp.maya(), 'no_show') ->> 'id', pg_temp.id('problem')::text, 'there is one open problem for one exchange and one student');
select is(pg_temp.news(pg_temp.noor()), '"problem_new"', 'the other student is asked');
select is(pg_temp.case_of(pg_temp.noor(), 'problem') ->> 'can_answer', 'true', 'and can answer');
select is(pg_temp.case_of(pg_temp.noor(), 'problem') ->> 'words', 'The lining is torn.', 'and reads what was reported');
select is(pg_temp.case_of(pg_temp.maya(), 'problem') ->> 'can_answer', 'false', 'nobody answers the own problem');
select is(pg_temp.ask(pg_temp.noor(), format('api.answer_case_v1(%L, %L, false)', pg_temp.id('problem'), 'It was fine.')) ->> 'answer', 'It was fine.', 'the answer is saved');
select is(pg_temp.ask(pg_temp.noor(), format('api.answer_case_v1(%L, %L, true)', pg_temp.id('problem'), 'No')) ->> 'answer', 'It was fine.', 'once');
select is(pg_temp.news(pg_temp.maya()), '"problem_answered"', 'the first student learns about it');
select pg_temp.keep('unsafe', pg_temp.problem(pg_temp.noor(), 'unsafe'));
select is(pg_temp.news(pg_temp.maya()), '"problem_answered"', 'somebody who does not feel safe is not announced');
select is(pg_temp.case_of(pg_temp.maya(), 'unsafe'), '"not_found"', 'the other student cannot read it');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_cases_v1()') #>> '{0,number}' ~ '^P-', true, 'my list has my problem');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_cases_v1()')::text ~ 'do not|unsafe', false, 'and nothing about the other one');

-- Photos for our team --------------------------------------------------------------------------------
create function pg_temp.proof(student uuid, which text) returns jsonb
language sql as $$ select pg_temp.server(format('api.new_case_photo_v1(%L, %L)', student, pg_temp.id(which))) $$;
select is(pg_temp.proof(pg_temp.new(), 'problem'), '"not_found"', 'a third student cannot add a photo');
select pg_temp.server(format('api.exchange_photo_stored_v1(%L)', pg_temp.proof(pg_temp.maya(), 'problem') #>> '{}'));
select is(jsonb_array_length(pg_temp.server(format('api.case_photos_v1(%L, %L)', pg_temp.noor(), pg_temp.id('problem')))), 1, 'both students of a problem see its photos');
select is(pg_temp.server(format('api.case_photos_v1(%L, %L)', pg_temp.maya(), pg_temp.id('unsafe'))), '"not_found"', 'not the photos of a secret one');
select is(pg_temp.ask(pg_temp.maya(), format('api.new_case_photo_v1(%L, %L)', pg_temp.maya(), pg_temp.id('problem'))), '"42501"', 'a phone cannot go around the server');

-- Our team decides -----------------------------------------------------------------------------------
select is(pg_temp.ask(pg_temp.maya(), 'app.decide(1001, true, ''x'')'), '"42501"', 'a student cannot decide');
select app.decide(pg_temp.number_of('problem'), true, 'Please return both items.');
select is(pg_temp.case_of(pg_temp.maya(), 'problem') ->> 'state', 'closed', 'our team decides');
select is(pg_temp.case_of(pg_temp.noor(), 'problem') ->> 'outcome', 'Please return both items.', 'both read the reason');
select is(pg_temp.news(pg_temp.noor()), '"case_decided"', 'and both are told');
select is(pg_temp.proof(pg_temp.maya(), 'problem'), '"case_closed"', 'after that nothing is added');
select app.show_item(pg_temp.id('coat'));
select is(pg_temp.state('coat'), 'active', 'our team can show an item again');

-- Questions and requests ----------------------------------------------------------------------------
create function pg_temp.ask_team(student uuid, kind text, topic text, words text default 'Please help') returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.ask_team_v1(%L, %L, %L, %L)', gen_random_uuid(), kind, topic, words)) $$;
select is(pg_temp.ask_team(pg_temp.maya(), 'help', 'account') ->> 'number' ~ '^H-', true, 'a question to our team');
select is(pg_temp.ask_team(pg_temp.maya(), 'data', 'full_name') ->> 'number' ~ '^Q-', true, 'a request about the own data');
select is(pg_temp.ask_team(pg_temp.maya(), 'help', 'account', ' '), '"case_invalid"', 'not without words');
select is(pg_temp.ask_team(pg_temp.maya(), 'help', 'weather'), '"case_invalid"', 'not with another topic');
update app.limits set most = 2 where name = 'cases_per_day';
select is(pg_temp.ask_team(pg_temp.maya(), 'help', 'account'), '"too_many_cases"', 'nobody floods our team');

-- A paused account ----------------------------------------------------------------------------------
update app.limits set most = 10 where name = 'cases_per_day';
select pg_temp.add('belt', pg_temp.kim(5), '{"title": "Brown belt"}');
select app.pause_student('kim5', 'You did not arrive at two meetups.');
select is(pg_temp.ask(pg_temp.kim(5), 'api.me_v1()') ->> 'paused_why', 'You did not arrive at two meetups.', 'the student reads the reason');
select is(pg_temp.news(pg_temp.kim(5)), '"account_paused"', 'and gets an alert');
select is(pg_temp.state('belt'), 'held', 'the listings are hidden');
select is(pg_temp.publish(pg_temp.kim(5), pg_temp.item(pg_temp.kim(5))), '"account_paused"', 'no new listing');
select pg_temp.add('hoodie', pg_temp.noor(), '{"title": "Green hoodie", "swap": null, "gift": {"days": 3, "meet_days": ["tue"], "places": [], "note": ""}}');
select is(pg_temp.request(pg_temp.kim(5), 'hoodie'), '"account_paused"', 'no new request');
select is(pg_temp.ask(pg_temp.kim(5), format('api.open_chat_v1(%L, null)', pg_temp.id('coat'))), '"account_paused"', 'no new chat');
select is(pg_temp.ask_team(pg_temp.kim(5), 'review', 'paused') ->> 'number' ~ '^V-', true, 'but a second look is possible');
select app.resume_student('kim5');
select is(pg_temp.ask(pg_temp.kim(5), 'api.me_v1()') ->> 'paused_why', null, 'the account is open again');
select is(pg_temp.state('belt'), 'paused', 'the student shows the listings again when ready');

select * from finish();
rollback;
