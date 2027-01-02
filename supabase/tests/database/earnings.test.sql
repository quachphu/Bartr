-- One rule says who can earn. Stripe's facts go in, and one state comes out.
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

-- What Stripe says about Maya's account, some minutes after the start.
create function pg_temp.stripe_says(facts jsonb, minutes int default 0, account text default 'acct_maya') returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_payout_account_v1(%L, %L, %L)', account,
    '{"transfers": "active", "payouts": "active", "waits_for_student": false, "waits_for_stripe": false, "is_closed": false, "deadline": null, "asks": []}'::jsonb || facts,
    now() + make_interval(mins => minutes)));
$$;
create function pg_temp.maya_can() returns text
language sql as $$
  select concat_ws(' ', state, case when can_start then 'start' end, case when can_finish then 'finish' end,
    case when can_send then 'send' end, case when can_withdraw then 'withdraw' end)
  from app.earning_status(pg_temp.maya());
$$;

select plan(35);

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true);
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 2) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at) values
  (pg_temp.maya(), 'c0000000-0000-4000-8000-000000000001', 'Maya', 'Secret', 'May', 'maya.wears', now()),
  (pg_temp.noor(), 'c0000000-0000-4000-8000-000000000001', 'Noor', 'Secret', 'Noor', 'noor.wears', now());

-- Beginning --------------------------------------------------------------------------------------------

select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.maya())), '"earnings_closed"', 'nobody begins while the switch is off');
update app.feature_flags set is_on = true where name = 'new_sellers';
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', gen_random_uuid())), '"not_joined"', 'only a student begins');
update app.students set paused_why = 'A test' where id = pg_temp.noor();
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.noor())), '"account_paused"', 'a paused student does not begin');
update app.students set paused_why = null where id = pg_temp.noor();

select is(pg_temp.maya_can(), 'not_started', 'a new student cannot earn');
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.maya())),
  '{"account": null, "email": "1@example.edu", "first_name": "Maya", "last_name": "Secret"}', 'Stripe gets the legal name and the school email');
update app.students set first_name = 'Maia' where id = pg_temp.maya();
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.maya())) ->> 'first_name', 'Maya',
  'a second attempt sends the same details, so Stripe sees the same request');
select is(pg_temp.maya_can(), 'not_started', 'no account at Stripe yet');

select is(pg_temp.server(format('api.save_payout_account_v1(%L, %L)', pg_temp.maya(), 'acct_maya')), '"acct_maya"', 'the account is saved');
select is(pg_temp.server(format('api.save_payout_account_v1(%L, %L)', pg_temp.maya(), 'acct_second')), '"acct_maya"', 'a second account never replaces the first');
select is((select first_details from app.payout_accounts where student_id = pg_temp.maya()), null, 'the copy of the details is gone');
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.maya())) ->> 'account', 'acct_maya', 'the next time opens the same account');
select is(pg_temp.maya_can(), 'not_finished', 'an account alone is not an answer');

update app.feature_flags set is_on = false where name = 'new_sellers';
select is(pg_temp.server(format('api.begin_earnings_v1(%L)', pg_temp.maya())) ->> 'account', 'acct_maya', 'who began can always finish');

-- The states of a new seller -----------------------------------------------------------------------------

select is(pg_temp.stripe_says('{"transfers": "restricted", "payouts": "restricted", "waits_for_student": true}', 1), '"not_finished"', 'questions are open');
select is(pg_temp.stripe_says('{"transfers": "pending", "payouts": "pending", "waits_for_stripe": true}', 2), '"checking"', 'only Stripe has something to do');
select ok((pg_temp.ask(pg_temp.maya(), 'api.my_earnings_setup_v1()') ->> 'checking_at') is not null, 'the student sees since when');
select is(pg_temp.stripe_says('{"waits_for_student": true, "asks": ["birthday"]}', 3), '"not_finished"', 'active, but a birthday is still open');
select is(pg_temp.ask(pg_temp.maya(), 'api.my_earnings_setup_v1()') - 'deadline', '{"state": "not_finished", "asks": ["birthday"], "checking_at": null}', 'the app can name the open question');
select ok(not (select can_start from app.earning_status(pg_temp.maya())), 'so a new seller does not start');
select is(pg_temp.stripe_says('{"waits_for_stripe": true}', 4), '"ready"', 'what waits for Stripe does not block');
select is(pg_temp.maya_can(), 'ready start finish send withdraw', 'ready means everything');
select is((select count(*)::int from app.notices where student_id = pg_temp.maya() and kind = 'earnings_ready'), 1, 'the student hears it');

-- A seller who was ready before --------------------------------------------------------------------------

select is(pg_temp.stripe_says('{"waits_for_student": true, "deadline": "2027-03-01T00:00:00Z"}', 10), '"action_needed"', 'something new is open');
select is(pg_temp.maya_can(), 'action_needed finish send withdraw', 'accepted exchanges finish, new ones wait');
select is(pg_temp.stripe_says('{}', 9), '"action_needed"', 'an older answer changes nothing');
select is(pg_temp.stripe_says('{"payouts": "restricted", "waits_for_student": true}', 11), '"paused"', 'payouts stopped');
select is(pg_temp.maya_can(), 'paused send', 'the money of a finished exchange can still be sent');
select is(pg_temp.stripe_says('{"transfers": "restricted", "payouts": "active"}', 12), '"paused"', 'transfers stopped');
select is(pg_temp.maya_can(), 'paused withdraw', 'then the money waits at BARTR');
select is(pg_temp.stripe_says('{"is_closed": true}', 13), '"not_available"', 'Stripe closed the account');
select is(pg_temp.stripe_says('{}', 14, 'acct_unknown'), null, 'an account that we do not know changes nothing');

-- What the phone sees ------------------------------------------------------------------------------------

select is(pg_temp.ask(pg_temp.maya(), 'api.my_earnings_setup_v1()') ->> 'state', 'not_available', 'a student reads the own state');
select is(pg_temp.ask(pg_temp.noor(), 'api.my_earnings_setup_v1()') ->> 'state', 'not_started', 'and never the state of another student');
select is(pg_temp.ask(pg_temp.maya(), 'api.update_payout_account_v1(''acct_maya'', ''{}'', now())'), '"42501"', 'a phone cannot say "ready"');
select is((select count(*)::int from app.security_problems()), 0, 'no safety rule is broken');

select * from finish();
rollback;
