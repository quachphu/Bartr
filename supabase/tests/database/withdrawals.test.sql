-- The seller's part: after the report time it moves to the seller, and the seller withdraws it. Then every way in
-- which a withdrawal can fail. The prices are the made-up ones of seed.sql: 10% and $1.00, and $2.00 to withdraw.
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
create function pg_temp.priya() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000003'::uuid $$;
create function pg_temp.new() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000004'::uuid $$;

-- A photo that is saved and not used yet.
create function pg_temp.photo(student uuid) returns uuid
language plpgsql as $$
declare
  photo uuid := (pg_temp.server(format('api.new_photo_v1(%L)', student)) #>> '{}')::uuid;
begin
  perform pg_temp.server(format('api.photo_stored_v1(%L)', photo));
  return photo;
end;
$$;

-- A complete listing with two new photos and some parts changed.
create function pg_temp.item(student uuid, changes jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'title', 'Navy wool blazer', 'type', 'Coat', 'size', 'M', 'size_is_estimate', false,
    'measurements', '{}'::jsonb, 'color', 'Blue', 'material', 'Wool', 'brand', null,
    'description', 'Single-breasted blazer. Fully lined.', 'condition', 'Like new',
    'swap', '{"kinds": ["Coats", "Knits"], "sizes": ["M"], "wish": "A warm coat"}'::jsonb,
    'is_mine_and_genuine', true
  ) || case when changes ? 'photos' then '{}' else jsonb_build_object('photos', jsonb_build_array(
    jsonb_build_object('id', pg_temp.photo(student), 'part', 'front'),
    jsonb_build_object('id', pg_temp.photo(student), 'part', 'back')
  )) end || changes;
$$;

create function pg_temp.publish(student uuid, item jsonb, key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(student, format('api.publish_item_v1(%L, %L::jsonb)', key, item)) $$;

-- Each answer of Stripe is newer than the one before. A clock can show the same moment twice.
create temporary sequence moments;
create function pg_temp.moment() returns timestamptz
language sql as $$ select now() + nextval('moments') * interval '1 millisecond' $$;

-- What Stripe says about a seller, and about a payment.
create function pg_temp.seller_is(student uuid, facts jsonb default '{}', after interval default '0') returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_payout_account_v1(%L, %L, %L)', 'acct_' || left(right(student::text, 2), 2),
    '{"transfers": "active", "payouts": "active", "waits_for_student": false, "waits_for_stripe": false, "is_closed": false, "deadline": null, "asks": []}'::jsonb || facts,
    pg_temp.moment() + after));
$$;
create function pg_temp.stripe_says(intent text, status text, more jsonb default '{}') returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_payment_v1(%L, %L, %L)', intent, jsonb_build_object('status', status,
    'captured_cents', 0, 'capture_before', now() + interval '7 days', 'cost_cents', null) || more, pg_temp.moment()));
$$;
create function pg_temp.sell(cents bigint, more jsonb default '{}') returns jsonb
language sql as $$ select pg_temp.item(pg_temp.maya(), jsonb_build_object('swap', null, 'sell', jsonb_build_object('cents', cents)) || more) $$;
create function pg_temp.buy(item text, cents bigint, key uuid default gen_random_uuid(), who uuid default pg_temp.noor()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.offer_to_buy_v1(%L, %L, %s, %L)', key, item, cents, 'I need it on Friday.')) $$;
create function pg_temp.accept(offer text) returns jsonb
language sql as $$ select pg_temp.ask(pg_temp.maya(), format('api.answer_offer_v1(%L, true)', offer)) $$;
-- A new listing that Noor bought until this point: offered, accepted, held.
create function pg_temp.deal(until_step text, intent text default 'pi_x') returns text
language plpgsql as $$
declare
  item text := pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)) ->> 'id';
  offer text;
  exchange text;
  payment jsonb;
begin
  offer := pg_temp.buy(item, 4280) ->> 'id';
  if until_step = 'offered' then return offer; end if;
  exchange := pg_temp.accept(offer) ->> 'exchange_id';
  if until_step = 'accepted' then return exchange; end if;
  payment := pg_temp.server(format('api.begin_payment_v1(%L, %L, 4280)', pg_temp.noor(), exchange));
  perform pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', payment ->> 'id', intent));
  if until_step = 'begun' then return exchange; end if;
  perform pg_temp.stripe_says(intent, 'requires_capture');
  return exchange;
end;
$$;
create function pg_temp.payment(exchange text) returns jsonb
language sql as $$ select pg_temp.ask(pg_temp.noor(), format('api.exchange_v1(%L)', exchange)) -> 'payment' $$;
create function pg_temp.state(exchange text) returns text
language sql as $$
  select deal.state || ' ' || (select state from app.payments where exchange_id = deal.id order by created_at desc limit 1)
  from app.exchanges deal where id = exchange::uuid;
$$;
create function pg_temp.jobs(job text) returns bigint language sql as $$ select count(*) from app.jobs where kind = job $$;
-- Words of the alerts of a student, newest last.
create function pg_temp.alerts(student uuid) returns text[]
language sql as $$ select coalesce(array_agg(kind order by created_at, id), '{}') from app.notices where student_id = student $$;

select * from no_plan();

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true);
insert into app.campus_places (id, campus_id, name, note, area, position) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Library', '', 'Center', 1);
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 3) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001', 'A', 'B', name, name || '.wears', now()
from (values (1, 'maya'), (2, 'noor'), (3, 'priya')) as person (n, name);
insert into app.payout_accounts (student_id, stripe_account_id) values (pg_temp.maya(), 'acct_01');


update app.feature_flags set is_on = true where name = 'paid_deals';
insert into app.reserve_rule (floor_cents) values (1000);
select app.post_entry('company_money', 'test', '[{"account": "stripe_balance", "cents": 50000}, {"account": "company_paid_in", "cents": -50000}]');
update app.limits set most = 1000000 where name like 'month_cents%';
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1"}');
create temporary table about (name text primary key, id text) on commit drop;
create function pg_temp.the(what text) returns text language sql as $$ select id from about where name = what $$;

-- A finished sale of $38.00. The card money arrives `arrives` after now, and the handoff was `ago`.
create function pg_temp.sold(intent text, ago interval default '25 hours', arrives interval default '-1 hour') returns text
language plpgsql as $$
declare
  exchange text := pg_temp.deal('held', intent);
begin
  perform pg_temp.stripe_says(intent, 'succeeded', jsonb_build_object('captured_cents', 4280, 'cost_cents', 154,
    'charge', 'ch_' || right(intent, 1), 'available_on', now() + arrives));
  update app.exchanges set ended_at = now() - ago where id = exchange::uuid;
  return exchange;
end;
$$;
create function pg_temp.plan() returns jsonb language sql as $$ select pg_temp.server('api.plan_work_v1()') $$;
create function pg_temp.transfer(exchange text) returns app.transfers
language sql as $$
  select transfer from app.transfers transfer join app.payments payment on payment.id = transfer.payment_id
  where payment.exchange_id = exchange::uuid;
$$;
-- Plans the work and answers like Stripe: the transfer was made.
create function pg_temp.send(exchange text) returns jsonb
language plpgsql as $$
begin
  perform pg_temp.plan();
  return pg_temp.server(format('api.transfer_sent_v1(%L, %L)', (pg_temp.transfer(exchange)).id, 'tr_' || left(exchange, 8)));
end;
$$;
create function pg_temp.money(student uuid default pg_temp.maya()) returns jsonb
language sql as $$ select pg_temp.ask(student, 'api.my_money_v1()') $$;
create function pg_temp.sums() returns text
language sql as $$ select concat_ws(' ', money ->> 'ready_cents', money ->> 'soon_cents') from pg_temp.money() as money $$;
create function pg_temp.line(exchange text, student uuid default pg_temp.maya()) returns jsonb
language sql as $$
  select line from jsonb_array_elements(pg_temp.money(student) -> 'lines') as line where line ->> 'exchange_id' = exchange;
$$;
create function pg_temp.withdraw(cents bigint, key uuid default gen_random_uuid(), cost bigint default 200, who uuid default pg_temp.maya()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.request_withdrawal_v1(%L, %s, %s)', key, cents, cost)) $$;
create function pg_temp.bank_says(withdrawal text, status text, more jsonb default '{}') returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_withdrawal_v1(%L, %L, %L)', withdrawal,
    jsonb_build_object('stripe_id', 'po_' || left(withdrawal, 8), 'status', status, 'arrives_on', now() + interval '2 days', 'why', null) || more,
    pg_temp.moment()));
$$;
create function pg_temp.owed(kind text) returns bigint language sql as $$ select -app.balance_of(kind, pg_temp.maya()) $$;

-- From the handoff to the seller ---------------------------------------------------------------------------

select is(pg_temp.money() - 'lines', '{"ready_cents": 0, "soon_cents": 0, "holds_cents": 0, "cost_cents": 200, "debt_cents": 0, "setup": "ready", "stop": null, "withdrawal_id": null}', 'nothing was sold: everything is zero, and the cost is shown');
insert into about values ('fresh', pg_temp.sold('pi_1', '23 hours'));
select pg_temp.plan();
select is((pg_temp.transfer(pg_temp.the('fresh'))).id, null, 'before the report time ends, nothing is sent');
select is(pg_temp.sums(), '0 3800', 'the seller sees that it comes');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'state', 'soon', 'not ready yet');
select is((pg_temp.line(pg_temp.the('fresh')) ->> 'cents')::int, 3800, 'the full price of the item');
select is((pg_temp.line(pg_temp.the('fresh')) ->> 'report_until')::timestamptz, now() + interval '1 hour', 'and until when a problem can be reported');
select is(pg_temp.line(pg_temp.the('fresh'), pg_temp.noor()) - array['id', 'title', 'photo', 'name', 'number', 'exchange_id', 'began_at', 'confirmed_at', 'report_until', 'ready_at', 'case_id'],
  '{"kind": "bought", "state": "paid", "cents": -4280, "part": null, "dispute": null}', 'the buyer sees what was charged');
select is(jsonb_array_length(pg_temp.money(pg_temp.priya()) -> 'lines'), 0, 'nobody else sees this payment');
select is(pg_temp.ask(null, 'api.my_money_v1()'), '"42501"', 'a guest sees no money');

update app.exchanges set ended_at = now() - interval '25 hours' where id = pg_temp.the('fresh')::uuid;
insert into about select 'case', pg_temp.ask(pg_temp.noor(), format('api.problem_v1(gen_random_uuid(), %L, ''damaged'', ''A hole.'')', pg_temp.the('fresh'))) ->> 'id';
select pg_temp.plan();
select is((pg_temp.transfer(pg_temp.the('fresh'))).id, null, 'an open report stops the payment');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'state', 'review', 'the seller reads why');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'case_id', pg_temp.the('case'), 'and can open the report');
update app.cases set reason = 'unsafe' where id = pg_temp.the('case')::uuid;
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'state', 'soon', '"I do not feel safe" stays a secret, also here');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'case_id', null, 'without a link to it');
insert into about values ('other', pg_temp.sold('pi_2'));
select pg_temp.plan();
select isnt((pg_temp.transfer(pg_temp.the('other'))).id, null, 'the other payments of this seller are not affected');
select app.decide(number, false, 'No damage.') from app.cases where id = pg_temp.the('case')::uuid;

select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1", "transfers": "pending"}');
select pg_temp.plan();
select is((pg_temp.transfer(pg_temp.the('fresh'))).id, null, 'Stripe paused the seller: the money waits with us');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'state', 'paused', 'and the seller reads it');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1"}');
select pg_temp.plan();
select pg_temp.plan();
select is((select count(*) from app.transfers), 2::bigint, 'ready again: it is sent, and planned only once');
select is(pg_temp.jobs('send_money'), 2::bigint, 'one job for each transfer');
select is(pg_temp.server(format('api.transfer_to_send_v1(%L)', (pg_temp.transfer(pg_temp.the('fresh'))).id)) - 'id',
  jsonb_build_object('state', 'waiting', 'cents', 3800, 'account', 'acct_01', 'charge', 'ch_1', 'exchange_id', pg_temp.the('fresh'), 'refusals', 0),
  'our server knows whom to pay, how much, and from which payment');
select is(pg_temp.sums(), '0 7600', 'nothing is ready before Stripe answered');
select is(pg_temp.send(pg_temp.the('fresh')), '"sent"', 'Stripe made the transfer');
select is(pg_temp.send(pg_temp.the('fresh')), '"sent"', 'the same answer twice');
select is(pg_temp.sums(), '3800 3800', 'is booked once');
select is(pg_temp.line(pg_temp.the('fresh')) ->> 'state', 'ready', 'the seller can withdraw it');
select is(pg_temp.owed('student_payable') || ' ' || pg_temp.owed('student_available') || ' ' || app.balance_of('seller_balances'), '3800 3800 3800', 'the money left our balance');
select is(pg_temp.ask(pg_temp.maya(), format('api.transfer_sent_v1(gen_random_uuid(), %L)', 'tr_x')), '"42501"', 'a student cannot say that money was sent');

insert into about values ('early', pg_temp.sold('pi_3', '25 hours', '30 hours'));
select pg_temp.send(pg_temp.the('early'));
select is(pg_temp.line(pg_temp.the('early')) ->> 'state', 'soon', 'sent, but the card money is not here yet');
select is((pg_temp.line(pg_temp.the('early')) ->> 'ready_at')::timestamptz, now() + interval '30 hours', 'the seller sees the day');
select is(pg_temp.sums(), '3800 7600', 'it cannot be withdrawn yet');
update app.transfers set ready_at = now() where id = (pg_temp.transfer(pg_temp.the('early'))).id;
select is(pg_temp.sums(), '7600 3800', 'then it can');

-- Asking for a withdrawal ------------------------------------------------------------------------------------

select is(pg_temp.withdraw(3800, cost => 100), '"cost_changed"', 'the student agrees to the cost that is true now');
select is(pg_temp.withdraw(7601), '"not_enough_ready"', 'never more than what is ready');
select is(pg_temp.withdraw(200), '"amount_too_small"', 'never an amount that the cost eats');
select is(pg_temp.withdraw(-500), '"amount_too_small"', 'never below zero');
select is(pg_temp.withdraw(3800, who => pg_temp.noor()), '"withdrawals_paused"', 'not without a setup at Stripe');
select is(pg_temp.ask(null, 'api.request_withdrawal_v1(gen_random_uuid(), 500, 200)'), '"42501"', 'not as a guest');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1", "payouts": "pending"}');
select is(pg_temp.withdraw(3800), '"withdrawals_paused"', 'not while Stripe stopped the payouts');
select is(pg_temp.money() ->> 'stop', 'withdrawals_paused', 'and the app can say it before the first tap');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1"}');
update app.students set paused_why = 'We check something.' where id = pg_temp.maya();
select is(pg_temp.withdraw(3800), '"account_paused"', 'not while our team checks the account');
update app.students set paused_why = null where id = pg_temp.maya();
update app.payout_accounts set seen_at = now() - interval '11 minutes';
select is(pg_temp.withdraw(3800), '"earnings_old"', 'our server asks Stripe first');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_2"}');
select is(pg_temp.withdraw(3800), '"bank_new"', 'a new bank account waits, so a thief gets nothing');
select is(pg_temp.money() ->> 'stop', 'bank_new', 'the page of the payments knows it too');
select is((pg_temp.alerts(pg_temp.maya()))[cardinality(pg_temp.alerts(pg_temp.maya()))], 'bank_changed', 'and the student is told');
update app.payout_accounts set bank_since = now() - interval '73 hours';
update app.price_rules set fixed_cents = 0, percent_hundredths = 0 where kind = 'withdrawal';
select is(pg_temp.withdraw(3800, cost => 0) ? 'id', true, 'a withdrawal without a cost is possible too');
select is((select count(*) from app.costs_taken), 0::bigint, 'and takes nothing');
select pg_temp.bank_says((select id::text from app.withdrawals), 'refused', '{"stripe_id": null, "why": "no_bank"}');
update app.price_rules set fixed_cents = 200 where kind = 'withdrawal';

select is(pg_temp.sums(), '7600 3800', 'Stripe refused it at once: everything is back');
insert into about values ('first', pg_temp.withdraw(5000, 'd0000000-0000-4000-8000-000000000001') ->> 'id');
select is(pg_temp.withdraw(5000, 'd0000000-0000-4000-8000-000000000001') ->> 'id', pg_temp.the('first'), 'the same tap twice is one withdrawal');
select is(pg_temp.withdraw(1000), '"withdrawal_open"', 'one at a time');
select is(pg_temp.money() ->> 'stop', 'withdrawal_open', 'this is a reason too');
select is(pg_temp.sums(), '2600 3800', 'the amount is gone from the earnings at once');
select is(pg_temp.money() ->> 'withdrawal_id', pg_temp.the('first'), 'the app can show it');
select is(pg_temp.jobs('send_withdrawal'), 2::bigint, 'the worker sends it');
select is(pg_temp.server(format('api.withdrawal_to_send_v1(%L)', pg_temp.the('first'))) #- '{costs,0,id}',
  jsonb_build_object('id', pg_temp.the('first'), 'state', 'waiting', 'stripe_id', null, 'bank_cents', 4800, 'account', 'acct_01', 'refusals', 0,
    'costs', jsonb_build_array(jsonb_build_object('transfer', 'tr_' || left(pg_temp.the('fresh'), 8), 'cents', 200, 'stripe_id', null))),
  'the bank gets the amount without the cost, and the cost comes from the oldest transfer');
select is(pg_temp.ask(pg_temp.maya(), format('api.leave_v1(%L)', pg_temp.maya())), '"42501"', 'the phone cannot delete an account by itself');

-- On its way, paid, returned -----------------------------------------------------------------------------------

select is(pg_temp.bank_says(pg_temp.the('first'), 'pending'), '"sent"', 'Stripe sent it');
select is(pg_temp.server(format('api.cost_taken_v1(%L, %L)', (select id from app.costs_taken where withdrawal_id = pg_temp.the('first')::uuid), 'trr_1')), '"saved"', 'the cost was taken');
create function pg_temp.withdrawal(which text) returns jsonb
language sql as $$ select line from jsonb_array_elements(pg_temp.money() -> 'lines') as line where line ->> 'id' = pg_temp.the(which) $$;
select is(pg_temp.withdrawal('first') - array['id', 'began_at', 'sent_at', 'arrives_on', 'ended_at'],
  '{"kind": "withdrawal", "state": "sending", "cents": -5000, "cost_cents": 200, "bank_cents": 4800, "why": null}', 'the student sees it on its way');
select is(pg_temp.bank_says(pg_temp.the('first'), 'paid'), '"paid"', 'the bank has it');
select is((pg_temp.alerts(pg_temp.maya()))[cardinality(pg_temp.alerts(pg_temp.maya()))], 'withdrawal_paid', 'the student is told');
select is(pg_temp.sums(), '2600 3800', 'the sums stay');
select is(pg_temp.bank_says(pg_temp.the('first'), 'failed', '{"why": "account_closed"}'), '"returned"', 'some days later, the bank can still send it back');
select is(pg_temp.bank_says(pg_temp.the('first'), 'failed', '{"why": "account_closed"}'), '"returned"', 'told twice');
select is((select -app.balance_of('student_available', pg_temp.maya())), 7600::bigint, 'the amount and the cost are the student''s again, once');
select is(pg_temp.sums(), '7400 4000', 'the cost must first go back to the balance of the student');
select is(pg_temp.withdrawal('first') ->> 'why', 'account_closed', 'the student reads the reason');
select is((pg_temp.alerts(pg_temp.maya()))[cardinality(pg_temp.alerts(pg_temp.maya()))], 'withdrawal_returned', 'and is told');
insert into about select 'cost back', id::text from app.transfers where withdrawal_id is not null;
select is(pg_temp.server(format('api.transfer_to_send_v1(%L)', pg_temp.the('cost back'))) - array['id', 'refusals'],
  '{"state": "waiting", "cents": 200, "account": "acct_01", "charge": null, "exchange_id": null}', 'the cost is sent back, from our own money');
select pg_temp.server(format('api.transfer_sent_v1(%L, %L)', pg_temp.the('cost back'), 'tr_back'));
select is(pg_temp.sums(), '7600 3800', 'now everything is ready again');
select is(pg_temp.withdraw(5000), '"bank_refused"', 'the same bank account is not tried again');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_3"}');
update app.payout_accounts set bank_since = now() - interval '73 hours';
insert into about values ('second', pg_temp.withdraw(7600) ->> 'id');
select is((select jsonb_agg(amount_cents order by amount_cents) from app.costs_taken where withdrawal_id = pg_temp.the('second')::uuid), '[200]', 'one cost');
select is(pg_temp.server(format('api.stripe_refused_v1(''withdrawal'', %L)', pg_temp.the('second'))), '1', 'after a clear "no", the next try has a new number');
select pg_temp.bank_says(pg_temp.the('second'), 'in_transit');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.maya())), '"money_inside"', 'nobody leaves while money is on its way');

-- An answer that is older than the last one changes nothing.
select is(pg_temp.server(format('api.update_withdrawal_v1(%L, %L, %L)', pg_temp.the('second'), '{"stripe_id": "po_x", "status": "failed", "why": "x"}', now() - interval '1 day')), '"sent"', 'an old answer changes nothing');
update app.withdrawals set seen_at = now() - interval '7 hours' where id = pg_temp.the('second')::uuid;
select pg_temp.plan();
select is(pg_temp.jobs('read_withdrawal'), 1::bigint, 'we ask Stripe about it every 6 hours');
select is(pg_temp.server(format('api.withdrawal_at_stripe_v1(%L)', pg_temp.the('second'))), jsonb_build_object('account', 'acct_01', 'stripe_id', 'po_' || left(pg_temp.the('second'), 8)), 'with its number');
select pg_temp.bank_says(pg_temp.the('second'), 'paid');
update app.withdrawals set seen_at = now() - interval '25 hours' where id = pg_temp.the('second')::uuid;
select pg_temp.plan();
select is(pg_temp.jobs('read_withdrawal'), 2::bigint, 'and after "paid" once a day, because a bank can still say no');
update app.withdrawals set ended_at = now() - interval '11 days' where id = pg_temp.the('second')::uuid;
update app.withdrawals set seen_at = now() - interval '26 hours' where id = pg_temp.the('second')::uuid;
select pg_temp.plan();
select is(pg_temp.jobs('read_withdrawal'), 2::bigint, 'after 10 days we stop asking');

-- A cost that one transfer cannot pay alone is taken from two.
insert into about values ('fourth', pg_temp.sold('pi_4'));
select pg_temp.send(pg_temp.the('fourth'));
select pg_temp.send(pg_temp.the('other'));
update app.transfers set back_cents = amount_cents - 50 where payment_id is not null and id <> (pg_temp.transfer(pg_temp.the('fourth'))).id;
insert into about values ('third', pg_temp.withdraw(7600) ->> 'id');
select is((select sum(amount_cents) || ' ' || (count(*) > 1) from app.costs_taken where withdrawal_id = pg_temp.the('third')::uuid), '200 true', 'never more than what is left of a transfer');

-- Money that nobody withdraws --------------------------------------------------------------------------------

select pg_temp.bank_says(pg_temp.the('third'), 'refused', '{"stripe_id": null, "why": "no_bank"}');
select pg_temp.server('api.daily_v1()');
select is('money_waiting' = any (pg_temp.alerts(pg_temp.maya())), false, 'new money needs no reminder');
update app.transfers set sent_at = now() - interval '6 months 1 day' where payment_id is not null;
select pg_temp.server('api.daily_v1()');
select pg_temp.server('api.daily_v1()');
select is((select count(*) from unnest(pg_temp.alerts(pg_temp.maya())) as kind where kind = 'money_waiting'), 1::bigint, 'after 6 months one reminder');
update app.transfers set sent_at = now() - interval '11 months 1 day' where payment_id is not null;
select pg_temp.server('api.daily_v1()');
select is((select count(*) from unnest(pg_temp.alerts(pg_temp.maya())) as kind where kind = 'money_waiting'), 2::bigint, 'after 11 months another one');
select is((select count(*) from app.old_money()), 0::bigint, 'our team has nothing to do yet');
update app.transfers set sent_at = now() - interval '19 months' where payment_id is not null;
update app.transfers set sent_at = now() - interval '1 month' where id in ((pg_temp.transfer(pg_temp.the('fourth'))).id, (pg_temp.transfer(pg_temp.the('other'))).id);
select is((select count(*) from app.old_money()), 0::bigint, 'the oldest money was withdrawn first, so what is left is new');
update app.transfers set sent_at = now() - interval '19 months' where payment_id is not null;
select is((select cents from app.old_money()), 7600::bigint, 'after 18 months a person must act, because Stripe keeps money for at most 2 years');
select pg_temp.plan();
select pg_temp.plan();
select is(pg_temp.jobs('daily'), 1::bigint, 'the daily work is planned once a day');

-- The card holds of a buyer ------------------------------------------------------------------------------------

insert into about values ('held', pg_temp.deal('held', 'pi_5'));
select is(pg_temp.money(pg_temp.noor()) ->> 'holds_cents', '4280', 'the buyer sees what the bank holds');
select is(pg_temp.line(pg_temp.the('held'), pg_temp.noor()) ->> 'state', 'held', 'as a hold, and not as a payment');
select is(pg_temp.line(pg_temp.the('held')), null, 'the seller has nothing yet');
select is(jsonb_array_length(pg_temp.ask(pg_temp.maya(), 'api.my_data_v1()') -> 'withdrawals'), 4, 'the copy of my data has my withdrawals');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'after everything, the ledger adds up');
select is(app.balance_of('seller_balances'), -app.balance_of('student_available', pg_temp.maya()), 'and what the sellers have is what we say they have');

select * from finish();
rollback;
