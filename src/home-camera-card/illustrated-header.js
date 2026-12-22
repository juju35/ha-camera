// ── Illustrated header ───────────────────────────────────────────────────────
// The banner's colours, layout and animations; the pictures (nine places, `scene`) are drawn in scenes.js, at the
// banner's right edge, over a 10 px floor strip that runs its whole width. They fade out under the text.
// state: live (red recording light, field of view), motion (someone framed in the field of view), privacy (lens
// shut, no field of view) or offline (camera greyed, no signal).
// Night: forced by illustration_theme, else Home Assistant's dark mode alone (a light theme keeps the day picture
// after sunset).
export function hcIsNight(hass, config) {
  const theme = config?.illustration_theme;
  if (theme === 'night') return true;
  if (theme === 'day') return false;
  return !!hass?.themes?.darkMode;
}

// A place's backdrop, day and night, above the floor strip
const hcPlaceCss = (scene, day, night, room = false) => {
  const css = (back, skirting) =>
    `{ background: ${room ? `linear-gradient(${skirting}, ${skirting}) 0 calc(100% - 10px) / 100% 6px no-repeat, ` : ''}${back}; }`;
  return `.s-${scene} ${css(day, 'rgba(255,255,255,.85)')} .s-${scene}.night ${css(night, 'rgba(63,70,86,.8)')}`;
};

// The banner's colours and animations, day and night. Only added to the card when the illustration is shown.
export const HC_BANNER_STYLE =
  // 90 px, edge to edge at the top of the card: the wall, the camera picture on the right, the parquet strip.
  // Nothing under the header (a lone hidden camera): the banner runs to the card's bottom edge.
  '.head:has(+ .view:empty) .banner { margin-bottom: -12px; }' +
  '.banner { position: relative; height: 90px; margin: -12px -12px 0; overflow: hidden; container: hc-card / inline-size;' +
  ' background: #f2efe9; color: #1f2328; --hc-muted: #5d6670; }' +
  '.banner.night { background: #2a2b33; color: #fff; --hc-muted: rgba(255,255,255,0.78); }' +
  // The wall of a room (a skirting board at its foot) or the sky, by place, across the whole banner.
  hcPlaceCss('indoor', 'linear-gradient(#e6f2ec, #c5e0d3)', 'linear-gradient(#22383a, #2f4d4e)', true) +
  hcPlaceCss('living_room', 'linear-gradient(#fdf3e1, #f3dcb8)', 'linear-gradient(#352c2c, #524038)', true) +
  hcPlaceCss('bedroom', 'linear-gradient(#e4eff6, #bcd5e4)', 'linear-gradient(#1b2c40, #2a455e)', true) +
  hcPlaceCss('nursery', 'linear-gradient(#f7ecfb, #e2cdf0)', 'linear-gradient(#2e2a4c, #443c69)', true) +
  hcPlaceCss('mixed', 'linear-gradient(#e8eef8, #c9d6ec)', 'linear-gradient(#1c2740, #2a3a5c)', true) +
  ['outdoor', 'garden', 'loggia', 'garage'].map((s) => hcPlaceCss(s, 'linear-gradient(90deg, #e3f2fd, #9fd0f5)', 'linear-gradient(90deg, #14233f, #294468)')).join('') +
  // The picture: 260 units wide of which the last 30 stay past the banner's edge, except beside the mini card's button.
  // --hc-f0 / --hc-f1: where it fades in, right of the text (set by the card, see _fitScene).
  '.hc-scene { --hc-w: min(260px, 80.6%); position: absolute; right: calc(var(--hc-w) * -0.1154); bottom: 10px; width: var(--hc-w); height: 80px;' +
  ' -webkit-mask-image: linear-gradient(90deg, transparent var(--hc-f0, 0px), #000 var(--hc-f1, 40px), #000 calc(100% - var(--hc-fr, 0px)), transparent calc(100% + 1px));' +
  ' mask-image: linear-gradient(90deg, transparent var(--hc-f0, 0px), #000 var(--hc-f1, 40px), #000 calc(100% - var(--hc-fr, 0px)), transparent calc(100% + 1px)); }' +
  '.banner.zoomable .hc-scene { right: calc(26px - var(--hc-w) * 0.1154); }' +
  // The floor: parquet, a road in front of the gate and the garage, tiles in the loggia, the lawn in the garden.
  '.hc-ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px;' +
  ' background: repeating-linear-gradient(90deg, #c99a6b 0 38px, #b98a5c 38px 40px); box-shadow: inset 0 2px 0 #a97c50; }' +
  '.night .hc-ground { background: repeating-linear-gradient(90deg, #4a3a2c 0 38px, #3e3024 38px 40px); box-shadow: inset 0 2px 0 #5a4634; }' +
  ':is(.s-outdoor, .s-garage) .hc-ground { background: repeating-linear-gradient(90deg, #fff 0 12px, transparent 12px 21px) 0 5px / 100% 1.5px no-repeat #7b838d; box-shadow: inset 0 1px 0 #a9b0b8; }' +
  '.night:is(.s-outdoor, .s-garage) .hc-ground { background-color: #3a4049; box-shadow: inset 0 1px 0 #59616c; }' +
  '.s-loggia .hc-ground { background: repeating-linear-gradient(90deg, #d9a27c 0 22px, #b97f5b 22px 23.5px); box-shadow: inset 0 1.5px 0 #b97f5b; }' +
  '.night.s-loggia .hc-ground { background: repeating-linear-gradient(90deg, #5a4338 0 22px, #45332b 22px 23.5px); box-shadow: inset 0 1.5px 0 #6d5345; }' +
  '.s-garden .hc-ground { background: repeating-linear-gradient(90deg, #69b84a 0 20px, #5aa83d 20px 40px); box-shadow: inset 0 1px 0 #86cc69; }' +
  '.night.s-garden .hc-ground { background: repeating-linear-gradient(90deg, #2b5a38 0 20px, #254f31 20px 40px); box-shadow: inset 0 1px 0 #3a6d49; }' +
  // The text row on the wall, left of the camera (whose picture starts halfway across it).
  '.banner .header { position: absolute; left: 12px; top: 0; bottom: 10px; right: calc(min(200px, 62%) / 2 + 4px); align-items: center; }' +
  '.banner.zoomable .header { right: calc(min(200px, 62%) / 2 + 30px); }' +
  '.banner .titles { align-self: center; }' +
  // A lone camera's round buttons: left of who passes by, where the card is wide enough for it.
  '@container hc-card (min-width: 400px) and (max-width: 479.9px) { .banner.sided .header:not(:has(.toggle + .toggle)) { right: 130px; } }' +
  '@container hc-card (min-width: 480px) { .banner.sided .header { right: 158px; } }' +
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
  // The mini card's expand / collapse button: a 24 px frosted disc in the banner's top-right corner.
  '.banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; margin: 0; width: 24px; height: 24px; box-sizing: border-box; color: #33506b;' +
  ' background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }' +
  '.banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }' +
  '.banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }' +
  '.banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }' +
  // Narrow card: no room for the camera beside the text, the wall alone stays.
  '@container (max-width: 279px) { .hc-scene { display: none; } .banner .header { right: 12px; } .banner.zoomable .header { right: 34px; } }' +
  // The camera: white body on its wall mount, dark lens, the red recording light.
  '.hc-body { fill: #fff; stroke: #aeb8c4; stroke-width: 0.8; }' +
  '.night .hc-body { fill: #e3e7ed; stroke: #aab1bb; }' +
  '.hc-lens { fill: #2a3038; }' +
  '.hc-lens.shut { fill: #9aa3ae; }' +
  '.hc-rec { fill: #ff3b30; animation: hc-blink 1.2s steps(2) infinite; }' +
  '.hc-head { transform-box: fill-box; transform-origin: 85% 40%; }' +
  '.live .hc-head { animation: hc-pan 6s ease-in-out infinite; }' +
  '.live .hc-eye { animation: hc-look 6s ease-in-out infinite; }' +
  '.offline .hc-body { fill: #e3e6ea; }' +
  '.night .offline .hc-body { fill: #8c939e; stroke: #6b7280; }' +
  '.offline .hc-lens { fill: #6b7380; }' +
  // Field of view: a soft blue cone from the lens to the floor, breathing; amber on a motion.
  '.hc-fov { fill: #58a6ff; opacity: 0.24; animation: hc-breathe 3s ease-in-out infinite; }' +
  '.motion .hc-fov { fill: #ffc83d; opacity: 0.34; }' +
  '.night .motion .hc-fov { opacity: 0.26; }' +
  // Motion: who moves in the field of view, framed by the detection; a baby crying: the sound waves.
  '.hc-frame { fill: none; stroke: #ff8a00; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; animation: hc-blink 1s steps(2) infinite; }' +
  '.hc-walker { animation: hc-walk 4s ease-in-out infinite alternate; }' +
  '.hc-cry { animation: hc-fade 0.9s ease-in-out infinite; }' +
  '.motion .hc-inscreen { animation: hc-step 3s ease-in-out infinite alternate; }' +
  // Offline: a no-signal mark beside the camera.
  '.hc-nosig circle { fill: rgba(255,255,255,.8); stroke: #e5484d; stroke-width: 1.8; }' +
  '.night .hc-nosig circle { fill: rgba(20,30,50,.7); }' +
  '.hc-nosig path { stroke: #e5484d; stroke-width: 1.8; stroke-linecap: round; }' +
  '.hc-nosig > * { animation: hc-fade 2s ease-in-out infinite; }' +
  '@keyframes hc-blink { 50% { opacity: 0.2; } }' +
  '@keyframes hc-breathe { 50% { opacity: 0.14; } }' +
  '@keyframes hc-fade { 50% { opacity: 0.55; } }' +
  '@keyframes hc-look { 0%, 100% { transform: translateX(-1.2px); } 50% { transform: translateX(3px); } }' +
  '@keyframes hc-step { from { transform: translateX(-5px); } to { transform: translateX(2px); } }' +
  '@keyframes hc-pan { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(5deg); } }' +
  '@keyframes hc-walk { from { transform: translateX(-6px); } to { transform: translateX(4px); } }' +
  '@media (prefers-reduced-motion: reduce) { .hc-scene * { animation: none !important; } }';
