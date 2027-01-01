-- AI prepares a draft only with permission, only while the switch is on, and never without a limit.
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
create function pg_temp.start(student uuid, key int) returns jsonb
language sql as $$
  select pg_temp.server(format('api.start_ai_draft_v1(%L, %L)', student, 'e0000000-0000-4000-8000-00000000000' || key));
$$;
create function pg_temp.finish(student uuid, key int, outcome text, draft jsonb default null) returns jsonb
language sql as $$
  select pg_temp.server(format('api.finish_ai_draft_v1(%L, %L, %L, %L::jsonb, 1000, 200)',
    student, 'e0000000-0000-4000-8000-00000000000' || key, outcome, draft));
$$;

select plan(20);

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true);
insert into auth.users (id, email, email_confirmed_at) values (pg_temp.maya(), 'm@example.edu', now()), (pg_temp.noor(), 'n@example.edu', now());
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
  (pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', 'Maya', 'Example', 'Maya', 'maya.wears', now()),
  (pg_temp.noor(), 'c0000000-0000-4000-8000-000000000001', 'Noor', 'Example', 'Noor', 'noor.wears', now());

-- Permission.
update app.feature_flags set is_on = false;
select is(pg_temp.ask(null, 'api.start_v1()') #> '{switches,ai_drafts}', 'false', 'AI starts switched off');
select is(pg_temp.start(pg_temp.maya(), 1), '"ai_off"', 'nothing is sent while the switch is off');
update app.feature_flags set is_on = true where name = 'ai_drafts';
select is(pg_temp.ask(pg_temp.maya(), 'api.me_v1()') -> 'ai_allowed', 'null', 'a new student was not asked yet');
select is(pg_temp.start(pg_temp.maya(), 1), '"ai_not_allowed"', 'no permission, no AI');
select is(pg_temp.ask(pg_temp.maya(), 'api.allow_ai_v1(false)') -> 'ai_allowed', 'false', 'a student can say no');
select is(pg_temp.start(pg_temp.maya(), 1), '"ai_not_allowed"', 'and no means no');
select is(pg_temp.ask(pg_temp.maya(), 'api.allow_ai_v1(true)') -> 'ai_allowed', 'true', 'a student can say yes');
select is(pg_temp.ask(null, 'api.allow_ai_v1(true)'), '"42501"', 'a guest cannot');

-- Only our server starts a draft.
select is(pg_temp.ask(pg_temp.maya(), format('api.start_ai_draft_v1(%L, gen_random_uuid())', pg_temp.maya())), '"42501"', 'a phone cannot start a draft by itself');
select is(pg_temp.start(pg_temp.maya(), 1) -> 'draft', 'null', 'a draft starts');
select is(pg_temp.start(pg_temp.maya(), 1), '"ai_busy"', 'the same request at the same moment does not pay twice');
select is(pg_temp.finish(pg_temp.maya(), 1, 'done', '{"title": "Navy blazer"}'), null, 'the answer is saved');
select is(pg_temp.start(pg_temp.maya(), 1) -> 'draft', '{"title": "Navy blazer"}', 'asking again gives the same answer for free');
select ok(pg_temp.ask(pg_temp.noor(), 'api.allow_ai_v1(true)') is not null and pg_temp.start(pg_temp.noor(), 1) -> 'draft' = 'null',
  'the key of one student opens nothing of another');

-- A failed try.
select is(pg_temp.start(pg_temp.maya(), 2) -> 'draft', 'null', 'a second item');
select is(pg_temp.finish(pg_temp.maya(), 2, 'failed'), null, 'AI can fail');
select is(pg_temp.start(pg_temp.maya(), 2) -> 'draft', 'null', 'and can be asked again');

-- Limits.
update app.limits set most = 3 where name = 'ai_drafts_per_day';
select is(pg_temp.start(pg_temp.maya(), 3), '"ai_limit"', 'one student has a limit per day, and failed tries count');
update app.limits set most = 20 where name = 'ai_drafts_per_day';
update app.limits set most = 4 where name = 'ai_drafts_per_day_together';
select is(pg_temp.start(pg_temp.maya(), 3), '"ai_limit"', 'and all students together have one');
select is((select count(*) from app.ai_drafts where input_tokens = 1000), 2::bigint, 'we can see what it used');

select * from finish();
rollback;
