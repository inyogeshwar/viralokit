-- Migration 0009: Tracked Short Links, Creator Lead CRM, Webhook Event Logs & Mini Link-in-Bio Storefront

CREATE TABLE IF NOT EXISTS public.short_links (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  funnel_id UUID REFERENCES public.growth_funnels(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  target_url TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  last_clicked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_short_links_user_id ON public.short_links(user_id);
CREATE INDEX IF NOT EXISTS idx_short_links_code ON public.short_links(code);

ALTER TABLE public.short_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own short links" ON public.short_links;
CREATE POLICY "Users manage own short links"
  ON public.short_links FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.creator_leads (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  instagram_account_id TEXT,
  ig_user_id TEXT,
  username TEXT,
  email TEXT,
  phone TEXT,
  source_type TEXT NOT NULL DEFAULT 'dm',
  source_keyword TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_creator_leads_user_id ON public.creator_leads(user_id);
CREATE INDEX IF NOT EXISTS idx_creator_leads_created_at ON public.creator_leads(created_at DESC);

ALTER TABLE public.creator_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own creator leads" ON public.creator_leads;
CREATE POLICY "Users manage own creator leads"
  ON public.creator_leads FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.webhook_event_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  instagram_account_id TEXT,
  event_type TEXT NOT NULL,
  sender_id TEXT,
  sender_username TEXT,
  media_id TEXT,
  keyword_matched TEXT,
  status TEXT NOT NULL DEFAULT 'received',
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_webhook_logs_user_id ON public.webhook_event_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_created_at ON public.webhook_event_logs(created_at DESC);

ALTER TABLE public.webhook_event_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own webhook event logs" ON public.webhook_event_logs;
CREATE POLICY "Users read own webhook event logs"
  ON public.webhook_event_logs FOR SELECT
  USING (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.bio_profiles (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT DEFAULT '',
  avatar_url TEXT,
  theme TEXT NOT NULL DEFAULT 'obsidian',
  links JSONB NOT NULL DEFAULT '[]'::jsonb,
  views INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bio_profiles_slug ON public.bio_profiles(slug);

ALTER TABLE public.bio_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own bio profile" ON public.bio_profiles;
CREATE POLICY "Users manage own bio profile"
  ON public.bio_profiles FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Public read published bio profiles" ON public.bio_profiles;
CREATE POLICY "Public read published bio profiles"
  ON public.bio_profiles FOR SELECT
  USING (is_published = true);
