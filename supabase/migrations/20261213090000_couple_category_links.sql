-- Shared labels are scoped to one active connection. Only the reader's
-- expense categories can be returned, even when reading the partner's rows.
create view public.couple_category_links with (security_barrier = true) as
with labels as (
  select s.connection_id, s.couple_category_name
  from public.shared_expenses s
  join public.transactions t on t.id = s.original_tx_id and t.deleted_at is null
  where public.is_in_connection(s.connection_id)
  union
  select b.connection_id, b.couple_category_name
  from public.couple_budgets b where public.is_in_connection(b.connection_id)
), mine as (
  select id, lower(btrim(name)) as normalized
  from public.categories
  where user_id = (select auth.uid()) and type = 'expense' and deleted_at is null
), unique_names as (
  select normalized, (array_agg(id))[1] as id from mine
  group by normalized having count(*) = 1
)
select l.connection_id, l.couple_category_name,
  coalesce(manual.id, automatic.id) as personal_category_id,
  case when manual.id is not null then 'manual'
       when automatic.id is not null then 'automatic' else 'missing' end as link_kind
from labels l
left join public.category_mappings m on m.user_id = (select auth.uid())
  and m.source = 'couple:' || l.connection_id::text and m.description = l.couple_category_name
left join mine manual on manual.id = m.category_id
left join unique_names automatic on automatic.normalized = lower(btrim(l.couple_category_name))
where (select public.is_couple_expenses_enabled()) and btrim(l.couple_category_name) <> '';

revoke all on public.couple_category_links from public, anon, authenticated;
grant select on public.couple_category_links to authenticated;

-- Append only. Existing mobile clients keep reading the source label and icon.
create or replace view public.shared_expenses_view as
select
  se.id, se.connection_id, se.original_tx_id, se.created_by, se.couple_category_name,
  se.split_mode, se.partner_amount, se.split_percentage, se.created_at, se.updated_at,
  t.amount as total_amount,
  case when se.split_mode = 'custom' then se.partner_amount
    else round(t.amount / 2.0, 2) end as partner_share_amount,
  case when se.split_mode = 'custom' then round(t.amount - se.partner_amount, 2)
    else round(t.amount / 2.0, 2) end as creator_share_amount,
  case when se.split_mode = 'custom' then se.partner_amount
    else round(t.amount / 2.0, 2) end as my_share_amount,
  t.currency::text as currency, t.exchange_rate_eur, t.description, t.date,
  t.deleted_at as tx_deleted_at, c.icon as category_icon, l.personal_category_id
from public.shared_expenses se
join public.transactions t on t.id = se.original_tx_id
left join public.categories c on c.id = t.category_id
  and c.user_id = t.user_id and c.deleted_at is null
left join public.couple_category_links l on l.connection_id = se.connection_id
  and l.couple_category_name = se.couple_category_name
where public.is_couple_expenses_enabled() and public.is_in_connection(se.connection_id);

-- One read-only ledger for web analytics and the forecast API. The owner
-- keeps the actual transaction category. Only incoming shares need a link.
create view public.personal_transactions with (security_invoker = true) as
with shares as materialized (
  select * from public.shared_expenses_view where tx_deleted_at is null
), ledger as (
  select t.id::text, t.user_id, t.category_id, t.type::text,
    case when t.type = 'expense' then coalesce(s.creator_share_amount, t.amount)
         else t.amount end as amount,
    t.currency::text, t.exchange_rate_eur, t.description, t.date, t.created_at,
    t.updated_at, t.deleted_at, null::text as shared_name, null::text as shared_icon
  from public.transactions t
  left join shares s on s.original_tx_id = t.id and s.created_by = t.user_id
  where t.user_id = (select auth.uid()) and t.deleted_at is null
  union all
  select 'shared-' || s.id::text, (select auth.uid()), s.personal_category_id,
    'expense', s.my_share_amount, s.currency, s.exchange_rate_eur, s.description,
    s.date, s.created_at, s.updated_at, s.tx_deleted_at,
    nullif(btrim(s.couple_category_name), ''), s.category_icon
  from shares s where s.created_by <> (select auth.uid())
)
select l.*, to_jsonb(c) as category
from ledger l left join public.categories c on c.id = l.category_id
  and c.user_id = l.user_id and c.deleted_at is null;

revoke all on public.personal_transactions from public, anon, authenticated;
grant select on public.personal_transactions to authenticated;
