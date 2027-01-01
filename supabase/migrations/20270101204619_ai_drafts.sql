-- AI prepares a first draft of a listing. Figma 4.01, 4.04 and 16.15.
--
-- The phone sends photos to our server function `listing-draft`. The function asks here first, so the
-- permission, the switch and the limits are decided in one place. We do not keep the photos of a draft.

alter table app.feature_flags drop constraint feature_flags_name_check;
alter table app.feature_flags add constraint feature_flags_name_check
  check (name in ('paid_deals', 'borrowing', 'new_sellers', 'ai_drafts'));
insert into app.feature_flags (name) values ('ai_drafts');

alter table app.limits drop constraint limits_name_check;
alter table app.limits add constraint limits_name_check
  check (name in ('photos_per_day', 'ai_drafts_per_day', 'ai_drafts_per_day_together'));
insert into app.limits (name, most) values ('ai_drafts_per_day', 20), ('ai_drafts_per_day_together', 500);

-- Empty until the student answers. The time shows when we got the answer.
alter table app.students add column ai_allowed boolean;
alter table app.students add column ai_answered_at timestamptz;

create table app.ai_drafts (
  student_id uuid not null references app.students (id) on delete cascade,
  request_key uuid not null,
  started_at timestamptz not null default now(),
  tries int not null default 1,
  outcome text check (outcome in ('done', 'failed')),
  draft jsonb,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  primary key (student_id, request_key)
);
create index ai_drafts_day on app.ai_drafts (started_at);
alter table app.ai_drafts enable row level security;
create policy own_row on app.ai_drafts for select to authenticated using (student_id = (select auth.uid()));

-- The same as before, and the answer about AI.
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
        'ai_allowed', student.ai_allowed
      )
      from app.students student
      join app.campuses campus on campus.id = student.campus_id
      where student.id = p_student
    ),
    jsonb_build_object('state', 'new')
  );
$$;

create function api.allow_ai_v1(p_allowed boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
begin
  update app.students set ai_allowed = p_allowed, ai_answered_at = now() where id = me;
  return app.me(me);
end;
$$;
grant execute on function api.allow_ai_v1(boolean) to authenticated;

-- May this student ask AI now? Returns the choices that AI can pick from, or the draft that already exists.
create function api.start_ai_draft_v1(p_student uuid, p_key uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  allowed boolean;
  old app.ai_drafts;
begin
  if not exists (select 1 from app.feature_flags where name = 'ai_drafts' and is_on) then
    raise exception 'ai_off';
  end if;
  -- The lock makes a second request of the same student wait, so the count is right.
  select ai_allowed into allowed from app.students
  where id = p_student and promises_at is not null for update;
  if allowed is not true then
    raise exception 'ai_not_allowed';
  end if;

  select * into old from app.ai_drafts where student_id = p_student and request_key = p_key;
  if old.outcome is distinct from 'done' then
    if old.outcome is null and old.started_at > now() - interval '1 minute' then
      raise exception 'ai_busy';
    end if;
    -- Every try costs money, also a failed one.
    if (select sum(tries) from app.ai_drafts where student_id = p_student and started_at > now() - interval '1 day')
        >= (select most from app.limits where name = 'ai_drafts_per_day')
      or (select sum(tries) from app.ai_drafts where started_at > now() - interval '1 day')
        >= (select most from app.limits where name = 'ai_drafts_per_day_together') then
      raise exception 'ai_limit';
    end if;
    insert into app.ai_drafts as existing (student_id, request_key) values (p_student, p_key)
    on conflict (student_id, request_key) do update set started_at = now(), tries = existing.tries + 1, outcome = null;
  end if;

  return jsonb_build_object('draft', old.draft, 'choices', (
    select jsonb_object_agg(kind, list)
    from (select kind, jsonb_agg(value order by position) as list from app.item_choices group by kind) as choices
  ));
end;
$$;
grant execute on function api.start_ai_draft_v1(uuid, uuid) to service_role;

create function api.finish_ai_draft_v1(
  p_student uuid, p_key uuid, p_outcome text, p_draft jsonb, p_input_tokens int, p_output_tokens int
) returns void
language sql volatile security definer set search_path = '' as $$
  update app.ai_drafts set
    outcome = p_outcome, draft = p_draft,
    input_tokens = input_tokens + p_input_tokens, output_tokens = output_tokens + p_output_tokens
  where student_id = p_student and request_key = p_key;
$$;
grant execute on function api.finish_ai_draft_v1(uuid, uuid, text, jsonb, int, int) to service_role;
