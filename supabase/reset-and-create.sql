create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

drop policy if exists "admin invoice storage read" on storage.objects;
drop policy if exists "admin invoice storage write" on storage.objects;
drop policy if exists "admin invoice storage update" on storage.objects;
drop policy if exists "admin invoice storage delete" on storage.objects;

drop function if exists public.create_project_with_pin(text, text) cascade;
drop function if exists public.verify_project_pin(uuid, text) cascade;
drop function if exists public.is_admin() cascade;
drop function if exists public.capture_archive_snapshot() cascade;
drop function if exists public.sync_material_transaction() cascade;
drop function if exists public.sync_worker_transaction() cascade;
drop function if exists public.sync_customer_transaction() cascade;

drop table if exists public.archives cascade;
drop table if exists public.transactions cascade;
drop table if exists public.customer_records cascade;
drop table if exists public.customers cascade;
drop table if exists public.worker_tasks cascade;
drop table if exists public.worker_rates cascade;
drop table if exists public.workers cascade;
drop table if exists public.materials cascade;
drop table if exists public.material_settings cascade;
drop table if exists public.project_auth cascade;
drop table if exists public.projects cascade;
drop table if exists public.app_admins cascade;

create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);

create table public.project_auth (
  project_id uuid primary key references public.projects(id) on delete cascade,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table public.material_settings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  base_price numeric(12,2) not null default 0,
  unit_type text not null check (unit_type in ('piece', 'container')),
  pieces_per_container numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  material_setting_id uuid not null references public.material_settings(id),
  date date not null,
  quantity numeric(12,2) not null,
  cost numeric(12,2) not null default 0,
  status_received boolean not null default false,
  status_paid boolean not null default false,
  expense_description text,
  expense_amount numeric(12,2) not null default 0,
  total_cost numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.workers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.worker_rates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  worker_id uuid not null references public.workers(id) on delete cascade,
  task_type text not null,
  cost_per_unit numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (worker_id, task_type)
);

create table public.worker_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  worker_id uuid not null references public.workers(id),
  work_type text not null,
  quantity numeric(12,2) not null,
  date date not null,
  cost numeric(12,2) not null default 0,
  material_setting_id uuid references public.material_settings(id),
  material_quantity_used numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.customer_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  date date not null,
  service_type text not null,
  quantity numeric(12,2) not null,
  price_per_unit numeric(12,2) not null,
  total numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('income', 'expense')),
  description text not null,
  amount numeric(12,2) not null,
  source_module text not null default 'manual',
  source_id uuid,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (source_module, source_id)
);

create table public.archives (
  id uuid primary key default gen_random_uuid(),
  table_name text not null,
  row_id uuid not null,
  project_id uuid,
  archived_by uuid references auth.users(id),
  archived_at timestamptz not null default now(),
  snapshot jsonb not null
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.app_admins
    where user_id = auth.uid()
  );
$$;

create or replace function public.create_project_with_pin(project_name text, project_pin text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  new_project_id uuid;
begin
  if not public.is_admin() then
    raise exception 'admin access required';
  end if;

  insert into public.projects(name)
  values (project_name)
  returning id into new_project_id;

  insert into public.project_auth(project_id, pin_hash)
  values (
    new_project_id,
    extensions.crypt(project_pin::text, extensions.gen_salt('bf'::text))
  );

  return new_project_id;
end;
$$;

create or replace function public.verify_project_pin(check_project_id uuid, project_pin text)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select public.is_admin()
    and exists (
      select 1
      from public.project_auth
      where project_id = check_project_id
        and pin_hash = extensions.crypt(project_pin::text, pin_hash::text)
    );
$$;

create or replace function public.capture_archive_snapshot()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  row_project_id uuid;
begin
  if old.archived_at is null and new.archived_at is not null then
    row_project_id := nullif(to_jsonb(new)->>'project_id', '')::uuid;

    insert into public.archives(table_name, row_id, project_id, archived_by, snapshot)
    values (tg_table_name, new.id, row_project_id, auth.uid(), to_jsonb(new));
  end if;

  return new;
end;
$$;

create or replace function public.sync_material_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where source_module = 'materials' and source_id = old.id;
    return old;
  end if;

  if new.archived_at is not null then
    update public.transactions
    set archived_at = new.archived_at
    where source_module = 'materials' and source_id = new.id;
    return new;
  end if;

  insert into public.transactions(project_id, date, kind, description, amount, source_module, source_id)
  values (new.project_id, new.date, 'expense', 'Materials purchase', new.total_cost, 'materials', new.id)
  on conflict (source_module, source_id) do update
  set project_id = excluded.project_id,
      date = excluded.date,
      kind = excluded.kind,
      description = excluded.description,
      amount = excluded.amount,
      archived_at = null;

  return new;
end;
$$;

create or replace function public.sync_worker_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where source_module = 'workers' and source_id = old.id;
    return old;
  end if;

  if new.archived_at is not null then
    update public.transactions
    set archived_at = new.archived_at
    where source_module = 'workers' and source_id = new.id;
    return new;
  end if;

  insert into public.transactions(project_id, date, kind, description, amount, source_module, source_id)
  values (new.project_id, new.date, 'expense', 'Worker payroll', new.cost, 'workers', new.id)
  on conflict (source_module, source_id) do update
  set project_id = excluded.project_id,
      date = excluded.date,
      kind = excluded.kind,
      description = excluded.description,
      amount = excluded.amount,
      archived_at = null;

  return new;
end;
$$;

create or replace function public.sync_customer_transaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.transactions where source_module = 'customers' and source_id = old.id;
    return old;
  end if;

  if new.archived_at is not null then
    update public.transactions
    set archived_at = new.archived_at
    where source_module = 'customers' and source_id = new.id;
    return new;
  end if;

  insert into public.transactions(project_id, date, kind, description, amount, source_module, source_id)
  values (new.project_id, new.date, 'income', 'Customer invoice', new.total, 'customers', new.id)
  on conflict (source_module, source_id) do update
  set project_id = excluded.project_id,
      date = excluded.date,
      kind = excluded.kind,
      description = excluded.description,
      amount = excluded.amount,
      archived_at = null;

  return new;
end;
$$;

create trigger materials_sync_transactions
after insert or update or delete on public.materials
for each row execute function public.sync_material_transaction();

create trigger worker_tasks_sync_transactions
after insert or update or delete on public.worker_tasks
for each row execute function public.sync_worker_transaction();

create trigger customer_records_sync_transactions
after insert or update or delete on public.customer_records
for each row execute function public.sync_customer_transaction();

create trigger archive_projects
after update on public.projects
for each row execute function public.capture_archive_snapshot();

create trigger archive_material_settings
after update on public.material_settings
for each row execute function public.capture_archive_snapshot();

create trigger archive_materials
after update on public.materials
for each row execute function public.capture_archive_snapshot();

create trigger archive_workers
after update on public.workers
for each row execute function public.capture_archive_snapshot();

create trigger archive_worker_rates
after update on public.worker_rates
for each row execute function public.capture_archive_snapshot();

create trigger archive_worker_tasks
after update on public.worker_tasks
for each row execute function public.capture_archive_snapshot();

create trigger archive_customers
after update on public.customers
for each row execute function public.capture_archive_snapshot();

create trigger archive_customer_records
after update on public.customer_records
for each row execute function public.capture_archive_snapshot();

create trigger archive_transactions
after update on public.transactions
for each row execute function public.capture_archive_snapshot();

alter table public.app_admins enable row level security;
alter table public.projects enable row level security;
alter table public.project_auth enable row level security;
alter table public.material_settings enable row level security;
alter table public.materials enable row level security;
alter table public.workers enable row level security;
alter table public.worker_rates enable row level security;
alter table public.worker_tasks enable row level security;
alter table public.customers enable row level security;
alter table public.customer_records enable row level security;
alter table public.transactions enable row level security;
alter table public.archives enable row level security;

create policy "admin can read own admin row"
on public.app_admins for select
using (user_id = auth.uid());

create policy "admin full projects"
on public.projects for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full project auth"
on public.project_auth for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full material settings"
on public.material_settings for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full materials"
on public.materials for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full workers"
on public.workers for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full worker rates"
on public.worker_rates for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full worker tasks"
on public.worker_tasks for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full customers"
on public.customers for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full customer records"
on public.customer_records for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full transactions"
on public.transactions for all
using (public.is_admin())
with check (public.is_admin());

create policy "admin full archives"
on public.archives for all
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do nothing;

create policy "admin invoice storage read"
on storage.objects for select
using (bucket_id = 'invoices' and public.is_admin());

create policy "admin invoice storage write"
on storage.objects for insert
with check (bucket_id = 'invoices' and public.is_admin());

create policy "admin invoice storage update"
on storage.objects for update
using (bucket_id = 'invoices' and public.is_admin())
with check (bucket_id = 'invoices' and public.is_admin());

create policy "admin invoice storage delete"
on storage.objects for delete
using (bucket_id = 'invoices' and public.is_admin());
