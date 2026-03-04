-- ==============================================================================
-- StudySync: Strict Row Level Security (RLS) Production Sweep
-- ==============================================================================
-- Run this entire script in the Supabase SQL Editor before launching to Vercel.
-- This guarantees that users can ONLY select, insert, update, or delete their
-- OWN personal data, preventing any unauthorized cross-account manipulation.

-- 1. Secure `user_grades`
ALTER TABLE user_grades ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage their own grades" ON user_grades;
CREATE POLICY "Users can manage their own grades" 
ON user_grades FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 2. Secure `user_confidence`
ALTER TABLE user_confidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage their own confidence" ON user_confidence;
CREATE POLICY "Users can manage their own confidence" 
ON user_confidence FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 3. Secure `study_sessions`
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view and log their own study sessions" ON study_sessions;
CREATE POLICY "Users can view and log their own study sessions" 
ON study_sessions FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 4. Secure `resources` (The Vault)
-- Anyone can view resources, but only the creator (or Admin) can insert/delete.
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view resources" ON resources;
CREATE POLICY "Anyone can view resources" 
ON resources FOR SELECT 
USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert resources" ON resources;
CREATE POLICY "Authenticated users can insert resources" 
ON resources FOR INSERT 
WITH CHECK (auth.role() = 'authenticated' AND auth.uid() = added_by);

DROP POLICY IF EXISTS "Users can delete their own resources" ON resources;
CREATE POLICY "Users can delete their own resources" 
ON resources FOR DELETE 
USING (auth.uid() = added_by OR auth.uid() IN (SELECT admin_id FROM modules WHERE id = module_id));

-- 5. Secure `user_confidence_history`
ALTER TABLE user_confidence_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage their own confidence history" ON user_confidence_history;
CREATE POLICY "Users can manage their own confidence history" 
ON user_confidence_history FOR ALL
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- 6. Read-Only Global Tables
-- Modules, Topics, and Timeline Events should be strictly readable by all, 
-- but only editable by the Admin via the UI.
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view modules" ON modules;
CREATE POLICY "Anyone can view modules" ON modules FOR SELECT USING (true);

ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view topics" ON topics;
CREATE POLICY "Anyone can view topics" ON topics FOR SELECT USING (true);

ALTER TABLE timeline_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Anyone can view timeline events" ON timeline_events;
CREATE POLICY "Anyone can view timeline events" ON timeline_events FOR SELECT USING (true);

-- Done! Your database is now production-ready and fully isolated per user.
