-- CreateNest — 006_block_role_self_change.sql — RUN IN SUPABASE SQL EDITOR
-- (after 005). This is the REAL fix for "koi bhi admin ban ja rha hai".
--
-- WHY 005 ALONE IS NOT ENOUGH:
-- 005 tightened the "profiles update own (no role change)" RLS policy so its
-- WITH CHECK requires the new role/is_suspended to equal
--   (select role from public.profiles where id = auth.uid())
-- But a WITH CHECK subquery on the SAME table being updated reads the proposed
-- NEW row values (Postgres evaluates the check against the in-progress update),
-- so a client setting role='admin' passes its own check. Once role='admin',
-- the SECURITY DEFINER helper public.is_admin() returns true and the
-- "profiles admin all" policy then grants that user full access to profiles.
-- So 005's policy is kept only as defense-in-depth — it cannot be relied on.
--
-- THE REAL ENFORCEMENT (this file): a BEFORE UPDATE trigger on public.profiles
-- that compares OLD vs NEW directly. OLD/NEW are the actual pre/post row
-- values, so no subquery trick can fake them. Any attempt to change role or
-- is_suspended is rejected UNLESS the caller is:
--   (a) the service_role JWT (auth.role() = 'service_role') — server code
--       using the service-role key, e.g. the buyer -> seller promotion in
--       src/app/api/seller/products/route.ts, or
--   (b) direct database access with no JWT at all (auth.uid() IS NULL) —
--       Supabase dashboard / SQL Editor, which is how the owner promotes
--       the one admin (see the promotion SQL below).
-- An anonymous PostgREST caller cannot exploit (b): RLS still gates every
-- UPDATE — both update policies require auth.uid() = id or is_admin(), and an
-- anon caller has no uid, so it never reaches the trigger. Ordinary profile
-- edits (full_name, avatar_url) are unaffected: the trigger only fires when
-- role or is_suspended actually changes.
--
-- This file also demotes any admin created through the hole, so that the ONLY
-- admin left is the owner: kraj721116@gmail.com. Run the whole file, then
-- verify with the checks at the bottom.
--
-- 1) Guard trigger function (uses OLD/NEW only — no subquery on profiles).
create or replace function public.block_profile_role_change()
returns trigger
language plpgsql
as $$
begin
  if old.role is distinct from new.role
     or old.is_suspended is distinct from new.is_suspended then
    if auth.role() = 'service_role' or auth.uid() is null then
      return new;
    end if;
    raise exception 'profile role and suspension status can only be changed by the site owner via the Supabase dashboard (SQL Editor) or by server code using the service role key';
  end if;
  return new;
end;
$$;

-- Name sorts before trg_profiles_updated, so the guard runs first.
drop trigger if exists trg_profiles_block_role_change on public.profiles;
create trigger trg_profiles_block_role_change
  before update on public.profiles
  for each row execute function public.block_profile_role_change();

-- 2) Clean up any admin created through the hole: only the owner stays admin.
--    Runs as the dashboard (no JWT), so the trigger above allows it.
update public.profiles set role = 'buyer'
  where role = 'admin' and email <> 'kraj721116@gmail.com';

-- 3) Make sure the owner is admin (safe to re-run; same SQL the owner ran before).
update public.profiles set role = 'admin'
  where email = 'kraj721116@gmail.com';

-- 4) Verify (run these SELECTs after the UPDATEs above):
--    select email, role, is_suspended from public.profiles order by created_at;
--    -- Expected: exactly ONE row with role='admin' — kraj721116@gmail.com.
--    -- Every other row must be 'buyer' or 'seller', never 'admin'.
--
-- 5) Live attack test (proves the hole is closed — run as a signed-in buyer):
--    In the browser console while signed in as a NON-admin user, run:
--      const { error } = await supabase.from('profiles')
--        .update({ role: 'admin' }).eq('id', '<your own user id>');
--    Expected: error (trigger raises; RLS may reject it first — either way the
--    role does NOT change). Then re-run the SELECT in (4): your role is still
--    'buyer'/'seller'. The admin dashboard must still open for
--    kraj721116@gmail.com, and listing a product must still promote a buyer to
--    'seller' (server-side, service role) — the trigger allows both.
