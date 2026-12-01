// my-analysis.cjs: my own analysis of data/recorded-day.csv
const fs = require("fs");

// Split one CSV line into fields (handles commas inside quotes)
function splitLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === "," && !inQuotes) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

// Read the file: one object per row, empty cells become null
const lines = fs.readFileSync("data/recorded-day.csv", "utf8").trim().split(/\r?\n/);
const headers = splitLine(lines[0]);
const rows = lines.slice(1).map(line => {
  const cells = splitLine(line);
  const row = {};
  headers.forEach((h, i) => { row[h] = cells[i] === "" ? null : cells[i]; });
  // turn number columns into real numbers
  for (const f of ["altitude_feet", "speed_knots", "on_ground"]) {
    row[f] = row[f] === null ? null : Number(row[f]);
  }
  return row;
});

// Missing-data rate: rows with no value / all rows
function missingRate(rows, field) {
  const missing = rows.filter(r => r[field] === null || r[field] === undefined).length;
  return { missing, total: rows.length, pct: (missing / rows.length * 100).toFixed(2) + "%" };
}

// Average that skips blanks, and reports how many values it used
function average(rows, field) {
  const vals = rows.map(r => r[field]).filter(v => v !== null);
  return { avg: vals.reduce((s, v) => s + v, 0) / vals.length, used: vals.length };
}

// 1. Rows vs distinct aircraft
console.log("Rows:", rows.length);
console.log("Distinct aircraft:", new Set(rows.map(r => r.aircraft_id)).size);

// 2. Speed and altitude: all rows vs airborne only
const airborne = rows.filter(r => r.on_ground !== 1);
console.log("Avg speed (all rows):", average(rows, "speed_knots"));
console.log("Avg speed (airborne):", average(airborne, "speed_knots"));
console.log("Avg altitude (all rows):", average(rows, "altitude_feet"));
console.log("Avg altitude (airborne):", average(airborne, "altitude_feet"));

// 3. Missing-data rates
for (const f of ["speed_knots", "altitude_feet", "callsign", "origin"]) {
  console.log("Missing", f, missingRate(rows, f));
}

// 4. Distinct aircraft per hour (UTC and Uxbridge local = UTC - 5)
const byHour = {};
for (const r of rows) {
  const utcHour = r.captured_at.slice(11, 13);
  const localHour = String(new Date(new Date(r.captured_at).getTime() - 5 * 3600 * 1000).getUTCHours()).padStart(2, "0");
  const key = utcHour + " UTC / " + localHour + ":00 local";
  if (!byHour[key]) byHour[key] = new Set();
  byHour[key].add(r.aircraft_id);
}
for (const key of Object.keys(byHour).sort()) {
  console.log(key, "→", byHour[key].size, "aircraft");
}
// Extra checks
const times = rows.map(r => r.captured_at).sort();
console.log("First:", times[0], "Last:", times[times.length - 1]);

console.log("Ground rows:", rows.filter(r => r.on_ground === 1).length);
console.log("Airborne rows at 0 ft:", airborne.filter(r => r.altitude_feet === 0).length);

// Aircraft that never showed an origin in any row
const withOrigin = new Set(rows.filter(r => r.origin !== null).map(r => r.aircraft_id));
const allAircraft = new Set(rows.map(r => r.aircraft_id));
console.log("Aircraft never showing an origin:", allAircraft.size - withOrigin.size, "of", allAircraft.size);