-- ResQNet academic prototype schema
-- Apply in the Supabase SQL Editor. Review and adapt RLS before production use.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'requester' check (role in ('requester','volunteer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.volunteer_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  skills text[] not null default '{}',
  service_area text,
  is_available boolean not null default false,
  is_verified boolean not null default false
);

create table if not exists public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text unique not null,
  requester_id uuid references public.profiles(id),
  category text not null,
  description text not null,
  location_text text not null,
  latitude double precision,
  longitude double precision,
  priority text not null default 'Normal' check (priority in ('Normal','High','Urgent')),
  status text not null default 'Submitted',
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  volunteer_id uuid not null references public.profiles(id),
  status text not null default 'Accepted',
  accepted_at timestamptz not null default now(),
  unique(request_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.service_directory (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  address text not null,
  phone text,
  latitude double precision,
  longitude double precision,
  verified boolean not null default false
);

create table if not exists public.request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.emergency_requests(id) on delete cascade,
  status text not null,
  changed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_analyses (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.emergency_requests(id) on delete cascade,
  suggested_category text,
  explanation text,
  model_label text not null default 'rule-based-demo',
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  action text not null,
  target_type text,
  target_id text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.volunteer_profiles enable row level security;
alter table public.emergency_requests enable row level security;
alter table public.assignments enable row level security;
alter table public.notifications enable row level security;
alter table public.service_directory enable row level security;
alter table public.request_status_history enable row level security;
alter table public.ai_analyses enable row level security;
alter table public.audit_logs enable row level security;

-- Baseline policies for a prototype. Add robust role/ownership helper functions,
-- admin policies, and stricter write controls before any real deployment.
create policy "profiles read authenticated" on public.profiles for select to authenticated using (true);
create policy "profile self update" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "volunteer profiles read authenticated" on public.volunteer_profiles for select to authenticated using (true);
create policy "requests read authenticated" on public.emergency_requests for select to authenticated using (true);
create policy "requester create own requests" on public.emergency_requests for insert to authenticated with check (auth.uid() = requester_id);
create policy "assignments read authenticated" on public.assignments for select to authenticated using (true);
create policy "notifications own read" on public.notifications for select to authenticated using (auth.uid() = user_id);
create policy "services public read" on public.service_directory for select to authenticated using (true);
create policy "status history read authenticated" on public.request_status_history for select to authenticated using (true);
create policy "ai analyses read authenticated" on public.ai_analyses for select to authenticated using (true);
create policy "audit logs admin only" on public.audit_logs for select to authenticated using (
  exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

-- IMPORTANT: This starter policy set is intentionally conservative/incomplete.
-- Add secure RPCs for atomic volunteer acceptance and admin-only mutations.
