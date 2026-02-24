import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const publicDir = path.join(__dirname, '..', 'public');
const brokerA = path.join(publicDir, 'broker_a_old.csv');
const brokerB = path.join(publicDir, 'broker_b_new.csv');

// We simulate Dad depositing an initial $20k and then adding $1,500 every month.
let currentPrincipal = 20000;
const MONTHLY_DEPOSIT = 1000;

function processCsv(filePath) {
    if (!fs.existsSync(filePath)) {
        console.log(`File not found: ${filePath}`);
        return;
    }

    const csvText = fs.readFileSync(filePath, 'utf8');
    const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });

    const newData = parsed.data.map((row, index) => {
        // Determine the raw value
        const rawValue = row.Close || row.Balance || row.NetValue || row['Account Value'];
        const balance = parseFloat(String(rawValue).replace(/[^0-9.-]+/g, ""));

        // Add monthly deposit, except for the very first entry (month 0)
        if (index > 0 || filePath.includes('broker_b')) {
            // Only increment if it's not the absolute start, or if we are continuing in broker B
            currentPrincipal += MONTHLY_DEPOSIT;
        }

        // Ensure principal never magically exceeds the balance in our dummy data (market crash scenario)
        // Actually, in a real scenario principal CAN exceed balance if they lose money. 
        // But for "Free Money Wedge" it's cleaner if we cap it or just let it ride. Let's just let it ride, but cap it so it looks nice for the demo
        const effectivePrincipal = Math.min(currentPrincipal, balance * 0.95);

        return {
            ...row,
            Principal: effectivePrincipal.toFixed(2),
        };
    });

    const newCsv = Papa.unparse(newData);
    fs.writeFileSync(filePath, newCsv, 'utf8');
    console.log(`Updated ${filePath} with Principal column.`);
}

console.log("Starting Principal injection...");
processCsv(brokerA);
processCsv(brokerB);
console.log("Done.");
