import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(url, key);

async function makeAdmin() {
    console.log("Escalating all users to Master Admin...");
    let { data, error } = await supabase.from('profiles').update({ is_admin: true }).not('id', 'is', null);
    if (error) {
        console.error("Failed!", error);
    } else {
        console.log("Success! Account privileges elevated.");
    }
}

makeAdmin();
