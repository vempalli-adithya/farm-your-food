-- Farm Your Food: initial Supabase schema
-- Run in the Supabase SQL Editor for the target project.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  phone text unique,
  created_at timestamptz not null default now()
);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), 'New user'),
    nullif(new.phone, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null check (category in ('produce', 'dairy')),
  price numeric(10, 2) not null check (price >= 0),
  unit text not null,
  quantity numeric(10, 2) not null default 0 check (quantity >= 0),
  location text not null,
  farmer_id uuid references public.profiles(id) on delete set null,
  farmer_name text not null,
  photo_url text,
  is_starter boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references public.profiles(id),
  product_id text not null references public.products(id),
  product_name text not null,
  photo_url text,
  unit text not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0),
  total numeric(12, 2) generated always as (quantity * unit_price) stored,
  farmer_location text not null,
  buyer_location text not null,
  buyer_name text not null,
  buyer_phone text,
  status text not null default 'placed'
    check (status in ('placed', 'accepted', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;

drop policy if exists "Users can read their profile" on public.profiles;
create policy "Users can read their profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Users can update their profile" on public.profiles;
create policy "Users can update their profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products" on public.products
  for select to anon, authenticated using (true);
drop policy if exists "Farmers can add their products" on public.products;
create policy "Farmers can add their products" on public.products
  for insert to authenticated
  with check (farmer_id = (select auth.uid()) and is_starter = false);
drop policy if exists "Farmers can update their products" on public.products;
create policy "Farmers can update their products" on public.products
  for update to authenticated
  using (farmer_id = (select auth.uid()) and is_starter = false)
  with check (farmer_id = (select auth.uid()) and is_starter = false);
drop policy if exists "Farmers can delete their products" on public.products;
create policy "Farmers can delete their products" on public.products
  for delete to authenticated
  using (farmer_id = (select auth.uid()) and is_starter = false);

drop policy if exists "Buyers and farmers can read related orders" on public.orders;
create policy "Buyers and farmers can read related orders" on public.orders
  for select to authenticated using (
    buyer_id = (select auth.uid())
    or exists (
      select 1 from public.products p
      where p.id = orders.product_id and p.farmer_id = (select auth.uid())
    )
  );

create or replace function public.place_order(
  p_product_id text,
  p_quantity numeric,
  p_buyer_location text
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_profile public.profiles%rowtype;
  v_order public.orders%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'You must be signed in to place an order';
  end if;
  if p_quantity <= 0 then
    raise exception 'Quantity must be greater than zero';
  end if;
  if nullif(trim(p_buyer_location), '') is null then
    raise exception 'Buyer location is required';
  end if;

  select * into v_profile
  from public.profiles
  where id = (select auth.uid());
  if not found then
    raise exception 'Buyer profile not found';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id
  for update;
  if not found then
    raise exception 'Product not found';
  end if;
  if v_product.quantity < p_quantity then
    raise exception 'Not enough stock available';
  end if;

  insert into public.orders (
    buyer_id, product_id, product_name, photo_url, unit, quantity,
    unit_price, farmer_location, buyer_location, buyer_name, buyer_phone
  ) values (
    v_profile.id, v_product.id, v_product.name, v_product.photo_url, v_product.unit,
    p_quantity, v_product.price, v_product.location, trim(p_buyer_location),
    v_profile.display_name, v_profile.phone
  ) returning * into v_order;

  update public.products
  set quantity = quantity - p_quantity,
      updated_at = now()
  where id = v_product.id;

  return v_order;
end;
$$;

revoke all on function public.place_order(text, numeric, text) from public;
grant execute on function public.place_order(text, numeric, text) to authenticated;

-- The new project was created with automatic Data API grants disabled.
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.orders to authenticated;

insert into public.products
  (id, name, category, price, unit, quantity, location, farmer_name, photo_url, is_starter)
values
  ('prod-tomatoes', 'Fresh Red Tomatoes', 'produce', 40, 'kg', 35, 'Pune, Maharashtra', 'Ramesh Patil', 'images/tomatoes.jpg', true),
  ('prod-potatoes', 'Farm Fresh Potatoes', 'produce', 30, 'kg', 50, 'Nashik, Maharashtra', 'Suresh Jadhav', 'images/potatoes.jpg', true),
  ('prod-spinach', 'Fresh Green Spinach', 'produce', 25, 'bunch', 40, 'Bengaluru, Karnataka', 'Lakshmi Devi', 'images/spinach.jpg', true),
  ('prod-mangoes', 'Sweet Yellow Mangoes', 'produce', 180, 'kg', 25, 'Ratnagiri, Maharashtra', 'Vijay Sawant', 'images/mangoes.jpg', true),
  ('prod-honey', 'Pure Wild Honey', 'produce', 280, 'jar', 18, 'Coorg, Karnataka', 'Kavitha Bopaiah', 'images/honey.jpg', true),
  ('prod-onions', 'Fresh Red Onions', 'produce', 35, 'kg', 45, 'Nashik, Maharashtra', 'Ganesh Shinde', 'images/onions.jpg', true),
  ('prod-carrots', 'Organic Carrots', 'produce', 50, 'kg', 30, 'Mysuru, Karnataka', 'Meena Gowda', 'images/carrots.jpg', true),
  ('prod-rice', 'Aged Basmati Rice', 'produce', 110, 'kg', 60, 'Karnal, Haryana', 'Harpreet Singh', 'images/rice.jpg', true),
  ('prod-bananas', 'Fresh Farm Bananas', 'produce', 55, 'dozen', 35, 'Kochi, Kerala', 'Joseph Mathew', 'images/bananas.jpg', true),
  ('prod-milk', 'Fresh Cow Milk', 'dairy', 65, 'litre', 30, 'Anand, Gujarat', 'Kiran Patel', 'images/milk.jpg', true),
  ('prod-paneer', 'Fresh Farm Paneer', 'dairy', 320, 'kg', 15, 'Karnal, Haryana', 'Gurpreet Kaur', 'images/paneer.jpg', true),
  ('prod-ghee', 'Pure Desi Ghee', 'dairy', 650, 'jar', 20, 'Anand, Gujarat', 'Kiran Patel', 'images/ghee.jpg', true),
  ('prod-curd', 'Homemade Curd (Dahi)', 'dairy', 70, 'kg', 25, 'Pune, Maharashtra', 'Sunita Deshmukh', 'images/curd.jpg', true),
  ('prod-butter', 'Fresh White Butter', 'dairy', 240, 'kg', 12, 'Jaipur, Rajasthan', 'Mahendra Rathore', 'images/butter.jpg', true),
  ('prod-buffalo-milk', 'Fresh Buffalo Milk', 'dairy', 75, 'litre', 28, 'Hyderabad, Telangana', 'Srinivas Reddy', 'images/buffalo-milk.jpg', true)
on conflict (id) do nothing;
