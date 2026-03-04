import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

async function uploadTestResource() {
    try {
        console.log("Registering a brand new synthetic auth account...");
        const email = `test_ai_${Date.now()}@test.com`;

        const { data: authData, error: authErr } = await supabase.auth.signUp({
            email,
            password: 'password123'
        });

        if (authErr) throw authErr;

        const user = authData.user;
        console.log("Successfully created and logged in as:", user.email);

        console.log("Polling for public.profiles trigger completion...");
        let profileExists = false;
        for (let i = 0; i < 10; i++) {
            const { data } = await supabase.from('profiles').select('id').eq('id', user.id).single();
            if (data) {
                profileExists = true;
                break;
            }
            await new Promise(r => setTimeout(r, 1000));
        }

        if (!profileExists) {
            console.log("Manual fallback: Inserting profile programmatically because the trigger failed...");
            const { error: profileErr } = await supabase.from('profiles').insert([{ id: user.id, username: email.split('@')[0], is_admin: false }]);
            if (profileErr) throw profileErr;
        }

        console.log("Uploading test_syllabus.pdf to Supabase Storage...");
        const fileContent = fs.readFileSync('test_syllabus.pdf');

        const fileName = `test-syllabus-${Date.now()}.pdf`;

        const { error: uploadError } = await supabase.storage
            .from('resources')
            .upload(fileName, fileContent, {
                contentType: 'application/pdf',
                upsert: true
            });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
            .from('resources')
            .getPublicUrl(fileName);

        const publicUrl = publicUrlData.publicUrl;
        console.log("File uploaded successfully:", publicUrl);

        // Fetch module ID for ECO4104Z
        const { data: modules } = await supabase.from('modules').select('id').eq('name', 'ECO4104Z (Applied Econometrics)').limit(1);
        const moduleId = modules[0]?.id;

        if (!moduleId) throw new Error("Could not find ECO4104Z module");

        console.log("Inserting into resources table...");
        const { error: dbError } = await supabase
            .from('resources')
            .insert([{
                module_id: moduleId,
                title: 'AI Economics Test Syllabus',
                url: publicUrl,
                type: 'Document',
                added_by: user.id
            }]);

        if (dbError) throw dbError;
        console.log("Resource successfully injected into Vault!");

    } catch (err) {
        console.error("Script failed:", err);
    }
}

uploadTestResource();
