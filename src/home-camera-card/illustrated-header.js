// ── Illustrated header ───────────────────────────────────────────────────────
// The banner's colours, layout and animations; the pictures (one for each place, `scene`) are drawn in scenes.js: the wall and
// the floor over the whole banner, at its right edge the camera, large and in front, and what it sees. They fade out
// under the text.
// state: live (red recording light, blue field of view), motion (amber field of view, who moves framed), privacy (lens
// shut, no field of view) or offline (camera greyed, no signal).
// Night: forced by illustration_theme, else Home Assistant's dark mode alone (a light theme keeps the day picture
// after sunset).
import { hcPlaceStyles } from "./scenes.js";

export function hcIsNight(hass, config) {
  const theme = config?.illustration_theme;
  if (theme === 'night') return true;
  if (theme === 'day') return false;
  return !!hass?.themes?.darkMode;
}

// The banner's colours and animations, day and night. Only added to the card when the illustration is shown.
export const HC_BANNER_STYLE =
  // 90 px, edge to edge at the top of the card: the wall, the camera picture on the right, the parquet strip.
  // Nothing under the header (a lone hidden camera): the banner runs to the card's bottom edge.
  '.head:has(+ .view:empty) .banner { margin-bottom: -12px; }' +
  '.banner { position: relative; height: 90px; margin: -12px -12px 0; overflow: hidden; container: hc-card / inline-size;' +
  ' background: #e4f1e7; color: #17202c; --hc-muted: #3f4b5b; }' +
  '.banner.night { background: #1f2b27; color: #f2f5fa; --hc-muted: #c3ccda; }' +
  // The top of each place's wall, behind the drawn one (a bar taller than the banner shows it).
  hcPlaceStyles() +
  '.hc-walls { position: absolute; left: 0; bottom: 0; }' +
  // The scene, 256 × 90 (and 30 more above, for what hangs from the ceiling), stands on the floor's edge; --hc-k: its
  // scale. --hc-f0 / --hc-f1: where it fades in, right of the text (set by the card, see _fitScene).
  '.hc-scene { position: absolute; right: 0; bottom: calc(10px * (1 - var(--hc-k, 1))); width: calc(256px * var(--hc-k, 1)); height: calc(120px * var(--hc-k, 1)); overflow: hidden;' +
  ' -webkit-mask-image: linear-gradient(90deg, transparent var(--hc-f0, 0px), #000 var(--hc-f1, 40px));' +
  ' mask-image: linear-gradient(90deg, transparent var(--hc-f0, 0px), #000 var(--hc-f1, 40px)); }' +
  // The text row on the wall, left of the camera (never over it).
  '.banner .header { position: absolute; left: 12px; top: 0; bottom: 10px; right: calc(148px * var(--hc-k, 1)); align-items: center; }' +
  '.banner .titles { align-self: center; }' +
  // The summary with the HD / SD switch after it; while the pill is on a line of its own, the switch goes back beside
  // the title and the summary has its whole line.
  '.subrow { display: flex; align-items: center; gap: 8px; margin-top: 2px; }' +
  '.subrow > .summary { flex: 0 1 auto; min-width: 0; margin-top: 0; }' +
  '.subrow > .chips { flex: none; }' +
  '.titles.below:not(.dot-only) .subrow { display: contents; }' +
  '.titles.below:not(.dot-only) .subrow > .summary { grid-column: 1 / -1; }' +
  '.titles.below:not(.dot-only) .subrow > .chips { grid-column: 2; grid-row: 1; }' +
  '.banner .name { color: inherit; }' +
  '.banner .summary { color: var(--hc-muted); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }' +
  '.banner .hicon { position: relative; align-self: center; background: rgba(255,255,255,0.62);' +
  ' box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--hc-c) 22%, transparent); }' +
  '.banner.night .hicon { background: rgba(255,255,255,0.12); color: color-mix(in srgb, var(--hc-c) 72%, #fff);' +
  ' box-shadow: inset 0 0 0 1px rgba(255,255,255,0.14); }' +
  // Opaque buttons on the wall: their contrast never depends on what is behind them.
  '.banner .toggle { align-self: center; background: #fbfaf7; color: #1f2328; }' +
  '.banner.night .toggle { background: #3d3e46; color: #fff; }' +
  '.banner .toggle.private { background: color-mix(in srgb, var(--hc-on) 22%, #fff); color: color-mix(in srgb, var(--hc-on) 60%, #1f2328); }' +
  '.banner.night .toggle.private { background: color-mix(in srgb, var(--hc-on) 26%, #2a2b33); color: color-mix(in srgb, var(--hc-on) 55%, #fff); }' +
  // On the picture each option keeps the banner buttons' frosted face; the current one is outlined in the accent color.
  '.banner .opt { color: var(--hc-muted); background: rgba(255,255,255,0.6); border-color: rgba(255,255,255,0.7); }' +
  '.banner.night .opt { background: rgba(0,0,0,0.25); border-color: rgba(255,255,255,0.2); }' +
  '.banner .opt.on { border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 60%, transparent); color: color-mix(in srgb, var(--primary-color, #03a9f4) 55%, #1f2328); }' +
  '.banner.night .opt.on { color: color-mix(in srgb, var(--primary-color, #03a9f4) 45%, #fff); }' +
  // The status pill on the wall: the state colour on frosted glass.
  '.banner .stpill { background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }' +
  '.banner.night .stpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }' +
  // The button to the panel and the mini card's expand / collapse button: 24 px frosted discs in the banner's
  // top-right corner.
  '.banner :is(.zoom, .open-panel) { position: absolute; z-index: 2; top: 5px; right: 5px; margin: 0; width: 24px; height: 24px; box-sizing: border-box; color: #33506b;' +
  ' background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }' +
  '.banner :is(.zoom, .open-panel):hover { background: rgba(255,255,255,.75); color: #33506b; }' +
  '.banner .open-panel:has(+ .zoom) { right: 33px; }' +
  '.banner.night :is(.zoom, .open-panel) { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }' +
  '.banner.night :is(.zoom, .open-panel):hover { background: rgba(255,255,255,.22); color: #fff; }' +
  // Narrow card: no room for the camera beside the text, the wall alone stays.
  '@container (max-width: 419px) { .hc-scene, .banner .header { --hc-k: .86; } }' +
  '@container (max-width: 339px) { .hc-scene, .banner .header { --hc-k: .72; } }' +
  '@container (max-width: 279px) { .hc-scene { display: none; } .banner .header { right: 12px; } .banner.zoomable .header { right: 34px; } .banner.two .header { right: 62px; } }' +
  // The camera: white body on its wall mount, dark lens, the red recording light.
  '.hc-body { fill: #fff; stroke: #aeb8c4; stroke-width: 0.8; }' +
  '.night .hc-body { fill: #e3e7ed; stroke: #aab1bb; }' +
  '.hc-lens { fill: #11161d; }' +
  '.hc-lens.shut { fill: #9aa3ae; }' +
  '.hc-rec { fill: #ff3b30; animation: hc-blink 1.2s steps(2) infinite; }' +
  '.hc-head { transform-box: fill-box; transform-origin: 85% 40%; }' +
  '.live .hc-head { animation: hc-pan 6s ease-in-out infinite; }' +
  '.live .hc-eye { animation: hc-look 6s ease-in-out infinite; }' +
  '.offline .hc-body { fill: #e3e6ea; }' +
  '.night .offline .hc-body { fill: #8c939e; stroke: #6b7280; }' +
  '.offline .hc-lens { fill: #3b4450; }' +
  // Field of view: a soft blue beam from the lens to the floor, breathing; amber on a motion.
  '.hc-fov { animation: hc-breathe 3s ease-in-out infinite; }' +
  // Motion: who moves in the field of view, framed by the detection; a baby crying: the sound waves.
  '.hc-frame { fill: none; stroke: #ff8a00; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; animation: hc-blink 1s steps(2) infinite; }' +
  '.hc-walker { animation: hc-walk 4s ease-in-out infinite alternate; }' +
  '.hc-cry { animation: hc-fade 0.9s ease-in-out infinite; }' +
  '.motion .hc-inscreen { animation: hc-step 3s ease-in-out infinite alternate; }' +
  // Offline: a no-signal mark in front of the camera.
  '.hc-nosig circle { stroke: #e53935; stroke-width: 2.6; }' +
  '.hc-nosig path { stroke: #e53935; stroke-width: 3.2; stroke-linecap: round; }' +
  '.hc-nosig > * { animation: hc-fade 2s ease-in-out infinite; }' +
  '@keyframes hc-blink { 50% { opacity: 0.2; } }' +
  '@keyframes hc-breathe { 50% { opacity: 0.6; } }' +
  '@keyframes hc-fade { 50% { opacity: 0.55; } }' +
  '@keyframes hc-look { 0%, 100% { transform: translateX(-3px); } 50% { transform: translateX(3.5px); } }' +
  '@keyframes hc-step { from { transform: translateX(-7px); } to { transform: translateX(2px); } }' +
  '@keyframes hc-pan { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }' +
  '@keyframes hc-walk { from { transform: translateX(-6px); } to { transform: translateX(4px); } }' +
  '@media (prefers-reduced-motion: reduce) { .hc-scene * { animation: none !important; } }';
