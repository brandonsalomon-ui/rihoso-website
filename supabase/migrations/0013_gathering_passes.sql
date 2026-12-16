-- Monthly gathering passes: people paying for 2027 monthly gatherings in advance.
-- $30 per month for verified members, $60 for everyone else (see src/lib/gatherings.ts).

create table public.gathering_passes (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200),
  phone text check (char_length(phone) <= 40),
  member boolean not null default false,
  -- e.g. {"2027-01","2027-03"}
  months text[] not null check (cardinality(months) between 1 and 12),
  unit_cents int not null check (unit_cents > 0),
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled', 'refunded')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gathering_passes_created_idx on public.gathering_passes (created_at desc);
create index gathering_passes_months_idx on public.gathering_passes using gin (months);

alter table public.gathering_passes enable row level security;
create policy "admins read gathering passes" on public.gathering_passes for select using (public.is_admin());
create trigger gathering_passes_updated_at before update on public.gathering_passes
  for each row execute function public.set_updated_at();
revoke insert, update, delete on public.gathering_passes from anon, authenticated;
