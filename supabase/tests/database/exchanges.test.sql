-- Exchanges without money: offers, requests, the meetup, the photos and the code.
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
select plan(113);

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

select pg_temp.add('blazer', pg_temp.maya(), '{"title": "Navy wool blazer"}');
select pg_temp.add('loafers', pg_temp.maya(), '{"title": "Brown loafers", "type": "Shoes", "size": "9"}');
select pg_temp.add('coat', pg_temp.noor(), '{"title": "Camel coat", "size": "S"}');
select pg_temp.add('jacket', pg_temp.new(), '{"title": "Denim jacket"}');
select pg_temp.add('hoodie', pg_temp.noor(), '{"title": "Green hoodie", "swap": null, "gift": {"days": 3, "meet_days": ["tue"], "places": [], "note": ""}}');
select pg_temp.add('far', pg_temp.far(), '{"title": "Far coat"}');

-- Offering a swap.
select is(pg_temp.swap(pg_temp.maya(), 'coat', '{}'), '"give_invalid"', 'a swap needs an item to give');
select is(pg_temp.swap(pg_temp.maya(), 'coat', '{jacket}'), '"give_invalid"', 'nobody offers the item of another student');
select is(pg_temp.swap(pg_temp.maya(), 'blazer', '{loafers}'), '"own_item"', 'nobody swaps with the own account');
select is(pg_temp.swap(pg_temp.maya(), 'far', '{blazer}'), '"not_found"', 'another campus is out of reach');
select is(pg_temp.swap(pg_temp.maya(), 'hoodie', '{blazer}'), '"not_for_swap"', 'a gift cannot be swapped');
select is(pg_temp.swap(pg_temp.maya(), 'coat', '{blazer}', gen_random_uuid(), repeat('a', 501)), '"message_too_long"', 'a message has an end');
select is(pg_temp.ask(null, format('api.offer_swap_v1(%L, %L, %L, %L)', gen_random_uuid(), pg_temp.id('coat'), '{}', '')), '"42501"', 'a guest cannot offer');
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'coat', '{blazer,loafers}', 'd0000000-0000-4000-8000-000000000001'));
select is(pg_temp.swap(pg_temp.maya(), 'coat', '{blazer,loafers}', 'd0000000-0000-4000-8000-000000000001') ->> 'id', pg_temp.id('offer')::text, 'the same request sent twice is one offer');
select is(pg_temp.swap(pg_temp.maya(), 'coat', '{loafers}'), '"already_asked"', 'one open offer for one item');
select is(pg_temp.news(pg_temp.noor()), '"swap_offer"', 'the owner finds an alert');
select is(pg_temp.ask(pg_temp.noor(), 'api.notices_v1()') #>> '{0,name}', 'Maya', 'with the preferred name');
select is(pg_temp.ask(pg_temp.maya(), format('api.item_v1(%L)', pg_temp.id('coat'))) ->> 'offer_id', pg_temp.id('offer')::text, 'the page of the item knows my offer');

-- Reading an offer.
select is(
  (select jsonb_build_object('mine', offer -> 'is_mine', 'name', offer #> '{other,preferred_name}', 'item', offer #> '{item,title}', 'gives', jsonb_array_length(offer -> 'gives'), 'state', offer -> 'state')
   from pg_temp.ask(pg_temp.noor(), format('api.offer_v1(%L)', pg_temp.id('offer'))) as offer),
  '{"mine": false, "name": "Maya", "item": "Camel coat", "gives": 2, "state": "waiting"}', 'the owner reads the offer');
select is(pg_temp.ask(pg_temp.new(), format('api.offer_v1(%L)', pg_temp.id('offer'))), '"not_found"', 'nobody else reads it');
select is(pg_temp.ask(pg_temp.noor(), format('api.offer_v1(%L)', pg_temp.id('offer')))::text ~ 'Secret|example.edu', false, 'no full name and no email');
select is(pg_temp.reply(pg_temp.maya(), 'offer', true), '"not_found"', 'the sender cannot accept the own offer');
select is(pg_temp.reply(pg_temp.new(), 'offer', true), '"not_found"', 'another student cannot accept it');

-- Taking back, declining, too late.
select is(pg_temp.ask(pg_temp.noor(), format('api.withdraw_offer_v1(%L)', pg_temp.id('offer'))), '"not_found"', 'only the sender takes an offer back');
select is(pg_temp.ask(pg_temp.maya(), format('api.withdraw_offer_v1(%L)', pg_temp.id('offer'))) ->> 'state', 'withdrawn', 'the sender takes it back');
select is(pg_temp.reply(pg_temp.noor(), 'offer', true), '"offer_ended"', 'an offer that was taken back cannot be accepted');
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'coat', '{blazer}'));
select is(pg_temp.reply(pg_temp.noor(), 'offer', false) ->> 'state', 'declined', 'the owner declines');
select is(pg_temp.news(pg_temp.maya()), '"offer_declined"', 'and the sender is told');
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'coat', '{blazer}'));
update app.offers set answer_by = now() - interval '1 minute' where id = pg_temp.id('offer');
select is(pg_temp.ask(pg_temp.maya(), format('api.offer_v1(%L)', pg_temp.id('offer'))) ->> 'state', 'too_late', 'after the time an offer has ended');
select is(pg_temp.reply(pg_temp.noor(), 'offer', true), '"offer_ended"', 'and nobody can accept it');

-- Accepting: one item goes to one student.
select pg_temp.keep('offer', pg_temp.swap(pg_temp.maya(), 'coat', '{blazer}'));
select is(pg_temp.ask(pg_temp.maya(), format('api.offer_v1(%L)', pg_temp.id('offer'))) ->> 'state', 'waiting', 'a new offer is possible after the old one ended');
select pg_temp.keep('second', pg_temp.swap(pg_temp.new(), 'coat', '{jacket}'));
select pg_temp.keep('third', pg_temp.swap(pg_temp.new(), 'blazer', '{jacket}'));
select is(jsonb_array_length(pg_temp.ask(pg_temp.noor(), 'api.my_exchanges_v1()') -> 'offers'), 2, 'two students wait for the coat');
select pg_temp.keep('deal', pg_temp.reply(pg_temp.noor(), 'offer', true));
select is(pg_temp.reply(pg_temp.noor(), 'offer', true) ->> 'exchange_id', pg_temp.id('deal')::text, 'accepting twice is one exchange');
select is(pg_temp.state('coat') || ', ' || pg_temp.state('blazer'), 'reserved, reserved', 'both items are reserved');
select is(pg_temp.reply(pg_temp.noor(), 'second', true), '"offer_ended"', 'the second student cannot get the same item');
select is(pg_temp.ask(pg_temp.new(), format('api.offer_v1(%L)', pg_temp.id('second'))) ->> 'state', 'not_chosen', 'and learns it');
select is(pg_temp.ask(pg_temp.new(), format('api.offer_v1(%L)', pg_temp.id('third'))) ->> 'state', 'item_gone', 'an offer for the other item ends too');
select throws_ok(format('insert into app.exchange_items (exchange_id, item_id, from_id, card) values (%L, %L, %L, %L)',
  pg_temp.id('deal'), pg_temp.id('coat'), pg_temp.noor(), '{}'), '23505', null, 'the database itself refuses a second open exchange for one item');
select is(pg_temp.ask(pg_temp.new(), format('api.item_v1(%L)', pg_temp.id('coat'))), '"not_found"', 'a reserved item is not offered to others');
select is(pg_temp.ask(pg_temp.noor(), format('api.pause_item_v1(%L, true)', pg_temp.id('coat'))), '"item_reserved"', 'a reserved item cannot be paused');
select is(pg_temp.ask(pg_temp.noor(), format('api.remove_item_v1(%L, null)', pg_temp.id('coat'))), '"item_reserved"', 'or removed');
select is(pg_temp.ask(pg_temp.noor(), format('api.change_item_v1(%L, %L::jsonb)', pg_temp.id('coat'), pg_temp.item(pg_temp.noor()))), '"item_reserved"', 'or changed');
select is(pg_temp.ask(pg_temp.noor(), 'api.my_items_v1()') @> jsonb_build_array(jsonb_build_object('title', 'Camel coat', 'state', 'reserved', 'exchange_id', pg_temp.id('deal'))), true, 'the list of my items opens the exchange');

-- Reading an exchange.
select is(
  (select jsonb_build_object('gives', deal #> '{gives,0,title}', 'receives', deal #> '{receives,0,title}', 'other', deal #> '{other,username}', 'plan', deal -> 'plan', 'kind', deal -> 'kind')
   from pg_temp.see(pg_temp.maya(), 'deal') as deal),
  '{"gives": "Navy wool blazer", "receives": "Camel coat", "other": "noor.wears", "plan": null, "kind": "swap"}', 'each student reads the own side');
select is(pg_temp.see(pg_temp.noor(), 'deal') #>> '{gives,0,title}', 'Camel coat', 'and the other one the other side');
select is(pg_temp.see(pg_temp.new(), 'deal'), '"not_found"', 'nobody else sees it');
select is(pg_temp.see(pg_temp.maya(), 'deal')::text ~ 'Secret|example.edu', false, 'no full name and no email');
select is(pg_temp.see(pg_temp.maya(), 'deal') ->> 'police_phone', null, 'no phone number is invented');
update app.campuses set police_phone = '+1 555 0100';
select is(pg_temp.see(pg_temp.maya(), 'deal') ->> 'police_phone', '+1 555 0100', 'a person fills in the campus police');

-- The plan.
select is(pg_temp.do(pg_temp.maya(), 'arrive_v1', 'deal'), '"no_plan"', 'nobody arrives without a plan');
select is(pg_temp.plan(pg_temp.maya(), 'deal', 5, 2), '"plan_invalid"', 'a place of another campus');
select is(pg_temp.plan(pg_temp.maya(), 'deal', -1), '"plan_invalid"', 'a moment in the past');
select is(pg_temp.plan(pg_temp.maya(), 'deal', 24 * 8), '"plan_invalid"', 'a day after the last one');
select is(pg_temp.plan(pg_temp.new(), 'deal', 5), '"not_found"', 'another student cannot plan');
select is(pg_temp.plan(pg_temp.maya(), 'deal', 5) #>> '{idea,place,name}', 'Library entrance', 'a suggestion waits');
select is(pg_temp.agree(pg_temp.maya(), 'deal'), '"not_found"', 'nobody agrees to the own suggestion');
select is(pg_temp.plan(pg_temp.noor(), 'deal', 1) #>> '{idea,is_mine}', 'true', 'the other student suggests another time instead');
select is((select count(*)::int from app.plans where exchange_id = pg_temp.id('deal') and state = 'waiting'), 1, 'only one suggestion is open');
select is(pg_temp.agree(pg_temp.maya(), 'deal') #>> '{plan,place,name}', 'Library entrance', 'now both agree');
select is(pg_temp.news(pg_temp.noor()), '"plan_agreed"', 'the other student is told');
select is(pg_temp.see(pg_temp.noor(), 'deal') #>> '{them,sign}', 'Green sweater', 'and sees how to recognize Maya');
select pg_temp.plan(pg_temp.maya(), 'deal', 3);
select is(pg_temp.see(pg_temp.maya(), 'deal') -> 'plan' <> 'null', true, 'the agreed plan stays until both agree to a new one');
select pg_temp.agree(pg_temp.noor(), 'deal');
select pg_temp.plan(pg_temp.noor(), 'deal', 1);
select is(pg_temp.agree(pg_temp.maya(), 'deal') ->> 'changes_left', '0', 'two changes are possible');
select is(pg_temp.plan(pg_temp.noor(), 'deal', 2), '"too_many_changes"', 'a third one is not');

-- The meetup.
select is(pg_temp.do(pg_temp.maya(), 'late_v1', 'deal', ', 7'), '"plan_invalid"', 'late by 5, 10 or 15 minutes');
select is(pg_temp.do(pg_temp.maya(), 'late_v1', 'deal', ', 10') #>> '{me,late_minutes}', '10', 'a student says that it gets late');
select is(pg_temp.see(pg_temp.noor(), 'deal') #>> '{them,late_minutes}', '10', 'and the other one reads it');
select is(pg_temp.do(pg_temp.maya(), 'arrive_v1', 'deal') #>> '{me,arrived_at}' is not null, true, 'Maya is here');
select is(pg_temp.do(pg_temp.maya(), 'missed_v1', 'deal'), '"too_early"', 'nobody is missing before the time');
update app.plans set starts_at = now() - interval '20 minutes' where exchange_id = pg_temp.id('deal') and state = 'agreed';
select is(pg_temp.do(pg_temp.maya(), 'missed_v1', 'deal'), '"too_early"', 'who arrives late waits 15 minutes too');
update app.exchange_people set arrived_at = now() - interval '16 minutes' where student_id = pg_temp.maya();
select is(pg_temp.do(pg_temp.noor(), 'missed_v1', 'deal'), '"too_early"', 'who is not there cannot say it');
select is(pg_temp.do(pg_temp.maya(), 'missed_v1', 'deal') #>> '{them,missed}', 'true', 'after 15 minutes the other student is missing');
select is(pg_temp.see(pg_temp.maya(), 'deal') ->> 'plan', null, 'the plan is over');
select is(pg_temp.plan(pg_temp.noor(), 'deal', 1) ->> 'state', 'open', 'another day is still possible');
select pg_temp.agree(pg_temp.maya(), 'deal');

-- The photos of a swap and the code.
select is(pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal'), '"check_first"', 'no code before the check');
select pg_temp.do(pg_temp.maya(), 'check_v1', 'deal'), pg_temp.do(pg_temp.noor(), 'check_v1', 'deal');
select is(pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal'), '"photos_first"', 'no code before the photos');
select is(pg_temp.do(pg_temp.maya(), 'confirm_photos_v1', 'deal'), '"photos_missing"', 'nothing to confirm yet');
select is(pg_temp.picture(pg_temp.maya(), 'deal', 'blazer'), '"not_found"', 'each student photographs what the student receives');
select is(pg_temp.picture(pg_temp.new(), 'deal', 'coat'), '"not_found"', 'nobody else adds a photo');
select pg_temp.picture(pg_temp.maya(), 'deal', 'coat'), pg_temp.picture(pg_temp.noor(), 'deal', 'blazer');
select pg_temp.do(pg_temp.maya(), 'confirm_photos_v1', 'deal');
select is(pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal'), '"photos_first"', 'one confirmation is not enough');
select pg_temp.picture(pg_temp.noor(), 'deal', 'blazer');
select is(pg_temp.see(pg_temp.maya(), 'deal') #>> '{me,photos_ok}', 'false', 'a new photo needs a new confirmation');
select pg_temp.do(pg_temp.maya(), 'confirm_photos_v1', 'deal'), pg_temp.do(pg_temp.noor(), 'confirm_photos_v1', 'deal');
select is(pg_temp.picture(pg_temp.noor(), 'deal', 'blazer'), '"photos_final"', 'after both confirmed, the photos stay as they are');
select is(jsonb_array_length(pg_temp.server(format('api.exchange_photos_v1(%L, %L)', pg_temp.maya(), pg_temp.id('deal')))), 3, 'both see all photos');
select is(pg_temp.server(format('api.exchange_photos_v1(%L, %L)', pg_temp.new(), pg_temp.id('deal'))), '"not_found"', 'nobody else does');
select is(pg_temp.ask(pg_temp.maya(), format('api.exchange_photos_v1(%L, %L)', pg_temp.maya(), pg_temp.id('deal'))), '"42501"', 'a phone cannot ask as somebody else');

-- Both are empty before the first code: what is saved, and what this request sends. That is not "the same".
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', ', null') ->> 'result', 'wrong', 'no code is never the right code');
select is(pg_temp.see(pg_temp.noor(), 'deal') ->> 'state', 'open', 'and the swap is still open');
create temporary table code as select pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal') ->> 'code' as six;
select ok((select six ~ '^\d{6}$' from code), 'a code of six numbers');
select is((select count(*)::int from app.exchange_people, code where code_hash like '%' || six || '%'), 0, 'the database does not keep the numbers');
select is(pg_temp.do(pg_temp.maya(), 'use_code_v1', 'deal', format(', %L', (select six from code))) ->> 'result', 'wrong', 'nobody uses the own code');
select is(pg_temp.do(pg_temp.new(), 'use_code_v1', 'deal', format(', %L', (select six from code))), '"not_found"', 'another student cannot use it');
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', format(', %L', (select lpad(((six::int + 1) % 1000000)::text, 6, '0') from code))) ->> 'result', 'wrong', 'a wrong code');
select is((select count(*)::int from generate_series(1, 4) as n where pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', ', ''abcdef''') ->> 'result' = 'wrong'), 4, 'and four more');
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', format(', %L', (select six from code))) ->> 'result', 'old', 'after five wrong ones even the right code is over');
update code set six = pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal') ->> 'code';
update app.exchange_people set code_until = now() - interval '1 second' where student_id = pg_temp.maya();
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', format(', %L', (select six from code))) ->> 'result', 'old', 'a code lives one minute');
update code set six = pg_temp.do(pg_temp.maya(), 'show_code_v1', 'deal') ->> 'code';
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', format(', %L', (select six from code))) ->> 'result', 'done', 'the right code completes the swap');
select is(pg_temp.do(pg_temp.noor(), 'use_code_v1', 'deal', format(', %L', (select six from code))) ->> 'result', 'done', 'sending it again changes nothing');
select is(pg_temp.state('coat') || ', ' || pg_temp.state('blazer'), 'exchanged, exchanged', 'both items have a new owner');
select is(pg_temp.see(pg_temp.maya(), 'deal') ->> 'state', 'done', 'both students see the end');
select is(pg_temp.do(pg_temp.maya(), 'cancel_exchange_v1', 'deal', ', ''cannot_meet'', '''''), '"exchange_ended"', 'a finished exchange cannot be cancelled');

-- A gift.
select is(pg_temp.request(pg_temp.maya(), 'hoodie', '{sun}'), '"days_invalid"', 'days from the list');
select is(pg_temp.request(pg_temp.maya(), 'jacket'), '"not_for_free"', 'only a gift can be requested');
select pg_temp.keep('ask maya', pg_temp.request(pg_temp.maya(), 'hoodie')), pg_temp.keep('ask eli', pg_temp.request(pg_temp.new(), 'hoodie', '{mon,tue}'));
select is(pg_temp.ask(pg_temp.noor(), format('api.item_offers_v1(%L)', pg_temp.id('hoodie'))) #>> '{0,other,preferred_name}', 'Maya', 'the giver reads who asked');
select is(pg_temp.ask(pg_temp.maya(), format('api.item_offers_v1(%L)', pg_temp.id('hoodie'))), '"not_found"', 'the students who ask do not');
select pg_temp.keep('gift', pg_temp.reply(pg_temp.noor(), 'ask maya', true));
select is(pg_temp.news(pg_temp.new()), '"not_chosen"', 'the other student receives a courteous answer');
select pg_temp.do(pg_temp.maya(), 'cancel_exchange_v1', 'gift', ', ''not_needed'', ''''');
select is(pg_temp.state('hoodie'), 'active', 'the place is given back, so the gift is free again');
select pg_temp.keep('gift', pg_temp.reply(pg_temp.noor(), 'ask eli', true));
select is(pg_temp.see(pg_temp.new(), 'gift') ->> 'state', 'open', 'and the giver chooses another student');
select is(pg_temp.do(pg_temp.noor(), 'check_v1', 'gift'), '"nothing_to_check"', 'the giver has nothing to check');
select pg_temp.do(pg_temp.noor(), 'cancel_exchange_v1', 'gift', ', ''keep'', ''Sorry''');
select is(pg_temp.state('hoodie'), 'paused', 'who changes the mind keeps the item, and the listing waits');
select is(pg_temp.see(pg_temp.new(), 'gift') -> 'end', '{"kind": "cancelled", "by_me": false, "message": "Sorry"}', 'the other student reads the message');

-- Safety, blocking and time.
select pg_temp.ask(pg_temp.noor(), format('api.pause_item_v1(%L, false)', pg_temp.id('hoodie')));
select pg_temp.keep('ask maya', pg_temp.request(pg_temp.maya(), 'hoodie'));
select pg_temp.keep('gift', pg_temp.reply(pg_temp.noor(), 'ask maya', true));
select pg_temp.do(pg_temp.maya(), 'cancel_exchange_v1', 'gift', ', ''unsafe'', ''I was afraid''');
select is(pg_temp.see(pg_temp.noor(), 'gift') -> 'end', '{"kind": "ended", "by_me": false, "message": null}', 'who felt unsafe is protected: the other student reads only that it ended');
select is(pg_temp.request(pg_temp.maya(), 'hoodie'), '"not_found"', 'and both are blocked from each other');
select pg_temp.ask(pg_temp.maya(), $$api.block_student_v1('noor.wears', false)$$);

select pg_temp.keep('ask maya', pg_temp.request(pg_temp.maya(), 'hoodie'));
select pg_temp.keep('gift', pg_temp.reply(pg_temp.noor(), 'ask maya', true));
select pg_temp.ask(pg_temp.noor(), $$api.block_student_v1('maya.wears', true)$$);
select is(pg_temp.see(pg_temp.maya(), 'gift') ->> 'state', 'cancelled', 'a block ends an open exchange');
select pg_temp.ask(pg_temp.noor(), $$api.block_student_v1('maya.wears', false)$$);

select is(pg_temp.state('hoodie'), 'paused', 'the listing of the student who blocked waits');
select pg_temp.ask(pg_temp.noor(), format('api.pause_item_v1(%L, false)', pg_temp.id('hoodie')));
select pg_temp.keep('ask eli', pg_temp.request(pg_temp.new(), 'hoodie'));
select pg_temp.keep('gift', pg_temp.reply(pg_temp.noor(), 'ask eli', true));
update app.exchanges set meet_before = now() - interval '13 hours' where id = pg_temp.id('gift');
select is(pg_temp.see(pg_temp.new(), 'gift') #>> '{end,kind}', 'too_late', 'an exchange without a meetup ends by itself');
select is(pg_temp.state('hoodie'), 'active', 'and the item is free again');
select is(jsonb_array_length(pg_temp.ask(pg_temp.new(), 'api.my_exchanges_v1()') -> 'exchanges'), 2, 'finished exchanges stay in the list');

select pg_temp.keep('ask maya', pg_temp.request(pg_temp.maya(), 'hoodie'));
select pg_temp.ask(pg_temp.noor(), format('api.remove_item_v1(%L, null)', pg_temp.id('hoodie')));
select is(pg_temp.news(pg_temp.maya()), '"item_gone"', 'who asked for a removed item is told');
update app.limits set most = 0 where name = 'offers_per_day';
select is(pg_temp.swap(pg_temp.maya(), 'jacket', '{loafers}'), '"too_many_offers"', 'nobody sends offers like a robot');

select * from finish();
rollback;
