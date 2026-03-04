import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(url, key);

async function repairProfile() {
    console.log("Authenticating to retrieve Auth ID...");
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: 'matt@studysync.app',
        password: 'admin1'
    });

    if (authError) return console.error("Could not sign in:", authError.message);

    const userId = authData.user.id;
    console.log("Found Orphaned Auth ID:", userId);

    // Check if profile exists
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', userId).single();
    if (profile) {
        console.log("Profile already exists! Ensuring admin status...");
        await supabase.from('profiles').update({ is_admin: true }).eq('id', userId);
        console.log("Profile repaired.");
    } else {
        console.log("Profile missing. Forcibly grafting into profiles schema...");
        const { error: insertError } = await supabase.from('profiles').insert([{
            id: userId,
            username: 'matt',
            is_admin: true
        }]);

        if (insertError) {
            console.error("Failed to graft profile:", insertError);
        } else {
            console.log("Successfully grafted profile for 'matt'!");
        }
    }
}

repairProfile();
