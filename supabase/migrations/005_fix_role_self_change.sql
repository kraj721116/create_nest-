-- CreateNest — 005_fix_role_self_change.sql — NOT YET RUN LIVE (Dec 2026).
-- Run in Supabase SQL Editor, then verify: a signed-in buyer must NOT be able to
-- change their own role via the anon key, while admins can still change roles
-- (via the dashboard / service-role client, which bypasses RLS).
--
-- PROBLEM FOUND: 002_rls.sql policy "profiles update own (no role change)" has
--   USING (auth.uid() = id) WITH CHECK (auth.uid() = id)
-- The WITH CHECK only verifies the row id, NOT the role/is_suspended values — so a
-- client using the anon key can update its own profile row and set role='admin'.
-- The seller-onboarding flow in src/app/api/seller/products/route.ts promotes
-- buyer -> seller server-side with the service-role client, so it does not rely
-- on this policy; this fix closes the client-side hole.
--
-- FIX: replace the policy so the proposed new role / is_suspended must equal the
-- caller's current stored values (the subqueries read the pre-update row).
drop policy if exists "profiles update own (no role change)" on public.profiles;
create policy "profiles update own (no role change)" on public.profiles for update
  using (auth.uid()=id)
  with check (
    auth.uid()=id
    and role = (select role from public.profiles where id = auth.uid())
    and is_suspended = (select is_suspended from public.profiles where id = auth.uid())
  );
-- Admins keep full access through the existing "profiles admin all" policy.
