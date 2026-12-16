/*
 * Week 13 (mentor tool): load CSV exports back into SQLite as test fixtures.
 *
 *   npm run import-csv -- data/recorded-day.csv [data/recorded-2026-11-18.csv ...]
 *
 * Why: the backend keeps 7 days of history and deletes older rows. Verification needs the
 * SAME recorded flights every time, so imported rows are marked as fixtures ("fixture:"
 * sessions) and the 7-day cleanup never deletes them. Timestamps are kept exactly as
 * recorded. Importing the same file twice is safe. Stop the server first.
 *
 * Week 15 (D4): data/airports.csv (airport positions used by the recordings) is loaded too,
 * automatically, so a fresh database can draw airports and projected paths.
 */
import fs from "node:fs";
import { loadConfig } from "../backend/config.js";
import { HistoryStore } from "../backend/database.js";
import { parseCsv } from "../js/analysis.js";
import { airportRow, fixtureRow, withFirstObserved } from "../backend/fixtures.js";

const AIRPORTS_FILE = "data/airports.csv";
const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: npm run import-csv -- data/recorded-day.csv [more.csv ...]");
  process.exit(1);
}

const isAirportsFile = (rows) => rows.length > 0 && "code" in rows[0] && !("aircraft_id" in rows[0]);
const allFiles = files.includes(AIRPORTS_FILE) || !fs.existsSync(AIRPORTS_FILE) ? files : [AIRPORTS_FILE, ...files];

// Read every file first, so a flight that crosses midnight (two files) keeps one "first observed" time.
const airportFiles = [];
const perFile = [];
for (const file of allFiles) {
  const rows = parseCsv(fs.readFileSync(file, "utf8"));
  if (isAirportsFile(rows)) {
    airportFiles.push({ file, airports: rows.map(airportRow).filter(Boolean) });
  } else {
    const fixtures = rows.map(fixtureRow).filter(Boolean);
    perFile.push({ file, fixtures, skipped: rows.length - fixtures.length });
  }
}
const all = withFirstObserved(perFile.flatMap((item) => item.fixtures));
const firstObserved = new Map(all.map((row) => [row.flight_session_id, row.first_observed_at]));

const store = new HistoryStore(loadConfig().sqlitePath);
try {
  for (const { file, airports } of airportFiles) {
    console.log(`${file}: imported ${store.importAirports(airports)} airports`);
  }
  for (const { file, fixtures, skipped } of perFile) {
    const rows = fixtures.map((row) => ({
      ...row,
      first_observed_at: firstObserved.get(row.flight_session_id),
      departure_time_source: "first-observed",
    }));
    const written = store.importFixturePositions(rows);
    const days = [...new Set(rows.map((row) => new Date(row.captured_at).toISOString().slice(0, 10)))];
    console.log(`${file}: imported ${written} rows as fixtures (${skipped} skipped). Replay dates (UTC): ${days.join(", ")}`);
  }
} finally {
  store.close();
}
