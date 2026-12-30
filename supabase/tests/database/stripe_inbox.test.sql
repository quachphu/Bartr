-- Stripe can send the same event many times. BARTR must save it once.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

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

create function pg_temp.record(role_name text, event_id text) returns text language sql as $$
  select pg_temp.as_role(role_name, format(
    'select api.record_stripe_event_v1(%L, ''payment_intent.succeeded'', ''pi_1'', now(), false)::text',
    event_id
  ));
$$;

select plan(8);

select is(pg_temp.record('service_role', 'evt_1'), 'true', 'the first copy is saved');
select is(pg_temp.record('service_role', 'evt_1'), 'false', 'the second copy is recognized');
select is((select count(*)::int from app.stripe_events), 1, 'one event is one row');
select is(pg_temp.record('service_role', 'evt_2'), 'true', 'another event is saved');

select is(pg_temp.record('anon', 'evt_3'), '42501', 'a guest cannot pretend to be Stripe');
select is(pg_temp.record('authenticated', 'evt_3'), '42501', 'a student cannot pretend to be Stripe');
select is(
  pg_temp.as_role('authenticated', 'select count(*)::text from app.stripe_events'),
  '42501',
  'a student cannot read payment events'
);

select is_empty('select * from app.security_problems()', 'the database has no security problems');

select * from finish();
rollback;
