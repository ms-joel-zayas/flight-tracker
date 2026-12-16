# Known Issues and Limitations — Version 1.0 (build v10.0)

Things that are true about this release and that we chose not to change now. Each says what a user sees and what to do. Defects that were found and fixed are in `docs/DEFECTS.md`.

| # | Issue | What you see | Why / what to do |
|---|---|---|---|
| K1 | Live updates every 30 seconds | Positions move in steps, not smoothly. | Free provider limits. REQ-03 was reworded in Week 13 from 5 s to "at least every 30 s, with the age shown". |
| K2 | Live data and map tiles need the internet | Offline: a "Waiting for live flight data" box and a blank map background. | Replay still works offline from the local database. |
| K3 | Many flights have no published route | In the recorded day, 58% of aircraft never had a route: they show "Route not published" and no ETA or projected path. | Small private and training flights rarely file a public route. Not fixable on our side. |
| K4 | Replay frames are 15 minutes apart | Aircraft jump between frames during replay. | A backend setting (`REPLAY_STEP_SECONDS`), kept to keep the database small. |
| K5 | History is kept for 7 days | Older live days disappear from the replay list. | `HISTORY_RETENTION_HOURS=168`. Imported fixtures are never removed. |
| K6 | Mentor-only test switches | A fake emergency or failure if `DEMO_EMERGENCY` or `DEMO_FAILURE` is set. | Leave both blank in `.env` (they are blank in `.env.example`). |
| K7 | Times are shown in the viewer's time zone | Two people in different zones see different clock times for the same frame. | Replay dates are UTC days. |
