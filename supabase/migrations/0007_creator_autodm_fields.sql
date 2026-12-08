-- Migration 0007: Creator Auto-DM fields (button CTA, excluded keywords, rotating comment replies)
ALTER TABLE public.growth_funnels
  ADD COLUMN IF NOT EXISTS button_label TEXT,
  ADD COLUMN IF NOT EXISTS button_url TEXT,
  ADD COLUMN IF NOT EXISTS excluded_keywords TEXT,
  ADD COLUMN IF NOT EXISTS public_reply_variations JSONB DEFAULT '[]'::jsonb;
