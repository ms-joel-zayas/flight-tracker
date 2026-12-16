/*
 * Week 15 (mentor tool, D4): save the airport positions used by recorded CSV files to
 * data/airports.csv, so npm run import-csv can rebuild them on a fresh database.
 *
 *   npm run export-airports -- data/recorded-day.csv data/recorded-2026-11-18.csv
 *
 * Run it against a database that has seen those flights live (it has the airports table filled).
 */
import fs from "node:fs";
import { loadConfig } from "../backend/config.js";
import { HistoryStore } from "../backend/database.js";
import { parseCsv } from "../js/analysis.js";

const OUTPUT = "data/airports.csv";
const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: npm run export-airports -- data/recorded-day.csv [more.csv ...]");
  process.exit(1);
}
const codes = new Set();
for (const file of files) {
  for (const row of parseCsv(fs.readFileSync(file, "utf8"))) {
    if (row.origin) codes.add(row.origin);
    if (row.destination) codes.add(row.destination);
  }
}
const store = new HistoryStore(loadConfig().sqlitePath);
const airports = store.getAirportsByCodes([...codes]);
store.close();
const cell = (value) => {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const lines = ["code,iata,icao,name,latitude,longitude", ...airports.map((a) => [a.code, a.iata, a.icao, a.name, a.latitude, a.longitude].map(cell).join(","))];
fs.writeFileSync(OUTPUT, `${lines.join("\n")}\n`);
console.log(`Wrote ${airports.length} of ${codes.size} airports used by the recordings to ${OUTPUT}${airports.length < codes.size ? ` (${codes.size - airports.length} not in this database)` : ""}`);
