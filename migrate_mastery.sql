-- StudySync: 0-100% Mastery Migration Script
-- Run this directly in the Supabase SQL Editor!

-- 1. Drop the trigger temporarily to avoid inserting garbage history during the migration
DROP TRIGGER IF EXISTS trigger_log_confidence ON user_confidence;

-- 2. Alter the 'user_confidence' table
-- Drop the existing Check Constraint ('Red', 'Yellow', 'Green')
ALTER TABLE user_confidence DROP CONSTRAINT IF EXISTS user_confidence_level_check;

-- Cast the column to INTEGER and map the existing strings to logical percentages
ALTER TABLE user_confidence 
ALTER COLUMN level TYPE INTEGER 
USING CASE 
    WHEN level = 'Red' THEN 20 
    WHEN level = 'Yellow' THEN 55 
    WHEN level = 'Green' THEN 90 
    ELSE 0 
END;

-- Add the new 0-100% Check Constraint
ALTER TABLE user_confidence ADD CONSTRAINT user_confidence_level_check CHECK (level >= 0 AND level <= 100);

-- 3. Alter the 'user_confidence_history' table (Same process)
ALTER TABLE user_confidence_history DROP CONSTRAINT IF EXISTS user_confidence_history_level_check;

ALTER TABLE user_confidence_history 
ALTER COLUMN level TYPE INTEGER 
USING CASE 
    WHEN level = 'Red' THEN 20 
    WHEN level = 'Yellow' THEN 55 
    WHEN level = 'Green' THEN 90 
    ELSE 0 
END;

ALTER TABLE user_confidence_history ADD CONSTRAINT user_confidence_history_level_check CHECK (level >= 0 AND level <= 100);

-- 4. Re-establish the Trigger Function to cast the new input correctly
CREATE OR REPLACE FUNCTION log_confidence_history()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO user_confidence_history (user_id, topic_id, level)
    VALUES (NEW.user_id, NEW.topic_id, NEW.level);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_log_confidence
AFTER INSERT OR UPDATE ON user_confidence
FOR EACH ROW EXECUTE FUNCTION log_confidence_history();

-- Migration Complete!
