-- =========================================================================
-- WhatsApp Developer Gateway — Database Schema (Supabase PostgreSQL)
-- Multi-tenant API Keys, Atomic Daily Quotas, and Realtime Message Logs
-- =========================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Tracks user plans & daily limits)
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    email text not null,
    role text not null default 'user' check (role in ('user', 'admin', 'banned')),
    plan text not null default 'free' check (plan in ('free', 'basic', 'pro')),
    daily_limit int not null default 300, -- 300 Free, 1000 Basic (Rs. 100), 5000 Pro (Rs. 299)
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. API Keys Table (Stores SHA-256 hashed API keys)
create table if not exists public.api_keys (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    key_hash text not null unique,
    key_prefix text not null,
    name text not null default 'Production API Key',
    is_active boolean not null default true,
    last_used_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists idx_api_keys_hash on public.api_keys(key_hash);
create index if not exists idx_api_keys_user on public.api_keys(user_id);

-- 3. Daily Usage Table (Tracks per-day message counts)
create table if not exists public.daily_usage (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    usage_date date not null default current_date,
    count int not null default 0,
    updated_at timestamptz not null default now(),
    constraint uq_user_daily unique (user_id, usage_date)
);

create index if not exists idx_daily_usage_lookup on public.daily_usage(user_id, usage_date);

-- 4. Message Logs Table (Audit trail of dispatched messages)
create table if not exists public.message_logs (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    recipient text not null,
    message_preview text not null,
    status text not null check (status in ('delivered', 'failed', 'rejected')),
    message_id text,
    error text,
    created_at timestamptz not null default now()
);

create index if not exists idx_message_logs_user on public.message_logs(user_id, created_at desc);

-- 5. Atomic Quota Check & Increment Function (Prevents race conditions)
create or replace function public.check_and_increment_quota(p_user_id uuid)
returns jsonb
language plpgsql
security definer
as $$
declare
    v_plan text;
    v_limit int;
    v_today date := current_date;
    v_current_count int := 0;
begin
    -- Fetch user profile & limit
    select plan, daily_limit into v_plan, v_limit
    from public.profiles
    where id = p_user_id;

    if not found then
        return jsonb_build_object('allowed', false, 'error', 'Profile not found');
    end if;

    -- Upsert daily usage row with row lock
    insert into public.daily_usage (user_id, usage_date, count, updated_at)
    values (p_user_id, v_today, 0, now())
    on conflict (user_id, usage_date) do nothing;

    -- Lock row and get current count
    select count into v_current_count
    from public.daily_usage
    where user_id = p_user_id and usage_date = v_today
    for update;

    -- Check if limit is reached
    if v_current_count >= v_limit then
        return jsonb_build_object(
            'allowed', false,
            'plan', v_plan,
            'limit', v_limit,
            'used', v_current_count,
            'remaining', 0,
            'error', 'Daily quota exceeded. Upgrade to Pro for 200 messages/day.'
        );
    end if;

    -- Increment count
    update public.daily_usage
    set count = count + 1, updated_at = now()
    where user_id = p_user_id and usage_date = v_today;

    return jsonb_build_object(
        'allowed', true,
        'plan', v_plan,
        'limit', v_limit,
        'used', v_current_count + 1,
        'remaining', v_limit - (v_current_count + 1)
    );
end;
$$;

-- 6. Auto-Create Profile on Supabase Auth Signup Trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
    insert into public.profiles (id, email, role, plan, daily_limit)
    values (
        new.id,
        new.email,
        case when new.email = 'admin@5araang.in' then 'admin' else 'user' end,
        'free',
        5
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.api_keys enable row level security;
alter table public.daily_usage enable row level security;
alter table public.message_logs enable row level security;

-- Policies for Authenticated Users
create policy "Users can read own profile" on public.profiles
    for select using (auth.uid() = id);

create policy "Users can view own API keys" on public.api_keys
    for select using (auth.uid() = user_id);

create policy "Users can delete own API keys" on public.api_keys
    for delete using (auth.uid() = user_id);

create policy "Users can view own usage" on public.daily_usage
    for select using (auth.uid() = user_id);

create policy "Users can view own message logs" on public.message_logs
    for select using (auth.uid() = user_id);

-- =========================================================================
-- MIGRATION FOR EXISTING DATABASES (Run in Supabase SQL Editor)
-- =========================================================================
alter table public.profiles drop constraint if exists profiles_plan_check;
alter table public.profiles add constraint profiles_plan_check check (plan in ('free', 'basic', 'pro'));

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'admin', 'banned'));

alter table public.profiles alter column daily_limit set default 300;
update public.profiles set daily_limit = 300 where plan = 'free' and daily_limit < 300;
update public.profiles set daily_limit = 5000 where plan = 'pro' and daily_limit = 200;
