-- A loan of at most 72 hours, from the listing to the return. Rules: docs/engineering/borrowing-rules.md.
-- Damage, a missing item and what a person decides are in loan_decisions.test.sql. The prices are the made-up ones of seed.sql.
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

create function pg_temp.leila() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000004'::uuid $$;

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
select * from no_plan();

insert into app.campuses (id, name, short_name, is_open) values
  ('c0000000-0000-4000-8000-000000000001', 'Example State University', 'Example', true);
insert into app.campus_places (id, campus_id, name, note, area, position) values
  ('b0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Library', '', 'Center', 1);
insert into auth.users (id, email, email_confirmed_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, n || '@example.edu', now() from generate_series(1, 4) as n;
insert into app.students (id, campus_id, first_name, last_name, preferred_name, username, promises_at)
select ('a0000000-0000-4000-8000-00000000000' || n)::uuid, 'c0000000-0000-4000-8000-000000000001', 'A', 'B', name, name || '.wears', now()
from (values (1, 'maya'), (2, 'noor'), (3, 'priya'), (4, 'leila')) as person (n, name);
insert into app.payout_accounts (student_id, stripe_account_id) values (pg_temp.maya(), 'acct_01');


update app.feature_flags set is_on = true where name in ('paid_deals', 'borrowing');
insert into app.reserve_rule (floor_cents) values (1000);
select app.post_entry('company_money', 'test', '[{"account": "stripe_balance", "cents": 50000}, {"account": "company_paid_in", "cents": -50000}]');
update app.limits set most = 1000000 where name like 'month_cents%';
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1"}') is not null as is_ready;
create temporary table about (name text primary key, id text) on commit drop;
create function pg_temp.the(what text) returns text language sql as $$ select id from about where name = what $$;
create function pg_temp.today() returns date language sql as $$ select (now() at time zone 'America/Los_Angeles')::date $$;
create function pg_temp.jobs(job text) returns bigint language sql as $$ select count(*) from app.jobs where kind = job $$;
-- Words of the alerts of a student, newest last.
create function pg_temp.alerts(student uuid) returns text[]
language sql as $$ select coalesce(array_agg(kind order by created_at, id), '{}') from app.notices where student_id = student $$;
create function pg_temp.plan() returns jsonb language sql as $$ select pg_temp.server('api.plan_work_v1()') $$;

-- Maya lends, and Noor borrows. Made-up prices: the lender gets $4.00, the service fee is $3.00.
create function pg_temp.lend(more jsonb default '{}', cents int default 400, value_cents int default 3000, hours int default 72) returns jsonb
language sql as $$
  select pg_temp.item(pg_temp.maya(), jsonb_build_object('swap', null, 'lend',
    jsonb_build_object('cents', cents, 'value_cents', value_cents, 'hours', hours)) || more)
$$;
create function pg_temp.borrow(item text, first_in int, last_in int, who uuid default pg_temp.noor(), total int default 700, key uuid default gen_random_uuid()) returns jsonb
language sql as $$
  select pg_temp.ask(who, format('api.request_loan_v1(%L, %L, %L, %L, %s, %L)', key, item, pg_temp.today() + first_in, pg_temp.today() + last_in, total, 'For a career fair.'))
$$;
create function pg_temp.accept(offer text, who uuid default pg_temp.maya()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.answer_offer_v1(%L, true)', offer)) $$;
create function pg_temp.look(exchange text, who uuid default pg_temp.noor()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.exchange_v1(%L)', exchange)) $$;
create function pg_temp.loan(exchange text, who uuid default pg_temp.noor()) returns jsonb
language sql as $$ select pg_temp.look(exchange, who) -> 'loan' $$;

-- The clock of a test never moves. So this moves everything about one loan into the past.
create function pg_temp.pass(exchange text, much interval) returns void
language plpgsql as $$
begin
  update app.loans set pickup_from = pickup_from - much, return_by = return_by - much, due_at = due_at - much,
    picked_up_at = picked_up_at - much, returned_at = returned_at - much, inspect_until = inspect_until - much
  where exchange_id = exchange::uuid;
  update app.exchanges set meet_before = meet_before - much, created_at = created_at - much where id = exchange::uuid;
  update app.payments set capture_before = capture_before - much where exchange_id = exchange::uuid;
  update app.plans set starts_at = starts_at - much where exchange_id = exchange::uuid;
end;
$$;
-- Now it is 12:00 on the first day.
create function pg_temp.pickup_day(exchange text) returns void
language sql as $$ select pg_temp.pass(exchange, (select pickup_from + interval '12 hours' - now() from app.loans where exchange_id = exchange::uuid)) $$;

create function pg_temp.pay(exchange text, agreed boolean default true, total int default 700, who uuid default pg_temp.noor()) returns jsonb
language sql as $$ select pg_temp.server(format('api.begin_payment_v1(%L, %L, %s, %L)', who, exchange, total, agreed)) $$;
-- One photo of the item, as both see it.
create function pg_temp.photograph(exchange text, who uuid default pg_temp.noor()) returns jsonb
language plpgsql as $$
declare
  photo jsonb := pg_temp.server(format('api.new_exchange_photo_v1(%L, %L, %L)', who, exchange, (select item_id from app.loans where exchange_id = exchange::uuid)));
begin
  if photo #>> '{}' !~ '^[0-9a-f-]{36}$' then return photo; end if;
  return pg_temp.server(format('api.exchange_photo_stored_v1(%L)', photo #>> '{}'));
end;
$$;
create function pg_temp.scan(exchange text, shows uuid default pg_temp.maya(), scans uuid default pg_temp.noor()) returns jsonb
language plpgsql as $$
declare
  shown jsonb := pg_temp.ask(shows, format('api.show_code_v1(%L)', exchange));
begin
  if shown ->> 'code' is null then return shown; end if;
  return pg_temp.server(format('api.begin_handoff_v1(%L, %L, %L)', scans, exchange, shown ->> 'code'));
end;
$$;
-- Places the hold and the price for a loan, like the function `payment` with a good card.
create function pg_temp.confirm(exchange text, mark text, days interval default '7 days') returns text
language plpgsql as $$
declare
  one jsonb;
begin
  one := pg_temp.pay(exchange);
  perform pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', one ->> 'id', 'pi_hold_' || mark));
  perform pg_temp.stripe_says('pi_hold_' || mark, 'requires_capture', jsonb_build_object('card', 'pm_' || mark, 'capture_before', now() + days));
  one := pg_temp.pay(exchange);
  if one ->> 'kind' is distinct from 'price' then return one #>> '{}'; end if;
  perform pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', one ->> 'id', 'pi_price_' || mark));
  return pg_temp.stripe_says('pi_price_' || mark, 'requires_capture') #>> '{}';
end;
$$;
-- A new listing that Noor borrows until this point.
create function pg_temp.deal(until_step text, mark text, more jsonb default '{}', first_in int default 2, last_in int default 4) returns text
language plpgsql as $$
declare
  item text := pg_temp.publish(pg_temp.maya(), pg_temp.lend(more)) ->> 'id';
  exchange text;
begin
  exchange := pg_temp.accept(pg_temp.borrow(item, first_in, last_in) ->> 'id') ->> 'exchange_id';
  if until_step = 'accepted' then return exchange; end if;
  perform pg_temp.pickup_day(exchange);
  perform pg_temp.photograph(exchange);
  perform pg_temp.ask(pg_temp.maya(), format('api.confirm_photos_v1(%L)', exchange));
  perform pg_temp.ask(pg_temp.noor(), format('api.confirm_photos_v1(%L)', exchange));
  perform pg_temp.ask(pg_temp.noor(), format('api.check_v1(%L)', exchange));
  if until_step = 'photos' then return exchange; end if;
  perform pg_temp.confirm(exchange, mark);
  if until_step = 'held' then return exchange; end if;
  perform pg_temp.scan(exchange);
  perform pg_temp.stripe_says('pi_price_' || mark, 'succeeded', jsonb_build_object('captured_cents', 700, 'cost_cents', 49,
    'charge', 'ch_' || mark, 'available_on', now()));
  if until_step = 'borrowed' then return exchange; end if;
  perform pg_temp.pass(exchange, interval '48 hours');
  perform pg_temp.photograph(exchange);
  perform pg_temp.scan(exchange, pg_temp.noor(), pg_temp.maya());
  return exchange;
end;
$$;
-- Ends what is open, so Noor can borrow again.
create function pg_temp.close(exchange text) returns void
language sql as $$ update app.exchanges set state = 'done', ended_at = now() where id = exchange::uuid $$;

-- The listing -----------------------------------------------------------------------------------------------------------
update app.feature_flags set is_on = false where name = 'borrowing';
select is(pg_temp.publish(pg_temp.maya(), pg_temp.lend()), '"borrowing_closed"', 'the switch is off: nobody can lend');
update app.feature_flags set is_on = true where name = 'borrowing';
select is(pg_temp.publish(pg_temp.priya(), pg_temp.item(pg_temp.priya(), '{"swap": null, "lend": {"cents": 400, "value_cents": 3000, "hours": 72}}')),
  '"earnings_first"', 'only a student who is ready to earn can lend');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.lend(value_cents => 10001)), '"value_too_high"', 'an item above $100 cannot be lent');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.lend(hours => 96)), '"item_invalid"', 'no loan is longer than 72 hours');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.lend(cents => -1)), '"item_invalid"', 'a price below zero is refused');
select is(pg_temp.publish(pg_temp.maya(), pg_temp.lend('{"sell": {"cents": 3000}}')), '"item_invalid"', 'one listing is either for sale or to lend');
insert into about select 'dress', pg_temp.publish(pg_temp.maya(), pg_temp.lend()) ->> 'id';
insert into about select 'free', pg_temp.publish(pg_temp.maya(), pg_temp.lend(cents => 0)) ->> 'id';
select is(pg_temp.ask(pg_temp.noor(), format('api.item_v1(%L)', pg_temp.the('dress'))) -> 'price',
  '{"item_cents": 400, "fee_cents": 300, "total_cents": 700}', 'the price for the borrower holds the service fee');
select is(pg_temp.ask(pg_temp.noor(), format('api.item_v1(%L)', pg_temp.the('free'))) #> '{price,total_cents}', '300', 'a rental price of $0 is allowed: only the service fee is left');
select is(pg_temp.ask(pg_temp.noor(), format('api.item_v1(%L)', pg_temp.the('dress'))) -> 'ways', '["borrow"]', 'the listing says that it is to borrow');
select is(pg_temp.ask(pg_temp.noor(), format('api.item_v1(%L)', pg_temp.the('dress'))) -> 'lend',
  jsonb_build_object('value_cents', 3000, 'hours', 72, 'taken_days', '[]'::jsonb), 'the borrower sees the value and the longest loan before asking');
select is(pg_temp.ask(null, format('api.item_v1(%L)', pg_temp.the('dress'))) -> 'lend', '{"value_cents": 3000, "hours": 72}', 'a guest does not see on which days the item is away');
select is(pg_temp.ask(pg_temp.noor(), $$api.feed_v2('{"ways": ["borrow"]}'::jsonb, null)$$) #>> '{items,0,lend_hours}', '72', 'the filter finds items to borrow');

-- The days --------------------------------------------------------------------------------------------------------------
create function pg_temp.save_days(who uuid, item text, day int, hours int default 72) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.save_days_v1(%L, %L, %s)', item, array[pg_temp.today() + day], hours)) $$;
select is(pg_temp.save_days(pg_temp.noor(), pg_temp.the('dress'), 3), '"not_found"', 'only the lender blocks days');
select is(pg_temp.save_days(pg_temp.maya(), pg_temp.the('dress'), 3, 48) -> 'lend', jsonb_build_object('value_cents', 3000, 'hours', 48,
  'taken_days', jsonb_build_array(pg_temp.today() + 3), 'blocked_days', jsonb_build_array(pg_temp.today() + 3)), 'the lender blocks a day and sets the longest loan');
select is(pg_temp.borrow(pg_temp.the('dress'), 2, 3), '"days_taken"', 'a blocked day cannot be requested');
select is(pg_temp.borrow(pg_temp.the('dress'), 5, 7), '"loan_days_invalid"', 'not longer than the lender allows');
select is(pg_temp.borrow(pg_temp.the('dress'), 0, 1), '"loan_days_invalid"', 'not today: the lender needs time to answer');
select is(pg_temp.borrow(pg_temp.the('dress'), 7, 6), '"loan_days_invalid"', 'the last day is not before the first one');
select is(pg_temp.borrow(pg_temp.the('dress'), 90, 91), '"loan_days_invalid"', 'not more than 60 days ahead');

-- What the calendar of the phone may show ------------------------------------------------------------------------------
select is(pg_temp.ask(pg_temp.noor(), 'api.borrow_choices_v1()'), jsonb_build_object('stop', null, 'exchange_id', null, 'item', null, 'return_by', null,
  'first_day', pg_temp.today() + 1, 'last_day', pg_temp.today() + 60, 'return_hour', 18), 'the server says which days are possible');
select is(pg_temp.ask(null, 'api.borrow_choices_v1()'), '"42501"', 'a guest has no choices');
select is(pg_temp.ask(pg_temp.maya(), 'api.lend_choices_v1()'), jsonb_build_object('most_cents', app.most_cents(pg_temp.maya(), 'deal_cents'), 'most_value_cents', 10000,
  'first_day', pg_temp.today(), 'last_day', pg_temp.today() + 60), 'a lender sees the limits before writing an amount');
update app.feature_flags set is_on = false where name = 'borrowing';
select is(pg_temp.ask(pg_temp.noor(), 'api.borrow_choices_v1()') ->> 'stop', 'borrowing_closed', 'the switch is off: the phone says it before a student chooses days');
update app.feature_flags set is_on = true where name = 'borrowing';

-- The request -----------------------------------------------------------------------------------------------------------
select is(pg_temp.borrow(pg_temp.the('dress'), 5, 6, pg_temp.maya()), '"own_item"', 'nobody borrows the own item');
select is(pg_temp.borrow(pg_temp.the('dress'), 5, 6, null), '"42501"', 'a guest cannot ask');
select is(pg_temp.borrow(pg_temp.the('dress'), 5, 6, total => 400), '"price_changed"', 'the phone cannot decide the price');
insert into about select 'asked', pg_temp.borrow(pg_temp.the('dress'), 5, 6, key => '11111111-1111-4111-8111-111111111111') ->> 'id';
select is(pg_temp.borrow(pg_temp.the('dress'), 5, 6, key => '11111111-1111-4111-8111-111111111111') ->> 'id', pg_temp.the('asked'), 'sent twice, it is one request');
select is(pg_temp.ask(pg_temp.maya(), format('api.offer_v1(%L)', pg_temp.the('asked'))) -> 'loan',
  jsonb_build_object('first_day', pg_temp.today() + 5, 'last_day', pg_temp.today() + 6, 'value_cents', 3000, 'idea', null, 'borrowed', 0, 'late', 0),
  'the lender sees the days, the value, and how often this student borrowed and was late');
select is((pg_temp.alerts(pg_temp.maya()))[2:], '{loan_request}'::text[], 'the lender is told');
select is((select count(*) from app.payments), 0::bigint, 'nothing is charged or held with a request');

-- Other days
select is(pg_temp.ask(pg_temp.noor(), format('api.suggest_days_v1(%L, %L)', pg_temp.the('asked'), pg_temp.today() + 9)), '"not_found"', 'only the lender suggests other days');
select is(pg_temp.ask(pg_temp.maya(), format('api.suggest_days_v1(%L, %L)', pg_temp.the('asked'), pg_temp.today() + 2)), '"days_taken"', 'also the lender cannot suggest a blocked day');
select is(pg_temp.ask(pg_temp.maya(), format('api.suggest_days_v1(%L, %L)', pg_temp.the('asked'), pg_temp.today() + 9)) #> '{loan,idea}',
  jsonb_build_object('first_day', pg_temp.today() + 9, 'last_day', pg_temp.today() + 10), 'the same number of days, at another time');
select is(pg_temp.ask(pg_temp.maya(), format('api.answer_days_v1(%L, true)', pg_temp.the('asked'))), '"not_found"', 'only the borrower answers it');
insert into about select 'moved', pg_temp.ask(pg_temp.noor(), format('api.answer_days_v1(%L, true)', pg_temp.the('asked'))) ->> 'exchange_id';
select is(pg_temp.loan(pg_temp.the('moved')) ->> 'first_day', (pg_temp.today() + 9)::text, 'the borrower takes the other days, and the loan is planned');
select is(pg_temp.ask(pg_temp.noor(), format('api.answer_days_v1(%L, true)', pg_temp.the('asked'))) ->> 'exchange_id', pg_temp.the('moved'), 'sent twice, it is one loan');
select is(pg_temp.ask(pg_temp.leila(), format('api.item_v1(%L)', pg_temp.the('dress'))) #> '{lend,taken_days}',
  (select jsonb_agg(pg_temp.today() + n order by n) from unnest(array[3, 9, 10, 11, 12]) as n), 'these days are taken, and two more to inspect the item');
select is(pg_temp.ask(pg_temp.leila(), format('api.item_v1(%L)', pg_temp.the('dress'))) ->> 'state', 'active', 'on other days the item can still be borrowed');
select is(pg_temp.borrow(pg_temp.the('dress'), 7, 7, pg_temp.leila()), '"days_taken"', 'not two days before the next loan either');
select is(pg_temp.borrow(pg_temp.the('free'), 7, 7, total => 300), '"one_loan"', 'a new user has one loan at a time');
select is(pg_temp.ask(pg_temp.noor(), 'api.borrow_choices_v1()') - array['first_day', 'last_day', 'return_by', 'return_hour'], jsonb_build_object('stop', 'one_loan',
  'exchange_id', pg_temp.the('moved'), 'item', (select app.card(item) from app.items item where id = pg_temp.the('dress')::uuid)),
  'and sees why, with the way to the loan that is open');
select is(pg_temp.ask(pg_temp.maya(), format('api.remove_item_v1(%L, null)', pg_temp.the('dress'))), '"item_reserved"', 'a promised item cannot be removed');

-- The answer
insert into about select 'late', pg_temp.borrow(pg_temp.the('dress'), 20, 21, pg_temp.leila()) ->> 'id';
insert into about select 'other', pg_temp.borrow(pg_temp.the('dress'), 21, 22, pg_temp.priya()) ->> 'id';
insert into about select 'leilas', pg_temp.accept(pg_temp.the('late')) ->> 'exchange_id';
select is(pg_temp.ask(pg_temp.priya(), format('api.offer_v1(%L)', pg_temp.the('other'))) ->> 'state', 'not_chosen', 'a second request for the same days ends politely');
select is(pg_temp.accept(pg_temp.the('other')), '"offer_ended"', 'the same day is never promised twice');
select is(pg_temp.accept(pg_temp.the('late')) ->> 'exchange_id', pg_temp.the('leilas'), 'a second "yes" finds the same loan');
insert into about select 'two', pg_temp.borrow(pg_temp.the('free'), 9, 9, pg_temp.priya(), 300) ->> 'id';
insert into about select 'extra', pg_temp.publish(pg_temp.maya(), pg_temp.lend()) ->> 'id';
insert into about select 'three', pg_temp.borrow(pg_temp.the('extra'), 9, 9, pg_temp.priya()) ->> 'id';
select is(pg_temp.accept(pg_temp.the('two')) ->> 'state', 'accepted', 'a new user may ask for two items');
select is(pg_temp.accept(pg_temp.the('three')), '"borrower_busy"', 'but only one of them becomes a loan');

-- Canceling before the pickup
select is(pg_temp.ask(pg_temp.maya(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('leilas'), 'keep')) ->> 'state', 'cancelled', 'the lender can cancel until the pickup');
select is(pg_temp.ask(pg_temp.leila(), format('api.item_v1(%L)', pg_temp.the('dress'))) #> '{lend,taken_days}',
  (select jsonb_agg(pg_temp.today() + n order by n) from unnest(array[3, 9, 10, 11, 12, 20, 21]) as n), 'then the days stay blocked until the lender opens them');
select is(pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('moved'), 'found_other')) ->> 'state', 'cancelled', 'the borrower can cancel until the pickup');
select is(pg_temp.ask(pg_temp.leila(), format('api.item_v1(%L)', pg_temp.the('dress'))) #> '{lend,taken_days}',
  (select jsonb_agg(pg_temp.today() + n order by n) from unnest(array[3, 20, 21]) as n), 'then the days are free again');

-- The plan for the pickup -----------------------------------------------------------------------------------------------
insert into about select 'loan', pg_temp.deal('accepted', 'a');
create function pg_temp.meet(exchange text, at timestamptz, who uuid default pg_temp.noor()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.suggest_plan_v1(%L, %L, %L, %L, null)', exchange, 'b0000000-0000-4000-8000-000000000001', at, 'A green sweater')) $$;
create function pg_temp.agree(exchange text, who uuid default pg_temp.maya()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.agree_plan_v1(%L)', (select id from app.plans where exchange_id = exchange::uuid and state = 'waiting'))) $$;
select is(pg_temp.loan(pg_temp.the('loan')) - array['first_day', 'last_day', 'case', 'decision', 'charge'], jsonb_build_object(
  'state', 'planned', 'is_overdue', false, 'value_cents', 3000, 'rental_cents', 400, 'fee_cents', 300, 'total_cents', 700,
  'return_by', (select return_by from app.loans where exchange_id = pg_temp.the('loan')::uuid), 'picked_up_at', null, 'returned_at', null, 'inspect_until', null,
  'inspects', false, 'lender_was_absent', false, 'hold', null), 'the whole loan in one answer');
select is((select to_char(return_by at time zone 'America/Los_Angeles', 'HH24:MI') from app.loans where exchange_id = pg_temp.the('loan')::uuid), '18:00', 'the item comes back until 6:00 in the evening of the campus');
select ok((select return_by - pickup_from from app.loans where exchange_id = pg_temp.the('loan')::uuid) <= interval '72 hours', 'three days are never more than 72 hours');
select is(pg_temp.meet(pg_temp.the('loan'), (select pickup_from - interval '3 hours' from app.loans where exchange_id = pg_temp.the('loan')::uuid)), '"plan_invalid"', 'the pickup is not before the first day');
select is(pg_temp.meet(pg_temp.the('loan'), (select pickup_from + interval '30 hours' from app.loans where exchange_id = pg_temp.the('loan')::uuid)), '"plan_invalid"', 'and not after it');
select is(pg_temp.meet(pg_temp.the('loan'), (select pickup_from + interval '14 hours' from app.loans where exchange_id = pg_temp.the('loan')::uuid)) #>> '{idea,is_mine}', 'true', 'no payment is needed to plan the pickup');
select is(pg_temp.agree(pg_temp.the('loan')) #>> '{plan,is_mine}', 'false', 'both agree on a place and a time');

-- The pickup ------------------------------------------------------------------------------------------------------------
select pg_temp.pickup_day(pg_temp.the('loan'));
select is(pg_temp.pay(pg_temp.the('loan')), '"photos_first"', 'the card hold comes after the photos, at the pickup');
select is(pg_temp.ask(pg_temp.noor(), format('api.confirm_photos_v1(%L)', pg_temp.the('loan'))), '"photos_missing"', 'there is nothing to confirm without photos');
select pg_temp.photograph(pg_temp.the('loan'));
select pg_temp.photograph(pg_temp.the('loan'), pg_temp.maya());
select is(jsonb_array_length(pg_temp.server(format('api.exchange_photos_v1(%L, %L)', pg_temp.noor(), pg_temp.the('loan')))), 2, 'both can add photos, and both see all of them');
select pg_temp.ask(pg_temp.maya(), format('api.confirm_photos_v1(%L)', pg_temp.the('loan')));
select is(pg_temp.pay(pg_temp.the('loan')), '"photos_first"', 'both must confirm the photos');
select pg_temp.ask(pg_temp.noor(), format('api.confirm_photos_v1(%L)', pg_temp.the('loan')));
select is(pg_temp.photograph(pg_temp.the('loan')), '"photos_final"', 'after that, nobody can change the photos of the pickup');
select is(pg_temp.pay(pg_temp.the('loan'), false), '"agree_first"', 'no hold without the words about a later charge');
select is(pg_temp.pay(pg_temp.the('loan'), true, 400), '"price_changed"', 'the amount on the screen must be the amount we take');
select is(pg_temp.pay(pg_temp.the('loan'), who => pg_temp.maya()), '"not_found"', 'the lender cannot pay for the borrower');
select is(pg_temp.pay(pg_temp.the('loan')) - array['id', 'exchange_id', 'email'],
  '{"kind": "hold", "state": "waiting", "intent": null, "total_cents": 3000, "customer": null, "card": null}', 'first the card hold, for exactly the value of the item');
select is(pg_temp.pay(pg_temp.the('loan')) ->> 'id', pg_temp.pay(pg_temp.the('loan')) ->> 'id', 'asked twice, it is one hold');
select is(pg_temp.server(format('api.save_payer_v1(%L, %L)', pg_temp.noor(), 'cus_1')), '"cus_1"', 'the number of this borrower at Stripe is saved');
select is(pg_temp.server(format('api.save_payer_v1(%L, %L)', pg_temp.noor(), 'cus_2')), '"cus_1"', 'and it stays the first one');
select pg_temp.ask(pg_temp.noor(), format('api.check_v1(%L)', pg_temp.the('loan')));
select is(pg_temp.scan(pg_temp.the('loan')), '"payment_first"', 'no hold, no handoff');

-- A hold that is too short
select pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.pay(pg_temp.the('loan')) ->> 'id', 'pi_short'));
select is(pg_temp.stripe_says('pi_short', 'requires_capture', jsonb_build_object('card', 'pm_short', 'capture_before', (select return_by + interval '89 hours' from app.loans where exchange_id = pg_temp.the('loan')::uuid))),
  '"too_short"', 'a hold that ends before return time + 90 hours is refused');
select is(pg_temp.scan(pg_temp.the('loan')), '"payment_first"', 'and there is no handoff with it');
select is(pg_temp.jobs('release_payment'), 1::bigint, 'the short hold is released at once');
select pg_temp.stripe_says('pi_short', 'canceled');

select pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.pay(pg_temp.the('loan')) ->> 'id', 'pi_silent'));
select is(pg_temp.stripe_says('pi_silent', 'requires_capture', '{"card": "pm_silent", "capture_before": null}'), '"too_short"', 'a bank that does not say when the hold ends is not enough either');
select pg_temp.stripe_says('pi_silent', 'canceled');

-- The hold works and the price is refused
select isnt(pg_temp.pay(pg_temp.the('loan')) ->> 'id', null, 'another card can be tried');
select pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.pay(pg_temp.the('loan')) ->> 'id', 'pi_hold'));
select is(pg_temp.stripe_says('pi_hold', 'requires_capture', jsonb_build_object('card', 'pm_1', 'capture_before', (select return_by + interval '90 hours' from app.loans where exchange_id = pg_temp.the('loan')::uuid))),
  '"held"', 'a hold of return time + 90 hours is long enough');
select is(pg_temp.pay(pg_temp.the('loan')) - array['id', 'exchange_id', 'email'],
  '{"kind": "price", "state": "waiting", "intent": null, "total_cents": 700, "customer": "cus_1", "card": "pm_1"}', 'then the price, with the same card and without a second question');
select is(pg_temp.scan(pg_temp.the('loan')), '"payment_first"', 'the hold alone is not enough');
select pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.pay(pg_temp.the('loan')) ->> 'id', 'pi_price'));
select is(pg_temp.stripe_says('pi_price', 'requires_capture'), '"held"', 'now both are held, and nothing is charged');
select is(pg_temp.pay(pg_temp.the('loan')) ->> 'state', 'held', 'there is nothing more to confirm');
select is(pg_temp.loan(pg_temp.the('loan')) -> 'hold' ->> 'state', 'held', 'both students see the hold');
select is((select coalesce(sum(balance_cents), 0) from app.ledger_balances where account = 'student_payable'), 0::numeric, 'a hold is not money, so the books do not know it');

-- The scan
select is(pg_temp.scan(pg_temp.the('loan')) ->> 'result', 'paying', 'after the scan, we take the price');
select is(pg_temp.stripe_says('pi_price', 'succeeded', jsonb_build_object('captured_cents', 700, 'cost_cents', 49, 'charge', 'ch_1', 'available_on', now())), '"charged"', 'the price was paid');
select is(pg_temp.loan(pg_temp.the('loan')) ->> 'state', 'borrowed', 'now the loan has started');
select is(pg_temp.look(pg_temp.the('loan')) ->> 'state', 'open', 'and the exchange stays open until the item is back');
select is((select state from app.payments where intent = 'pi_hold'), 'held', 'the hold stays and nothing of it is taken');
select is(app.balance_of('student_payable', pg_temp.maya()), -400::bigint, 'the lender will get the whole rental price');
select is(app.balance_of('company_fees'), -300::bigint, 'BARTR gets only the service fee');
select is(pg_temp.pay(pg_temp.the('loan')) ->> 'state', 'charged', 'nobody can pay a second time');
select is(pg_temp.look(pg_temp.the('loan')) -> 'plan', 'null', 'the return needs its own plan');

-- During the loan -------------------------------------------------------------------------------------------------------
select is(pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('loan'), 'not_needed')), '"loan_running"', 'a running loan cannot be canceled, only returned');
select pg_temp.ask(pg_temp.maya(), format('api.block_student_v1(%L, true)', 'noor.wears'));
select is((select state from app.exchanges where id = pg_temp.the('loan')::uuid), 'open', 'also blocking does not end a loan: the item must come back');
select pg_temp.ask(pg_temp.maya(), format('api.block_student_v1(%L, false)', 'noor.wears'));
select pg_temp.seller_is(pg_temp.maya(), '{"transfers": "restricted"}');
select is((select state from app.exchanges where id = pg_temp.the('loan')::uuid), 'open', 'and no question of Stripe ends it');
select pg_temp.seller_is(pg_temp.maya(), '{"bank": "ba_1"}');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.noor())), '"exchanges_open"', 'nobody can delete the account with a borrowed item');
update app.feature_flags set is_on = false where name = 'borrowing';
select is(pg_temp.scan(pg_temp.the('loan')), '"photos_first"', 'the switch is off: an open loan still goes on, and the return needs photos');
select is(pg_temp.meet(pg_temp.the('loan'), (select return_by + interval '1 hour' from app.loans where exchange_id = pg_temp.the('loan')::uuid)), '"plan_invalid"', 'nobody can move the return time');
select is(pg_temp.meet(pg_temp.the('loan'), (select return_by - interval '1 hour' from app.loans where exchange_id = pg_temp.the('loan')::uuid)) #>> '{idea,is_mine}', 'true', 'an earlier return is welcome');
select pg_temp.agree(pg_temp.the('loan'));

-- Reminders
select pg_temp.pass(pg_temp.the('loan'), (select return_by - interval '23 hours' - now() from app.loans where exchange_id = pg_temp.the('loan')::uuid));
select pg_temp.plan();
select pg_temp.plan();
select is((select count(*) from app.notices where kind = 'return_soon' and student_id = pg_temp.noor()), 1::bigint, 'one reminder a day before');
select pg_temp.pass(pg_temp.the('loan'), interval '21 hours 30 minutes');
select pg_temp.plan();
select pg_temp.plan();
select is((select count(*) from app.notices where kind = 'return_soon' and student_id = pg_temp.noor()), 2::bigint, 'and one two hours before');

-- The return ------------------------------------------------------------------------------------------------------------
select is(pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, true)', pg_temp.the('loan'))), '"not_returned"', 'nobody can accept a return that did not happen');
select pg_temp.photograph(pg_temp.the('loan'));
select is(pg_temp.server(format('api.exchange_photos_v1(%L, %L)', pg_temp.maya(), pg_temp.the('loan'))) #> '{2,at_return}', 'true', 'the photos of the return stand next to those of the pickup');
select is(pg_temp.scan(pg_temp.the('loan'), pg_temp.noor(), pg_temp.maya()) ->> 'result', 'returned', 'the scan records the return');
select is(pg_temp.loan(pg_temp.the('loan')) ->> 'state', 'returned', 'the lender has not chosen yet');
select is(pg_temp.photograph(pg_temp.the('loan')), '"photos_final"', 'after the scan, the photos of the return are final');
select is((select state from app.payments where intent = 'pi_hold'), 'held', 'the hold stays');
select is(pg_temp.ask(pg_temp.noor(), format('api.finish_return_v1(%L, true)', pg_temp.the('loan'))), '"not_found"', 'the borrower cannot accept the own return');
select is(pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, false)', pg_temp.the('loan'))) #> '{loan,inspects}', 'true', 'inspect later');
select is((select state from app.payments where intent = 'pi_hold'), 'held', 'inspect later keeps the hold');
select is((select inspect_until - returned_at from app.loans where exchange_id = pg_temp.the('loan')::uuid), interval '48 hours', 'for 48 hours');
select pg_temp.plan();
select is((select count(*) from app.transfers), 0::bigint, 'the rental price is not sent before the inspection ends');
select is(pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, true)', pg_temp.the('loan'))) #>> '{loan,state}', 'complete', 'the lender can accept at any time');
select is(pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, true)', pg_temp.the('loan'))) #>> '{loan,state}', 'complete', 'sent twice, nothing more happens');
select is((select state from app.payments where intent = 'pi_hold'), 'releasing', 'accept and complete ends the hold');
select is(pg_temp.ask(pg_temp.maya(), format('api.item_v1(%L)', (select item_id from app.loans where exchange_id = pg_temp.the('loan')::uuid))) ->> 'state', 'active', 'the item can be borrowed again');
select pg_temp.plan();
select is((select count(*) from app.transfers where amount_cents = 400 and owner_id = pg_temp.maya()), 1::bigint, 'the rental price is sent without another wait');
select is(pg_temp.ask(pg_temp.noor(), format('api.review_v1(%L, 5, %L, null)', pg_temp.the('loan'), '{}')) #>> '{review,mine,stars}', '5', 'now both can write a review');
select is(pg_temp.stripe_says('pi_hold', 'canceled'), '"released"', 'nothing of the value was ever taken');
update app.feature_flags set is_on = true where name = 'borrowing';

-- Without a choice
insert into about select 'silent', pg_temp.deal('returned', 'b');
select pg_temp.pass(pg_temp.the('silent'), interval '47 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('silent')) ->> 'state', 'returned', 'no choice means "inspect later": nothing ends before 48 hours');
select pg_temp.pass(pg_temp.the('silent'), interval '2 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('silent')) ->> 'state', 'complete', '48 hours without a report complete the loan');
select is((select state from app.payments where intent = 'pi_hold_b'), 'releasing', 'and end the hold');

-- The pickup does not happen --------------------------------------------------------------------------------------------
insert into about select 'forgotten', pg_temp.deal('held', 'c');
select pg_temp.pass(pg_temp.the('forgotten'), interval '25 hours');
select pg_temp.plan();
select is(pg_temp.look(pg_temp.the('forgotten')) #>> '{end,kind}', 'too_late', 'a loan that nobody picked up ends after the first day');
select is((select count(*) from app.payments where exchange_id = pg_temp.the('forgotten')::uuid and state = 'releasing'), 2::bigint, 'the hold and the price are both released');
insert into about select 'changed_mind', pg_temp.deal('held', 'd');
select is(pg_temp.ask(pg_temp.noor(), format('api.cancel_exchange_v1(%L, %L, null)', pg_temp.the('changed_mind'), 'not_needed')) ->> 'state', 'cancelled', 'the borrower says no at the last moment');
select is((select count(*) from app.payments where exchange_id = pg_temp.the('changed_mind')::uuid and state = 'releasing'), 2::bigint, 'and nothing is charged');

-- Late ------------------------------------------------------------------------------------------------------------------
insert into about select 'slow', pg_temp.deal('borrowed', 'e');
select pg_temp.pass(pg_temp.the('slow'), (select return_by + interval '1 hour' - now() from app.loans where exchange_id = pg_temp.the('slow')::uuid));
select is(pg_temp.loan(pg_temp.the('slow')) -> 'is_overdue', 'true', 'after the return time the loan is overdue');
select pg_temp.plan();
select pg_temp.plan();
select is((select count(*) from app.notices where kind = 'loan_overdue' and about ->> 'exchange_id' = pg_temp.the('slow')), 2::bigint, 'both are told, once');
select is(pg_temp.borrow(pg_temp.the('free'), 30, 31, total => 300), '"return_first"', 'nobody borrows more with an overdue item');
select is(pg_temp.meet(pg_temp.the('slow'), now() + interval '3 hours') #>> '{idea,is_mine}', 'true', 'both can still agree on a meeting');
select pg_temp.photograph(pg_temp.the('slow'));
select is(pg_temp.scan(pg_temp.the('slow')) ->> 'result', 'returned', 'a late item can be returned with the same code');
select is(pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, true)', pg_temp.the('slow'))) #>> '{loan,state}', 'complete', 'the lender has the same two choices');
select is((select sum(total_cents) from app.payments where exchange_id = pg_temp.the('slow')::uuid and state = 'charged'), 700::numeric, 'there is no late fee');
insert into about select 'again', pg_temp.borrow(pg_temp.the('free'), 30, 31, total => 300) ->> 'id';
select is(pg_temp.ask(pg_temp.maya(), format('api.offer_v1(%L)', pg_temp.the('again'))) #>> '{loan,late}', '1', 'the next lender sees that an item came back late');

-- The lender does not come ----------------------------------------------------------------------------------------------
insert into about select 'alone', pg_temp.deal('borrowed', 'f');
select pg_temp.meet(pg_temp.the('alone'), (select return_by - interval '1 hour' from app.loans where exchange_id = pg_temp.the('alone')::uuid));
select pg_temp.agree(pg_temp.the('alone'));
select pg_temp.ask(pg_temp.noor(), format('api.arrive_v1(%L)', pg_temp.the('alone')));
select pg_temp.pass(pg_temp.the('alone'), (select return_by - interval '30 minutes' - now() from app.loans where exchange_id = pg_temp.the('alone')::uuid));
update app.exchange_people set arrived_at = now() - interval '30 minutes' where exchange_id = pg_temp.the('alone')::uuid and student_id = pg_temp.noor();
select is(pg_temp.ask(pg_temp.noor(), format('api.missed_v1(%L)', pg_temp.the('alone'))), '"photos_first"', 'the photos show that the item was there');
select pg_temp.photograph(pg_temp.the('alone'));
select is(pg_temp.ask(pg_temp.noor(), format('api.missed_v1(%L)', pg_temp.the('alone'))) #> '{loan,lender_was_absent}', 'true', 'the borrower was there, and the lender was not');
select pg_temp.pass(pg_temp.the('alone'), interval '30 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('alone')) -> 'is_overdue', 'false', 'so the loan is not overdue');
select pg_temp.meet(pg_temp.the('alone'), now() + interval '5 hours');
select pg_temp.agree(pg_temp.the('alone'));
select pg_temp.pass(pg_temp.the('alone'), interval '6 hours');
select is(pg_temp.loan(pg_temp.the('alone')) -> 'is_overdue', 'true', 'the next meeting that both agreed on counts again');

-- The rights ------------------------------------------------------------------------------------------------------------
select is(pg_temp.look(pg_temp.the('loan'), pg_temp.leila()), '"not_found"', 'nobody else sees a loan');
select is(pg_temp.ask(pg_temp.noor(), '(select count(*) from app.payers)'), '"42501"', 'the numbers of Stripe are not for phones');
select is(pg_temp.ask(pg_temp.noor(), $$api.save_payer_v1(gen_random_uuid(), 'cus_9')$$), '"42501"', 'and only the server saves them');
select is(pg_temp.ask(pg_temp.noor(), format('api.begin_payment_v1(%L, %L, 700, true)', pg_temp.noor(), pg_temp.the('loan'))), '"42501"', 'a phone cannot begin a payment without our server');
select is(jsonb_array_length(pg_temp.ask(pg_temp.noor(), 'api.my_data_v1()') -> 'loans') > 0, true, 'a copy of my data holds my loans');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'the books are right');
select * from finish();
rollback;
