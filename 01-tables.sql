create table public.scored_leads (
  lead_key text primary key,
  company_name text,
  domain_key text,
  employees_min integer,
  employees_max integer,
  industry text,
  city text,
  country text,
  description text,
  linkedin_url text,
  status text not null check (status in ('scored', 'review', 'duplicate', 'excluded', 'out_of_icp')),
  status_reason text,
  missing_data text,
  score integer check (score between 1 and 100),
  score_reason text,
  is_test boolean not null default false,
  hubspot_company_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.excluded_accounts (
  domain_key text primary key,
  reason text not null
);

insert into public.excluded_accounts (domain_key, reason)
values ('birkenhof-cloud.example', 'Existing customer');

alter table public.scored_leads enable row level security;
alter table public.excluded_accounts enable row level security;

grant select, insert, update on public.scored_leads to service_role;
grant select on public.excluded_accounts to service_role;
