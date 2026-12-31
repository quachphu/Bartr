-- A hosted project comes with a helper, public.rls_auto_enable(), that switches on row level security
-- for new tables. It stays, but phones have no reason to run it.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;

-- The safety report now also finds any function in public that phones can run.
create or replace function app.security_problems()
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
  where nspname in ('app', 'api') and prosecdef and not ('search_path=""' = any (coalesce(proconfig, '{}'::text[])))
  union all
  select 'Everyone can run this function. Revoke from public and grant to one role.', name
  from functions
  where nspname in ('app', 'api') and exists (
    select 1
    from pg_catalog.aclexplode(coalesce(proacl, pg_catalog.acldefault('f', proowner))) acl
    where acl.grantee = 0 and acl.privilege_type = 'EXECUTE'
  )
  union all
  select 'Phones can run a function in public. Revoke it, or move the function to api.', name
  from functions
  where nspname = 'public' and (
    pg_catalog.has_function_privilege('anon', oid, 'execute')
    or pg_catalog.has_function_privilege('authenticated', oid, 'execute')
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
