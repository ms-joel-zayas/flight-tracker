# Flight Tracker — Version 1.0 (release candidate, build v10.0)

**Date:** December 2026 · **Branch:** `v10-final` · **Team:** MatrixSpace + Uxbridge High School interns · **Backend:** Naylle Pando

## What it does

A web map of aircraft near Uxbridge, MA, for people who want to know what is flying overhead.

- **Live:** aircraft positions update at least every 30 seconds, with the data's age shown.
- **Replay:** recorded days play back in 15-minute frames at 1×, 2×, 5× or 10×.
- **Find:** search by callsign or tail number; filter by origin and destination.
- **Details:** select from the list or the map to see route, ETA and progress, the four core values with units, the trail and projected path, and an altitude or speed chart with a one-sentence summary.
- **Alerts:** an aircraft squawking an emergency is shown in red with a banner.
- **Missing data in words:** "Not available", "On ground", "Route not published" — never a blank.

## Fixed in this release

| ID | Fix |
|---|---|
| D1 (v9.0) | Clicking an aircraft on the map opens its details. |
| D2 | Each replay speed now plays at its own rate (1× = 8 s per frame, 10× = 0.8 s). |
| D3 | When a search or filter hides the selected aircraft, its panel closes (emergencies stay open). |
| D4 | A fresh clone gets airport positions (`data/airports.csv`), so the projected path shows on imported data. |

## How we know it works

- 15 verification tests pass (`docs/VERIFICATION.md`); 4 failed first and pass after their fixes.
- 5-item smoke test passes (`docs/SMOKE_TEST.md`).
- `npm test`: 129 automated checks pass.
- The verification and smoke results were run with a scripted browser (prepared with Claude); a mentor re-runs T6, E6 and the smoke test by hand before the demo.

## Known issues

See [KNOWN_ISSUES.md](KNOWN_ISSUES.md). None blocks the release.

## Run it

See "Run the demo" in [README.md](README.md).
