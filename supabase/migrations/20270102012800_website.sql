-- Visitors of the website write to our team, and ask for BARTR on their campus. They have no account.

-- Limits against floods -----------------------------------------------------------------------------------
alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days',
  'letters_per_day', 'letters_per_sender', 'campus_requests_per_day'
));
insert into app.limits (name, most) values
  ('letters_per_day', 200), ('letters_per_sender', 5), ('campus_requests_per_day', 500);

-- Letters are cases too, so our team looks in one place ---------------------------------------------------
alter table app.cases drop constraint cases_kind_check;
alter table app.cases add constraint cases_kind_check
  check (kind in ('report', 'problem', 'image', 'help', 'data', 'review', 'contact'));
alter table app.cases drop constraint cases_check;
alter table app.cases add constraint cases_reason_fits_kind check (case kind
  when 'report' then reason in ('stolen', 'pay_outside', 'disrespectful', 'not_allowed')
  when 'problem' then reason in ('not_as_described', 'no_show', 'damaged', 'unsafe', 'other')
  when 'image' then reason = 'image'
  when 'help' then reason in ('exchange', 'account', 'app', 'other')
  when 'data' then reason in ('full_name', 'school_email', 'exchange_record', 'review', 'copy', 'other')
  when 'review' then reason = 'paused'
  when 'contact' then reason in (
    'exchange', 'account', 'safety', 'privacy', 'accessibility', 'security', 'legal', 'press', 'partnership', 'other'
  )
end);
alter table app.cases add constraint cases_letter_has_address
  check (kind <> 'contact' or (contact is not null and contact ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'));
create index cases_letters on app.cases (created_at) where kind = 'contact';

create or replace function app.case_number(p_case app.cases) returns text
language sql immutable set search_path = '' as $$
  select case p_case.kind
    when 'report' then 'R-' when 'problem' then 'P-' when 'image' then 'I-' when 'help' then 'H-'
    when 'data' then 'Q-' when 'contact' then 'C-' else 'V-'
  end || p_case.number;
$$;

create or replace function app.new_case(p_key uuid, p_case jsonb) returns app.cases
language plpgsql volatile set search_path = '' as $$
declare
  me uuid := auth.uid();
  one app.cases;
begin
  select * into one from app.cases where request_key = p_key and from_id is not distinct from me;
  if one.id is not null then return one; end if;
  if p_case ->> 'kind' = 'contact' then
    -- One at a time, so two letters cannot both be the last one that is allowed.
    perform pg_advisory_xact_lock(hashtext('app.letters'));
    if (
      select count(*) >= app.most('letters_per_day')
        or count(*) filter (where contact = p_case ->> 'contact') >= app.most('letters_per_sender')
      from app.cases where kind = 'contact' and created_at > now() - interval '1 day'
    ) then
      raise exception 'too_many_cases';
    end if;
  -- A private image is never refused because of a number.
  elsif p_case ->> 'kind' <> 'image' then
    if me is not null then perform 1 from app.students where id = me for update; end if;
    if (
      select count(*) from app.cases where from_id is not distinct from me and kind not in ('image', 'contact')
        and created_at > now() - interval '1 day'
    ) >= app.most(case when me is null then 'guest_reports_per_day' else 'cases_per_day' end) then
      raise exception 'too_many_cases';
    end if;
  end if;
  insert into app.cases (
    request_key, kind, from_id, campus_id, about_id, item_id, chat_id, exchange_id, reason, words, contact,
    signature, may_be_minor
  ) values (
    p_key, p_case ->> 'kind', me, (p_case ->> 'campus_id')::uuid, (p_case ->> 'about_id')::uuid,
    (p_case ->> 'item_id')::uuid, (p_case ->> 'chat_id')::uuid, (p_case ->> 'exchange_id')::uuid,
    p_case ->> 'reason', btrim(coalesce(p_case ->> 'words', ''), E' \n\r\t'), btrim(p_case ->> 'contact'),
    btrim(p_case ->> 'signature'), coalesce((p_case ->> 'may_be_minor')::boolean, false)
  ) returning * into one;
  return one;
exception when check_violation or not_null_violation then
  raise exception 'case_invalid';
end;
$$;

create or replace function app.cases_waiting() returns table (
  reference text, kind text, reason text, words text, answer text, created_at timestamptz, about text, item uuid,
  exchange int, contact text, may_be_minor boolean
)
language sql stable set search_path = '' as $$
  select app.case_number(one), one.kind, one.reason, one.words, one.answer, one.created_at, student.username,
    one.item_id, exchange.number, one.contact, one.may_be_minor
  from app.cases one
  left join app.students student on student.id = one.about_id
  left join app.exchanges exchange on exchange.id = one.exchange_id
  where one.closed_at is null
  order by (one.kind = 'image') desc, (one.reason in ('unsafe', 'safety')) desc, one.created_at;
$$;

-- p_details holds the small optional fields of the form, for example { "Name": "Kim" }.
create function api.write_to_us_v1(p_key uuid, p_topic text, p_email text, p_words text, p_details jsonb default '{}')
returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  words text := btrim(coalesce(p_words, ''), E' \n\r\t');
  details text;
  one app.cases;
begin
  if words = '' or jsonb_typeof(p_details) is distinct from 'object' or exists (
    select 1 from jsonb_each_text(p_details) having count(*) > 6 or max(length(key)) > 60 or max(length(value)) > 300
  ) then
    raise exception 'case_invalid';
  end if;
  select string_agg(key || ': ' || btrim(value), E'\n') into details
  from jsonb_each_text(p_details) where btrim(value) <> '';
  one := app.new_case(p_key, jsonb_build_object(
    'kind', 'contact', 'reason', p_topic, 'words', concat_ws(E'\n\n', words, details),
    'contact', lower(btrim(p_email))
  ));
  return jsonb_build_object('number', app.case_number(one));
end;
$$;
grant execute on function api.write_to_us_v1(uuid, text, text, text, jsonb) to anon;

-- Campuses ------------------------------------------------------------------------------------------------

create table app.campus_requests (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  school text not null check (length(school) between 2 and 200),
  email text not null unique check (length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  wants_to_help boolean not null default false,
  created_at timestamptz not null default now()
);
alter table app.campus_requests enable row level security;
create index campus_requests_new on app.campus_requests (created_at);
comment on table app.campus_requests is
  'Only our team reads this. We promised: one email when we plan to open there, and nothing else.';

-- The answer never says whether an address was already there.
create function api.campus_request_v1(p_key uuid, p_school text, p_email text, p_wants_to_help boolean)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext('app.campus_requests'));
  if (select count(*) from app.campus_requests where created_at > now() - interval '1 day')
    >= app.most('campus_requests_per_day') then
    raise exception 'too_many_requests';
  end if;
  insert into app.campus_requests (request_key, school, email, wants_to_help)
  values (p_key, btrim(p_school), lower(btrim(p_email)), coalesce(p_wants_to_help, false))
  on conflict do nothing;
  return true;
exception when check_violation or not_null_violation then
  raise exception 'request_invalid';
end;
$$;
grant execute on function api.campus_request_v1(uuid, text, text, boolean) to anon;
