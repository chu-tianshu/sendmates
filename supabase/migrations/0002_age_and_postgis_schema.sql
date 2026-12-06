-- Record the 18+ confirmation with each consent.
alter table public.consents
  add column confirmed_18_plus boolean not null default false
  check (confirmed_18_plus);

-- Keep PostGIS out of the public schema so its reference table isn't exposed
-- through the API. Safe to recreate now: nothing depends on it yet.
create schema if not exists extensions;
drop extension if exists postgis;
create extension postgis with schema extensions;
