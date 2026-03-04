-- Seed script for EAFM Course Syllabus
-- Run this in the Supabase SQL Editor to bypass RLS and populate your live modules!

BEGIN;

-- 1. Archive any existing 'mock' active modules so we have a clean slate for the real course
UPDATE modules SET status = 'past' WHERE status = 'active';

-- 2. Insert the main EAFM Module and capture its generated UUID
DO $$ 
DECLARE 
    new_module_id UUID;
BEGIN
    INSERT INTO modules (name, weight, theme, status)
    VALUES ('EAFM: Applied Econometrics', 100, '#0ea5e9', 'active')
    RETURNING id INTO new_module_id;

    -- 3. Insert the 5 Syllabus Topics linked to this new module
    INSERT INTO topics (module_id, name, weight) VALUES
        (new_module_id, '1. Introduction to econometrics', 10),
        (new_module_id, '2. Models with trends', 22),
        (new_module_id, '3. Modelling volatility', 22),
        (new_module_id, '4. Multi-equation time series models', 23),
        (new_module_id, '5. Cointegration & error-correction', 23);

    -- 4. Insert the upcoming Timeline Events linked to this new module
    INSERT INTO timeline_events (module_id, title, type, event_date) VALUES
        (new_module_id, 'Group Assignment', 'Assignment', '2026-03-24'),
        (new_module_id, 'Group Presentation', 'Project', '2026-04-02'),
        (new_module_id, 'Final EAFM Exam', 'Exam', '2026-05-15');

END $$;
COMMIT;
