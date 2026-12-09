// CreateNest — 013_messages.sql — run in Supabase SQL Editor (or `supabase db push`)
// Buyer–seller chat: text messages about a product or an order. A conversation is
// grouped by (shop, other party, order) in the API — there is no separate
// conversations table. Messages are private: only the sender, the receiver and
// the admin can ever read them (RLS below), and only the receiver can mark their
// own messages read. No delete, no attachments in this version.
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_shop on public.messages(shop_id, created_at desc);
create index if not exists idx_messages_parties on public.messages(sender_id, receiver_id, created_at desc);
create index if not exists idx_messages_order on public.messages(order_id, created_at);
create index if not exists idx_messages_receiver_unread on public.messages(receiver_id, is_read, created_at desc);
alter table public.messages enable row level security;
-- Only the sender, the receiver or an admin can read a message.
create policy "messages participant read" on public.messages for select using (sender_id=auth.uid() or receiver_id=auth.uid() or public.is_admin());
-- Only the sender can insert, and only a message they send.
create policy "messages sender insert" on public.messages for insert with check (sender_id=auth.uid());
-- Only the receiver can update their own received messages (marking them read).
create policy "messages receiver mark read" on public.messages for update using (receiver_id=auth.uid()) with check (receiver_id=auth.uid());
-- No delete policy: messages are never deleted.
-- Grants (004 predates this table, same as seller_kyc in 008 / refunds in 009 / coupons in 011)
grant select on public.messages to anon, authenticated;
grant select, insert, update on public.messages to authenticated;
grant all on public.messages to service_role;
