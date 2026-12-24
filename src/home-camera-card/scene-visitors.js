// ---------------------------------------------------------------------------
// Who passes in front of the camera: a cat, a dog, a fox, a mouse, a hedgehog, a duck, a pigeon
// Each stands on 0, 0, about 50 high; hcAt() places it.
// ---------------------------------------------------------------------------

const hcP = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const hcL = (d, stroke, w = 1, extra = '') =>
  `<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const hcO = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`;
const hcAt = (x, y, s, body, extra = '') => `<g transform="translate(${x} ${y}) scale(${s})"${extra}>${body}</g>`;
const hcE = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
// A drawing and its mirror image
const hcBoth = (body) => body + `<g transform="scale(-1 1)">${body}</g>`;
const hcShade = (w, x = 0) => hcE(x, 0.4, w, 2.2, '#000', 'opacity=".18"');
const hcEye = (x, y, r = 2.4, iris = undefined) =>
  (iris ? hcO(x, y, r + 0.7, iris) : '') +
  hcE(x, y, +(r * (iris ? 0.62 : 0.86)).toFixed(2), r, '#231f2b') +
  hcO(+(x + r * 0.32).toFixed(2), +(y - r * 0.38).toFixed(2), +(r * 0.34).toFixed(2), '#fff') +
  hcO(+(x - r * 0.3).toFixed(2), +(y + r * 0.4).toFixed(2), +(r * 0.17).toFixed(2), '#fff', 'opacity=".8"');
const hcCheeks = (x, y, r = 2.6) => hcBoth(hcE(x, y, r, +(r * 0.62).toFixed(2), '#f58a8a', 'opacity=".38"'));
const hcWhiskers = (y, c) => hcBoth(hcL(`M8 ${y}l8 -1.6M8 ${y + 1.8}l8.4 .5`, c, 0.6, 'opacity=".9"'));
// The cat, sitting when something moves, else curled up asleep
const hcCatHead = (asleep) => {
  const a = '#8f98aa',
    d = '#6a7385',
    w = '#f6f3ef';
  return (
    hcBoth(
      hcP('M4 -44C7 -48 10.5 -51.5 12.3 -51.5C14 -51.5 14.6 -44 14 -36Z', a) +
        hcP('M7.2 -44.5C9 -47 11 -48.8 11.7 -48.6C12.6 -48.2 12.8 -44 12.2 -40Z', '#f2b1ae'),
    ) +
    hcE(0, -35.5, 15, 12.2, a) +
    hcL('M0 -47.4v4.6M-4.2 -46.8l1.1 3.8M4.2 -46.8l-1.1 3.8', d, 1.7) +
    hcBoth(hcL('M14.3 -36l-3.6 .5M13.8 -32.6l-3.2 -.2', d, 1.4)) +
    hcP('M0 -37C-3 -37 -8.5 -33.5 -8 -29.5C-7.6 -25.6 -3 -24.2 0 -24.2S7.6 -25.6 8 -29.5C8.5 -33.5 3 -37 0 -37Z', w) +
    hcCheeks(10, -31) +
    (asleep ? hcBoth(hcL('M4 -35.5q2.6 2.2 5.2 0', '#3a3f4c', 1.2)) : hcEye(-6.6, -36, 2.7, '#8fd06a') + hcEye(6.6, -36, 2.7, '#8fd06a')) +
    hcP('M-1.9 -32.2h3.8q0 1.9 -1.9 2.5q-1.9 -.6 -1.9 -2.5Z', '#e98b8b') +
    hcL('M0 -29.8v1.3M0 -28.5q-1.6 1.8 -3.4 .6M0 -28.5q1.6 1.8 3.4 .6', '#6d5f63', 0.8) +
    hcWhiskers(-30.5, '#dfe3ea')
  );
};
const hcCatSitting = () => {
  const a = '#8f98aa',
    d = '#6a7385',
    w = '#f6f3ef';
  return (
    hcShade(18) +
    hcL('M11 -4C24 -2 25 -12 21.5 -18', a, 5.4) +
    hcL('M23 -14.5L21.5 -18', d, 5.4) +
    hcP('M0 -28C-10 -28 -14.5 -12 -14.5 -4.5Q-14.5 0 -9 0H9Q14.5 0 14.5 -4.5C14.5 -12 10 -28 0 -28Z', a) +
    hcBoth(hcL('M13.6 -11l-4 1M12 -16l-3.4 1.2', d, 1.5)) +
    hcP('M0 -26C-6 -26 -7.5 -14 -5.5 -7Q0 -3.5 5.5 -7C7.5 -14 6 -26 0 -26Z', w) +
    hcBoth(hcE(5.2, -2.2, 4.7, 3, w) + hcL('M4 -.9v-1.4M6.4 -.9v-1.4', '#b9b3b0', 0.7)) +
    hcCatHead(false)
  );
};
const hcCatAsleep = () => {
  const a = '#8f98aa',
    d = '#6a7385';
  return (
    hcShade(24, 3) +
    hcP('M-14 0C-18 -14 -4 -24 9 -22.5C22 -21 28 -10 25 -3Q24 0 19 0Z', a) +
    hcL('M8 -21.8q-1 4 1 7M14 -20.5q-.6 4 1.6 6.4M19.5 -17q-.4 3 1.6 5', d, 1.6) +
    hcL('M23 -3.6C14 3 2 -.6 -4 -3', a, 5.4) +
    hcL('M0 -2.3L-4 -3', d, 5.4) +
    hcAt(-9, 24.5, 1, hcCatHead(true))
  );
};
// The dog, sitting, its tongue out
const hcDogHead = () => {
  const a = '#c98a4b',
    d = '#8a5630',
    w = '#fbf1e2';
  return (
    hcE(0, -35, 14, 13, a) +
    hcP('M0 -48C-3 -48 -4 -40 -3 -34H3C4 -40 3 -48 0 -48Z', w) +
    hcBoth(hcP('M8 -47C15 -50 20.5 -43 20 -33.5C19.7 -27 14.5 -25.5 13 -30C12 -34 13 -39 8 -47Z', d)) +
    hcP('M0 -36C-6 -36 -10 -31.5 -9 -27C-8.3 -23 -3.5 -21.5 0 -21.5S8.3 -23 9 -27C10 -31.5 6 -36 0 -36Z', w) +
    hcEye(-6, -37, 2.5) +
    hcEye(6, -37, 2.5) +
    hcBoth(hcL('M4 -42q2 -1.5 4 -.4', d, 1.1)) +
    hcCheeks(11, -31) +
    hcE(0, -32.6, 3.7, 2.6, '#2b2226') +
    hcE(-1, -33.5, 1.2, 0.7, '#fff', 'opacity=".6"') +
    hcP('M-2.6 -26.6h5.2v3.6a2.6 2.9 0 0 1 -5.2 0Z', '#ef7f86') +
    hcL('M0 -26v3.5', '#d4626c', 0.7) +
    hcL('M0 -30v2.2M0 -27.8q-2.4 2.5 -5.2 .7M0 -27.8q2.4 2.5 5.2 .7', '#6b4630', 1)
  );
};
export const hcDog = (x, y, s) => {
  const a = '#c98a4b',
    d = '#8a5630',
    w = '#fbf1e2';
  return hcAt(
    x,
    y,
    s,
    hcShade(19) +
      hcL('M12 -7C20 -7 23 -13 22 -19', a, 5) +
      hcP('M0 -28C-11 -27 -15.5 -12 -15.5 -4.5Q-15.5 0 -10 0H10Q15.5 0 15.5 -4.5C15.5 -12 11 -27 0 -28Z', a) +
      hcP('M0 -24C-6 -24 -7.5 -13 -5 -5H5C7.5 -13 6 -24 0 -24Z', w) +
      hcBoth(hcE(6.2, -2.3, 5.2, 3.2, w) + hcL('M4.8 -.9v-1.5M7.6 -.9v-1.5', '#c9b39a', 0.7)) +
      hcP('M-9.5 -23.5Q0 -17.5 9.5 -23.5L9.5 -20.5Q0 -14.5 -9.5 -20.5Z', '#e5484d') +
      hcO(0, -16.3, 2.5, '#ffce4a', 'stroke="#d79a1c" stroke-width=".6"') +
      hcDogHead(),
  );
};
// A fox in the garden
const hcFoxHead = () => {
  const a = '#ee7f33',
    w = '#fff6ec',
    b = '#4a2c22';
  return (
    hcBoth(
      hcP('M3.5 -43C7 -49 11 -54 13.2 -53.5C15.5 -53 16 -43 14.5 -34Z', a) +
        hcP('M10 -49.5C11.5 -52 12.6 -53.5 13.2 -53.5C14.5 -53.2 15.2 -50 15.3 -46.5Z', b) +
        hcP('M7.5 -44C9.5 -47 11 -48.3 12 -48C13 -47.6 13.2 -43.5 12.6 -39.5Z', '#5d382b'),
    ) +
    hcP('M0 -46.5C-9 -46.5 -16.5 -40.5 -16.5 -34C-16.5 -29 -6 -21 0 -21S16.5 -29 16.5 -34C16.5 -40.5 9 -46.5 0 -46.5Z', a) +
    hcBoth(hcP('M16.5 -34C16.5 -29 6 -21 0 -21C0 -27 2 -31.5 6.5 -32.5C10.5 -33.4 14 -36.5 16 -36.5Q16.5 -35 16.5 -34Z', w)) +
    hcEye(-6.2, -35.5, 2.5) +
    hcEye(6.2, -35.5, 2.5) +
    hcBoth(hcL('M8.6 -37.2l1.8 -1.2', b, 1)) +
    hcCheeks(10.5, -29.5) +
    hcE(0, -24.2, 2.7, 2.1, '#2b2226') +
    hcE(-0.7, -24.9, 0.9, 0.5, '#fff', 'opacity=".6"')
  );
};
export const hcFox = (x, y, s) => {
  const a = '#ee7f33',
    w = '#fff6ec',
    b = '#4a2c22';
  return hcAt(
    x,
    y,
    s,
    hcShade(23, 3) +
      hcP('M9 -2C17 2 30 -3 30 -15C30 -24 24 -29 22.5 -29C21.5 -21 13 -17 9 -8Z', a) +
      hcP('M22.5 -29C24 -29 30 -24 30 -15.5C27 -17.5 22 -18.5 19.8 -21.5C21.5 -24 22.2 -26.5 22.5 -29Z', w) +
      hcP('M0 -27C-9 -27 -13 -12 -13 -4.5Q-13 0 -8.5 0H8.5Q13 0 13 -4.5C13 -12 9 -27 0 -27Z', a) +
      hcP('M0 -25C-6.5 -24 -7 -13 -4 -7Q0 -4.5 4 -7C7 -13 6.5 -24 0 -25Z', w) +
      hcBoth(hcP('M1.2 -8.5H8.6V-2.5Q8.6 0 5.8 0H3.6Q1.2 0 1.2 -2.2Z', b)) +
      hcFoxHead(),
  );
};
// A mouse in the cellar, a piece of cheese in its paws
const hcMouseHead = () => {
  const a = '#a5adba',
    p = '#f6bcb8';
  return (
    hcBoth(hcO(11.5, -34.5, 8.6, a) + hcO(11.7, -34, 5.7, p)) +
    hcP('M0 -34C-8 -34 -12 -28 -12 -23C-12 -17.5 -5 -13.5 0 -13.5S12 -17.5 12 -23C12 -28 8 -34 0 -34Z', a) +
    hcP('M0 -24C-4 -24 -6.5 -20 -6 -17Q-4 -13.5 0 -13.5T6 -17C6.5 -20 4 -24 0 -24Z', '#eef0f4') +
    hcEye(-5, -24.5, 2.2) +
    hcEye(5, -24.5, 2.2) +
    hcCheeks(8.5, -20, 2.3) +
    hcE(0, -20, 2.1, 1.6, '#ee8f94') +
    hcL('M0 -18.4v1M0 -17.4q-1.2 1.2 -2.5 .3M0 -17.4q1.2 1.2 2.5 .3', '#6d6570', 0.7) +
    hcBoth(hcL('M6 -19l7 -1.2M6 -17.6l7 .6', '#7d8594', 0.5))
  );
};
export const hcMouse = (x, y, s) => {
  const a = '#a5adba';
  return hcAt(
    x,
    y,
    s,
    hcShade(19, 2) +
      hcL('M9 -2.5C20 1 24 -6 19.5 -9.5C17.5 -11 16 -9 17.5 -7.5', '#eaa3a0', 1.7) +
      hcP('M0 -18C-8 -18 -11 -9 -11 -4Q-11 0 -7 0H7Q11 0 11 -4C11 -9 8 -18 0 -18Z', a) +
      hcE(0, -6.5, 6.5, 6, '#eef0f4') +
      hcBoth(hcE(6, -0.9, 4, 1.5, '#eaa3a0')) +
      hcMouseHead() +
      hcAt(
        0,
        1,
        1,
        hcP('M-6.5 -5.5L5.5 -9.5Q7 -8 7 -5.5Z', '#ffe08a') +
          hcP('M-6.5 -5.5H7V-1.5H-6.5Z', '#ffc93c') +
          hcO(-2.5, -3.5, 1.1, '#e6a51f') +
          hcO(2.8, -3, 0.9, '#e6a51f'),
      ) +
      hcBoth(hcE(6.3, -5.8, 1.9, 1.6, '#eaa3a0')),
  );
};
// A hedgehog out for the evening
const hcSpikes = (n, cx, cy, r1, r2, a0, a1, c) => {
  let d = '';
  for (let i = 0; i <= n * 2; i++) {
    const t = ((a0 + ((a1 - a0) * i) / (n * 2)) * Math.PI) / 180,
      r = i % 2 ? r2 : r1;
    d += `${i ? 'L' : 'M'}${(cx + r * Math.cos(t)).toFixed(1)} ${(cy + r * Math.sin(t) * 0.95).toFixed(1)}`;
  }
  return hcP(d + 'Z', c);
};
export const hcHedgehog = (x, y, s) => {
  const c = '#f1d3ab';
  return hcAt(
    x,
    y,
    s,
    hcShade(19) +
      hcSpikes(17, 0, -18, 17, 22.5, 150, 390, '#5a3d2b') +
      hcSpikes(15, 0, -18, 13.5, 19, 155, 385, '#7d573c') +
      hcSpikes(12, 0, -19, 10, 15.5, 165, 375, '#a37a55') +
      hcP('M-15 -10C-16 -2 -9 0 0 0S16 -2 15 -10C15 -18 9 -26 0 -26S-15 -18 -15 -10Z', c) +
      hcP('M-9.5 -21.5C-7 -26 -3 -25 0 -22.5C3 -25 7 -26 9.5 -21.5C6 -28.5 -6 -28.5 -9.5 -21.5Z', '#7d573c') +
      hcBoth(hcO(11.5, -21, 3.2, '#c99a6c') + hcO(11.5, -20.8, 1.8, '#e9b59a')) +
      hcEye(-5.6, -15.5, 2.3) +
      hcEye(5.6, -15.5, 2.3) +
      hcCheeks(9.6, -10.8, 2.4) +
      hcE(0, -11.8, 2.8, 2.2, '#2b2226') +
      hcE(-0.8, -12.5, 0.9, 0.55, '#fff', 'opacity=".65"') +
      hcL('M0 -9.6v1M0 -8.6q-1.6 1.6 -3.3 .4M0 -8.6q1.6 1.6 3.3 .4', '#7a5238', 0.8) +
      hcBoth(hcE(5.5, -1, 3.6, 1.7, '#d9ae80')),
  );
};
// A mallard by the water, looking left
export const hcDuck = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    hcShade(19, 2) +
      hcL('M0 -6V-1M6.5 -6V-1', '#ef8b1d', 2) +
      hcP('M-4.5 0Q-1.5 -2.6 1 0ZM2 0Q5 -2.6 7.5 0Z', '#ef8b1d', 'stroke="#ef8b1d" stroke-width="1" stroke-linejoin="round"') +
      hcP('M-13 -17C-14 -7 -5 -4 4 -4C15 -4 21 -11 25 -20.5C21.5 -19.5 18 -20 15.5 -21C9 -23.5 -4 -25 -13 -17Z', '#ece7de') +
      hcP('M25 -20.5C23 -15.5 20 -10.5 15.5 -7.5C15.5 -13 17.5 -18 20 -20C22 -19.7 23.5 -20 25 -20.5Z', '#3a3f4c') +
      hcL('M20.5 -20.2q3.6 -2 2.6 -4.4', '#3a3f4c', 1.5) +
      hcP('M-13 -17C-14 -8.5 -8 -5 -2.5 -4.3C.5 -10 0 -17 -3.5 -21.3C-7 -21 -10.5 -19.6 -13 -17Z', '#8b5a3c') +
      hcP('M-1 -15.5C5 -20.5 14 -19 18.5 -15C14 -8 5 -6.5 .8 -9.5C-1 -11 -1.8 -13.5 -1 -15.5Z', '#bdb5a6') +
      hcP('M8.5 -9.3C12.5 -10 16 -12 18.5 -15C15.5 -16.5 12 -15.5 9 -13Z', '#3f63c9') +
      hcL('M3 -13.5q5 1 9.5 -2M4 -11q3.5 .6 6.5 -.8', '#958c7c', 0.9) +
      hcP('M-13.5 -17C-17 -24 -19 -30 -17 -35C-15 -40.5 -6 -41.5 -2.5 -36C.5 -31 -1.5 -26.5 -2.7 -20.5C-5.5 -18 -10 -16.5 -13.5 -17Z', '#1f7a57') +
      hcP('M-15.5 -33C-14 -38.5 -7.5 -39 -4.5 -35.5C-7 -33 -12 -31.5 -15.5 -33Z', '#3aa27a', 'opacity=".7"') +
      hcL('M-14.2 -19.5C-10.5 -18 -6 -19 -2.6 -21.8', '#fff', 2.2) +
      hcP('M-16.8 -32.5C-21 -32.8 -26 -31.5 -26.8 -29.2C-24.5 -27.3 -20 -27 -16.3 -28.2Z', '#f6b52e') +
      hcL('M-26 -29.2q4.6 .6 9.3 -.9', '#c98812', 0.8) +
      hcEye(-11.5, -33, 2.1),
  );
// A pigeon, looking left
export const hcPigeon = (x, y, s) =>
  hcAt(
    x,
    y,
    s,
    hcShade(17, 2) +
      hcL('M-1.5 -6V-1M4.5 -6V-1M-5 -.4h5M1 -.4h5', '#e0705f', 1.7) +
      hcP('M12 -17L31 -10.5C31.5 -9 30 -7.5 28.5 -7.5L10 -8.5Z', '#6c7789') +
      hcL('M28.5 -11.3l-1.8 3.6', '#3a4252', 2) +
      hcP(
        'M-14 -22C-15 -10 -7 -4.5 3 -4.5C11 -4.5 16 -9 20 -13.5C13 -21 5 -22 0 -24.5C-3 -27 -4 -31 -4.5 -34C-6 -38.5 -15 -38.5 -15.7 -32.5C-16 -29 -14 -26 -14 -22Z',
        '#a3afc2',
      ) +
      hcP('M-14.2 -26C-10 -23.5 -5.5 -23.5 -1.5 -25.5C1 -23.5 2.5 -21 1.5 -18.5C-3.5 -16 -10.5 -17 -14 -20Z', '#4fae8f') +
      hcP('M-14.2 -22.5C-9.5 -19.5 -3.5 -19.5 1.8 -21.5C2.2 -20.5 2 -19.3 1.5 -18.5C-3.5 -16 -10.5 -17 -14 -20Z', '#9a6fc0', 'opacity=".85"') +
      hcP('M-2 -17.5C6 -22 15 -18.5 20.5 -13C14.5 -7.5 5 -6.5 0 -10C-2.5 -12 -3.2 -15 -2 -17.5Z', '#c3ccda') +
      hcL('M9.5 -17.5Q12.5 -13.5 10.5 -8.8M14.5 -16Q16.8 -13 15.5 -10', '#4c5668', 2) +
      hcP('M-15.2 -34C-14 -38.5 -7 -38.5 -5 -34.5C-8 -32.5 -12 -32 -15.2 -34Z', '#8794a9') +
      hcP('M-15.6 -33.3L-21.5 -30.5Q-19 -29 -15.3 -29.8Z', '#4a4f5c') +
      hcE(-15.8, -33, 1.7, 1.3, '#f4f1ec') +
      hcO(-10.5, -32.5, 2.5, '#f08a3c') +
      hcO(-10.5, -32.5, 1.4, '#231f2b') +
      hcO(-10, -33.1, 0.55, '#fff'),
  );
export const hcCat = (x, y, s, up) => hcAt(x, y, s, up ? hcCatSitting() : hcCatAsleep());
