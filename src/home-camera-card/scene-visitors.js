// ---------------------------------------------------------------------------
// Who passes in front of the camera: a cat, a pigeon, a fox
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
