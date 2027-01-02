-- A loan that does not end well: damage, a missing item, what a person decides, and a card hold that ends before it.
-- Rules: docs/engineering/borrowing-rules.md. The loan itself is in loans.test.sql. The prices are the made-up ones of seed.sql.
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
  update app.exchanges set meet_before = meet_before - much, created_at = created_at - much, ended_at = ended_at - much where id = exchange::uuid;
  update app.payments set capture_before = capture_before - much, pay_until = pay_until - much where exchange_id = exchange::uuid;
  update app.cases set created_at = created_at - much, answered_at = answered_at - much where exchange_id = exchange::uuid;
  update app.loan_decisions set decided_at = decided_at - much, review_until = review_until - much where exchange_id = exchange::uuid;
  update app.loan_reviews set asked_at = asked_at - much where exchange_id = exchange::uuid;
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


create function pg_temp.report(exchange text, kind text, cents text default 'null', who uuid default pg_temp.maya(), key uuid default gen_random_uuid()) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.report_damage_v1(%L, %L, %L, %s, %L)', key, exchange, kind, cents, 'A stain on the left sleeve.')) $$;
create function pg_temp.answer(exchange text, agrees boolean, who uuid default pg_temp.noor()) returns jsonb
language sql as $$
  select pg_temp.ask(who, format('api.answer_case_v1(%L, %L, %L)', (
    select id from app.cases where exchange_id = exchange::uuid and closed_at is null and reason <> 'broken'), 'It was there before.', agrees))
$$;
-- A person of our team, in the SQL editor.
create function pg_temp.decide(exchange text, cents int) returns text
language plpgsql as $$
begin
  perform app.decide_loan((select number from app.exchanges where id = exchange::uuid), cents, 'The stain is in the return photo, but not in the pickup photo.');
  return 'ok';
exception when raise_exception then
  return sqlerrm;
end;
$$;
create function pg_temp.review(exchange text, who uuid) returns jsonb
language sql as $$ select pg_temp.ask(who, format('api.ask_review_v1(%L, %L)', exchange, 'Please look at the second photo.')) $$;
create function pg_temp.moneys(exchange text) returns text
language sql as $$
  select string_agg(kind || ' ' || state || ' ' || total_cents, ', ' order by kind, created_at) from app.payments where exchange_id = exchange::uuid and kind <> 'price'
$$;
create function pg_temp.told(exchange text, word text) returns bigint
language sql as $$ select count(*) from app.notices where kind = word and about ->> 'exchange_id' = exchange $$;
create function pg_temp.accepted(exchange text) returns jsonb
language sql as $$ select pg_temp.ask(pg_temp.maya(), format('api.finish_return_v1(%L, true)', exchange)) $$;
create function pg_temp.taken(mark text, cents int) returns jsonb
language sql as $$ select pg_temp.stripe_says('pi_hold_' || mark, 'succeeded', jsonb_build_object('captured_cents', cents, 'cost_cents', 65, 'charge', 'ch_h' || mark, 'available_on', now())) $$;

-- Who can report what ------------------------------------------------------------------------------------------------------
insert into about select 'good', pg_temp.deal('returned', 'a');
select pg_temp.accepted(pg_temp.the('good'));
select is(pg_temp.report(pg_temp.the('good'), 'stain', '1200'), '"loan_complete"', 'after "accept and complete" nobody can report damage');

insert into about select 'agree', pg_temp.deal('returned', 'b');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '3001'), '"amount_invalid"', 'never more than the value of the item');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '0'), '"amount_invalid"', 'and not zero');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '1200', pg_temp.noor()), '"report_invalid"', 'the borrower cannot report for the lender');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '1200', pg_temp.leila()), '"not_found"', 'nobody else can');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '1200', key => '22222222-2222-4222-8222-222222222222') #>> '{loan,state}', 'reported', 'the lender reports a stain and asks for $12.00');
select is(pg_temp.report(pg_temp.the('agree'), 'stain', '1200', key => '22222222-2222-4222-8222-222222222222') #>> '{loan,state}', 'reported', 'sent twice, it is one report');
select is((select count(*) from app.cases where exchange_id = pg_temp.the('agree')::uuid), 1::bigint, 'one case');
select is(pg_temp.told(pg_temp.the('agree'), 'damage_reported'), 1::bigint, 'the borrower is told once');
select is((pg_temp.loan(pg_temp.the('agree')) -> 'case') - array['id', 'number', 'created_at', 'answer_by', 'item', 'other', 'words', 'answer', 'outcome', 'closed_at', 'took_action', 'agrees', 'answered_at', 'exchange_id'],
  '{"kind": "loan", "reason": "stain", "is_mine": false, "state": "open", "asks_other": true, "can_answer": true, "asked_cents": 1200}', 'the borrower sees the report and can answer');
select is((pg_temp.loan(pg_temp.the('agree')) #>> '{case,answer_by}')::timestamptz, now() + interval '24 hours', 'within 24 hours');
select is(pg_temp.moneys(pg_temp.the('agree')), 'hold held 3000', 'a report takes nothing');
select pg_temp.pass(pg_temp.the('agree'), interval '50 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('agree')) ->> 'state', 'reported', 'with an open report the loan does not end by itself');

-- Both agree
select is(pg_temp.answer(pg_temp.the('agree'), true, pg_temp.maya()), '"not_found"', 'the lender cannot answer the own report');
select is(pg_temp.answer(pg_temp.the('agree'), true) ->> 'state', 'closed', 'the borrower agrees with the amount');
select is(pg_temp.moneys(pg_temp.the('agree')), 'hold taking 1200', 'so exactly this part of the hold is taken');
select is((select payload -> 'cents' from app.jobs where kind = 'take_part'), '1200', 'and Stripe is asked for this part only');
select is((pg_temp.loan(pg_temp.the('agree')) -> 'decision') - array['decided_at', 'review_until'],
  '{"cents": 1200, "words": "It was there before.", "by_both": true, "can_ask": true, "asked": false, "is_open": false}', 'the decision of both');
select is(pg_temp.taken('b', 3000), '"amount_differs"', 'another amount from Stripe is never booked');
select is(pg_temp.taken('b', 1200), '"charged"', 'Stripe took the part, and the bank gives the rest back');
select is(pg_temp.loan(pg_temp.the('agree')) ->> 'state', 'complete', 'the loan is over');
select is(app.balance_of('student_payable', pg_temp.maya()), -(400 + 400 + 1200)::bigint, 'the lender will get both rental prices and the $12.00');
select pg_temp.plan();
select is((select array_agg(amount_cents order by amount_cents) from app.transfers transfer join app.payments payment on payment.id = payment_id where exchange_id = pg_temp.the('agree')::uuid),
  '{400}'::bigint[], 'the rental price is sent now, the amount for the damage waits');
select pg_temp.pass(pg_temp.the('agree'), interval '73 hours');
select pg_temp.plan();
select is((select array_agg(amount_cents order by amount_cents) from app.transfers transfer join app.payments payment on payment.id = payment_id where exchange_id = pg_temp.the('agree')::uuid),
  '{400,1200}'::bigint[], 'after 3 days without a question it is sent too');

-- A person decides -------------------------------------------------------------------------------------------------------------
insert into about select 'fight', pg_temp.deal('returned', 'c');
select is(pg_temp.decide(pg_temp.the('fight'), 1200), 'nothing_to_decide', 'nobody decides an amount without a report');
select pg_temp.report(pg_temp.the('fight'), 'small_damage', '2000');
select is(pg_temp.decide(pg_temp.the('fight'), 1200), 'too_early', 'not before the borrower had 24 hours to answer');
select is((select count(*) from app.needs_person() where what like 'loan%'), 0::bigint, 'so the list of our team does not show it yet');
select is(pg_temp.answer(pg_temp.the('fight'), false) ->> 'state', 'open', 'the borrower does not agree');
select is((select count(*) from app.needs_person() where what = 'loan_decision'), 1::bigint, 'now a person of our team must decide');
select is(pg_temp.decide(pg_temp.the('fight'), 3001), 'amount_invalid', 'also our team cannot take more than the value');
select is(pg_temp.decide(pg_temp.the('fight'), 1200), 'ok', 'a person decides $12.00');
select is(pg_temp.told(pg_temp.the('fight'), 'loan_decided'), 2::bigint, 'both are told');
select is(pg_temp.loan(pg_temp.the('fight'), pg_temp.maya()) #>> '{decision,words}', 'The stain is in the return photo, but not in the pickup photo.', 'and both read the reason');
select pg_temp.taken('c', 1200);

-- One more review
select is(pg_temp.review(pg_temp.the('fight'), pg_temp.leila()), '"not_found"', 'only these two students can ask for a review');
select is(pg_temp.review(pg_temp.the('fight'), pg_temp.noor()) #> '{loan,decision,is_open}', 'true', 'the borrower asks for one more review');
select is(pg_temp.review(pg_temp.the('fight'), pg_temp.noor()) #> '{loan,decision,can_ask}', 'false', 'once');
select pg_temp.pass(pg_temp.the('fight'), interval '80 hours');
select pg_temp.plan();
select is((select count(*) from app.transfers transfer join app.payments payment on payment.id = payment_id where exchange_id = pg_temp.the('fight')::uuid and kind = 'hold'), 0::bigint, 'the amount waits for the second person');
select is(pg_temp.review(pg_temp.the('fight'), pg_temp.maya()), '"too_late"', 'after 3 days nobody can ask any more');
select is((select count(*) from app.needs_person() where what = 'loan_review'), 1::bigint, 'the review is on the list of our team');
select is(pg_temp.decide(pg_temp.the('fight'), 500), 'ok', 'the second person decides $5.00');
select is((select sum(refund.total_cents) from app.refunds refund join app.payments payment on payment.id = payment_id where exchange_id = pg_temp.the('fight')::uuid), 700::numeric, 'so $7.00 goes back to the card');
select is(app.balance_of('student_payable', pg_temp.maya()), -(3 * 400 + 1200 + 500)::bigint, 'and the lender will get $5.00');
select is(pg_temp.loan(pg_temp.the('fight')) #> '{decision,can_ask}', 'false', 'who asked once cannot ask again');
select is(pg_temp.decide(pg_temp.the('fight'), 900), 'nothing_to_decide', 'and nobody decides again without a question');

-- Nothing is taken
insert into about select 'nothing', pg_temp.deal('returned', 'd');
select pg_temp.report(pg_temp.the('nothing'), 'stain');
select pg_temp.pass(pg_temp.the('nothing'), interval '25 hours');
select is(pg_temp.decide(pg_temp.the('nothing'), 0), 'ok', 'a person can decide that nothing is taken, also when the borrower did not answer');
select is(pg_temp.moneys(pg_temp.the('nothing')), 'hold releasing 3000', 'then the hold ends');
-- The lender made a mistake
insert into about select 'mistake', pg_temp.deal('returned', 'e');
select pg_temp.report(pg_temp.the('mistake'), 'stain', '1200');
select is(pg_temp.accepted(pg_temp.the('mistake')) #>> '{loan,state}', 'complete', 'the lender can still accept, and the report ends');
select is(pg_temp.moneys(pg_temp.the('mistake')), 'hold releasing 3000', 'and nothing is taken');
-- Too late to report
insert into about select 'slow_eye', pg_temp.deal('returned', 'f');
select pg_temp.pass(pg_temp.the('slow_eye'), interval '49 hours');
select is(pg_temp.report(pg_temp.the('slow_eye'), 'stain', '1200'), '"too_late"', 'after 48 hours no damage can be reported');
select pg_temp.accepted(pg_temp.the('slow_eye'));

-- A missing item ---------------------------------------------------------------------------------------------------------------------
create function pg_temp.overdue(exchange text, much interval) returns void
language sql as $$ select pg_temp.pass(exchange, (select return_by + much - now() from app.loans where exchange_id = exchange::uuid)) $$;
insert into about select 'missing', pg_temp.deal('borrowed', 'g');
select pg_temp.overdue(pg_temp.the('missing'), interval '23 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('missing')) ->> 'state', 'borrowed', '23 hours late: a friendly message is enough');
select pg_temp.pass(pg_temp.the('missing'), interval '2 hours');
select pg_temp.plan();
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('missing')) ->> 'state', 'missing', '24 hours late: a missing item case opens by itself');
select is((select count(*) from app.cases where exchange_id = pg_temp.the('missing')::uuid), 1::bigint, 'only one');
select is(pg_temp.told(pg_temp.the('missing'), 'loan_missing'), 2::bigint, 'both are told');
select is((select state from app.items where id = (select item_id from app.loans where exchange_id = pg_temp.the('missing')::uuid)), 'paused', 'nobody else can ask for an item that is missing');
select is(pg_temp.moneys(pg_temp.the('missing')), 'hold held 3000', 'nothing is taken only because the item is late');
select is(pg_temp.answer(pg_temp.the('missing'), false) ->> 'state', 'open', 'the borrower answers, and a person looks at it');
select pg_temp.photograph(pg_temp.the('missing'));
select is(pg_temp.scan(pg_temp.the('missing')) ->> 'result', 'returned', 'then the item comes back');
select is(pg_temp.loan(pg_temp.the('missing')) ->> 'state', 'returned', 'the case ends, and the lender has the same two choices');
select is(pg_temp.moneys(pg_temp.the('missing')), 'hold held 3000, hold waiting 3000', 'less than 90 hours of the hold are left: the borrower is asked for a new one');
select is(pg_temp.pay(pg_temp.the('missing'), total => 3000) - array['id', 'exchange_id', 'email'],
  '{"kind": "hold", "state": "waiting", "intent": null, "total_cents": 3000, "customer": null, "card": null}', 'and confirms it on the spot');
select pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.pay(pg_temp.the('missing'), total => 3000) ->> 'id', 'pi_new'));
select is(pg_temp.stripe_says('pi_new', 'requires_capture', '{"card": "pm_new"}'), '"held"', 'the new hold works');
select is(pg_temp.moneys(pg_temp.the('missing')), 'hold releasing 3000, hold held 3000', 'so the old one ends at once');
select pg_temp.accepted(pg_temp.the('missing'));

-- Lost: the full value
insert into about select 'lost', pg_temp.deal('borrowed', 'h');
select is(pg_temp.report(pg_temp.the('lost'), 'stain', '1200'), '"not_returned"', 'the lender reports damage only after the return');
select is(pg_temp.report(pg_temp.the('lost'), 'broken', who => pg_temp.noor()) #>> '{loan,state}', 'borrowed', 'the borrower says early that the zipper broke');
select is(pg_temp.told(pg_temp.the('lost'), 'loan_broken'), 1::bigint, 'and the lender knows it before the return');
select is(pg_temp.report(pg_temp.the('lost'), 'lost', who => pg_temp.noor()) #>> '{loan,state}', 'missing', 'later the item is lost');
select is(pg_temp.decide(pg_temp.the('lost'), 3000), 'too_early', 'the lender can answer first');
select pg_temp.pass(pg_temp.the('lost'), interval '25 hours');
select is(pg_temp.decide(pg_temp.the('lost'), 3000), 'ok', 'a person decides the full value');
select is((select state from app.items where id = (select item_id from app.loans where exchange_id = pg_temp.the('lost')::uuid)), 'exchanged', 'then the item belongs to the borrower');
select is(pg_temp.taken('h', 3000), '"charged"', 'the whole hold is taken, because a person decided it');
select is(pg_temp.decide(pg_temp.the('lost'), 0), 'ok', 'the item was found again: our team can always lower its decision');
select is((select sum(refund.total_cents) from app.refunds refund join app.payments payment on payment.id = payment_id where exchange_id = pg_temp.the('lost')::uuid), 3000::numeric, 'and the value goes back to the card');

-- The hold ends before the decision --------------------------------------------------------------------------------------------------------
create function pg_temp.hold_left(exchange text, much interval) returns void
language plpgsql as $$
begin
  update app.payments set capture_before = now() + much where exchange_id = exchange::uuid and kind = 'hold' and state = 'held';
  perform pg_temp.plan();
end;
$$;
insert into about select 'clock', pg_temp.deal('returned', 'i');
select pg_temp.report(pg_temp.the('clock'), 'stain', '1200');
select pg_temp.hold_left(pg_temp.the('clock'), interval '37 hours');
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold held 3000', '37 hours left: nothing to do');
select pg_temp.hold_left(pg_temp.the('clock'), interval '36 hours');
select pg_temp.plan();
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold held 3000, hold waiting 3000', '36 hours left: we ask for one new hold');
select is(pg_temp.told(pg_temp.the('clock'), 'new_hold'), 1::bigint, 'the borrower is told once');
select is(pg_temp.loan(pg_temp.the('clock')) #> '{hold,asks_new}', 'true', 'and the app shows it');
select is(pg_temp.jobs('try_hold'), 0::bigint, 'our server does not try the card yet');
select pg_temp.hold_left(pg_temp.the('clock'), interval '24 hours');
select pg_temp.plan();
select is(pg_temp.jobs('try_hold'), 1::bigint, '24 hours left: our server tries the saved card, once');
select is(pg_temp.server(format('api.card_to_try_v1(%L)', (select payload ->> 'payment' from app.jobs where kind = 'try_hold'))) - array['id', 'exchange_id', 'email'],
  '{"kind": "hold", "state": "waiting", "intent": null, "total_cents": 3000, "customer": null, "card": "pm_i", "refusals": 0}', 'with the card of the pickup');
select pg_temp.answer(pg_temp.the('clock'), false);
select pg_temp.hold_left(pg_temp.the('clock'), interval '12 hours');
select is((select count(*) from app.needs_person() where what = 'loan_decision_now'), 1::bigint, '12 hours left: it goes to the top of the list of our team');
select pg_temp.hold_left(pg_temp.the('clock'), interval '7 hours');
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold held 3000, hold waiting 3000', '7 hours left: still nothing is taken');
select pg_temp.hold_left(pg_temp.the('clock'), interval '6 hours');
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold releasing 3000, hold released 3000', '6 hours left, and nobody decided: the hold is released, never taken');
select is(pg_temp.told(pg_temp.the('clock'), 'hold_ended'), 2::bigint, 'both know it the same day');
select is(pg_temp.loan(pg_temp.the('clock')) ->> 'state', 'reported', 'the case stays open');

-- The decision comes later
select is(pg_temp.decide(pg_temp.the('clock'), 1200), 'ok', 'a person decides after the hold ended');
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold releasing 3000, hold released 3000, later waiting 1200', 'so exactly this amount is planned for the saved card');
select is((pg_temp.loan(pg_temp.the('clock')) #>> '{charge,at}')::timestamptz, now() + interval '48 hours', 'in 48 hours, and the borrower is told when');
select is(pg_temp.told(pg_temp.the('clock'), 'charge_planned'), 1::bigint, 'by a message');
select pg_temp.pass(pg_temp.the('clock'), interval '47 hours');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 0::bigint, 'not before');
insert into about select 'later', id from app.payments where kind = 'later';
select is(pg_temp.server(format('api.card_to_try_v1(%L)', pg_temp.the('later'))), null::jsonb, 'also an old job cannot charge too early');
select is(pg_temp.review(pg_temp.the('clock'), pg_temp.noor()) #> '{loan,decision,is_open}', 'true', 'the borrower does not agree');
select pg_temp.pass(pg_temp.the('clock'), interval '2 hours');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 0::bigint, 'then nothing is charged until another person looked at it');
select is(pg_temp.decide(pg_temp.the('clock'), 1000), 'ok', 'the other person decides $10.00');
select is(pg_temp.moneys(pg_temp.the('clock')), 'hold releasing 3000, hold released 3000, later released 1200, later waiting 1000', 'the plan changes, with a new message and 48 new hours');
update about set id = (select payment.id from app.payments payment where kind = 'later' and state = 'waiting') where name = 'later';
select pg_temp.pass(pg_temp.the('clock'), interval '49 hours');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 1::bigint, 'after 48 hours the card is charged');
select is(pg_temp.server(format('api.save_payment_intent_v1(%L, %L)', pg_temp.the('later'), 'pi_later')), '"pi_later"', 'with one number at Stripe');
select is(pg_temp.server(format('api.card_refused_v1(%L, 0)', pg_temp.the('later'))), '"waiting"', 'the card says no');
select is(pg_temp.server(format('api.card_refused_v1(%L, 0)', pg_temp.the('later'))), '"waiting"', 'the same "no" counts once');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 1::bigint, 'the next try is not today');
select pg_temp.pass(pg_temp.the('clock'), interval '73 hours');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 2::bigint, 'it is after 3 days');
select is(pg_temp.server(format('api.card_refused_v1(%L, 1)', pg_temp.the('later'))), '"open"', 'after two times we do not try again');
select pg_temp.pass(pg_temp.the('clock'), interval '100 hours');
select pg_temp.plan();
select is(pg_temp.jobs('charge_later'), 2::bigint, 'never');
select is(pg_temp.told(pg_temp.the('clock'), 'amount_open'), 2::bigint, 'both are told');
select is((select count(*) from app.ledger_entries where ref = pg_temp.the('later')), 0::bigint, 'the lender gets nothing from BARTR or from another student');

-- What an open amount stops
insert into about select 'next', pg_temp.publish(pg_temp.maya(), pg_temp.lend()) ->> 'id';
insert into about select 'sold', pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya(), '{"swap": null, "sell": {"cents": 1000}}')) ->> 'id';
insert into about select 'swapped', pg_temp.publish(pg_temp.maya(), pg_temp.item(pg_temp.maya())) ->> 'id';
insert into about select 'own', pg_temp.publish(pg_temp.noor(), pg_temp.item(pg_temp.noor())) ->> 'id';
select is(pg_temp.borrow(pg_temp.the('next'), 5, 6), '"amount_open"', 'with an open amount nobody can borrow');
select is(pg_temp.ask(pg_temp.noor(), format('api.offer_to_buy_v1(gen_random_uuid(), %L, 1200, null)', pg_temp.the('sold'))), '"amount_open"', 'or buy');
select is(jsonb_typeof(pg_temp.ask(pg_temp.noor(), format('api.offer_swap_v1(gen_random_uuid(), %L, array[%L]::uuid[], null)', pg_temp.the('swapped'), pg_temp.the('own')))), 'object', 'swapping without cash still works');
select is(pg_temp.server(format('api.leave_v1(%L)', pg_temp.noor())), '"money_inside"', 'the account cannot be deleted with an open amount');
select is(pg_temp.pay(pg_temp.the('clock'), total => 1000) - array['id', 'exchange_id', 'email'],
  '{"kind": "later", "state": "open", "intent": "pi_later", "total_cents": 1000, "customer": null, "card": null}', 'the borrower can pay it in the app with another card');
select is(pg_temp.stripe_says('pi_later', 'succeeded', '{"captured_cents": 1000, "cost_cents": 59, "charge": "ch_later", "capture_before": null}'), '"charged"', 'the amount is paid');
select is(pg_temp.borrow(pg_temp.the('next'), 5, 6) ->> 'id' is not null, true, 'then borrowing works again');
select pg_temp.plan();
select is((select count(*) from app.transfers where payment_id = pg_temp.the('later')::uuid), 1::bigint, 'and only now the lender gets the amount');

-- The hold ends at the bank while we take the part
insert into about select 'race', pg_temp.deal('returned', 'j');
select pg_temp.report(pg_temp.the('race'), 'stain', '1200');
select pg_temp.answer(pg_temp.the('race'), true);
select is(pg_temp.stripe_says('pi_hold_j', 'canceled'), '"ended"', 'the bank ended the hold in this moment');
select is(pg_temp.moneys(pg_temp.the('race')), 'hold ended 1200, later waiting 1200', 'the agreed amount is planned for later, with a message first');
select is((select count(*) from app.loans where card = 'pm_j'), 1::bigint, 'the number of the card stays as long as it is needed');

-- Without a case: the hold is over and the number of the card goes -------------------------------------------------------------------------------
select pg_temp.plan();
select is((select count(*) from app.loans where exchange_id = pg_temp.the('good')::uuid and card is not null), 0::bigint, 'after a good loan we forget the card at once');
select is((select count(*) from app.jobs where kind = 'forget_card' and payload ->> 'card' = 'pm_a'), 1::bigint, 'and Stripe does too');

-- The lender did not come, and nobody plans a new meeting
insert into about select 'alone', pg_temp.deal('borrowed', 'k');
update app.loans set absent_at = now() - interval '25 hours', due_at = null where exchange_id = pg_temp.the('alone')::uuid;
select pg_temp.overdue(pg_temp.the('alone'), interval '30 hours');
select pg_temp.plan();
select is(pg_temp.loan(pg_temp.the('alone')) ->> 'state', 'borrowed', 'no missing item case when the lender did not come');
select is((select count(*) from app.needs_person() where what = 'loan_lender_absent'), 1::bigint, 'but a person looks at it');

select is(pg_temp.ask(pg_temp.noor(), format('api.card_to_try_v1(%L)', pg_temp.the('later'))), '"42501"', 'a phone cannot ask for the number of a card');
select is((select count(*) from app.ledger_problems()), 0::bigint, 'the books are right after all this');
select * from finish();
rollback;
