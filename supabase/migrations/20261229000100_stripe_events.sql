-- Stripe tells us about payments with events. This is where they arrive.
-- Only ids are kept. A worker asks Stripe for the newest details, so events that come late or
-- in the wrong order cannot do harm, and no personal data is copied here.

create table app.stripe_events (
  id text primary key check (id like 'evt\_%'),
  type text not null,
  object_id text,
  livemode boolean not null,
  created_at timestamptz not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table app.stripe_events enable row level security;

comment on table app.stripe_events is 'Each Stripe event once. processed_at is empty until a worker finishes it.';

-- The worker looks for unfinished events, oldest first.
create index stripe_events_waiting on app.stripe_events (received_at) where processed_at is null;

-- Returns true for a new event and false for one we already have.
create function api.record_stripe_event_v1(
  p_id text,
  p_type text,
  p_object_id text,
  p_created_at timestamptz,
  p_livemode boolean
)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with saved as (
    insert into app.stripe_events (id, type, object_id, created_at, livemode)
    values (p_id, p_type, p_object_id, p_created_at, p_livemode)
    on conflict (id) do nothing
    returning 1
  )
  select exists (select 1 from saved);
$$;

grant execute on function api.record_stripe_event_v1(text, text, text, timestamptz, boolean) to service_role;
