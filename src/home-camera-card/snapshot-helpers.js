// ── Snapshot sources of the compact view (#127) ──────────────────────────────
// A camera's `snapshot`: the entities its thumbnail shows instead of its stream, the newest first (a battery camera's
// last motion picture and last manual capture, as image.* entities). An entity id or a list; an item may be
// { entity, source: motion | manual } to name its source, which is otherwise guessed from the entity id.
export const HC_SNAP_SOURCES = ['motion', 'manual'];
export const HC_CAPTURE_WAIT_MS = 30000;
export const HC_AGE_TICK_MS = 60000;

export function hcSnapshots(raw) {
  const list = (Array.isArray(raw) ? raw : raw ? [raw] : [])
    .map((item) => (typeof item === 'string' ? { entity: item } : item && typeof item.entity === 'string' ? item : null))
    .filter((item) => item && /^(image|camera)\./.test(item.entity));
  return list.map(({ entity, source }) => ({
    entity,
    source: HC_SNAP_SOURCES.includes(source)
      ? source
      : /motion|alarm|event|detect|person|ring/.test(entity)
        ? 'motion'
        : /capture|manual|picture|snapshot|photo/.test(entity)
          ? 'manual'
          : null,
  }));
}

// When a source's picture was taken: an image entity's state is the time of its last image; a camera's is unknown.
export function hcSnapTime(st) {
  if (!st || !st.entity_id?.startsWith('image.') || ['unavailable', 'unknown', ''].includes(st.state)) return null;
  const time = Date.parse(st.state);
  return Number.isFinite(time) ? time : null;
}

// The capture action of a camera: { action: domain.service, data, target } (or the older `service`).
export function hcCaptureAction(raw) {
  const name = raw && (raw.action || raw.service);
  return typeof name === 'string' && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(name)
    ? { action: name, data: raw.data || {}, target: raw.target || null }
    : null;
}

// How old a picture is, short: "now", "4 min", "3 hr", "2 days" (the browser's words for the units)
export function hcAgo(lang, ms, now) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 1) return now;
  const [value, unit] = minutes < 60 ? [minutes, 'minute'] : minutes < 2880 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day'];
  try {
    return new Intl.NumberFormat(lang, { style: 'unit', unit, unitDisplay: 'short' }).format(value);
  } catch {
    return `${value} ${unit[0]}`;
  }
}
