-- Work that talks to Stripe waits here. Each job runs until it is done, or a person looks at it.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

create function pg_temp.server(statement text, who text default 'service_role') returns jsonb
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
create function pg_temp.claim(most int default 10) returns jsonb
language sql as $$ select pg_temp.server(format('api.claim_jobs_v1(%s)', most)) $$;
create function pg_temp.finish(job jsonb, problem text default null) returns jsonb
language sql as $$
  select pg_temp.server(format('api.finish_job_v1(%s, %s, %L)', job ->> 'id', job ->> 'try', problem));
$$;
create function pg_temp.one() returns app.jobs language sql as $$ select * from app.jobs order by id limit 1 $$;

select plan(33);

select is(app.add_job('read_seller', 'one', '{"account": "acct_1"}'), true, 'a job is added');
select is(app.add_job('read_seller', 'one', '{"account": "acct_1"}'), false, 'the same job is added once');
select is((select count(*) from app.jobs), 1::bigint, 'and is there once');
select throws_ok($$select app.add_job('send_rocket', 'x', '{}')$$, '23514', null, 'only known kinds');

select is(pg_temp.claim() #- '{0,id}', '[{"kind": "read_seller", "try": 1, "payload": {"account": "acct_1"}}]', 'a worker takes it');
select is(pg_temp.claim(), '[]', 'a second worker gets nothing');
select is(pg_temp.finish(jsonb_build_object('id', (pg_temp.one()).id, 'try', 1)), '"done"', 'the worker finishes');
select is((pg_temp.one()).state, 'done', 'the job is done');
select is(pg_temp.claim(), '[]', 'nobody does it again');
select is(app.add_job('read_seller', 'one', '{}'), false, 'a finished job does not come back');

-- A worker stops in the middle ---------------------------------------------------------------------------

select app.add_job('read_seller', 'two', '{}');
create temporary table claimed (job jsonb) on commit drop;
insert into claimed select pg_temp.claim() -> 0;
update app.jobs set claimed_at = now() - interval '4 minutes' where dedupe = 'two';
select is(pg_temp.claim(), '[]', 'a slow worker has time');
update app.jobs set claimed_at = now() - interval '6 minutes' where dedupe = 'two';
select is(pg_temp.claim() #>> '{0,try}', '2', 'after 5 minutes another worker takes the job');
select is(pg_temp.finish((select job from claimed), 'stripe_away'), '"too_late"', 'the old worker comes back too late');
select is((select state from app.jobs where dedupe = 'two'), 'working', 'and changes nothing');
select is(pg_temp.finish((select job || '{"try": 2}' from claimed)), '"done"', 'the new worker finishes');
select is(pg_temp.finish((select job || '{"try": 2}' from claimed), 'stripe_away'), '"too_late"', 'done stays done');

-- Problems -----------------------------------------------------------------------------------------------

select app.add_job('read_seller', 'three', '{}');
insert into claimed select pg_temp.claim() -> 0;
select is(pg_temp.finish((select job from claimed order by job ->> 'id' desc limit 1), 'stripe_away'), '"waiting"', 'a problem: the job waits');
select is((select last_problem from app.jobs where dedupe = 'three'), 'stripe_away', 'the reason is saved');
select is(pg_temp.claim(), '[]', 'not at once again');
select is((select run_at from app.jobs where dedupe = 'three'), now() + interval '1 minute', 'after one minute');
update app.jobs set run_at = now(), tries = 3 where dedupe = 'three';
select is(pg_temp.claim() #>> '{0,try}', '4', 'it runs again');
select is(pg_temp.finish((select job || '{"try": 4}' from claimed where job ->> 'id' = (select id::text from app.jobs where dedupe = 'three')), 'stripe_away'),
  '"waiting"', 'again a problem');
select is((select run_at from app.jobs where dedupe = 'three'), now() + interval '8 minutes', 'each time it waits longer');
update app.jobs set run_at = now(), tries = 9 where dedupe = 'three';
select is(pg_temp.claim() #>> '{0,try}', '10', 'the last time');
select is(pg_temp.finish((select job || '{"try": 10}' from claimed where job ->> 'id' = (select id::text from app.jobs where dedupe = 'three')),
  'a long text with maya@example.edu'), '"needs_person"', 'after 10 problems a person looks');
select is((select last_problem from app.jobs where dedupe = 'three'), 'unknown', 'only a short word is saved, never a text with personal details');
update app.jobs set run_at = now() - interval '1 day' where dedupe = 'three';
select is(pg_temp.claim(), '[]', 'no worker takes it any more');

select app.add_job('read_seller', 'four', '{}');
update app.jobs set state = 'working', tries = 10, claimed_at = now() - interval '1 hour' where dedupe = 'four';
select is(pg_temp.claim(), '[]', 'a job that stops every worker does not run for ever');
select is((select state from app.jobs where dedupe = 'four'), 'needs_person', 'a person looks at it');

-- Sellers are read again, because a message from Stripe can be lost ---------------------------------------

insert into app.payout_accounts (stripe_account_id, seen_at, checking_at, transfers, payouts, waits_for_student, first_ready_at) values
  ('acct_new_check', now() - interval '61 minutes', now() - interval '2 hours', 'pending', 'pending', false, null),
  ('acct_just_read', now() - interval '59 minutes', now() - interval '2 hours', 'pending', 'pending', false, null),
  ('acct_long_check', now() - interval '2 hours', now() - interval '3 days', 'pending', 'pending', false, null),
  ('acct_ready', now() - interval '25 hours', null, 'active', 'active', false, now()),
  ('acct_not_finished', now() - interval '25 hours', null, 'restricted', 'restricted', true, null);
select pg_temp.server('api.plan_work_v1()');
select is((select array_agg(payload ->> 'account' order by 1) from app.jobs where state = 'waiting' and kind = 'read_seller'),
  array['acct_new_check', 'acct_ready'], 'each hour on the first day of the check, later each day');
select pg_temp.server('api.plan_work_v1()');
select is((select count(*) from app.jobs where state = 'waiting' and kind = 'read_seller'), 2::bigint, 'planning twice adds nothing');

select is(pg_temp.server('api.claim_jobs_v1(1)', 'authenticated'), '"42501"', 'a phone cannot take a job');
select is((select count(*) from app.jobs where payload::text ~ '@'), 0::bigint, 'a job holds only numbers, no email');

select * from finish();
rollback;
