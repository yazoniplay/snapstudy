-- Authenticated users may read and update their own profile rows.
-- Existing row-level security policies continue to enforce auth.uid() = id.
grant select, update on table public.profiles to authenticated;
