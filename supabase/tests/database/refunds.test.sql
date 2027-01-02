-- Money that goes back: a refund, a dispute at a bank, what a seller then owes, and the daily comparison with Stripe.
-- Rules: docs/engineering/payment-recovery.md. The prices are the made-up ones of seed.sql.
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
  select line from jsonb_array_elements(pg_temp.money(student) -> 'lines') as line
  where line ->> 'exchange_id' = exchange and line ->> 'kind' in ('sold', 'bought');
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


-- Runs something as the owner of the database, like a person of our team. Returns its answer, or the error.
create function pg_temp.team(statement text) returns text
language plpgsql as $$
declare
  answer text;
begin
  execute 'select (' || statement || ')::text' into answer;
  return answer;
exception when others then
  return case when sqlstate = 'P0001' then sqlerrm else sqlstate || ' ' || sqlerrm end;
end;
$$;
create function pg_temp.number(exchange text) returns bigint language sql as $$ select number from app.exchanges where id = exchange::uuid $$;
create function pg_temp.refund(exchange text, item bigint, fee bigint) returns text
language sql as $$
  select pg_temp.team(format('app.refund(%s, %s, %s, %L)', pg_temp.number(exchange), item, fee, 'The lining was torn.'));
$$;
create function pg_temp.refund_says(refund text, status text, why text default null) returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_refund_v1(%L, %L)', jsonb_build_object(
    'stripe_id', 're_' || left(refund, 8), 'refund', refund, 'status', status, 'why', why), pg_temp.moment()));
$$;
create function pg_temp.dispute(intent text, status text, taken bigint, fee bigint default 1500, id text default 'dp_1') returns jsonb
language sql as $$
  select pg_temp.server(format('api.update_dispute_v1(%L, %L)', jsonb_build_object('stripe_id', id, 'intent', intent,
    'status', status, 'reason', 'product_not_received', 'taken_cents', taken, 'fee_cents', fee, 'answer_by', now() + interval '9 days'),
    pg_temp.moment()));
$$;
-- Every book of a student and of the company that matters here, in one line.
create function pg_temp.books() returns text language sql as $$
  select format('payable %s, available %s, debt %s, disputed %s', pg_temp.owed('student_payable'), pg_temp.owed('student_available'),
    -pg_temp.owed('student_debt'), app.balance_of('disputed'));
$$;
create function pg_temp.lines(what text, student uuid default pg_temp.maya()) returns jsonb
language sql as $$
  select coalesce(jsonb_agg(line), '[]') from jsonb_array_elements(pg_temp.money(student) -> 'lines') as line where line ->> 'kind' = what;
$$;
create function pg_temp.last_alert(student uuid) returns text
language sql as $$ select (pg_temp.alerts(student))[cardinality(pg_temp.alerts(student))] $$;
create function pg_temp.task(what text) returns bigint language sql as $$ select count(*) from app.needs_person() as task where task.what = $1 $$;
-- Money that is ready in the seller's balance.
create function pg_temp.ready(intent text) returns text
language plpgsql as $$
declare
  exchange text := pg_temp.sold(intent);
begin
  perform pg_temp.send(exchange);
  return exchange;
end;
$$;

-- Before the seller was paid --------------------------------------------------------------------------------------

insert into about values ('early', pg_temp.sold('pi_1', '2 hours'));
select is(pg_temp.ask(pg_temp.maya(), format('app.refund(%s, 3800, 480, %L)', pg_temp.number(pg_temp.the('early')), 'x')), '"42501"', 'a student cannot give money back with our functions');
select is(pg_temp.refund(pg_temp.the('early'), 3801, 480), 'refund_too_large', 'never more than the item cost');
select is(pg_temp.refund(pg_temp.the('early'), 3800, 481), 'refund_too_large', 'never more than the fee was');
select is(pg_temp.refund(pg_temp.the('early'), 0, 0), 'refund_too_large', 'and never nothing');
select is(pg_temp.refund(pg_temp.the('early'), -100, 480), 'refund_too_large', 'nor below zero');
insert into about values ('back', pg_temp.refund(pg_temp.the('early'), 3800, 480));
select is(pg_temp.books(), 'payable 0, available 0, debt 0, disputed 0', 'the seller''s part never left us, so nobody owes anything');
select is(app.balance_of('stripe_balance'), 50000 - 154::bigint, 'the card fee of Stripe stays a cost of the company');
select is(app.balance_of('company_fees'), 0::bigint, 'our fee goes back too');
select is(pg_temp.last_alert(pg_temp.noor()), 'refund_started', 'the buyer is told');
select is(pg_temp.last_alert(pg_temp.maya()), 'part_taken', 'and the seller');
select is(pg_temp.server(format('api.refund_to_send_v1(%L)', pg_temp.the('back'))),
  jsonb_build_object('id', pg_temp.the('back'), 'state', 'waiting', 'stripe_id', null, 'intent', 'pi_1', 'cents', 4280, 'refusals', 0),
  'our server knows what to send');
select is(pg_temp.refund(pg_temp.the('early'), 100, 0), 'refund_just_made', 'a second click of our team is not a second refund');
update app.refunds set created_at = now() - interval '11 minutes';
select is(pg_temp.refund(pg_temp.the('early'), 1, 0), 'refund_too_large', 'and later nothing is left to refund');
update app.exchanges set ended_at = now() - interval '25 hours' where id = pg_temp.the('early')::uuid;
select pg_temp.plan();
select is((pg_temp.transfer(pg_temp.the('early'))).id, null, 'the seller gets nothing for it later');
select is(pg_temp.line(pg_temp.the('early')) ->> 'state', 'returned', 'the seller sees what happened to the sale');
select is(pg_temp.lines('refund', pg_temp.noor()) #>> '{0,state}', 'sending', 'the buyer sees the refund on its way');
select is((pg_temp.lines('refund', pg_temp.noor()) #>> '{0,cents}')::int, 4280, 'with the whole amount');
select is(pg_temp.lines('refund', pg_temp.noor()) #>> '{0,words}', 'The lining was torn.', 'and the reason');
select is(pg_temp.refund_says(pg_temp.the('back'), 'pending'), '"sent"', 'Stripe is sending it');
select is(pg_temp.refund_says(pg_temp.the('back'), 'succeeded'), '"done"', 'and sent it');
select is(pg_temp.refund_says(pg_temp.the('back'), 'succeeded'), '"done"', 'the same answer again changes nothing');
select is(pg_temp.server(format('api.update_refund_v1(%L, now())', '{"stripe_id": "re_unknown", "refund": null, "status": "pending", "why": null}')), '"refund_unknown"', 'a refund that nobody made with our functions becomes work for a person');

-- A part, before and after the transfer -----------------------------------------------------------------------------

insert into about values ('part', pg_temp.sold('pi_2'));
select is(length(pg_temp.refund(pg_temp.the('part'), 1000, 0)), 36, 'a part of the price goes back');
select pg_temp.send(pg_temp.the('part'));
select is((pg_temp.transfer(pg_temp.the('part'))).amount_cents, 2800::bigint, 'only the rest is sent to the seller');
select is(pg_temp.books(), 'payable 0, available 2800, debt 0, disputed 0', 'and it is theirs');
update app.refunds set created_at = now() - interval '11 minutes';
select is(length(pg_temp.refund(pg_temp.the('part'), 500, 100)), 36, 'after the transfer, another part');
select is(pg_temp.books(), 'payable 0, available 2300, debt 0, disputed 0', 'it is taken from the earnings at once, so nobody can withdraw it meanwhile');
insert into about select 'taken', id from app.transfer_backs;
select is(pg_temp.server(format('api.back_to_take_v1(%L)', pg_temp.the('taken'))),
  jsonb_build_object('id', pg_temp.the('taken'), 'transfer', 'tr_' || left(pg_temp.the('part'), 8), 'cents', 500, 'stripe_id', null, 'refusals', 0),
  'our server knows from which transfer');
select is(pg_temp.server(format('api.expected_v1(%L)', 'acct_01')), '2800', 'until Stripe did it, the money is still there');
select is(pg_temp.server(format('api.back_taken_v1(%L, %L)', pg_temp.the('taken'), 'trr_1')), '"saved"', 'Stripe took it back');
select is(pg_temp.server(format('api.expected_v1(%L)', 'acct_01')), '2300', 'then it is gone there too');
select is(pg_temp.server(format('api.stripe_refused_v1(%L, %L)', 'refund', (select max(id::text) from app.refunds where state = 'waiting'))), '1', 'after a clear no, the next try has a new key');

-- After the seller withdrew ----------------------------------------------------------------------------------------------

insert into about values ('gone', pg_temp.ready('pi_3'));
select is(pg_temp.sums(), '6100 0', 'two sales are ready');
insert into about values ('away', pg_temp.withdraw(5100) ->> 'id');
select pg_temp.bank_says(pg_temp.the('away'), 'paid');
insert into about values ('late', pg_temp.refund(pg_temp.the('gone'), 3800, 480));
select is(pg_temp.books(), 'payable 0, available 0, debt 2800, disputed 0', 'the buyer gets everything now. What the seller does not have any more is open');
select is(pg_temp.money() ->> 'debt_cents', '2800', 'the seller sees it');
select is(pg_temp.lines('back') -> 0 #- '{id}' #- '{began_at}' #- '{photo}' #- '{number}' #- '{exchange_id}',
  '{"kind": "back", "state": "open", "cents": -3800, "open_cents": 2800, "title": "Navy wool blazer", "name": "noor", "why": "refund", "words": "The lining was torn."}',
  'with the sale, the reason, and how much is open');
select is(pg_temp.money() ->> 'stop', 'debt_open', 'and withdrawals wait');
select is(pg_temp.withdraw(500), '"debt_open"', 'also at the door');
insert into about values ('next', pg_temp.sold('pi_4'));
select pg_temp.send(pg_temp.the('next'));
select is((pg_temp.transfer(pg_temp.the('next'))).amount_cents, 1000::bigint, 'new earnings pay it first');
select is(pg_temp.books(), 'payable 0, available 1000, debt 0, disputed 0', 'then nothing is open');
select is(pg_temp.lines('back') #>> '{0,state}', 'done', 'the seller sees it');
select is((select sum(open_cents) from app.taken_parts), 0::numeric, 'in every list');
insert into about values ('same', pg_temp.ready('pi_5'));
select is(pg_temp.sums(), '4800 0', 'the next sale is for the seller again');

-- The money was on its way to the seller when the refund was decided.
insert into about values ('race', pg_temp.sold('pi_6'));
select pg_temp.plan();
insert into about values ('all', pg_temp.withdraw(4800) ->> 'id');
select pg_temp.bank_says(pg_temp.the('all'), 'paid');
select is(length(pg_temp.refund(pg_temp.the('race'), 3800, 480)), 36, 'a refund never waits for a transfer');
select is(pg_temp.books(), 'payable 3800, available 0, debt 3800, disputed 0', 'it is open until the transfer has an answer');
select pg_temp.server(format('api.transfer_sent_v1(%L, %L)', (pg_temp.transfer(pg_temp.the('race'))).id, 'tr_race'));
select pg_temp.plan();
select is(pg_temp.books(), 'payable 0, available 0, debt 0, disputed 0', 'then it is taken back at the next minute');

-- The bank of the buyer returns a refund ------------------------------------------------------------------------------------

select is(pg_temp.refund_says(pg_temp.the('late'), 'succeeded'), '"done"', 'sent');
select is(pg_temp.refund_says(pg_temp.the('late'), 'failed', 'expired_or_canceled_card'), '"returned"', 'the bank sends it back, also after "done"');
select is(-app.balance_of('refund_due', pg_temp.noor()), 4280::bigint, 'it stays the money of the buyer');
select is(pg_temp.last_alert(pg_temp.noor()), 'refund_returned', 'who is told');
select is(pg_temp.task('refund_returned'), 1::bigint, 'and a person of our team must find another way');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.noor())), '"money_inside"', 'nobody leaves without their refund');
select is(pg_temp.team(format('app.refund_settled(%L)', pg_temp.the('late'))), '', 'the team paid it another way');
select is(app.balance_of('refund_due', pg_temp.noor()), 0::bigint, 'nothing is due any more');
select is(pg_temp.task('refund_returned'), 0::bigint, 'and nobody has to do anything');
select is(pg_temp.lines('refund', pg_temp.noor()) @> '[{"state": "settled"}]', true, 'the buyer sees that it is finished');

-- A dispute at a bank -----------------------------------------------------------------------------------------------------------

insert into about values ('bank', pg_temp.sold('pi_7'));
select is(pg_temp.dispute('pi_7', 'needs_response', 4280), '"open"', 'the bank asks');
select is(pg_temp.dispute('pi_7', 'needs_response', 4280), '"open"', 'the same message twice');
select is(pg_temp.books(), 'payable 3800, available 0, debt 0, disputed 4280', 'the bank has the money, and the seller loses nothing yet');
select is(app.balance_of('company_costs'), 7 * 154 + 1500::bigint, 'the fee of the dispute is a cost of the company, once');
select is(pg_temp.last_alert(pg_temp.maya()), 'dispute_new', 'the seller is told');
select is(pg_temp.line(pg_temp.the('bank')) ->> 'state', 'dispute', 'and sees it at the sale');
select is(pg_temp.line(pg_temp.the('bank')) #>> '{dispute,is_answered}', 'false', 'our team did not answer yet');
select pg_temp.plan();
select is((pg_temp.transfer(pg_temp.the('bank'))).id, null, 'this payment waits');
select is(pg_temp.refund(pg_temp.the('bank'), 3800, 480), 'dispute_open', 'no refund now: the buyer would be paid twice');
select is(pg_temp.task('dispute'), 1::bigint, 'a person must answer the bank');
select is(pg_temp.dispute('pi_7', 'under_review', 4280), '"open"', 'we answered');
select is(pg_temp.task('dispute'), 0::bigint, 'then we wait');
select is(pg_temp.line(pg_temp.the('bank')) #>> '{dispute,is_answered}', 'true', 'the seller sees it');
select is(pg_temp.dispute('pi_7', 'won', 4280), '"won"', 'we won');
select is(pg_temp.books(), 'payable 3800, available 0, debt 0, disputed 4280', 'the money is not back yet');
select is(pg_temp.dispute('pi_7', 'won', 0), '"won"', 'now it is');
select is(pg_temp.books(), 'payable 3800, available 0, debt 0, disputed 0', 'and booked');
select is(pg_temp.last_alert(pg_temp.maya()), 'dispute_won', 'the seller hears it');
select pg_temp.send(pg_temp.the('bank'));
select is(pg_temp.sums(), '3800 0', 'and is paid');

select is(pg_temp.dispute('pi_7', 'needs_response', 4280, 1500, 'dp_2'), '"open"', 'a dispute after the seller was paid');
select is(pg_temp.sums(), '0 3800', 'this amount waits, and it still belongs to the seller');
insert into about values ('free', pg_temp.ready('pi_8'));
select is(pg_temp.sums(), '3800 3800', 'other earnings are not affected');
select is(pg_temp.dispute('pi_7', 'lost', 4280, 1500, 'dp_2'), '"lost"', 'the bank decided for the buyer');
select is(pg_temp.books(), 'payable 0, available 3800, debt 0, disputed 0', 'only now the part of the seller is taken');
select is(pg_temp.lines('back') @> '[{"why": "dispute", "cents": -3800, "open_cents": 0}]', true, 'and the seller can read why');
select is(pg_temp.dispute('pi_7', 'lost', 4280, 1500, 'dp_2'), '"lost"', 'the same message twice');
select is(pg_temp.books(), 'payable 0, available 3800, debt 0, disputed 0', 'takes it once');
select is(pg_temp.dispute('pi_8', 'warning_needs_response', 0, 0, 'dp_3'), '"open"', 'a question of a bank takes no money');
select is(pg_temp.sums(), '0 3800', 'the payment waits all the same');
select is(pg_temp.dispute('pi_8', 'warning_closed', 0, 0, 'dp_3'), '"won"', 'and ends without one');
select is(pg_temp.sums(), '3800 0', 'then it is free');
select is(pg_temp.dispute('pi_unknown', 'needs_response', 4280), '"payment_unknown"', 'a payment that we do not know becomes work for a person');
select is(pg_temp.ask(pg_temp.noor(), 'api.update_dispute_v1(''{}'', now())'), '"42501"', 'a student cannot say what a bank decided');

-- A debt and a dispute at the same moment, and a dispute after a refund.
insert into about values ('both', pg_temp.ready('pi_9'));
select is(pg_temp.dispute('pi_9', 'needs_response', 4280, 1500, 'dp_4'), '"open"', 'one sale is disputed');
update app.refunds set created_at = now() - interval '11 minutes';
insert into about values ('half', pg_temp.refund(pg_temp.the('bank'), 0, 480));
select is(pg_temp.the('half'), 'dispute_open', 'a payment that a bank gave back is never refunded too');
insert into about values ('old', pg_temp.ready('pi_a'));
select is(length(pg_temp.refund(pg_temp.the('old'), 1000, 0)), 36, 'a part of another sale goes back');
select is((select count(*) from app.transfer_backs back join app.transfers sent on sent.id = back.transfer_id where sent.payment_id = (select id from app.payments where intent = 'pi_9')),
  0::bigint, 'the disputed money is not used for it');
select is(pg_temp.dispute('pi_a', 'lost', 4280, 1500, 'dp_5'), '"lost"', 'the buyer also asked the bank, and the bank gives everything');
select is((select sum(part_cents) from app.taken_parts where payment_id = (select id from app.payments where intent = 'pi_a')), 3800::numeric, 'the seller never gives back more than the price. The rest is a loss of the company');
select is(pg_temp.dispute('pi_9', 'won', 0, 1500, 'dp_4'), '"won"', 'the other one is won');
select pg_temp.plan();

-- An old debt, and the comparison with Stripe --------------------------------------------------------------------------------------

select pg_temp.withdraw((pg_temp.money() ->> 'ready_cents')::bigint);
update app.refunds set created_at = now() - interval '11 minutes';
select is(length(pg_temp.refund(pg_temp.the('free'), 3800, 480)), 36, 'a refund after a withdrawal');
select is(pg_temp.books(), 'payable 0, available 0, debt 3800, disputed 0', 'is open');
select is(pg_temp.task('old_debt'), 0::bigint, 'new earnings can still pay it');
update app.taken_parts set created_at = now() - interval '121 days' where open_cents > 0;
select is(pg_temp.task('old_debt'), 1::bigint, 'after 120 days a person decides');
select is(pg_temp.team(format('app.close_debt(%L)', 'maya.wears')), '', 'to close it');
select is(pg_temp.books() || ', losses ' || app.balance_of('company_losses'), 'payable 0, available 0, debt 0, disputed 0, losses 3800', 'as a loss of the company');

select is(pg_temp.server(format('api.compared_v1(%L, 100, 100)', 'platform')), '"same"', 'our books and Stripe say the same');
select is(pg_temp.server(format('api.compared_v1(%L, 100, 101)', 'platform')), '"differs"', 'one cent is a difference');
select is(pg_temp.task('difference'), 0::bigint, 'once can be a payment that moves at this moment');
select is(pg_temp.server(format('api.compared_v1(%L, 100, 101)', 'platform')), '"differs"', 'twice');
select is(pg_temp.task('difference'), 1::bigint, 'is work for a person');
select is(pg_temp.server(format('api.compared_v1(%L, 101, 101)', 'platform')), '"same"', 'a person found it');
select is(pg_temp.task('difference'), 0::bigint, 'and it is closed');
update app.jobs set state = 'needs_person' where id = (select max(id) from app.jobs);
select is(pg_temp.task('job'), 1::bigint, 'work that failed ten times is in the same list');

select is(jsonb_array_length(pg_temp.ask(pg_temp.noor(), 'api.my_data_v1()') -> 'refunds') > 2, true, 'the copy of my data has my refunds');
select is(pg_temp.server(format('api.record_stripe_event_v1(%L, %L, %L, now(), false)', 'evt_1', 'refund.failed', 're_1')), 'true', 'a message of Stripe about a refund');
select is(pg_temp.server(format('api.record_stripe_event_v1(%L, %L, %L, now(), false)', 'evt_2', 'charge.dispute.created', 'dp_1')), 'true', 'and about a dispute');
select is((select array_agg(payload order by id) from app.jobs where dedupe in ('evt_1', 'evt_2')),
  array['{"refund": "re_1"}', '{"dispute": "dp_1"}']::jsonb[], 'becomes work');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'after everything, the ledger adds up');
select is(app.balance_of('seller_balances'), -app.balance_of('student_available', pg_temp.maya()), 'and what the sellers have is what we say they have');
select is((select coalesce(sum(open_cents), 0)::bigint from app.taken_parts), app.balance_of('student_debt', pg_temp.maya()), 'and what is open is what the books say');

select * from finish();
rollback;
