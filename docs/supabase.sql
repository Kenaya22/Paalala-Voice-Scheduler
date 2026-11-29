-- Paalala cloud: accounts, sync and family sharing.
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- Safe to run more than once.

create extension if not exists pgcrypto;

-- ── tables ──────────────────────────────────────────────────────────────
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  avatar text,                       -- small JPEG data URL (≈20 KB)
  updated_at timestamptz not null default now()
);

create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,               -- personal items, expenses, budgets, settings
  updated_at timestamptz not null default now()
);

create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique,         -- 6-letter invite code
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid references public.families on delete cascade,
  user_id uuid references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);

create table if not exists public.family_items (
  id text primary key,
  family_id uuid not null references public.families on delete cascade,
  data jsonb not null,               -- one shared schedule item
  deleted boolean not null default false,
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists family_items_family on public.family_items (family_id, updated_at);

-- ── helpers ─────────────────────────────────────────────────────────────
create or replace function public.is_member(f uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from family_members where family_id = f and user_id = auth.uid());
$$;

create or replace function public.create_family(family_name text) returns public.families
language plpgsql security definer set search_path = public as $$
declare fam families; new_code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    new_code := upper(substr(translate(encode(gen_random_bytes(6), 'base64'), '+/=0O1Il', 'XYZ23456'), 1, 6));
    exit when not exists (select 1 from families where code = new_code);
  end loop;
  insert into families (name, code, created_by) values (family_name, new_code, auth.uid()) returning * into fam;
  insert into family_members (family_id, user_id) values (fam.id, auth.uid());
  return fam;
end $$;

create or replace function public.join_family(invite text) returns public.families
language plpgsql security definer set search_path = public as $$
declare fam families;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into fam from families where code = upper(trim(invite));
  if fam.id is null then raise exception 'Walang pamilyang may ganyang code'; end if;
  insert into family_members (family_id, user_id) values (fam.id, auth.uid()) on conflict do nothing;
  return fam;
end $$;

-- ── row-level security: everyone only sees their own data and their families ──
alter table public.profiles enable row level security;
alter table public.user_data enable row level security;
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.family_items enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "family can see profile" on public.profiles;
create policy "family can see profile" on public.profiles for select using (
  exists (select 1 from family_members a join family_members b on a.family_id = b.family_id
          where a.user_id = auth.uid() and b.user_id = profiles.id));

drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "members see family" on public.families;
create policy "members see family" on public.families for select using (public.is_member(id));

drop policy if exists "members see members" on public.family_members;
create policy "members see members" on public.family_members for select using (public.is_member(family_id));
drop policy if exists "leave family" on public.family_members;
create policy "leave family" on public.family_members for delete using (user_id = auth.uid());

drop policy if exists "members share items" on public.family_items;
create policy "members share items" on public.family_items for all
  using (public.is_member(family_id)) with check (public.is_member(family_id));

grant execute on function public.create_family(text) to authenticated;
grant execute on function public.join_family(text) to authenticated;
