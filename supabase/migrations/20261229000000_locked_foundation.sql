-- The locked base. It holds no student data yet.
--
-- app  private. Every table lives here. Phones can never open it.
-- api  the only door for the phone app. It holds functions with a version in the name.
--
-- Every later migration follows docs/engineering/database-rules.md.

create schema if not exists extensions;
create schema app;
create schema api;

comment on schema app is 'Private tables and helpers. Never exposed to a phone.';
comment on schema api is 'Versioned functions the phone app may call. No tables, no views.';

revoke all on schema app from public;
revoke all on schema api from public;
revoke all on schema public from public;
revoke create on schema public from anon, authenticated;
grant usage on schema api to anon, authenticated, service_role;
grant usage on schema app to service_role;

-- Postgres lets everyone run a new function, and Supabase opens new objects in public.
-- Both are switched off, so each permission must be written in a migration.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;

-- Lists every object that breaks a safety rule. The tests expect an empty list.
create function app.security_problems()
returns table (problem text, object_name text)
language sql
stable
set search_path = ''
as $$
  with ours as (
    select n.oid, n.nspname from pg_catalog.pg_namespace n where n.nspname in ('app', 'api', 'public')
  ),
  relations as (
    select c.oid, c.relkind, c.relrowsecurity, ours.nspname, ours.nspname || '.' || c.relname as name
    from pg_catalog.pg_class c
    join ours on ours.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm', 'f')
      and not exists (
        select 1 from pg_catalog.pg_depend d
        where d.classid = 'pg_catalog.pg_class'::pg_catalog.regclass and d.objid = c.oid and d.deptype = 'e'
      )
  ),
  functions as (
    select p.oid, p.prosecdef, p.proconfig, p.proacl, p.proowner, ours.nspname,
           ours.nspname || '.' || p.proname || '(' || pg_catalog.pg_get_function_identity_arguments(p.oid) || ')' as name
    from pg_catalog.pg_proc p
    join ours on ours.oid = p.pronamespace
    where not exists (
      select 1 from pg_catalog.pg_depend d
      where d.classid = 'pg_catalog.pg_proc'::pg_catalog.regclass and d.objid = p.oid and d.deptype = 'e'
    )
  )
  select 'Row level security is off. Add: alter table ... enable row level security;', name
  from relations where relkind in ('r', 'p') and not relrowsecurity
  union all
  select 'Only functions belong in api. Move the table to app and return its data from a function.', name
  from relations where nspname = 'api'
  union all
  select 'Nothing belongs in public. Move it to app.', name
  from relations where nspname = 'public'
  union all
  select 'Phones must not touch a table directly. Revoke the grant and use an api function.', name
  from relations
  where nspname = 'app' and (
    pg_catalog.has_table_privilege('anon', oid, 'select, insert, update, delete')
    or pg_catalog.has_table_privilege('authenticated', oid, 'select, insert, update, delete')
  )
  union all
  select 'A security definer function needs: set search_path = ''''', name
  from functions
  where prosecdef and not ('search_path=""' = any (coalesce(proconfig, '{}'::text[])))
  union all
  select 'Everyone can run this function. Revoke from public and grant to one role.', name
  from functions
  where nspname in ('app', 'api') and exists (
    select 1
    from pg_catalog.aclexplode(coalesce(proacl, pg_catalog.acldefault('f', proowner))) acl
    where acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
  )
  union all
  select 'Money is a bigint in whole cents, in a column that ends in _cents.', name || '.' || a.attname
  from relations
  join pg_catalog.pg_attribute a on a.attrelid = relations.oid and a.attnum > 0 and not a.attisdropped
  where relkind in ('r', 'p')
    and a.attname ~ '(^|_)(price|fee|amount|balance|total|deposit|payout|refund|cents)(_|$)'
    and pg_catalog.format_type(a.atttypid, null) in
      ('numeric', 'real', 'double precision', 'money', 'integer', 'smallint', 'bigint')
    and not (a.attname like '%\_cents' and a.atttypid = 'pg_catalog.int8'::pg_catalog.regtype);
$$;

grant execute on function app.security_problems() to service_role;

-- The app calls this to learn if the backend is up. It gives away nothing else.
create function api.health_v1()
returns jsonb
language sql
stable
set search_path = ''
as $$ select pg_catalog.jsonb_build_object('ok', true) $$;

grant execute on function api.health_v1() to anon, authenticated, service_role;
