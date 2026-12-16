# Smoke Test (mentor reference, Week 15)

A smoke test is a short check that the most important things still work. Run it on every release candidate, after `npm test` passes. It takes about 10 minutes. If any item fails, it is not a release.

**Setup:** a fresh clone and the "Run the demo" commands in the README (fresh database, recordings imported, `DEMO_*` blank).

| # | Check | Steps | Pass when | v10.0 result |
|---|---|---|---|---|
| 1 | The app starts and replay loads | `npm start`, open <http://localhost:3000>. REPLAY → 2026-11-17 → ▶▶ once. | Header badge says v10.0; map, list and count show aircraft; no error box. | **PASS** — 17 aircraft in frame 2 |
| 2 | Select from the list and the map | Click the N101NY row. Then click the RPA5780 marker. | The panel opens for each, with route, ETA and values with units; the row is highlighted. | **PASS** |
| 3 | Search and filter | Type `dal2314`. Clear it. Origin ▾ → BOS. | Only matching aircraft listed; count matches; others dimmed on the map. | **PASS** — 1, then 2 aircraft |
| 4 | Emergency | `DEMO_EMERGENCY=N101NY`, restart, frame 2. Then set it blank again and restart. | Red marker, red banner naming N101NY, ⚠ in the list. Gone after the switch is blank. | **PASS** |
| 5 | Live and unavailable states | LIVE with `DEMO_FAILURE=down`, then blank. | "LIVE · NO DATA YET · RETRYING" and a waiting box; replay still offered. | **PASS** |

**Result for v10.0:** 5 of 5 pass (2026-12-16, scripted browser, fresh database). Checked by: ______ (the student who did **not** make the fix).
