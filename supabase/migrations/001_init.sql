-- CreateNest — 001_init.sql — run in Supabase SQL Editor (or `supabase db push`)
-- Extensions
create extension if not exists "pgcrypto";
-- Helper: updated_at trigger
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
-- profiles (1:1 with auth.users). Role is set ONLY by server/admin — see RLS below.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique, full_name text, avatar_url text,
  role text not null default 'buyer' check (role in ('buyer','seller','admin')),
  is_suspended boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  icon text default '🛍️', image_url text, parent_id uuid references public.categories(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, slug text not null unique, description text default '', logo_url text, banner_url text,
  rating numeric(3,2) not null default 0, sales int not null default 0,
  is_approved boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(owner_id)
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id) on delete cascade,
  category_id uuid references public.categories(id) on delete set null,
  title text not null check (char_length(title)>=3), description text not null default '',
  price numeric(10,2) not null check (price>=0), compare_at_price numeric(10,2) check (compare_at_price is null or compare_at_price>=price),
  product_type text not null check (product_type in ('digital','physical')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  stock int not null default 0 check (stock>=0), shipping_fee numeric(10,2) not null default 0 check (shipping_fee>=0),
  digital_file_path text, rating numeric(3,2) not null default 0, review_count int not null default 0, sales int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.product_images (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade, url text not null, alt text default '', sort_order int not null default 0, created_at timestamptz not null default now());
create table if not exists public.shipping_addresses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home', full_name text not null, phone text not null,
  address_line1 text not null, city text not null, state text not null, postal_code text not null, country text not null default 'India',
  is_default boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(), buyer_id uuid not null references public.profiles(id) on delete cascade,
  shipping_address_id uuid references public.shipping_addresses(id) on delete set null,
  total numeric(10,2) not null check (total>=0),
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','processing','shipped','delivered','cancelled','refunded')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','rejected','refunded')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null, shop_id uuid references public.shops(id) on delete set null,
  product_title text not null, price numeric(10,2) not null check (price>=0), qty int not null check (qty>0),
  product_type text not null check (product_type in ('digital','physical')), created_at timestamptz not null default now()
);
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  method text not null default 'manual', provider text, provider_ref text, amount numeric(10,2) not null check (amount>=0),
  status text not null default 'pending' check (status in ('pending','paid','rejected','refunded')),
  proof_url text, verified_by uuid references public.profiles(id), verified_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.wishlists (id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade, product_id uuid not null references public.products(id) on delete cascade, created_at timestamptz not null default now(), unique(user_id,product_id));
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, order_id uuid references public.orders(id) on delete set null,
  rating int not null check (rating between 1 and 5), comment text not null default '', created_at timestamptz not null default now(), unique(product_id,user_id)
);
create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  tracking_number text, carrier text, status text not null default 'processing' check (status in ('processing','shipped','delivered','cancelled','returned')),
  shipped_at timestamptz, delivered_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade, product_id uuid not null references public.products(id) on delete cascade,
  downloaded_at timestamptz not null default now(), unique(user_id,order_id,product_id)
);
create table if not exists public.platform_settings (id int primary key default 1, key text not null unique, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
-- Indexes
create index if not exists idx_products_shop on public.products(shop_id);
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_status_type on public.products(status, product_type);
create index if not exists idx_products_created on public.products(created_at desc);
create index if not exists idx_orders_buyer on public.orders(buyer_id, created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_payments_order on public.payments(order_id);
create index if not exists idx_reviews_product on public.reviews(product_id);
create index if not exists idx_shops_owner on public.shops(owner_id);
-- Triggers
drop trigger if exists trg_profiles_updated on public.profiles; create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_products_updated on public.products; create trigger trg_products_updated before update on public.products for each row execute function public.set_updated_at();
drop trigger if exists trg_orders_updated on public.orders; create trigger trg_orders_updated before update on public.orders for each row execute function public.set_updated_at();
drop trigger if exists trg_shops_updated on public.shops; create trigger trg_shops_updated before update on public.shops for each row execute function public.set_updated_at();
-- Auto-create profile on signup (server-side, role always 'buyer')
create or replace function public.handle_new_user() returns trigger language plpgsql security definer as $$
begin insert into public.profiles(id,email,full_name,role) values (new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',''),'buyer') on conflict (id) do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users; create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
-- Rating recompute on review insert
create or replace function public.recompute_rating() returns trigger language plpgsql as $$
begin update public.products set rating=(select coalesce(avg(rating),0) from public.reviews where product_id=new.product_id), review_count=(select count(*) from public.reviews where product_id=new.product_id) where id=new.product_id; return new; end $$;
drop trigger if exists trg_recompute_rating on public.reviews; create trigger trg_recompute_rating after insert on public.reviews for each row execute function public.recompute_rating();
