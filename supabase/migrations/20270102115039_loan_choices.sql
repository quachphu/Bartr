-- What the calendars of the phone may show. The phone never counts days or limits by itself.

-- For a borrower: the possible days, or why it is not possible now, before the student chooses anything.
create function api.borrow_choices_v1() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  me uuid := app.member();
  today date;
  stop text;
  loan app.loans;
begin
  select app.today(campus_id) into today from app.students where id = me;
  begin
    perform app.check_borrowing_open();
    stop := app.borrow_stop(me);
  exception when raise_exception then
    stop := sqlerrm;
  end;
  if stop in ('one_loan', 'return_first') then
    select one.* into loan from app.loans one join app.exchanges exchange on exchange.id = one.exchange_id
    where one.borrower_id = me and exchange.state = 'open' order by one.return_by limit 1;
  end if;
  return jsonb_build_object(
    'stop', stop, 'exchange_id', loan.exchange_id, 'return_by', loan.return_by,
    'item', (select app.card(item) from app.items item where item.id = loan.item_id),
    'first_day', today + 1, 'last_day', today + app.most('loan_days_ahead'), 'return_hour', app.most('return_hour')
  );
end;
$$;
grant execute on function api.borrow_choices_v1() to authenticated;

-- For a lender: the limits of the two amounts, and the days that can be blocked.
create function api.lend_choices_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'most_cents', app.most_cents(me.id, 'deal_cents'), 'most_value_cents', app.most('loan_value_cents'),
    'first_day', app.today(me.campus_id), 'last_day', app.today(me.campus_id) + app.most('loan_days_ahead')
  ) from app.students me where me.id = app.member();
$$;
grant execute on function api.lend_choices_v1() to authenticated;
