# Defect List (mentor reference, Weeks 14–15)

Found while running `docs/VERIFICATION.md`. A defect is recorded with enough detail that someone else can make it happen again. Severity is about the effect on the user, not how easy it is to fix. Week 15 fixed the three open defects before Version 1.0. Every defect follows the same lifecycle: **record → reproduce → prioritize → investigate → correct → retest → close**.

| ID | Title | Requirement | Severity | Status |
|---|---|---|---|---|
| D1 | Clicking an aircraft on the map does not open its details | REQ-10 (select an aircraft) | High | **Closed**: fixed in v9.0, retested |
| D2 | Replay speed buttons have no effect | REQ-07 | Medium | **Closed**: fixed in v10.0, retested |
| D3 | A selected aircraft hidden by a filter keeps its panel open, unexplained | REQ-05 | Low | **Closed**: fixed in v10.0, retested |
| D4 | A fixtures-only database has no airport positions, so no projected path | REQ-06 (test data) | Medium | **Closed**: fixed in v10.0, retested |

**Burn-down:** 4 found in Week 14 → 3 open after the v9.0 fix → 0 open in v10.0. Open items that are not defects are in [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

## D1: Clicking an aircraft on the map does not open its details

- **Found by:** T4, E4 (Week 14), in v8.0.
- **Steps:**
  1. REPLAY → 2026-11-17 → ▶▶ (frame 2).
  2. Click the RPA5780 aircraft on the map.
- **Expected:** the detail panel opens for RPA5780, its row is highlighted, and the popup opens.
- **Actual:** nothing opens. Clicking again does nothing. Selecting from the list works.
- **Severity:** High. Selecting an aircraft on the map is the core interaction (UC-1, Week 12 milestone).
- **Cause:**
  - Our markers are not Leaflet-interactive, so Leaflet treats a click on one as a click on the empty map.
  - Leaflet's default `closePopupOnClick` then closes the popup that `selectFlight()` had just opened.
  - Our `popupclose` handler closes the panel.
- **Fix (v9.0):** `closePopupOnClick: false` in `initializeMap()` (`js/app.js`). Clicking empty map still clears the selection through our own map `click` handler.
- **Retest:**
  - T4 and E4 pass.
  - Clicking empty map clears the selection.
  - The popup × clears it.
  - Switching between two aircraft works.
- **Evidence:** `D1-before-v8-map-click.png`, `D1-after-v9-map-click.png`, `T4-select-from-map-rpa5780.png`.

## D2: Replay speed buttons have no effect

- **Found by:** T6.
- **Steps:**
  1. REPLAY → 2026-11-17, frame 1.
  2. Press ▶ at 1× and time the change to the next frame.
  3. Repeat at 10×.
- **Expected:** 10× moves to the next frame faster than 1×.
- **Actual:** 30.1 s at both speeds.
- **Severity:** Medium. Replay works, but a visible control does nothing, and REQ-07 promises the speeds.
- **What we know:**
  - `replayDelay()` waits for (recorded gap ÷ speed), capped at 30 s.
  - Frames are 15 minutes (900 s) apart, so even 10× works out to 90 s, and the cap makes every speed 30 s.
  - The replay step is a backend setting (`REPLAY_STEP_SECONDS`); the backend team has not decided on it yet.
- **Prioritized (Week 15):** fix before release. A visible control that does nothing is the first thing a reviewer tries.
- **Cause:** the delay was tied to the recorded gap between frames. With 900 s frames, every speed reached the same 30 s cap.
- **Fix (v10.0):** each speed now has its own delay, independent of the frame gap: `replayFrameDelayMs(speed)` in `js/api.js` (1× = 8 s per frame, 2× = 4 s, 5× = 1.6 s, 10× = 0.8 s), used by `replayDelay()` in `js/app.js`. The backend replay step is unchanged.
- **Retest (v10.0):**
  - T6: 8.1 s at 1×, 0.9 s at 10× (pass).
  - New automated check: "D2 fix: each replay speed has its own frame delay" in `test/frontend-api.test.js`.
  - Regression: all 15 tests in `docs/VERIFICATION.md` pass.
- **Evidence:** `T6-replay-10x.png`.
- **Closed:** v10.0.

## D3: A selected aircraft hidden by a filter keeps its panel open, unexplained

- **Found by:** E6.
- **Steps:**
  1. Select N101NY (frame 2).
  2. Set Dest ▾ → JFK.
- **Expected:** the panel closes, or says the aircraft is hidden by the filter.
- **Actual:** the row disappears, but the panel stays open on N101NY with no explanation. The count says 2 aircraft.
- **Severity:** Low. Nothing is wrong or lost, but the screen contradicts itself.
- **Prioritized (Week 15):** fix before release. Low severity, but a one-line, low-risk change.
- **Decision:** the intended behavior is that the panel closes. (The other option, keeping it open with a "hidden by your filter" note, was documented and not chosen.)
- **Fix (v10.0):** `renderFlights()` in `js/app.js` notes when the selected aircraft no longer matches the search or filters and calls `closeDetail()`. An emergency always matches the filters (REQ-09), so an emergency's panel stays open.
- **Retest (v10.0):**
  - E6: row hidden and panel closed (pass).
  - Also checked: a search that excludes the selected aircraft closes the panel; with `DEMO_EMERGENCY=N101NY` the panel stays open, as REQ-09 requires.
- **Evidence:** `D3-before-v9-filter-hides-selected.png`, `E6-filter-hides-selected.png` (after).
- **Closed:** v10.0.

## D4: A fixtures-only database has no airport positions, so no projected path

- **Found by:** T5 on a fresh database with only `npm run import-csv` data.
- **Steps:**
  1. Start from an empty database.
  2. `npm run import-csv -- data/recorded-day.csv`
  3. REPLAY 2026-11-17, frame 2.
  4. Select N101NY.
- **Expected:** a dashed line toward APC, and airport squares on the map.
- **Actual:** no dashed line and no airports. On the mentor database, which has 200 airports saved from live use, both appear.
- **Severity:** Medium for testing: REQ-06 cannot be shown on a fresh clone. No effect on users of a running server.
- **Cause:** the CSV export holds positions only; airport positions live in a separate table that is not exported.
- **Prioritized (Week 15):** fix before release. Without it, a fresh clone cannot show REQ-06, so nobody else can repeat T5.
- **Fix (v10.0):**
  - New `data/airports.csv` (170 airports used by the recorded routes) and `npm run export-airports -- data/*.csv` to rebuild it.
  - `npm run import-csv` now loads `data/airports.csv` automatically, before the recordings.
- **Retest (v10.0):**
  - Fresh empty database → `npm run import-csv -- data/recorded-day.csv data/recorded-2026-11-18.csv` → "imported 170 airports".
  - T5: N101NY shows the solid trail and the dashed projected line (pass).
  - New automated check: "D4 fix: airports from data/airports.csv load into a fresh database" in `test/fixtures.test.js`.
- **Evidence:** `D4-before-v9-fresh-database.png`, `D4-after-v10-fresh-database.png`.
- **Closed:** v10.0.

## Not a defect

- Escape in the search box also clears the search text. That is the browser's standard behavior for a search field.
