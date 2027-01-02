-- People apply for a role on the website.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

create function pg_temp.as_role(who text, statement text) returns jsonb
language plpgsql as $$
declare
  answer jsonb;
begin
  execute format('set local role %I', who);
  execute 'select to_jsonb((' || statement || '))' into answer;
  reset role;
  return answer;
exception when others then
  return to_jsonb(case when sqlstate = 'P0001' then sqlerrm else sqlstate end);
end;
$$;

create function pg_temp.apply(changes jsonb default '{}', key uuid default gen_random_uuid(), who text default 'service_role')
returns jsonb language sql as $$
  select pg_temp.as_role(who, format('api.new_application_v1(%L, %L)', key, jsonb_build_object(
    'role', 'engineer', 'first_name', ' Alex ', 'last_name', 'Example', 'email', 'Alex@Example.com', 'phone', '',
    'link', 'example.com/alex', 'question', 'What did you build?', 'answer', 'A clothing calendar.',
    'place', 'Both', 'start_on', 'In May', 'is_adult', true, 'may_work_in_us', true, 'resume_type', 'pdf'
  ) || changes))
$$;

select plan(15);

select is((pg_temp.apply('{}', '00000000-0000-4000-8000-000000000001') ->> 'number') ~ '^A-[0-9]+$', true, 'an application gets a number');
select is((select first_name || ' ' || email from app.applications), 'Alex alex@example.com', 'names and addresses are stored in one form');
select is((select phone from app.applications), null, 'an empty phone number stays empty');
select is(
  pg_temp.apply('{"first_name": "Other"}', '00000000-0000-4000-8000-000000000001') ->> 'number',
  (select 'A-' || number from app.applications), 'sending twice gives the same number'
);
select is((select count(*) from app.applications), 1::bigint, 'and one application');
select is((select resume from app.applications_waiting()), null, 'our team sees no file before it is stored');
select pg_temp.as_role('service_role', format('api.resume_stored_v1(%L)', (select id from app.applications)));
select is((select resume from app.applications_waiting()), (select id || '.pdf' from app.applications), 'and its name afterwards');
select is((select keep_until from app.applications), (now() + interval '4 years')::date, 'an application is kept for four years');

select is(pg_temp.apply('{"role": "king"}'), '"application_invalid"', 'only a role that exists');
select is(pg_temp.apply('{"resume_type": "exe"}'), '"application_invalid"', 'only PDF or Word');
select is(pg_temp.apply('{"is_adult": null}'), '"application_invalid"', 'the questions need an answer');
select is(pg_temp.apply('{}', gen_random_uuid(), 'anon'), '"42501"', 'a visitor cannot go around our server');
select is(pg_temp.as_role('anon', '(select count(*) from app.applications)'), '"42501"', 'and cannot read applications');

update app.limits set most = 1 where name = 'applications_per_sender';
select is(pg_temp.apply(), '"too_many_applications"', 'one person cannot flood us');
update app.limits set most = 1 where name = 'applications_per_day';
select is(pg_temp.apply('{"email": "new@example.com"}'), '"too_many_applications"', 'and many addresses cannot either');

select * from finish();
rollback;
