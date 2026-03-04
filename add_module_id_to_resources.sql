-- Add module_id to resources table to allow module-level vault tracking
ALTER TABLE resources 
ADD COLUMN module_id UUID REFERENCES modules(id) ON DELETE CASCADE;

-- Update RLS policies to allow reading by everyone and inserts/updates if the user is associated or admin
DROP POLICY IF EXISTS "Resources viewable by everyone" ON resources;
CREATE POLICY "Resources viewable by everyone" ON resources FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own resources" ON resources;
CREATE POLICY "Users can insert their own resources" ON resources FOR INSERT WITH CHECK (auth.uid() = added_by);
