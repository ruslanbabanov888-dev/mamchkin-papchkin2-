-- Server-side RPCs for one-time Android linking and account entitlement checks.
create or replace function public.create_telegram_link_code(
  p_code_hash text,
  p_telegram_user_id bigint,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(p_telegram_user_id);

  if p_code_hash is null or length(p_code_hash) <> 64
     or p_telegram_user_id is null or p_telegram_user_id <= 0
     or p_expires_at <= pg_catalog.now()
     or p_expires_at > pg_catalog.now() + interval '11 minutes' then
    raise exception 'invalid link code parameters';
  end if;

  if exists (
    select 1 from public.telegram_link_codes
     where telegram_user_id = p_telegram_user_id
       and consumed_at is null
       and expires_at > pg_catalog.now()
       and created_at > pg_catalog.now() - interval '30 seconds'
  ) then
    return false;
  end if;

  delete from public.telegram_link_codes
   where telegram_user_id = p_telegram_user_id
     and (consumed_at is not null or expires_at <= pg_catalog.now() or consumed_at is null);

  insert into public.telegram_link_codes(code_hash, telegram_user_id, expires_at)
  values (p_code_hash, p_telegram_user_id, p_expires_at);
  return true;
end;
$$;

create or replace function public.get_user_entitlement(p_telegram_user_id bigint)
returns table (
  telegram_user_id bigint,
  is_premium boolean,
  premium_expires_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select p_telegram_user_id,
         coalesce(e.status = 'active' and (e.expires_at is null or e.expires_at > pg_catalog.now()), false),
         e.expires_at
    from (select 1) seed
    left join public.premium_entitlements e on e.telegram_user_id = p_telegram_user_id
   where p_telegram_user_id > 0;
$$;

revoke all on function public.create_telegram_link_code(text, bigint, timestamptz) from public, anon, authenticated;
revoke all on function public.get_user_entitlement(bigint) from public, anon, authenticated;
grant execute on function public.create_telegram_link_code(text, bigint, timestamptz) to service_role;
grant execute on function public.get_user_entitlement(bigint) to service_role;
