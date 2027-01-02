-- What the app must know when it opens: is this version too old, and did a document change?
-- Figma 18.03 and 18.15.

-- The oldest version of the app that may still be used ---------------------------------------------------

create table app.app_versions (
  platform text primary key check (platform in ('ios', 'android')),
  oldest text not null default '0.0.0' check (oldest ~ '^\d{1,4}\.\d{1,4}\.\d{1,4}$'),
  -- The page of BARTR in the store. Empty until the app is there.
  store_url text check (store_url like 'https://%')
);
alter table app.app_versions enable row level security;
comment on table app.app_versions is 'A person raises "oldest" after a security problem, and together with every new document.';
insert into app.app_versions (platform) values ('ios'), ('android');

-- Documents that changed -----------------------------------------------------------------------------------

alter table app.policy_versions add column valid_from date;
-- What is different, in short words: [{"title": "Loans", "text": "Loans last up to 72 hours"}]
alter table app.policy_versions add column changes jsonb not null default '[]'
  check (jsonb_typeof(changes) = 'array' and jsonb_array_length(changes) <= 5);

-- The newest version of each document that this student has not agreed to, with every change since the last "yes".
create function app.new_policies(p_student uuid) returns jsonb
language sql stable set search_path = '' as $$
  with published as (
    select * from app.policy_versions where published_at <= now()
  ), newest as (
    select distinct on (document) * from published order by document, published_at desc, version desc
  ), agreed as (
    select mine.document, max(published.published_at) as up_to
    from app.agreements mine join published using (document, version)
    where mine.student_id = p_student group by mine.document
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'document', newest.document, 'version', newest.version, 'valid_from', newest.valid_from,
    'changes', (
      select coalesce(jsonb_agg(change.value order by missed.published_at, change.position), '[]')
      from published missed cross join lateral jsonb_array_elements(missed.changes) with ordinality as change (value, position)
      where missed.document = newest.document and missed.published_at > coalesce(agreed.up_to, '-infinity')
    )
  ) order by newest.document), '[]')
  from newest left join agreed using (document)
  where newest.published_at > coalesce(agreed.up_to, '-infinity');
$$;

-- New: the documents that changed.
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
        'paused_why', student.paused_why,
        'new_policies', app.new_policies(student.id)
      )
      from app.students student
      join app.campuses campus on campus.id = student.campus_id
      where student.id = p_student
    ),
    jsonb_build_object('state', 'new')
  );
$$;

-- The student agrees to exactly the versions on the screen, such as {"terms": "3"}. Twice is the same as once.
create function api.agree_policies_v1(p_versions jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := app.member();
  open_ones jsonb;
begin
  select coalesce(jsonb_object_agg(one ->> 'document', one ->> 'version'), '{}') into open_ones
  from jsonb_array_elements(app.new_policies(me)) as one;
  if open_ones <> '{}' then
    if open_ones is distinct from p_versions then raise exception 'policies_changed'; end if;
    insert into app.agreements (student_id, document, version)
    select me, document, version from jsonb_each_text(open_ones) as policy (document, version)
    on conflict do nothing;
  end if;
  return app.me(me);
end;
$$;
grant execute on function api.agree_policies_v1(jsonb) to authenticated;

-- New: the oldest versions, which the app compares with itself.
create or replace function api.start_v1() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'apps', (
      select jsonb_object_agg(platform, jsonb_build_object('oldest', oldest, 'store_url', store_url))
      from app.app_versions
    ),
    'switches', (
      select jsonb_object_agg(
        flag.name,
        -- Borrowing uses payments, so it cannot be on alone.
        flag.is_on and (flag.name <> 'borrowing' or exists (
          select 1 from app.feature_flags where name = 'paid_deals' and is_on
        ))
      )
      from app.feature_flags flag
    ),
    'prices', (
      select jsonb_object_agg(kind, jsonb_build_object(
        'percent_hundredths', percent_hundredths, 'fixed_cents', fixed_cents
      ))
      from app.price_rules
    ),
    'policies', (
      select jsonb_object_agg(document, version)
      from (
        select distinct on (document) document, version
        from app.policy_versions where published_at <= now()
        order by document, published_at desc, version desc
      ) as newest
    ),
    'campuses', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', campus.name,
        'is_open', campus.is_open,
        'email_endings', (
          select coalesce(jsonb_agg(ending order by ending), '[]')
          from app.campus_email_endings where campus_id = campus.id
        )
      ) order by campus.name), '[]')
      from app.campuses campus
    )
  );
$$;
