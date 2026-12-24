// ── Which place the illustrated header shows ─────────────────────────────────
// `scene: auto` (default) reads where each camera is: its name, else its area, else a baby crying detection, else its
// entity id. One place for every camera: that place; several rooms: indoors; several places: the monitoring desk (mixed);
// none recognised: indoors.
import { hcSoundKind } from "./entity-discovery.js";

export const HC_SCENES = ['auto', 'outdoor', 'indoor', 'living_room', 'bedroom', 'mixed', 'nursery', 'garden', 'loggia', 'garage', 'neutral', 'kitchen', 'dining_room', 'kids_room', 'teen_room', 'guest_room', 'office', 'hallway', 'entryway', 'laundry', 'game_room', 'home_cinema', 'gym', 'workshop', 'cellar', 'attic', 'veranda', 'terrace', 'pool'];

// Beginnings of words, in the card's languages, without accents ("$": the whole word; "~": the end of a word). The
// first place that matches wins: a garden gate is in the garden, the baby's room is a nursery before a bedroom.
const HC_PLACE_WORDS = {
  nursery:
    'nursery baby babies newborn crib cot$ bebe bebi berceau neonat cameretta cuna$ bercario niemowl wieg$ csecsemo miminko kojen dojcen dojenc beba$ бебе беба$ бебета младен малыш немовл μωρ βρεφ',
  loggia: 'loggia logia loggja lodzia lodzie lodzij loda$ loza$ lođ lozsa лодж лођ λοτζ balcon balkon varanda altan$ altanen$ erkely балкон μπαλκον',
  garage:
    'garage garaz garaj garasj garaj гараж γκαραζ carport driveway car$ cars$ allee auffahrt einfahrt oprit parking parkplatz parcheggio parkering parkir parcare parkov podjazd uppfart indkorsel vjezd prijezd паркин παρκινγκ',
  garden:
    'garden jardin garten giardin tuin jardim ogrod tradgard have$ haven$ gradin zahrad kert$ kerti vrt$ vrta$ darz basta$ basti$ градин сад$ сада$ саду$ сад башт κηπ backyard yard$ lawn pelouse potager greenhouse serre$ gewachshaus shed$ abri$ schuppen chicken poulailler',
  outdoor:
    'outdoor outside exterior exterieur exterio extern aussen esterno estern buiten zewn udenfor utomhus utvendig vonkajs venkov zunaj zunanj kulter spolj arpus вън улиц вулиц двор двір спољ εξωτ facade fassad fasad street$ rue$ strasse$ road$ porch front entrance portail portillon portal$ portao portone cancell gate$ gates$ tor$ hoftor poort brama$ poarta kapu$ brana$ kapij varti ворот калит порта$ πυλ doorbell sonnette klingel perron cour$ hof$ courtyard eingang haustur roof toit dach$',
  teen_room: 'teen ado$ ados$ adolesc jugendzimmer tiener nastolat tinejdz tonar kamasz подрост підлітк тийнейдж тинејдж εφηβ',
  kids_room: 'kids kid$ child enfant kinder playroom ninos bambin crianc dzieci copii bornevaer barnrum gyerek detsk otrosk decij decja bernu детск дитяч дечј παιδικ',
  guest_room: 'guest amis$ ami$ invites gast$ gaste logeer huesped invitados ospiti hospedes goscin oaspet gaestevaer gastrum vendeg hostovsk gostinsk viesu$ гостев гостьов гостинск ξενων',
  bedroom:
    'bedroom bed$ chambre schlafz slaap dormitor quarto letto$ habitacion sypialn sovrum soverom sovevaer spaln spavac halosz loznic gulam спалн спальн спаваћ υπνοδωμ',
  living_room:
    'living lounge salon salott soggiorn sejour sala$ wohnz woonk zitk stue vardagsrum obyv dnevn nappali sufrager viesist dzivojam гостин вітальн всекидн дневн хол$ σαλον',
  veranda: 'verand conservatory sunroom wintergarten uterum udestue werand веранд telikert',
  pool: 'pool$ pools$ poolside piscin zwembad schwimmbad swimming basen bazen medence$ medenc basein baseins бассейн басейн базен πισιν',
  terrace: 'terrace terrass terraza terrazz terras taras teras patio$ терас террас τερατσ βεραντ',
  kitchen: 'kitchen cuisine kuche cocina$ cozinha cucina keuken kuchni kuchyn kuhinj kokken kok$ koket bucatar konyh virtuv кухн кујн κουζιν',
  dining_room: 'dining manger esszimmer eetkamer comedor pranzo jantar jadaln spisestue matsal etkezo jidelna jedalen jedilnic trpezarij edamistab столов їдальн трапезар τραπεζαρ',
  office: 'office bureau buro$ ufficio kantoor oficin$ oficina$ despacho escritorio biuro$ birou kontor irod kancel pisarn birojs офис кабинет канцелар γραφει',
  entryway: 'entree$ vestibul foyer mudroom предверие прихож передпок',
  hallway: 'hall$ hallway couloir flur$ corrid korid gang$ stair escalier treppe landing palier коридор ходник διαδρομ',
  laundry: 'laundry buanderie waschk lavander wasruimte bijkeuken pralni spalator vaskerum bryggers tvattst mosokonyha pradeln pracovn pralnic vesernic вешерн перал прален пральн πλυντηρ',
  home_cinema: 'cinema cine$ kino$ heimkino theater theatre hemmabio hjemmebiograf hazimozi кинотеатр кіно σινεμα',
  gym: 'gym$ gimnas ginasio fitness palestra silown teretan posilovn posilnovn telovadnic edzoterem trenazier sport$ спортзал тренаж γυμναστ',
  game_room: 'billard billiard biljart game$ games$ arcade juegos$ giochi$ jogos$ spelrum spillerum herna игров ігров',
  workshop: 'workshop atelier werkstatt taller$ officina werkplaats warsztat vaerksted verkstad muhely dielna dilna delavnic radionic darbnic мастерск майстерн работилн εργαστηρ',
  cellar: 'cellar cave$ basement keller cantina$ bodega kelder piwnic pivnit kaelder kallare pince$ pivnic sklep$ klet$ podrum pagrab подвал підвал мазе$ подрум υπογει κελαρ',
  attic: 'attic grenier combles dachboden loft$ zolder soffitta desvan sotao strych padlas povala puda$ podstres tavan benini чердак горище таван σοφιτα',
  indoor:
    'indoor inside interior interieur interno innen binnen bath bain$ bains$ badkamer badezimmer room$ rooms$ zimmer$ ~room ~zimmer ~kamer комнат кімнат соба$ стая δωματ',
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
const HC_ROOMS = [
  'indoor', 'living_room', 'bedroom', 'kitchen', 'dining_room', 'kids_room', 'teen_room', 'guest_room', 'office', 'hallway', 'entryway', 'laundry', 'game_room', 'home_cinema', 'gym', 'workshop', 'cellar', 'attic', 'veranda',
];
// Around the house: several of them make a garden
const HC_GROUNDS = ['garden', 'terrace', 'pool'];

// The scene of a header: the configured one, else the place its cameras share
export function hcSceneKind(hass, config, cams) {
  const asked = config?.scene;
  if (asked !== 'auto' && HC_SCENES.includes(asked)) return asked;
  const places = new Set((cams || []).map((cam) => hcCameraPlace(hass, cam)).filter(Boolean));
  if (!places.size) return 'indoor';
  if (places.size === 1) return [...places][0];
  const all = (list) => [...places].every((place) => list.includes(place));
  return all(HC_ROOMS) ? 'indoor' : all(HC_GROUNDS) ? 'garden' : 'mixed';
}
