create table public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 100),
  phone text not null check (char_length(phone) between 6 and 30),
  email text not null check (char_length(email) <= 200),
  company text not null check (char_length(company) between 1 and 150),
  industry text not null check (char_length(industry) <= 100),
  revenue text not null check (char_length(revenue) <= 50),
  goal text not null check (char_length(goal) between 1 and 1500),
  status text not null default 'new' check (status in ('new', 'called', 'meeting', 'irrelevant')),
  contacted_at timestamptz,
  score text check (score in ('hot', 'warm', 'cold')),
  score_reason text,
  opener text,
  notified_at timestamptz
);

create index leads_created_at_idx on public.leads (created_at desc);

create table public.login_attempts (
  id bigint generated always as identity primary key,
  ip text not null,
  created_at timestamptz not null default now()
);

create index login_attempts_ip_created_at_idx on public.login_attempts (ip, created_at desc);

-- Only the server (secret key) touches these tables: RLS on, no policies, no public grants.
alter table public.leads enable row level security;
alter table public.login_attempts enable row level security;

revoke all on public.leads, public.login_attempts from anon, authenticated;
grant select, insert, update, delete on public.leads, public.login_attempts to service_role;
