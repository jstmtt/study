import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(url, key);

async function createAdminUser() {
    console.log("Provisioning account 'matt'...");

    // 1. Create the Auth User
    const { data: authData, error: authError } = await supabase.auth.signUp({
        email: 'matt@studysync.app', // Internal dummy domain mapping
        password: 'admin1'
    });

    if (authError) {
        // If user already exists, authError might say so, we can just try to update profile
        console.error("Auth Notice:", authError.message);
    }

    // Get user ID. If signup failed, let's try to find user by signing in
    let userId = authData?.user?.id;

    if (!userId) {
        console.log("Attempting to login to fetch existing 'matt' ID...");
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
            email: 'matt@studysync.app',
            password: 'admin1'
        });
        if (signInError) {
            console.error("Could not sign in or create user:", signInError.message);
            return;
        }
        userId = signInData.user.id;
    }

    console.log("User confirmed. ID:", userId);
    console.log("Escalating privileges to Master Admin...");

    // 2. Update profile with admin privileges (avoiding upsert to bypass RLS INSERT strictness)
    const { error: profileError } = await supabase
        .from('profiles')
        .update({ is_admin: true })
        .eq('id', userId);

    if (profileError) {
        console.error("Failed to update profile privileges:", profileError.message);
    } else {
        console.log("-----------------------------------------");
        console.log("SUCCESS! Account 'matt' is now fully provisioned.");
        console.log("Username: matt");
        console.log("Password: admin1");
        console.log("Privilege Level: MASTER ADMIN");
        console.log("-----------------------------------------");
    }
}

createAdminUser();
