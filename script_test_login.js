import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(url, key);

async function testLogin() {
    console.log("Testing login for matt@studysync.app / admin1");
    const { data, error } = await supabase.auth.signInWithPassword({
        email: 'matt@studysync.app',
        password: 'admin1'
    });

    if (error) {
        console.error("Login failed:", error.message, error);
    } else {
        console.log("Login succeeded!", data.user.id);
    }
}

testLogin();
