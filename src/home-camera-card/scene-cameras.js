// ---------------------------------------------------------------------------
// The pictures of the header: a camera in front, in full colour, what it sees, and the place behind
// ---------------------------------------------------------------------------
import { decorSvg } from "./scene-furniture.js";
import { dotSvg, fadedIn, mixHex, muted, nextId, pairs, pathSvg, rectSvg, seq, shadowSvg, treeSvg } from "./scene-kit.js";
import { hcCat, hcDuck, hcFox, hcHedgehog, hcMouse, hcPigeon } from "./scene-visitors.js";

export const pictureSvg = (k, x, y, w = 26, h = 20, c = "#8fcb9f") =>
  muted(k, `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="#c99a68" stroke-width="1.7" rx="1"/><path d="M${x + 2} ${y + h - 2}l${w * 0.3} -${h * 0.42}l${w * 0.2} ${h * 0.2}l${w * 0.18} -${h * 0.18}l${w * 0.24} ${h * 0.4}Z" fill="${c}"/><circle cx="${x + w * 0.72}" cy="${y + h * 0.32}" r="${h * 0.11}" fill="#ffc933"/>`, 0.45);

// The furniture of each place, and how far it moves; the garden, the gate and the garage are drawn below.
const PLACE_DECOR = {
  living_room: ["living", -4],
  bedroom: ["bedroom", -6],
  indoor: ["none", -12],
  nursery: ["nursery", -6],
  loggia: ["loggia", -6],
  kitchen: ["kitchen", -4],
  dining_room: ["dining", -6],
  kids_room: ["kids", -6],
  teen_room: ["teen", -6],
  guest_room: ["guest", -6],
  office: ["office", -4],
  hallway: ["hallway", -6],
  entryway: ["entry", -4],
  laundry: ["laundry", -4],
  game_room: ["games", -6],
  home_cinema: ["cinema", -6],
  gym: ["gym", -4],
  workshop: ["workshop", -6],
  cellar: ["cellar", -4],
  attic: ["attic", -6],
  veranda: ["veranda", 0],
  terrace: ["terrace", 0],
  pool: ["pool", 0],
};

// What stands in each place, quiet behind the camera and what it sees.
export const placeOf = (k, p) => {
  if (p === "neutral") {
    return "";
  }
  if (p in PLACE_DECOR) {
    return decorSvg(k, ...PLACE_DECOR[p], undefined, null) + (p === "living_room" ? pictureSvg(k, 300, 10) : "");
  }
  if (p === "garden") {
    return fadedIn(seq(206, 336, 13).map((x) => muted(k, pathSvg(`M${x} 80V58h3l3 -5l3 5h3V80Z`, "#ffffff") + pathSvg(`M${x - 1} 64h14M${x - 1} 73h14`, "none", "#dfe5eb", 2.4), k(0.28, 0.45))).join("") + treeSvg(312, 80, 1.5, k), 200, 236);
  }
  if (p === "outdoor") {
    return fadedIn(muted(k, [216, 322].map((x) => rectSvg(x - 4, 28, 9, 52, "#cdb48f", 0.6) + rectSvg(x - 6, 24, 13, 5, "#e3cfae", 1) + dotSvg(x + 0.5, 20, 4, "#ffe08a")).join("") + seq(8).map((i) => pathSvg(`M${230 + i * 11} 78V36l0 -4`, "none", "#3d4450", 2) + pathSvg(`M${230 + i * 11} 30l-2 4h4Z`, "#3d4450")).join("") + pathSvg("M222 42H316M222 72H316", "none", "#3d4450", 2.4), k(0.4, 0.5)), 200, 232);
  }
  return fadedIn(muted(k, pathSvg("M200 20L268 -10L336 20Z", "#8f4c3a") + pathSvg(seq(6).map((j) => `M${206 + j * 6} ${17 - j * 2.6}H${330 - j * 6}`).join(""), "none", "#6d3627", 0.8) + rectSvg(208, 18, 120, 62, "#f0e2c8") + pathSvg(seq(7).map((j) => `M208 ${26 + j * 8}H328`).join(""), "none", "#d8c49e", 0.8) + rectSvg(222, 28, 92, 52, "#d5dae1") + seq(4).map((i) => rectSvg(222, 28 + i * 13, 92, 12, "#dfe4ea", 0, 'stroke="#aab4c1" stroke-width=".8"') + seq(4).map((q) => rectSvg(227 + q * 22, 31 + i * 13, 17, 6, "#c6ced8", 0.6)).join("")).join(""), k(0.4, 0.5)), 200, 232);
};
export const babyInCot = (k, awake, crying) => {
  const cot = muted(k, rectSvg(212, 36, 6, 44, "#7fa9e6", 2) + rectSvg(306, 36, 6, 44, "#7fa9e6", 2) + rectSvg(212, 70, 100, 5, "#7fa9e6", 2) + rectSvg(218, 62, 88, 8, "#ffffff", 2), k(0.15, 0.25));
  const face = crying ? dotSvg(238, 59, 2.4, "#7a2b2b") + pathSvg("M233.4 54.4l3 1M242.6 54.4l-3 1", "none", "#5b3a26", 1.2) +
    pathSvg("M232.6 57q-1.6 2.8 0 3.6t1.4 -1.8Z", "#58c1ff") : awake ? dotSvg(235, 56, 1.1, "#5b3a26") + dotSvg(241, 56, 1.1, "#5b3a26") +
    pathSvg("M236 59.6q2 1.8 4 0", "none", "#5b3a26", 1.1) : pathSvg("M233.4 56q1.4 1.2 2.8 0M239.8 56q1.4 1.2 2.8 0M236.6 60q1.4 1 2.8 0", "none", "#5b3a26", 1.1);
  return cot + rectSvg(230, 58, 62, 12, "#8ec5f5", 5) + dotSvg(238, 56, 9, "#f3c19d") + pathSvg("M232 50q6 -7 12 0", "none", "#7a4a28", 2.6) +
    `<g class="hc-face">${face}</g>` + dotSvg(262, 59, 1.4, "#ffffff") + dotSvg(272, 63, 1.4, "#ffffff") + dotSvg(282, 60, 1.4, "#ffffff") +
    muted(k, seq(5).map((i) => rectSvg(258 + i * 11, 44, 2.4, 30, "#7fa9e6", 1)).join("") + rectSvg(212, 42, 100, 4, "#7fa9e6", 2), k(0.15, 0.25));
};
export const dogSvg = (x, k) => {
  const [c, d] = ["#b5713a", "#8a5228"];
  const l = "#d49a62";
  return shadowSvg(x, 22, k) + pathSvg(`M${x - 20} 52q-9 -4 -8 -12`, "none", c, 5) + rectSvg(x - 21, 48, 38, 17, c, 8) +
    pairs([-19, -11, 5, 11]).map(([i, a]) => rectSvg(x + a, 60, 5.5, 20, i % 2 ? c : d, 2)).join("") + dotSvg(x + 19, 43, 10.5, c) +
    rectSvg(x + 20, 43, 17, 9, c, 4.5) + dotSvg(x + 36, 45.5, 2.6, "#2b2118") + pathSvg(`M${x + 13} 34q-8 4 -5 17q7 0 9 -9Z`, d) +
    dotSvg(x + 23, 40, 1.7, "#2b2118") + rectSvg(x + 9, 50, 12, 3.4, "#e53935", 1.5) + dotSvg(x + 15, 55, 2.2, "#ffd257") +
    pathSvg(`M${x - 14} 62q14 5 26 0`, "none", l, 3) + pathSvg(`M${x + 26} 50q5 2 9 -1`, "none", "#5f3a1c", 1.2) + dotSvg(x + 22.4, 39.4, 0.6, "#ffffff") +
    [-19, -11, 5, 11].map((a) => pathSvg(`M${x + a} 80h6`, "none", "#5f3a1c", 2)).join("") + pathSvg(`M${x - 12} 51q4 -2 8 0M${x - 2} 52q4 -2 8 0`, "none", d, 1);
};
export const sideCar = () =>
  pathSvg("M222 72v-10q2 -8 14 -9l14 -14q3 -3 8 -3h26q6 0 9 4l11 13q14 2 14 10v9Z", "#1e88e5") + pathSvg("M250 52l9 -9h11v9ZM274 43h9q3 0 5 2l6 7h-20Z", "#d8effc") +
    dotSvg(242, 72, 8, "#232a34") + dotSvg(242, 72, 3.4, "#aab4c1") + dotSvg(298, 72, 8, "#232a34") + dotSvg(298, 72, 3.4, "#aab4c1") +
    pathSvg("M224 66h98", "none", "#1565b8", 1.2) + pathSvg("M272 53v20M249 55v17", "none", "#1565b8", 1) + rectSvg(263, 58, 7, 1.8, "#0f4f94", 0.9) +
    rectSvg(286, 58, 7, 1.8, "#0f4f94", 0.9) + pathSvg("M292 50l5 -1v5l-5 0Z", "#1565b8") + rectSvg(316, 58, 5, 5, "#fff3b0", 1.5) +
    rectSvg(222, 58, 4, 6, "#ff5a4d", 1) + pathSvg("M256 50l7 -6M279 50l5 -5", "none", "#ffffff", 1.3) + rectSvg(218, 70, 8, 3, "#11161d", 1) +
    rectSvg(316, 70, 8, 3, "#11161d", 1) + [242, 298].map((x) => pathSvg(seq(5).map((j) => `M${x} 72l${4.4 * Math.cos(j * 2 * Math.PI / 5)} ${4.4 * Math.sin(j * 2 * Math.PI / 5)}`).join(""), "none", "#dfe5eb", 1.3)).join("");
export const personSvg = (x, k, c = "#1e88e5", h = 52, skin = "#f0b994", hair = "#5a3a28") => {
  hair = k(hair, mixHex(hair, "#d9a066", 0.35));
  const z = h / 64;
  const d = mixHex(c, "#000000", 0.2);
  const l = mixHex(c, "#ffffff", 0.22);
  const tr = k("#33475f", "#2a3b55");
  return shadowSvg(x, 12 * z, k) + `<g transform="translate(${x} 80) scale(${z})">` + pathSvg("M-6.4 -28h12.8l-.4 24h-5l-.7 -17h-.6l-.7 17h-5Z", tr) +
    pathSvg("M-6.2 -24.6h12.4", "none", mixHex(tr, "#000000", 0.25), 1) + rectSvg(-7.4, -4.6, 7, 4.6, "#6b4630", 1.8) +
    rectSvg(0.4, -4.6, 7, 4.6, "#6b4630", 1.8) + pathSvg("M-7.4 -.8h7M.4 -.8h7", "none", "#f3ede2", 1.1) + pathSvg("M-7 -47q-4.6 .4 -5.2 5.6l-1 12.6q0 2 1.7 2t1.9 -1.9l1.3 -9.6v11.6q0 1.4 1.4 1.4h12.6q1.4 0 1.4 -1.4v-11.6l1.3 9.6q.2 1.9 1.9 1.9t1.7 -2l-1 -12.6q-.6 -5.2 -5.2 -5.6Z", c) +
    pathSvg("M-6.4 -40v13M6.4 -40v13", "none", d, 1) + pathSvg("M-3.4 -47.4q3.4 4.4 6.8 0", "none", l, 1.6) + pathSvg("M0 -43v16", "none", d, 0.8) +
    rectSvg(2.4, -39, 3.6, 3.6, l, 0.6) + dotSvg(-11.6, -26.4, 2, skin) + dotSvg(11.6, -26.4, 2, skin) + rectSvg(-2.4, -51, 4.8, 5, mixHex(skin, "#7a4a28", 0.15)) +
    dotSvg(0, -57, 7.2, skin) + dotSvg(-7, -56.6, 1.5, skin) + dotSvg(7, -56.6, 1.5, skin) + pathSvg("M-7.7 -57q-1 -9.4 7.7 -9.4t7.7 9.4q-1.4 -4.8 -5 -5.2q-5.4 1.6 -10.4 5.2Z", hair) +
    dotSvg(-2.7, -56.4, 1, "#2b2118") + dotSvg(2.7, -56.4, 1, "#2b2118") + pathSvg("M-2.4 -53.4q2.4 2 4.8 0", "none", "#8a3d32", 1) +
    pathSvg("M-4.4 -59.2h2.8M1.6 -59.2h2.8", "none", hair, 0.8) + "</g>";
};

// What the detection frames.
export const framed = (x1, y1, x2, y2) => {
  const l = 9;
  return `<path class="hc-frame" d="M${x1} ${y1 + l}V${y1}H${x1 + l}M${x2 - l} ${y1}H${x2}V${y1 + l}M${x2} ${y2 - l}V${y2}H${x2 - l}M${x1 + l} ${y2}H${x1}V${y2 - l}"/>`;
};

// Greyed or not, filming or not, the body's colour and its outline's.
export const cameraShell = (k, st) =>
  [st === "offline", st === "live" || st === "motion", st === "offline" ? k("#d3d8df", "#7d8694") : k("#ffffff", "#dfe4ec"), k("#8d98a6", "#5b6778")];

// The recording light.
export const recLight = (x, y, r, on) =>
  `<g class="hc-led">${on ? `${dotSvg(x, y, r * 1.9, "#ff3b30", 'opacity=".25"')}<circle class="hc-rec" cx="${x}" cy="${y}" r="${r}"/>${dotSvg(x - r * 0.3, y - r * 0.3, r * 0.3, "#ffd0cc")}` : ""}</g>`;

// The indoor camera, a ball on its foot, its eye panning.
export const globeCamera = (x, y, k, st) => {
  const [dead, on, w, e] = cameraShell(k, st);
  const d = mixHex(w, "#5b6778", 0.2);
  let o = pathSvg(`M${x + 20} 78q22 2 40 -1t30 2`, "none", mixHex(e, "#000000", 0.2), 1.8) + `<ellipse cx="${x}" cy="80.5" rx="27" ry="2.6" fill="#000" opacity=".18"/>` +
    pathSvg(`M${x - 13} ${y + 20}h26l5 ${80 - y - 24}h-36Z`, d, e, 1.2) + pathSvg(`M${x - 9} ${y + 24}l-2 ${80 - y - 30}`, "none", "#ffffff", 1.6, 'opacity=".7"') +
    rectSvg(x - 22, 74.4, 44, 5.6, mixHex(w, "#5b6778", 0.12), 2.6, `stroke="${e}" stroke-width="1"`) + seq(4).map((j) => rectSvg(x - 6 + j * 4, 66, 2, 5, mixHex(w, "#5b6778", 0.45), 1)).join("");
  const i = nextId();
  o += `<radialGradient id="${i}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="${w}"/><stop offset="1" stop-color="${mixHex(w, "#5b6778", 0.32)}"/></radialGradient><circle class="hc-body" cx="${x}" cy="${y}" r="25" style="fill:url(#${i})"/>` +
    pathSvg(`M${x + 9} ${y - 23}q12 23 0 46`, "none", mixHex(w, "#5b6778", 0.3), 1);
  if (st === "privacy") {
    o += `<circle class="hc-lens shut" cx="${x - 6}" cy="${y + 1}" r="16.5"/>` + pathSvg(`M${x - 19} ${y + 1}h26`, "none", "#5b6778", 2.4) +
      pathSvg(`M${x - 16} ${y - 6}h20M${x - 16} ${y + 8}h20`, "none", "#c9d0d8", 1.2);
  } else {
    o += `<circle class="hc-lens" cx="${x - 6}" cy="${y + 1}" r="17"/>` + seq(10).map((j) => dotSvg(x - 6 + 14 * Math.cos(j * Math.PI / 5), y + 1 + 14 * Math.sin(j * Math.PI / 5), 1.2, dead ? "#4a5563" : "#8a3a45")).join("") +
      '<g class="hc-eye">' + dotSvg(x - 7, y + 1.5, 11, dead ? "#5b6778" : "#1f5fae") + dotSvg(x - 7, y + 1.5, 8, dead ? "#6b7788" : "#3b8fe6") +
      dotSvg(x - 7, y + 1.5, 5, "#0b1a30") + dotSvg(x - 11, y - 3, 3, "#ffffff") + dotSvg(x - 3.4, y + 5, 1.2, "#bfe2ff") +
      "</g>";
  }
  return o + recLight(x + 14, y - 13, 3.2, on) + [[0, 0], [3, -1], [1, 3], [4, 2], [0, 6], [3, 5]].map(([a, b_]) => dotSvg(x + 16 + a, y + 6 + b_, 0.8, mixHex(w, "#5b6778", 0.6))).join("");
};
export const screwSvg = (x, y, r = 1.5) =>
  dotSvg(x, y, r, "#dfe5eb", 'stroke="#7a8594" stroke-width=".5"') + pathSvg(`M${x - r * 0.6} ${y - r * 0.6}l${r * 1.2} ${r * 1.2}`, "none", "#5b6778", 0.5);

// The outdoor camera, large, on its bracket.
export const bulletCamera = (x, y, k, st) => {
  const [dead, on, w, e] = cameraShell(k, st);
  const d = mixHex(w, "#5b6778", 0.22);
  const q = dead ? "#5b6778" : "#2f7fd6";
  let o = rectSvg(x + 40, -40, 34, 45, e, 2) + screwSvg(x + 45, 2.5, 1.2) + screwSvg(x + 69, 2.5, 1.2) + rectSvg(x + 53, 4, 8, 15, e, 1.5) +
    dotSvg(x + 57, 19, 6.4, e) + dotSvg(x + 57, 19, 3, mixHex(e, "#ffffff", 0.4)) + pathSvg(`M${x + 72} 4q14 2 12 16t-12 16`, "none", mixHex(e, "#000000", 0.2), 2);
  o += `<g transform="translate(${x} ${y}) rotate(-24)"><g class="hc-head"><rect class="hc-body" x="6" y="-14" width="66" height="27" rx="7"/>` +
    rectSvg(6, 3, 66, 10, d, 5, 'opacity=".55"') + pathSvg("M30 -14v27M60 -14v27", "none", mixHex(w, "#5b6778", 0.35), 0.9) +
    rectSvg(66, -8, 5, 15, mixHex(w, "#5b6778", 0.3), 2);
  o += pathSvg("M-7 -18h72q5 0 6 5.4h-79Z", w, e, 1.1) + pathSvg("M-5 -14.4h75", "none", mixHex(w, "#5b6778", 0.28), 1.2) +
    rectSvg(-5, -13.4, 20, 26, "#232a34", 5) + rectSvg(12, -13.4, 3, 26, "#39424e", 1);
  if (st === "privacy") {
    o += '<rect class="hc-lens shut" x="-4" y="-12.4" width="17" height="24" rx="4"/>' + pathSvg("M-1 -.5h11", "none", "#5b6778", 2) +
      pathSvg("M-1 -7h11M-1 6h11", "none", "#c9d0d8", 1);
  } else {
    o += '<circle class="hc-lens" cx="4.5" cy="-.5" r="9.4"/>' + seq(8).map((j) => dotSvg(4.5 + 7.4 * Math.cos(j * Math.PI / 4), -0.5 + 7.4 * Math.sin(j * Math.PI / 4), 1, dead ? "#4a5563" : "#7d2f3a")).join("") +
      dotSvg(4.5, -0.5, 5, q) + dotSvg(4.5, -0.5, 2.5, "#0b1a30") + dotSvg(2.8, -2.4, 1.6, "#ffffff") + dotSvg(6, 1.4, 0.7, "#bfe2ff");
  }
  return `${o + recLight(24, -2, 3.4, on) + pathSvg("M36 -5h16M36 -1.6h11", "none", mixHex(w, "#5b6778", 0.45), 1.2) + screwSvg(56, -6, 1.1) + screwSvg(56, 8, 1.1)}</g></g>`;
};

// Shut by privacy, or no signal.
export const stateMark = (k, st, x, y) => {
  let o = "";
  if (st === "privacy") {
    o = dotSvg(0, 0, 19, k("#ffffff", "#39415a"), `stroke="${k("#8d98a6", "#8592a5")}" stroke-width="1.5"`) + pathSvg("M-11 -3q11 11 22 0M-7 2l-3 4.500M0 4v5M7 2l3 4.500", "none", k("#515c6b", "#c3ccda"), 2.8);
  }
  return `<g class="hc-shut" transform="translate(${x} ${y})">${o}</g><g class="hc-nosig" transform="translate(${x} ${y})">` +
    (st === "offline" ? `<circle r="17" fill="${k("#ffffff", "#39415a")}"/><path d="M-7 -7l14 14M7 -7l-14 14"/>` : "") +
    "</g>";
};

// Who is seen in each place: what is drawn (`up`: something moves), how far right, what the detection frames. `still`: there
// without a motion too (a pet at home, the parked car).
const walker = (c, h = 54, hair = undefined) => ({ draw: (k) => personSvg(262, k, c, h, undefined, hair), frame: [238, 74 - h, 286, 78] });
const DOG = { draw: (k) => dogSvg(256, k), dx: 22, frame: [218, 26, 300, 79], still: true };
const CAT = { draw: (_k, up) => hcCat(258, 80, 1.75, up), frame: [224, 32, 292, 80], still: true };
const VISITORS = {
  indoor: DOG,
  bedroom: CAT,
  garage: { draw: () => sideCar(), dx: 6, frame: [214, 28, 326, 79], still: true },
  garden: { draw: () => hcFox(262, 80, 1.6), dx: 20, frame: [222, 34, 306, 80] },
  loggia: { draw: () => hcPigeon(262, 80, 1.7), frame: [230, 36, 298, 80] },
  kitchen: DOG,
  dining_room: CAT,
  kids_room: walker("#e2574c", 42, "#a9713a"),
  teen_room: walker("#7f77dd", 52),
  guest_room: CAT,
  office: walker("#1e88e5"),
  hallway: walker("#2f9e6e"),
  laundry: CAT,
  game_room: walker("#c2447a"),
  home_cinema: DOG,
  gym: walker("#12a594"),
  workshop: walker("#d9822b"),
  cellar: { draw: () => hcMouse(266, 80, 1.7), frame: [226, 46, 304, 80] },
  attic: CAT,
  veranda: CAT,
  terrace: { draw: () => hcHedgehog(262, 80, 1.7), frame: [228, 42, 298, 80] },
  pool: { draw: () => hcDuck(262, 80, 1.7), frame: [230, 36, 298, 80] },
};
const PASSER_BY = walker("#ef6c1a");
// The places filmed by the outdoor camera; the ball on its foot everywhere else.
const OUTSIDE = ["outdoor", "garden", "loggia", "garage", "terrace", "pool"];

// A place and its camera: its field of view, who is there, its state.
// What the state changes keeps a slot of its own (.hc-cone, .hc-subject…), empty when there is nothing to show.
export const cameraScene = (k, p, st, heard) => {
  const inside = !OUTSIDE.includes(p);
  const on = st === "live" || st === "motion";
  const moves = st === "motion";
  const [lx, ly] = inside ? [346, 36] : [337, 39];
  const c = moves ? "#ffb300" : "#3b9bff";
  const i = nextId();
  let o = placeOf(k, p) + '<g class="hc-cone">' + (on ? `<linearGradient id="${i}" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset=".6" stop-color="${c}" stop-opacity=".38"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient><path class="hc-fov" d="M${lx} ${ly}L206 ${ly - 22}V80H${lx - 22}Z" fill="url(#${i})"/>` : "") +
    "</g>";
  const cry = p === "nursery" && moves && heard === "baby_cry";
  const v = p === "nursery" ? { draw: () => babyInCot(k, moves, cry), dx: 18, frame: [218, 38, 304, 80], still: true } : (VISITORS[p] ?? PASSER_BY);
  o += `<g transform="translate(${v.dx ?? 27} 0)"><g class="hc-subject${moves && p !== "nursery" ? " hc-walker" : ""}">${v.still || moves ? v.draw(k, moves) : ""}${moves && !cry ? framed(...v.frame) : ""}${cry ? `<g class="hc-cry">${pathSvg("M224 44q-6 -6 -4 -14M252 44q6 -6 4 -14M216 46q-8 -9 -5 -20M260 46q8 -9 5 -20", "none", "#ff8a00", 2.8)}</g>` : ""}</g></g>`;
  return o + (inside ? globeCamera(360, 34, k, st) : bulletCamera(338, 38, k, st)) + stateMark(k, st, 298, 40);
};
export const shelfSvg = (k, x, w) => {
  const m = muted;
  return m(k, rectSvg(x, 73, w, 3, "#c99a68", 1) + rectSvg(x + 4, 76, w - 8, 4, "#a57a4e") + seq(9).map((i) => rectSvg(x + 8 + i * 4.2, 76, 3, 4, ["#e5484d", "#2f80ed", "#f5a623", "#43a047", "#7f77dd"][i % 5], 0.3)).join(""), k(0.25, 0.35));
};
export const plantSvg = (k, x, m = 0.42, z = 1) =>
  muted(k, `<g transform="translate(${x} 80) scale(${z})"><path d="M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10" fill="#4aa564"/><path d="M0 -10Q-5 -18 -9 -25M0 -10Q5 -17 10 -24M0 -10Q0 -22 1 -31" stroke="#2f8048" stroke-width=".8" fill="none"/><path d="M-7 -11H7L5 0H-5Z" fill="#d0744a"/><rect x="-8" y="-13" width="16" height="3.2" rx="1" fill="#e08a5e"/><path d="M-5.6 -6H5.6" stroke="#a8532f" stroke-width=".8"/></g>`, m);

// The monitoring desk, for cameras in several places.
export const deskScene = (k, st, heard) => {
  let x, y, over;
  const f = "#1b222c";
  const alert = st !== "motion" ? -1 : heard === "baby_cry" ? 2 : 1;
  let o = decorSvg(k, "office", -14, k(0.62, 0.68), [320, 38, 100, 44]) + shelfSvg(k, 222, 196) + plantSvg(k, 440) +
    '<ellipse cx="297" cy="74" rx="30" ry="2.4" fill="#000" opacity=".22"/>' + rectSvg(288, 64, 18, 10, "#39424e") + rectSvg(274, 72, 46, 3, "#4a5563", 1.5) +
    rectSvg(228, 2, 138, 66, f, 5) + muted(k, rectSvg(376, 56, 34, 17, "#39424e", 2), 0.1) + pairs(["#2e9e44", "#2e9e44", "#ffb300"]).map(([j, c]) => dotSvg(382 + j * 5, 61, 1.3, c)).join("") +
    pathSvg("M381 67h24", "none", "#66718c", 1.4);
  const imgs = [["#f3dcb8", rectSvg(1, 22, 60, 5, "#c99a68") + rectSvg(5, 3, 11, 8, "#ffffff", 0.6, 'stroke="#a57a4e" stroke-width=".8"') + pathSvg("M53 22v-13", "none", "#7a5438", 1) + pathSvg("M48 10l2 -6h6l2 6Z", "#ffd166") + rectSvg(14, 11, 30, 9, "#d98a4e", 3) + rectSvg(10, 15, 38, 8, "#c1763e", 3) + pathSvg("M29 12v9", "none", "#96582b", 0.8)], ["#9fd0f5", dotSvg(52, 7, 3, "#ffc62e") + pathSvg("M0 18q18 -8 34 -2t28 -2v13h-62Z", "#a9d58f") + seq(4).map((j) => rectSvg(20 + j * 5, 13, 2, 8, "#ffffff")).join("") + rectSvg(18, 15, 20, 1.4, "#ffffff") + rectSvg(0, 20, 62, 7, "#69b84a") + dotSvg(12, 13, 6, "#4f9c45") + rectSvg(11, 15, 2, 8, "#7a5a40") + (alert === 1 ? `<g class="hc-inscreen"><g transform="translate(38 4)">${dotSvg(0, 4, 4, "#f0b994")}${pathSvg("M-6 22v-9q0 -4 6 -4t6 4v9Z", "#ef6c1a")}</g></g>` : "")], ["#e2cdf0", rectSvg(12, 9, 38, 14, "none", 1, 'stroke="#ffffff" stroke-width="2"') + seq(4).map((j) => rectSvg(18 + j * 7, 9, 1.6, 14, "#ffffff")).join("") + dotSvg(22, 16, 3.4, "#f3c19d") + rectSvg(25, 15, 20, 6, "#8ec5f5", 2)], ["#c5ccd6", rectSvg(4, 3, 54, 14, "#dfe4ea", 1) + pathSvg("M4 8h54M4 12.500h54", "none", "#aab4c1", 0.8) + rectSvg(0, 21, 62, 6, "#8b949e") + pathSvg("M12 21v-5l7 -2l5 -6h16l6 6q6 0 6 4v3Z", "#1e88e5") + dotSvg(21, 21, 3.2, "#232a34") + dotSvg(43, 21, 3.2, "#232a34")]];
  for (const [i, [c, im]] of pairs([...imgs])) {
    [x, y] = [233 + i % 2 * 65, 7 + Math.floor(i / 2) * 29];
    over = st === "privacy" ? rectSvg(0, 0, 62, 27, "#39424e", 2) + pathSvg("M22 11q9 9 18 0M25 15.500l-2 3M31 17v3.500M37 15.500l2 3", "none", "#aab4c1", 2.2) : st === "offline" ? rectSvg(0, 0, 62, 27, "#39424e", 2) +
      pathSvg("M25 7.500l12 12M37 7.500l-12 12", "none", "#e5484d", 2.4) : (k.n ? rectSvg(0, 0, 62, 27, "#0b1730", 2, 'opacity=".24"') : "") +
      `<circle class="hc-rec" cx="57" cy="5" r="2.2"/>`;
    o += `<g transform="translate(${x} ${y})">${rectSvg(0, 0, 62, 27, c, 2)}${im}<g class="hc-over">${over}</g></g>`;
  }
  if (alert >= 0) {
    o += `<rect class="hc-frame" x="${232 + alert % 2 * 65}" y="${6 + Math.floor(alert / 2) * 29}" width="64" height="29" rx="3"/>`;
  }
  return `<g transform="translate(-8 0)">${o}</g><g transform="translate(160 10) scale(.62)">${bulletCamera(338, 34, k, st)}</g>` +
    (st === "offline" ? `<g class="hc-nosig" transform="translate(396 46) scale(.6)"><circle r="17" fill="${k("#ffffff", "#39415a")}"/><path d="M-7 -7l14 14M7 -7l-14 14"/></g>` : "");
};
