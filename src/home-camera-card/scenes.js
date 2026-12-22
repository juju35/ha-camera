// ── The places of the illustrated header ─────────────────────────────────────
// Drawn on a 430 × 80 banner of which the picture shows the right end (viewBox 200 0 260 80, the last 30 units being
// room for the mini card's button), over the 10 px floor strip the stylesheet draws across the whole banner. Each
// place is a function of a pen (hcPen: day / night, the header's state, what is heard, gradient ids) that returns its
// drawing. What the state changes keeps a slot of its own (.hc-cone, .hc-subject…), empty when there is nothing to
// show: the header is patched in place, its picture never rebuilt.
const hcR = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${r ? ` rx="${r}"` : ''} ${extra}/>`;
const hcP = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const hcL = (d, stroke, w = 1, extra = '') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const hcO = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const hcSeq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const hcAt = (x, y, s, body, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})"${extra}>${body}</g>`;

function hcPen(night, state, heard, uid) {
  let n = 0;
  const id = () => `hc-g${++n}-${uid}`;
  const pen = {
    night,
    state,
    heard,
    watching: state === 'live' || state === 'motion',
    k: (day, dark) => (night ? dark : day),
    // Top to bottom gradient
    grad: (a, b) => {
      const g = id();
      return [`<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`, `url(#${g})`];
    },
    box: (x, y, w, h, [a, b], r = 0, extra = '') => {
      const [def, fill] = pen.grad(a, b);
      return def + hcR(x, y, w, h, fill, r, extra);
    },
    glow: (x, y, rx, ry, color, o) => {
      const g = id();
      return (
        `<defs><radialGradient id="${g}"><stop offset="0" stop-color="${color}" stop-opacity="${o}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs>` +
        `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${g})"/>`
      );
    },
    bricks: (x, y, w, h, color, rw, rh) => {
      const g = id();
      return (
        `<defs><pattern id="${g}" x="${x}" y="${y}" width="${rw}" height="${rh * 2}" patternUnits="userSpaceOnUse"><path d="M0 .3H${rw}M0 ${rh + 0.3}H${rw}M${rw / 4} 0V${rh}M${(rw * 3) / 4} ${rh}V${rh * 2}" stroke="${color}" stroke-width=".8" fill="none"/></pattern></defs>` +
        hcR(x, y, w, h, `url(#${g})`)
      );
    },
  };
  return pen;
}

// ── Shared parts ──
const hcCloud = (p, x, y, s, o = 1) => {
  const [light, dark, line] = p.k(['#ffffff', '#cfe1f2', '#b7cfe6'], ['#5a6f92', '#36486a', '#2c3c5b']);
  const [def, fill] = p.grad(light, dark);
  return hcAt(
    x,
    y,
    s,
    `${def}<g fill="${fill}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g>` +
      hcL('M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4', '#fff', 1.6, `opacity="${p.k(1, 0.22)}"`) +
      hcL('M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6', line, 1.5, 'opacity=".75"'),
    ` opacity="${o}"`,
  );
};
const hcSun = (p, x, y, r) => p.glow(x, y, r * 3, r * 3, '#ffdf70', 0.75) + hcO(x, y, r, '#ffc62e') + hcO(x - r * 0.2, y - r * 0.25, r * 0.6, '#fff3ad', 'opacity=".6"');
const hcMoon = (p, x, y, r) =>
  p.glow(x, y, r * 3, r * 3, '#dfe8ff', 0.4) +
  hcO(x, y, r, '#f1ecd2') +
  `<g fill="#d6cfae" opacity=".8">${hcO(x - 2, y - 1.5, r * 0.24, '#d6cfae')}${hcO(x + 2.2, y + 1.4, r * 0.3, '#d6cfae')}</g>`;
const hcStars = [[222, 26, 0.6], [251, 8, 0.9], [279, 20, 0.6], [305, 7, 0.7], [338, 16, 0.9], [362, 30, 0.6], [392, 8, 0.8], [416, 24, 0.7], [444, 12, 0.8]]
  .map(([x, y, r]) => hcO(x, y, r, '#fff', 'opacity=".8"'))
  .join('');
const hcSkyOrb = (p, x) => (p.night ? hcStars + hcMoon(p, x, 17, 6.5) : hcSun(p, x, 17, 7.5));
const hcTree = (p, x, y, s) => {
  const [def, fill] = p.grad(...p.k(['#a8cf3f', '#6fae28'], ['#3c6b45', '#234a35']));
  const trunk = p.k('#6e4027', '#4a3020');
  return hcAt(
    x,
    y,
    s,
    `${def}<ellipse cx="0" cy="0" rx="13" ry="2" fill="#0b2239" opacity=".2"/>${hcP('M-1.8 0L-1.2 -17H1.2L1.8 0Z', trunk)}` +
      `<g fill="${fill}"><circle cx="-8" cy="-22" r="8"/><circle cx="8" cy="-21" r="8.5"/><circle cx="-4" cy="-31" r="9"/><circle cx="6" cy="-32" r="8"/><circle cx="0" cy="-24" r="9"/></g>` +
      hcL('M0 -14V-28M0 -20L-5 -25M0 -22L5 -27', trunk, 1.3) +
      hcL('M-10 -34a7 7 0 0 1 5 -4.5M3 -38a6 6 0 0 1 6 0M-14 -25a6 6 0 0 1 2 -3', p.k('#d3ea7a', '#5c8f60'), 1.2, 'opacity=".8"'),
  );
};
const hcBush = (p, x, y, s) => {
  const [def, fill] = p.grad(...p.k(['#8cc63a', '#5a9e24'], ['#35633f', '#204632']));
  return def + hcAt(x, y, s, `<circle cx="-6" cy="-3.5" r="4.5"/><circle cx="0" cy="-6" r="5.5"/><circle cx="6.5" cy="-4" r="5"/><rect x="-10.5" y="-4" width="22" height="4" rx="2"/>`, ` fill="${fill}"`);
};
const hcHills = (p) => {
  const [d1, far] = p.grad(...p.k(['#c4e4b8', '#9fd08f'], ['#24485a', '#1d3b46']));
  const [d2, near] = p.grad(...p.k(['#9ad07a', '#6fb552'], ['#23503f', '#183a2d']));
  return d1 + d2 + hcP('M0 74Q70 62 140 68T268 56T372 58T430 52L460 50V90H0Z', far) + hcP('M0 82Q110 74 200 76T330 70T430 73L460 75V90H0Z', near);
};
const hcWindow = (p, x, y, w, h, curtain) => {
  const frame = p.k('#fff', '#8b95a6');
  return (
    hcR(x - 2.5, y - 2.5, w + 5, h + 5, frame, 1.5) +
    p.box(x, y, w, h, p.k(['#8fcbf3', '#dff2fd'], ['#14233f', '#2a406a'])) +
    `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">` +
    (p.night ? hcMoon(p, x + w * 0.7, y + h * 0.28, 3.2) : hcSun(p, x + w * 0.72, y + h * 0.3, 3.6)) +
    hcCloud(p, x + w * 0.3, y + h * 0.42, 0.32) +
    `${hcP(`M${x} ${y + h * 0.82}q${w * 0.3} ${-h * 0.18} ${w * 0.6} ${-h * 0.05}t${w * 0.5} 0V${y + h}H${x}Z`, p.k('#8ccb6d', '#1f4a3a'))}</svg>` +
    hcL(`M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}`, frame, 1.7) +
    hcR(x - 4.5, y + h + 2, w + 9, 2.4, p.k('#e6e9ee', '#717b8c'), 1) +
    hcR(x - 9, y - 6, w + 18, 1.8, p.k('#9a7650', '#6b5a48'), 0.9) +
    [[x - 7, 1], [x + w + 7, -1]].map(([a, d]) => hcP(`M${a} ${y - 4.5}h${d * 10}q${-d} ${h * 0.6} ${-d * 5} ${h + 9}h${-d * 5}Z`, curtain)).join('')
  );
};
const hcPlant = (p, x, y, s) =>
  hcAt(
    x,
    y,
    s,
    hcP('M0 -10Q-9 -16 -10 -27Q-1 -22 0 -10M0 -10Q9 -15 11 -25Q2 -21 0 -10M0 -10Q-3 -22 1 -33Q5 -22 0 -10M0 -10Q-10 -10 -14 -17Q-5 -18 0 -10M0 -10Q9 -9 14 -15Q6 -17 0 -10', p.k('#4aa564', '#2f7a4e')) +
      hcP('M-7 -11H7L5 0H-5Z', p.k('#d0744a', '#8a4a2c')) +
      hcR(-8, -13, 16, 3.2, p.k('#e08a5e', '#9b5635'), 1),
  );

// ── The camera ──
// Lens: open with its glint, or shut by privacy; greyed offline.
const hcLensSvg = (p, x, y, r) => {
  if (p.state === 'privacy') return `<circle class="hc-lens shut" cx="${x}" cy="${y}" r="${r}"/><circle class="hc-iris" cx="${x}" cy="${y}" r="${r * 0.76}" fill="#9aa3ae"/>${hcL(`M${x - r * 0.7} ${y}h${r * 1.4}`, '#fff', 1.4, 'class="hc-shutter"')}`;
  const off = p.state === 'offline';
  return (
    `<circle class="hc-lens" cx="${x}" cy="${y}" r="${r}"/><circle class="hc-iris" cx="${x}" cy="${y}" r="${r * 0.62}" fill="${off ? '#4d5561' : '#173a5e'}" stroke="${off ? '#7b8490' : '#76a4ce'}" stroke-width=".8"/>` +
    hcO(x - r * 0.24, y - r * 0.24, r * 0.22, off ? '#8b95a1' : '#cfe6ff')
  );
};
const hcLed = (p, x, y, r) => `<g class="hc-led">${p.watching ? `<circle class="hc-rec" cx="${x}" cy="${y}" r="${r}"/>` : ''}</g>`;
// On a wall or a post
const hcBullet = (p, x, y, s, a) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><g class="hc-head"><rect class="hc-body" x="-15" y="0" width="23" height="12.4" rx="3"/>` +
  hcP('M-17 -1.6q0 -1.4 1.4 -1.4H7q2 0 2 1.8H-17Z', p.k('#dfe5ec', '#c4cbd5')) +
  hcL('M-4 5v3m2 -3v3m2 -3v3', '#5d6f86', 0.9) +
  `${hcLensSvg(p, -12, 6.2, 5)}${hcLed(p, 4.8, 3.2, 1.5)}</g></g>`;
// On a shelf or a stand: its eye pans in place
const hcDome = (p, x, y, s, ears = '') =>
  hcAt(
    x,
    y,
    s,
    `${ears}<path class="hc-body" d="M-7 0q0 -4 3 -4.5h8q3 .5 3 4.5Z"/><circle class="hc-body" cx="0" cy="-11" r="8.5"/><g class="hc-eye">${hcLensSvg(p, -2.8, -10.5, 5.2)}</g>${hcLed(p, 4.6, -14, 1.1)}`,
  );
// Its field of view (a slot), from the lens at x, y down to the ground
const hcConeSvg = (p, d) => `<g class="hc-cone">${p.watching ? `<path class="hc-fov" d="${d}"/>` : ''}</g>`;
// What moves in front of the camera (a slot): someone walks in and is framed by the detection
const hcFrame = (x, y, w, h) =>
  `<path class="hc-frame" d="M${x} ${y + 7}V${y}h7M${x + w - 7} ${y}h7v7M${x + w} ${y + h - 7}v7h-7M${x + 7} ${y + h}h-7v-7"/>`;
const hcSubject = (p, still, frame, always = false) => {
  const motion = p.state === 'motion';
  return `<g class="hc-subject${motion ? ' hc-walker' : ''}">${motion || always ? still : ''}${motion ? hcFrame(...frame) : ''}</g>`;
};
// No signal (a slot), beside the camera
const hcNoSignal = (p, x, y) =>
  `<g class="hc-nosig" transform="translate(${x} ${y})">${p.state === 'offline' ? '<circle r="7"/><path d="M-4.8 4.8l9.6 -9.6"/>' : ''}</g>`;

// ── Who passes by ──
const hcPerson = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    `<ellipse cx="0" cy="0" rx="9" ry="1.5" fill="#000" opacity=".18"/>${hcL('M-2.5 -13V-2M2.5 -13V-2', '#33476b', 3.6)}${hcL('M-2.5 -.8h-2.5M2.5 -.8h2.5', '#24384f', 2.4)}` +
      `${hcP('M-5.5 -27q0 -3 3 -3h5q3 0 3 3l1 14h-13Z', '#e8590c')}${hcL('M-6 -26l-2 9M6 -26l3 8', '#e8590c', 2.8)}${hcO(0, -35, 4.6, '#f0c09a')}` +
      hcP('M-4.9 -34.5a4.9 4.9 0 0 1 9.8 -1q-4 .3 -6 -1.3q-1.5 2 -3.8 2.3Z', '#5b3a26'),
  );
const hcDog = (x, y, s) => {
  const [a, b] = ['#c98a4b', '#8a5a2c'];
  return hcAt(
    x,
    y,
    s,
    `<ellipse cx="0" cy="0" rx="15" ry="1.6" fill="#000" opacity=".18"/>${hcL('M12 -13q6 -3 5 -9', a, 2.6)}${hcL('M-7 -8V-1M-3 -8V-1M7 -8V-1M10.5 -8V-1', b, 2.7)}${hcR(-10, -16, 23, 9, a, 4.5)}` +
      `${hcP('M-9 -10L-13 -20q-1 -6 5 -6q5 0 6 5l1 7Z', a)}${hcP('M-13 -23l-6 2.5q-1.5 2 .5 3.5l7 .5Z', a)}${hcO(-18.7, -20, 1.2, '#24303d')}${hcP('M-8 -26q4 -1 4.5 4q0 5 -3 5t-1.5 -9Z', b)}` +
      hcO(-11.5, -22.5, 0.9, '#24303d') +
      hcL('M-11.5 -15.5L-4 -14', '#e2574c', 1.9),
  );
};
// Curled up asleep, or up and about
const hcCat = (x, y, s, up) => {
  const [a, b] = ['#8b93a3', '#5f6778'];
  const head = (hx, hy, eyes) =>
    hcP(`M${hx - 5} ${hy - 1}l.4 -6.5l3.4 2.6h2.6l3.4 -2.6l.4 6.5q0 5 -5.1 5t-5.1 -5Z`, a) + hcP(`M${hx - 3.9} ${hy - 5.2}l1.9 1.5l-1.7 1Z`, '#f3b6b0') + eyes + hcO(hx, hy + 1, 0.7, '#f3b6b0');
  return hcAt(
    x,
    y,
    s,
    up
      ? `<ellipse cx="0" cy="0" rx="13" ry="1.4" fill="#000" opacity=".16"/>${hcL('M10 -11q6 -2 4 -8t1 -7', a, 2.4)}${hcL('M-6 -7V-1M-2.5 -7V-1M6 -7V-1M9 -7V-1', b, 2.3)}${hcR(-9, -14, 20, 8.5, a, 4.2)}` +
          hcL('M-1 -13.5v3.5M3 -13.5v3.5M7 -13.5v3.5', b, 1.3) +
          head(-10.5, -16, hcO(-12.4, -16, 0.9, '#24303d') + hcO(-8.6, -16, 0.9, '#24303d'))
      : `<ellipse cx="1" cy="-4.4" rx="11.5" ry="5" fill="${a}"/>${hcL('M1 -9v2.6M4.5 -8.6v2.6M8 -7.4v2.2', b, 1.3)}${hcL('M12 -4q0 3.4 -6 3.4h-8', b, 2.2)}` +
          head(-8, -5, hcL('M-10.8 -5q.9 .8 1.8 0M-7 -5q.9 .8 1.8 0', '#24303d', 0.8)),
  );
};
// A pigeon, its feet at x, y
const hcPigeon = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    hcL('M-1 -5V0M2.5 -5V0M-3 0h3.5M.5 0H4', '#e2725b', 1.2) +
      hcP('M7 -11L17 -7.5L15.5 -5L5 -5.5Z', '#5f6b7d') +
      hcP('M-9 -14q-1 9 7 10q8 .5 12 -5q-5 -5 -11 -5q-1 -8 -5.5 -8q-4.5 0 -4.5 4Z', '#93a0b3') +
      hcP('M-8.8 -15q3 2.5 7 1.5l1.5 4q-5 1.5 -8.7 -1Z', '#5fae93', 'opacity=".8"') +
      hcP('M-1 -12q7 -2 12 3.5q-6 3 -11 .5Z', '#b4bfce') +
      hcL('M4 -11l1 4M7 -10l.5 3', '#4a5563', 1.3) +
      hcP('M-10.5 -19.5l-4 1.5l4 1Z', '#f2b03d') +
      hcO(-7.5, -19, 1.1, '#e8590c') +
      hcO(-7.5, -19, 0.5, '#24303d'),
  );
const hcFox = (x, y, s) => {
  const c = '#e8762c';
  return hcAt(
    x,
    y,
    s,
    `<ellipse cx="2" cy="0" rx="17" ry="1.6" fill="#000" opacity=".18"/>${hcP('M10 -12q10 -9 15 1q-2 7 -9 6q-5 -1 -6 -7Z', c)}${hcP('M25 -11q0 5 -5 6q-1 -4 5 -6Z', '#fff')}` +
      `${hcL('M-7 -8V-1M-4 -8V-1M7 -8V-1M10 -8V-1', '#4a2f22', 2.3)}${hcR(-10, -15, 23, 8.5, c, 4.2)}${hcP('M-18 -25l3 4h6l3 -4l1 8q0 5 -6 7l-9 1q-1 -4 1 -7Z', c)}${hcP('M-20 -9l8 -1q5 -2 5 -5q-6 1 -9 2Z', '#fff')}` +
      hcO(-19.5, -9.8, 1.1, '#24303d') +
      hcO(-12.5, -16, 0.9, '#24303d'),
  );
};
const hcCar = (p, x, y, s) =>
  hcAt(
    x,
    y,
    s,
    `<ellipse cx="0" cy="0" rx="24" ry="2" fill="#000" opacity=".25"/>${hcR(-19, -7, 7, 7, '#20262e', 1.5)}${hcR(12, -7, 7, 7, '#20262e', 1.5)}${hcP('M-15 -20L-10.5 -31q.6 -1.5 2.2 -1.5H8.3q1.6 0 2.2 1.5L15 -20Z', '#2b6fc4')}` +
      `${hcP('M-12.3 -20.5l3.6 -9.3h17.4l3.6 9.3Z', p.k('#cfe9fb', '#3a5678'))}${hcP('M-21 -16q0 -5 5 -5H16q5 0 5 5V-5q0 1.5 -1.5 1.5h-39Q-21 -3.5 -21 -5Z', '#3f86e0')}${hcR(-8, -16.5, 16, 3.5, '#1f4f8f', 1.5)}` +
      [-15.5, 15.5].map((cx) => hcO(cx, -14.5, 3, '#fff6cf', 'stroke="#c6d3e2" stroke-width=".8"')).join('') +
      hcR(-8.5, -10, 17, 5, '#fff', 0.7) +
      hcR(-8.5, -10, 2.2, 5, '#2456b8', 0.5) +
      hcL('M-4 -7.5H6', '#24303d', 1.6, 'stroke-dasharray="1.6 2.4"'),
  );

// ── The places ──
const HC_PLACES = {
  // The gate, the camera on its pillar, a delivery
  outdoor: (p) => {
    const bar = p.k('#7b8794', '#3d4b5e');
    return (
      hcSkyOrb(p, 232) +
      hcCloud(p, 270, 16, 0.7) +
      hcHills(p) +
      hcTree(p, 222, 80, 1) +
      hcTree(p, 246, 80, 0.8) +
      hcConeSvg(p, 'M383 16L286 80H398Z') +
      hcR(286, 44, 90, 3, bar) +
      hcR(286, 72, 90, 3, bar) +
      hcSeq(12, (i) => hcL(`M${289 + i * 7.7} 80V36`, bar, 1.8) + hcO(289 + i * 7.7, 35, 1.8, bar)) +
      [[268, 34, 18], [376, 34, 22]]
        .map(
          ([x, y, w]) =>
            p.box(x, y, w, 80 - y, p.k(['#e6d6bd', '#cbb795'], ['#6b6250', '#4f4839'])) +
            p.bricks(x, y, w, 80 - y, p.k('#b39f7c', '#3d382c'), 10, 7) +
            hcR(x - 2, y - 4, w + 4, 5, p.k('#8b98a8', '#4a5563'), 1),
        )
        .join('') +
      hcL('M391 30V20', p.k('#7b8794', '#aeb8c4'), 3.4) +
      hcBullet(p, 396, 8, 1.35, -12) +
      hcSubject(p, hcPerson(328, 81, 1.12) + hcR(333, 56, 13, 11, '#d9a066', 0.8) + hcL('M339.5 56v11', '#b67c42', 1.4), [311, 35, 43, 45]) +
      hcNoSignal(p, 356, 17) +
      hcBush(p, 412, 80, 1.2) +
      hcBush(p, 426, 80, 0.9) +
      hcBush(p, 444, 80, 1.1)
    );
  },
  // Any other room: the armchair, the camera on the bookcase, the dog
  indoor: (p) => {
    const books = ['#e2574c', '#4f86c6', '#f2b03d', '#6bb04f', '#8f6bd0', '#2fae9a'];
    const seat = p.k('#e58a3c', '#96552a');
    const crate = p.k('#e9d8bd', '#8b7a62');
    const height = (i, j) => 9 + ((i * 3 + j) % 4);
    return (
      hcWindow(p, 228, 12, 34, 34, p.k('#f3c9a5', '#7d6450')) +
      hcConeSvg(p, 'M394 20L286 80H384Z') +
      hcR(272, 14, 24, 17, p.k('#fff', '#a5aebf'), 0.8, 'stroke="#b8895a" stroke-width="1.5"') +
      hcP('M274 29l6 -8l5 5l4 -4l5 7Z', '#7fb89a') +
      hcAt(
        232,
        80,
        1,
        hcL('M4 -2v2M40 -2v2', p.k('#8a5a34', '#5b4130'), 2.5) +
          hcR(2, -32, 40, 22, p.k('#f4a259', '#b56a34'), 7) +
          hcR(6, -17, 32, 11, p.k('#f7b87c', '#c67d45'), 3) +
          hcR(-2, -23, 10, 21, seat, 4) +
          hcR(36, -23, 10, 21, seat, 4) +
          hcR(4, -8, 36, 6, seat, 2),
      ) +
      p.box(376, 30, 50, 50, p.k(['#c99a68', '#a97a49'], ['#6f4f38', '#543a28']), 1.5) +
      [33, 50, 66]
        .map(
          (y, j) =>
            hcR(379, y, 44, j === 2 ? 12 : 14, p.k('#7a5233', '#33241a'), 0.8) +
            (j < 2
              ? hcSeq(j ? 5 : 7, (i) => hcR(380 + i * 4.7 + (j ? 17 : 0), y + 14 - height(i, j), 4.2, height(i, j), books[(i + j * 2) % 6], 0.4))
              : hcR(382, 68, 16, 10, crate, 1) + hcR(404, 68, 16, 10, crate, 1)),
        )
        .join('') +
      hcPlant(p, 387, 64, 0.38) +
      hcDome(p, 402, 30, 1.15) +
      hcSubject(p, hcDog(330, 80, 1.15), [303, 44, 51, 36], true) +
      hcNoSignal(p, 364, 18)
    );
  },
  // The living room proper: the sofa, the floor lamp, the camera on the mantelpiece, someone passing by
  living_room: (p) => {
    const [sofa, seat, dark] = p.k(['#3f9a94', '#56b3ac', '#2f7c77'], ['#2a6d6b', '#378482', '#1f5352']);
    const wood = p.k('#8a5a34', '#5b4130');
    const stone = p.k(['#ffffff', '#e4ddd2'], ['#8f8a8a', '#6d6868']);
    const art = p.k('#fff', '#a5aebf');
    return (
      [[226, 26], [256, 18]].map(([x, w]) => hcR(x, 10, w, 20, art, 0.8, 'stroke="#b8895a" stroke-width="1.5"')).join('') +
      hcP('M228 28l7 -9l5 5l4 -4l6 8Z', '#e58a3c') +
      hcO(245, 15.5, 2.2, '#f2b03d') +
      hcO(265, 20, 5, '#4f86c6') +
      hcP('M260 27a5 5 0 0 1 10 0Z', '#e2574c') +
      p.glow(301, 27, 30, 32, '#ffd86b', p.k(0.3, 0.6)) +
      hcL('M301 78V24', p.k('#6b7786', '#aeb8c4'), 1.8) +
      hcR(294, 77, 14, 3, p.k('#6b7786', '#aeb8c4'), 1.5) +
      hcP('M295 14h12l4 13h-20Z', p.k('#ffe7a6', '#ffdf8a')) +
      hcConeSvg(p, 'M391 27L292 80H380Z') +
      hcL('M226 76v4M284 76v4', wood, 2.8) +
      hcR(222, 45, 66, 24, sofa, 7) +
      hcL('M255 48V64', dark, 1.2) +
      hcR(226, 62, 29, 11, seat, 3) +
      hcR(255, 62, 29, 11, seat, 3) +
      hcR(216, 55, 12, 22, dark, 5) +
      hcR(282, 55, 12, 22, dark, 5) +
      hcR(226, 71, 58, 6, dark, 2) +
      `<g transform="rotate(-10 236 57)">${hcR(230, 51, 12, 12, '#f2b03d', 2.5)}</g><g transform="rotate(9 275 57)">${hcR(269, 51, 12, 12, '#f4ede2', 2.5)}</g>` +
      // The fireplace, lit
      p.box(376, 38, 54, 42, stone, 1) +
      p.bricks(376, 38, 54, 42, p.k('#cfc5b6', '#57524f'), 13, 7) +
      hcP('M386 80V60q0 -10 17 -10t17 10V80Z', '#2b2320') +
      p.glow(403, 73, 24, 20, '#ff9f43', 0.7) +
      hcP('M393 78q-3 -8 3 -12q0 4 2.5 4.5q-1 -8 5.5 -13q0 6 4 9q1.5 -1.5 1.5 -4q5 6 2.5 15.5Z', '#ff7a2f') +
      hcP('M398 78q-2 -5 2 -7.5q.5 2 1.5 2q0 -4 3 -6.5q.5 4 2.5 6t.5 6Z', '#ffd257') +
      hcL('M392 78.5H414M395 76l16 2.5', '#6e4027', 2.4) +
      hcR(371, 34, 64, 5, wood, 1.2) +
      hcPlant(p, 421, 34, 0.55) +
      hcR(378, 25, 7, 9, p.k('#fff', '#d5dbe6'), 0.8, 'stroke="#b8895a" stroke-width="1"') +
      hcDome(p, 400, 34, 1.15) +
      hcSubject(p, hcPerson(334, 81, 1.12), [317, 35, 34, 45]) +
      hcNoSignal(p, 364, 20)
    );
  },
  // The bedroom: the bed, the bedside lamp, the camera on the wardrobe, the cat
  bedroom: (p) => {
    const wood = p.k('#b98350', '#6f4f38');
    const dark = p.k('#8f5f36', '#4a3426');
    const [duvet, fold] = p.k(['#5b7fc4', '#dfe8f8'], ['#3b568f', '#9fb0d0']);
    const door = p.k(['#ffffff', '#e2e8ef'], ['#9aa3b3', '#767f90']);
    return (
      hcWindow(p, 224, 12, 28, 30, p.k('#f0b7b0', '#7a5560')) +
      p.glow(270, 43, 26, 24, '#ffd86b', p.k(0.3, 0.65)) +
      hcR(305, 12, 34, 17, p.k('#fff', '#a5aebf'), 0.8, 'stroke="#b8895a" stroke-width="1.5"') +
      hcP('M307 27q8 -9 15 -3t15 -4v7Z', '#7fb89a') +
      hcO(330, 17.5, 2.2, '#f2b03d') +
      hcConeSvg(p, 'M396 17L290 80H376Z') +
      // The bedside table and its lamp
      hcL('M262 78v2M278 78v2', dark, 2.4) +
      hcR(259, 58, 22, 20, wood, 1.5) +
      hcR(261.5, 61, 17, 6.5, dark, 1) +
      hcR(261.5, 69.5, 17, 6.5, dark, 1) +
      hcO(270, 64.2, 1, '#ffd257') +
      hcO(270, 72.7, 1, '#ffd257') +
      hcR(268.5, 48, 3, 10, p.k('#7b8794', '#aeb8c4'), 1) +
      hcP('M265 38h10l3.5 11h-17Z', p.k('#ffe7a6', '#ffdf8a')) +
      // The bed, its headboard on the left
      hcL('M289 74v6M364 74v6', dark, 3.4) +
      hcR(285, 42, 6, 36, wood, 2) +
      hcR(288, 68, 79, 8, wood, 1.5) +
      hcR(290, 60, 76, 9, p.k('#fff', '#c3cad8'), 3) +
      hcR(292, 52, 20, 10, p.k('#fff', '#d5dbe6'), 4.5, `stroke="${p.k('#d3dbe6', '#9aa5b8')}" stroke-width=".8"`) +
      hcP('M311 72V60q1 -4 6 -4h43q7 0 7 7v9Z', duvet) +
      hcP('M311 72V60q1 -4 6 -4h5q-4 1 -4 5v11Z', fold) +
      hcL('M330 60v9M342 59v10M354 60v9', p.k('#7d9ad4', '#5570aa'), 1.2) +
      // The wardrobe
      p.box(377, 30, 50, 48, door, 1.5) +
      hcR(375, 28, 54, 3.5, wood, 1) +
      hcL('M402 32V77', p.k('#b6c1cd', '#5d6779'), 1.2) +
      [381, 406].map((x) => hcR(x, 36, 17, 37, 'none', 1, `stroke="${p.k('#c9d2dc', '#69738a')}" stroke-width="1"`)).join('') +
      hcL('M399.5 52v6M404.5 52v6', dark, 1.5) +
      hcL('M381 78v2M423 78v2', dark, 3) +
      hcDome(p, 402, 28, 1.1) +
      hcSubject(p, hcCat(342, 57, 1.05, p.state === 'motion'), [324, 29, 39, 31], true) +
      hcNoSignal(p, 366, 16)
    );
  },
  // The baby's room: cot, mobile, night light, the camera on its stand
  nursery: (p) => {
    const wood = p.k('#fff', '#d5dbe6');
    const line = p.k('#d5c3ea', '#8d7fb0');
    const drawer = p.k('#cdb4e6', '#7a6b9c');
    const arm = p.k('#b89ad4', '#9b8cc0');
    const stand = p.k('#aeb8c4', '#8b98a8');
    const awake = p.state === 'motion';
    const crying = awake && p.heard === 'baby_cry';
    const face = crying
      ? `${hcL('M310.5 52.5l3 1M319.5 52.5l-3 1', '#5b3a26', 1.2)}<ellipse cx="315" cy="57" rx="2.2" ry="2" fill="#a5393f"/>${hcP('M309.5 55q-1.6 2.6 0 3.4t1.4 -1.8Z', '#58c1ff')}`
      : awake
        ? `${hcO(312.4, 53.4, 1, '#5b3a26')}${hcO(317.6, 53.4, 1, '#5b3a26')}${hcL('M313.2 56.6q1.8 1.6 3.6 0', '#5b3a26', 1)}`
        : hcL('M311 54q1.2 1 2.4 0M316.6 54q1.2 1 2.4 0M313.8 57q1.2 .8 2.4 0', '#5b3a26', 1);
    return (
      [[236, 16, 0.5], [276, 30, 0.42], [352, 14, 0.45]].map(([x, y, s]) => hcCloud(p, x, y, s, p.k(0.9, 0.55))).join('') +
      [[254, 34], [290, 12], [368, 34], [226, 40]]
        .map(([x, y]) => hcP(`M${x} ${y - 3.5}l1 2.5l2.6 .2l-2 1.7l.6 2.6l-2.2 -1.4l-2.2 1.4l.6 -2.6l-2 -1.7l2.6 -.2Z`, p.k('#ffcf5c', '#ffe9a8')))
        .join('') +
      hcConeSvg(p, 'M396 34L292 80H376Z') +
      p.box(230, 54, 40, 26, [wood, p.k('#eadff3', '#a9a6c4')], 2) +
      [58, 69].map((y) => hcR(233, y, 34, 8, drawer, 1.5) + hcO(250, y + 4, 1.2, '#fff')).join('') +
      p.glow(243, 46, 18, 15, '#ffd86b', p.k(0.3, 0.6)) +
      hcP('M247 38a8 8 0 1 0 4 11a7 7 0 0 1 -4 -11Z', '#ffd257') +
      hcAt(261, 54, 1, hcO(0, -3.5, 3.6, '#b98350') + hcO(0, -9, 3.2, '#c99360') + hcO(-2.8, -11.5, 1.4, '#b98350') + hcO(2.8, -11.5, 1.4, '#b98350')) +
      hcL('M362 80V8q0 -4 -5 -4H326v5', arm, 2) +
      `<g class="hc-mobile">${hcL('M312 9H340M313 9v8M326 9v10M339 9v8', arm, 1.4)}${hcO(313, 20, 3.4, '#ff8fa3')}${hcP('M326 20l1.4 3.2l3.4 .3l-2.6 2.2l.8 3.3l-3 -1.8l-3 1.8l.8 -3.3l-2.6 -2.2l3.4 -.3Z', '#58c1ff')}${hcO(339, 20, 3.4, '#ffcf5c')}</g>` +
      hcR(296, 62, 62, 10, p.k('#fdf6ff', '#c8c3dd'), 2) +
      hcR(300, 58, 16, 7, '#fff', 3) +
      hcO(315, 54, 7, '#f6c9a5') +
      hcL('M313 47q2 -3 4 -1', '#7a4c2c', 1.5) +
      `<g class="hc-face">${face}</g>` +
      hcP('M324 62q8 -8 32 -4v8H324Z', p.k('#a5d8ff', '#5d7fae')) +
      hcL(`M294 46H360M294 74H360${hcSeq(10, (i) => `M${298 + i * 6.5} 46V74`)}`, wood, 1.9) +
      hcL('M293.5 43V80M360.5 43V80', wood, 3.4) +
      hcL('M293.5 43V80M360.5 43V80', line, 0.6) +
      `<g class="hc-subject">${crying ? hcL('M302 40q-4 -4 -3 -9M327 40q4 -4 3 -9M297 41q-6 -6 -4 -13M332 41q6 -6 4 -13', '#ff8a00', 2, 'class="hc-cry"') : awake ? hcFrame(300, 42, 31, 27) : ''}</g>` +
      hcL('M404 78V46M394 79.5q10 -6 20 0', stand, 3) +
      hcDome(p, 404, 47, 1.3, hcP('M-6 -17l-.8 -6q2.3 -.8 3.9 3.8ZM6 -17l.8 -6q-2.3 -.8 -3.9 3.8Z', p.k('#fff', '#e3e7ed'), 'stroke="#aeb8c4" stroke-width=".6"')) +
      hcNoSignal(p, 380, 20)
    );
  },
  // The garden, a camera on battery and its solar panel, a fox
  garden: (p) => {
    const pole = p.k('#8b98a8', '#aeb8c4');
    return (
      hcSkyOrb(p, 236) +
      hcCloud(p, 334, 20, 0.75) +
      hcHills(p) +
      hcSeq(24, (i) => hcP(`M${222 + i * 10} 80V46l4.5 -4l4.5 4V80Z`, i % 2 ? p.k('#c08a55', '#6b4c34') : p.k('#a87444', '#573c28'))) +
      hcL('M222 54H462M222 70H462', p.k('#8f5f36', '#46301f'), 2) +
      hcConeSvg(p, 'M388 33L290 80H392Z') +
      hcBush(p, 228, 80, 1.3) +
      hcBush(p, 246, 80, 1) +
      [['#ff6b81', 232, 72], ['#ffd257', 241, 70], ['#ff6b81', 250, 74]].map(([c, x, y]) => hcO(x, y, 1.9, c)).join('') +
      hcL('M276 80V22', pole, 2) +
      hcP('M252 28Q276 6 300 28Q276 22 252 28Z', '#ef5b62') +
      hcP('M268 25.5Q270 14 276 14Q282 14 284 25.5Q276 23 268 25.5Z', '#fff') +
      hcR(262, 62, 28, 3, p.k('#fff', '#a5aebf'), 1.5) +
      hcL('M267 65L264 80M285 65L288 80', p.k('#e3e8ee', '#8b95a6'), 2) +
      p.box(399, 16, 8, 64, p.k(['#b98350', '#96653a'], ['#6f4f38', '#4f3726'])) +
      hcP('M390 7L418 4L424 14L396 17Z', p.k('#2459b8', '#1a3f88'), 'stroke="#cfe0ff" stroke-width="1.2"') +
      hcL('M399.5 6l6 10M409 5l6 10M393 12L421 9', '#9fc2ff', 0.8) +
      hcBullet(p, 398, 25, 1.25, -14) +
      hcSubject(p, hcFox(334, 80, 1.2), [306, 46, 60, 34]) +
      hcNoSignal(p, 362, 20) +
      hcBush(p, 420, 80, 1.1) +
      hcBush(p, 442, 80, 0.9)
    );
  },
  // The loggia: white pillars, a wooden ceiling and its string lights, two armchairs around a table, the camera under the
  // ceiling, a pigeon on the railing
  loggia: (p) => {
    const plaster = p.k(['#ffffff', '#e3e0da'], ['#5d6678', '#434b5b']);
    const inner = p.k('#cfcdcb', '#333a48');
    const beam = p.k(['#b98f62', '#8f6a45'], ['#735740', '#543e2d']);
    const rail = p.k('#425974', '#7b8fa8');
    const wood = p.k('#a87a4c', '#6b5039');
    const [sofa, light, edge] = p.k([['#bf6be0', '#8a3aad'], '#a94fcb', '#d9a0ee'], [['#8a55aa', '#5f3480'], '#74429a', '#b98ad0']);
    const clay = p.k('#e0762f', '#a5562a');
    const armchair = (x, side, cushion) =>
      `<g transform="translate(${x} 0) scale(${side} 1)">` +
      hcL('M8 72L5 79M44 72L47 79', wood, 3.4) +
      p.box(0, 43, 50, 31, sofa, 9) +
      hcR(6, 60, 43, 11, light, 5, `stroke="${edge}" stroke-width="1"`) +
      p.box(0, 54, 10, 20, sofa, 4) +
      `<g transform="rotate(-10 23 54)">${hcR(15, 47, 17, 14, cushion, 3.5)}${hcP('M19 54l4.5 -4l4.5 4l-4.5 4Z', 'none', 'stroke="#fff" stroke-width="1" opacity=".7"')}</g></g>`;
    const bulbs = Array.from({ length: 9 }, (_, i) => [234 + i * 21, 18 + 9 * Math.sin((Math.PI * (i % 4)) / 4)]);
    return (
      hcCloud(p, 296, 38, 0.6) +
      (p.night ? hcStars + hcMoon(p, 264, 33, 5) : hcSun(p, 264, 33, 6)) +
      hcHills(p) +
      hcConeSvg(p, 'M377 31L282 80H386Z') +
      hcL('M222 52H418M222 76H418', rail, 2.6) +
      hcSeq(17, (i) => hcL(`M${227 + i * 11.5} 52V76`, rail, 1.3)) +
      // The frame: ceiling, inner walls, pillars
      hcP('M222 8L230 17V80H222ZM418 8L410 17V80H418Z', inner) +
      p.box(222, 7, 196, 10, beam) +
      hcL('M222 12H418', p.k('#7d5a39', '#443224'), 0.8) +
      p.box(210, 0, 220, 8, plaster) +
      [211, 417].map((x) => p.box(x, 6, 12, 74, plaster) + hcR(x - 2, 75, 16, 5, p.k('#c9c9cb', '#6d7689'), 0.8)).join('') +
      // The string lights, lit at night
      hcL('M232 15Q276 36 318 17Q360 36 404 15', p.k('#644937', '#8a6a50'), 1) +
      bulbs.map(([x, y]) => (p.night ? p.glow(x, y, 9, 9, '#ffd257', 0.6) : '') + hcO(x, y, 2.3, p.k('#ffe9a8', '#fff6d0'), p.night ? '' : 'stroke="#c99a4a" stroke-width=".5"')).join('') +
      // The rug, the armchairs, the table and its cups
      hcR(246, 77, 152, 3, clay, 1.5) +
      hcL('M250 78.5H394', '#ffddb7', 0.8, 'stroke-dasharray="3 3"') +
      hcPlant(p, 238, 78, 1) +
      armchair(250, 1, p.k('#12a594', '#0f8577')) +
      armchair(394, -1, p.k('#e8b13a', '#b0852c')) +
      hcL('M322 65V77M314 77.5H330', rail, 2.6) +
      hcR(303, 62, 38, 4, wood, 1.8) +
      hcR(310, 56, 7, 6, '#fff', 1) +
      hcR(327, 56, 7, 6, '#fff', 1) +
      hcL('M317 57.5q3 0 0 3M327 57.5q-3 0 0 3', '#fff', 1.1) +
      hcPlant(p, 405, 79, 0.72) +
      hcL('M388 16v8', p.k('#7b8794', '#aeb8c4'), 3.2) +
      hcBullet(p, 392, 22, 1.2, -14) +
      hcSubject(p, hcPigeon(324, 51, 1.05), [306, 25, 38, 30]) +
      hcNoSignal(p, 356, 34)
    );
  },
  // The driveway, the camera over the garage door, the car
  garage: (p) => {
    const slat = p.k('#b6c1cd', '#5d6779');
    return (
      hcSkyOrb(p, 234) +
      hcCloud(p, 262, 17, 0.75) +
      hcHills(p) +
      hcTree(p, 226, 80, 0.95) +
      hcBush(p, 246, 80, 1.2) +
      p.box(340, 20, 120, 60, p.k(['#fdf3e3', '#e8d5b8'], ['#5b6272', '#474d5c'])) +
      p.bricks(340, 20, 120, 60, p.k('#dcc6a4', '#3d4350'), 16, 8) +
      hcP('M330 22L340 6H460V22Z', p.k('#d9603b', '#8a3b22')) +
      hcL('M331 22H460', p.k('#b64a29', '#6b2c18'), 2.4) +
      hcR(357, 32, 62, 48, p.k('#7b8794', '#2c3340'), 1.5) +
      p.box(360, 35, 56, 45, p.k(['#ffffff', '#dbe3ec'], ['#a5aebf', '#7f899b'])) +
      hcL('M360 46H416M360 57H416M360 68H416', slat, 1.2) +
      hcSeq(4, (i) => hcR(364 + i * 12.7, 38, 9.5, 5.5, p.k('#a9d5f2', '#ffd86b'), 0.8)) +
      hcR(383, 74, 10, 2, '#5d6b7c', 1) +
      hcConeSvg(p, 'M336 32L262 80H342Z') +
      hcL('M352 22v5', p.k('#7b8794', '#aeb8c4'), 2.6) +
      hcBullet(p, 352, 24, 1.3, -14) +
      hcSubject(p, hcCar(p, 292, 81, 1.18), [265, 43, 54, 38], true) +
      hcNoSignal(p, 312, 24)
    );
  },
  // The monitoring desk: indoors and outdoors on one screen, the image in alert outlined
  mixed: (p) => {
    const at = (i) => [272 + (i % 2) * 50, 9 + (i > 1 ? 28 : 0)];
    const images = [
      hcR(0, 0, 46, 25, '#cfe6da') + hcR(4, 4, 10, 9, '#9fd3f5') + hcR(20, 11, 18, 7, '#f4a259', 2) + hcR(0, 18, 46, 7, '#c79a6b'),
      hcR(0, 0, 46, 25, '#a9d8f7') + hcP('M0 15q12 -7 24 -2t22 -2v14H0Z', '#7cc05a') + hcO(38, 6, 3, '#ffd257') + hcL('M10 25V13M16 25V13M22 25V13M28 25V13M8 14H30', '#3d4b5e', 1.3),
      hcR(0, 0, 46, 25, '#e9d9f4') + hcR(12, 11, 22, 2, '#fff') + hcSeq(5, (i) => hcR(13 + i * 4.7, 11, 1.4, 9, '#fff')) + hcR(12, 18, 22, 2, '#fff') + hcO(38, 6, 2.6, '#ffd257') + hcR(0, 20, 46, 5, '#d9b58d'),
      hcR(0, 0, 46, 25, '#dfe7ef') + hcR(6, 4, 34, 17, '#fff') + hcL('M6 9H40M6 14H40', '#b6c1cd') + hcR(0, 20, 46, 5, '#8b949e') + hcCar(p, 23, 24, 0.52),
    ];
    // What a screen shows over its image: nothing while it films, a shut eye in privacy, no signal offline
    const over =
      p.state === 'privacy'
        ? hcR(0, 0, 46, 25, '#2c3642', 0, 'opacity=".94"') + hcL('M16 11q7 6 14 0M18 14.5l-1.5 2M23 15.5v2.5M28 14.5l1.5 2', '#aeb8c4', 1.5)
        : p.state === 'offline'
          ? hcR(0, 0, 46, 25, '#2c3642', 0, 'opacity=".94"') + hcL('M18.5 8l9 9M27.5 8l-9 9', '#e5484d', 1.7)
          : (p.night ? hcR(0, 0, 46, 25, '#0b1730', 0, 'opacity=".28"') : '') + hcLed(p, 42, 21.5, 1.5);
    const alert = p.state !== 'motion' ? -1 : p.heard === 'baby_cry' ? 2 : 1;
    const walker = alert === 1 ? hcAt(at(1)[0] + 37, at(1)[1] + 24.5, 0.44, hcPerson(0, 0, 1)) : '';
    return (
      hcR(226, 34, 34, 2.6, p.k('#c99a68', '#7a5a40'), 1) +
      hcPlant(p, 234, 34, 0.62) +
      hcR(246, 22, 11, 12, p.k('#fff', '#a5aebf'), 0.8, 'stroke="#b8895a" stroke-width="1.2"') +
      hcO(251.5, 28, 2.6, '#7fb89a') +
      p.glow(320, 38, 76, 46, '#58a6ff', p.watching ? p.k(0.12, 0.35) : 0) +
      hcR(266, 3, 108, 63, '#1d2530', 4) +
      images.map((image, i) => hcAt(...at(i), 1, `${image}<g class="hc-over">${over}</g>`)).join('') +
      `<g class="hc-subject hc-inscreen">${walker}</g><g class="hc-alert">${alert < 0 ? '' : `<rect class="hc-frame" x="${at(alert)[0] - 0.5}" y="${at(alert)[1] - 0.5}" width="47" height="26" rx="1"/>`}</g>` +
      hcP('M313 66h14l3 6h-20Z', '#2c3642') +
      hcR(228, 72, 198, 4, p.k('#c99a68', '#7a5a40'), 1) +
      hcL('M236 76v4M418 76v4', p.k('#a97a49', '#5b4130'), 4) +
      p.box(384, 56, 38, 16, ['#3a4554', '#222b36'], 2) +
      [[388, '#43c463'], [393, '#43c463'], [398, '#ff9f43']].map(([x, c]) => hcO(x, 61, 1.3, c)).join('') +
      hcL('M388 67H410', '#6b7786', 1.4) +
      hcO(416, 64, 3, '#4a5563', 'stroke="#8b98a8" stroke-width=".8"') +
      hcR(402, 0, 16, 2.6, p.k('#7b8794', '#aeb8c4'), 1) +
      hcL('M410 0v10', p.k('#7b8794', '#aeb8c4'), 3.2) +
      hcBullet(p, 412, 10, 1.3, -12) +
      hcNoSignal(p, 392, 44) +
      hcR(238, 63, 9, 9, '#ef5b62', 1.5) +
      hcL('M247 65.5q4 0 4 2.5t-4 2.5', '#ef5b62', 1.6)
    );
  },
};

// The picture of a place, its floor strip after it. scene: one of HC_SCENES but auto; heard: the kind of the sound
// heard (a baby crying is drawn). `uid` keeps each card's gradient ids apart.
export function hcSceneSvg(state, uid, { scene = 'indoor', night = false, heard = null } = {}) {
  const place = Object.hasOwn(HC_PLACES, scene) ? scene : 'indoor';
  return (
    `<svg class="hc-scene ${state}" data-scene="${place}" viewBox="200 0 260 80" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">` +
    `${HC_PLACES[place](hcPen(night, state, heard, uid))}</svg><div class="hc-ground" aria-hidden="true"></div>`
  );
}
