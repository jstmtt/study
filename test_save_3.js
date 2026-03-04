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

    const userId = authData.user.id;

    // Select contents
    const { data: confData, error: confErr } = await supabase.from('user_confidence').select('*').eq('user_id', userId);
    console.log('user_confidence rows:', confData);

    const { data: histData } = await supabase.from('user_confidence_history').select('*').eq('user_id', userId);
    console.log('user_confidence_history rows:', histData);
}

check();
