-- Migration 0008: Multi-attachment support for Auto-DM growth funnels + public PDF/asset storage bucket

ALTER TABLE public.growth_funnels
  ADD COLUMN IF NOT EXISTS attachments JSONB DEFAULT '[]'::jsonb NOT NULL;

-- Backfill existing single attachment rules into attachments array
UPDATE public.growth_funnels
SET attachments = jsonb_build_array(
  jsonb_build_object(
    'type', COALESCE(NULLIF(attachment_type, ''), 'file'),
    'url', attachment_url
  )
)
WHERE attachment_url IS NOT NULL
  AND BTRIM(attachment_url) <> ''
  AND (attachments IS NULL OR attachments = '[]'::jsonb);

-- Public creator-assets bucket for durable PDFs and Auto-DM attachments (50 MB max per file)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'creator-assets',
  'creator-assets',
  true,
  52428800,
  ARRAY[
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/heic',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'audio/mp4',
    'audio/m4a',
    'audio/mpeg',
    'audio/wav',
    'audio/aac',
    'audio/ogg',
    'audio/webm'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public read creator-assets" ON storage.objects;
CREATE POLICY "Public read creator-assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'creator-assets');
