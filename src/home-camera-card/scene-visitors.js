// ---------------------------------------------------------------------------
// Who passes in front of the camera: a cat, a pigeon, a fox, a mouse, a hedgehog, a duck
// ---------------------------------------------------------------------------

const hcR = (x, y, w, h, fill, r = 0, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"${r ? ` rx="${r}"` : ''} ${extra}/>`;
const hcP = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const hcL = (d, stroke, w = 1, extra = '') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const hcO = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const hcAt = (x, y, s, body, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})"${extra}>${body}</g>`;
// Curled up asleep, or up and about
export const hcCat = (x, y, s, up) => {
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
export const hcPigeon = (x, y, s) =>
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
export const hcFox = (x, y, s) => {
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
// A mouse on its way, a piece of cheese in front of it
export const hcMouse = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    `<ellipse cx="0" cy="0" rx="14" ry="1.4" fill="#000" opacity=".18"/>${hcL('M10 -3q7 1 7 -5t5 -4', '#d99a94', 1.3)}${hcP('M-12 -4.5q3 -9 13 -9q11 0 11 8.500q0 4 -5 4h-13q-5 -.5 -6 -3.500Z', '#8f98a6')}` +
      hcP('M-6 -2q8 2.500 17 .4l-2 .6h-13Z', '#c5ccd6') +
      hcO(-3.5, -13, 3.6, '#7b8494') +
      hcO(-3.5, -12.8, 2.2, '#f0b6b0') +
      hcO(-8, -7.4, 1, '#24303d') +
      hcO(-8.3, -7.7, 0.35, '#fff') +
      hcO(-12.2, -4.6, 1.1, '#e58d86') +
      hcL('M-11 -5.500l-4 -2M-11 -4l-4.500 .2', '#5f6778', 0.5) +
      hcL('M-5 -1.500v1.200h-2M6 -1.500v1.200h-2', '#d99a94', 1.2) +
      hcP('M-21 0v-4l6 -2.500v6.500Z', '#ffc93c') +
      hcO(-18, -2, 0.9, '#e0a020'),
  );
// A hedgehog out for the evening
export const hcHedgehog = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    `<ellipse cx="0" cy="0" rx="16" ry="1.5" fill="#000" opacity=".18"/>${hcP('M-7 -3l-2 -4l1 -1l-1.500 -4l3 .5l0 -4l3.500 1.500l1 -3.500l3 2.500l2.500 -3l1.800 3.300l3.600 -1.600l.4 3.700l3.700 .2l-1.200 3.300l2.700 2l-2.600 2.100l1 2.500h-18Z', '#6b4a33')}` +
      hcL('M-3 -6l-1.500 -4M1 -7l-.6 -5M5 -7l.8 -5M9 -6l2 -4M-1 -4l-1 -2.500M3 -4v-3M7 -4l.8 -2.600', '#a98560', 1) +
      hcP('M-6 -9.500q-7 1 -11 6.500q-1 2.500 3 2.600h9q3 -4 -1 -9.100Z', '#dcb78c') +
      hcO(-9.5, -5.6, 1, '#24303d') +
      hcO(-9.8, -5.9, 0.35, '#fff') +
      hcO(-16.8, -2.8, 1.4, '#24303d') +
      hcP('M-6.500 -9a2 2 0 0 1 2.600 2.400l-2.600 .6Z', '#b98a5e') +
      hcL('M-6 -.8v.6M-1 -.8v.6M5 -.8v.6M10 -.8v.6', '#8a6038', 2),
  );
// A duck by the water, its feet at x, y
export const hcDuck = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    `<ellipse cx="1" cy="0" rx="12" ry="1.3" fill="#000" opacity=".16"/>${hcL('M0 -4V-.6h-3M5 -4V-.6h-3', '#f08c1e', 1.5)}${hcP('M-7 -11q0 8.500 9 8.500q11 0 14 -11q-4 1.500 -7 1q-4 -3 -8 -2.500Z', '#e9e4da')}` +
      hcP('M-8 -11q3 -4 9 -3l1 9q-8 1 -10 -6Z', '#8a5a3c') +
      hcP('M-1 -10q8 -3 13 1q-5 6 -11 4q-3 -1.500 -2 -5Z', '#b9b2a4') +
      hcL('M3 -8q4 1 7 -1M4 -6.200q3 .6 5 -.6', '#8f8878', 0.8) +
      hcP('M-9.500 -12q-3 -10 4 -10.500q6.500 .5 5 7l-1.200 3.500q-4 1.500 -7.800 0Z', '#2f7d5b') +
      hcL('M-8.600 -11.600q3.600 1.400 7 0', '#fff', 1.3) +
      hcP('M-9 -19q-6 .4 -7.500 2.400q3 1.600 7.700 .8Z', '#f2b03d') +
      hcO(-6, -18.6, 0.9, '#1b2430') +
      hcO(-6.3, -18.9, 0.3, '#fff'),
  );
