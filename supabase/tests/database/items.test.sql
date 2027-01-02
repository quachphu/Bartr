-- A student lists an item. Others find it, a guest sees less, and nobody can change the item of another.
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

-- The titles in the feed of somebody.
create function pg_temp.feed(student uuid, way text default null) returns jsonb
language sql as $$
  select coalesce(jsonb_agg(item -> 'title'), '[]')
  from jsonb_array_elements(pg_temp.ask(student, format('api.feed_v2(%L::jsonb)', case when way is null then '{}' else jsonb_build_object('ways', jsonb_build_array(way)) end)) -> 'items') as item;
$$;

select plan(68);

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true),
  ('c0000000-0000-4000-8000-000000000002', 'Far Away College', 'Far', true);
insert into app.campus_places (id, campus_id, name, area) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Library', 'Center'),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Far place', 'Center');
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 4) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
  (pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', 'Maya', 'Example', 'Maya', 'maya.wears', now()),
  (pg_temp.noor(), 'c0000000-0000-4000-8000-000000000001', 'Noor', 'Example', 'Noor', 'noor.wears', now()),
  (pg_temp.far(), 'c0000000-0000-4000-8000-000000000002', 'Ana', 'Example', 'Ana', 'ana.wears', now()),
  (pg_temp.new(), 'c0000000-0000-4000-8000-000000000001', 'Eli', 'Example', 'Eli', 'eli.wears', null);

-- The lists of the form.
select ok(pg_temp.ask(pg_temp.maya(), 'api.item_choices_v1()') -> 'conditions'
  = '["New with tag", "Like new", "Good", "Worn"]', 'the form learns its choices from the database');
select is(pg_temp.ask(null, 'api.item_choices_v1()'), '"42501"', 'a guest has no listing form');

-- Photos. Only our server adds them.
select is(pg_temp.ask(pg_temp.maya(), format('api.new_photo_v1(%L)', pg_temp.maya())), '"42501"', 'a phone cannot add a photo by itself');
select is(pg_temp.server(format('api.new_photo_v1(%L)', pg_temp.new())), '"not_joined"', 'a photo needs a finished account');
update app.limits set most = 1 where name = 'photos_per_day';
select isnt(pg_temp.server(format('api.new_photo_v1(%L)', pg_temp.noor())), '"too_many_photos"', 'the first photo of the day is fine');
select is(pg_temp.server(format('api.new_photo_v1(%L)', pg_temp.noor())), '"too_many_photos"', 'one student cannot fill the storage');
update app.limits set most = 1000 where name = 'photos_per_day';

-- Publishing.
create temporary table made (name text primary key, id uuid, item jsonb);
insert into made (name, item) values ('blazer', pg_temp.item(pg_temp.maya()));
update made set id = (pg_temp.publish(pg_temp.maya(), item, 'e0000000-0000-4000-8000-000000000001') ->> 'id')::uuid where name = 'blazer';
select ok((select id from made where name = 'blazer') is not null, 'a complete item is published');
select is(
  pg_temp.publish(pg_temp.maya(), (select item from made), 'e0000000-0000-4000-8000-000000000001') ->> 'id',
  (select id::text from made), 'sending it twice gives the same item');
select is((select count(*) from app.items), 1::bigint, 'and only one item exists');
select is(pg_temp.publish(null, '{}'), '"42501"', 'a guest cannot publish');
select is(pg_temp.publish(pg_temp.new(), '{}'), '"not_joined"', 'an unfinished account cannot publish');

-- What is missing or wrong.
select is(pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), changes::jsonb)), to_jsonb(problem), problem || ': ' || changes)
from (values
  ('{"title": "  "}', 'title_missing'),
  ('{"type": null}', 'type_missing'),
  ('{"size": ""}', 'size_missing'),
  ('{"color": null}', 'color_missing'),
  ('{"condition": null}', 'condition_missing'),
  ('{"photos": []}', 'photos_missing'),
  ('{"swap": null}', 'way_missing'),
  ('{"is_mine_and_genuine": false}', 'promise_missing'),
  ('{"type": "Car"}', 'item_invalid'),
  ('{"color": "Invisible"}', 'item_invalid'),
  ('{"material": "Gold"}', 'item_invalid'),
  ('{"condition": "Perfect"}', 'item_invalid'),
  ('{"size": "<script>"}', 'item_invalid'),
  ('{"measurements": {"width": -3}}', 'item_invalid'),
  ('{"measurements": {"weight": 3}}', 'item_invalid'),
  ('{"swap": {"kinds": [], "sizes": [], "wish": ""}}', 'item_invalid'),
  ('{"swap": {"kinds": ["Cars"], "sizes": ["M"], "wish": ""}}', 'item_invalid'),
  ('{"swap": {"kinds": ["Coats"], "sizes": ["M"], "wish": "", "cash_cents": 500}}', 'item_invalid'),
  ('{"swap": null, "sale": {"price_cents": 2500}}', 'item_invalid'),
  ('{"owner": "somebody else"}', 'item_invalid')
) as wrong (changes, problem);
select is(pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), jsonb_build_object('title', repeat('a', 61)))), '"item_invalid"', 'a title has an end');

-- Photos belong to one student and one item.
select is(pg_temp.publish(pg_temp.noor(), pg_temp.item(pg_temp.maya())), '"photo_unknown"', 'nobody can use the photo of another');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), jsonb_build_object('photos', (select item -> 'photos' from made)))),
  '"photo_unknown"', 'a photo belongs to one item');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), jsonb_build_object('photos', jsonb_build_array(
  jsonb_build_object('id', pg_temp.photo(pg_temp.maya()), 'part', 'front'),
  jsonb_build_object('id', pg_temp.server(format('api.new_photo_v1(%L)', pg_temp.maya())), 'part', 'back')
)))), '"photo_unknown"', 'a photo that never arrived cannot be used');

-- A gift.
insert into made (name, id) select 'hoodie', (pg_temp.publish(pg_temp.noor(), pg_temp.item(pg_temp.noor(), jsonb_build_object(
  'title', 'Green hoodie', 'swap', null,
  'gift', '{"days": 3, "meet_days": ["tue", "thu"], "places": ["d0000000-0000-4000-8000-000000000001"], "note": "Too big for me"}'::jsonb
))) ->> 'id')::uuid;
select ok((select id from made where name = 'hoodie') is not null, 'a gift is published');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), changes::jsonb)), '"item_invalid"', name)
from (values
  ('{"gift": {"days": 3, "meet_days": ["tue"], "places": [], "note": ""}}', 'a gift is never also a swap'),
  ('{"swap": null, "gift": {"days": 30, "meet_days": ["tue"], "places": [], "note": ""}}', 'a gift waits 1, 3 or 7 days'),
  ('{"swap": null, "gift": {"days": 3, "meet_days": ["tue"], "places": ["d0000000-0000-4000-8000-000000000002"], "note": ""}}', 'a meetup place is on the own campus')
) as wrong (changes, name);

-- Finding it.
select is(pg_temp.feed(pg_temp.maya()), '["Green hoodie", "Navy wool blazer"]', 'a student sees the newest item first');
select is(pg_temp.feed(pg_temp.far()), '[]', 'another campus does not see it');
select is(pg_temp.feed(null), '["Green hoodie", "Navy wool blazer"]', 'a guest can look around');
select is(pg_temp.feed(null, 'gift'), '["Green hoodie"]', 'only gifts');
select is(pg_temp.feed(null, 'swap'), '["Navy wool blazer"]', 'only swaps');
select is(pg_temp.ask(null, 'api.feed_v2(''{"ways": ["loan"]}'')'), '"filters_invalid"', 'there is nothing to borrow while borrowing is not built');
select is(pg_temp.ask(null, format('api.feed_v2(''{}'', %L)', (select id from made where name = 'hoodie'))) #> '{items,0,title}',
  '"Navy wool blazer"', 'the next page starts after the last item');
select is(pg_temp.ask(null, 'api.feed_v2()') #> '{items,0}' ?| array['owner', 'owner_id', 'gift', 'campus'], false, 'the feed names nobody');

-- One item.
create function pg_temp.see(student uuid, which text) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.item_v1(%L)', (select id from made where name = which))) $$;
select is(pg_temp.see(null, 'hoodie') ->> 'condition', 'Like new', 'a guest reads the condition');
select is(pg_temp.see(null, 'hoodie') -> 'owner', 'null', 'a guest does not see who owns it');
select is(pg_temp.see(null, 'hoodie') -> 'gift' ?| array['meet_days', 'places', 'note'], false, 'a guest does not see days or places');
select is(pg_temp.see(pg_temp.maya(), 'hoodie') -> 'owner', '{"preferred_name": "Noor", "username": "noor.wears", "exchanges": 0, "rating": null}', 'a student sees the preferred name, never the full name');
select is(pg_temp.see(pg_temp.maya(), 'hoodie') #> '{gift,places}', '["Library"]', 'and the places');
select is(pg_temp.see(pg_temp.far(), 'hoodie'), '"not_found"', 'another campus cannot open it with a link');
select is(pg_temp.see(pg_temp.maya(), 'blazer') -> 'is_mine', 'true', 'the owner is told that it is the own item');

-- Changing it.
select is(pg_temp.ask(pg_temp.noor(), format('api.change_item_v1(%L, %L::jsonb)', (select id from made where name = 'blazer'),
  pg_temp.item(pg_temp.noor()))), '"not_found"', 'nobody can change the item of another');
select is(pg_temp.ask(pg_temp.noor(), format('api.pause_item_v1(%L, true)', (select id from made where name = 'blazer'))), '"not_found"', 'or pause it');
select is(pg_temp.ask(pg_temp.noor(), format('api.remove_item_v1(%L, ''keep'')', (select id from made where name = 'blazer'))), '"not_found"', 'or remove it');
select is(pg_temp.ask(pg_temp.maya(), format('api.change_item_v1(%L, %L::jsonb)', id, pg_temp.item(pg_temp.maya(), '{"title": "Dark blue blazer"}'
  ) || jsonb_build_object('photos', item -> 'photos'))) ->> 'id', id::text, 'the owner changes the words and keeps the photos')
from made where name = 'blazer';
select is(pg_temp.see(null, 'blazer') ->> 'title', 'Dark blue blazer', 'and others see the change');

-- Hiding it.
select is(pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, true)', (select id from made where name = 'blazer'))) ->> 'state', 'paused', 'a pause');
select is(pg_temp.see(pg_temp.noor(), 'blazer'), '"not_found"', 'hides the item from others');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_items_v1()') #>> '{0,state}', 'paused', 'the owner still sees it');
select is(pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, false)', (select id from made where name = 'blazer'))) ->> 'state', 'active', 'and can show it again');

-- The time of a gift ends.
update app.items set ask_until = now() - interval '1 minute' where gift_days is not null;
select is(pg_temp.feed(null, 'gift'), '[]', 'a gift leaves the feed when its time is over');

-- Removing it, and the photos.
select is(pg_temp.ask(pg_temp.maya(), format('api.remove_item_v1(%L, ''mistake'')', (select id from made where name = 'blazer'))) ->> 'state', 'removed', 'the owner removes it');
select is(pg_temp.ask(pg_temp.maya(), format('api.remove_item_v1(%L, ''mistake'')', (select id from made where name = 'blazer'))) ->> 'state', 'removed', 'twice is fine');
select is(pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, false)', (select id from made where name = 'blazer'))), '"not_found"', 'a removed item never comes back');
select is((select count(*) from jsonb_array_elements_text(pg_temp.server('api.photos_to_delete_v1()')) as photo
  where photo in (select jsonb_array_elements(item -> 'photos') ->> 'id' from made where name = 'blazer')), 2::bigint,
  'the server learns which photo files to delete');

select * from finish();
rollback;
