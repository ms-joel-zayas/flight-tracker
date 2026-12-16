# Flight Tracker — Version 1.0 (Week 15)

This is the MatrixSpace and Uxbridge High School internship flight tracker.

> This branch (`v10-final`, build v10.0) is the mentor reference for Week 15 and the Version 1.0 release candidate. Students do the Week 15 work in their own `v10-uxbridge` branch, created from their final Week 14 work, and use this branch as a reference, not as an answer key to copy.

Week 10 connects the same frontend to two kinds of data:

- **Live:** the browser asks our backend for the latest nearby aircraft.
- **Replay:** the browser asks the same backend for positions already recorded in SQLite.

The frontend does not need to know which outside flight-data service answered. CORS, provider authentication, timeouts, retries, caching, and outages belong to the mentor-owned backend.

## Run the demo

Requirements: Node.js 20 or newer. From a fresh clone:

```sh
npm install
cp .env.example .env
npm run import-csv -- data/recorded-day.csv data/recorded-2026-11-18.csv
npm start
```

Open <http://localhost:3000> → REPLAY → 2026-11-17 → step forward once (frame 2) → click N101NY. Release notes: [RELEASE_NOTES.md](RELEASE_NOTES.md). Known issues: [KNOWN_ISSUES.md](KNOWN_ISSUES.md).

## Run it


Requirements: Node.js 20 or newer.

```sh
npm install
cp .env.example .env
npm start
```

Open <http://localhost:3000>.

Express serves both the page and `/api`, so do not start a second frontend server. No API key is needed for the default path.

**Replay works from the first run.** When the database has no replay dates yet, the server loads the Week 8/9 `data.json` flights as yesterday's replay (5 frames, 15 minutes apart, UTC). They are the same made-up cross-country placeholders, so they prove the replay path works without a network; real recorded days appear next to them as the server collects live data. Run `npm run seed` to reload them (for example after a week, when the 7-day history window has removed them). Recording and seeding a real Uxbridge-area day is a Challenge idea.

**Showing a failure on purpose (mentors).** Set `DEMO_FAILURE` in `.env` and restart the server:

| `DEMO_FAILURE=` | What the page shows |
|---|---|
| `down` | The providers fail from the start: "LIVE · NO DATA YET · RETRYING" and a "Waiting for live flight data" box |
| `stale` | The first update works, then every update fails: aircraft stay, "RETRYING", then "DATA STALE" after `STALE_AFTER_SECONDS` |
| `empty` | The providers answer with no aircraft: "No aircraft in the tracking area right now" |
| `timeout` | `/api/aircraft` answers after 12 s; the browser gives up after 10 s: "API UNAVAILABLE" |

Leave it blank for normal use. Stopping the server (Ctrl+C) with the page open shows the "cannot reach the API" case.

## Week 10 objective

Make the replay path reliable first, then use the mentor-provided live adapter through the same UI.

The page should clearly show:

1. **Loading** — a request is in progress.
2. **Success** — live aircraft or replay frames arrived.
3. **No data** — the request worked, but there is nothing to show.
4. **Error or stale data** — the request failed, or the last good update is too old.

Students are not responsible for solving external API authentication, CORS, proxying, rate limits, or provider outages.

## Week 11: analyze the recorded data

Week 11 turns recorded flights into answers. Nothing on the map changes; the new pieces are for analysis.

- **Download CSV:** in REPLAY mode, the replay bar shows **Download this day as CSV** for the selected date. It opens in Excel, Google Sheets or Numbers.
- **`GET /api/export?date=YYYY-MM-DD&format=csv|json`:** every recorded row of one UTC day. Seeded `data.json` placeholder rows are left out. Headers `X-Export-Rows` and `X-Export-Truncated` report the size.
- **`js/analysis.js`:** the mentor reference measures (count, distinct count, min, max, average, median, missing-data rate, aircraft per hour, update gaps, plus the challenge measures distance from Uxbridge and climb rate). Students write their own and cross-check.
- **`npm run analyze -- data/recorded-day.csv`:** prints the reference summary for a CSV file.
- **`npm run export-day -- YYYY-MM-DD data/recorded-day.csv`:** mentor tool that writes one day from SQLite without starting the server.

**One row is not one aircraft.** A row is saved for every aircraft about every 30 seconds, so one flight appears in many rows. "How many aircraft?" means counting distinct `aircraft_id` values.

| Column | Meaning |
| --- | --- |
| `captured_at` | When our backend saved the snapshot (ISO time, UTC) |
| `aircraft_id` | ICAO hex address: the same aircraft all day |
| `flight_session_id` | One continuous visit to the tracking area |
| `callsign`, `flight_number`, `tail_number`, `aircraft_type` | Identity; often empty |
| `latitude`, `longitude` | Position in degrees |
| `altitude_feet`, `speed_knots`, `heading_degrees` | Empty when the aircraft did not report them |
| `on_ground` | 1 on the ground, 0 airborne, empty if unknown |
| `origin`, `destination` | Route codes when ADSBDB knew the route |
| `progress_percent`, `eta` | Estimated by our backend from the route |
| `emergency_active` | 1 when the aircraft squawked an emergency code |

An empty cell means "missing", not zero. Leave empty cells out of averages and count them as missing data instead.

## Week 15: defects, debugging, and release

Week 15 fixes the open defects, retests them, and declares Version 1.0 (release candidate, build v10.0).

- **Fixed in v10.0** (details, causes and retests in [docs/DEFECTS.md](docs/DEFECTS.md)):
  - D2: each replay speed has its own rate (`replayFrameDelayMs()` in `js/api.js`: 1× = 8 s per frame, 10× = 0.8 s).
  - D3: the detail panel closes when a search or filter hides the selected aircraft (emergencies stay open).
  - D4: `data/airports.csv` is imported automatically by `npm run import-csv`, so a fresh clone shows projected paths. Rebuild it with `npm run export-airports -- data/*.csv`.
- **Retest and regression:** the Week 15 section of [docs/VERIFICATION.md](docs/VERIFICATION.md). All 15 tests pass on a fresh database.
- **Smoke test:** [docs/SMOKE_TEST.md](docs/SMOKE_TEST.md), 5 items, run on every release candidate.
- **Release package:** [RELEASE_NOTES.md](RELEASE_NOTES.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md), and "Run the demo" above.

## Week 14: verification and evidence

Week 14 proves the requirements with tests. The mentor reference is **[docs/VERIFICATION.md](docs/VERIFICATION.md)**: 9 requirement tests and 6 edge cases, each with steps, expected result, actual result, PASS/FAIL and evidence (`docs/evidence/`). Failures are recorded in **[docs/DEFECTS.md](docs/DEFECTS.md)**.

- **Fixed in v9.0 (D1):** clicking an aircraft on the map now opens its details. Before, Leaflet treated the click as a click on the empty map and closed the popup and panel straight away (`closePopupOnClick: false` in `initializeMap()`).
- **Found and fixed in Week 15 (v10.0):** D2 replay speed buttons had no effect; D3 a hidden selected aircraft kept its panel open; D4 a fixtures-only database had no airport positions.
- **Every state a test needs can be caused on purpose:**

  | To test… | Use |
  |---|---|
  | The same flights every time | `npm run import-csv -- data/recorded-day.csv data/recorded-2026-11-18.csv` |
  | An emergency | `DEMO_EMERGENCY=N101NY` |
  | No aircraft | `DEMO_FAILURE=empty` |
  | Data unavailable | `DEMO_FAILURE=down` |
  | Stale data (needs internet) | `DEMO_FAILURE=stale` |
  | A slow answer | `DEMO_FAILURE=timeout` |

- **Automated checks:** `npm test` (backend and frontend checks) proves the logic underneath. The manual tests prove what a user sees.

## Week 13: traceability and readiness

Week 13 asks: did we build what the requirements say, and can we prove it? The mentor reference answer is **[docs/TRACEABILITY.md](docs/TRACEABILITY.md)**: one row per student requirement (REQ-02 to REQ-09) with where it is implemented, its status, how it will be proven, and where the evidence is. Screenshots are in `docs/evidence/`.

- **Find a requirement in the code.** Search for its ID (for example `REQ-04`). Each function in `js/app.js` that implements a requirement starts with a `// REQ-xx` comment; page sections are labelled in `index.html` and `css/styles.css`.
- **Keep the test data.** The backend deletes recorded rows after 7 days, so Week 13–14 tests would not be repeatable. Stop the server, then load the recordings back in as fixtures that are never deleted:

  ```sh
  npm run import-csv -- data/recorded-day.csv data/recorded-2026-11-18.csv
  ```

  Timestamps stay as recorded; importing twice is safe. Replay dates 2026-11-17 and 2026-11-18 then always exist.
  - `data/recorded-day.csv`: 17 Nov, 5:27–7:34 pm, 193 aircraft (Week 11).
  - `data/recorded-2026-11-18.csv`: 18 Nov, almost the full day, 942 aircraft.
- **Test an emergency on demand (REQ-09).** No recording contains a real emergency. Set `DEMO_EMERGENCY=N101NY` in `.env` and restart: that callsign shows as a test emergency (squawk 7700) in live and replay, with the reason "Test emergency (DEMO_EMERGENCY)". Nothing is saved to the database. Leave it blank for normal use.
- **REQ-09 is now red.** Red is the only color in the black-and-white wireframe, used only for emergencies: red icon with a pulsing outline, red alert banner, red ⚠ in the list. The pulse, the ⚠ and the banner text mean it never relies on color alone.

## Week 12: interaction and visualization

Week 12 is about what the user sees when they pick one aircraft. Run `npm install` once after pulling this branch: it adds Chart.js.

- **One selection drives everything.** `state.selectedId` is the only record of which aircraft is selected.
  - The list row, the map marker, the trail and the detail panel all render from it.
  - The selection survives live refreshes and replay frames.
  - Escape, the × button, or a click on empty map clears it.
- **The aircraft left.** If the selected aircraft is no longer in the data, the panel stays open with its last values, dimmed, and says "Not in the tracking area … Last seen …".
- **What the user needs first.** Callsign, altitude, speed and heading are at the top of the panel. Tail number, aircraft, operator, vertical rate and squawk are under **More details**.
- **Missing fields, in words.**
  - Missing values show "Not available".
  - An aircraft on the ground shows "On ground" for altitude.
  - A flight with no route shows **"Route not published"** instead of "— → —" (the Week 11 recommendation: 58% of aircraft in the recorded evening had no route).
- **Chart tab (Chart.js 4.5.1).** Altitude or speed over time for the selected aircraft.
  - Labelled axes with units, and a dot on the newest point.
  - A gap wherever a value is missing; the line never runs through data we do not have.
  - A one-sentence summary under the chart, which screen readers also read. For example: "Descended from 10,250 ft to 6,000 ft in 4 min."
  - The pure helpers are in `js/chart-data.js`, tested in `tests/chart-data.test.js`.
- **Replay charts use the full history.** Replay frames are 15 minutes apart, so a selected replay aircraft loads its own recorded points (every 30 s) from `/api/aircraft/:id/history`. The chart and trail stop at the frame being shown.

### Test aircraft from the recorded evening

Use REPLAY on **2026-11-17**. Frame times are UTC; Uxbridge is 5 hours behind.

| Frame (UTC) | Aircraft | What to check |
| --- | --- | --- |
| 2 · 22:44 | N101NY | Route HPN → APC. Chart: "Descended from 10,250 ft to 6,000 ft in 4 min". Toggle Speed. |
| 2 · 22:44 | N161B | "Route not published" in the list and the panel; no ETA. Step to frame 3: "Not in the tracking area in this frame". |
| 2 · 22:44 | DAL2314 | Just landed: altitude shows "On ground". Chart: the descent to −350 ft, then a gap for the 10 samples on the ground (no line drawn through them). |
| 2 · 22:44 | N53569 | Airborne at −125 ft: the value is shown as reported (the Week 11 anomaly). |
| 2026-11-18, frame 1 · 00:14 | N789FD (B752) | No callsign: the list shows the tail number instead; Callsign shows "Not available"; on the ground, no route. |

> The backend keeps 7 days of history (`HISTORY_RETENTION_HOURS=168`). From Week 13, `npm run import-csv` restores the recordings as fixtures that are never deleted (see above).

## Student work and mentor-owned code

| Path | Who works here? | Purpose |
|---|---|---|
| `index.html` | Students | Page structure and accessible labels |
| `css/styles.css` | Students | Visual design and responsive layout |
| `js/app.js` | Students | UI state, loading/error messages, map, selection, and replay controls |
| `js/api.js` | Mentor-prepared; students may read it | Small, stable browser request and formatting helpers |
| `backend/` | Mentors | Providers, normalization, retry logic, enrichment, SQLite, and API routes |
| `.env` / `.env.example` | Mentors | Server-only configuration and optional secrets |
| `test/` | Mentors | Backend and API contract tests |
| `data.json`, `js/quality.js`, `tests/` | Earlier-week reference | Week 8/9 data-quality fixtures; not used by the live page at runtime |

Never put provider URLs or API keys in `index.html`, `css/`, or `js/`.

## Request and response flow

```text
Student frontend
    |
    | fetch("/api/aircraft")
    v
Mentor-owned Express API
    |
    +-- live positions: ADSB.fi, with ADSB.lol fallback
    +-- aircraft and route details: ADSBDB
    +-- optional schedule details: AirLabs
    +-- recorded replay: SQLite
```

The important idea is the stable middle line: the frontend always calls our API. A provider can fail or be replaced without requiring students to rewrite the interface.

## Frontend API

| Request | What the frontend receives |
|---|---|
| `GET /api/aircraft` | Current normalized aircraft, update status, and the tracking region |
| `GET /api/aircraft/:id` | Extra details for one selected aircraft |
| `GET /api/aircraft/:id/history` | Recent points for its trail and altitude chart |
| `GET /api/replay/dates` | UTC dates that have recorded data |
| `GET /api/replay?date=YYYY-MM-DD` | Downsampled replay frames for one day |
| `GET /api/health` | Feed and provider status for mentors (also shows `demoFailure` when the demo switch is on) |

The live list and replay frames use the same field names, including:

```js
{
  id,
  callsign,
  flightNumber,
  tailNumber,
  latitude,
  longitude,
  altitudeFeet,
  speedKnots,
  headingDegrees,
  origin,
  destination
}
```

Some values can be `null`. The UI should say **Not available** or **Route not published** instead of inventing information.

## Aircraft popup and detail panel

ADSB.fi usually supplies the live position, callsign, registration, aircraft type code, altitude, speed, heading, vertical rate, and squawk. When an aircraft is selected, the backend makes one cached ADSBDB lookup to add the full aircraft model, manufacturer, registered owner or airline operator, and a plausible route when published.

AirLabs is optional. If a mentor configures a key, it can add scheduled departure and arrival information. The core app still works when AirLabs is disabled.

Not every aircraft will have an origin and destination:

- Small private aircraft often do not publish a flight plan.
- A callsign can be missing, reused, or temporarily incorrect.
- A route result is hidden when the current aircraft position makes that route implausible.
- An outside data source can be unavailable.

That is normal live-data behavior and is a useful Week 10 lesson: a successful response can still contain incomplete fields.

## How `js/app.js` is organized

The numbered sections follow the pattern used by the earlier `*-final` branches:

1. Grab the page pieces and shared constants.
2. Keep UI state in one `state` object.
3. Read normalized live or replay records through small helpers.
4. Build and update the flight list and Leaflet map.
5. Load one selected aircraft and its history.
6. Show loading, success, stale, and error states.
7. Control replay dates, frames, playback, and speed.
8. Connect clicks and keyboard input to update functions.
9. Start the application.

Leaflet still receives `[latitude, longitude]`. Markers, trails, and projected routes are rebuilt from the current state. Selecting a marker opens the same details as selecting its list row.

## What the application currently does

- Polls our backend every 30 seconds by default.
- Searches by flight number, callsign, tail number, or aircraft ID.
- Filters by known origin and destination airports.
- Shows enriched aircraft identity and live movement in the popup and detail panel.
- Draws a selected aircraft trail and altitude history.
- Displays emergency broadcasts and emergency squawk codes.
- Replays retained snapshots by UTC date at 1×, 2×, 5×, or 10×.
- Keeps the last good snapshot visible when a provider temporarily fails.

## Project layout

```text
flight-tracker/
  index.html                 page structure
  css/styles.css             numbered visual sections
  js/app.js                  student-facing UI behavior
  js/api.js                  browser API and formatting helpers
  backend/                   mentor-owned server implementation
    app.js                   our stable HTTP routes
    collector.js             30-second live collection and retry behavior
    aircraft-enricher.js     selected-aircraft details
    providers/               outside provider adapters
    database.js              SQLite history and replay
    seed.js                  loads data.json into replay (npm run seed; automatic when empty)
    providers/demo.js        DEMO_FAILURE: fail on purpose for presentations
    export.js                Week 11 CSV/JSON export of one recorded day
  js/analysis.js             Week 11 reference analysis measures
  js/chart-data.js           Week 12 chart series and summary sentence (used by js/app.js)
  backend/fixtures.js        Week 13: CSV rows -> fixture rows (npm run import-csv)
  data/                      recorded CSV exports (Week 11 and Week 13 test data)
  docs/TRACEABILITY.md       Week 13 mentor reference traceability matrix; evidence in docs/evidence/
  docs/VERIFICATION.md       Week 14 mentor reference verification matrix
  docs/DEFECTS.md            Week 14 defect list (D1 fixed in v9.0; D2-D4 open)
  scripts/                   analyze.js, export-day.js, import-csv.js (npm run analyze / export-day / import-csv)
  test/                      backend/API contract tests
  docs/                      earlier mentor references
  BACKEND.md                 backend operations and provider details
```

## Tests

```sh
npm test
```

- `npm run test:backend` checks normalization, providers, fallback behavior, caching, SQLite, replay, and our API contract.
- `test/analysis.test.js` and `test/export.test.js` check the Week 11 measures and the export.
- `npm run test:frontend` runs the Week 8/9 data-quality answer-key tests and the Week 12 chart tests (`tests/chart-data.test.js`).
- `test/fixtures.test.js` and `test/demo-emergency.test.js` check the Week 13 fixture import and the test-emergency switch.
- `test/vendor.test.js` checks that the server delivers the Chart.js file the page loads.
- Week 15: `test/frontend-api.test.js` checks the replay speed rates (D2); `test/fixtures.test.js` checks that airports load into a fresh database (D4).

See [BACKEND.md](BACKEND.md) for configuration, usage limits, retention, and backend implementation details.

## Not included on purpose

Students do not build a provider proxy, manage API credentials, repair an outside service, or guarantee that every aircraft has a route. Direct browser-to-provider integration remains a stretch topic, not a Week 10 requirement.
