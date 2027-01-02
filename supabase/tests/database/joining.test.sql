-- A student joins with a school email, and nobody can read or change the account of another.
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

-- Everything join_v1 needs, with one part changed.
create function pg_temp.join(student uuid, changes jsonb default '{}') returns jsonb
language sql as $$
  select pg_temp.ask(student, format('api.join_v1(%L::jsonb)', jsonb_build_object(
    'over_18', true,
    'first_name', 'Maya', 'last_name', 'Example', 'preferred_name', '',
    'username', 'maya.wears',
    'terms', '1', 'guidelines', '1', 'privacy', '1',
    'news', false
  ) || changes));
$$;

select plan(77);

-- Start without the made-up settings of seed.sql. The rollback at the end brings them back.
delete from app.price_rules;
delete from app.policy_versions;
update app.feature_flags set is_on = false;

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true),
  ('c0000000-0000-4000-8000-000000000002', 'Closed College', 'Closed', false);
insert into app.campus_email_endings (ending, campus_id) values
  ('student.example.edu', 'c0000000-0000-4000-8000-000000000001'),
  ('closed.example.edu', 'c0000000-0000-4000-8000-000000000002');
insert into app.campus_places (id, campus_id, name, note, area, position) values
  ('d0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Library', 'Open late', 'Center', 1),
  ('d0000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Other campus', '', 'Center', 1);
insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-4000-8000-000000000001', 'maya@student.example.edu', now()),
  ('a0000000-0000-4000-8000-000000000002', 'noor@Student.Example.edu', now()),
  ('a0000000-0000-4000-8000-000000000003', 'late@student.example.edu', null),
  ('a0000000-0000-4000-8000-000000000004', 'eve@closed.example.edu', now()),
  ('a0000000-0000-4000-8000-000000000005', 'eve@mail.example', now()),
  ('a0000000-0000-4000-8000-000000000006', 'tam@student.example.edu', now());

-- What everybody may know before an account exists.
select is(pg_temp.ask(null, 'api.start_v1()') -> 'switches',
  '{"paid_deals": false, "borrowing": false, "new_sellers": false, "ai_drafts": false}', 'everything with money starts switched off');
select is(pg_temp.ask(null, 'api.start_v1()') -> 'prices', 'null', 'no price is shown before a person sets it');
select ok(pg_temp.ask(null, 'api.start_v1()') -> 'campuses'
  @> '[{"name": "Example State University", "email_endings": ["student.example.edu"], "is_open": true}]',
  'a guest learns which school emails work');
update app.feature_flags set is_on = true where name = 'paid_deals';
insert into app.price_rules (kind, percent_hundredths, fixed_cents) values ('purchase', 1000, 100);
select is(pg_temp.ask(null, 'api.start_v1()') #> '{switches,paid_deals}', 'true', 'a switch works without a new app');
select is(pg_temp.ask(null, 'api.start_v1()') #> '{prices,purchase}',
  '{"percent_hundredths": 1000, "fixed_cents": 100}', 'a price comes from the database');
update app.feature_flags set is_on = true where name = 'borrowing';
update app.feature_flags set is_on = false where name = 'paid_deals';
select is(pg_temp.ask(null, 'api.start_v1()') #> '{switches,borrowing}', 'false', 'borrowing is off while paid deals are off');

-- The sign-in service asks this before it creates a user.
select is(app.before_user_created('{"user": {"email": "new@student.example.edu"}}'), '{}', 'a school email may join');
select is(app.before_user_created('{"user": {"email": "New@STUDENT.example.edu"}}'), '{}', 'capital letters do not matter');
select is(app.before_user_created('{"user": {"email": "a@mail.example"}}') #>> '{error,message}', 'not_a_school_email', 'a personal email is refused');
select is(app.before_user_created('{"user": {"email": "a@student.example.edu.evil.example"}}') #>> '{error,message}', 'not_a_school_email', 'a copied ending is refused');
select is(app.before_user_created('{"user": {"email": "a@evilstudent.example.edu"}}') #>> '{error,message}', 'not_a_school_email', 'a longer name before the ending is refused');
select is(app.before_user_created('{"user": {"email": "a@mail.example@student.example.edu"}}') #>> '{error,message}', 'not_a_school_email', 'two @ signs are refused');
select is(app.before_user_created('{"user": {"email": "a@closed.example.edu"}}') #>> '{error,message}', 'campus_not_open', 'a closed campus is refused');
select is(app.before_user_created('{"user": {"phone": "15550100"}}') #>> '{error,message}', 'not_a_school_email', 'a phone number alone is refused');

-- Joining.
select is(pg_temp.ask(null, 'api.me_v1()'), '"42501"', 'a guest cannot ask for an account');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()'), '{"state": "new"}', 'a person with a code has no account yet');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001'), '"policies_missing"', 'nobody joins before the policies are published');
insert into app.policy_versions (document, version) values ('terms', '1'), ('guidelines', '1'), ('privacy', '1');
select is(pg_temp.ask(null, 'api.start_v1()') -> 'policies', '{"terms": "1", "guidelines": "1", "privacy": "1"}', 'the app knows the current policies');

select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"over_18": false}'), '"must_be_18"', 'under 18 cannot join');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"over_18": null}'), '"must_be_18"', 'no answer is not a yes');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"first_name": "  "}'), '"first_name_missing"', 'a first name is needed');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"last_name": null}'), '"last_name_missing"', 'a last name is needed');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', jsonb_build_object('preferred_name', repeat('a', 41))), '"name_too_long"', 'a name has a limit');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"username": "a"}'), '"username_invalid"', 'a username has a shape');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"username": "admin"}'), '"username_taken"', 'some usernames are kept for BARTR');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"username": "my5625551234"}'), '"username_invalid"', 'a phone number is not a username');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"terms": "0"}'), '"policies_changed"', 'an old text is not an agreement');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000003'), '"email_not_confirmed"', 'an email without the code cannot join');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000004'), '"campus_not_open"', 'a closed campus cannot join');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000005'), '"not_a_school_email"', 'a personal email cannot join');
select is((select count(*) from app.students), 0::bigint, 'nothing was saved by the refused tries');

select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"preferred_name": "  May  ", "news": true}'),
  '{"state": "promises", "preferred_name": "May", "username": "maya.wears", "campus": "Example", "news": true, "ai_allowed": null, "paused_why": null, "new_policies": []}', 'a student joins');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000001', '{"username": "other.name"}') ->> 'username', 'maya.wears', 'sending it twice changes nothing');
select is((select count(*) from app.agreements where student_id = 'a0000000-0000-4000-8000-000000000001'), 3::bigint, 'each agreement is saved once');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000002', '{"username": "Maya.Wears"}'), '"username_taken"', 'two students cannot have the same username');
select is(pg_temp.join('a0000000-0000-4000-8000-000000000002', '{"first_name": "Noor", "username": "noor"}') ->> 'preferred_name', 'Noor', 'without a preferred name, others see the first name');

select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.campus_places_v1()'), '"not_joined"', 'before the promises, the account is not open');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.accept_promises_v1()') ->> 'state', 'active', 'the promises open the account');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.accept_promises_v1()') ->> 'state', 'active', 'agreeing twice is fine');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000006', 'api.accept_promises_v1()'), '"not_joined"', 'promises need an account');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000002', 'api.accept_promises_v1()') ->> 'username', 'noor', 'each student opens only their own account');

-- Usernames.
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_state_v1('MAYA.wears')$$), '"taken"', 'a used name is taken');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_state_v1('tam.closet')$$), '"available"', 'a free name is available');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_state_v1('.tam')$$), '"invalid"', 'a wrong shape is named');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.username_state_v1('maya.wears')$$), '"available"', 'my own name is not taken from me');
select is(pg_temp.ask(null, $$api.username_state_v1('maya.wears')$$), '"42501"', 'a guest cannot look for usernames');
select is(jsonb_array_length(pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_ideas_v1('Maya')$$)), 3, 'three free ideas');
select ok(not pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_ideas_v1('Maya')$$) ? 'maya.wears', 'an idea is never taken');
select is(jsonb_array_length(pg_temp.ask('a0000000-0000-4000-8000-000000000006', $$api.username_ideas_v1('明')$$)), 3, 'a name in another alphabet also gets ideas');

-- The app can ask for an update, and a new document is shown once ---------------------------------------

select is(pg_temp.ask(null, 'api.start_v1()') #> '{apps,ios}', '{"oldest": "0.0.0", "store_url": null}', 'every version may work until a person changes it');
update app.app_versions set oldest = '1.2.0', store_url = 'https://apps.example/bartr' where platform = 'android';
select is(pg_temp.ask(null, 'api.start_v1()') #> '{apps,android}', '{"oldest": "1.2.0", "store_url": "https://apps.example/bartr"}', 'the app knows its oldest version and its store');
select throws_ok($$ update app.app_versions set oldest = 'new' $$, '23514', null, 'a version is three numbers');

select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') -> 'new_policies', '[]', 'a student who agreed has nothing to read');
insert into app.policy_versions (document, version, published_at, valid_from, changes) values
  ('terms', '2', now() + interval '1 minute', '2027-05-01', '[{"title": "Loans", "text": "Loans last up to 72 hours"}]');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') -> 'new_policies', '[]', 'a document that is not published yet is not shown');
update app.agreements set agreed_at = agreed_at - interval '3 days';
update app.policy_versions set published_at = now() - interval '3 days' where version = '1';
update app.policy_versions set published_at = now() - interval '2 days' where version = '2';
insert into app.policy_versions (document, version, published_at, valid_from, changes) values
  ('terms', '3', now() - interval '1 day', '2027-05-15', '[{"title": "Privacy", "text": "A clearer list"}]');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') #>> '{new_policies,0,version}', '3', 'the student sees the newest version');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') #>> '{new_policies,0,valid_from}', '2027-05-15', 'and since when it is valid');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') #> '{new_policies,0,changes}',
  '[{"title": "Loans", "text": "Loans last up to 72 hours"}, {"title": "Privacy", "text": "A clearer list"}]', 'with the changes of a version that the student missed');
select is(jsonb_array_length(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.me_v1()') -> 'new_policies'), 1, 'only the document that changed');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.agree_policies_v1('{"terms": "2"}')$$), '"policies_changed"', 'an older text is not an agreement');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.agree_policies_v1('{"terms": "3"}')$$) -> 'new_policies', '[]', 'the student agrees');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.agree_policies_v1('{"terms": "3"}')$$) -> 'new_policies', '[]', 'two taps are one agreement');
select is((select count(*)::int from app.agreements where version = '3'), 1, 'and it is saved once, for this student only');
select is(pg_temp.ask(null, $$api.agree_policies_v1('{"terms": "3"}')$$), '"42501"', 'a guest cannot agree');
select throws_ok($$ insert into app.policy_versions (document, version, changes) values ('terms', '4', '{"title": "x"}') $$, '23514', null, 'the changes are a list');

-- Preferences.
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.campus_places_v1()') #>> '{0,name}', 'Library', 'a student sees the places of the own campus');
select is(jsonb_array_length(pg_temp.ask('a0000000-0000-4000-8000-000000000001', 'api.campus_places_v1()')), 1, 'and no place of another campus');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"styles": ["Classic"], "sizes": {"tops": ["S", "M"]}, "places": ["d0000000-0000-4000-8000-000000000001"]}')$$) -> 'styles', '["Classic"]', 'a student saves preferences');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"goals": ["Reduce waste"]}')$$) -> 'styles', '["Classic"]', 'saving one step keeps the others');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000002', 'api.preferences_v1()') -> 'sizes', '{}', 'another student never sees them');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"styles": ["a", "b", "c", "d", "e", "f"]}')$$), '"preferences_invalid"', 'five styles at most');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"styles": ["My own text"]}')$$), '"preferences_invalid"', 'others see the style, so free text is refused');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"sizes": {"tops": ["1", "2", "3", "4", "5"]}}')$$), '"preferences_invalid"', 'four sizes in a group at most');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"birthday": "x"}')$$), '"preferences_invalid"', 'an unknown detail is never saved');
select is(pg_temp.ask('a0000000-0000-4000-8000-000000000001', $$api.save_preferences_v1('{"places": ["d0000000-0000-4000-8000-000000000002"]}')$$), '"preferences_invalid"', 'a place of another campus is refused');

-- Leaving, and the general checks.
delete from auth.users where id = 'a0000000-0000-4000-8000-000000000001';
select is((select count(*) from app.students where id = 'a0000000-0000-4000-8000-000000000001')
  + (select count(*) from app.preferences where student_id = 'a0000000-0000-4000-8000-000000000001')
  + (select count(*) from app.agreements where student_id = 'a0000000-0000-4000-8000-000000000001'), 0::bigint, 'deleting the login deletes the details');
select is_empty(
  $$ select p.proname from pg_proc p
     where p.pronamespace = 'api'::regnamespace and p.prosecdef
       and has_function_privilege('authenticated', p.oid, 'execute')
       and not has_function_privilege('anon', p.oid, 'execute')
       and p.prosrc !~ '(auth\.uid\(\)|app\.member\(\))' $$,
  'every function for students asks who is calling'
);
select is_empty('select * from app.security_problems()', 'the database has no security problems');

select * from finish();
rollback;
