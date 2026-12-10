-- Change new Telegram Stars Premium invoices to 99 Stars while retaining legacy 199-Star renewals.
alter table public.premium_payments
  drop constraint if exists premium_payments_total_amount_check;

alter table public.premium_payments
  add constraint premium_payments_total_amount_check
  check (total_amount in (99, 199));

create or replace function public.record_telegram_stars_payment(
  p_charge_id text,
  p_telegram_user_id bigint,
  p_invoice_payload text,
  p_total_amount integer,
  p_is_recurring boolean,
  p_is_first_recurring boolean,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  if p_charge_id is null
    or length(p_charge_id) < 5
    or p_telegram_user_id is null
    or p_telegram_user_id <= 0
    or p_invoice_payload is null
    or length(p_invoice_payload) > 128
    or p_total_amount not in (99, 199)
    or p_is_recurring is not true
    or p_expires_at <= pg_catalog.now()
    or p_expires_at > pg_catalog.now() + interval '35 days'
  then
    raise exception 'invalid Telegram Stars Premium payment';
  end if;

  insert into public.premium_payments(
    telegram_payment_charge_id,
    telegram_user_id,
    invoice_payload,
    currency,
    total_amount,
    is_recurring,
    is_first_recurring,
    subscription_expires_at
  )
  values (
    p_charge_id,
    p_telegram_user_id,
    p_invoice_payload,
    'XTR',
    p_total_amount,
    p_is_recurring,
    coalesce(p_is_first_recurring, false),
    p_expires_at
  )
  on conflict (telegram_payment_charge_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  insert into public.premium_entitlements(
    telegram_user_id,
    status,
    source,
    starts_at,
    expires_at,
    telegram_payment_charge_id,
    subscription_charge_id,
    auto_renew,
    updated_at
  )
  values (
    p_telegram_user_id,
    'active',
    'telegram_stars',
    pg_catalog.now(),
    p_expires_at,
    p_charge_id,
    p_charge_id,
    true,
    pg_catalog.now()
  )
  on conflict (telegram_user_id) do update
  set
    status = 'active',
    source = 'telegram_stars',
    starts_at = coalesce(public.premium_entitlements.starts_at, excluded.starts_at),
    expires_at = greatest(
      coalesce(public.premium_entitlements.expires_at, '-infinity'::timestamptz),
      excluded.expires_at
    ),
    telegram_payment_charge_id = excluded.telegram_payment_charge_id,
    subscription_charge_id = case
      when coalesce(p_is_first_recurring, false)
        or public.premium_entitlements.subscription_charge_id is null
        or public.premium_entitlements.expires_at is null
        or public.premium_entitlements.expires_at <= pg_catalog.now()
        or public.premium_entitlements.status <> 'active'
      then p_charge_id
      else public.premium_entitlements.subscription_charge_id
    end,
    auto_renew = true,
    updated_at = pg_catalog.now();

  return true;
end;
$$;

revoke all on function public.record_telegram_stars_payment(text,bigint,text,integer,boolean,boolean,timestamptz)
  from public, anon, authenticated;
grant execute on function public.record_telegram_stars_payment(text,bigint,text,integer,boolean,boolean,timestamptz)
  to service_role;
