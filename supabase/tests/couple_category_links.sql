-- Run with psql in a disposable empty database.
\set ON_ERROR_STOP on
begin;
create role authenticated;
create role anon;
create schema auth;
create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;
grant usage on schema auth to authenticated;
select set_config('test.uid', md5('me')::uuid::text, true);
set local test.enabled = 'true';
create function public.is_couple_expenses_enabled() returns boolean language sql as $$ select current_setting('test.enabled')::boolean $$;
create function public.is_in_connection(uuid) returns boolean language sql as $$
  select $1 = md5('pair')::uuid and auth.uid() in (md5('me')::uuid, md5('partner')::uuid)
$$;
create table categories(id uuid primary key, user_id uuid, name text, type text, icon text, deleted_at timestamptz);
create table transactions(id uuid primary key, user_id uuid, category_id uuid, type text, amount numeric, currency text default 'EUR',
  exchange_rate_eur numeric default 1, description text, date date default current_date, created_at timestamptz, updated_at timestamptz, deleted_at timestamptz);
create table shared_expenses(id uuid, connection_id uuid, original_tx_id uuid, created_by uuid, couple_category_name text,
  split_mode text, partner_amount numeric, split_percentage numeric, created_at timestamptz, updated_at timestamptz);
create table couple_budgets(connection_id uuid, couple_category_name text);
create table category_mappings(user_id uuid, description text, category_id uuid, source text, unique(user_id, description, source));
\ir ../migrations/20261101091000_shared_expense_category_icon.sql
grant select on categories, transactions, shared_expenses_view to authenticated;
\ir ../migrations/20261213090000_couple_category_links.sql
insert into categories values
  (md5('food')::uuid, auth.uid(), ' spesa ', 'expense', 'food', null),
  (md5('pay')::uuid, auth.uid(), 'Spesa', 'income', 'income', null),
  (md5('home')::uuid, auth.uid(), 'Alloggio', 'expense', 'home', null),
  (md5('private')::uuid, md5('partner')::uuid, 'Spesa', 'expense', 'cart', null);
insert into transactions(id,user_id,category_id,type,amount) values
  (md5('own')::uuid, auth.uid(), md5('home')::uuid, 'expense', 20),
  (md5('received')::uuid, md5('partner')::uuid, md5('private')::uuid, 'expense', 33.66);
insert into shared_expenses values
  (md5('a')::uuid,md5('pair')::uuid,md5('own')::uuid,auth.uid(),'Casa','custom',7),
  (md5('b')::uuid,md5('pair')::uuid,md5('received')::uuid,md5('partner')::uuid,'Spesa','equal',null);
insert into couple_budgets values (md5('pair')::uuid,'Spesa'),(md5('old')::uuid,'Archived'),(md5('pair')::uuid,'Viaggi');
insert into category_mappings values
  (auth.uid(),'Spesa',md5('home')::uuid,'revolut'),
  (auth.uid(),'Spesa',md5('home')::uuid,'couple:'||md5('old')::uuid),
  (auth.uid(),'Casa',md5('private')::uuid,'couple:'||md5('pair')::uuid);
set local role authenticated;
do $$ begin
  assert (select count(*)=3 from couple_category_links);
  assert (select link_kind='missing' from couple_category_links where couple_category_name='Casa');
  assert (select personal_category_id=md5('food')::uuid and category_icon='cart' from shared_expenses_view where couple_category_name='Spesa');
  assert (select count(*)=2 and sum(amount)=29.83 from personal_transactions);
  assert (select amount=13 and category_id=md5('home')::uuid from personal_transactions where id=md5('own')::uuid::text);
  assert (select amount=16.83 and category->>'icon'='food' from personal_transactions where shared_name='Spesa');
end $$;
reset role;
insert into categories values (md5('duplicate')::uuid,auth.uid(),'SPESA','expense','other',null);
do $$ begin
  assert (select category_id is null and shared_icon='cart' from personal_transactions where shared_name='Spesa');
end $$;
insert into category_mappings values (auth.uid(),'Spesa',md5('home')::uuid,'couple:'||md5('pair')::uuid);
update categories set name='Casa mia' where icon='home';
do $$ begin
  assert (select link_kind='manual' from couple_category_links where couple_category_name='Spesa');
  assert (select category->>'name'='Casa mia' from personal_transactions where shared_name='Spesa');
end $$;
update categories set deleted_at=now() where icon in ('other','home');
do $$ begin
  assert (select link_kind='automatic' from couple_category_links where couple_category_name='Spesa');
  assert not has_table_privilege('anon','couple_category_links','SELECT');
  assert not has_table_privilege('anon','personal_transactions','SELECT');
end $$;
select set_config('test.uid', md5('partner')::uuid::text, true);
do $$ begin
  assert (select personal_category_id=md5('private')::uuid from couple_category_links where couple_category_name='Spesa');
  assert (select count(*)=2 and sum(amount)=23.83 from personal_transactions);
end $$;
set local test.enabled = 'false';
do $$ begin
  assert not exists (select from couple_category_links);
  assert not exists (select from shared_expenses_view);
  assert (select count(*)=1 and sum(amount)=33.66 from personal_transactions);
end $$;
rollback;
