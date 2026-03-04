-- StudySync PostgreSQL Schema for Supabase

-- 1. Enable UUID extension if not enabled (usually is by default in Supabase)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Create the Profiles table to store usernames and admin role
CREATE TABLE profiles (
    id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- 3. Create Global Tables (Admin editable, Users view only)

-- Modules
CREATE TABLE modules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    weight NUMERIC NOT NULL DEFAULT 0,
    theme TEXT DEFAULT '#58a6ff',
    status TEXT DEFAULT 'active', -- 'active' or 'past'
    admin_id UUID REFERENCES profiles(id)
);

-- Topics
CREATE TABLE topics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    module_id UUID REFERENCES modules(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    weight NUMERIC NOT NULL DEFAULT 0
);

-- Timeline Events (Exams/Assignments)
CREATE TABLE timeline_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    module_id UUID REFERENCES modules(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    event_date DATE NOT NULL,
    type TEXT DEFAULT 'Exam'
);

-- Resources (The Vault)
CREATE TABLE resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID REFERENCES topics(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    type TEXT DEFAULT 'Official', -- 'Official' (Admin) or 'Additional' (Student)
    added_by UUID REFERENCES profiles(id)
);


-- 4. Create User Data Tables (Users can only edit their own)

-- Study Sessions (Timer Logs)
CREATE TABLE study_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    module_id UUID REFERENCES modules(id) ON DELETE CASCADE,
    topic_id UUID REFERENCES topics(id),
    duration_mins NUMERIC NOT NULL,
    intensity INTEGER DEFAULT 3 CHECK (intensity >= 1 AND intensity <= 5),
    session_date DATE NOT NULL DEFAULT CURRENT_DATE
);

-- User Confidence (Red/Yellow/Green)
CREATE TABLE user_confidence (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    topic_id UUID REFERENCES topics(id) ON DELETE CASCADE,
    level TEXT CHECK (level IN ('Red', 'Yellow', 'Green')) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
    UNIQUE(user_id, topic_id) -- Only one active confidence level per topic per user
);

-- User Confidence History (For the progression chart over time)
CREATE TABLE user_confidence_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    topic_id UUID REFERENCES topics(id) ON DELETE CASCADE,
    level TEXT CHECK (level IN ('Red', 'Yellow', 'Green')) NOT NULL,
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Trigger to automatically log confidence changes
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


-- User Grades (For the Final Boss Calculator)
CREATE TABLE user_grades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    timeline_event_id UUID REFERENCES timeline_events(id) ON DELETE CASCADE,
    score NUMERIC NOT NULL,
    UNIQUE(user_id, timeline_event_id)
);


-- 5. Row Level Security (RLS) Policies

-- Enable RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_confidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_confidence_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_grades ENABLE ROW LEVEL SECURITY;

-- Helper Function to check if Admin
CREATE OR REPLACE FUNCTION is_admin(user_uid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = user_uid AND is_admin = TRUE
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Profiles: Users can read all profiles (to see who uploaded what), but only update their own
CREATE POLICY "Profiles are viewable by everyone" ON profiles FOR SELECT USING (true);
CREATE POLICY "Users can insert their own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Global Tables: Everyone can read. Only Admins can insert/update/delete.
CREATE POLICY "Modules viewable by everyone" ON modules FOR SELECT USING (true);
CREATE POLICY "Modules editable by admin" ON modules FOR ALL USING (is_admin(auth.uid()));

CREATE POLICY "Topics viewable by everyone" ON topics FOR SELECT USING (true);
CREATE POLICY "Topics editable by admin" ON topics FOR ALL USING (is_admin(auth.uid()));

CREATE POLICY "Timeline viewable by everyone" ON timeline_events FOR SELECT USING (true);
CREATE POLICY "Timeline editable by admin" ON timeline_events FOR ALL USING (is_admin(auth.uid()));

-- Resources: Everyone can view. Admins can do anything. Students can insert 'Additional'.
CREATE POLICY "Resources viewable by everyone" ON resources FOR SELECT USING (true);
CREATE POLICY "Admins can manage all resources" ON resources FOR ALL USING (is_admin(auth.uid()));
CREATE POLICY "Students can insert Additional resources" ON resources FOR INSERT WITH CHECK (auth.uid() = added_by AND type = 'Additional');
CREATE POLICY "Students can delete own resources" ON resources FOR DELETE USING (auth.uid() = added_by);

-- User Data Tables: Users can only read/write their own data
CREATE POLICY "Users manage own study sessions" ON study_sessions FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own confidence" ON user_confidence FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users read own confidence history" ON user_confidence_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own grades" ON user_grades FOR ALL USING (auth.uid() = user_id);

-- Note: user_confidence_history insertion is handled securely via the trigger above.
