import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { HistoryStore } from "../backend/database.js";
import { airportRow, fixtureRow, withFirstObserved } from "../backend/fixtures.js";
import { parseCsv } from "../js/analysis.js";

const csv = [
  "captured_at,aircraft_id,flight_session_id,callsign,flight_number,tail_number,aircraft_type,latitude,longitude,altitude_feet,speed_knots,heading_degrees,on_ground,origin,destination,progress_percent,eta,emergency_active",
  "2026-11-17T22:44:57.388Z,040128,040128:ABC1:1,ABC1,,,C172,42.1,-71.6,3000,110,90,0,,,,,0",
  "2026-11-17T22:44:57.388Z,a3323d,a3323d:DAL2314:1,DAL2314,,,A321,42.2,-71.5,,25,180,1,BOS,LAS,,,0",
  "2026-11-17T22:44:57.388Z,bad,,,,,,,,,,,,,,,,0",
].join("\n");

test("CSV ids stay text, so a leading zero is not lost", () => {
  const rows = parseCsv(csv);
  assert.equal(rows[0].aircraft_id, "040128");
  assert.equal(rows[0].altitude_feet, 3000);
});

test("a CSV row becomes a fixture row with its original time", () => {
  const [first, second, bad] = parseCsv(csv).map(fixtureRow);
  assert.equal(first.flight_session_id, "fixture:040128:ABC1:1");
  assert.equal(first.captured_at, Date.parse("2026-11-17T22:44:57.388Z"));
  assert.equal(second.on_ground, 1);
  assert.equal(second.altitude_feet, null);
  assert.equal(bad, null); // no position: skipped
  assert.equal(fixtureRow({ ...parseCsv(csv)[0], flight_session_id: "fixture:x" }).flight_session_id, "fixture:x");
});

test("first observed is the earliest row of each flight session", () => {
  const rows = withFirstObserved([
    { flight_session_id: "fixture:a", captured_at: 300 },
    { flight_session_id: "fixture:a", captured_at: 100 },
    { flight_session_id: "fixture:b", captured_at: 200 },
  ]);
  assert.deepEqual(rows.map((row) => row.first_observed_at), [100, 100, 200]);
  assert.equal(rows[0].departure_time_source, "first-observed");
});

test("fixtures survive the 7-day cleanup; normal rows do not", (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "fixtures-"));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const store = new HistoryStore(path.join(directory, "test.db"));
  context.after(() => store.close());
  const rows = parseCsv(csv).map(fixtureRow).filter(Boolean);
  assert.equal(store.importFixturePositions(rows), 2);
  assert.equal(store.importFixturePositions(rows), 2); // importing twice is safe
  store.recordSnapshot([{ id: "ffffff", latitude: 42, longitude: -71, observedAt: "2026-11-17T22:00:00.000Z" }], Date.parse("2026-11-17T22:00:00.000Z"));
  assert.equal(store.getReplay(0, Date.now(), 100).length, 3);
  store.removePositionsBefore(Date.now());
  const left = store.getReplay(0, Date.now(), 100);
  assert.equal(left.length, 2);
  assert.ok(left.every((point) => point.flightSessionId.startsWith("fixture:")));
  assert.deepEqual(store.getReplayDates(), ["2026-11-17"]);
});

test("D4 fix: airports from data/airports.csv load into a fresh database (Week 15)", (context) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "airports-"));
  context.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const store = new HistoryStore(path.join(directory, "test.db"));
  context.after(() => store.close());
  const rows = parseCsv("code,iata,icao,name,latitude,longitude\nAPC,APC,KAPC,Napa County,38.2132,-122.281\n0MA1,,0MA1,Heliport,42.36,-71.07\nBAD,,,,,\n");
  assert.equal(rows[1].code, "0MA1"); // stays text
  const airports = rows.map(airportRow).filter(Boolean);
  assert.equal(airports.length, 2);
  assert.equal(store.importAirports(airports), 2);
  assert.deepEqual(store.getAirportsByCodes(["APC", "ZZZ"]).map((a) => a.code), ["APC"]);
});
