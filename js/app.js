/* =====================================================================
   FLIGHT TRACKER — WEEK 10 LIVE + REPLAY FRONTEND

   JavaScript = behavior. This file controls what happens when someone
   searches, selects an aircraft, changes replay time, or refreshes data.

   The important Week 10 boundary:
     browser -> our /api routes -> mentor-owned backend -> data providers

   The browser never calls ADSB.fi, ADSB.lol, ADSBDB, or AirLabs directly.
   It receives the same aircraft shape whether data is live or recorded.

   STUDENT CHALLENGE:
     Search this file for "WEEK 10 TODO". Complete the three numbered
     sections in the order described in README.md. The map, backend, API
     helper, rendering functions, and replay controls are already provided.

   How this file is organized:
     1. Page pieces and constants
     2. State
     3. Data helpers
     4. Build and update the list and map
     5. Selected-aircraft details
     6. Loading, success, stale, and error states
     7. Replay controls
     8. Event listeners
     9. Start-up
   ===================================================================== */

import {
  ApiError,
  aircraftDescription,
  aircraftName,
  buildTimeWindow,
  currentUpdateAgeSeconds,
  formatAge,
  formatClock,
  formatVerticalRate,
  requestJson,
} from "./api.js";
import { buildSeries, summarizeSeries } from "./chart-data.js";


/* ---------- 1. Grab the page pieces and set shared constants ---------- */
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const app = $("#app");
const panelHandle = $("#panel-handle");
const searchInput = $("#search-input");
const filterOrigin = $("#filter-origin");
const filterDest = $("#filter-dest");
const flightList = $("#flight-list");
const emptyNote = $("#empty-note");
const aircraftCount = $("#aircraft-count");
const mapArea = $("#map");
const mapNote = $("#map-note");
const detailPanel = $("#detail-panel");
const detailStatus = $("#detail-status");
const statusPill = $("#status-pill");
const statusText = $("#status-text");
const alertBanner = $("#alert-banner");
const replayBar = $("#replay");
const scrubber = $("#replay-scrubber");
const replayDate = $("#replay-date");
const periodText = $("#replay-period");

const ONE_HOUR_MS = 60 * 60 * 1000;
const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Aircraft data <a href="https://adsb.fi/">ADSB.fi</a> / <a href="https://adsb.lol/">ADSB.lol</a> / <a href="https://www.adsbdb.com/">ADSBDB</a>';

/* ---------- 2. State: everything the page needs to remember ---------- */
const state = {
  meta: {},
  aircraft: [],
  liveAirports: new Map(),
  replayAirports: new Map(),
  detailsById: new Map(),
  historyById: new Map(),
  replayDates: [],
  replayFrames: [],
  replayTruncated: false,
  replayLoading: false,
  replayIndex: 0,
  selectedId: null,
  tab: "details",
  chartField: "altitude",
  panelOpen: true,
  search: "",
  origin: "",
  dest: "",
  mode: "live",
  playing: false,
  speed: 1,
  liveTimerId: null,
  replayTimerId: null,
  liveRequest: null,
  detailRequest: null,
  replayRequest: null,
  lastError: null,
  dismissedAlerts: new Set(),
  mapViewInitialized: false,
};

const rowById = new Map();
const markerById = new Map();
const mapMarkerById = new Map();
const pathById = new Map();

let map = null;
let airportLayer = null;
let aircraftLayer = null;
let pathLayer = null;
let suppressPopupClose = false;

/* ---------- 3. Helpers for the normalized live/replay data ---------- */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function simplify(value) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function displayValue(value) {
  return value === null || value === undefined || value === ""
    ? "Not available"
    : String(value);
}

function hasLocation(item) {
  return Number.isFinite(item?.latitude)
    && Number.isFinite(item?.longitude)
    && item.latitude >= -90
    && item.latitude <= 90
    && item.longitude >= -180
    && item.longitude <= 180;
}

function toLatLng(item) {
  return [item.latitude, item.longitude];
}

function replayPoint(point) {
  const id = point.flightSessionId || point.id;
  return {
    ...point,
    id,
    aircraftId: point.id,
    emergency: point.emergencyActive ? { reason: "Emergency" } : null,
  };
}

function liveAircraftById(id) {
  return state.aircraft.find((aircraft) => aircraft.id === id) || null;
}

function replayAircraft() {
  return (state.replayFrames[state.replayIndex]?.aircraft || []).map(replayPoint);
}

function currentAircraft() {
  return state.mode === "replay" ? replayAircraft() : state.aircraft;
}

function currentAirports() {
  return state.mode === "replay" ? state.replayAirports : state.liveAirports;
}

function currentAircraftById(id) {
  const current = currentAircraft().find((aircraft) => aircraft.id === id);
  if (state.mode === "replay") return current || null;

  const detail = state.detailsById.get(id);
  if (!current || !detail) return detail || current || null;
  return {
    ...detail,
    ...current,
    flightNumber: detail.flightNumber || current.flightNumber,
    tailNumber: detail.tailNumber || current.tailNumber,
    aircraftType: detail.aircraftType || current.aircraftType,
    aircraftModel: detail.aircraftModel || current.aircraftModel,
    manufacturer: detail.manufacturer || current.manufacturer,
    operator: detail.operator || current.operator,
    registeredOwner: detail.registeredOwner || current.registeredOwner,
    registeredCountry: detail.registeredCountry || current.registeredCountry,
    origin: detail.origin || current.origin,
    destination: detail.destination || current.destination,
    route: detail.route || current.route,
    eta: detail.eta || current.eta,
    etaSource: detail.etaSource || current.etaSource,
    departureTime: detail.departureTime || current.departureTime,
    departureTimeSource: detail.departureTimeSource || current.departureTimeSource,
    status: detail.status || current.status,
    enrichment: detail.enrichment,
  };
}

function collectAirports(aircraft) {
  const airports = new Map();
  for (const item of aircraft) {
    for (const waypoint of item.route?.waypoints || []) {
      if (!waypoint.code || !hasLocation(waypoint)) continue;
      airports.set(waypoint.code, waypoint);
    }
  }
  return airports;
}

function normalizeReplayAirports(airports) {
  return new Map((airports || [])
    .filter((airport) => airport.code && hasLocation(airport))
    .map((airport) => [airport.code, airport]));
}

function flightMatches(aircraft) {
  if (aircraft.emergency) return true;
  const searchable = simplify([
    aircraftName(aircraft),
    aircraft.callsign,
    aircraft.tailNumber,
    aircraft.aircraftId,
    aircraft.id,
  ].join(" "));
  return searchable.includes(simplify(state.search))
    && (!state.origin || aircraft.origin === state.origin)
    && (!state.dest || aircraft.destination === state.dest);
}

/* ---------- 4. Build and update the flight list and Leaflet map ---------- */
function renderFilters() {
  const previousOrigin = state.origin;
  const previousDest = state.dest;
  const aircraft = currentAircraft();
  const origins = [...new Set(aircraft.map((item) => item.origin).filter(Boolean))].sort();
  const destinations = [...new Set(aircraft.map((item) => item.destination).filter(Boolean))].sort();

  filterOrigin.innerHTML = '<option value="">Origin ▾</option>'
    + origins.map((code) => `<option value="${esc(code)}">${esc(code)}</option>`).join("");
  filterDest.innerHTML = '<option value="">Dest ▾</option>'
    + destinations.map((code) => `<option value="${esc(code)}">${esc(code)}</option>`).join("");

  state.origin = origins.includes(previousOrigin) ? previousOrigin : "";
  state.dest = destinations.includes(previousDest) ? previousDest : "";
  filterOrigin.value = state.origin;
  filterDest.value = state.dest;
}

function buildFlightList() {
  rowById.clear();
  flightList.innerHTML = currentAircraft().map((item) => `
    <li>
<button class="flight-row${item.emergency ? " is-alert" : ""}${item.id === state.selectedId ? " is-selected" : ""}" type="button"
              data-id="${esc(item.id)}" aria-pressed="${item.id === state.selectedId}">
        <span class="flight-row__dot" aria-hidden="true"></span>
        <span class="flight-row__text">
          <strong class="flight-row__name">${esc(aircraftName(item))}</strong>
          <span class="flight-row__route">${!item.origin || !item.destination ? "Route not published" : `${esc(item.origin)} → ${esc(item.destination)}`}</span>
        </span>
        <span class="flight-row__flag" aria-hidden="true">⚠</span>
      </button>
    </li>`).join("");
  $$(".flight-row", flightList).forEach((row) => rowById.set(row.dataset.id, row));
}

function initializeMap() {
  map = globalThis.L.map("map-canvas", { minZoom: 3 });
  const tiles = globalThis.L.tileLayer(TILE_URL, {
    maxZoom: 19,
    attribution: TILE_ATTRIBUTION,
    referrerPolicy: "strict-origin-when-cross-origin",
  }).addTo(map);
  tiles.on("tileerror", () => { mapNote.hidden = false; });

  airportLayer = globalThis.L.layerGroup().addTo(map);
  pathLayer = globalThis.L.layerGroup().addTo(map);
  aircraftLayer = globalThis.L.layerGroup().addTo(map);
  map.setView([42.08, -71.52], 8);

  map.on("popupclose", (event) => {
    if (suppressPopupClose || !state.selectedId) return;
    const selectedMarker = mapMarkerById.get(state.selectedId);
    if (selectedMarker && event.popup === selectedMarker.getPopup()) closeDetail();
  });

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => map.invalidateSize()).observe(mapArea);
    new ResizeObserver(() => {
      mapArea.style.setProperty("--replay-height", `${replayBar.offsetHeight}px`);
    }).observe(replayBar);
  }
}

function fitLiveRegion() {
  const region = state.meta.region;
  if ([region?.latitude, region?.longitude, region?.radiusNm].every(Number.isFinite)) {
    const bounds = globalThis.L.circle(
      [region.latitude, region.longitude],
      { radius: region.radiusNm * 1852 },
    ).getBounds();
    map.fitBounds(bounds, {
      paddingTopLeft: [40, 70],
      paddingBottomRight: [40, replayBar.offsetHeight + 30],
    });
    state.mapViewInitialized = true;
    return;
  }
  fitCurrentAircraft();
}

function fitCurrentAircraft() {
  const points = currentAircraft().filter(hasLocation).map(toLatLng);
  if (!points.length) return;
  map.fitBounds(points, {
    maxZoom: 9,
    paddingTopLeft: [40, 70],
    paddingBottomRight: [40, replayBar.offsetHeight + 30],
  });
  state.mapViewInitialized = true;
}

function replayTrail(id) {
  return state.replayFrames.slice(0, state.replayIndex + 1)
    .map((frame) => (frame.aircraft || []).map(replayPoint).find((item) => item.id === id))
    .filter(Boolean);
}

function liveTrail(id) {
  return state.historyById.get(id) || [];
}

function trailFor(aircraft) {
  const points = state.mode === "replay"
    ? replayTrail(aircraft.id)
    : liveTrail(aircraft.id);
  const trail = points.filter(hasLocation).map(toLatLng);
  if (hasLocation(aircraft)) {
    const last = trail.at(-1);
    if (!last || last[0] !== aircraft.latitude || last[1] !== aircraft.longitude) {
      trail.push(toLatLng(aircraft));
    }
  }
  return trail;
}

function destinationFor(aircraft) {
  const airport = currentAirports().get(aircraft.destination);
  if (hasLocation(airport)) return airport;
  return (aircraft.route?.waypoints || []).find(
    (waypoint) => waypoint.code === aircraft.destination && hasLocation(waypoint),
  ) || null;
}

function altitudeBand(altitude) {
  if (!Number.isFinite(altitude)) return "unknown";
  if (altitude < 30_000) return "low";
  if (altitude >= 35_000) return "high";
  return "mid";
}

function bearingToDestination(aircraft, destination) {
  if (Number.isFinite(aircraft.headingDegrees)) return aircraft.headingDegrees;
  if (!hasLocation(destination)) return 90;
  const latitude1 = aircraft.latitude * Math.PI / 180;
  const latitude2 = destination.latitude * Math.PI / 180;
  const deltaLongitude = (destination.longitude - aircraft.longitude) * Math.PI / 180;
  const y = Math.sin(deltaLongitude) * Math.cos(latitude2);
  const x = Math.cos(latitude1) * Math.sin(latitude2)
    - Math.sin(latitude1) * Math.cos(latitude2) * Math.cos(deltaLongitude);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function popupHtml(aircraft) {
  const route = aircraft.origin || aircraft.destination
    ? `${esc(aircraft.origin || "—")} → ${esc(aircraft.destination || "—")}`
    : "Route not published";
  const altitude = Number.isFinite(aircraft.altitudeFeet)
    ? `${Math.round(aircraft.altitudeFeet).toLocaleString()} ft`
    : aircraft.onGround ? "On ground" : "Not available";
  const speed = Number.isFinite(aircraft.speedKnots)
    ? `${Math.round(aircraft.speedKnots)} kt`
    : "Not available";
  const heading = Number.isFinite(aircraft.headingDegrees)
    ? `${Math.round(aircraft.headingDegrees)}°`
    : "Not available";
  const identityRows = [
    ["Tail", aircraft.tailNumber],
    ["Aircraft", aircraftDescription(aircraft)],
    [aircraft.operator ? "Operator" : "Registered owner", aircraft.operator || aircraft.registeredOwner],
  ].filter(([, value]) => value)
    .map(([label, value]) => `<div class="popup__row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
    .join("");
  const movementRows = [
    ["Altitude", altitude],
    ["Speed", speed],
    ["Heading", heading],
    ["Vertical rate", Number.isFinite(aircraft.verticalRateFpm)
      ? formatVerticalRate(aircraft.verticalRateFpm)
      : null],
    ["Squawk", aircraft.squawk],
  ].filter(([, value]) => value)
    .map(([label, value]) => `<div class="popup__row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`)
    .join("");
  return `
    <strong class="popup__title">${esc(aircraftName(aircraft))}</strong>
    <span class="popup__route">${route}</span>
    <dl>
      ${identityRows}
      ${movementRows}
    </dl>`;
}

function setPathClass(paths, className, enabled) {
  if (!paths) return;
  for (const path of Object.values(paths)) {
    path.getElement()?.classList.toggle(className, enabled);
  }
}

function renderMap() {
  if (!map) return;
  suppressPopupClose = true;
  airportLayer.clearLayers();
  aircraftLayer.clearLayers();
  pathLayer.clearLayers();
  markerById.clear();
  mapMarkerById.clear();
  pathById.clear();

  for (const airport of currentAirports().values()) {
    if (!hasLocation(airport)) continue;
    const icon = globalThis.L.divIcon({
      className: "",
      html: `<span class="airport"><span class="airport__sq"></span><span class="airport__code">${esc(airport.code)}</span></span>`,
      iconSize: [12, 12],
    });
    globalThis.L.marker(toLatLng(airport), {
      icon,
      interactive: false,
      keyboard: false,
    }).addTo(airportLayer);
  }

  for (const current of currentAircraft()) {
    const aircraft = currentAircraftById(current.id) || current;
    if (!hasLocation(aircraft)) continue;
    const selected = aircraft.id === state.selectedId;
    const dimmed = !flightMatches(aircraft);
    const trail = trailFor(aircraft);
    const destination = destinationFor(aircraft);
    const classes = `${selected ? " is-selected" : ""}${dimmed ? " is-dimmed" : ""}`;
    const paths = {
      trailShort: globalThis.L.polyline(trail.slice(-5), {
        className: `path__trail-short${classes}`,
        interactive: false,
      }).addTo(pathLayer),
      trailFull: globalThis.L.polyline(trail, {
        className: `path__trail-full${classes}`,
        interactive: false,
      }).addTo(pathLayer),
      projected: globalThis.L.polyline(
        destination ? [toLatLng(aircraft), toLatLng(destination)] : [],
        { className: `path__projected${classes}`, interactive: false },
      ).addTo(pathLayer),
    };
    pathById.set(aircraft.id, paths);

    const button = document.createElement("button");
   button.className = `marker${aircraft.emergency ? " is-alert" : ""}${dimmed ? " is-dimmed" : ""}${selected ? " is-selected" : ""}`;
    button.type = "button";
    button.dataset.id = aircraft.id;
    button.dataset.band = altitudeBand(aircraft.altitudeFeet);
    button.setAttribute(
      "aria-label",
      `${aircraftName(aircraft)}, ${aircraft.origin || "unknown origin"} to ${aircraft.destination || "unknown destination"}`,
    );
    button.setAttribute("aria-pressed", String(selected));
    button.style.setProperty("--rot", `${bearingToDestination(aircraft, destination) - 90}deg`);
    button.innerHTML = `<span class="marker__nose" aria-hidden="true"></span><span class="marker__label" aria-hidden="true">${esc(aircraftName(aircraft))}</span>`;
    button.addEventListener("click", (event) => {
  event.stopPropagation();
  selectFlight(aircraft.id);
}); 

    const marker = globalThis.L.marker(toLatLng(aircraft), {
      icon: globalThis.L.divIcon({ className: "", html: button, iconSize: [18, 18] }),
      interactive: false,
      keyboard: false,
      zIndexOffset: selected || aircraft.emergency ? 1000 : 0,
    }).addTo(aircraftLayer);
    marker.bindPopup(popupHtml(aircraft), {
      autoPanPaddingTopLeft: [20, 70],
      autoPanPaddingBottomRight: [20, replayBar.offsetHeight + 30],
    });
    markerById.set(aircraft.id, button);
    mapMarkerById.set(aircraft.id, marker);
  }

  suppressPopupClose = false;
  if (state.selectedId) mapMarkerById.get(state.selectedId)?.openPopup();
}

function renderFlights() {
  let visible = 0;
  for (const aircraft of currentAircraft()) {
    const matches = flightMatches(aircraft);
    const row = rowById.get(aircraft.id);
    const marker = markerById.get(aircraft.id);
    if (row) row.parentElement.hidden = !matches;
    marker?.classList.toggle("is-dimmed", !matches);
    setPathClass(pathById.get(aircraft.id), "is-dimmed", !matches);
    if (matches) visible += 1;
  }
  aircraftCount.textContent = `${visible} AIRCRAFT`;
  emptyNote.hidden = visible > 0;
}

function renderSelection() {
  for (const [id, row] of rowById) {
    row.setAttribute("aria-pressed", String(id === state.selectedId));
  }
  for (const [id, marker] of markerById) {
    marker.setAttribute("aria-pressed", String(id === state.selectedId));
    mapMarkerById.get(id)?.setZIndexOffset(
      id === state.selectedId || currentAircraftById(id)?.emergency ? 1000 : 0,
    );
  }
  for (const [id, paths] of pathById) {
    setPathClass(paths, "is-selected", id === state.selectedId);
  }
}

function calculateProgress(aircraft) {
  const waypoints = aircraft.route?.waypoints || [];
  const origin = waypoints.find((point) => point.code === aircraft.origin) || waypoints[0];
  const destination = waypoints.find((point) => point.code === aircraft.destination) || waypoints.at(-1);
  if (![origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude,
    aircraft.latitude, aircraft.longitude].every(Number.isFinite)) return null;
  const latitudeScale = Math.cos(aircraft.latitude * Math.PI / 180);
  const routeX = (destination.longitude - origin.longitude) * latitudeScale;
  const routeY = destination.latitude - origin.latitude;
  const currentX = (aircraft.longitude - origin.longitude) * latitudeScale;
  const currentY = aircraft.latitude - origin.latitude;
  const denominator = routeX ** 2 + routeY ** 2;
  if (!denominator) return null;
  return Math.round(
    Math.max(0, Math.min(1, (currentX * routeX + currentY * routeY) / denominator)) * 100,
  );
}

let detailChart = null;

function formatLocalTime(ms) {
  return new Date(ms).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
}

function renderChart() {
  const canvas = $("#detail-chart");
  const summaryEl = $("#chart-summary");
  if (!canvas || !summaryEl) return;

  if (!state.selectedId) {
    summaryEl.textContent = "Select an aircraft to see its history.";
    if (detailChart) {
      detailChart.destroy();
      detailChart = null;
    }
    return;
  }

  const currentFrame = state.mode === "replay" ? state.replayFrames[state.replayIndex] : null;
  const untilMs = currentFrame ? Date.parse(currentFrame.capturedAt || currentFrame.timestamp) : null;

  const points = state.historyById.get(state.selectedId)
    || (state.mode === "replay" ? replayTrail(state.selectedId) : []);

  const metric = state.chartField || "altitude";
  const isSpeed = metric === "speed";
  const series = buildSeries(points, metric, { untilMs: Number.isFinite(untilMs) ? untilMs : null });

  summaryEl.textContent = summarizeSeries(series);

  let newestValidIndex = -1;
  series.data.forEach((pt, idx) => {
    if (pt.y !== null) newestValidIndex = idx;
  });
  const pointRadii = series.data.map((_, idx) => (idx === newestValidIndex ? 4 : 0));

  const labels = series.data.map((pt) => formatLocalTime(pt.x));
  const values = series.data.map((pt) => pt.y);
  const yLabel = isSpeed ? "Speed (kt)" : "Altitude (ft)";
    $("#chart-title").textContent = isSpeed ? "SPEED OVER TIME" : "ALTITUDE OVER TIME";

  if (detailChart) {
    detailChart.destroy();
  }

  detailChart = new window.Chart(canvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: yLabel,
          data: values,
          borderColor: "#2563eb",
          backgroundColor: "rgba(37, 99, 235, 0.12)",
          borderWidth: 2,
          tension: 0.2,
          spanGaps: false,
          pointRadius: pointRadii,
          pointHoverRadius: 5,
          pointBackgroundColor: "#2563eb",
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: {
          title: { display: true, text: "Time (Uxbridge)" },
        },
        y: {
          title: { display: true, text: yLabel },
        },
      },
    },
  });
}


/* ---------- 5. Load and show one selected aircraft ---------- */
function fillDetail(aircraft) {
  if (!aircraft) return;
  $("#detail-title").textContent = aircraftName(aircraft);
$("#detail-origin").textContent =
  aircraft.origin || "Route not published";

$("#detail-dest").textContent =
  aircraft.destination || "Route not published";
  const observedDeparture = aircraft.departureTime || aircraft.firstObservedAt;
  $("#detail-departure-label").textContent = aircraft.departureTimeSource === "first-observed"
    ? "First observed"
    : "Departed";
  $("#detail-departed").textContent = formatClock(observedDeparture);
  $("#detail-eta-label").textContent = aircraft.etaSource === "calculated"
    ? "ETA · CALCULATED"
    : "ETA";
  $("#detail-eta").textContent = formatClock(aircraft.eta);
  $("#detail-callsign").textContent = displayValue(aircraft.callsign);
  $("#detail-tail").textContent = displayValue(aircraft.tailNumber);
  $("#detail-aircraft").textContent = displayValue(aircraftDescription(aircraft));
  const operator = aircraft.operator || aircraft.registeredOwner;
  $("#detail-operator-label").textContent = aircraft.operator ? "Operator" : "Registered owner";
  $("#detail-operator").textContent = displayValue(operator);
  $("#detail-speed").textContent = Number.isFinite(aircraft.speedKnots)
    ? `${Math.round(aircraft.speedKnots)} kt`
    : "Not available";
  $("#detail-heading").textContent = Number.isFinite(aircraft.headingDegrees)
    ? `${Math.round(aircraft.headingDegrees)}°`
    : "Not available";
  $("#detail-vertical-rate").textContent = formatVerticalRate(aircraft.verticalRateFpm);
  $("#detail-squawk").textContent = displayValue(aircraft.squawk);
  const altitude = $("#detail-altitude");
altitude.textContent = aircraft.onGround
  ? "On ground"
  : Number.isFinite(aircraft.altitudeFeet)
    ? `${Math.round(aircraft.altitudeFeet).toLocaleString()} ft`
    : "Not available";
  altitude.classList.toggle("is-missing", !Number.isFinite(aircraft.altitudeFeet));

  const progress = Number.isFinite(aircraft.progressPercent)
    ? aircraft.progressPercent
    : calculateProgress(aircraft);
  const progressElement = $("#detail-progress");
  progressElement.hidden = progress === null;
  if (progress !== null) {
    $("#detail-progress-bar").style.width = `${progress}%`;
    progressElement.setAttribute("aria-valuenow", String(progress));
  }
  renderChart();
}

async function loadSelectedAircraft(id) {
  const aircraft = liveAircraftById(id);
  if (!aircraft) return;
  state.detailRequest?.abort();
  const controller = new AbortController();
  state.detailRequest = controller;
  detailStatus.textContent = "Loading route and history…";
  const aircraftId = aircraft.aircraftId || aircraft.id;
  const window = buildTimeWindow(ONE_HOUR_MS);
  const detailPromise = requestJson(
    `/api/aircraft/${encodeURIComponent(aircraftId)}`,
    { signal: controller.signal },
  );
  const historyPromise = requestJson(
    `/api/aircraft/${encodeURIComponent(aircraftId)}/history?${window}`,
    { signal: controller.signal },
  );

  const [detail, history] = await Promise.allSettled([detailPromise, historyPromise]);
  if (controller.signal.aborted || state.selectedId !== id) return;

  const messages = [];
  if (detail.status === "fulfilled") {
    state.detailsById.set(id, detail.value.aircraft);
    state.liveAirports = collectAirports(
      state.aircraft.map((item) => currentAircraftById(item.id) || item),
    );
    if (!detail.value.aircraft.origin && !detail.value.aircraft.destination) {
      messages.push("Route is not published for this aircraft.");
    }
  } else {
    messages.push(detail.reason.status === 404
      ? "Aircraft left the live region."
      : "Route details unavailable.");
  }
  if (history.status === "fulfilled") {
    state.historyById.set(id, history.value.points);
  } else {
    messages.push("Position history unavailable.");
  }
  detailStatus.textContent = messages.join(" ");
  fillDetail(currentAircraftById(id));
  if (state.tab === "chart") renderChart();
  renderMap();
  renderFlights();
  renderSelection();
}

async function loadReplayHistory(id) {
  const aircraft = currentAircraftById(id);
  const aircraftId = aircraft?.aircraftId || id;
  const dateVal = replayDate?.value;
  const query = dateVal ? `?date=${encodeURIComponent(dateVal)}` : "";
  try {
    const payload = await requestJson(`/api/aircraft/${encodeURIComponent(aircraftId)}/history${query}`);
    if (state.selectedId !== id || state.mode !== "replay") return;
    state.historyById.set(id, payload.points || []);
    if (state.tab === "chart") renderChart();
  } catch {
    // Keeps replayTrail fallback if endpoint fails
  }
}


function selectFlight(id) {
  const aircraft = currentAircraftById(id);
  if (!aircraft) return;
  state.selectedId = id;
  detailPanel.hidden = false;
  setPanel(true);
  renderSelection();
  fillDetail(aircraft);
  rowById.get(id)?.scrollIntoView({ block: "nearest" });
  mapMarkerById.get(id)?.openPopup();

  if (state.mode === "live") {
    loadSelectedAircraft(id).catch((error) => {
      if (error.name !== "AbortError") detailStatus.textContent = error.message;
    });
  } else {
    detailStatus.textContent = "Showing recorded replay data.";
  }
}

function closeDetail() {
  state.detailRequest?.abort();
  const previousId = state.selectedId;
  state.selectedId = null;
  detailPanel.hidden = true;
  detailStatus.textContent = "";
  if (previousId) {
    suppressPopupClose = true;
    mapMarkerById.get(previousId)?.closePopup();
    suppressPopupClose = false;
  }
  renderSelection();
}

function setTab(name) {
  state.tab = name;
  for (const tab of ["details", "chart"]) {
    $(`#tab-${tab}`).setAttribute("aria-selected", String(tab === name));
    $(`#view-${tab}`).hidden = tab !== name;
  }
  if (name === "chart") renderChart();
}

function setPanel(open) {
  state.panelOpen = open;
  app.dataset.panel = open ? "open" : "closed";
  panelHandle.setAttribute("aria-expanded", String(open));
  panelHandle.setAttribute("aria-label", open ? "Hide flight panel" : "Show flight panel");
  panelHandle.textContent = open ? "‹" : "›";
  setTimeout(() => map?.invalidateSize(), 0);
}

/* ---------- 6. Loading, success, stale, and error states ---------- */
function renderStatus() {
  if (state.mode === "replay") {
    const frame = state.replayFrames[state.replayIndex];
    statusText.textContent = frame
      ? `REPLAY · ${formatClock(frame.timestamp).toUpperCase()} · ${state.speed}×`
      : "REPLAY · NO RECORDED DATA";
    statusPill.dataset.state = "replay";
    return;
  }

  const updateAgeSeconds = currentUpdateAgeSeconds(state.meta);
  const staleAfterSeconds = Number(state.meta.staleAfterSeconds) || 60;
  const feedIsStale = updateAgeSeconds === null || updateAgeSeconds > staleAfterSeconds;
  const retrying = state.meta.status === "degraded" || Boolean(state.lastError);
  statusPill.title = state.lastError?.message || state.meta.warning || "";

  if (state.lastError && !state.aircraft.length) {
    statusText.textContent = "LIVE · API UNAVAILABLE";
    statusPill.dataset.state = "stale";
  } else if (state.meta.status === "starting") {
    statusText.textContent = "LIVE · CONNECTING";
    statusPill.dataset.state = "stale";
  } else if (feedIsStale) {
    statusText.textContent = `⚠ DATA STALE · ${formatAge(updateAgeSeconds).toUpperCase()}`;
    statusPill.dataset.state = "stale";
  } else if (retrying) {
    statusText.textContent = `LIVE · ${formatAge(updateAgeSeconds).toUpperCase()} · RETRYING`;
    statusPill.dataset.state = "warning";
  } else {
    statusText.textContent = `LIVE · ${formatAge(updateAgeSeconds).toUpperCase()}`;
    statusPill.dataset.state = "live";
  }
}

function renderPeriodText() {
  if (state.mode === "live") {
    periodText.textContent = `LIVE FEED · ${state.aircraft.length} AIRCRAFT · ${formatAge(currentUpdateAgeSeconds(state.meta)).toUpperCase()}`;
    return;
  }
  if (state.replayLoading) {
    periodText.textContent = "LOADING REPLAY…";
    return;
  }
  const frame = state.replayFrames[state.replayIndex];
  periodText.textContent = frame
    ? `FRAME ${state.replayIndex + 1} OF ${state.replayFrames.length} · ${formatClock(frame.timestamp).toUpperCase()}${state.replayTruncated ? " · LIMITED" : ""}`
    : "NO RECORDED POSITIONS FOR THIS DATE";
}

function updateReplayControls() {
  const hasFrames = state.replayFrames.length > 0;
  const enabled = state.mode === "replay" && hasFrames && !state.replayLoading;
  $$(".replay__controls button, #replay-scrubber")
    .forEach((control) => { control.disabled = !enabled; });
  replayDate.disabled = state.mode !== "replay"
    || state.replayLoading
    || state.replayDates.length === 0;
  replayBar.dataset.mode = state.mode;
  $("#mode-replay").setAttribute("aria-pressed", String(state.mode === "replay"));
  $("#mode-live").setAttribute("aria-pressed", String(state.mode === "live"));
  scrubber.min = 0;
  scrubber.max = Math.max(0, state.replayFrames.length - 1);
  scrubber.value = state.replayIndex;
}

function renderAlert() {
  const activeIds = new Set(
    currentAircraft().filter((item) => item.emergency).map((item) => item.id),
  );
  for (const id of state.dismissedAlerts) {
    if (!activeIds.has(id)) state.dismissedAlerts.delete(id);
  }
  const alert = currentAircraft().find(
    (item) => item.emergency && !state.dismissedAlerts.has(item.id),
  );
  alertBanner.hidden = !alert;
  if (!alert) return;
  $("#alert-text").textContent = `⚠ ALERT · ${aircraftName(alert)} · ${String(alert.emergency.reason || "EMERGENCY").toUpperCase()}`;
  $("#alert-view").dataset.id = alert.id;
}

function renderCurrent() {
  if (state.selectedId && !currentAircraftById(state.selectedId)) {
    state.selectedId = null;
    detailPanel.hidden = true;
    detailStatus.textContent = "";
  }
  renderFilters();
  buildFlightList();
  renderMap();
  renderFlights();
  renderSelection();
  renderAlert();
  renderStatus();
  renderPeriodText();
  updateReplayControls();
  if (state.selectedId) fillDetail(currentAircraftById(state.selectedId));
}

function showLoadError(title, error) {
  $("#load-error-title").textContent = title;
  $("#load-error-text").textContent = error.message || String(error);
  $("#load-error").hidden = false;
}

function clearLoadError() {
  $("#load-error").hidden = true;
  $("#load-error-text").textContent = "";
}

function scheduleLiveRefresh(delaySeconds = null) {
  clearTimeout(state.liveTimerId);
  const seconds = delaySeconds === null
    ? Math.max(5, Number(state.meta.refreshIntervalSeconds) || 30)
    : Math.max(1, delaySeconds);
  state.liveTimerId = setTimeout(() => refreshLive(), seconds * 1000);
}

function applyLiveSnapshot(payload) {
  state.meta = payload.meta || {};
  state.aircraft = Array.isArray(payload.aircraft) ? payload.aircraft : [];
  state.liveAirports = collectAirports(state.aircraft);
  state.lastError = null;
  clearLoadError();
  if (state.mode === "live") {
    renderCurrent();
    if (!state.mapViewInitialized) fitLiveRegion();
  } else {
    renderStatus();
  }
}

async function refreshLive({ immediate = false } = {}) {
  clearTimeout(state.liveTimerId);
  if (document.hidden && !immediate) {
    scheduleLiveRefresh();
    return;
  }
  state.liveRequest?.abort();
  const controller = new AbortController();
  state.liveRequest = controller;
  let retrySeconds = null;
  try {
    /* WEEK 10 TODO 3 — CONNECT THE LIVE ADAPTER

       WHY: the browser should call our stable API, never an outside provider.

       YOUR CODE:
       1. Request "/api/aircraft" with requestJson(). Pass controller.signal.
       2. Give the successful payload to applyLiveSnapshot().

       Look at loadSelectedAircraft() earlier in this file for another example
       of awaiting requestJson() with an AbortController signal. */
    const payload = await requestJson("/api/aircraft", { signal: controller.signal });
    applyLiveSnapshot(payload);
  } catch (error) {
    if (error.name === "AbortError") return;

    /* WEEK 10 TODO 3 — HANDLE LIVE FAILURE

       A 503 ApiError may contain the backend's last good snapshot in
       error.payload. Apply that snapshot so the map does not go blank.

       For any other error:
       - save it in state.lastError;
       - set retrySeconds to 5;
       - showLoadError() only when no aircraft have ever loaded;
       - call renderStatus() and renderPeriodText(). */
    if (error instanceof ApiError && error.status === 503 && error.payload) {
      applyLiveSnapshot(error.payload);
    } else {
      state.lastError = error;
      retrySeconds = 5;
      if (!state.aircraft.length) showLoadError("Could not load live aircraft", error);
      renderStatus();
      renderPeriodText();
    }
  } finally {
    if (!controller.signal.aborted) scheduleLiveRefresh(retrySeconds);
  }
}


function populateReplayDates() {
  replayDate.innerHTML = state.replayDates.length
    ? state.replayDates.map((date) => `<option value="${esc(date)}">${esc(date)}</option>`).join("")
    : "<option value=\"\">No recorded dates</option>";
}

/* ---------- 7. Replay: recorded data through the same UI ---------- */
async function loadReplayDates() {
  state.replayDates = [];
  try {
    const payload = await requestJson("/api/replay/dates");
    if (Array.isArray(payload.dates)) state.replayDates = payload.dates;
    /* WEEK 10 TODO 1 — LOAD THE AVAILABLE REPLAY DATES

       WHY: the date menu must come from recorded backend data instead of a
       hard-coded date.

       YOUR CODE:
       1. Request "/api/replay/dates" with requestJson().
       2. If payload.dates is an array, store it in state.replayDates.
          Otherwise keep the empty array above. */
  } catch (error) {
    state.replayDates = [];
    console.warn(`Could not load replay dates: ${error.message}`);
    /* WEEK 10 TODO 1 — FAILURE STATE

       Keep state.replayDates empty and log a warning that includes the
       error message. The page should remain usable when replay is unavailable. */
  }
  populateReplayDates();
  updateReplayControls();
}

async function loadReplay(date = replayDate.value) {
  state.replayRequest?.abort();
  const controller = new AbortController();
  state.replayRequest = controller;
  state.replayLoading = true;
  renderPeriodText();
  updateReplayControls();
  try {
    if (!date) {
      state.replayFrames = [];
      state.replayAirports = new Map();
      return;
    }

    const payload = await requestJson(
      `/api/replay?date=${encodeURIComponent(date)}`,
      { signal: controller.signal },
    );

    state.replayFrames = Array.isArray(payload.frames) ? payload.frames : [];
    state.replayAirports = normalizeReplayAirports(payload.airports);
    state.replayTruncated = Boolean(payload.truncated);
    state.replayIndex = 0;

    if (Array.isArray(payload.availableDates) && payload.availableDates.length) {
      state.replayDates = payload.availableDates;
      populateReplayDates();
      replayDate.value = date;
    }
    /* WEEK 10 TODO 2 — LOAD ONE RECORDED DAY

       WHY: replay and live data should flow through the same rendering code.

       YOUR CODE:
       1. When date is empty, clear replayFrames and replayAirports, then
          return. This is a valid no-data state, not an error.
       2. Request `/api/replay?date=${encodeURIComponent(date)}` with
          requestJson() and controller.signal.
       3. Copy an array payload.frames into state.replayFrames.
       4. Convert payload.airports with normalizeReplayAirports().
       5. Save Boolean(payload.truncated) and reset replayIndex to zero.
       6. If availableDates is a non-empty array, update the date menu and
          restore replayDate.value to the requested date.
       7. Clear any earlier load error after the request succeeds. */
    clearLoadError();   
  } catch (error) {
    if (error.name === "AbortError") return;

    state.replayFrames = [];
    state.replayAirports = new Map();
    state.replayIndex = 0;
    showLoadError("Could not load replay", error);

    /* WEEK 10 TODO 2 — FAILURE STATE

       Clear replayFrames and replayAirports, reset replayIndex to zero, and
       call showLoadError("Could not load replay", error). */
  } finally {
    if (!controller.signal.aborted) {
      state.replayLoading = false;
      renderCurrent();
      if (state.replayFrames.length) fitCurrentAircraft();
    }
  }
}
async function setMode(mode) {
  setPlaying(false);
  if (state.mode !== mode) closeDetail();
  state.mode = mode;

  if (mode === "replay") {
    if (!state.replayDates.length) await loadReplayDates();
    renderCurrent();
    if (state.replayDates.length) {
      await loadReplay(replayDate.value || state.replayDates[0]);
    }
    return;
  }

   renderCurrent();
  fitLiveRegion();
}

// REQ-07 / D2 fix (Week 15): 1x = a new frame every 8 s, 2x = 4 s, 5x = 1.6 s, 10x = 0.8 s.
// REQ-07 / D2 fix (Week 15): 1x = a new frame every 8 s, 2x = 4 s, 5x = 1.6 s, 10x = 0.8 s.
function replayDelay() {
  return 8000 / state.speed;
}


function scheduleNextFrame() {
  clearTimeout(state.replayTimerId);
  if (!state.playing) return;
  state.replayTimerId = setTimeout(() => {
    showReplayFrame(state.replayIndex + 1);
    if (state.replayIndex >= state.replayFrames.length - 1) setPlaying(false);
    else scheduleNextFrame();
  }, replayDelay());
}

function setPlaying(playing) {
  if (playing && (state.mode !== "replay" || !state.replayFrames.length)) return;
  if (playing && state.replayIndex >= state.replayFrames.length - 1) {
    state.replayIndex = 0;
  }
  state.playing = playing;
  const button = $("#replay-play");
  button.setAttribute("aria-pressed", String(playing));
  button.setAttribute("aria-label", playing ? "Pause" : "Play");
  button.textContent = playing ? "❚❚" : "▶";
  if (playing) renderCurrent();
  scheduleNextFrame();
}

function showReplayFrame(index) {
  state.replayIndex = Math.max(0, Math.min(index, state.replayFrames.length - 1));
  renderCurrent();
  if (state.playing && state.replayIndex >= state.replayFrames.length - 1) {
    setPlaying(false);
  }
}

function goToReplayFrame(index) {
  showReplayFrame(index);
  scheduleNextFrame();
}

function setSpeed(speed) {
  state.speed = speed;
  $$("[data-speed]").forEach((button) => {
    button.setAttribute("aria-pressed", String(Number(button.dataset.speed) === speed));
  });
  renderStatus();
  scheduleNextFrame();
}

/* ---------- CSV download of the loaded replay day ---------- */
const CSV_COLUMNS = [
  "frameIndex", "timestamp", "id", "aircraftId", "callsign", "tailNumber",
  "latitude", "longitude", "altitudeFeet", "speedKnots", "headingDegrees",
  "verticalRateFpm", "squawk", "onGround", "origin", "destination", "emergency",
];

function csvCell(value) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  // wrap in quotes if the value has a comma, quote, or line break
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildReplayCsv() {
  const lines = [CSV_COLUMNS.join(",")];
  state.replayFrames.forEach((frame, frameIndex) => {
    const timestamp = frame.timestamp || frame.capturedAt || "";
    for (const raw of frame.aircraft || []) {
      const item = replayPoint(raw);
      const row = {
        ...item,
        frameIndex,
        timestamp,
        emergency: item.emergency ? "yes" : "no",
      };
      lines.push(CSV_COLUMNS.map((column) => csvCell(row[column])).join(","));
    }
  });
  return lines.join("\n");
}

function downloadReplayCsv() {
  if (!state.replayFrames.length) return;
  const blob = new Blob([buildReplayCsv()], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `flight-replay-${replayDate.value || "data"}.csv`;
  document.body.appendChild(link); // needed for Safari
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- 8. Connect clicks and keyboard input to update functions ---------- */
function wireEvents() {
  flightList.addEventListener("click", (event) => {
    const row = event.target.closest(".flight-row");
    if (row) selectFlight(row.dataset.id);
  });
  $("#detail-close").addEventListener("click", closeDetail);
      $("#tab-details").addEventListener("click", () => setTab("details"));
  $("#tab-chart").addEventListener("click", () => setTab("chart"));
  $$("[data-chart-field]").forEach((button) => {
    button.addEventListener("click", () => {
      state.chartField = button.dataset.chartField;
      $$("[data-chart-field]").forEach((other) => {
        other.setAttribute("aria-pressed", String(other === button));
      });
      renderChart();
    });
  });
  panelHandle.addEventListener("click", () => setPanel(!state.panelOpen));

  searchInput.addEventListener("input", () => {
    state.search = searchInput.value;
    renderFlights();
  });
  searchInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const matches = currentAircraft().filter(flightMatches);
    if (matches.length === 1) selectFlight(matches[0].id);
  });
  filterOrigin.addEventListener("change", () => {
    state.origin = filterOrigin.value;
    renderFlights();
  });
  filterDest.addEventListener("change", () => {
    state.dest = filterDest.value;
    renderFlights();
  });

  $("#mode-replay").addEventListener("click", () => setMode("replay"));
  $("#mode-live").addEventListener("click", () => setMode("live"));
  replayDate.addEventListener("change", () => loadReplay(replayDate.value));
  $("#replay-play").addEventListener("click", () => setPlaying(!state.playing));
  $("#replay-back").addEventListener("click", () => goToReplayFrame(state.replayIndex - 1));
  $("#replay-forward").addEventListener("click", () => goToReplayFrame(state.replayIndex + 1));
  scrubber.addEventListener("input", () => goToReplayFrame(Number(scrubber.value)));
  $$("[data-speed]").forEach((button) => {
    button.addEventListener("click", () => setSpeed(Number(button.dataset.speed)));
  $("#replay-download").addEventListener("click", downloadReplayCsv);
  });

  $("#alert-dismiss").addEventListener("click", () => {
    const id = $("#alert-view").dataset.id;
    if (id) state.dismissedAlerts.add(id);
    renderAlert();
  });
  $("#alert-view").addEventListener("click", () => {
    const id = $("#alert-view").dataset.id;
    if (id) selectFlight(id);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshLive({ immediate: true });
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.selectedId) closeDetail();
  });
  window.addEventListener("beforeunload", () => {
    state.liveRequest?.abort();
    state.detailRequest?.abort();
    state.replayRequest?.abort();
    clearTimeout(state.liveTimerId);
    clearTimeout(state.replayTimerId);
  });
}

/* ---------- 9. Start-up ---------- */
async function start() {
  if (!globalThis.L) {
    showLoadError(
      "Could not load Leaflet",
      new Error("Run npm install, restart the backend, and reload the page."),
    );
    statusText.textContent = "MAP NOT LOADED";
    statusPill.dataset.state = "stale";
    return;
  }

  initializeMap();
  wireEvents();
  setPanel(true);
  updateReplayControls();
  await refreshLive({ immediate: true });
  await loadReplayDates();
}

start();
