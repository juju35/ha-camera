// Renders the card with mock cameras and saves the README screenshots.
// Usage: npm install && npm run screenshots (CHROMIUM_PATH=... to use an installed Chromium)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as mdi from "@mdi/js";
import { chromium } from "playwright";
import { saveIfChanged } from "./pixels.mjs";
import { mine } from "./shard.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

// Writes a screenshot only when its pixels changed (all channels compared, see pixels.mjs).
function save(file, data) {
  const written = saveIfChanged(`${root}screenshots/${file}`, data);
  console.log(`screenshots/${file}${written ? "" : " (unchanged)"}`);
}
const cardJs = readFileSync(`${root}dist/home-camera-card.js`, "utf8");
const panelJs = readFileSync(`${root}dist/home-camera-panel.js`, "utf8");

// Every mdi:* icon the card and the mock camera view use, as SVG paths for the <ha-icon> stand-in.
const icons = {};
for (const name of new Set(`${cardJs}${panelJs}`.match(/mdi:[a-z0-9-]+/g))) {
  const key = `mdi${name.slice(4).replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase())}`;
  if (mdi[key]) icons[name.slice(4)] = mdi[key];
}

const THEMES = {
  light: {
    "--primary-background-color": "#e8eaed", "--secondary-background-color": "#ececec", "--card-background-color": "#ffffff",
    "--primary-text-color": "#212121", "--secondary-text-color": "#727272", "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111", "--secondary-background-color": "#282828", "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1", "--secondary-text-color": "#9b9b9b", "--divider-color": "rgba(225,225,225,.12)",
  },
};
const COMMON = {
  "--primary-color": "#03a9f4", "--success-color": "#43a047", "--warning-color": "#ffa600", "--error-color": "#db4437",
  "--text-primary-color": "#ffffff",
};

// ha-card, ha-icon and a stand-in ha-camera-stream drawing a still scene per camera.
const haElements = `
const ICONS = ${JSON.stringify(icons)};
customElements.define("ha-card", class extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).innerHTML =
      "<style>:host{display:block;background:var(--card-background-color);border-radius:12px;" +
      "border:1px solid var(--divider-color);color:var(--primary-text-color);overflow:hidden}</style><slot></slot>";
  }
});
customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this._draw(); }
  attributeChangedCallback() { this._draw(); }
  _draw() {
    const path = ICONS[(this.getAttribute("icon") || "").replace("mdi:", "")] || "";
    this.style.display = "inline-flex";
    this.innerHTML = '<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="' + path + '"/></svg>';
  }
});
// Mock camera views: simple rooms in SVG (wall, floor, window light, furniture), seen from a ceiling corner.
const svg = (body) => 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice">' + body + '</svg>') + '")';
const room = (wall, floor, win, extra) =>
  '<defs><radialGradient id="v" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".45"/></radialGradient>' +
  '<linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
  '<rect width="160" height="90" fill="' + wall + '"/><path d="M0 58 L160 50 L160 90 L0 90Z" fill="' + floor + '"/>' +
  '<rect x="18" y="12" width="34" height="30" rx="1" fill="' + win + '"/><path d="M18 42 L52 42 L96 72 L40 76Z" fill="url(#l)"/>' + extra +
  '<rect width="160" height="90" fill="url(#v)"/>';
const yard = (box) => 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" preserveAspectRatio="xMidYMid slice">' +
  '<rect width="640" height="360" fill="#a9cbe2"/><path d="M0 170Q120 110 260 160T640 140V360H0Z" fill="#6d9455"/><path d="M0 235H640V360H0Z" fill="#8d9196"/><path d="M250 360L330 235H430L520 360Z" fill="#a4a8ad"/>' +
  '<path d="M60 105H270V240H60Z" fill="#e8dfcf"/><path d="M40 110L165 45L290 110Z" fill="#87503f"/><path d="M85 150H170V240H85Z" fill="#cbc0ae"/><path d="M85 172H170M85 194H170M85 216H170" stroke="#aca08d" stroke-width="2"/><path d="M200 140H240V240H200Z" fill="#4a6272"/>' +
  '<path d="M430 150V244M470 150V244M510 150V244M550 150V244M590 150V244M630 150V244M410 170H640M410 215H640" stroke="#f3f1ea" stroke-width="6"/>' +
  '<circle cx="372" cy="180" r="9" fill="#e2b08f"/><path d="M362 178Q372 162 382 178L380 172Q372 164 364 172Z" fill="#3a2b22"/><path d="M360 192Q372 186 384 192L386 226H358Z" fill="#d9622b"/><path d="M361 226H371V258H362ZM374 226H384V258H375Z" fill="#2f3b4c"/><path d="M384 200H402V218H384Z" fill="#c79a63" stroke="#8f6a3d"/>' +
  '<path d="M60 300Q62 278 86 276L104 256H156L178 276Q200 278 200 300Z" fill="#2f6fb0"/><path d="M108 261H128V276H95ZM133 261H154L167 276H133Z" fill="#cfe3f1"/><circle cx="95" cy="302" r="13" fill="#222"/><circle cx="168" cy="302" r="13" fill="#222"/></svg>') + '")';
const SCENES = [
  // Living room: sofa and low table.
  svg(room('#b9a48f', '#7d6450', '#f3eadb', '<rect x="92" y="40" width="54" height="20" rx="4" fill="#5b6b78"/><rect x="88" y="36" width="62" height="10" rx="4" fill="#4d5c68"/><rect x="70" y="62" width="34" height="5" rx="1" fill="#3f3027"/>')),
  // Kids' room: bed and rug.
  svg(room('#9fb3bf', '#c7b59c', '#eef4f7', '<rect x="86" y="44" width="62" height="18" rx="3" fill="#e9e3d6"/><rect x="86" y="40" width="16" height="10" rx="3" fill="#f6f1e8"/><ellipse cx="64" cy="72" rx="26" ry="7" fill="#d98c7a" opacity=".7"/>')),
  // Office: desk and screen.
  svg(room('#c9b8c6', '#8a7f86', '#f5eff4', '<rect x="84" y="46" width="56" height="4" fill="#3d3438"/><rect x="88" y="50" width="3" height="16" fill="#3d3438"/><rect x="133" y="50" width="3" height="16" fill="#3d3438"/><rect x="102" y="30" width="22" height="14" rx="1" fill="#2a2d33"/><rect x="104" y="32" width="18" height="10" fill="#6f8fb0"/>')),
  // Spare.
  svg(room('#a9b49a', '#6f6a57', '#eef2e6', '<rect x="96" y="38" width="40" height="26" rx="2" fill="#5d5242"/>')),
  // Terrace: sky, hedge, deck, chairs.
  svg('<defs><linearGradient id="s" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#8fbfe3"/><stop offset="1" stop-color="#d7e9f2"/></linearGradient>' +
    '<radialGradient id="v" cx="50%" cy="45%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".4"/></radialGradient></defs>' +
    '<rect width="160" height="90" fill="url(#s)"/><path d="M0 40 Q20 30 40 38 T80 36 T120 34 T160 38 L160 56 L0 58Z" fill="#4f7d3a"/>' +
    '<path d="M0 58 L160 54 L160 90 L0 90Z" fill="#a9825c"/><g stroke="#8c6a48" stroke-width=".6"><path d="M0 64 L160 60"/><path d="M0 72 L160 68"/><path d="M0 81 L160 77"/></g>' +
    '<rect x="58" y="52" width="14" height="12" rx="1" fill="#e9e4da"/><rect x="88" y="52" width="14" height="12" rx="1" fill="#e9e4da"/><rect x="70" y="60" width="20" height="3" fill="#5c4a3a"/>' +
    '<rect width="160" height="90" fill="url(#v)"/>'),
  // A dual lens camera: its wide lens, then its telephoto one on the parcel being delivered.
  yard("0 0 640 360"),
  yard("292 145 160 90"),
];
// Each mock camera shows the room it is named after.
const SCENE_OF = { living_room: 0, kids_room: 1, office: 2, terrace: 4, driveway: 4, yard_wide_lens: 5, yard_telephoto_lens: 6 };
// The same scene as a still snapshot (the mini card's entity_picture). The card appends "?_t=…": after the
// "#", it stays out of the SVG.
window.snapshot = (id) => SCENES[SCENE_OF[id.replace(/^camera[.]/, "").replace(/_(hd|sd)_stream$/, "")] ?? 3].slice(5, -2) + "#snap";
window.withSnapshots = (states) => {
  for (const st of Object.values(states)) {
    if (st.entity_id.startsWith("camera.")) st.attributes = { ...st.attributes, entity_picture: window.snapshot(st.entity_id) };
  }
};
customElements.define("ha-camera-stream", class extends HTMLElement {
  connectedCallback() { this.style.aspectRatio = "16 / 9"; this.style.maxHeight = "100vh"; this.style.maxWidth = "calc(100vh * 16 / 9)"; }
  get stateObj() { return this._st; }
  set stateObj(st) {
    this._st = st;
    const id = st ? st.entity_id.replace(/_(hd|sd)_stream$/, "") : "";
    const key = id.replace(/^camera[.]/, "");
    this.style.background = id ? SCENES[SCENE_OF[key] ?? 3] + " center / cover" : "";
    if (!id) return;
    // Like Home Assistant's players: first frame, then whether the stream carries sound (not the terrace).
    setTimeout(() => {
      const fire = (type, detail) => this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
      fire("load");
      fire("streams", { hasAudio: !id.includes("terrace"), hasVideo: true });
    });
  }
});
`;

// Two-way audio: a WebRTC player with a microphone (around the still scene), on a page the browser would trust with it.
const talkMock = `
Object.defineProperty(window, "isSecureContext", { value: true });
customElements.define("ha-web-rtc-player", class extends HTMLElement {
  microphoneState = "off";
  connectedCallback() {
    const scene = document.createElement("ha-camera-stream");
    this.append(scene);
    scene.stateObj = { entity_id: this.entityid };
  }
  async toggleMicrophone() {
    this.microphoneState = this.microphoneState === "on" ? "off" : "on";
    this.dispatchEvent(new CustomEvent("microphone-changed", { bubbles: true, composed: true }));
  }
});`;

// The card on the theme background, with a 16 px frame around it (the captured area).
const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  :root { ${Object.entries({ ...THEMES[theme], ...COMMON }).map(([k, v]) => `${k}:${v};`).join("")} }
  body { margin: 0; padding: 16px; background: var(--primary-background-color); color: var(--primary-text-color);
         font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
  /* Fullscreen shot: the screen is the framed box (a transform makes it the tile's fixed-position container). */
  #root.screen { height: ${Math.round((width * 9) / 16)}px; transform: translateZ(0); overflow: hidden; }
</style></head><body><div id="root"></div></body></html>`;

// Mock Tapo cameras: [key, name, short name, privacy on].
const CAMS = [
  ["living_room", "Living room", "Living", false],
  ["bedroom_parents", "Parents' bedroom", "Parents", true],
  ["kids_room", "Kids' room", "Kids", false],
  ["office", "Office", "Office", false],
];
const states = {}, entities = {};
const add = (entity_id, state, device_id, attributes = {}) => {
  states[entity_id] = { entity_id, state, attributes };
  entities[entity_id] = { entity_id, device_id };
};
for (const [key, name, , privacy] of CAMS) {
  // supported_features 2 (stream): live cameras, played by Home Assistant's player.
  add(`camera.${key}_hd_stream`, "streaming", key, { friendly_name: name, supported_features: 2 });
  add(`camera.${key}_sd_stream`, "streaming", key, { friendly_name: name, supported_features: 2 });
  add(`switch.${key}_privacy`, privacy ? "on" : "off", key);
  for (const d of ["left", "right", "up", "down"]) add(`button.${key}_move_${d}`, "unknown", key);
}
// Someone walks through the living room: its motion badge shows.
add("binary_sensor.living_room_motion", "on", "living_room", { device_class: "motion" });
// Detection notifications: muted for the living room (its bell struck through), on for the kids' room.
add("input_boolean.living_room_notifications", "off", "living_room");
add("input_boolean.kids_room_notifications", "on", "kids_room");
// A baby camera (Tapo C840): the baby crying, its night light on (translation keys, as Tapo Cameras gives them).
add("camera.nursery", "streaming", "nursery", { friendly_name: "Nursery", supported_features: 2 });
add("binary_sensor.nursery_baby_cry", "on", "nursery", { device_class: "sound" });
add("light.nursery_night_light", "on", "nursery", { brightness: 128 });
entities["binary_sensor.nursery_baby_cry"].translation_key = "baby_cry";
entities["light.nursery_night_light"].translation_key = "night_light";
add("camera.terrace", "streaming", "terrace", { friendly_name: "Terrace", supported_features: 2 });
// A camera with an optical zoom (Reolink): its number, its pan & tilt buttons and its preset positions.
add("camera.driveway", "streaming", "driveway", { friendly_name: "Driveway", supported_features: 2 });
add("number.driveway_zoom", "12", "driveway", { min: 0, max: 32, step: 1 });
add("select.driveway_ptz_preset", "Gate", "driveway", { options: ["Gate", "Garage"] });
for (const d of ["left", "right", "up", "down", "stop"]) add(`button.driveway_ptz_${d}`, "unknown", "driveway");
// A dual lens camera (Reolink): a child device per lens, the lamp on the camera's own.
const devices = { yard: { id: "yard", name: "Front yard" } };
for (const [n, key, name] of [[0, "wide", "Wide lens"], [1, "telephoto", "Telephoto lens"]]) {
  const id = `yard_${key}`;
  devices[id] = { id, name, parent_device_id: "yard", identifiers: [["reolink", `yard_lens${n}`]] };
  add(`camera.${id}_lens`, "streaming", id, { friendly_name: name, supported_features: 2 });
}
for (const d of ["left", "right", "up", "down", "stop"]) add(`button.yard_telephoto_ptz_${d}`, "unknown", "yard_telephoto");
add("number.yard_telephoto_zoom", "12", "yard_telephoto", { min: 0, max: 32, step: 1 });
add("light.yard_floodlight", "off", "yard");
add("switch.terrace_camera_plug", "on", "plug");
add("input_select.camera_quality", "HD", null, { options: ["HD", "SD"] });

// The places of the illustrated header (`scene`), each in its motion: one GIF per place, the header alone
for (const id of ["binary_sensor.scene_motion", "binary_sensor.scene_baby_cry"]) states[id] = { entity_id: id, state: "on", attributes: {} };
// Whether the live view of a camera is allowed (live_permission)
for (const [id, state] of [["binary_sensor.live_allowed", "on"], ["binary_sensor.live_denied", "off"]]) states[id] = { entity_id: id, state, attributes: {} };
const SCENES = [
  ["scene-outdoor", "Front gate"],
  ["scene-indoor", "Office"],
  ["scene-living_room", "Living room"],
  ["scene-bedroom", "Bedroom"],
  ["scene-nursery", "Nursery"],
  ["scene-garden", "Garden"],
  ["scene-loggia", "Loggia"],
  ["scene-garage", "Driveway"],
  ["scene-kitchen", "Kitchen"],
  ["scene-dining_room", "Dining room"],
  ["scene-kids_room", "Kids' room"],
  ["scene-teen_room", "Teenager's room"],
  ["scene-guest_room", "Guest room"],
  ["scene-office", "Office"],
  ["scene-hallway", "Hallway"],
  ["scene-entryway", "Entrance"],
  ["scene-laundry", "Laundry room"],
  ["scene-game_room", "Games room"],
  ["scene-home_cinema", "Home cinema"],
  ["scene-gym", "Gym"],
  ["scene-workshop", "Workshop"],
  ["scene-cellar", "Cellar"],
  ["scene-attic", "Attic"],
  ["scene-veranda", "Conservatory"],
  ["scene-terrace", "Terrace"],
  ["scene-pool", "Pool"],
  ["scene-neutral", "Camera"],
  ["scene-mixed", "Cameras"],
].map(([file, title]) => ({
  file,
  lang: "en",
  width: 460,
  headOnly: true,
  config: {
    title,
    scene: file.slice(6),
    show_badges: false,
    cameras: [
      { camera: "camera.nursery", name: title, privacy: false, ...(file === "scene-nursery" ? { sound: "binary_sensor.scene_baby_cry" } : { sound: false, motion: "binary_sensor.scene_motion" }) },
      { camera: "camera.terrace", name: "Terrace", privacy: false },
    ],
  },
}));

// Frigate: the same rooms seen by Frigate (their privacy switch from the Tapo cameras of the same name), its
// detection and recording switches, and a morning of events at a fixed time (the shots never move with the clock).
const FRIGATE_NOW = Date.UTC(2026, 10, 23, 10, 45) / 1000;
for (const [key, name] of [["living_room", "Living room"], ["kids_room", "Kids' room"], ["office", "Office"]]) {
  states[`camera.${key}`] = { entity_id: `camera.${key}`, state: "streaming", attributes: { friendly_name: name, supported_features: 2, camera_name: key, client_id: "frigate" } };
  entities[`camera.${key}`] = { entity_id: `camera.${key}`, device_id: `frigate_${key}`, platform: "frigate" };
  add(`switch.${key}_detect`, "on", `frigate_${key}`);
  add(`switch.${key}_recordings`, key === "office" ? "off" : "on", `frigate_${key}`);
}
add("binary_sensor.living_room_person_occupancy", "on", "frigate_living_room", { device_class: "occupancy" });
const FRIGATE_EVENTS = [
  ["e1", "living_room", "person", 4 * 60, 18, 0.92],
  ["e2", "living_room", "cat", 47 * 60, 6, 0.81],
  ["e3", "kids_room", "person", 80 * 60, 42, 0.95],
  ["e4", "living_room", "person", 2.1 * 3600, 31, 0.88],
  ["e5", "office", "person", 2.6 * 3600, 72, 0.9],
  ["e6", "kids_room", "cat", 3.6 * 3600, 9, 0.77],
].map(([id, camera, label, ago, len, score]) => ({
  id, camera, label, start_time: FRIGATE_NOW - ago, end_time: FRIGATE_NOW - ago + len, has_clip: true, data: { top_score: score },
}));
const frigateConfig = {
  cameras: [
    { camera: "camera.living_room", name: "Living room", controls_from: "camera.living_room_hd_stream" },
    { camera: "camera.kids_room", name: "Kids' room", short_name: "Kids", controls_from: "camera.kids_room_hd_stream" },
    { camera: "camera.office", name: "Office", controls_from: "camera.office_hd_stream" },
    { camera: "camera.bedroom_parents_hd_stream", name: "Parents' bedroom", short_name: "Parents" },
  ],
};
// The Frigate integration's WebSocket commands, and Home Assistant's signed paths (a thumbnail: the room's scene)
const frigateMock = `
window.frigateWS = (events) => async (msg) => {
  if (msg.type === "frigate/events/get") return events.filter((e) => msg.cameras.includes(e.camera) && (!msg.after || e.start_time >= msg.after) && (!msg.before || e.start_time < msg.before));
  if (msg.type === "auth/sign_path") {
    const m = /thumbnail\\/(e\\d)/.exec(msg.path);
    const ev = m && events.find((e) => e.id === m[1]);
    return { path: ev ? window.snapshot("camera." + ev.camera).replace(/#snap$/, "") : msg.path + "?authSig=mock" };
  }
  if (msg.type === "home_camera/discover") return { cameras: [] };
  return [];
};`;

const config = {
  quality_entity: "input_select.camera_quality",
  cameras: [
    ...CAMS.map(([key, name, short]) => ({
      camera: `camera.${key}_hd_stream`,
      name,
      short_name: short,
      ...(key === "living_room" ? { notify: "input_boolean.living_room_notifications" } : {}),
    })),
    { camera: "camera.terrace", name: "Terrace", power: "switch.terrace_camera_plug" },
  ],
};

// Battery cameras of the mini card (#127): their pictures as image entities, taken this many minutes ago (and the
// scene each one shows); the capture action does nothing here.
const SNAPS = { "image.terrace_last_motion": [4, "camera.terrace"], "image.office_capture": [190, "camera.office"] };
const snapConfig = {
  snapshot_max_age: 60,
  cameras: [
    { camera: "camera.terrace", name: "Terrace", snapshot: ["image.terrace_last_motion"], capture_action: { action: "ezviz_cloud.capture_picture" } },
    { camera: "camera.office_hd_stream", name: "Office", short_name: "Office", snapshot: ["image.office_capture"], capture_action: { action: "ezviz_cloud.capture_picture" } },
  ],
};

// All in English, card 460 px wide. The mouse rests on a tile (its buttons only show on hover).
// Every shot comes as a light / dark pair of the exact same state: only the theme changes.
const SHOTS = [
  { file: "card", theme: "light", lang: "en", hover: 0 },
  { file: "card-dark", theme: "dark", lang: "en", hover: 0 },
  // The pan & tilt arrows open on the first camera.
  { file: "card-ptz", theme: "light", lang: "en", ptz: true },
  { file: "card-ptz-dark", theme: "dark", lang: "en", ptz: true },
  // The optical zoom's bar beside the arrows: a camera that tells its zoom (a number), wide enough for the slider.
  { file: "card-optical-zoom", theme: "light", lang: "en", ptz: true, config: { cameras: ["camera.driveway"] } },
  { file: "card-optical-zoom-dark", theme: "dark", lang: "en", ptz: true, config: { cameras: ["camera.driveway"] } },
  // A dual lens camera: the telephoto lens' picture over the wide one, then folded.
  { file: "card-dual-lens", theme: "light", lang: "en", config: { cameras: ["camera.yard_wide_lens"] } },
  { file: "card-dual-lens-dark", theme: "dark", lang: "en", config: { cameras: ["camera.yard_wide_lens"] } },
  { file: "card-dual-lens-folded", theme: "light", lang: "en", fold: true, config: { cameras: ["camera.yard_wide_lens"] } },
  { file: "card-dual-lens-folded-dark", theme: "dark", lang: "en", fold: true, config: { cameras: ["camera.yard_wide_lens"] } },
  // Two-way audio: the talk button held, the camera heard.
  { file: "card-talk", theme: "light", lang: "en", talk: true, config: { cameras: ["camera.driveway"] } },
  { file: "card-talk-dark", theme: "dark", lang: "en", talk: true, config: { cameras: ["camera.driveway"] } },
  // A single camera: its name as the title, its notifications bell and privacy toggle on the right.
  { file: "card-single", theme: "light", lang: "en", config: { cameras: [{ camera: "camera.kids_room_hd_stream", name: "Kids' room", notify: "input_boolean.kids_room_notifications" }] } },
  { file: "card-single-dark", theme: "dark", lang: "en", config: { cameras: [{ camera: "camera.kids_room_hd_stream", name: "Kids' room", notify: "input_boolean.kids_room_notifications" }] } },
  ...["light", "dark"].map((theme) => ({ file: `card-permission${theme === "dark" ? "-dark" : ""}`, theme, lang: "en", config: { cameras: [{ camera: "camera.driveway", live_permission: "binary_sensor.live_allowed" }, { camera: "camera.nursery", live_permission: "binary_sensor.live_denied" }] } })),
  { file: "card-baby", theme: "light", lang: "en", config: { cameras: ["camera.nursery"] } },
  { file: "card-baby-dark", theme: "dark", lang: "en", config: { cameras: ["camera.nursery"] } },
  // Every camera hidden.
  { file: "card-hidden", theme: "dark", lang: "en", hidden: true },
  { file: "card-hidden-light", theme: "light", lang: "en", hidden: true },
  // The mini card: a snapshot of each camera (the parents' one hidden), its detail button top right.
  { file: "card-mini", theme: "light", lang: "en", mini: true, width: 300 },
  { file: "card-mini-dark", theme: "dark", lang: "en", mini: true, width: 300 },
  // The mini card on battery cameras (#127): each thumbnail shows its newest picture, with its source and age (the
  // office's capture is old, in amber) and a capture button.
  { file: "card-mini-snapshot", theme: "light", lang: "en", mini: true, width: 380, config: snapConfig, snaps: SNAPS },
  { file: "card-mini-snapshot-dark", theme: "dark", lang: "en", mini: true, width: 380, config: snapConfig, snaps: SNAPS },
  // Its live player (zoom: false), open on the terrace: the name, Live and its time, the stream, its buttons.
  // A picture enlarged (#193): no stream
  { file: "card-mini-picture", theme: "light", lang: "en", mini: true, width: 380, config: { ...snapConfig, tap: "snapshot" }, snaps: SNAPS, picture: 0 },
  { file: "card-mini-picture-dark", theme: "dark", lang: "en", mini: true, width: 380, config: { ...snapConfig, tap: "snapshot" }, snaps: SNAPS, picture: 0 },
  { file: "card-mini-player", theme: "light", lang: "en", mini: true, width: 380, config: { ...snapConfig, zoom: false }, snaps: SNAPS, player: 0 },
  { file: "card-mini-player-dark", theme: "dark", lang: "en", mini: true, width: 380, config: { ...snapConfig, zoom: false }, snaps: SNAPS, player: 0 },
  // Fullscreen on the first camera, with its pan & tilt arrows: a 1280 x 720 screen in the frame.
  { file: "card-zoom", theme: "light", lang: "en", zoom: 0 },
  { file: "card-zoom-dark", theme: "dark", lang: "en", zoom: 0 },
  { file: "card-fullscreen", theme: "dark", lang: "en", fullscreen: 0, width: 1280 },
  { file: "card-fullscreen-light", theme: "light", lang: "en", fullscreen: 0, width: 1280 },
  // Frigate: the Frigate cameras with their detection and recording switches (and Open in Frigate on the hovered
  // tile), today's events folded under the grid, then unfolded.
  { file: "card-frigate", theme: "light", lang: "en", hover: 0, config: frigateConfig, frigate: true },
  { file: "card-frigate-dark", theme: "dark", lang: "en", hover: 0, config: frigateConfig, frigate: true },
  { file: "card-frigate-events", theme: "light", lang: "en", config: frigateConfig, frigate: true, events: true },
  { file: "card-frigate-events-dark", theme: "dark", lang: "en", config: frigateConfig, frigate: true, events: true },
];

// Mount the card for one shot on a fresh page and return it (shared by the stills and the GIF).
async function openCard(browser, s) {
  const width = s.width || 460;
  // The fullscreen shot stays at 1.5x: a 1280 px screen needs no more to be sharp in the README.
  const page = await browser.newPage({ deviceScaleFactor: s.fullscreen !== undefined ? 1.5 : 2, viewport: { width: Math.max(1000, width + 32), height: 2000 }, ...(s.frigate ? { timezoneId: "UTC" } : {}) });
  page.on("pageerror", (err) => console.error(`pageerror (${s.file}): ${err.message}`));
  page.on("console", (msg) => msg.type() === "error" && console.error(`console (${s.file}): ${msg.text()}`));
  // A frozen clock, installed and paused before the content so no timer escapes it, holds every tile in
  // its loading state: the stand-in's setTimeout("load") never fires, so the hc-spin spinner keeps
  // running. install() alone only fakes the clock, which keeps ticking in real time: the timer fired and
  // the tiles loaded before the first frame. CSS animations run on the document timeline, not this clock.
  if (s.frigate) await page.clock.setFixedTime(FRIGATE_NOW * 1000);
  if (s.freezeClock) {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
  }
  await page.setContent(pageHtml(s.theme, width));
  await page.addScriptTag({ content: haElements });
  if (s.frigate) await page.addScriptTag({ content: frigateMock });
  if (s.talk) await page.addScriptTag({ content: talkMock });
  await page.addScriptTag({ content: cardJs });
  const shotStates = s.hidden
    ? Object.fromEntries(Object.entries(states).map(([k, v]) => [k, k.endsWith("_privacy") ? { ...v, state: "on" } : k.endsWith("_plug") ? { ...v, state: "off" } : v]))
    : states;
  await page.evaluate(({ config, hass, type, events, snaps, talk }) => {
    // Snapshots for the mini card's thumbnails.
    window.withSnapshots(hass.states);
    // Pictures of battery cameras: image entities whose state is when they were taken
    for (const [id, [minutes, scene]] of Object.entries(snaps || {})) {
      hass.states[id] = { entity_id: id, state: new Date(Date.now() - minutes * 60000).toISOString(), attributes: { entity_picture: window.snapshot(scene) } };
    }
    const el = document.createElement(type);
    el.setConfig({ type: `custom:${type}`, ...config });
    el.hass = {
      ...hass,
      panels: { cameras: {} },
      callService: async () => {},
      ...(talk ? { callWS: async () => ({ frontend_stream_types: ["web_rtc"], two_way_audio: true }) } : {}),
      ...(events ? { callWS: window.frigateWS(events), hassUrl: (p) => p, panels: { cameras: {}, "ccab4aaf_frigate-proxy": {} } } : {}),
    };
    document.getElementById("root").appendChild(el);
  }, { talk: !!s.talk, snaps: s.snaps || null, events: s.frigate ? FRIGATE_EVENTS : null, config: s.config || config, type: s.mini ? "home-camera-mini-card" : "home-camera-card", hass: { states: shotStates, entities, devices, language: s.lang, locale: { language: s.lang }, themes: { darkMode: s.theme === "dark" } } });
  return page;
}

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so an anti-aliased edge depended on the frames drawn before (CI timing) and the
// same capture came out with different pixels from one run to the next.
const browser = await chromium.launch({
  args: ["--disable-partial-raster"],
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
});
// A fresh page per shot: re-running the scripts in the same realm would redeclare their globals.
for (const s of SHOTS.filter(mine)) {
  const width = s.width || 460;
  const page = await openCard(browser, s);
  await page.waitForTimeout(100);
  const tile = (i) => page.locator("home-camera-card .tile").nth(i);
  if (s.talk) {
    await tile(0).locator(".btn.talk").hover();
    await page.mouse.down();
  }
  if (s.fold) await tile(0).locator(".lfold").click();
  if (s.ptz) await tile(0).locator(".btn.ptz").click();
  // Frigate: the events arrive (WebSocket mock), then the list is unfolded
  if (s.frigate) await page.waitForTimeout(300);
  if (s.events) await page.locator("home-camera-card .events [data-ev=toggle]").first().click();
  if (s.hover !== undefined) await tile(s.hover).hover();
  // Zoomed in on a point of the image (a double tap there)
  if (s.zoom !== undefined) {
    const b = await tile(s.zoom).boundingBox();
    await page.mouse.dblclick(b.x + b.width * 0.6, b.y + b.height * 0.55);
    await page.waitForTimeout(300);
  }
  if (s.picture !== undefined) {
    await page.evaluate((i) => document.querySelector("home-camera-mini-card").shadowRoot.querySelectorAll(".thumb")[i].click(), s.picture);
    await page.waitForTimeout(200);
  }
  // The mini card's live player (#127), open on a camera: its first frame in, its clock held at 0:00
  if (s.player !== undefined) {
    await page.evaluate((i) => {
      const el = document.querySelector("home-camera-mini-card");
      el.shadowRoot.querySelectorAll(".thumb")[i].click();
      el._pop.stream.dispatchEvent(new Event("load", { bubbles: true, composed: true }));
      clearInterval(el._pop.tick);
    }, s.player);
  }
  // The card's own fullscreen (what a headless browser can show): same look as the browser's.
  if (s.fullscreen !== undefined) {
    await page.evaluate(() => document.getElementById("root").classList.add("screen"));
    await page.evaluate((i) => {
      const el = document.querySelector("home-camera-card");
      el._setPseudo(el.shadowRoot.querySelectorAll(".tile")[i], true);
    }, s.fullscreen);
    await tile(s.fullscreen).hover();
  }
  await page.waitForTimeout(400);
  // The card (or the screen) and the 16 px frame of theme background around it.
  const box = await page.locator("#root").boundingBox();
  const png = await page.screenshot({
    clip: { x: 0, y: 0, width: width + 32, height: Math.ceil(box.height) + 32 },
    animations: "disabled",
  });
  save(`${s.file}.png`, png);
  await page.close();
}

// The Cameras sidebar panel, 1100 x 760, as an administrator (both tabs) sees it: the illustrated top bar, the tabs
// under it, the filter and tiles, then the wall. A stand-in menu button draws the sidebar toggle.
const HEADER = { light: { bg: "#03a9f4", text: "#ffffff" }, dark: { bg: "#101e24", text: "#e1e1e1" } };
// A media folder per day, a file and its picture per recording: a door, someone passing by… (drawn, no video)
const recordingsMock = `window.recordingsWS = async (msg) => {
  if (msg.type === "home_camera/discover") return { cameras: [] };
  if (msg.type === "frontend/get_user_data") return { value: [{ id: "x", day: "2026-01-01", start: 0, end: 30 }] };
  if (msg.type === "media_source/resolve_media") return { url: window.snapshot("camera." + msg.media_content_id.split("/")[5]) };
  const root = msg.media_content_id.split("/").slice(0, 6).join("/");
  if (msg.media_content_id === root) {
    const day = (i) => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    return { children: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ title: day(i), media_content_id: root + "/" + day(i), can_expand: true, can_play: false, media_class: "directory" })) };
  }
  const at = (s) => new Date(s * 1000).toISOString().slice(11, 19).replaceAll(":", "-");
  const base = [[0.6, 40], [6.7, 35], [7.2, 62], [7.9, 240], [8.4, 90], [10.3, 620], [11.05, 45], [12.1, 300], [13.4, 66]];
  const k = ["living_room", "kids_room", "office", "terrace", "parents_bedroom"].indexOf(root.split("/")[5]);
  return { children: base.filter((_, i) => k < 1 || (i + k) % 3 || i === 8).map(([h, l], i) => [i === 8 || h === 13.4 ? 13.4 : h + k * 0.31, l * (1 + k * 0.4)]).flatMap(([h, l], i) => {
    const s = Math.round(h * 3600) + i;
    return [["mp4", "video"], ["jpg", "image"]].map(([ext, kind]) => ({ title: at(s) + "_" + at(s + l) + "." + ext, media_content_id: msg.media_content_id + "/" + at(s) + "_" + at(s + l) + "." + ext, can_expand: false, can_play: true, media_class: kind }));
  }) };
};`;
// The panel on a fresh page, at `route`; with `events`, the Frigate mock and a fixed clock in UTC.
// With `recordings`, a media folder with a week of them, and the same clock.
async function openPanel(theme, { config, route = "", events = null, phone = null, recordings = false }) {
  const page = await browser.newPage({ deviceScaleFactor: phone ? 2 : 1.5, viewport: phone ? { width: 390, height: 520 } : { width: 1100, height: 760 }, ...(events || recordings ? { timezoneId: "UTC" } : {}) });
  page.on("pageerror", (err) => console.error(`pageerror (panel ${route || "cameras"} ${theme}): ${err.message}`));
  if (events || recordings) await page.clock.setFixedTime(FRIGATE_NOW * 1000);
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    :root { ${Object.entries({ ...THEMES[theme], ...COMMON, "--app-header-background-color": HEADER[theme].bg, "--app-header-text-color": HEADER[theme].text }).map(([k, v]) => `${k}:${v};`).join("")} }
    body { margin: 0; background: var(--primary-background-color); color: var(--primary-text-color); font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; }
  </style></head><body></body></html>`);
  await page.addScriptTag({ content: haElements });
  if (events) await page.addScriptTag({ content: frigateMock });
  if (recordings) await page.addScriptTag({ content: recordingsMock });
  await page.addScriptTag({
    content: `customElements.define("ha-menu-button", class extends HTMLElement {
      connectedCallback() { this.innerHTML = '<ha-icon icon="mdi:menu" style="display:flex;padding:8px"></ha-icon>'; }
    });`,
  });
  await page.addScriptTag({ content: cardJs });
  await page.addScriptTag({ content: panelJs });
  await page.evaluate(({ config, hass, route, events, phone }) => {
    window.withSnapshots(hass.states);
    const settings = { configured: true, card: config, title: "", sidebar_title: "Cameras", default_title: "Cameras", phone_header: phone || "normal" };
    const el = document.createElement("home-camera-panel");
    el.panel = { url_path: "cameras", config: {} };
    el.route = { path: route };
    el.narrow = false;
    document.body.appendChild(el);
    el.hass = {
      ...hass,
      user: { is_admin: true },
      callService: async () => {},
      hassUrl: (p) => p,
      connection: { subscribeMessage: (cb) => { setTimeout(() => cb(settings)); return Promise.resolve(() => {}); } },
      // Settings: one camera of Home Assistant not shown yet; Events: the Frigate mock
      callWS: window.recordingsWS || (events
        ? window.frigateWS(events)
        : async (msg) =>
            msg.type === "home_camera/discover" ? { cameras: [{ camera: "camera.garage", name: "Garage", area: "Garage", sd: "camera.garage_sd" }] } : []),
    };
  }, { config, route, events, phone, hass: { states, entities, devices, language: "en", locale: { language: "en" }, themes: { darkMode: theme === "dark" } } });
  return page;
}
for (const theme of ["light", "dark"].filter(mine)) {
  const page = await openPanel(theme, { config });
  await page.waitForTimeout(500);
  await page.locator("home-camera-panel hc-camera-wall .tile").first().hover();
  await page.waitForTimeout(300);
  save(`panel${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  // The Settings tab: its header card, the cameras found, the cameras shown
  await page.mouse.move(0, 0);
  await page.locator("home-camera-panel .tab[data-tab=settings]").click();
  await page.waitForTimeout(3500);
  save(`panel-settings${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  // Every camera on the whole screen
  await page.locator("home-camera-panel .tab[data-tab=cameras]").click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.locator("home-camera-panel .tfull").click();
  await page.waitForTimeout(1000);
  save(`panel-wall${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  await page.close();
}

// On a phone, with the normal header and the tall one (Settings › Header on phones)
for (const [file, phone] of [["phone", "normal"], ["phone-tall", "tall"]])
  for (const theme of ["light", "dark"].filter(mine)) {
    const page = await openPanel(theme, { config, phone });
    await page.waitForTimeout(800);
    save(`${file}${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
    await page.close();
  }

// The Events tab of the panel, with Frigate cameras: the day's timeline by hour, the filters and the player of the
// newest event (wide), then the same on a phone (the player on top).
for (const theme of ["light", "dark"].filter(mine)) {
  const page = await openPanel(theme, { config: frigateConfig, route: "/events", events: FRIGATE_EVENTS });
  await page.waitForTimeout(1500);
  save(`panel-events${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  await page.setViewportSize({ width: 420, height: 900 });
  await page.waitForTimeout(600);
  save(`panel-events-mobile${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  await page.close();
}

// The Recordings tab (#151): the day's timeline, the player on its latest recording, the recordings side by side.
const recordingsConfig = { ...config, cameras: config.cameras.map((c) => ({ ...c, recordings: `/media/cameras/${c.camera.replace(/^camera[.]|_(hd|sd)_stream$/g, "")}` })) };
for (const theme of ["light", "dark"].filter(mine)) {
  const page = await openPanel(theme, { config: recordingsConfig, route: "/recordings", recordings: true });
  await page.setViewportSize({ width: 860, height: 860 });
  await page.waitForTimeout(1500);
  save(`panel-recordings${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  await page.locator('home-camera-panel [data-act="all"]').click();
  await page.setViewportSize({ width: 860, height: 1120 });
  await page.waitForTimeout(1000);
  save(`panel-recordings-all${theme === "dark" ? "-dark" : ""}.png`, await page.screenshot({ animations: "disabled" }));
  await page.close();
}

// A looping GIF of the card's animations. Needs ffmpeg on PATH. Every animation is paused and stepped
// frame by frame, so the GIF is identical whatever the machine's speed. The card's animations live in its
// shadow root, which document.getAnimations() does not see: they are gathered from every shadow root, or they
// would keep running in real time and each run would catch them at another point (a GIF different every time).
// The palette is computed from the frames and the dithering is ordered (Bayer), so the same frames always give
// the same GIF. With freezeClock a tile stays
// loading, so hc-spin keeps spinning; without it the stream loads and hc-live breathes on it.
async function makeGif(browser, gif, { fps = 20, seconds = 3, freezeClock = false } = {}) {
  if (!mine()) return;
  const page = await openCard(browser, { ...gif, freezeClock });
  await page.waitForTimeout(300);
  const box = await page.locator("#root").boundingBox();
  // headOnly: the header, without the images under it
  const head = gif.headOnly ? await page.locator("home-camera-card .banner").boundingBox() : null;
  const clip = head || { x: 0, y: 0, width: gif.width + 32, height: Math.ceil(box.height) + 32 };
  const dir = mkdtempSync(join(tmpdir(), "hc-frames-"));
  const frames = Math.round(fps * seconds);
  for (let i = 0; i < frames; i++) {
    const n = await page.evaluate((t) => {
      const all = [];
      const walk = (root) => {
        all.push(...root.getAnimations());
        for (const el of root.querySelectorAll("*")) if (el.shadowRoot) walk(el.shadowRoot);
      };
      walk(document);
      for (const a of all) { a.pause(); a.currentTime = t; }
      return all.length;
    }, (i * 1000) / fps);
    if (!n) throw new Error(`${gif.file}: no animation to step`);
    await page.screenshot({ path: join(dir, `f${String(i).padStart(3, "0")}.png`), clip });
  }
  await page.close();
  const out = join(dir, "out.gif");
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-framerate", String(fps), "-i", join(dir, "f%03d.png"),
    "-vf", `scale=${clip.width}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`,
    "-loop", "0", out,
  ]);
  save(`${gif.file}.gif`, out);
  rmSync(dir, { recursive: true });
}

// Each animation is rendered twice, light then dark (X-dark.gif), with the exact same setup.
// live: the breathing red live dot on a streaming camera (hc-live).
await makeGif(browser, { file: "live", theme: "light", lang: "en", hover: 0, width: 460 });
await makeGif(browser, { file: "live-dark", theme: "dark", lang: "en", hover: 0, width: 460 });
// loading: the same card with the clock frozen, so a tile never gets its first frame and the hc-spin
// spinner runs. 2.4 s loops both hc-spin (0.8 s) and the live dot's hc-live (2.4 s) seamlessly.
await makeGif(browser, { file: "loading", theme: "light", lang: "en", width: 460 }, { freezeClock: true, seconds: 2.4 });
await makeGif(browser, { file: "loading-dark", theme: "dark", lang: "en", width: 460 }, { freezeClock: true, seconds: 2.4 });
// The places of the illustrated header, in motion (someone or something framed, a baby crying). 8 s: one walk there and back.
for (const s of SCENES)
  for (const theme of ["light", "dark"]) await makeGif(browser, { ...s, theme, file: `${s.file}${theme === "dark" ? "-dark" : ""}` }, { fps: 10, seconds: 8 });
await browser.close();
