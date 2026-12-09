# Sample Traceability Review (mentor reference, Week 13)

> Week 14 update: the tests for every row, with results, are in `docs/VERIFICATION.md`; defects in `docs/DEFECTS.md`.

This is one possible answer for the Week 13 Core work: a simplified traceability matrix for the students' requirements baseline (Week 3, finalized in Week 5). Students build their own from their own code and evidence, then compare. It is a reference, not an answer key to copy.

**Traceability** connects each need to a requirement, a design element, the code that implements it, and the evidence that proves it:

need (use case) → requirement → design (wireframe callout) → implementation (file and function) → verification (method and evidence)

Every "Where implemented" entry below can be found by searching the code for the requirement ID: functions that implement a requirement start with a `// REQ-xx` comment (`js/app.js`), and the page sections are labelled in `index.html` and `css/styles.css`.

Checked against `v8-final`, in REPLAY on **2026-11-17**, frame 2 (5:44 pm Uxbridge time), with the recorded evening imported as fixtures (`npm run import-csv -- data/recorded-day.csv`). Evidence screenshots are in `docs/evidence/`, taken with `DEMO_EMERGENCY=N101NY` on (so N101NY shows as a test emergency in every screenshot) and without the map's background tiles.

## Status words

| Status | Meaning |
|---|---|
| **Met** | Works as written, and there is evidence. |
| **Met, with a condition** | Works as written when a stated condition holds; the condition is written down. |
| **Partly met** | Some of the requirement works; the rest is named. |
| **Not met as written** | The product does something different on purpose; the requirement needs a change decision. |
| **Not started** | Nothing implemented yet. |

## Traceability matrix

| ID | Requirement (as written) | Context / why | Where implemented | Status | Validation method | Evidence location |
|---|---|---|---|---|---|---|
| REQ-02 | Display departure airport, destination airport and ETA when a flight is selected. | UC-02: a traveler monitors one flight's route and status. | `index.html` detail panel (`#detail-route`, times); `js/app.js` `fillDetail()`; route data from ADSBDB in `backend/aircraft-enricher.js` | **Met, with a condition:** only when the flight publishes a route. 58% of aircraft in the recorded evening had none; the panel says "Route not published" (Week 12). | Demonstration | `docs/evidence/REQ-02-REQ-06-REQ-08-selected-aircraft.png` (N101NY: HPN → APC, ETA) |
| REQ-03 | Update aircraft positions on the map at least once every 5 seconds. | UC-01: track a flight in real time. | `backend/collector.js` (30 s poll, `POLL_INTERVAL_MS`); status pill `renderStatus()` | **Not met as written.** The collector polls every 30 s to stay inside the free providers' limits (Week 10). Recorded data: median 30 s between updates. | Test | `backend/config.js` (poll setting); Week 11 analysis: `npm run analyze -- data/recorded-day.csv` ("Median seconds between updates: 30") |
| REQ-04 | Search by tail number, flight number or callsign. | UC-02: find one specific flight. | `index.html` search box; `js/app.js` `flightMatches()` | **Met.** Note: an aircraft in emergency is always shown, even when it does not match the search. | Demonstration | `docs/evidence/REQ-04-search-dal2314.png` |
| REQ-05 | Filter active aircraft by origin or destination airport. | UC-02: monitor traffic for one airport. | `index.html` filters; `js/app.js` `renderFilters()`, `renderFlights()` | **Met.** Aircraft without a published route drop out when a filter is set. | Demonstration | `docs/evidence/REQ-05-filter-origin-bos.png` |
| REQ-06 | Solid trail behind the aircraft; dashed projected path when selected. | UC-03: see where it came from and where it is going. | `js/app.js` `trailFor()`, `renderMap()`; `css/styles.css` `.path__*` | **Met, with a condition:** the dashed projection needs a known destination. | Demonstration | `docs/evidence/REQ-02-REQ-06-REQ-08-selected-aircraft.png` |
| REQ-07 | Select a recent date and replay traffic at up to 10× acceleration. | Investigate earlier behavior (law-enforcement persona). | `index.html` replay bar; `js/app.js` `loadReplay()`, `setSpeed()`, `replayDelay()` | **Partly met.** Date selection and 1×/2×/5×/10× work, but frames are 15 minutes apart (`REPLAY_STEP_SECONDS=900`) and each step is capped, so "10×" is not ten times real time. | Demonstration | `docs/evidence/REQ-07-replay-10x.png` |
| REQ-08 | Sliding side panel with departure, destination, progress bar and ETA when an aircraft is selected. | UC-03: traveler view of one flight. | `index.html` sidebar + panel handle; `js/app.js` `setPanel()`, `fillDetail()` | **Met, with a condition:** progress bar and ETA need a published route. | Demonstration | `docs/evidence/REQ-02-REQ-06-REQ-08-selected-aircraft.png` |
| REQ-09 | Red aircraft icon with a flashing outline and an alert banner when an emergency occurs. | Dispatcher persona: never miss an emergency. | `css/styles.css` `.marker.is-alert`, `.alert-banner` (red `--alert`, Week 13); `js/app.js` `renderAlert()`; emergency codes in `backend/aircraft.js` `detectEmergency()` | **Met (v8).** No real emergency appears in any recording, so it is shown with the mentor switch `DEMO_EMERGENCY` (labelled as a test). | Test | `docs/evidence/REQ-09-emergency-alert.png`; `test/demo-emergency.test.js` |

## Requirement changes proposed (decisions stay with the team)

| ID | Problem | Proposed wording |
|---|---|---|
| REQ-03 | 5 s is not achievable with free providers; the product refreshes every 30 s and says how old the data is. | The system shall refresh live aircraft positions at least every 30 seconds and shall show how long ago the data was updated. |
| REQ-07 | "10× acceleration" does not match 15-minute replay steps. | The system shall let users select a recorded date and step or play through it in 15-minute frames at 1×, 2×, 5× or 10× playback speed. (Revisit if the backend team shortens the replay step.) |
| REQ-02 | Silent about flights with no published route. | …when a flight is selected; when no route is published, the system shall say so instead of leaving the fields blank. |

## Gaps in the baseline

- **No REQ-01.** The ID was never drafted; keep the numbering and note it, rather than renumbering everything.
- **The core interaction has no requirement.** Selecting an aircraft and showing callsign, altitude, speed and heading (Week 12) traces to the lesson plan, not to a student requirement. Proposed **REQ-10**: When an aircraft is selected, the system shall show its callsign, altitude, speed and heading.
- **Missing data has no requirement** (Week 5 review finding). Proposed **REQ-11**: When a value is not reported, the system shall say so in words ("Not available", "On ground", "Route not published"), never a blank, zero or error.
- **The chart has no requirement.** Proposed **REQ-12**: The system shall show altitude or speed over time for the selected aircraft.
- **A trace error we found:** the Week 12 code comment labelled the four core values "REQ-02". REQ-02 is departure, destination and ETA. Fixed in `index.html`.

## Readiness risks before formal testing (Week 14)

| Risk | Effect | What we did / will do |
|---|---|---|
| Recorded data is deleted after 7 days | Tests could not be repeated on the same flights | `npm run import-csv` loads `data/*.csv` as fixtures that are never deleted |
| No real emergency in any recording | REQ-09 could not be tested | `DEMO_EMERGENCY=<callsign>` mentor switch; must be blank for normal use |
| Live data depends on outside providers | A live demo can fail on the day | Test against REPLAY fixtures; use live as a bonus |
| Replay step is 15 minutes | REQ-07 wording; aircraft appear in few frames | Waiting on the backend team; wording change proposed |
| Map tiles need internet | Blank background offline | Aircraft still drawn; note shown (Week 9) |
