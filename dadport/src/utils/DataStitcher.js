import Papa from "papaparse";

/**
 * Fetches multiple CSV files from the public folder, parses them, 
 * standardizes their columns, and stitches them into a single chronological timeline.
 */
export const fetchAndStitchBrokers = async (filePaths) => {
  let combinedTimeline = [];

  for (const path of filePaths) {
    const response = await fetch(path);
    const csvText = await response.text();

    const parsed = Papa.parse(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    // The Universal Translator: Mapping chaotic broker columns to our standard format
    const normalized = parsed.data.map(row => {
      // Add your dad's specific CSV column names here if they differ
      const rawDate = row.Date || row.Timestamp || row['Trade Date'];
      const rawValue = row.Close || row.Balance || row.NetValue || row.NetValue_USD || row['Account Value'];
      const rawPrincipal = row.Principal || row.Principal_USD;

      return {
        date: new Date(rawDate).toISOString().split('T')[0], // Standardize to YYYY-MM-DD
        value: parseFloat(String(rawValue).replace(/[^0-9.-]+/g, "")), // Strip out £, $, or commas
        principal: rawPrincipal ? parseFloat(String(rawPrincipal).replace(/[^0-9.-]+/g, "")) : 0
      };
    }).filter(item => !isNaN(item.value) && item.date); // Filter out empty or broken rows

    combinedTimeline = [...combinedTimeline, ...normalized];
  }

  // Sort the grand timeline chronologically
  return combinedTimeline.sort((a, b) => new Date(a.date) - new Date(b.date));
};