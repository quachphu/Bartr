-- People apply for a role on the website. Only our server adds an application, together with the resume.

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours', 'username_days',
  'letters_per_day', 'letters_per_sender', 'campus_requests_per_day',
  'applications_per_day', 'applications_per_sender'
));
insert into app.limits (name, most) values ('applications_per_day', 100), ('applications_per_sender', 5);

create table app.applications (
  id uuid primary key default gen_random_uuid(),
  request_key uuid not null unique,
  number int not null unique generated always as identity (start with 1001),
  role text not null check (role in ('engineer', 'designer', 'gtm', 'growth', 'future')),
  first_name text not null check (length(first_name) between 1 and 100),
  last_name text not null check (length(last_name) between 1 and 100),
  email text not null check (length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (length(phone) <= 40),
  link text check (length(link) <= 300),
  -- The question of that day, because we may change it later.
  question text not null check (length(question) between 1 and 300),
  answer text not null check (length(answer) between 1 and 2000),
  place text not null check (place in ('On campus', 'Remote', 'Both')),
  start_on text not null check (length(start_on) between 1 and 100),
  is_adult boolean not null,
  may_work_in_us boolean not null,
  may_contact boolean not null default false,
  resume_type text not null check (resume_type in ('pdf', 'docx')),
  -- Empty until the file is in the private storage.
  resume_stored_at timestamptz,
  created_at timestamptz not null default now(),
  -- Employers in California keep an application for four years (Government Code 12946).
  keep_until date not null default (now() + interval '4 years')::date
);
alter table app.applications enable row level security;
create index applications_new on app.applications (created_at);
create index applications_by_email on app.applications (email);
comment on table app.applications is
  'Only the people who decide about an application read this. No software scores or rejects anybody.';

create function api.new_application_v1(p_key uuid, p_application jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  one app.applications;
  given jsonb := p_application;
begin
  -- One at a time, so two applications cannot both be the last one that is allowed.
  perform pg_advisory_xact_lock(hashtext('app.applications'));
  select * into one from app.applications where request_key = p_key;
  if one.id is null then
    if (
      select count(*) >= app.most('applications_per_day')
        or count(*) filter (where email = lower(btrim(given ->> 'email'))) >= app.most('applications_per_sender')
      from app.applications where created_at > now() - interval '1 day'
    ) then
      raise exception 'too_many_applications';
    end if;
    insert into app.applications (
      request_key, role, first_name, last_name, email, phone, link, question, answer, place, start_on,
      is_adult, may_work_in_us, may_contact, resume_type
    ) values (
      p_key, given ->> 'role', btrim(given ->> 'first_name'), btrim(given ->> 'last_name'),
      lower(btrim(given ->> 'email')), nullif(btrim(given ->> 'phone'), ''), nullif(btrim(given ->> 'link'), ''),
      given ->> 'question', btrim(given ->> 'answer'), given ->> 'place', btrim(given ->> 'start_on'),
      (given ->> 'is_adult')::boolean, (given ->> 'may_work_in_us')::boolean,
      coalesce((given ->> 'may_contact')::boolean, false), given ->> 'resume_type'
    ) returning * into one;
  end if;
  return jsonb_build_object('id', one.id, 'number', 'A-' || one.number, 'resume_type', one.resume_type);
exception when check_violation or not_null_violation or invalid_text_representation then
  raise exception 'application_invalid';
end;
$$;
grant execute on function api.new_application_v1(uuid, jsonb) to service_role;

create function api.resume_stored_v1(p_id uuid) returns void
language sql volatile security definer set search_path = '' as $$
  update app.applications set resume_stored_at = coalesce(resume_stored_at, now()) where id = p_id;
$$;
grant execute on function api.resume_stored_v1(uuid) to service_role;

-- For our team, in the SQL editor. The file is in the private bucket "resumes".
create function app.applications_waiting() returns table (
  reference text, role text, name text, email text, phone text, link text, question text, answer text,
  place text, start_on text, is_adult boolean, may_work_in_us boolean, may_contact boolean, resume text,
  created_at timestamptz
)
language sql stable set search_path = '' as $$
  select 'A-' || number, one.role, first_name || ' ' || last_name, one.email, one.phone, one.link, one.question,
    one.answer, one.place, one.start_on, one.is_adult, one.may_work_in_us, one.may_contact,
    case when resume_stored_at is not null then id || '.' || resume_type end, one.created_at
  from app.applications one order by one.created_at;
$$;
