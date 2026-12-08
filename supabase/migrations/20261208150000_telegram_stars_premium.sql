-- Telegram Stars recurring Premium subscription and idempotent payment ledger.
alter table public.premium_entitlements add column if not exists auto_renew boolean not null default false;
alter table public.premium_entitlements add column if not exists subscription_charge_id text;
create table if not exists public.premium_payments (
 telegram_payment_charge_id text primary key,
 telegram_user_id bigint not null check (telegram_user_id > 0),
 invoice_payload text not null,
 currency text not null check (currency = 'XTR'),
 total_amount integer not null check (total_amount = 199),
 is_recurring boolean not null,
 is_first_recurring boolean not null default false,
 subscription_expires_at timestamptz not null,
 created_at timestamptz not null default now(),
 refunded_at timestamptz
);
create index if not exists premium_payments_user_created_idx on public.premium_payments (telegram_user_id, created_at desc);
alter table public.premium_payments enable row level security;
revoke all on table public.premium_payments from public, anon, authenticated;
grant all on table public.premium_payments to service_role;
create or replace function public.record_telegram_stars_payment(p_charge_id text,p_telegram_user_id bigint,p_invoice_payload text,p_total_amount integer,p_is_recurring boolean,p_is_first_recurring boolean,p_expires_at timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_inserted integer;
begin
 if p_charge_id is null or length(p_charge_id)<5 or p_telegram_user_id is null or p_telegram_user_id<=0 or p_invoice_payload is null or length(p_invoice_payload)>128 or p_total_amount<>199 or p_is_recurring is not true or p_expires_at<=pg_catalog.now() or p_expires_at>pg_catalog.now()+interval '35 days' then raise exception 'invalid Telegram Stars Premium payment'; end if;
 insert into public.premium_payments(telegram_payment_charge_id,telegram_user_id,invoice_payload,currency,total_amount,is_recurring,is_first_recurring,subscription_expires_at) values(p_charge_id,p_telegram_user_id,p_invoice_payload,'XTR',p_total_amount,p_is_recurring,coalesce(p_is_first_recurring,false),p_expires_at) on conflict(telegram_payment_charge_id) do nothing;
 get diagnostics v_inserted = row_count; if v_inserted=0 then return false; end if;
 insert into public.premium_entitlements(telegram_user_id,status,source,starts_at,expires_at,telegram_payment_charge_id,subscription_charge_id,auto_renew,updated_at) values(p_telegram_user_id,'active','telegram_stars',pg_catalog.now(),p_expires_at,p_charge_id,case when coalesce(p_is_first_recurring,false) then p_charge_id else null end,true,pg_catalog.now())
 on conflict(telegram_user_id) do update set status='active',source='telegram_stars',starts_at=coalesce(public.premium_entitlements.starts_at,excluded.starts_at),expires_at=greatest(coalesce(public.premium_entitlements.expires_at,'-infinity'::timestamptz),excluded.expires_at),telegram_payment_charge_id=excluded.telegram_payment_charge_id,subscription_charge_id=case when coalesce(p_is_first_recurring,false) or public.premium_entitlements.subscription_charge_id is null or public.premium_entitlements.expires_at is null or public.premium_entitlements.expires_at<=pg_catalog.now() or public.premium_entitlements.status<>'active' then p_charge_id else public.premium_entitlements.subscription_charge_id end,auto_renew=true,updated_at=pg_catalog.now();
 return true;
end; $$;
create or replace function public.mark_telegram_stars_subscription_cancelled(p_telegram_user_id bigint,p_charge_id text)
returns void language sql security definer set search_path = '' as $$
 update public.premium_entitlements set auto_renew=false,updated_at=pg_catalog.now() where telegram_user_id=p_telegram_user_id and subscription_charge_id=p_charge_id and status='active';
$$;
revoke all on function public.record_telegram_stars_payment(text,bigint,text,integer,boolean,boolean,timestamptz) from public,anon,authenticated;
revoke all on function public.mark_telegram_stars_subscription_cancelled(bigint,text) from public,anon,authenticated;
grant execute on function public.record_telegram_stars_payment(text,bigint,text,integer,boolean,boolean,timestamptz) to service_role;
grant execute on function public.mark_telegram_stars_subscription_cancelled(bigint,text) to service_role;
comment on table public.premium_payments is 'Private idempotent ledger of Telegram Stars subscription charges. Contains no family media or personal notes.';
