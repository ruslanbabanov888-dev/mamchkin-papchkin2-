-- Premium account linking foundation.
-- Private account, entitlement, and device-token data only; never store family media here.

create table if not exists public.telegram_link_codes (
  code_hash text primary key,
  telegram_user_id bigint not null check (telegram_user_id > 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  check (expires_at > created_at)
);

create index if not exists telegram_link_codes_expiry_idx
  on public.telegram_link_codes (expires_at);

create table if not exists public.premium_entitlements (
  telegram_user_id bigint primary key check (telegram_user_id > 0),
  status text not null default 'inactive'
    check (status in ('active', 'inactive', 'revoked')),
  source text not null default 'telegram_stars'
    check (source in ('telegram_stars', 'admin', 'support')),
  starts_at timestamptz,
  expires_at timestamptz,
  telegram_payment_charge_id text unique,
  updated_at timestamptz not null default now(),
  check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table if not exists public.linked_devices (
  token_hash text primary key,
  telegram_user_id bigint not null check (telegram_user_id > 0),
  device_label text not null default 'Android',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  check (expires_at > created_at)
);

create index if not exists linked_devices_user_idx
  on public.linked_devices (telegram_user_id);

alter table public.telegram_link_codes enable row level security;
alter table public.premium_entitlements enable row level security;
alter table public.linked_devices enable row level security;

-- No direct client access. Edge Functions use the server-side service role.
revoke all on table public.telegram_link_codes from public, anon, authenticated;
revoke all on table public.premium_entitlements from public, anon, authenticated;
revoke all on table public.linked_devices from public, anon, authenticated;
grant all on table public.telegram_link_codes to service_role;
grant all on table public.premium_entitlements to service_role;
grant all on table public.linked_devices to service_role;

create or replace function public.consume_telegram_link_code(p_code_hash text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id bigint;
begin
  update public.telegram_link_codes
     set consumed_at = pg_catalog.now()
   where code_hash = p_code_hash
     and consumed_at is null
     and expires_at > pg_catalog.now()
  returning telegram_user_id into v_user_id;

  return v_user_id;
end;
$$;

create or replace function public.create_linked_device(
  p_token_hash text,
  p_telegram_user_id bigint,
  p_device_label text,
  p_expires_at timestamptz
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.linked_devices (token_hash, telegram_user_id, device_label, expires_at)
  values (p_token_hash, p_telegram_user_id, coalesce(nullif(p_device_label, ''), 'Android'), p_expires_at);
$$;

create or replace function public.get_device_entitlement(p_token_hash text)
returns table (
  telegram_user_id bigint,
  is_premium boolean,
  premium_expires_at timestamptz,
  is_admin boolean
)
language sql
security definer
set search_path = ''
as $$
  select d.telegram_user_id,
         coalesce(e.status = 'active' and (e.expires_at is null or e.expires_at > pg_catalog.now()), false),
         e.expires_at,
         false
    from public.linked_devices d
    left join public.premium_entitlements e on e.telegram_user_id = d.telegram_user_id
   where d.token_hash = p_token_hash
     and d.revoked_at is null
     and d.expires_at > pg_catalog.now()
   limit 1;
$$;

revoke all on function public.consume_telegram_link_code(text) from public, anon, authenticated;
revoke all on function public.create_linked_device(text, bigint, text, timestamptz) from public, anon, authenticated;
revoke all on function public.get_device_entitlement(text) from public, anon, authenticated;
grant execute on function public.consume_telegram_link_code(text) to service_role;
grant execute on function public.create_linked_device(text, bigint, text, timestamptz) to service_role;
grant execute on function public.get_device_entitlement(text) to service_role;

comment on table public.telegram_link_codes is
  'Short-lived, single-use Telegram-to-device link codes. Only a hash of the code is stored.';
comment on table public.premium_entitlements is
  'Server-authoritative Premium entitlement by Telegram user ID. Admin bypass is configured in Edge Function secrets, not client data.';
comment on table public.linked_devices is
  'Revocable device sessions linked to a Telegram account. Only a hash of the bearer token is stored.';
