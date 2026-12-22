// ── Which place the illustrated header shows ─────────────────────────────────
// `scene: auto` (default) reads where each camera is: its name, else its area, else a baby crying detection, else its
// entity id. One place for every camera: that place; several rooms: indoors; several places: the monitoring desk (mixed);
// none recognised: indoors.
import { hcSoundKind } from "./entity-discovery.js";

export const HC_SCENES = ['auto', 'outdoor', 'indoor', 'living_room', 'bedroom', 'mixed', 'nursery', 'garden', 'loggia', 'garage'];

// Beginnings of words, in the card's languages, without accents ("$": the whole word; "~": the end of a word). The
// first place that matches wins: a garden gate is in the garden, the baby's room is a nursery before a bedroom.
const HC_PLACE_WORDS = {
  nursery:
    'nursery baby babies newborn crib cot$ bebe bebi berceau neonat cameretta cuna$ bercario niemowl wieg$ csecsemo miminko kojen dojcen dojenc beba$ бебе беба$ бебета младен малыш немовл μωρ βρεφ',
  loggia: 'loggia logia loggja lodzia lodzie lodzij loda$ loza$ lođ lozsa лодж лођ λοτζ',
  garage:
    'garage garaz garaj garasj garaj гараж γκαραζ carport driveway car$ cars$ allee auffahrt einfahrt oprit parking parkplatz parcheggio parkering parkir parcare parkov podjazd uppfart indkorsel vjezd prijezd паркин παρκινγκ',
  garden:
    'garden jardin garten giardin tuin jardim ogrod tradgard have$ haven$ gradin zahrad kert$ kerti vrt$ vrta$ darz basta$ basti$ градин сад$ сада$ саду$ сад башт κηπ terrace terrass terraza terrazz terras taras teras терас τερατσ βεραντ backyard yard$ lawn patio pool piscin zwembad schwimmbad basen bazen бассейн басейн πισιν pelouse potager greenhouse serre$ gewachshaus shed$ abri$ schuppen chicken poulailler',
  outdoor:
    'outdoor outside exterior exterieur exterio extern aussen esterno estern buiten zewn udenfor utomhus utvendig vonkajs venkov zunaj zunanj kulter spolj arpus вън улиц вулиц двор двір спољ εξωτ facade fassad fasad street$ rue$ strasse$ road$ porch front entrance portail portillon portal$ portao portone cancell gate$ gates$ tor$ hoftor poort brama$ poarta kapu$ brana$ kapij varti ворот калит порта$ πυλ doorbell sonnette klingel perron balcon balkon balcony balkong балкон μπαλκον cour$ hof$ courtyard eingang haustur roof toit dach$',
  bedroom:
    'bedroom bed$ chambre schlafz slaap dormitor quarto letto$ habitacion sypialn sovrum soverom sovevaer spaln spavac halosz loznic gulam спалн спальн спаваћ υπνοδωμ',
  living_room:
    'living lounge salon salott soggiorn sejour sala$ wohnz woonk zitk stue vardagsrum obyv dnevn nappali sufrager viesist dzivojam гостин вітальн всекидн дневн хол$ σαλον',
  indoor:
    'indoor inside interior interieur interno innen binnen kitchen cuisine kuche cucin keuken cocina cozinha kuch kokken kok$ bucatar konyh kuhin virtuv кухн кујн κουζιν office bureau buro$ ufficio kantoor oficin escritorio biuro birou kontor irod kancel офис кабинет γραφει hall couloir flur$ corrid korid gang$ stair escalier treppe basement cellar cave$ keller attic grenier dachboden dining manger bath kids enfant kinder playroom laundry buanderie room$ rooms$ zimmer$ ~room ~zimmer ~kamer комнат кімнат соба$ стая δωματ',
};

const hcPlain = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/æ/g, 'ae')
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

let hcPlaces = null;
const hcPlaceRules = () => {
  hcPlaces ??= Object.entries(HC_PLACE_WORDS).map(([kind, words]) => {
    const list = words.split(' ').map(hcPlain);
    return [kind, list.map((w) => (w.startsWith('~') ? { end: w.slice(1) } : w.endsWith('$') ? { is: w.slice(0, -1) } : { start: w }))];
  });
  return hcPlaces;
};

// The place a text names, null when it names none
export function hcPlaceOf(text) {
  const words = hcPlain(text).split(/[^\p{L}]+/u).filter(Boolean);
  if (!words.length) return null;
  for (const [kind, rules] of hcPlaceRules())
    if (words.some((w) => rules.some((r) => (r.is ? w === r.is : r.end ? w.endsWith(r.end) : w.startsWith(r.start))))) return kind;
  return null;
}

// The place of one camera
export function hcCameraPlace(hass, cam) {
  const entry = hass?.entities?.[cam.camera];
  const area = hass?.areas?.[entry?.area_id || hass?.devices?.[entry?.device_id]?.area_id]?.name;
  return (
    hcPlaceOf(cam.name) ||
    hcPlaceOf(area) ||
    ((cam.sound || []).some((id) => hcSoundKind(hass, id) === 'baby_cry') ? 'nursery' : null) ||
    hcPlaceOf(String(cam.camera || '').split('.').pop())
  );
}

// Rooms of the house: several of them make an indoor scene, not a mixed one
const HC_ROOMS = ['indoor', 'living_room', 'bedroom'];

// The scene of a header: the configured one, else the place its cameras share
export function hcSceneKind(hass, config, cams) {
  const asked = config?.scene;
  if (asked !== 'auto' && HC_SCENES.includes(asked)) return asked;
  const places = new Set((cams || []).map((cam) => hcCameraPlace(hass, cam)).filter(Boolean));
  if (!places.size) return 'indoor';
  if (places.size === 1) return [...places][0];
  return [...places].every((place) => HC_ROOMS.includes(place)) ? 'indoor' : 'mixed';
}
