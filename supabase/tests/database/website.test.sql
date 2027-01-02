-- Visitors of the website write to us and ask for their campus.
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

create function pg_temp.letter(topic text, email text default 'me@example.org', words text default 'Hello', key uuid default gen_random_uuid())
returns jsonb language sql as $$
  select pg_temp.ask(null, format('api.write_to_us_v1(%L, %L, %L, %L, %L)', key, topic, email, words, '{"Name": "Kim", "About": "A meeting"}'))
$$;
create function pg_temp.campus(school text, email text, key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(null, format('api.campus_request_v1(%L, %L, %L, true)', key, school, email)) $$;

select plan(18);

-- A letter ----------------------------------------------------------------------------------------------
select is((pg_temp.letter('press') ->> 'number') ~ '^C-[0-9]+$', true, 'a guest writes to us and gets a number');
select is((select words from app.cases where kind = 'contact'), E'Hello\n\nName: Kim\nAbout: A meeting', 'our team reads everything in one text');
select is((select contact from app.cases where kind = 'contact'), 'me@example.org', 'and sees where to answer');
select is(pg_temp.letter('gossip'), '"case_invalid"', 'only a topic that exists');
select is(pg_temp.letter('press', 'not an address'), '"case_invalid"', 'an address that can receive an answer');
select is(pg_temp.letter('press', 'me@example.org', '  '), '"case_invalid"', 'an empty letter is not sent');
select is(
  pg_temp.ask(null, format('api.write_to_us_v1(gen_random_uuid(), ''press'', ''a@example.org'', ''Hi'', %L)', jsonb_build_object('Name', repeat('a', 301)))),
  '"case_invalid"', 'the small fields stay small'
);
select is(
  pg_temp.letter('privacy', 'two@example.org', 'Hello', '00000000-0000-4000-8000-000000000001'),
  pg_temp.letter('privacy', 'two@example.org', 'Hello', '00000000-0000-4000-8000-000000000001'),
  'sending twice makes one letter'
);
select is((select count(*)::int from app.cases where contact = 'two@example.org'), 1, 'really one');

-- Limits ------------------------------------------------------------------------------------------------
update app.limits set most = 2 where name = 'letters_per_sender';
select is(pg_temp.letter('press', 'ME@example.org') ? 'number', true, 'a second letter on the same day');
select is(pg_temp.letter('press', 'me@example.org'), '"too_many_cases"', 'one address has a limit');
update app.limits set most = 0 where name = 'guest_reports_per_day';
select is(pg_temp.letter('safety', 'three@example.org') ? 'number', true, 'letters and reports do not use up the same limit');
update app.limits set most = 1 where name = 'letters_per_day';
select is(pg_temp.letter('press', 'four@example.org'), '"too_many_cases"', 'all visitors together have a limit');
select is((select reason from app.cases_waiting() limit 1), 'safety', 'our team sees a safety letter first');

-- A campus ----------------------------------------------------------------------------------------------
select is(pg_temp.campus('Example State University', 'kim@example.edu'), 'true', 'a student asks for a campus');
select is(pg_temp.campus('Another University', 'Kim@example.edu'), 'true', 'asking again is not an error');
select is((select count(*)::int from app.campus_requests), 1, 'but one address counts once');
select is(pg_temp.campus('', 'x'), '"request_invalid"', 'empty fields are refused');

select * from finish();
rollback;
