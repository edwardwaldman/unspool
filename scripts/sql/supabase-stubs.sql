-- The parts of a Supabase database the migrations expect, for loading them into a plain local Postgres (tests only).
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$;
do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
create schema auth;
create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, email_change text, email_confirmed_at timestamptz, created_at timestamptz not null default now());
create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table public._probe (id int); -- an early migration revokes on it
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
