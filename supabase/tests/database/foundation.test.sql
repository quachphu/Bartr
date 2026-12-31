-- Proves the locked-down base that every later table and function depends on.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

-- Runs one statement as a phone role. Returns its answer, or the error code.
create function pg_temp.as_role(role_name text, statement text) returns text
language plpgsql as $$
declare
  answer text;
begin
  execute format('set local role %I', role_name);
  execute statement into answer;
  reset role;
  return answer;
exception when others then
  return sqlstate;
end;
$$;

select plan(20);

select has_schema('app');
select has_schema('api');

-- Phones can open "api". They can never open "app", where the tables live.
select ok(has_schema_privilege('anon', 'api', 'usage'), 'a guest can reach api');
select ok(has_schema_privilege('authenticated', 'api', 'usage'), 'a student can reach api');
select ok(not has_schema_privilege('anon', 'app', 'usage'), 'a guest cannot reach app');
select ok(not has_schema_privilege('authenticated', 'app', 'usage'), 'a student cannot reach app');
select ok(not has_schema_privilege('anon', 'public', 'create'), 'a guest cannot create in public');
select ok(not has_schema_privilege('authenticated', 'public', 'create'), 'a student cannot create in public');

-- A new function is closed until a migration opens it on purpose.
create function api.closed_example() returns int language sql set search_path = '' as 'select 1';
select ok(
  not has_function_privilege('anon', 'api.closed_example()', 'execute'),
  'a new function is closed to guests'
);
select ok(
  not has_function_privilege('authenticated', 'api.closed_example()', 'execute'),
  'a new function is closed to students'
);

-- Supabase adds helper functions to public. None of them may stay open to phones.
select is_empty(
  $$ select p.proname from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
       and (has_function_privilege('anon', p.oid, 'execute')
         or has_function_privilege('authenticated', p.oid, 'execute')) $$,
  'phones cannot run any function in public'
);

-- The safety report finds a mistake, so an empty report can be trusted.
create table app.unsafe_example (id int primary key);
create view api.unsafe_view as select 1 as id;
create function public.open_example() returns int language sql set search_path = '' as 'select 1';
grant execute on function public.open_example() to anon;
select ok(
  exists (select 1 from app.security_problems() where object_name like 'public.open_example%'),
  'the report finds a public function that phones can run'
);
create function api.unsafe_function() returns int language sql security definer as 'select 1';
select ok(
  exists (select 1 from app.security_problems() where object_name = 'app.unsafe_example'),
  'the report finds a table without row level security'
);
select ok(
  exists (select 1 from app.security_problems() where object_name = 'api.unsafe_view'),
  'the report finds a view in api'
);
select ok(
  exists (select 1 from app.security_problems() where object_name like 'api.unsafe_function%'),
  'the report finds a definer function without a fixed search_path'
);
create table app.unsafe_money (id int primary key, price numeric(8, 2), fee_cents bigint);
alter table app.unsafe_money enable row level security;
select results_eq(
  $$ select object_name from app.security_problems() where object_name like 'app.unsafe_money%' $$,
  array['app.unsafe_money.price'],
  'the report finds money that is not whole cents, and accepts money that is'
);
drop table app.unsafe_money;
drop table app.unsafe_example;
drop view api.unsafe_view;
drop function api.unsafe_function();
drop function public.open_example();

select is_empty('select * from app.security_problems()', 'the database has no security problems');

-- The one open function works for a guest and gives nothing else away.
select is(
  pg_temp.as_role('anon', 'select api.health_v1()::text'),
  '{"ok": true}',
  'a guest can ask if the backend is up'
);
select is(
  pg_temp.as_role('anon', 'select count(*)::text from app.security_problems()'),
  '42501',
  'a guest cannot read the report'
);
select is(
  pg_temp.as_role('authenticated', 'create table public.sneaky (id int)'),
  '42501',
  'a student cannot create tables'
);

select * from finish();
rollback;
