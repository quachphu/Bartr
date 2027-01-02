-- Part 8: reports, problems, questions and requests to our team. Figma 17.01 to 17.43 and 18.04 to 18.06.

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check check (name in (
  'photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together', 'saved_searches',
  'offers_per_day', 'answer_hours', 'meet_days', 'wait_minutes', 'plan_changes',
  'chats_per_day', 'messages_per_day', 'review_days',
  'cases_per_day', 'guest_reports_per_day', 'reports_to_hide', 'case_answer_hours'
));
insert into app.limits (name, most) values
  ('cases_per_day', 10), ('guest_reports_per_day', 100), ('reports_to_hide', 3), ('case_answer_hours', 48);

-- "held": our team looks at it. Nobody else sees it, and the owner cannot change or remove it.
alter table app.items drop constraint items_state_check;
alter table app.items add constraint items_state_check
  check (state in ('active', 'paused', 'removed', 'reserved', 'exchanged', 'held'));

alter table app.students add column paused_why text check (length(paused_why) between 1 and 500);

-- Cases ----------------------------------------------------------------------------------------------

-- Everything that a person of our team has to read, in one list.
create table app.cases (
  id uuid primary key default gen_random_uuid(),
  number int not null generated always as identity (start with 1001) unique,
  kind text not null check (kind in ('report', 'problem', 'image', 'help', 'data', 'review')),
  campus_id uuid references app.campuses (id),
  -- Empty for a guest, and after the student left BARTR.
  from_id uuid references app.students (id) on delete set null,
  about_id uuid references app.students (id) on delete set null,
  item_id uuid references app.items (id) on delete set null,
  chat_id uuid references app.chats (id) on delete set null,
  exchange_id uuid references app.exchanges (id) on delete set null,
  request_key uuid not null unique,
  reason text not null check (case kind
    when 'report' then reason in ('stolen', 'pay_outside', 'disrespectful', 'not_allowed')
    when 'problem' then reason in ('not_as_described', 'no_show', 'damaged', 'unsafe', 'other')
    when 'image' then reason = 'image'
    when 'help' then reason in ('exchange', 'account', 'app', 'other')
    when 'data' then reason in ('full_name', 'school_email', 'exchange_record', 'review', 'copy', 'other')
    when 'review' then reason = 'paused'
  end),
  words text not null default '' check (length(words) <= 2000),
  -- Only for a private image: how we reach the person, and the signed statement that the law asks for.
  contact text check (length(contact) between 3 and 200),
  signature text check (length(signature) between 2 and 100),
  may_be_minor boolean not null default false,
  created_at timestamptz not null default now(),
  answer text check (length(answer) <= 2000),
  agrees boolean,
  answered_at timestamptz,
  closed_at timestamptz,
  took_action boolean,
  outcome text check (length(outcome) between 1 and 1000),
  check ((closed_at is null) = (outcome is null) and (closed_at is null) = (took_action is null)),
  check (kind <> 'image' or (contact is not null and signature is not null and words <> '')),
  check (kind in ('report', 'problem') or words <> '')
);
create unique index cases_one_problem on app.cases (exchange_id, from_id) where kind = 'problem' and closed_at is null;
create index cases_open on app.cases (created_at) where closed_at is null;
create index cases_from on app.cases (from_id, created_at desc);
create index cases_about on app.cases (about_id);
create index cases_item on app.cases (item_id);
create index cases_chat on app.cases (chat_id);
create index cases_exchange on app.cases (exchange_id);
create index cases_campus on app.cases (campus_id);
alter table app.cases enable row level security;
create policy own_row on app.cases for select to authenticated using (from_id = (select auth.uid()));
comment on table app.cases is 'A person answers these. Look at app.cases_waiting() every day until the staff tool exists.';

-- Photos for our team lie in the same private storage as the photos of a handoff.
alter table app.exchange_photos alter column exchange_id drop not null;
alter table app.exchange_photos add column case_id uuid references app.cases (id) on delete cascade;
alter table app.exchange_photos add check (num_nonnulls(exchange_id, case_id) = 1);
create index exchange_photos_case on app.exchange_photos (case_id);

alter table app.notices drop constraint notices_kind_check;
alter table app.notices add constraint notices_kind_check check (kind in (
  'search_match', 'swap_offer', 'gift_request', 'offer_accepted', 'offer_declined', 'not_chosen', 'item_gone',
  'item_changed', 'plan_new', 'plan_agreed', 'late', 'arrived', 'missed', 'exchange_ended', 'exchange_done',
  'problem_new', 'problem_answered', 'case_decided', 'item_held', 'account_paused'
));

-- Helpers --------------------------------------------------------------------------------------------

create function app.case_number(p_case app.cases) returns text
language sql immutable set search_path = '' as $$
  select case p_case.kind
    when 'report' then 'R-' when 'problem' then 'P-' when 'image' then 'I-' when 'help' then 'H-'
    when 'data' then 'Q-' else 'V-'
  end || p_case.number;
$$;

-- The other student of an exchange reads a problem, but never that somebody did not feel safe.
create function app.reads_case(p_case app.cases, p_student uuid) returns boolean
language sql immutable set search_path = '' as $$
  select p_case.from_id = p_student
    or (p_case.kind = 'problem' and p_case.reason <> 'unsafe' and p_case.about_id = p_student);
$$;

create function app.my_case(p_me uuid, p_id uuid) returns app.cases
language plpgsql volatile set search_path = '' as $$
declare
  one app.cases;
begin
  select * into one from app.cases where id = p_id for update;
  if not coalesce(app.reads_case(one, p_me), false) then raise exception 'not_found'; end if;
  return one;
end;
$$;

create function app.case_json(p_case app.cases, p_me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_case.id, 'number', app.case_number(p_case), 'kind', p_case.kind, 'reason', p_case.reason,
    'words', p_case.words, 'is_mine', p_case.from_id is not distinct from p_me,
    'state', case when p_case.closed_at is null then 'open' else 'closed' end,
    'created_at', p_case.created_at, 'exchange_id', p_case.exchange_id,
    'item', (select app.card(item) from app.items item where item.id = p_case.item_id),
    'other', case when p_case.kind = 'problem' then
      app.person(case when p_case.from_id = p_me then p_case.about_id else p_case.from_id end)
    end,
    'asks_other', p_case.kind = 'problem' and p_case.reason <> 'unsafe',
    'answer_by', p_case.created_at + make_interval(hours => app.most('case_answer_hours')),
    'can_answer', p_case.kind = 'problem' and p_case.about_id is not distinct from p_me
      and p_case.answered_at is null and p_case.closed_at is null,
    'answer', p_case.answer, 'agrees', p_case.agrees, 'answered_at', p_case.answered_at,
    'closed_at', p_case.closed_at, 'took_action', p_case.took_action, 'outcome', p_case.outcome
  );
$$;

-- Writes one case. Everything about it was checked before. The same key twice gives the same case.
create function app.new_case(p_key uuid, p_case jsonb) returns app.cases
language plpgsql volatile set search_path = '' as $$
declare
  me uuid := auth.uid();
  one app.cases;
begin
  select * into one from app.cases where request_key = p_key and from_id is not distinct from me;
  if one.id is not null then return one; end if;
  -- A private image is never refused because of a number.
  if p_case ->> 'kind' <> 'image' then
    if me is not null then perform 1 from app.students where id = me for update; end if;
    if (
      select count(*) from app.cases where from_id is not distinct from me and kind <> 'image'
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

-- Hides an item from everybody until a person has looked at it.
create function app.hold_item(p_item uuid) returns void
language plpgsql volatile set search_path = '' as $$
declare
  owner uuid;
begin
  update app.items set state = 'held', changed_at = now() where id = p_item and state in ('active', 'paused')
  returning owner_id into owner;
  if owner is not null then
    perform app.end_offers(p_item, null, 'item_gone');
    perform app.tell(owner, 'item_held', jsonb_build_object('item_id', p_item));
  end if;
end;
$$;

-- Doors: for a guest and for a student ---------------------------------------------------------------

-- p_about has one of item_id, username or chat_id. Nobody but our team learns who sent it.
create function api.report_v1(p_key uuid, p_about jsonb, p_reason text, p_words text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.viewer();
  item app.items;
  chat app.chats;
  about app.students;
  one app.cases;
begin
  if p_about ? 'item_id' then
    select * into item from app.items where id = (p_about ->> 'item_id')::uuid and (
      state = 'active' or (me is not null and state in ('paused', 'reserved', 'exchanged', 'held'))
    );
  elsif me is not null and p_about ? 'chat_id' then
    chat := app.my_chat(me, (p_about ->> 'chat_id')::uuid);
  end if;
  select * into about from app.students student where student.id is distinct from me and case
    when item.id is not null then student.id = item.owner_id
    when chat.id is not null then student.id in (chat.owner_id, chat.asker_id)
    else me is not null and student.username = lower(p_about ->> 'username')
  end and (me is null or student.campus_id = (select campus_id from app.students where id = me));
  if about.id is null then raise exception 'not_found'; end if;

  one := app.new_case(p_key, jsonb_build_object(
    'kind', 'report', 'reason', p_reason, 'words', p_words, 'campus_id', about.campus_id, 'about_id', about.id,
    'item_id', item.id, 'chat_id', chat.id
  ));
  if me is not null and item.id is not null then
    insert into app.hidden_items (student_id, item_id) values (me, item.id)
    on conflict (student_id, item_id) do update set is_on = true;
    if (
      select count(distinct from_id) from app.cases
      where item_id = item.id and kind = 'report' and closed_at is null
    ) >= app.most('reports_to_hide') then
      perform app.hold_item(item.id);
    end if;
  end if;
  return jsonb_build_object('id', one.id, 'number', app.case_number(one));
end;
$$;
grant execute on function api.report_v1(uuid, jsonb, text, text) to anon, authenticated;

-- The law asks for this door, also for people without an account. We read these first.
create function api.image_request_v1(
  p_key uuid, p_where text, p_contact text, p_may_be_minor boolean, p_signature text, p_is_true boolean
) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  one app.cases;
begin
  if p_is_true is distinct from true then raise exception 'case_invalid'; end if;
  one := app.new_case(p_key, jsonb_build_object(
    'kind', 'image', 'reason', 'image', 'words', p_where, 'contact', p_contact, 'signature', p_signature,
    'may_be_minor', p_may_be_minor, 'campus_id', (select campus_id from app.students where id = auth.uid())
  ));
  return jsonb_build_object('id', one.id, 'number', app.case_number(one));
end;
$$;
grant execute on function api.image_request_v1(uuid, text, text, boolean, text, boolean) to anon, authenticated;

-- Doors: for a student ---------------------------------------------------------------------------------

create function api.problem_v1(p_key uuid, p_exchange_id uuid, p_reason text, p_words text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  exchange app.exchanges := app.my_exchange(me, p_exchange_id, false);
  item uuid;
  one app.cases;
begin
  select * into one from app.cases
  where exchange_id = exchange.id and from_id = me and kind = 'problem' and closed_at is null;
  if one.id is null then
    select item_id into item from app.offers where id = exchange.offer_id;
    one := app.new_case(p_key, jsonb_build_object(
      'kind', 'problem', 'reason', p_reason, 'words', p_words, 'campus_id', exchange.campus_id,
      'about_id', app.other(exchange, me), 'item_id', item, 'exchange_id', exchange.id
    ));
    if one.reason <> 'unsafe' then
      perform app.tell(one.about_id, 'problem_new', jsonb_build_object('case_id', one.id, 'item_id', item), me);
    end if;
  end if;
  return app.case_json(one, me);
end;
$$;
grant execute on function api.problem_v1(uuid, uuid, text, text) to authenticated;

create function api.ask_team_v1(p_key uuid, p_kind text, p_topic text, p_words text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  one app.cases;
begin
  if p_kind is null or p_kind not in ('help', 'data', 'review') then raise exception 'case_invalid'; end if;
  one := app.new_case(p_key, jsonb_build_object(
    'kind', p_kind, 'reason', p_topic, 'words', p_words,
    'campus_id', (select campus_id from app.students where id = me)
  ));
  return app.case_json(one, me);
end;
$$;
grant execute on function api.ask_team_v1(uuid, text, text, text) to authenticated;

create function api.my_cases_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app.case_json(one, me.id) order by one.created_at desc, one.number desc), '[]')
  from (select app.member() as id) as me
  join app.cases one on one.from_id = me.id or one.about_id = me.id
  where app.reads_case(one, me.id);
$$;
grant execute on function api.my_cases_v1() to authenticated;

create function api.case_v1(p_case_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  return app.case_json(app.my_case(me, p_case_id), me);
end;
$$;
grant execute on function api.case_v1(uuid) to authenticated;

create function api.answer_case_v1(p_case_id uuid, p_words text, p_agrees boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  one app.cases := app.my_case(me, p_case_id);
begin
  if one.about_id is distinct from me then raise exception 'not_found'; end if;
  if one.answered_at is not null then return app.case_json(one, me); end if;
  if one.closed_at is not null then raise exception 'case_closed'; end if;
  if not coalesce(p_agrees, false) and btrim(coalesce(p_words, '')) = '' then raise exception 'case_invalid'; end if;
  update app.cases set answer = btrim(coalesce(p_words, '')), agrees = coalesce(p_agrees, false), answered_at = now()
  where id = one.id returning * into one;
  perform app.tell(one.from_id, 'problem_answered', jsonb_build_object('case_id', one.id, 'item_id', one.item_id), me);
  return app.case_json(one, me);
end;
$$;
grant execute on function api.answer_case_v1(uuid, text, boolean) to authenticated;

-- Photos of a case. Only our server asks, after it checked who the student is.
create function api.new_case_photo_v1(p_student uuid, p_case uuid) returns uuid
language plpgsql volatile security definer set search_path = '' as $$
declare
  one app.cases := app.my_case(p_student, p_case);
  photo uuid;
begin
  if one.closed_at is not null then raise exception 'case_closed'; end if;
  if (select count(*) from app.exchange_photos where case_id = one.id and by_id = p_student) >= 6 then
    raise exception 'too_many_photos';
  end if;
  insert into app.exchange_photos (case_id, by_id) values (one.id, p_student) returning id into photo;
  return photo;
end;
$$;
grant execute on function api.new_case_photo_v1(uuid, uuid) to service_role;

create function api.case_photos_v1(p_student uuid, p_case uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform app.my_case(p_student, p_case);
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'item_id', null, 'is_mine', by_id is not distinct from p_student,
      'taken_at', stored_at) order by stored_at, id), '[]')
    from app.exchange_photos where case_id = p_case and stored_at is not null
  );
end;
$$;
grant execute on function api.case_photos_v1(uuid, uuid) to service_role;

-- For a person of our team, in the SQL editor, until the staff tool exists ------------------------------

create function app.cases_waiting() returns table (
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
  order by (one.kind = 'image') desc, (one.reason = 'unsafe') desc, one.created_at;
$$;

create function app.decide(p_number int, p_action boolean, p_outcome text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  one app.cases;
begin
  update app.cases set closed_at = now(), took_action = p_action, outcome = p_outcome
  where number = p_number and closed_at is null returning * into one;
  if one.id is null then raise exception 'not_found'; end if;
  perform app.tell(one.from_id, 'case_decided', jsonb_build_object('case_id', one.id, 'item_id', one.item_id));
  if one.kind = 'problem' and one.reason <> 'unsafe' then
    perform app.tell(one.about_id, 'case_decided', jsonb_build_object('case_id', one.id, 'item_id', one.item_id));
  end if;
end;
$$;

create function app.show_item(p_item uuid) returns void
language sql volatile set search_path = '' as $$
  update app.items set state = 'active', changed_at = now() where id = p_item and state = 'held';
$$;

create function app.pause_student(p_username text, p_why text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  student uuid;
begin
  update app.students set paused_why = p_why where username = lower(p_username) returning id into student;
  if student is null or p_why is null then raise exception 'not_found'; end if;
  perform app.end_offers(id, null, 'item_gone') from app.items where owner_id = student and state in ('active', 'paused');
  update app.items set state = 'held', changed_at = now() where owner_id = student and state in ('active', 'paused');
  update app.offers set state = 'withdrawn', answered_at = now() where asker_id = student and state = 'waiting';
  perform app.tell(student, 'account_paused', '{}');
end;
$$;

-- The listings come back as paused. So the student decides when people see them again.
create function app.resume_student(p_username text) returns void
language plpgsql volatile set search_path = '' as $$
declare
  student uuid;
begin
  update app.students set paused_why = null where username = lower(p_username) returning id into student;
  if student is null then raise exception 'not_found'; end if;
  update app.items item set state = 'paused', changed_at = now()
  where item.owner_id = student and item.state = 'held' and not exists (
    select 1 from app.cases where item_id = item.id and kind = 'report' and closed_at is null
  );
end;
$$;

-- A paused student finishes what is open, and starts nothing new. One wall for every door.
create function app.refuse_paused() returns trigger
language plpgsql volatile set search_path = '' as $$
begin
  if exists (select 1 from app.students where id = auth.uid() and paused_why is not null) then
    raise exception 'account_paused';
  end if;
  return new;
end;
$$;
create trigger refuse_paused before insert on app.items for each row execute function app.refuse_paused();
create trigger refuse_paused_again before update of state on app.items for each row
  when (new.state = 'active' and old.state = 'paused') execute function app.refuse_paused();
create trigger refuse_paused before insert on app.offers for each row execute function app.refuse_paused();
create trigger refuse_paused before insert on app.chats for each row execute function app.refuse_paused();

-- The same doors as before, with more behind them --------------------------------------------------------

-- New: what our team looks at stays as it is.
create or replace function app.own_item(p_student uuid, p_item_id uuid) returns app.items
language plpgsql volatile set search_path = '' as $$
declare
  item app.items;
begin
  select * into item from app.items where id = p_item_id and owner_id = p_student for update;
  if item.id is null then raise exception 'not_found'; end if;
  if item.state in ('reserved', 'exchanged') then raise exception 'item_reserved'; end if;
  if item.state = 'held' then raise exception 'item_held'; end if;
  return item;
end;
$$;

-- New: the reason of a pause.
create or replace function app.me(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(
    (
      select jsonb_build_object(
        'state', case when student.promises_at is null then 'promises' else 'active' end,
        'preferred_name', student.preferred_name,
        'username', student.username,
        'campus', campus.short_name,
        'news', student.wants_news,
        'ai_allowed', student.ai_allowed,
        'paused_why', student.paused_why
      )
      from app.students student
      join app.campuses campus on campus.id = student.campus_id
      where student.id = p_student
    ),
    jsonb_build_object('state', 'new')
  );
$$;

-- New: the photos of a removed listing stay while a report about it is open.
create or replace function api.photos_to_delete_v1() returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(id), '{}') from (
    select photo.id from app.photos photo
    left join app.items item on item.id = photo.item_id
    where photo.deleted_at is null and (
      (item.state = 'removed' and not exists (select 1 from app.cases where item_id = item.id and closed_at is null))
      or (item.id is null and photo.created_at < now() - interval '1 day')
    )
    order by photo.created_at limit 50
  ) as old;
$$;
