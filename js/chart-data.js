export function pointTime(point) {
  if (!point || typeof point !== "object") return null;
  const raw = point.capturedAt ?? point.observedAt;
  if (!raw) return null;
  const ms = typeof raw === "number" ? raw : Date.parse(raw);
  return Number.isFinite(ms) ? ms : null;
}

export function buildSeries(points = [], metric = "altitude", options = {}) {
  const { untilMs = null } = options;
  const field = metric === "speed" ? "speedKnots" : "altitudeFeet";

  // 1. Parse timestamps, filter invalid times & replay cutoff, and sort chronologically
  const valid = [];
  for (const pt of points) {
    const t = pointTime(pt);
    if (t === null) continue;
    if (untilMs !== null && t > untilMs) continue;
    valid.push({ t, pt });
  }
  valid.sort((a, b) => a.t - b.t);

  // 2. Deduplicate snapshots sharing the exact same timestamp
  const unique = [];
  const seen = new Set();
  for (const item of valid) {
    if (seen.has(item.t)) continue;
    seen.add(item.t);
    unique.push(item);
  }

  // 3. Map values, keeping missing values as null (gaps)
  const data = [];
  let samples = 0;
  let missing = 0;
  let missingOnGround = 0;

  for (const { t, pt } of unique) {
    const rawVal = pt[field];
    const hasVal = rawVal !== null && rawVal !== undefined && Number.isFinite(Number(rawVal));
    const y = hasVal ? Number(rawVal) : null;

    if (y !== null) {
      samples++;
    } else {
      missing++;
      if (pt.onGround === true || pt.onGround === 1) {
        missingOnGround++;
      }
    }

    data.push({ x: t, y });
  }

  return {
    metric,
    data,
    samples,
    missing,
    missingOnGround,
  };
}

export function summarizeSeries(series) {
  const { metric = "altitude", data = [], samples = 0, missingOnGround = 0 } = series;
  const isSpeed = metric === "speed";
  const unit = isSpeed ? "kt" : "ft";
  const label = isSpeed ? "speed" : "altitude";

  const validPoints = data.filter((d) => d.y !== null);

  if (validPoints.length < 2) {
    return `Not enough ${label} history yet (${validPoints.length} sample${validPoints.length === 1 ? "" : "s"}).`;
  }

  const first = validPoints[0];
  const last = validPoints[validPoints.length - 1];
  const values = validPoints.map((d) => d.y);

  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
  const diff = last.y - first.y;
  const durationMin = Math.max(1, Math.round((last.x - first.x) / 60000));

  const fmt = (n) => Math.round(n).toLocaleString("en-US");
  const levelThreshold = isSpeed ? 10 : 200;

  let sentence1;
  if (Math.abs(diff) <= levelThreshold) {
    sentence1 = isSpeed
      ? `Maintained speed near ${fmt(avg)} ${unit} for ${durationMin} min.`
      : `Stayed level near ${fmt(avg)} ${unit} for ${durationMin} min.`;
  } else if (diff > 0) {
    const verb = isSpeed ? "Sped up" : "Climbed";
    sentence1 = `${verb} from ${fmt(first.y)} ${unit} to ${fmt(last.y)} ${unit} in ${durationMin} min.`;
  } else {
    const verb = isSpeed ? "Slowed down" : "Descended";
    sentence1 = `${verb} from ${fmt(first.y)} ${unit} to ${fmt(last.y)} ${unit} in ${durationMin} min.`;
  }

  const sentence2 = `Range ${fmt(min)} ${unit} to ${fmt(max)} ${unit}, ${validPoints.length} samples.`;

  let sentence3 = "";
  if (!isSpeed && missingOnGround > 0) {
    sentence3 = ` ${missingOnGround} sample${missingOnGround === 1 ? "" : "s"} had no altitude (on the ground).`;
  }

  return `${sentence1} ${sentence2}${sentence3}`;
}
