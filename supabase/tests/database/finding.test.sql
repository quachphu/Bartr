-- Finding an item: search, filters, saved items and searches, the page of a student, hiding and blocking.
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


create function pg_temp.look(student uuid, filters jsonb default '{}', after uuid default null) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.feed_v2(%L::jsonb, %L)', filters, after)) $$;
create function pg_temp.titles(student uuid, filters jsonb default '{}') returns jsonb
language sql as $$
  select coalesce(jsonb_agg(item -> 'title'), '[]') from jsonb_array_elements(pg_temp.look(student, filters) -> 'items') as item;
$$;

select plan(54);

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true),
  ('c0000000-0000-4000-8000-000000000002', 'Far Away College', 'Far', true);
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 4) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
  (pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', 'Maya', 'Secret', 'Maya', 'maya.wears', now()),
  (pg_temp.noor(), 'c0000000-0000-4000-8000-000000000001', 'Noor', 'Secret', 'Noor', 'noor.wears', now()),
  (pg_temp.far(), 'c0000000-0000-4000-8000-000000000002', 'Ana', 'Secret', 'Ana', 'ana.wears', now()),
  (pg_temp.new(), 'c0000000-0000-4000-8000-000000000001', 'Eli', 'Secret', 'Eli', 'eli.wears', null);
update app.limits set most = 1000 where name = 'photos_per_day';

create temporary table made (name text primary key, id uuid);
create function pg_temp.id(which text) returns uuid language sql as $$ select id from made where name = which $$;
create function pg_temp.add(which text, student uuid, changes jsonb) returns void
language sql as $$
  insert into made select which, (pg_temp.publish(student, pg_temp.item(student, changes)) ->> 'id')::uuid;
$$;
select pg_temp.add('coat', pg_temp.maya(), '{"title": "Camel coat", "size": "S", "material": "Wool", "color": "Brown", "description": "Warm and long"}');
select pg_temp.add('trousers', pg_temp.maya(), '{"title": "Grey pleated pair", "type": "Trousers", "size": "30", "color": "Grey", "condition": "Good", "description": ""}');
select pg_temp.add('hoodie', pg_temp.noor(), '{"title": "Green hoodie", "type": "Knit", "size": "M/EU 48", "material": "Cotton", "color": "Green", "description": "",
  "swap": null, "gift": {"days": 3, "meet_days": ["tue"], "places": [], "note": ""}}');

-- Search.
select is(pg_temp.titles(null, '{"words": "wool"}'), '["Grey pleated pair", "Camel coat"]', 'a word of the material finds an item, the newest first');
select is(pg_temp.titles(null, '{"words": "coats"}'), '["Camel coat"]', 'one coat or many coats is the same word');
select is(pg_temp.titles(null, '{"words": "gre"}'), '["Green hoodie", "Grey pleated pair"]', 'the start of a word is enough');
select is(pg_temp.titles(null, '{"words": "pants"}'), '["Grey pleated pair"]', 'another name for the same type of clothing');
select is(pg_temp.titles(null, '{"words": "green wool"}'), '[]', 'every word must fit');
select is(pg_temp.titles(null, '{"words": "co&at | !:* \u0027"}'), '["Green hoodie", "Camel coat"]', 'signs in the search never break it');
select is(pg_temp.titles(null, '{"words": "the"}'), '["Green hoodie", "Grey pleated pair", "Camel coat"]', 'a word without a meaning hides nothing');
select is(pg_temp.titles(pg_temp.far(), '{"words": "wool"}'), '[]', 'another campus finds nothing here');

-- Filters.
select is(pg_temp.titles(null, '{"ways": ["gift"]}'), '["Green hoodie"]', 'only free items');
select is(pg_temp.titles(null, '{"types": ["Coat", "Knit"]}'), '["Green hoodie", "Camel coat"]', 'two types');
select is(pg_temp.titles(null, '{"sizes": ["M"]}'), '["Green hoodie"]', 'a size also finds "M/EU 48"');
select is(pg_temp.titles(null, '{"conditions": ["Good"]}'), '["Grey pleated pair"]', 'a condition');
select is(pg_temp.titles(null, '{"types": [], "words": " "}'), '["Green hoodie", "Grey pleated pair", "Camel coat"]', 'an empty filter hides nothing');
select is(pg_temp.look(null, '{"words": "wool"}') -> 'count', '2', 'the count of everything that fits');
select is(pg_temp.look(null, filters::jsonb), '"filters_invalid"', filters) from (values
  ('{"types": ["Car"]}'), ('{"ways": ["sale"]}'), ('{"conditions": "Good"}'), ('{"owner": "maya"}'), ('{"sort": "price"}'), ('[]')
) as wrong (filters);

-- My sizes.
select pg_temp.ask(pg_temp.noor(), $$api.save_preferences_v1('{"sizes": {"tops": ["S"], "waist": ["30"]}}')$$);
select is(pg_temp.titles(pg_temp.noor(), '{"my_sizes": true}'), '["Grey pleated pair", "Camel coat"]', 'only what fits me');
select is(pg_temp.titles(pg_temp.noor(), '{"sort": "my_sizes"}'), '["Grey pleated pair", "Camel coat", "Green hoodie"]', 'what fits me comes first');
select is(pg_temp.titles(pg_temp.maya(), '{"sort": "my_sizes"}'), '["Green hoodie", "Grey pleated pair", "Camel coat"]', 'without sizes, the newest comes first');

-- Pages.
update app.items set published_at = published_at - interval '1 hour';
insert into app.items (owner_id, campus_id, request_key, title, type, size, color, condition, swap_kinds, swap_sizes, swap_wish)
select pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', gen_random_uuid(), 'Shirt ' || n, 'Shirt', 'S', 'White', 'Good', '{Anything}', '{M}', ''
from generate_series(1, 25) as n;
select is(jsonb_array_length(pg_temp.look(null) -> 'items'), 20, 'the first page has 20 items');
select is(jsonb_array_length(pg_temp.look(null, '{}', (pg_temp.look(null) ->> 'next')::uuid) -> 'items'), 8, 'the next page has the rest');
select is(pg_temp.look(null, '{}', (pg_temp.look(null) ->> 'next')::uuid) -> 'next', 'null', 'and it is the last');
select is(jsonb_array_length(pg_temp.look(pg_temp.noor(), '{"sort": "my_sizes"}',
  (pg_temp.look(pg_temp.noor(), '{"sort": "my_sizes"}') ->> 'next')::uuid) -> 'items'), 8, 'pages also work when my sizes come first');
update app.items set state = 'removed' where title like 'Shirt %';

-- Saved items.
select is(pg_temp.ask(null, format('api.save_item_v1(%L, true)', pg_temp.id('coat'))), '"42501"', 'a guest cannot save');
select is(pg_temp.ask(pg_temp.far(), format('api.save_item_v1(%L, true)', pg_temp.id('coat'))), '"not_found"', 'nobody saves an item of another campus');
select is(pg_temp.ask(pg_temp.noor(), format('api.save_item_v1(%L, true)', pg_temp.id('coat'))), '{"saved": true}', 'a student saves an item');
select is(pg_temp.look(pg_temp.noor(), '{"words": "camel"}') #> '{items,0,saved}', 'true', 'the heart is filled');
select is(pg_temp.look(pg_temp.maya(), '{"words": "camel"}') #> '{items,0,saved}', 'false', 'only for this student');
select is(pg_temp.ask(pg_temp.noor(), 'api.saved_items_v1()') #> '{0,title}', '"Camel coat"', 'the list of saved items');
select pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, true)', pg_temp.id('coat')));
select is(pg_temp.ask(pg_temp.noor(), 'api.saved_items_v1()') #> '{0,is_gone}', 'true', 'an item that left stays in the list with a note');
select pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, false)', pg_temp.id('coat')));
select is(pg_temp.ask(pg_temp.noor(), format('api.save_item_v1(%L, false)', pg_temp.id('coat'))), '{"saved": false}', 'and it can leave the list');
select is(pg_temp.ask(pg_temp.noor(), 'api.saved_items_v1()'), '[]', 'the list is empty again');

-- Saved searches, and the alert.
select is(pg_temp.ask(pg_temp.noor(), $$api.save_search_v1('{"words": "velvet", "sort": "my_sizes"}')$$) #> '{0,filters}', '{"words": "velvet"}', 'a search is saved without its order');
select is(jsonb_array_length(pg_temp.ask(pg_temp.noor(), $$api.save_search_v1('{"words": " Velvet "}')$$)), 1, 'the same search is saved once');
select is(pg_temp.ask(pg_temp.noor(), $$api.save_search_v1('{}')$$), '"filters_invalid"', 'a search for everything is not a search');
select pg_temp.add('velvet', pg_temp.maya(), '{"title": "Velvet suit"}');
select is(pg_temp.ask(pg_temp.noor(), 'api.my_searches_v1()') #> '{0,new_items}', '1', 'a new item is counted');
select is(pg_temp.ask(pg_temp.noor(), 'api.notices_v1()') #> '{0,kind}', '"search_match"', 'and the student finds an alert');
select is(pg_temp.ask(pg_temp.maya(), 'api.notices_v1()'), '[]', 'nobody else gets it');
select pg_temp.ask(pg_temp.noor(), 'api.notices_read_v1()');
select is(pg_temp.ask(pg_temp.noor(), 'api.notices_v1()') #> '{0,is_new}', 'false', 'a read alert is not new any more');

-- The page of a student.
select is(pg_temp.ask(null, $$api.student_v1('maya.wears')$$), '"42501"', 'a guest never sees a student');
select is(pg_temp.ask(pg_temp.far(), $$api.student_v1('maya.wears')$$), '"not_found"', 'a student sees only the own campus');
select is(pg_temp.ask(pg_temp.noor(), $$api.student_v1('maya.wears')$$)::text ~ 'Secret|example.edu', false, 'the page never shows a full name or an email');
select pg_temp.ask(pg_temp.maya(), $$api.save_preferences_v1('{"show_items": false}')$$);
select is(pg_temp.ask(pg_temp.noor(), $$api.student_v1('maya.wears')$$) -> 'items', '[]', 'items are hidden when the student chose so');

-- Hiding and blocking.
select pg_temp.ask(pg_temp.noor(), format('api.hide_item_v1(%L, true)', pg_temp.id('velvet')));
select is(pg_temp.titles(pg_temp.noor(), '{"words": "velvet"}'), '[]', 'a hidden item does not come back');
select is(pg_temp.ask(pg_temp.noor(), $$api.block_student_v1('noor.wears', true)$$), '"not_found"', 'nobody blocks the own account');
select pg_temp.ask(pg_temp.noor(), $$api.block_student_v1('maya.wears', true)$$);
select is(pg_temp.titles(pg_temp.noor()) || pg_temp.titles(pg_temp.maya()), '["Green hoodie", "Velvet suit", "Grey pleated pair", "Camel coat"]',
  'after a block, neither student sees the items of the other');
select is(pg_temp.ask(pg_temp.maya(), format('api.item_v1(%L)', pg_temp.id('hoodie'))), '"not_found"', 'not even with a link');
select is(pg_temp.ask(pg_temp.maya(), $$api.student_v1('noor.wears')$$), '"not_found"', 'the other student is not told why');
select is(pg_temp.ask(pg_temp.noor(), 'api.blocked_students_v1()') #> '{0,username}', '"maya.wears"', 'the list of blocked students');
select pg_temp.ask(pg_temp.noor(), $$api.block_student_v1('maya.wears', false)$$);
select is(pg_temp.titles(pg_temp.maya(), '{"words": "hoodie"}'), '["Green hoodie"]', 'a block can be taken back');

select * from finish();
rollback;
