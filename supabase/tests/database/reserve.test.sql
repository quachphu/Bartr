-- The company reserve. Student money must always be there. Rules: docs/engineering/payment-recovery.md.
-- All amounts here are made up.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

create function pg_temp.maya() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.book(kind text, ref text, lines jsonb) returns boolean
language sql as $$ select app.post_entry(kind, ref, lines) $$;
create function pg_temp.company_adds(ref text, cents bigint) returns boolean language sql as $$
  select app.post_entry(case when cents > 0 then 'company_money' else 'loss' end, ref, jsonb_build_array(
    jsonb_build_object('account', 'stripe_balance', 'cents', cents),
    jsonb_build_object('account', case when cents > 0 then 'company_paid_in' else 'company_losses' end, 'cents', -cents)));
$$;
-- May a new paid deal begin?
create function pg_temp.new_deal() returns text
language plpgsql as $$
begin
  perform app.check_payments_open();
  return 'open';
exception when others then
  return sqlerrm;
end;
$$;

select plan(20);

select is(pg_temp.new_deal(), 'payments_closed', 'selling is off until a person switches it on');
update app.feature_flags set is_on = true where name = 'paid_deals';
select is(pg_temp.new_deal(), 'payments_paused', 'without a decided reserve, no payment begins');
select is((select level from app.reserve_status()), 'red', 'because the reserve is unknown');

insert into app.reserve_rule (floor_cents, percent_hundredths) values (10000, 500);
select is((select smallest_cents from app.reserve_status()), 10000::bigint, 'the smallest reserve is the floor at first');
select is((select level from app.reserve_status()), 'red', 'an empty reserve is red');
select is(pg_temp.company_adds('a', 4999), true, 'the company pays in');
select is((select level from app.reserve_status()), 'red', 'below half is red');
select is(pg_temp.company_adds('b', 1), true, 'one cent more');
select is((select level from app.reserve_status()), 'yellow', 'half is yellow');
select is(pg_temp.new_deal(), 'open', 'yellow warns the team, students can pay');
select is(pg_temp.company_adds('c', 5000), true, 'the company adds the rest');
select is((select level from app.reserve_status()), 'green', 'at the smallest reserve it is green');

-- Student money is in the same Stripe balance, and is never counted as company money.
select pg_temp.book('charge', 'p', jsonb_build_array(
  '{"account": "stripe_balance", "cents": 20000}'::jsonb,
  jsonb_build_object('account', 'student_payable', 'owner', pg_temp.maya(), 'cents', -19000),
  '{"account": "sales_tax", "cents": -1000}'::jsonb));
select is((select company_cents from app.reserve_status()), 10000::bigint, 'the money of a student and the tax are not ours');
select pg_temp.book('transfer', 'p', jsonb_build_array(
  '{"account": "stripe_balance", "cents": -19000}'::jsonb, '{"account": "seller_balances", "cents": 19000}'::jsonb,
  jsonb_build_object('account', 'student_payable', 'owner', pg_temp.maya(), 'cents', 19000),
  jsonb_build_object('account', 'student_available', 'owner', pg_temp.maya(), 'cents', -19000)));
select is((select smallest_cents from app.reserve_status()), 10950::bigint, 'plus 5% of the money that was sent to sellers');
select is((select level from app.reserve_status()), 'yellow', 'so the company must add money');

-- A refund after the seller was paid: the debt needs cover too.
select pg_temp.book('refund', 'p', jsonb_build_array('{"account": "stripe_balance", "cents": -3000}'::jsonb,
  jsonb_build_object('account', 'student_debt', 'owner', pg_temp.maya(), 'cents', 3000)));
select is((select smallest_cents from app.reserve_status()), 13950::bigint, 'plus every debt of a seller');
select is((select level from app.reserve_status()), 'yellow', 'still more than half');

select pg_temp.company_adds('d', -7500);
select is((select level from app.reserve_status()), 'not_covered', 'below zero, student money was used');
select is(pg_temp.new_deal(), 'payments_paused', 'then no new payment begins');
select is(pg_temp.book('refund', 'q', '[{"account": "stripe_balance", "cents": -100}, {"account": "company_fees", "cents": 100}]'), true,
  'and a refund still works');

select * from finish();
rollback;
