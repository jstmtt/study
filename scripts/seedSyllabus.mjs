import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from parent directory
dotenv.config({ path: resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase credentials in .env");
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function seed() {
    console.log("Archiving old mock modules...");
    // Set existing mock modules to past so they no longer clutter the active dashboard
    await supabase.from('modules').update({ status: 'past' }).eq('status', 'active');

    console.log("Inserting new EAFM Module...");
    const { data: moduleData, error: moduleError } = await supabase.from('modules').insert({
        name: 'EAFM: Applied Econometrics',
        weight: 100,
        status: 'active',
        theme: '#0ea5e9', // Glassy Blue
    }).select().single();

    if (moduleError) {
        console.error("Error inserting module:", moduleError);
        return;
    }

    const moduleId = moduleData.id;

    const topics = [
        { module_id: moduleId, name: '1. Introduction to econometrics', weight: 10 },
        { module_id: moduleId, name: '2. Models with trends', weight: 22 },
        { module_id: moduleId, name: '3. Modelling volatility', weight: 22 },
        { module_id: moduleId, name: '4. Multi-equation time series models', weight: 23 },
        { module_id: moduleId, name: '5. Cointegration & error-correction', weight: 23 }
    ];

    console.log("Inserting syllabus topics...");
    const { error: topicsError } = await supabase.from('topics').insert(topics);
    if (topicsError) console.error("Error inserting topics:", topicsError);

    console.log("Inserting upcoming timeline events...");
    const events = [
        { title: 'Group Assignment', type: 'Assignment', event_date: '2026-03-24', module_id: moduleId },
        { title: 'Group Presentation', type: 'Project', event_date: '2026-04-02', module_id: moduleId },
        { title: 'Final EAFM Exam', type: 'Exam', event_date: '2026-05-15', module_id: moduleId }
    ];

    const { error: eventsError } = await supabase.from('events').insert(events);
    if (eventsError) console.error("Error inserting events:", eventsError);

    console.log("Successfully ingested EAFM Course Outline! Check the dashboard.");
}

seed();
