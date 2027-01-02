-- Selling: the price, the offer, the card hold, the handoff, and every way in which it can stop.
-- The prices here are the made-up ones of seed.sql: 10% and $1.00.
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
-- Both are there, and Noor checked the item. Maya shows her code, and Noor sends it.
create function pg_temp.code(exchange text) returns text
language plpgsql as $$
begin
  perform pg_temp.ask(pg_temp.noor(), format('api.check_v1(%L)', exchange));
  return pg_temp.ask(pg_temp.maya(), format('api.show_code_v1(%L)', exchange)) ->> 'code';
end;
$$;
create function pg_temp.hand_over(exchange text, code text) returns jsonb
language sql as $$ select pg_temp.server(format('api.begin_handoff_v1(%L, %L, %L)', pg_temp.noor(), exchange, code)) $$;
-- Words of the alerts of a student, newest last.
create function pg_temp.alerts(student uuid) returns text[]
language sql as $$ select coalesce(array_agg(kind order by created_at, id), '{}') from app.notices where student_id = student $$;

create function pg_temp.without(answer jsonb, part text) returns jsonb
language sql as $$ select case when jsonb_typeof(answer) = 'object' then answer - part else answer end $$;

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

-- Nobody can sell before everything is ready -------------------------------------------------------------

select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)), '"payments_closed"', 'while selling is off, no price is saved');
update app.feature_flags set is_on = true where name = 'paid_deals';
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)), '"payments_paused"', 'without a company reserve too');
insert into app.reserve_rule (floor_cents) values (1000);
select app.post_entry('company_money', 'test', '[{"account": "stripe_balance", "cents": 1000}, {"account": "company_paid_in", "cents": -1000}]');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)), '"earnings_first"', 'a seller finishes the earnings setup first');
select pg_temp.seller_is(pg_temp.maya(), '{}', '-20 minutes');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)), '"earnings_old"', 'an old "ready" is not enough: the server asks Stripe again');
select pg_temp.seller_is(pg_temp.maya());

select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(99)), '"price_too_low"', 'a price has a smallest amount');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(10001)), '"price_too_high"', 'a new seller has a limit');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800, '{"sell": {"cents": 38.5}}')), '"item_invalid"', 'a price is whole cents');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800, '{"swap": {"kinds": ["Coats"], "sizes": ["M"], "wish": ""}}')), '"item_invalid"', 'one way for each listing');
select is(pg_temp.without(pg_temp.ask(pg_temp.maya(), 'api.selling_v1()'), 'state'), '{"least_cents": 100, "most_cents": 10000}', 'the app shows the limits before a price is written');
update app.limits set most = 0 where name = 'known_after';
select is(pg_temp.ask(pg_temp.maya(), 'api.selling_v1()') ->> 'most_cents', '20000', 'after some exchanges, the limit is higher');
update app.limits set most = 3 where name = 'known_after';

-- The listing --------------------------------------------------------------------------------------------

create temporary table about (name text primary key, id text) on commit drop;
insert into about values ('coat', pg_temp.publish(pg_temp.maya(), pg_temp.sell(3800)) ->> 'id');
create function pg_temp.the(what text) returns text language sql as $$ select id from about where name = what $$;
create function pg_temp.coat(student uuid) returns jsonb language sql as $$ select pg_temp.ask(student, format('api.item_v1(%L)', pg_temp.the('coat'))) $$;

select is(pg_temp.coat(pg_temp.noor()) -> 'price', '{"item_cents": 3800, "fee_cents": 480, "total_cents": 4280}', 'the buyer sees the full price');
select is(pg_temp.coat(null) -> 'price' ->> 'total_cents', '4280', 'a guest too');
select is(pg_temp.coat(pg_temp.noor()) -> 'ways', '["sell"]', 'the way is "sell"');
select is(pg_temp.ask(pg_temp.noor(), $$api.feed_v2('{"ways": ["sell"]}')$$) #> '{items,0,price,total_cents}', '4280', 'search finds it, with the full price');
select is(pg_temp.ask(null, 'api.feed_v2()') #> '{items,0,price,total_cents}', '4280', 'Home shows the full price');
select pg_temp.seller_is(pg_temp.maya(), '{"waits_for_student": true, "asks": ["bank"]}');
select is(pg_temp.coat(pg_temp.noor()), '"not_found"', 'Stripe asks the seller for something: the listing waits');
select is(pg_temp.coat(pg_temp.maya()) ->> 'state', 'waiting', 'the seller still has it');
select pg_temp.seller_is(pg_temp.maya());
select is(pg_temp.coat(pg_temp.noor()) ->> 'state', 'active', 'the seller answered: everybody sees it again');
select is(
  pg_temp.ask(pg_temp.noor(), format('api.chat_v1(%L)',
    pg_temp.ask(pg_temp.noor(), format('api.open_chat_v1(%L)', pg_temp.the('coat'))) ->> 'id')) #> '{item,price}',
  pg_temp.coat(pg_temp.noor()) -> 'price', 'a chat shows the same full price as the page of the item');
select pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, true)', pg_temp.the('coat')));
select pg_temp.seller_is(pg_temp.maya(), '{"waits_for_student": true}');
select pg_temp.seller_is(pg_temp.maya());
select is(pg_temp.coat(pg_temp.maya()) ->> 'state', 'paused', 'a listing that the seller paused stays paused');
select pg_temp.ask(pg_temp.maya(), format('api.pause_item_v1(%L, false)', pg_temp.the('coat')));

-- The offer ------------------------------------------------------------------------------------------------

select is(pg_temp.buy(pg_temp.the('coat'), 4279), '"price_changed"', 'the buyer agrees to the total that is true now');
select is(pg_temp.buy(pg_temp.the('coat'), 4280, who => pg_temp.maya()), '"own_item"', 'nobody buys the own item');
select is(pg_temp.ask(null, format('api.offer_to_buy_v1(gen_random_uuid(), %L, 4280, '''')', pg_temp.the('coat'))), '"42501"', 'a guest cannot buy');
insert into about values ('offer', pg_temp.buy(pg_temp.the('coat'), 4280, 'd0000000-0000-4000-8000-000000000001') ->> 'id');
select is(pg_temp.buy(pg_temp.the('coat'), 4280, 'd0000000-0000-4000-8000-000000000001') ->> 'id', pg_temp.the('offer'), 'the same tap twice is one offer');
select is(pg_temp.ask(pg_temp.maya(), format('api.offer_v1(%L)', pg_temp.the('offer'))) -> 'price',
  '{"item_cents": 3800, "fee_cents": 480, "total_cents": 4280}', 'the seller sees what the buyer pays and what she gets');
select is((select count(*) from app.payments), 0::bigint, 'nothing is paid while the seller thinks');
-- The price rule changes. What both agreed stays.
update app.price_rules set percent_hundredths = 2000 where kind = 'purchase';
select is(pg_temp.ask(pg_temp.noor(), format('api.offer_v1(%L)', pg_temp.the('offer'))) #>> '{price,total_cents}', '4280', 'an offer keeps its price');
update app.price_rules set percent_hundredths = 1000 where kind = 'purchase';
select is(pg_temp.ask(pg_temp.priya(), format('api.offer_v1(%L)', pg_temp.the('offer'))), '"not_found"', 'nobody else sees the offer');

select pg_temp.seller_is(pg_temp.maya(), '{"waits_for_student": true}');
select is(pg_temp.accept(pg_temp.the('offer')), '"earnings_first"', 'a seller who is not ready cannot accept');
select pg_temp.seller_is(pg_temp.maya());
update app.feature_flags set is_on = false where name = 'paid_deals';
select is(pg_temp.accept(pg_temp.the('offer')), '"payments_closed"', 'the switch also stops a "yes"');
update app.feature_flags set is_on = true where name = 'paid_deals';
update app.limits set most = 3799 where name = 'month_cents_new';
select is(pg_temp.accept(pg_temp.the('offer')), '"month_limit"', 'a new seller has a limit for 30 days');
update app.limits set most = 30000 where name = 'month_cents_new';
insert into about values ('deal', pg_temp.accept(pg_temp.the('offer')) ->> 'exchange_id');
select is(pg_temp.accept(pg_temp.the('offer')) ->> 'exchange_id', pg_temp.the('deal'), '"yes" twice is one exchange');
select is(pg_temp.state(pg_temp.the('deal')), 'open waiting', 'now the buyer must confirm the payment');
select is(pg_temp.without(pg_temp.payment(pg_temp.the('deal')), 'pay_until'), '{"state": "waiting", "item_cents": 3800, "fee_cents": 480, "total_cents": 4280, "is_mine": true}', 'the buyer sees the amount');
select is(pg_temp.coat(pg_temp.noor()), '"not_found"', 'the item is reserved');

-- The payment ------------------------------------------------------------------------------------------------

create function pg_temp.begin(student uuid, exchange text, cents bigint default 4280) returns jsonb
language sql as $$ select pg_temp.server(format('api.begin_payment_v1(%L, %L, %s)', student, exchange, cents)) $$;
select is(pg_temp.ask(pg_temp.maya(), format($$api.suggest_plan_v1(%L, 'b0000000-0000-4000-8000-000000000001', now() + interval '1 day', '', '')$$, pg_temp.the('deal'))),
  '"payment_first"', 'nobody plans a meetup before the payment is confirmed');
select is(pg_temp.begin(pg_temp.maya(), pg_temp.the('deal')), '"not_found"', 'only the buyer pays');
select is(pg_temp.begin(pg_temp.priya(), pg_temp.the('deal')), '"not_found"', 'a stranger cannot');
select is(pg_temp.begin(pg_temp.noor(), pg_temp.the('deal'), 1), '"price_changed"', 'the phone cannot choose the amount');
select is(pg_temp.without(pg_temp.begin(pg_temp.noor(), pg_temp.the('deal')), 'id'), jsonb_build_object('state', 'waiting', 'intent', null, 'total_cents', 4280, 'exchange_id', pg_temp.the('deal'), 'email', '2@example.edu'), 'the server gets the amount from the database');
select is(pg_temp.begin(pg_temp.noor(), pg_temp.the('deal')) ->> 'id', (select id::text from app.payments), 'two phones, one payment');
select is(pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', (select id from app.payments), 'pi_1')), '"pi_1"', 'the number at Stripe is saved');
select is(pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', (select id from app.payments), 'pi_2')), '"pi_1"', 'the first one stays');
select is(pg_temp.stripe_says('pi_1', 'requires_payment_method'), '"waiting"', 'a refused card changes nothing');
select is(pg_temp.stripe_says('pi_1', 'requires_action'), '"waiting"', 'the bank asks the buyer: not paid yet');
select is(pg_temp.stripe_says('pi_unknown', 'requires_capture'), null, 'a payment that is not ours does nothing');
select is(pg_temp.stripe_says('pi_1', 'requires_capture', jsonb_build_object('capture_before', now() + interval '4 days 18 hours')), '"held"', 'the card is held');
select is((select meet_before from app.exchanges where id = pg_temp.the('deal')::uuid), now() + interval '3 days 18 hours', 'the last day to meet is before the end of the hold');
select is(pg_temp.stripe_says('pi_1', 'requires_capture'), '"held"', 'the same message twice');
select is(pg_temp.server(format('api.update_payment_v1(%L, %L, %L)', 'pi_1', '{"status": "canceled", "captured_cents": 0}', now() - interval '1 hour')), '"held"', 'an old answer does not win');
select is((select count(*) from app.ledger_entries where kind = 'charge'), 0::bigint, 'a hold is not money, so the ledger is empty');
select is(pg_temp.begin(pg_temp.noor(), pg_temp.the('deal')) ->> 'state', 'held', 'the buyer cannot pay twice');
select is('payment_held' = any (pg_temp.alerts(pg_temp.maya())), true, 'the seller is told');

-- The handoff ------------------------------------------------------------------------------------------------

select is(pg_temp.ask(pg_temp.noor(), format('api.show_code_v1(%L)', pg_temp.the('deal'))), '"check_first"', 'the buyer looks at the item first');
insert into about values ('code', pg_temp.code(pg_temp.the('deal')));
select is(pg_temp.ask(pg_temp.noor(), format('api.use_code_v1(%L, %L)', pg_temp.the('deal'), pg_temp.the('code'))), '"app_too_old"', 'the door without money cannot finish a sale');
select is(pg_temp.hand_over(pg_temp.the('deal'), 'nope') ->> 'result', 'wrong', 'a wrong code');
select is(pg_temp.without(pg_temp.hand_over(pg_temp.the('deal'), pg_temp.the('code')), 'payment_id'), '{"result": "paying", "intent": "pi_1", "total_cents": 4280}', 'the right code: first the money');
select is(pg_temp.state(pg_temp.the('deal')), 'open taking', 'the exchange is not done yet');
select is(pg_temp.jobs('take_payment'), 1::bigint, 'the worker does it when the phone stops here');
select is(pg_temp.hand_over(pg_temp.the('deal'), 'nope') ->> 'result', 'paying', 'asking again does not need the code again');
select is(pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('deal'), 'other')), '"payment_running"', 'nobody cancels in this moment');
select is(pg_temp.stripe_says('pi_1', 'succeeded', '{"captured_cents": 4279}'), '"amount_differs"', 'another amount is an alarm');
select is(pg_temp.stripe_says('pi_1', 'succeeded', '{"captured_cents": 4280, "cost_cents": 154}'), '"charged"', 'the money was taken');
select is(pg_temp.state(pg_temp.the('deal')), 'done charged', 'now both are done');
select is(pg_temp.stripe_says('pi_1', 'succeeded', '{"captured_cents": 4280, "cost_cents": 154}'), '"charged"', 'the message comes again');
select is((select count(*) from app.ledger_entries where kind = 'charge'), 1::bigint, 'and is booked once');
select is(app.balance_of('student_payable', pg_temp.maya()), -3800::bigint, 'the seller gets the full price');
select is(app.balance_of('company_fees'), -480::bigint, 'the fee is ours');
select is(app.balance_of('company_costs'), 154::bigint, 'and we pay the cost of Stripe');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'the ledger adds up');
select is((select state from app.items where id = pg_temp.the('coat')::uuid), 'exchanged', 'the item is sold');
select is(pg_temp.hand_over(pg_temp.the('deal'), 'nope') ->> 'result', 'done', 'asking again says done');

-- It stops before the handoff ----------------------------------------------------------------------------------

insert into about values ('cancelled', pg_temp.deal('held', 'pi_3'));
select is(pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('cancelled'), 'not_needed')) #>> '{payment,state}', 'releasing', 'the buyer cancels: the hold ends');
select is((select payload from app.jobs where kind = 'release_payment'), '{"intent": "pi_3"}', 'the worker tells Stripe');
select is(pg_temp.stripe_says('pi_3', 'requires_capture'), '"releasing"', 'a late "held" does not bring it back');
select is(pg_temp.stripe_says('pi_3', 'canceled'), '"released"', 'Stripe confirms');
select is(pg_temp.state(pg_temp.the('cancelled')), 'cancelled released', 'nothing was charged');
select is((select count(*) from app.ledger_entries where kind = 'charge'), 1::bigint, 'nothing was booked');

-- The seller cancels while the buyer is paying.
insert into about values ('race', pg_temp.deal('accepted'));
select pg_temp.begin(pg_temp.noor(), pg_temp.the('race'));
select pg_temp.ask(pg_temp.maya(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('race'), 'keep'));
select is(pg_temp.state(pg_temp.the('race')), 'cancelled released', 'there was no payment at Stripe yet');
select is(pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', (select id from app.payments where exchange_id = pg_temp.the('race')::uuid), 'pi_4')), '"exchange_ended"', 'the phone is told that it is too late');
select is((select count(*) from app.jobs where kind = 'release_payment' and payload ->> 'intent' = 'pi_4'), 1::bigint, 'and the payment that was just made is ended');

-- The hold ends early at Stripe.
insert into about values ('expired', pg_temp.deal('held', 'pi_5'));
select is(pg_temp.stripe_says('pi_5', 'canceled'), '"ended"', 'the bank ended the hold');
select is(pg_temp.payment(pg_temp.the('expired')) ->> 'state', 'ended', 'the buyer sees it');
select is('payment_needed' = any (pg_temp.alerts(pg_temp.noor())), true, 'and is told');
select is(pg_temp.begin(pg_temp.noor(), pg_temp.the('expired')) ->> 'intent', null, 'the buyer confirms again, with a new payment');
select is(pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', (select id from app.payments where exchange_id = pg_temp.the('expired')::uuid and state = 'waiting'), 'pi_6')), '"pi_6"', 'with its own number');
select is(pg_temp.stripe_says('pi_6', 'requires_capture'), '"held"', 'the card is held again');

-- The hold is gone exactly at the handoff.
insert into about values ('code2', pg_temp.code(pg_temp.the('expired')));
select pg_temp.hand_over(pg_temp.the('expired'), pg_temp.the('code2'));
select is(pg_temp.stripe_says('pi_6', 'canceled'), '"ended"', 'Stripe could not take the money');
select is(pg_temp.state(pg_temp.the('expired')), 'open ended', 'the exchange is not done: the seller keeps the item');

-- Time --------------------------------------------------------------------------------------------------------

insert into about values ('not_paid', pg_temp.deal('begun', 'pi_7'));
update app.payments set pay_until = now() - interval '1 minute' where intent = 'pi_7';
select is(pg_temp.begin(pg_temp.noor(), pg_temp.the('not_paid')), '"exchange_ended"', 'the time to pay is over');
select pg_temp.server('api.plan_work_v1()');
select is(pg_temp.state(pg_temp.the('not_paid')), 'cancelled releasing', 'the item is free again, also when nobody opens the app');
select is(pg_temp.ask(pg_temp.maya(), format('api.exchange_v1(%L)', pg_temp.the('not_paid'))) #>> '{end,kind}', 'not_paid', 'the seller reads why');
insert into about values ('too_late', pg_temp.deal('held', 'pi_8'));
update app.exchanges set meet_before = now() - interval '13 hours' where id = pg_temp.the('too_late')::uuid;
select pg_temp.server('api.plan_work_v1()');
select is(pg_temp.state(pg_temp.the('too_late')), 'cancelled releasing', 'they never met: the hold ends by itself');

-- The seller, Stripe, and safety ----------------------------------------------------------------------------------

insert into about values ('paused', pg_temp.deal('held', 'pi_9')), ('taking', pg_temp.deal('held', 'pi_10'));
insert into about values ('code3', pg_temp.code(pg_temp.the('taking')));
select pg_temp.hand_over(pg_temp.the('taking'), pg_temp.the('code3'));
select pg_temp.seller_is(pg_temp.maya(), '{"transfers": "restricted"}');
select is(pg_temp.state(pg_temp.the('paused')), 'cancelled releasing', 'Stripe stopped the seller: an open deal ends, and nothing is charged');
select is(pg_temp.state(pg_temp.the('taking')), 'open taking', 'a handoff that began is finished');
select pg_temp.seller_is(pg_temp.maya());
insert into about values ('blocked', pg_temp.deal('held', 'pi_11'));
select pg_temp.ask(pg_temp.noor(), 'api.block_student_v1(''maya.wears'', true)');
select is(pg_temp.state(pg_temp.the('blocked')), 'cancelled releasing', 'a block ends the hold too');
select pg_temp.ask(pg_temp.noor(), 'api.block_student_v1(''maya.wears'', false)');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.noor())), '"exchanges_open"', 'nobody leaves while a payment runs');
select pg_temp.stripe_says('pi_10', 'succeeded', '{"captured_cents": 4280}');
select pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', id, 'other')) from app.exchanges where state = 'open';
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.maya())), '"money_inside"', 'or with money inside');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.noor())), '""', 'who has nothing inside can leave');

-- Messages from Stripe, and lost ones ------------------------------------------------------------------------------

select is(pg_temp.server($$api.record_stripe_event_v1('evt_1', 'payment_intent.succeeded', 'pi_1', now(), false)$$), 'true', 'a message about a payment');
select is(pg_temp.server($$api.record_stripe_event_v1('evt_1', 'payment_intent.succeeded', 'pi_1', now(), false)$$), 'false', 'the same message again');
select is(pg_temp.jobs('read_payment'), 1::bigint, 'we look at the payment once');
select is((select bool_and(payload::text !~ '[@]|maya|noor') from app.jobs), true, 'no job names a student');
select is(jsonb_array_length(pg_temp.ask(pg_temp.maya(), 'api.my_data_v1()') -> 'payments') > 0, true, 'the copy of my data shows my payments');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'after everything, the ledger adds up');

select * from finish();
rollback;
