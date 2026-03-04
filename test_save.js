import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    console.log('Authenticating as matt...');
    const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: 'matt@studysync.app',
        password: 'admin1',
    });

    if (authErr) return console.error('Auth failed:', authErr.message);

    console.log('User signed in:', authData.user.id);

    const { data: userRecord } = await supabase.auth.getUser();
    const userId = userRecord.user.id;

    // Get a valid topic ID
    const { data: topic } = await supabase.from('topics').select('id').limit(1).single();
    if (!topic) return console.error('No topics found.');

    console.log('Testing insert for topic:', topic.id, 'user:', userId);

    const { error: confErr, data: confData } = await supabase.from('user_confidence').upsert({
        user_id: userId,
        topic_id: topic.id,
        level: 50,
        updated_at: new Date().toISOString()
    }, { onConflict: 'user_id, topic_id' });

    console.log('Upsert result error:', confErr);
    console.log('Upsert result data:', confData);
}

check();
