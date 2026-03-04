-- StudySync: Setup Storage Bucket for Resources
-- Run this directly in the Supabase SQL Editor!

-- 1. Create the 'resources' bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('resources', 'resources', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Set up RLS Policies for the bucket
-- Allow public access to read files
CREATE POLICY "Public Access" 
ON storage.objects FOR SELECT 
USING ( bucket_id = 'resources' );

-- Allow authenticated users to upload files
CREATE POLICY "Auth Insert" 
ON storage.objects FOR INSERT 
WITH CHECK ( bucket_id = 'resources' AND auth.role() = 'authenticated' );

-- Allow authenticated users to update/delete their own files (optional)
CREATE POLICY "Auth Update" 
ON storage.objects FOR UPDATE 
USING ( bucket_id = 'resources' AND auth.role() = 'authenticated' );

CREATE POLICY "Auth Delete" 
ON storage.objects FOR DELETE 
USING ( bucket_id = 'resources' AND auth.role() = 'authenticated' );
