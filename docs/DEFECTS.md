# Defect List (mentor reference, Weeks 14–15)

Found while running `docs/VERIFICATION.md`. A defect is recorded with enough detail that someone else can make it happen again. Severity is about the effect on the user, not how easy it is to fix. Week 15 picks which open defects to fix before Version 1.0.

| ID | Title | Requirement | Severity | Status |
|---|---|---|---|---|
| D1 | Clicking an aircraft on the map does not open its details | REQ-10 (select an aircraft) | High | **Closed**: fixed in v9.0, retested |
| D2 | Replay speed buttons have no effect | REQ-07 | Medium | Open |
| D3 | A selected aircraft hidden by a filter keeps its panel open, unexplained | REQ-05 | Low | Open |
| D4 | A fixtures-only database has no airport positions, so no projected path | REQ-06 (test data) | Medium | Open |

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
- **Status:** Open (Week 15 candidate).

## D3: A selected aircraft hidden by a filter keeps its panel open, unexplained

- **Found by:** E6.
- **Steps:**
  1. Select N101NY (frame 2).
  2. Set Dest ▾ → JFK.
- **Expected:** the panel closes, or says the aircraft is hidden by the filter.
- **Actual:** the row disappears, but the panel stays open on N101NY with no explanation. The count says 2 aircraft.
- **Severity:** Low. Nothing is wrong or lost, but the screen contradicts itself.
- **Status:** Open. Decide the intended behavior first; then it is either a fix or a documented behavior.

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
- **Status:** Open (Week 15 candidate: export and import airport positions too).

## Not a defect

- Escape in the search box also clears the search text. That is the browser's standard behavior for a search field.
