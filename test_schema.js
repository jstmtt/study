import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    const { error } = await supabase.from('resources').select('*').limit(1);
    console.log('Select Resources:', error ? error.message : 'Success');

    // Test insert with all possible columns
    const { error: insErr } = await supabase.from('resources').insert([{
        module_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        topic_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        title: 'test',
        url: 'test',
        type: 'Doc',
        is_official: true
    }]);
    console.log('Insert Resources err:', insErr);

    const { error: confErr } = await supabase.from('user_confidence').insert([{
        user_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        topic_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        level: 50,
        updated_at: new Date()
    }]);
    console.log('Insert User Confidence updated_at err:', confErr);

    const { error: confErr2 } = await supabase.from('user_confidence').insert([{
        user_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        topic_id: '1cfd7e68-cd74-4b53-aee3-12502c34cb2c',
        level: 50,
        last_updated: new Date()
    }]);
    console.log('Insert User Confidence last_updated err:', confErr2);
}

check();
