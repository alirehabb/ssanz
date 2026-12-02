-- Durable lead storage for the Flintolabs funnels (optional; the webhook is the primary integration).
-- Run once in the Supabase SQL editor. RLS is enabled with NO policies, so the public anon key can read/write nothing;
-- only the server-side service-role key (SUPABASE_SERVICE_ROLE_KEY) can.
create table if not exists public.funnel_leads (
  lead_id        text primary key,
  funnel         text not null check (funnel in ('B2C', 'B2B')),
  offer          text,
  stage          text,
  lead           jsonb,
  answers        jsonb,
  attribution    jsonb,
  consent        jsonb,
  booking_status text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
alter table public.funnel_leads enable row level security;
create index if not exists funnel_leads_funnel_created on public.funnel_leads (funnel, created_at desc);
