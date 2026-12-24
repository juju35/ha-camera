// ---------------------------------------------------------------------------
// The places of the illustrated header: the wall, the floor and the picture of each
// ---------------------------------------------------------------------------
import { cameraScene, deskScene } from "./scene-cameras.js";
import { SKY_WALLS, WALLS, countIds, floorSvg, mixHex, scenePalette, wallSvg } from "./scene-kit.js";

// The wall and the floor of each place.
const HC_WALLS = {
  outdoor: ['sky', 'road'],
  indoor: ['mint', 'parquet'],
  living_room: ['warm', 'parquet'],
  bedroom: ['lilac', 'parquet'],
  mixed: ['azure', 'parquet'],
  nursery: ['mint', 'parquet'],
  garden: ['sky', 'lawn'],
  loggia: ['sky', 'deck'],
  garage: ['sky', 'road'],
  neutral: ['plain', 'parquet'],
  kitchen: ['cool', 'tiles'],
  dining_room: ['peach', 'parquet'],
  kids_room: ['peach', 'parquet'],
  teen_room: ['ice', 'parquet'],
  guest_room: ['warm', 'parquet'],
  office: ['ice', 'parquet'],
  hallway: ['hall', 'parquet'],
  entryway: ['warm', 'tiles'],
  laundry: ['cool', 'tiles'],
  game_room: ['peach', 'parquet'],
  home_cinema: ['lilac', 'parquet'],
  gym: ['aqua', 'concrete'],
  workshop: ['hall', 'concrete'],
  cellar: ['stone', 'concrete'],
  attic: ['attic', 'parquet'],
  veranda: ['sky', 'tiles'],
  terrace: ['sky', 'deck'],
  pool: ['sky', 'concrete'],
};
const HC_FLOORS = { parquet: 'warm', deck: 'azure', lawn: 'sky', road: 'road', tiles: 'cool', concrete: 'front' };
const hcPalette = (scene, night) => {
  const [wall, floor] = HC_WALLS[scene];
  return scenePalette([...WALLS[wall].slice(0, 2), ...WALLS[HC_FLOORS[floor]].slice(2)], night);
};

// Each picture is drawn once for each state it is shown in: the header is redrawn at every state change of the house.
const hcDrawn = new Map();
const hcOnce = (layer, key, draw) => {
  if (!hcDrawn.has(key)) {
    countIds(layer);
    // Half a hundredth of a pixel is enough.
    hcDrawn.set(key, draw().replace(/-?\d*\.\d{3,}/g, (v) => String(Number(Number(v).toFixed(2)))));
  }
  return hcDrawn.get(key);
};

// The picture of a place: its wall and its floor over the whole banner, then its scene at the right. scene: one of
// HC_SCENES but auto; heard: the kind of the sound heard (a baby crying is drawn). `uid` keeps each card's gradient ids apart.
export function hcSceneSvg(state, uid, { scene = 'indoor', night = false, heard = null } = {}) {
  const place = Object.hasOwn(HC_WALLS, scene) ? scene : 'indoor';
  const cry = heard === 'baby_cry' ? heard : null;
  const k = hcPalette(place, night);
  const walls = hcOnce(`w${uid}-`, `${uid} ${place} ${night}`, () => wallSvg(k, HC_WALLS[place][0]) + floorSvg(k, HC_FLOORS[HC_WALLS[place][1]]));
  const art = hcOnce(`s${uid}-`, `${uid} ${place} ${night} ${state} ${cry}`, () => (place === 'mixed' ? deskScene(k, state, cry) : cameraScene(k, place, state, cry)));
  return (
    `<svg class="hc-walls" width="100%" height="90" aria-hidden="true" focusable="false"><svg x="100%" overflow="visible"><g transform="translate(-456 0)">${walls}</g></svg></svg>` +
    `<svg class="hc-scene ${state}" data-scene="${place}" viewBox="200 -30 256 120" aria-hidden="true" focusable="false">${art}</svg>`
  );
}
// What is behind the walls, for a bar taller than them (the panel on a phone): the colour of their top.
export const hcPlaceStyles = () =>
  Object.entries(HC_WALLS)
    .flatMap(([scene, [wall]]) =>
      [false, true].map((night) => {
        const { wall: c } = scenePalette(WALLS[wall], night);
        return `.s-${scene}${night ? '.night' : ''} { background: ${SKY_WALLS.includes(wall) ? mixHex(c, night ? '#0c1730' : '#8fc9f2', 0.75) : c}; }`;
      }),
    )
    .join(' ');
