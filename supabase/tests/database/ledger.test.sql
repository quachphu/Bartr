-- Every cent has two sides. Nobody can change what was written, and a loss of BARTR is never paid by a student.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

create function pg_temp.maya() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000001'::uuid $$;
create function pg_temp.noor() returns uuid language sql as $$ select 'a0000000-0000-4000-8000-000000000002'::uuid $$;

-- Books an entry from short lines: 'account cents' or 'account cents owner'. Returns its answer, or the error.
create function pg_temp.book(kind text, ref text, variadic lines text[]) returns text
language plpgsql as $$
begin
  return app.post_entry(kind, ref, (
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('account', split_part(line, ' ', 1),
      'cents', split_part(line, ' ', 2)::bigint, 'owner', nullif(split_part(line, ' ', 3), ''))))
    from unnest(lines) as line
  ))::text;
exception when others then
  return case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
end;
$$;
create function pg_temp.try(statement text, who text default current_user) returns text
language plpgsql as $$
begin
  execute format('set local role %I', who);
  execute statement;
  reset role;
  return 'done';
exception when others then
  return case when sqlstate = 'P0001' then sqlerrm else sqlstate end;
end;
$$;
-- What a student has in an account, as the student would say it.
create function pg_temp.has(account text, owner uuid default null) returns bigint
language sql as $$ select abs(app.balance_of(account, owner)) $$;

select plan(40);

-- Booking ----------------------------------------------------------------------------------------------

select is(pg_temp.book('charge', 'pay_1', 'stripe_balance 2799', 'student_payable -2500 ' || pg_temp.maya(), 'company_fees -299'),
  'true', 'a charge is booked');
select is(pg_temp.has('student_payable', pg_temp.maya()), 2500::bigint, 'the seller''s part waits for the seller');
select is(pg_temp.book('charge', 'pay_1', 'stripe_balance 2799', 'student_payable -2500 ' || pg_temp.maya(), 'company_fees -299'),
  'false', 'the same charge a second time changes nothing');
select is(pg_temp.has('student_payable', pg_temp.maya()), 2500::bigint, 'and the money is there once');
select is(pg_temp.book('charge', 'pay_1', 'stripe_balance 2899', 'student_payable -2600 ' || pg_temp.maya(), 'company_fees -299'),
  'entry_changed', 'the same charge with another amount is an alarm, not a silent "done"');
select is(pg_temp.book('charge', 'pay_2', 'stripe_balance 2800', 'student_payable -2500 ' || pg_temp.maya(), 'company_fees -299'),
  'entry_not_zero', 'one cent too much is refused');
select is(pg_temp.book('charge', 'pay_2', 'stripe_balance 100'), 'entry_not_zero', 'one side alone is refused');
select is(pg_temp.try($$select app.post_entry('charge', 'pay_2', '[]')$$), 'entry_invalid', 'an empty entry is refused');
select is(pg_temp.try($$select app.post_entry('charge', 'pay_2', null)$$), 'entry_invalid', 'so is none');
select is(pg_temp.book('charge', 'pay_2', 'stripe_balance 0', 'company_fees 0'), 'entry_invalid', 'a line of zero is refused');
select is(pg_temp.book('charge', 'pay_2', 'stripe_balance 100', 'student_payable -100'), 'entry_invalid', 'a student''s money needs its student');
select is(pg_temp.book('charge', 'pay_2', 'stripe_balance 100', 'company_fees -100 ' || pg_temp.maya()), 'entry_invalid', 'company money has no student');
select is(pg_temp.book('present', 'pay_2', 'stripe_balance 100', 'company_fees -100'), 'entry_invalid', 'only known kinds');
select is(pg_temp.book('charge', '', 'stripe_balance 100', 'company_fees -100'), 'entry_invalid', 'each entry says what it is about');
select is((select count(*) from app.ledger_entries), 1::bigint, 'a refused entry leaves nothing');

-- Nobody changes the past ------------------------------------------------------------------------------

select is(pg_temp.try('update app.ledger_lines set amount_cents = 1'), 'ledger_is_final', 'a line cannot be changed');
select is(pg_temp.try('delete from app.ledger_lines'), 'ledger_is_final', 'or deleted');
select is(pg_temp.try('update app.ledger_entries set ref = ''x'''), 'ledger_is_final', 'an entry cannot be changed');
select is(pg_temp.try('delete from app.ledger_entries'), 'ledger_is_final', 'or deleted');
select is(pg_temp.try('insert into app.ledger_entries (kind, ref) values (''loss'', ''x'')', 'service_role'), '42501', 'our server cannot write around the rule');
select is((select count(*) from unnest(array['anon', 'authenticated', 'service_role']) as who, unnest(array['ledger_entries', 'ledger_lines', 'ledger_balances']) as book
  where has_table_privilege(who, 'app.' || book, 'insert, update, delete, truncate')), 0::bigint, 'and nobody outside may empty a book');

-- Student money ----------------------------------------------------------------------------------------

select is(pg_temp.book('transfer', 'pay_1', 'student_payable 2501 ' || pg_temp.maya(), 'stripe_balance -2501',
  'seller_balances 2501', 'student_available -2501 ' || pg_temp.maya()), 'not_enough_money', 'nobody is paid more than they earned');
select is(pg_temp.book('transfer', 'pay_1', 'student_payable 100 ' || pg_temp.noor(), 'stripe_balance -100',
  'seller_balances 100', 'student_available -100 ' || pg_temp.noor()), 'not_enough_money', 'or from the money of another student');
select is(pg_temp.book('transfer', 'pay_1', 'student_payable 2500 ' || pg_temp.maya(), 'stripe_balance -2500',
  'seller_balances 2500', 'student_available -2500 ' || pg_temp.maya()), 'true', 'after the report time, the part moves to the seller');
select is(pg_temp.has('student_payable', pg_temp.maya()), 0::bigint, 'nothing waits any more');
select is(pg_temp.has('student_available', pg_temp.maya()), 2500::bigint, 'and the seller can withdraw it');
select is(pg_temp.book('withdrawal', 'out_1', 'student_available 2500 ' || pg_temp.maya(), 'seller_balances -2500',
  'stripe_balance 250', 'company_fees -250'), 'true', 'a withdrawal with its cost');

select is(pg_temp.book('stripe_cost', 'pay_1', 'stripe_balance -111', 'student_payable 111 ' || pg_temp.maya()),
  'entry_invalid', 'a student never pays the cost of Stripe');
select is(pg_temp.book('loss', 'pay_1', 'stripe_balance -111', 'student_available 111 ' || pg_temp.maya()),
  'entry_invalid', 'or a loss of BARTR');
select is(pg_temp.book('stripe_cost', 'pay_1', 'stripe_balance -111', 'company_costs 111'), 'true', 'the company pays it');

-- The buyer is refunded after the seller withdrew. What the seller cannot give back is a debt of its own.
select is(pg_temp.book('refund', 'pay_1', 'stripe_balance -2799', 'company_fees 299', 'student_debt 2500 ' || pg_temp.maya()),
  'true', 'the buyer gets everything, also the fee');
select is(pg_temp.has('student_debt', pg_temp.maya()), 2500::bigint, 'the seller owes the part');
select is(pg_temp.has('student_payable', pg_temp.maya()), 0::bigint, 'the earnings do not go below zero');
select is(pg_temp.book('debt_paid', 'pay_9', 'student_debt -2600 ' || pg_temp.maya(), 'stripe_balance 2600'),
  'not_enough_money', 'nobody pays more than the debt');

-- The nightly check --------------------------------------------------------------------------------------

select is((select count(*) from app.ledger_problems()), 0::bigint, 'everything adds up');
select is((select sum(amount_cents) from app.ledger_lines), 0::numeric, 'all lines together are zero');
update app.ledger_balances set balance_cents = balance_cents + 1 where account = 'stripe_balance';
select is((select string_agg(problem, ', ') from app.ledger_problems()), 'balance_wrong', 'a difference of one cent is found');
update app.ledger_balances set balance_cents = balance_cents - 1 where account = 'stripe_balance';

-- A student leaves. The books must stay, and they name nobody.
select is((select count(*) from information_schema.columns where table_schema = 'app' and table_name like 'ledger%'
  and column_name ~ 'name|email|user'), 0::bigint, 'the ledger holds no name and no email');
select is((select count(*) from app.ledger_lines where owner_id = pg_temp.maya()) > 0, true, 'a line keeps the number of the student');
select is(pg_temp.book('company_money', 'day_1', 'stripe_balance 50000', 'company_paid_in -50000'), 'true', 'the company pays into the reserve');

select * from finish();
rollback;
