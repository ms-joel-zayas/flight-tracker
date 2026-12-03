import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp, withDemoEmergency } from "../backend/app.js";
import { loadConfig } from "../backend/config.js";

const projectDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("DEMO_EMERGENCY is off unless set, and is read as an upper-case callsign", () => {
  assert.equal(loadConfig({}).demoEmergency, "");
  assert.equal(loadConfig({ DEMO_EMERGENCY: " n101ny " }).demoEmergency, "N101NY");
});

test("only the named aircraft becomes a test emergency, clearly labelled", () => {
  const marked = withDemoEmergency({ id: "a009ae", callsign: "N101NY" }, "N101NY");
  assert.equal(marked.squawk, "7700");
  assert.match(marked.emergency.reason, /DEMO_EMERGENCY/);
  const other = { id: "a0f57e", callsign: "N161B" };
  assert.equal(withDemoEmergency(other, "N101NY"), other);
  assert.equal(withDemoEmergency(other, ""), other);
});

test("live and replay responses carry the test emergency", async (context) => {
  const aircraft = [{ id: "a009ae", callsign: "N101NY" }, { id: "a0f57e", callsign: "N161B" }];
  const points = [
    { id: "a009ae", flightSessionId: "s1", callsign: "N101NY", capturedAt: "2026-11-17T22:44:57.388Z", emergencyActive: false },
    { id: "a0f57e", flightSessionId: "s2", callsign: "N161B", capturedAt: "2026-11-17T22:44:57.388Z", emergencyActive: false },
  ];
  const config = {
    projectDirectory, historyRetentionHours: 168, replayMaxRangeHours: 24, replayStepSeconds: 900,
    positionProvider: "adsbfi", adsbFi: { baseUrl: "https://example.test/api" }, corsOrigins: new Set(),
    demoEmergency: "N101NY",
  };
  const collector = { getSnapshot: () => ({ meta: { status: "live" }, aircraft }), getAircraft: () => null };
  const historyStore = {
    getReplay: () => points, getBucketedReplay: () => points, getReplayDates: () => ["2026-11-17"],
    getHistory: () => [], getAirportsForWindow: () => [],
  };
  const app = createApp({ config, collector, historyStore, aircraftEnricher: { enrich: async (x) => x } });
  const server = await new Promise((resolve) => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  context.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  const live = await (await fetch(`${base}/api/aircraft`)).json();
  assert.equal(live.aircraft[0].emergency.code, "7700");
  assert.equal(live.aircraft[1].emergency, undefined);
  const replay = await (await fetch(`${base}/api/replay?date=2026-11-17`)).json();
  const [frame] = replay.frames;
  assert.equal(frame.aircraft.find((item) => item.callsign === "N101NY").emergencyActive, true);
  assert.equal(frame.aircraft.find((item) => item.callsign === "N161B").emergencyActive, false);
});
