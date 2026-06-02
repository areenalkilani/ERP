create table if not exists public.worker_task_types (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  task_type text not null,
  cost_per_unit numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (project_id, task_type)
);

create table if not exists public.customer_products (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  product_type text not null,
  price_per_unit numeric(12,2) not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (customer_id, product_type)
);

alter table public.worker_task_types enable row level security;
alter table public.customer_products enable row level security;

drop policy if exists "admin full worker task types" on public.worker_task_types;
create policy "admin full worker task types"
on public.worker_task_types for all
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "admin full customer products" on public.customer_products;
create policy "admin full customer products"
on public.customer_products for all
using (public.is_admin())
with check (public.is_admin());

drop trigger if exists archive_worker_task_types on public.worker_task_types;
create trigger archive_worker_task_types
after update on public.worker_task_types
for each row execute function public.capture_archive_snapshot();

drop trigger if exists archive_customer_products on public.customer_products;
create trigger archive_customer_products
after update on public.customer_products
for each row execute function public.capture_archive_snapshot();

insert into public.worker_task_types (project_id, task_type, cost_per_unit)
select distinct project_id, task_type, cost_per_unit
from public.worker_rates
where archived_at is null
on conflict (project_id, task_type) do nothing;

-- Quick check after running:
-- select * from public.worker_task_types limit 5;
-- select * from public.customer_products limit 5;
