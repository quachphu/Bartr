-- A request without a code was "the right code" while the other student had not shown one: both were empty, and
-- `is distinct from` calls two empty values the same. Now only a real code can be right.
create or replace function app.try_code(p_exchange app.exchanges, p_me uuid, p_code text) returns text
language plpgsql volatile set search_path = '' as $$
declare
  shown app.exchange_people;
begin
  select * into shown from app.exchange_people
  where exchange_id = p_exchange.id and student_id = app.other(p_exchange, p_me) for update;
  if shown.code_until is not null and (shown.code_until < now() or shown.code_tries >= 5) then return 'old'; end if;
  if (shown.code_hash = app.code_hash(p_exchange.id, p_code)) is not true then
    update app.exchange_people set code_tries = code_tries + 1
    where exchange_id = p_exchange.id and student_id = shown.student_id;
    return 'wrong';
  end if;
  return 'ok';
end;
$$;
