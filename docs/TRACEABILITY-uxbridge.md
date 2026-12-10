## Requirements Status / Traceability Review

* **Week / Branch:** Week 13, branch `v8-uxbridge`
* **Notes:** There is no `REQ-01` (never drafted). `npm test` passed.

| ID | Requirement | Context / why | Where implemented | Status | Validation | Evidence location |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **REQ-02** | Display departure airport, destination and ETA when a flight is selected | User wants to know where a flight is going and when it arrives | `index.html` `#detail-panel`; `js/app.js` | Met, with condition: ETA only when route published | Demonstration | `docs/evidence/REQ-02-route-not-published.png`<br>`docs/evidence/REQ-02-route-published.png` |
| **REQ-03** | Update aircraft positions at least every 5 seconds | User needs current positions | `backend/config.js` (`POLL_INTERVAL_MS`); `backend/collector.js`; status pill in `index.html` | Not met as written: code default is 30 s<br>*See proposed changes below* | Inspection + Analysis | Inspection: `backend/config.js` line 62; `docs/evidence/REQ-03-analyze-output.txt` |
| **REQ-04** | Search by tail number, flight number or callsign | UC-02: find one flight quickly | `index.html` `#search-input`; `flightMatches()` in `js/app.js` | Met | Demonstration | `docs/evidence/REQ-04-search-callsign.mov` |
| **REQ-05** | Filter active aircraft by origin or destination airport | User wants only flights for one airport | `#filter-origin`, `#filter-dest`; `renderFilters()`, `flightMatches()` in `js/app.js` | Met | Demonstration | `docs/evidence/REQ-05-filter-origin-destination.png` |
| **REQ-06** | Solid trails; dashed projected path when selected | User wants to see where a flight has been and is headed | `trailFor()` and polylines in `js/app.js`; `css/styles.css` | Met; with condition that flight has published route | Demonstration | `docs/evidence/REQ-06-projected-past-route` |
| **REQ-07** | Select a recent date and replay traffic at up to 10x | User wants to review past traffic | `index.html` `#replay`; `loadReplay()`, `replayDelay()` in `js/app.js` | Partly Met; play and speed buttons did not respond | Demonstration | `docs/evidence/REQ-07-replay-frame-date.png`; `REQ-07-replay-not-working-mov` |
| **REQ-08** | Sliding side panel with departure, destination, progress bar and ETA | User wants flight details without leaving the map | `index.html` `#detail-panel`; `setPanel()` in `js/app.js`; `css/styles.css` | Met, with condition: progress and ETA need a route | Demonstration | `docs/evidence/REQ-08-side-panel.mov` |
| **REQ-09** | Red aircraft, flashing outline and alert banner on emergencies | Dispatcher must never miss an emergency | `index.html` alert banner; `js/app.js`; `.marker.is-alert` in `css/styles.css` | Met, tested with `demoEmergency` | Test | `docs/evidence/REQ-09-emergency-alert.png`; `js/app.js?demoEmergency=CALLSIGN` |

### Proposed requirement changes

* **REQ-03:** Needs a decision: change the product or the wording.
* **Emergencies:** No emergencies in recorded data (worked around with the test switch).

### Gaps (built, but no requirement asks for it)

* Altitude/speed chart
* Wording for missing data
* Core values shown on selection