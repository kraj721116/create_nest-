// CreateNest — 018_notifications.sql — run in Supabase SQL Editor (or `supabase db push`)
// Order notifications: in-app notifications for buyers, sellers and the admin.
// Rows are written SERVER-SIDE ONLY (API routes using the service-role client)
// after an order event succeeds — there is no client insert policy, so a
// browser caller can never forge a notification. Email is a separate, optional
// layer (Resend, configured in Vercel — see README "Order notifications"):
// until the Resend key is added, in-app notifications work fully and emails
// are simply skipped. A notification failure never breaks an order/payment:
// src/lib/notify.ts catches and logs instead of throwing.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('order_placed','order_paid','order_shipped','order_delivered','order_cancelled','refund_requested','refund_approved','refund_rejected','refund_refunded','new_order','new_message')),
  order_id uuid references public.orders(id) on delete set null,
  title text not null,
  body text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);
create index if not exists idx_notifications_unread on public.notifications(user_id, is_read, created_at desc);
alter table public.notifications enable row level security;
-- Only the owner (or an admin) can read a notification.
create policy "notifications owner read" on public.notifications for select using (user_id=auth.uid() or public.is_admin());
-- Only the owner (or an admin) can mark their own notifications read.
-- No delete policy: notifications are never deleted.
create policy "notifications owner update" on public.notifications for update using (user_id=auth.uid() or public.is_admin()) with check (user_id=auth.uid() or public.is_admin());
-- Insert is service-role only: the service role bypasses RLS, and no
-- authenticated/anon insert policy exists, so a browser caller can never
-- insert a notification row directly — only server code can.
create policy "notifications service insert" on public.notifications for insert with check (auth.role()='service_role');
-- Grants (004 predates this table, same as seller_kyc in 008 / refunds in 009 / coupons in 011 / messages in 013)
grant select on public.notifications to anon, authenticated;
grant select, insert, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
