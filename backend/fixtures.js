/*
 * Week 13: turn one row of a CSV export (data/*.csv) into a database row marked as a test fixture.
 * Used by scripts/import-csv.js; tested in test/fixtures.test.js.
 */

const toMs = (value) => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : null;
};
const number = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function fixtureRow(row) {
  const capturedAt = toMs(row.captured_at);
  const latitude = number(row.latitude);
  const longitude = number(row.longitude);
  if (!row.aircraft_id || capturedAt === null || latitude === null || longitude === null) return null;
  const session = String(row.flight_session_id || row.aircraft_id).replace(/^fixture:/, "");
  return {
    aircraft_id: String(row.aircraft_id).toLowerCase(),
    flight_session_id: `fixture:${session}`,
    captured_at: capturedAt,
    observed_at: capturedAt,
    callsign: row.callsign,
    flight_number: row.flight_number,
    tail_number: row.tail_number,
    aircraft_type: row.aircraft_type,
    latitude,
    longitude,
    altitude_feet: number(row.altitude_feet),
    speed_knots: number(row.speed_knots),
    heading_degrees: number(row.heading_degrees),
    origin: row.origin,
    destination: row.destination,
    first_observed_at: null,
    departure_time_source: null,
    on_ground: row.on_ground === null || row.on_ground === undefined ? null : row.on_ground ? 1 : 0,
    eta: row.eta ? toMs(row.eta) : null,
    progress_percent: number(row.progress_percent),
    emergency_active: row.emergency_active === 1 ? 1 : 0,
  };
}


/*
 * The export has no "first observed" column, so work it out again: the earliest row of each
 * flight session. The detail panel shows it as "First observed".
 */
// Week 15 (D4): one row of data/airports.csv -> an airport record, or null if it has no position.
export function airportRow(row) {
  const latitude = number(row.latitude);
  const longitude = number(row.longitude);
  if (!row.code || latitude === null || longitude === null) return null;
  return { code: String(row.code), iata: row.iata ?? null, icao: row.icao ?? null, name: row.name ?? null, latitude, longitude };
}

export function withFirstObserved(rows) {
  const first = new Map();
  for (const row of rows) {
    const known = first.get(row.flight_session_id);
    if (known === undefined || row.captured_at < known) first.set(row.flight_session_id, row.captured_at);
  }
  return rows.map((row) => ({
    ...row,
    first_observed_at: first.get(row.flight_session_id),
    departure_time_source: "first-observed",
  }));
}
