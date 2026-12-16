# Sample Verification Matrix (mentor reference, Weeks 14–15)

One possible answer for the Week 14 Core work. Students write and run their own 5–7 tests plus at least two edge/failure cases, in their own branch, and compare afterwards. This reference covers every requirement, so it is longer than a student matrix needs to be.

## How these tests were run

- **Build:** `v8-final` (first run), `v9-final` after the D1 fix, then `v10-final` (v10.0) after the D2–D4 fixes (Week 15 retest). The version badge in the header shows which.
- **Data:** Week 14 used the mentor database; the Week 15 retest used a **fresh, empty database** (the same data a new clone gets), with the recordings imported as fixtures (`npm run import-csv -- data/recorded-day.csv data/recorded-2026-11-18.csv`). Unless a test says otherwise: **REPLAY → 2026-11-17 → ▶▶ once → frame 2 (5:44 pm Uxbridge time)**.
- **Switches:** `DEMO_EMERGENCY` and `DEMO_FAILURE` are blank unless the test names them. Restart the server after changing `.env`.
- **Requirements:** the Week 13 wording (REQ-02, REQ-03 and REQ-07 reworded; REQ-10 to REQ-12 added), from `docs/TRACEABILITY.md`.
- **Evidence:** screenshots in `docs/evidence/`, taken without the map's background tiles; timing and API checks noted in the Actual column.
- **Who ran them:** prepared with Claude for the mentor reference, using a scripted browser. A mentor should re-run at least T4, T6 and E4 by hand before presenting: a test is only passed when a person has seen it pass.

## Requirement tests

| ID | Requirement | How (steps) | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| T1 | REQ-04 search | Type `dal2314` in Search. Then type `N101`. | Only DAL2314 in the list; then only N101NY. Count matches the list. | DAL2314 only, "1 AIRCRAFT"; then N101NY only. | **PASS** | `T1-search-dal2314.png` |
| T2 | REQ-05 filter | Origin ▾ → BOS. | Only aircraft from BOS in the list; the rest dimmed on the map. | 2 rows (DAL2314 BOS → LAS, AAL498 BOS → JFK); 15 of 17 markers dimmed. | **PASS** | `T2-filter-origin-bos.png` |
| T3 | REQ-02, REQ-08, REQ-10 | Click the N101NY row. | Panel opens: HPN → APC, ETA, progress bar; callsign, altitude, speed, heading with units; row highlighted. | HPN → APC, ETA 02:13 AM EST, progress bar shown; N101NY, 6,000 ft, 259 kt, 39°; row pressed. | **PASS** | `T3-T5-select-from-list-n101ny.png` |
| T4 | REQ-10 (select from the map) | Click the RPA5780 marker on the map. | Panel opens for RPA5780, its row highlighted, popup open. | **v8:** nothing opens (panel and popup closed). **v9 retest:** panel RPA5780, row pressed, popup open. | **FAIL → PASS** (D1 fixed) | `D1-before-v8-map-click.png`, `T4-select-from-map-rpa5780.png` |
| T5 | REQ-06 trail and projection | With N101NY selected (T3), look at the map. | Solid trail behind it; dashed line toward the destination. | Bold trail and dashed projected line (dash 9 px / 8 px). | **PASS** (v9: not on a fixtures-only database, D4; v10: passes on a fresh database) | `T3-T5-select-from-list-n101ny.png` |
| T6 | REQ-07 replay (reworded) | From frame 1, press ▶ at 1× and time the next frame. Repeat at 10×. | 10× reaches the next frame faster than 1×. | **v9:** 30.1 s at 1× and at 10×; the speed buttons change nothing. **v10 retest:** 8.1 s at 1×, 0.9 s at 10×. | **FAIL → PASS** (D2 fixed) | `T6-replay-10x.png` |
| T7 | REQ-09 emergency | `DEMO_EMERGENCY=N101NY`, restart. Frame 2. Then press × on the banner. | Red marker with pulsing outline; red banner naming N101NY; ⚠ in the list. Dismiss hides the banner only. | Marker rgb(200,16,46), pulse animation on; banner "⚠ ALERT · N101NY · TEST EMERGENCY (DEMO_EMERGENCY)"; ⚠ shown. After ×: banner gone, marker still red. | **PASS** | `T7-emergency-demo-n101ny.png` |
| T8 | REQ-03 (reworded) | `DEMO_FAILURE=empty` (the live feed answers, with no aircraft). Watch `/api/aircraft` `meta.updatedAt` for 65 s, and the status pill. | A new update at least every 30 s; the pill says how long ago. | 3 updates, 30.0 s apart; pill "LIVE · UPDATED 2S AGO". (Fails the original 5 s wording.) | **PASS** | `T8-update-age-pill.png` |
| T9 | REQ-12 chart | N101NY → Chart tab; then Speed. | Line over time with units, and a summary sentence. | "Descended from 10,250 ft to 6,000 ft in 4 min…"; Speed: "Slowed down from 282 kt to 259 kt in 4 min…". | **PASS** | `T9-chart-speed-n101ny.png` |

## Edge and failure cases

| ID | Case | How (steps) | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|---|
| E1 | Missing callsign (REQ-11) | REPLAY 2026-11-18, frame 1. Click N789FD. | Tail number as the name; Callsign "Not available"; nothing blank. | Listed as N789FD; Callsign "Not available"; Altitude "On ground"; "Route not published." | **PASS** | `E1-missing-callsign-n789fd.png` |
| E2 | No aircraft | `DEMO_FAILURE=empty`, LIVE. | Says there are no aircraft; no error. | "No aircraft in the tracking area right now."; "0 AIRCRAFT"; pill LIVE · UPDATED 2S AGO. | **PASS** | `E2-no-aircraft-demo-empty.png` |
| E3 | Data unavailable | `DEMO_FAILURE=down`, LIVE. | Says live data is unavailable and retrying; replay still offered. | Pill "LIVE · NO DATA YET · RETRYING" (stale); box "Waiting for live flight data". | **PASS** | `E3-data-unavailable-demo-down.png` |
| E4 | Repeated selection | Click a marker twice; click its row; click empty map; reopen and press the popup ×; click one marker then another. | Stays selected on repeat clicks; empty map and × clear it; switching moves the selection. | **v8:** marker clicks never select (D1). **v9:** stays selected; empty map clears; × clears; switch RPA5780 → N101NY works. | **FAIL → PASS** (D1 fixed) | `D1-after-v9-map-click.png` |
| E5 | Aircraft leaves | Select N161B; ▶▶; then ◀◀. | Panel keeps last values and says it left and when; clears when it is back. | "Not in the tracking area in this frame. Last seen 05:44 PM EST."; cleared on ◀◀. | **PASS** | `E5-aircraft-leaves-n161b.png` |
| E6 | Selected aircraft hidden by a filter | Select N101NY; Dest ▾ → JFK. | The panel closes, or says the aircraft is hidden by the filter. | **v9:** row hidden, but the panel stays open on N101NY with no explanation. **v10 retest:** row hidden, panel closed. | **FAIL → PASS** (D3 fixed) | `E6-filter-hides-selected.png` |

## Summary

- **15 tests:** 11 passed first time; 4 failed and pass after their fixes (T4 and E4 → D1 in v9.0; T6 → D2 and E6 → D3 in v10.0).
- **T5** now passes on a fresh database too (D4 fixed in v10.0).
- **Automated checks:** `npm test` runs 68 backend checks and 61 frontend checks (data, API, chart helpers, fixtures, test switches, and one check for each Week 15 fix). They prove the logic underneath; the tests above prove what a user sees.
- **Defects:** see `docs/DEFECTS.md`. Smoke test: `docs/SMOKE_TEST.md`.

## Week 15 retest and regression (v10.0)

A fix is not finished until the failing test passes **and** the tests that passed before still pass.

| Step | What was run | Result |
|---|---|---|
| Retest D2 | T6 | 8.1 s at 1×, 0.9 s at 10× — **PASS** |
| Retest D3 | E6, plus a search that hides the selected aircraft, plus the same with `DEMO_EMERGENCY=N101NY` | Panel closes; emergency panel stays open — **PASS** |
| Retest D4 | Fresh empty database → `npm run import-csv` → T5 | 170 airports imported; trail and projected line shown — **PASS** |
| Regression | All 15 tests above, on the fresh database | 15 of 15 **PASS**, no new failures |
| Automated | `npm test` | 68 backend + 61 frontend checks pass, 0 fail |

Run with Claude's scripted browser on 2026-12-16. Before presenting, a mentor re-runs T6 and E6 by hand.
