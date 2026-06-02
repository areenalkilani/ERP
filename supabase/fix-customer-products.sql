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

alter table public.customer_products enable row level security;

drop policy if exists "admin full customer products" on public.customer_products;
create policy "admin full customer products"
on public.customer_products for all
using (public.is_admin())
with check (public.is_admin());

drop trigger if exists archive_customer_products on public.customer_products;
create trigger archive_customer_products
after update on public.customer_products
for each row execute function public.capture_archive_snapshot();

notify pgrst, 'reload schema';
