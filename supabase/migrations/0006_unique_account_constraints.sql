-- Migration 0006: Unique account constraints & deduplication
-- Prevents duplicate instagram_accounts rows per user and prevents one IG account
-- from being linked across multiple tenants simultaneously. Safe & idempotent.

-- 1. Keep only the most recently updated row per user_id
DELETE FROM public.instagram_accounts a
USING public.instagram_accounts b
WHERE a.user_id = b.user_id
  AND (
    a.updated_at < b.updated_at
    OR (a.updated_at = b.updated_at AND a.id < b.id)
  );

-- 2. Keep only the most recently updated row per instagram_user_id
DELETE FROM public.instagram_accounts a
USING public.instagram_accounts b
WHERE a.instagram_user_id = b.instagram_user_id
  AND (
    a.updated_at < b.updated_at
    OR (a.updated_at = b.updated_at AND a.id < b.id)
  );

-- 3. Add idempotent unique constraints
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'instagram_accounts_user_id_unique'
  ) THEN
    ALTER TABLE public.instagram_accounts
      ADD CONSTRAINT instagram_accounts_user_id_unique UNIQUE (user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'instagram_accounts_ig_user_id_unique'
  ) THEN
    ALTER TABLE public.instagram_accounts
      ADD CONSTRAINT instagram_accounts_ig_user_id_unique UNIQUE (instagram_user_id);
  END IF;
END $$;
