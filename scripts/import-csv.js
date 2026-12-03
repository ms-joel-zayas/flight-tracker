/*
 * Week 13 (mentor tool): load a CSV export back into SQLite as test fixtures.
 *
 *   npm run import-csv -- data/recorded-day.csv [data/recorded-2026-11-18.csv ...]
 *
 * Why: the backend keeps 7 days of history and deletes older rows. Verification in
 * Weeks 13-14 needs the SAME recorded flights every time, so imported rows are marked
 * as fixtures ("fixture:" sessions) and the 7-day cleanup never deletes them.
 * Timestamps are kept exactly as recorded. Importing the same file twice is safe.
 * Stop the server first (SQLite allows one writer at a time).
 */
import fs from "node:fs";
import { loadConfig } from "../backend/config.js";
import { HistoryStore } from "../backend/database.js";
import { parseCsv } from "../js/analysis.js";
import { fixtureRow, withFirstObserved } from "../backend/fixtures.js";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("Usage: npm run import-csv -- data/recorded-day.csv [more.csv ...]");
  process.exit(1);
}

// Read every file first, so a flight that crosses midnight (two files) keeps one "first observed" time.
const perFile = files.map((file) => {
  const rows = parseCsv(fs.readFileSync(file, "utf8"));
  const fixtures = rows.map(fixtureRow).filter(Boolean);
  return { file, fixtures, skipped: rows.length - fixtures.length };
});
const all = withFirstObserved(perFile.flatMap((item) => item.fixtures));
const firstObserved = new Map(all.map((row) => [row.flight_session_id, row.first_observed_at]));

const store = new HistoryStore(loadConfig().sqlitePath);
try {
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
