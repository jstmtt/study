-- StudySync: Fix Row Level Security blocking Mastery Saves
-- Run this directly in the Supabase SQL Editor!

-- 1. Grant Authenticated Users permission to add to the history log
CREATE POLICY "Users insert own confidence history" 
ON user_confidence_history 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- 2. Ensure the trigger function runs with elevated privileges so it 
-- never fails regardless of the invoking user's context.
ALTER FUNCTION log_confidence_history() SECURITY DEFINER;
