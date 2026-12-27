import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCard } from "./load.mjs";

const { hcSibling, hcOwnControl, hcDeviceIndex, hcRatio, hcMotion } = loadCard("home-camera-card.js", [
  "hcSibling",
  "hcOwnControl",
  "hcDeviceIndex",
  "hcRatio",
  "hcMotion",
]);

const entities = () => ({
  "camera.salon_hd_stream": { entity_id: "camera.salon_hd_stream", device_id: "d1" },
  "switch.salon_privacy": { entity_id: "switch.salon_privacy", device_id: "d1" },
  "button.salon_move_left": { entity_id: "button.salon_move_left", device_id: "d1" },
  "switch.garage_privacy": { entity_id: "switch.garage_privacy", device_id: "d2" },
  "sensor.orphan": { entity_id: "sensor.orphan" },
});

test("hcSibling finds an entity of the camera's own device", () => {
  const hass = { entities: entities() };
  assert.equal(hcSibling(hass, "camera.salon_hd_stream", "switch", "_privacy"), "switch.salon_privacy");
  assert.equal(hcSibling(hass, "camera.salon_hd_stream", "button", "_move_left"), "button.salon_move_left");
  assert.equal(hcSibling(hass, "camera.salon_hd_stream", "switch", "_nope"), undefined);
  assert.equal(hcSibling(hass, "camera.unknown", "switch", "_privacy"), undefined);
});

test("hcMotion finds the motion, occupancy and person sensors of the camera's device, or takes the config's", () => {
  const reg = {
    ...entities(),
    "binary_sensor.salon_motion": { entity_id: "binary_sensor.salon_motion", device_id: "d1" },
    "binary_sensor.salon_person_detection": { entity_id: "binary_sensor.salon_person_detection", device_id: "d1" },
    "binary_sensor.salon_pir": { entity_id: "binary_sensor.salon_pir", device_id: "d1" },
    "binary_sensor.salon_cloud": { entity_id: "binary_sensor.salon_cloud", device_id: "d1" },
    "binary_sensor.garage_motion": { entity_id: "binary_sensor.garage_motion", device_id: "d2" },
  };
  const states = {
    "binary_sensor.salon_pir": { attributes: { device_class: "occupancy" } },
    "binary_sensor.salon_cloud": { attributes: { device_class: "connectivity" } },
  };
  const hass = { entities: reg, states };
  const id = "camera.salon_hd_stream";
  assert.deepEqual(
    [...hcMotion(hass, {}, id)],
    ["binary_sensor.salon_motion", "binary_sensor.salon_person_detection", "binary_sensor.salon_pir"],
  );
  assert.deepEqual([...hcMotion(hass, { motion: false }, id)], []);
  assert.deepEqual([...hcMotion(hass, { motion: "binary_sensor.door" }, id)], ["binary_sensor.door"]);
  assert.deepEqual([...hcMotion(hass, {}, "camera.unknown")], []);
});

test("the device index is built once per registry object and rebuilt when it changes", () => {
  const reg = entities();
  const hass = { entities: reg };
  hcSibling(hass, "camera.salon_hd_stream", "switch", "_privacy");
  const index = hcDeviceIndex.get(reg);
  assert.ok(index);
  hcSibling(hass, "camera.salon_hd_stream", "button", "_move_left");
  assert.equal(hcDeviceIndex.get(reg), index);

  const reg2 = entities();
  delete reg2["switch.salon_privacy"];
  assert.equal(hcSibling({ entities: reg2 }, "camera.salon_hd_stream", "switch", "_privacy"), undefined);
});

test("only the card's own controls handle Enter/Space", () => {
  assert.equal(hcOwnControl([{ dataset: { toggle: "switch.salon_privacy" } }, {}]), true);
  assert.equal(hcOwnControl([{ dataset: { quality: "1" } }]), true);
  assert.equal(hcOwnControl([{ dataset: { action: "fullscreen" } }, { dataset: { cam: "salon" } }]), true);
  assert.equal(hcOwnControl([{ dataset: { action: "open" } }, { dataset: { cam: "salon" } }]), true);
  // The tile itself is a group, not a control.
  assert.equal(hcOwnControl([{ tagName: "VIDEO" }, { dataset: { cam: "salon" } }]), false);
  // Outside the card's controls (e.g. the header text): left alone.
  assert.equal(hcOwnControl([{ dataset: {} }, { tagName: "DIV" }, {}]), false);
});

test("hcRatio reads 16:9, 4/3 or a number, and falls back to 16:9", () => {
  assert.equal(hcRatio("16:9"), 16 / 9);
  assert.equal(hcRatio("4/3"), 4 / 3);
  assert.equal(hcRatio(" 1 : 1 "), 1);
  assert.equal(hcRatio(1.5), 1.5);
  assert.equal(hcRatio("2"), 2);
  assert.equal(hcRatio(undefined), 16 / 9);
  assert.equal(hcRatio("wide"), 16 / 9);
  assert.equal(hcRatio("0:9"), 16 / 9);
});

test("the local HD/SD choice is shared by every card of the page", () => {
  const store = new Map();
  const listeners = new Map();
  const { customElements } = loadCard("home-camera-card.js", [], {
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) },
    CustomEvent: class {
      constructor(type) {
        this.type = type;
      }
    },
    addEventListener: (type, fn) => listeners.set(type, [...(listeners.get(type) || []), fn]),
    removeEventListener: (type, fn) => listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn)),
    dispatchEvent: (ev) => {
      for (const fn of listeners.get(ev.type) || []) fn(ev);
    },
  });
  const Card = customElements.get("home-camera-card");
  const a = new Card();
  const b = new Card();
  a.setConfig({ cameras: [] });
  b.setConfig({ cameras: [] });
  a.connectedCallback();
  b.connectedCallback();
  let updates = 0;
  b._update = () => updates++;

  assert.equal(a._hd(), true);
  assert.equal(b._hd(), true);
  a._toggleQuality();
  assert.equal(a._hd(), false);
  assert.equal(b._hd(), false);
  assert.equal(updates, 1);

  b.disconnectedCallback();
  a._toggleQuality();
  assert.equal(updates, 1);
  assert.equal(b._hd(), true);

  // Re-attached after missing the toggle: it catches up without waiting for the next hass update.
  b.connectedCallback();
  assert.equal(updates, 2);
});

test("the same camera listed twice gets two distinct tile keys", () => {
  const { customElements } = loadCard("home-camera-card.js", []);
  const card = new (customElements.get("home-camera-card"))();
  card.setConfig({ cameras: ["camera.salon_hd_stream", "camera.garage", "camera.salon_hd_stream"] });
  card._hass = { states: {}, entities: {} };
  assert.deepEqual(
    Array.from(card._cameras(), (c) => c.key),
    ["salon_hd_stream", "garage", "salon_hd_stream_2"],
  );
});

test("hcLoadStream rejects (and rearms) instead of hanging when the stream element cannot load", async () => {
  let helpersAvailable = false;
  let defined = false;
  const timeouts = [];
  const { hcLoadStream } = loadCard("home-camera-card.js", ["hcLoadStream"], {
    loadCardHelpers: async () => (helpersAvailable ? { createCardElement() {} } : null),
    customElements: {
      get: () => undefined,
      define() {},
      whenDefined: () => (defined ? Promise.resolve() : new Promise(() => {})),
    },
    setTimeout: (fn) => timeouts.push(fn),
  });

  // No loadCardHelpers: explicit rejection, not a forever-pending promise.
  await assert.rejects(hcLoadStream("camera.salon_hd_stream"), /loadCardHelpers/);

  // Rearmed after the failure: the next call retries; the element never defines, so the timeout rejects.
  helpersAvailable = true;
  const second = hcLoadStream("camera.salon_hd_stream");
  second.catch(() => {});
  await new Promise((r) => setImmediate(r));
  assert.equal(timeouts.length, 1);
  timeouts[0]();
  await assert.rejects(second, /ha-camera-stream/);

  // Rearmed again: once the element defines, the load resolves.
  defined = true;
  await hcLoadStream("camera.salon_hd_stream");
});

test("a failed player load is retried on the next hass update, not only when the grid changes", async () => {
  let loads = 0;
  const { customElements } = loadCard("home-camera-card.js", [], {
    loadCardHelpers: async () => {
      loads++;
      return null;
    },
  });
  const card = new (customElements.get("home-camera-card"))();
  card._streamEntity = "camera.salon_hd_stream";
  card.hass = { states: {}, entities: {} };
  await new Promise((r) => setImmediate(r));
  card.hass = { states: {}, entities: {} };
  await new Promise((r) => setImmediate(r));
  assert.equal(loads, 2);
});

const LANGS = [
  "fr", "de", "es", "sr", "sr-Latn", "it", "nl", "pt", "pl",
  "ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el",
];

test("I18N parity: every language has exactly the English keys and placeholders, and no empty value", () => {
  const { HcI18n } = loadCard("home-camera-card.js", ["HcI18n"]);
  const ref = Object.keys(HcI18n.en).sort();
  const ph = (s) => (String(s).match(/\{\w+\}/g) || []).sort();
  assert.deepEqual(Object.keys(HcI18n).sort(), ["en", ...LANGS].sort(), "dictionary languages");
  for (const lang of LANGS) {
    assert.ok(HcI18n[lang], `missing language ${lang}`);
    assert.deepEqual(Object.keys(HcI18n[lang]).sort(), ref, `keys of ${lang}`);
    for (const k of ref) {
      assert.deepEqual(ph(HcI18n[lang][k]), ph(HcI18n.en[k]), `placeholders of ${lang}.${k}`);
      assert.ok(String(HcI18n[lang][k]).trim(), `empty value ${lang}.${k}`);
    }
  }
});

test("I18N parity: every language has the same key paths as en, arrays of the same length", () => {
  const { HcI18n } = loadCard("home-camera-card.js", ["HcI18n"]);
  const paths = (o, p = "") =>
    Object.entries(o).flatMap(([k, v]) => {
      const q = p ? `${p}.${k}` : k;
      if (Array.isArray(v)) return [`${q}[${v.length}]`, ...paths(Object.assign({}, v), q)];
      return v && typeof v === "object" ? paths(v, q) : [q];
    });
  const ref = paths(HcI18n.en).sort();
  for (const lang of LANGS) assert.deepEqual(paths(HcI18n[lang]).sort(), ref, `key paths of ${lang}`);
});

test("the language resolves to the full tag, else its base, else en", () => {
  const { hcLang, customElements } = loadCard("home-camera-card.js", ["hcLang"]);
  const cases = [
    ["fr-FR", "fr"],
    ["de-CH", "de"],
    ["sr-Latn", "sr-Latn"],
    ["sr", "sr"],
    ["it-IT", "it"],
    ["nl-BE", "nl"],
    ["pt", "pt"],
    ["pt-BR", "pt"],
    ["pl-PL", "pl"],
    ["ro-RO", "ro"],
    ["da-DK", "da"],
    ["sv-SE", "sv"],
    ["bg", "bg"],
    ["ru-RU", "ru"],
    ["uk", "uk"],
    ["hu-HU", "hu"],
    ["sk", "sk"],
    ["cs-CZ", "cs"],
    ["sl-SI", "sl"],
    ["lv-LV", "lv"],
    ["el-GR", "el"],
    ["ja", "en"],
  ];
  for (const [language, want] of cases) assert.equal(hcLang(language), want, language);
  // Card and editor: config.language first, then the Home Assistant language.
  for (const tag of ["home-camera-card", "home-camera-card-editor"]) {
    const el = new (customElements.get(tag))();
    for (const [language, want] of cases) {
      el._config = { cameras: [], language };
      assert.equal(el._lang(), want, `${tag} ${language}`);
      el._config = { cameras: [] };
      el._hass = { language };
      assert.equal(el._lang(), want, `${tag} hass ${language}`);
    }
    el._config = { cameras: [], language: "de" };
    el._hass = { language: "sr-Latn" };
    assert.equal(el._lang(), "de", `${tag}: config.language wins`);
  }
});

test("the card accepts de and es, and falls back to en", () => {
  const { customElements } = loadCard("home-camera-card.js", []);
  const card = new (customElements.get("home-camera-card"))();
  for (const [language, want] of [["de", "de"], ["es-ES", "es"], ["it", "it"], ["ja", "en"]]) {
    card.setConfig({ cameras: [], language });
    assert.equal(card._lang(), want);
  }
  card.setConfig({ cameras: [], language: "de" });
  assert.equal(card._t("live_many", { n: 3 }), "3 Kameras live");
});

test("the editor language selector offers every dictionary language", () => {
  const { HcI18n, customElements } = loadCard("home-camera-card.js", ["HcI18n"]);
  const editor = new (customElements.get("home-camera-card-editor"))();
  editor._config = { cameras: [] };
  const field = editor._schema().find((f) => f.name === "language");
  const options = field.selector.select.options;
  assert.deepEqual([...options.map((o) => o.value)].sort(), [...Object.keys(HcI18n)].sort());
  const labels = Object.fromEntries(options.map((o) => [o.value, o.label]));
  assert.deepEqual(
    [labels.it, labels.nl, labels.pt, labels.pl],
    ["Italiano", "Nederlands", "Português (Portugal)", "Polski"],
  );
  const added = ["ro", "da", "sv", "bg", "ru", "uk", "hu", "sk", "cs", "sl", "lv", "el"];
  assert.deepEqual(
    added.map((l) => labels[l]),
    ["Română", "Dansk", "Svenska", "Български", "Русский", "Українська", "Magyar", "Slovenčina", "Čeština", "Slovenščina", "Latviešu", "Ελληνικά"],
  );
});

test("the editor offers layout (card or wall) on the full card only, not on the mini card nor in the panel", () => {
  const { HcI18n, customElements } = loadCard("home-camera-card.js", ["HcI18n"]);
  const names = (editor) => editor._schema().flatMap((f) => (f.type === "grid" ? f.schema : [f])).map((f) => f.name);
  const full = new (customElements.get("home-camera-card-editor"))();
  full._config = { cameras: [] };
  const layout = full._schema().find((f) => f.name === "layout");
  assert.deepEqual([...layout.selector.select.options.map((o) => o.value)], ["", "wall"]);
  const mini = new (customElements.get("home-camera-mini-card-editor"))();
  mini._config = { cameras: [] };
  assert.ok(!names(mini).includes("layout"));
  const panel = new (customElements.get("home-camera-card-editor"))();
  panel.panel = true;
  panel._config = { cameras: [], layout: "wall" };
  assert.ok(!names(panel).includes("layout"));
  for (const [code, strings] of Object.entries(HcI18n))
    for (const key of ["ed_layout", "ed_layout_helper", "ed_layout_card", "ed_layout_wall"]) assert.ok(strings[key], `${code}: ${key}`);
});

// A card whose header renders into a stub, and whose taps reach a recorded callService.
function headCard(cameras, states, config = {}, plays = {}) {
  const { customElements } = loadCard("home-camera-card.js", []);
  const card = new (customElements.get("home-camera-card"))();
  card.setConfig({ cameras, ...config });
  const head = { innerHTML: "", contains: () => false, querySelectorAll: () => [] };
  const view = { innerHTML: "" };
  card.shadowRoot.querySelector = (sel) => (sel === ".head" ? head : sel === ".view" ? view : null);
  // Header only: the grid of players needs a DOM (covered by the browser tests).
  card._renderView = () => {};
  // Every camera plays, unless the test says otherwise (`plays`: by camera entity)
  card._playState = (cam) => plays[cam.camera] || "live";
  const calls = [];
  card._hass = {
    states: Object.fromEntries(Object.entries(states).map(([id, state]) => [id, { entity_id: id, state, attributes: {} }])),
    entities: {},
    callService: (domain, service, data) => {
      calls.push(`${domain}.${service} ${data.entity_id}`);
      return Promise.resolve();
    },
  };
  const render = () => {
    const cams = card._cameras();
    card._renderHead(cams, cams.filter((cam) => !card._hidden(cam)), true);
    return [...head.innerHTML.matchAll(/data-toggle="([^"]*)"/g)].map((m) => m[1]);
  };
  const tap = (id) => card._onClick({ composedPath: () => [{ dataset: { toggle: id } }] });
  return { card, render, tap, calls };
}

test("a camera hidden by its power switch is switched back on by its badge, not by its privacy switch", () => {
  const states = { "camera.terrace": "idle", "switch.terrace_privacy": "unavailable", "switch.terrace_plug": "off" };
  const cam = { camera: "camera.terrace", privacy: "switch.terrace_privacy", power: "switch.terrace_plug" };

  // Single camera: the round toggle beside the title.
  const one = headCard([cam], states);
  assert.deepEqual(one.render(), ["switch.terrace_plug"]);
  one.tap("switch.terrace_plug");
  assert.deepEqual(one.calls, ["switch.toggle switch.terrace_plug"]);
  // A second tap toggles the plug again (or waits for it), never the unavailable privacy switch.
  one.tap(one.render()[0]);
  assert.deepEqual(one.calls, ["switch.toggle switch.terrace_plug"]);

  // Several cameras: the badge row.
  const many = headCard([cam, "camera.garage"], { ...states, "camera.garage": "idle" });
  assert.deepEqual(many.render(), ["switch.terrace_plug"]);
});

test("the badge spins on the power switch it toggled, then targets the privacy switch once powered", () => {
  const states = { "camera.terrace": "idle", "switch.terrace_privacy": "unavailable", "switch.terrace_plug": "off" };
  const cam = { camera: "camera.terrace", privacy: "switch.terrace_privacy", power: "switch.terrace_plug" };
  const { card, render, tap } = headCard([cam], states);
  render();
  tap("switch.terrace_plug");
  render();
  assert.match(card.shadowRoot.querySelector(".head").innerHTML, /class="toggle pending" data-toggle="switch\.terrace_plug"/);

  // The plug is back on and the privacy switch with it: the badge now hides the camera with privacy.
  card._hass.states["switch.terrace_plug"].state = "on";
  card._hass.states["switch.terrace_privacy"].state = "off";
  card._pending.clear();
  assert.deepEqual(render(), ["switch.terrace_privacy"]);
});

test("power on and privacy on: the badge still toggles the privacy switch", () => {
  const { render } = headCard(
    [{ camera: "camera.terrace", privacy: "switch.terrace_privacy", power: "switch.terrace_plug" }],
    { "camera.terrace": "idle", "switch.terrace_privacy": "on", "switch.terrace_plug": "on" },
  );
  assert.deepEqual(render(), ["switch.terrace_privacy"]);
});

test("the header follows the badge target when the power comes back elsewhere while privacy stays on", () => {
  const { card } = headCard(
    [{ camera: "camera.terrace", privacy: "switch.terrace_privacy", power: "switch.terrace_plug" }],
    { "camera.terrace": "idle", "switch.terrace_privacy": "on", "switch.terrace_plug": "off" },
  );
  const toggles = () => [...card.shadowRoot.querySelector(".head").innerHTML.matchAll(/data-toggle="([^"]*)"/g)].map((m) => m[1]);
  card._update();
  assert.deepEqual(toggles(), ["switch.terrace_plug"]);
  // Plug switched on from elsewhere: still hidden (privacy on), but a tap must now turn privacy off.
  card._hass = { ...card._hass, states: { ...card._hass.states, "switch.terrace_plug": { state: "on", attributes: {} } } };
  card._update();
  assert.deepEqual(toggles(), ["switch.terrace_privacy"]);
});

test("the notifications bell toggles its switch and never hides the camera", () => {
  const states = { "camera.terrace": "idle", "switch.terrace_privacy": "off", "input_boolean.terrace_notify": "on" };
  const cam = { camera: "camera.terrace", privacy: "switch.terrace_privacy", notify: "input_boolean.terrace_notify" };

  // Single camera: the bell, then the privacy toggle at the edge.
  const one = headCard([cam], states);
  assert.deepEqual(one.render(), ["input_boolean.terrace_notify", "switch.terrace_privacy"]);
  assert.match(one.card.shadowRoot.querySelector(".head").innerHTML, /class="toggle bell notify"[^>]*title="camera.terrace: notifications on, tap to turn them off"/);
  one.tap("input_boolean.terrace_notify");
  assert.deepEqual(one.calls, ["input_boolean.toggle input_boolean.terrace_notify"]);

  // Off: struck-through bell, and the camera stays on screen.
  const off = headCard([cam], { ...states, "input_boolean.terrace_notify": "off" });
  off.render();
  assert.match(off.card.shadowRoot.querySelector(".head").innerHTML, /class="toggle bell mute"[^>]*><ha-icon icon="mdi:bell-off">/);
  assert.equal(off.card._hidden(off.card._cameras()[0]), false);

  // Several cameras: an icon-only bell chip right after the camera's privacy badge; a camera with only a bell
  // gets its name on it.
  const many = headCard([cam, { camera: "camera.garage", notify: "switch.garage_notify" }], {
    ...states,
    "camera.garage": "idle",
    "switch.garage_notify": "unavailable",
  });
  assert.deepEqual(many.render(), ["switch.terrace_privacy", "input_boolean.terrace_notify", "switch.garage_notify"]);
  const html = many.card.shadowRoot.querySelector(".head").innerHTML;
  assert.match(html, /class="chip bell notify solo-icon" data-toggle="input_boolean\.terrace_notify"/);
  assert.match(html, /class="chip bell dis" data-toggle="switch\.garage_notify" aria-disabled="true"[^>]*>.*?<span>camera.garage<\/span>/);
  many.tap("switch.garage_notify");
  assert.deepEqual(many.calls, []);
  // The terrace's privacy badge and bell form one pair (they wrap together); the garage's lone bell does not.
  assert.match(html, /<span class="pair"><span class="chip exposed" data-toggle="switch\.terrace_privacy".*?<\/span><\/span><span class="chip bell notify solo-icon".*?<\/span><\/span><span class="chip bell dis"/);
  assert.equal((html.match(/class="pair"/g) || []).length, 1);
});

test("the bell spins while its switch answers, and stays a badge on a single camera's video wall", () => {
  const states = { "camera.terrace": "idle", "switch.terrace_privacy": "off", "input_boolean.terrace_notify": "on" };
  const cam = { camera: "camera.terrace", privacy: "switch.terrace_privacy", notify: "input_boolean.terrace_notify" };
  const { card, render, tap, calls } = headCard([cam], states);
  render();
  tap("input_boolean.terrace_notify");
  render();
  const head = () => card.shadowRoot.querySelector(".head").innerHTML;
  assert.match(head(), /class="toggle bell pending" data-toggle="input_boolean\.terrace_notify"[^>]*><ha-icon icon="mdi:loading">/);
  // A second tap while pending does nothing; the privacy toggle stays usable meanwhile.
  tap("input_boolean.terrace_notify");
  assert.deepEqual(calls, ["input_boolean.toggle input_boolean.terrace_notify"]);
  assert.match(head(), /class="toggle exposed" data-toggle="switch\.terrace_privacy"/);
  // Home Assistant answers: the struck-through bell.
  card._hass.states["input_boolean.terrace_notify"].state = "off";
  card._update();
  assert.match(head(), /class="toggle bell mute"/);

  // Video wall: badges under the banner (no round toggles), the bell joined to the Disable badge.
  const wall = headCard([cam], states, { layout: "wall" });
  wall.render();
  const html = wall.card.shadowRoot.querySelector(".head").innerHTML;
  assert.doesNotMatch(html, /class="toggle/);
  assert.match(html, /<span class="pair"><span class="chip exposed"[^>]*>.*?<span>Disable<\/span><\/span><span class="chip bell notify solo-icon"/);
});

// The header summary of a card with `live` cameras filming and `hidden` ones hidden by their privacy switch.
function summaryOf(language, live, hidden) {
  const cameras = [];
  const states = {};
  for (let i = 0; i < live + hidden; i++) {
    cameras.push({ camera: `camera.c${i}`, privacy: `switch.c${i}_privacy` });
    states[`camera.c${i}`] = "idle";
    states[`switch.c${i}_privacy`] = i < live ? "off" : "on";
  }
  const { card, render } = headCard(cameras, states, { language });
  render();
  return /<div class="summary">([^<]*)<\/div>/.exec(card.shadowRoot.querySelector(".head").innerHTML)?.[1].replace(/&#39;/g, "'");
}

test("Serbian counts 2 to 4 cameras with the right form (the counter goes after the label)", () => {
  assert.equal(summaryOf("sr-Latn", 3, 2), "Kamere uživo: 3 · Skrivene: 2");
  assert.equal(summaryOf("sr", 3, 2), "Камере уживо: 3 · Скривене: 2");
  assert.equal(summaryOf("sr-Latn", 1, 1), "1 kamera uživo · 1 skrivena");
});

test("plurals: 1 is singular in every language, 2, 5, 21 and 22 use a form valid for any count", () => {
  const { HcI18n } = loadCard("home-camera-card.js", ["HcI18n"]);
  for (const lang of ["en", ...LANGS]) {
    const s = HcI18n[lang];
    for (const n of [1, 2, 5, 21, 22]) {
      const one = (k) => s[`${k}_one`].replace("{n}", 1);
      const of = (k) => s[`${k}_${n > 1 ? "many" : "one"}`].replace("{n}", n);
      // One camera on the other side, so both halves of the summary show.
      assert.equal(summaryOf(lang, n, 1), `${of("live")} · ${one("hidden")}`, `${lang} live ${n}`);
      assert.equal(summaryOf(lang, 1, n), `${one("live")} · ${of("hidden")}`, `${lang} hidden ${n}`);
    }
  }
  // Serbian, Polish, Russian, Ukrainian, Czech, Slovak, Slovenian, Romanian and Latvian have more
  // than two forms (1 / 2-4 / 5+, 21 singular in Serbian, Russian and Latvian, "de" from 20 in Romanian…): one string
  // cannot fit every count after the number, so the counter follows a label.
  for (const lang of ["sr", "sr-Latn", "pl", "ru", "uk", "cs", "sk", "sl", "ro", "lv"]) {
    for (const k of ["live_many", "hidden_many"]) assert.match(HcI18n[lang][k], /: \{n\}$/, `${lang}.${k}`);
  }
});

// A camera whose privacy switch is unavailable, unknown or missing (offline Tapo camera, entity still cached).
for (const [what, state] of [["unavailable", "unavailable"], ["unknown", "unknown"], ["missing", undefined]]) {
  test(`privacy switch ${what}: a disabled badge says so, and taps on it are ignored`, () => {
    const states = { "camera.salon": "idle", "camera.garage": "idle", "switch.garage_privacy": "off" };
    if (state) states["switch.salon_privacy"] = state;
    const salon = { camera: "camera.salon", name: "Salon", privacy: "switch.salon_privacy" };
    const garage = { camera: "camera.garage", name: "Garage", privacy: "switch.garage_privacy" };

    // Several cameras: the badge row.
    const many = headCard([salon, garage], states);
    many.render();
    const html = many.card.shadowRoot.querySelector(".head").innerHTML;
    const chip = /<span class="chip ([^"]*)" data-toggle="switch\.salon_privacy"([^>]*)>/.exec(html);
    assert.ok(chip, html);
    assert.equal(chip[1], "dis");
    assert.match(chip[2], /aria-disabled="true"/);
    assert.match(chip[2], /title="Salon: unavailable"/);
    // The other camera's badge is unaffected.
    assert.match(html, /<span class="chip exposed" data-toggle="switch\.garage_privacy"[^>]*role="button" tabindex="0" title="Garage: visible, tap to hide it">/);
    many.tap("switch.salon_privacy");
    assert.deepEqual(many.calls, []);
    assert.equal(many.card._isPending("switch.salon_privacy"), false);
    many.tap("switch.garage_privacy");
    assert.deepEqual(many.calls, ["switch.toggle switch.garage_privacy"]);

    // A single camera: the round toggle beside the title.
    const one = headCard([salon], states);
    one.render();
    const toggle = /<span class="toggle ([^"]*)" data-toggle="switch\.salon_privacy"([^>]*)>/.exec(one.card.shadowRoot.querySelector(".head").innerHTML);
    assert.ok(toggle);
    assert.equal(toggle[1], "dis");
    assert.match(toggle[2], /aria-disabled="true"/);
    assert.match(toggle[2], /aria-label="Salon: unavailable"/);
    one.tap("switch.salon_privacy");
    assert.deepEqual(one.calls, []);
  });
}

test("a privacy switch back from unavailable gives its badge back, in the header too", () => {
  const states = { "camera.salon": "idle", "switch.salon_privacy": "unavailable" };
  const { card, tap, calls } = headCard([{ camera: "camera.salon", name: "Salon", privacy: "switch.salon_privacy" }], states);
  const head = () => card.shadowRoot.querySelector(".head").innerHTML;
  card._update();
  assert.match(head(), /class="toggle dis"/);
  card._hass = { ...card._hass, states: { ...card._hass.states, "switch.salon_privacy": { state: "on", attributes: {} } } };
  card._update();
  assert.match(head(), /class="toggle private"/);
  assert.doesNotMatch(head(), /aria-disabled/);
  tap("switch.salon_privacy");
  assert.deepEqual(calls, ["switch.toggle switch.salon_privacy"]);
});

test("a privacy switch going unavailable while its badge waits stops the spinner and disables the badge", () => {
  const states = { "camera.salon": "idle", "switch.salon_privacy": "off" };
  const { card, tap } = headCard([{ camera: "camera.salon", name: "Salon", privacy: "switch.salon_privacy" }], states);
  const head = () => card.shadowRoot.querySelector(".head").innerHTML;
  card._update();
  tap("switch.salon_privacy");
  assert.match(head(), /class="toggle pending"/);
  card._hass = { ...card._hass, states: { ...card._hass.states, "switch.salon_privacy": { state: "unavailable", attributes: {} } } };
  card._update();
  assert.equal(card._isPending("switch.salon_privacy"), false);
  assert.match(head(), /class="toggle dis"/);
});

test("the header tells the cameras that play from those still connecting", () => {
  const cameras = [{ camera: "camera.a" }, { camera: "camera.b" }];
  const head = (plays, states = {}) => {
    const { card, render } = headCard(cameras, { "camera.a": "idle", "camera.b": "idle", ...states }, {}, plays);
    render();
    const html = card.shadowRoot.querySelector(".head").innerHTML;
    return [/class="stpill (\w+)"/.exec(html)[1], /<span class="st-text">([^<]*)/.exec(html)[1], /<div class="summary">([^<]*)/.exec(html)?.[1]];
  };
  assert.deepEqual(head({}), ["live", "Live", "2 cameras live"]);
  assert.deepEqual(head({ "camera.b": "connecting" }), ["live", "Live", "1 camera live · 1 connecting"]);
  assert.deepEqual(head({ "camera.a": "connecting", "camera.b": "connecting" }), ["connecting", "Connecting…", "2 connecting"]);
  assert.deepEqual(head({ "camera.a": "still", "camera.b": "still" }), ["still", "Snapshot", "Cameras: 2"]);
  // A clip played over one of them leaves the state to the other
  assert.deepEqual(head({ "camera.a": "paused" }), ["live", "Live", "1 camera live"]);
  // An unavailable camera is not live
  assert.deepEqual(head({}, { "camera.b": "unavailable" }), ["live", "Live", "1 camera live"]);
});

test("the header shows its state: live, motion, privacy or offline, in the illustration and the icon's colour", () => {
  const cameras = [
    { camera: "camera.a", privacy: "switch.a_privacy", motion: "binary_sensor.a_motion" },
    { camera: "camera.b", privacy: "switch.b_privacy" },
  ];
  const html = (states, config) => {
    const { card, render } = headCard(cameras, states, config);
    render();
    return card.shadowRoot.querySelector(".head").innerHTML;
  };
  const base = { "camera.a": "idle", "camera.b": "idle", "switch.a_privacy": "off", "switch.b_privacy": "off", "binary_sensor.a_motion": "off" };
  const state = (h) => [/class="hicon (\w+)"/.exec(h)?.[1], /class="hc-scene (\w+)"/.exec(h)?.[1]];
  assert.deepEqual(state(html(base)), ["live", "live"]);
  const motion = html({ ...base, "binary_sensor.a_motion": "on" });
  assert.deepEqual(state(motion), ["motion", "motion"]);
  // The state in the status pill right after the title, the summary keeps the count.
  assert.match(motion, /<div class="name">[^<]*<\/div><span class="stpill motion"[^>]*><span class="sdot"><\/span><span class="st-text">Motion detected<\/span>/);
  assert.match(motion, /<div class="summary">2 cameras live<\/div>/);
  // show_motion: false leaves motion out of the header too.
  assert.deepEqual(state(html({ ...base, "binary_sensor.a_motion": "on" }, { show_motion: false })), ["live", "live"]);
  assert.deepEqual(state(html({ ...base, "switch.a_privacy": "on", "switch.b_privacy": "on" })), ["privacy", "privacy"]);
  const offline = html({ ...base, "camera.a": "unavailable", "camera.b": "unavailable" });
  assert.deepEqual(state(offline), ["offline", "offline"]);
  assert.match(offline, /<span class="stpill offline"[^>]*>.*Unavailable<\/span>/);
  assert.doesNotMatch(offline, /class="summary"/);
  // Night: illustration_theme wins over the theme; illustration: false keeps the classic header (its icon still coloured).
  assert.match(html(base, { illustration_theme: "night" }), /class="banner night s-indoor"/);
  assert.match(html({ ...base, "sun.sun": "below_horizon" }, { illustration_theme: "day" }), /class="banner s-indoor"/);
  // The theme alone decides: a light theme keeps the day picture after sunset, a dark one shows the night picture
  // even while the sun is up.
  const themed = (sun, dark, config) => {
    const { card, render } = headCard(cameras, { ...base, "sun.sun": sun }, config);
    card._hass.themes = { darkMode: dark };
    render();
    return card.shadowRoot.querySelector(".head").innerHTML;
  };
  assert.match(themed("above_horizon", true), /class="banner night s-indoor"/);
  assert.match(themed("above_horizon", false), /class="banner s-indoor"/);
  assert.match(themed("below_horizon", false), /class="banner s-indoor"/);
  assert.match(themed("below_horizon", true), /class="banner night s-indoor"/);
  assert.match(themed("unavailable", true), /class="banner night s-indoor"/);
  assert.match(themed("above_horizon", true, { illustration_theme: "day" }), /class="banner s-indoor"/);
  assert.match(themed("above_horizon", false, { illustration_theme: "night" }), /class="banner night s-indoor"/);
  const classic = html(base, { illustration: false });
  assert.doesNotMatch(classic, /banner|hc-scene/);
  assert.match(classic, /class="hicon live"/);
  assert.match(classic, /class="stpill live"/);
});

test("scene: auto picks the place from the cameras' names, areas and baby crying detection; a chosen one wins", () => {
  const { hcPlaceOf, hcSceneKind } = loadCard("home-camera-card.js", ["hcPlaceOf", "hcSceneKind"]);
  const names = {
    outdoor: ["Front gate", "Portail", "Haustür außen", "Sonnette", "Дверь на улице", "Brama wjazdowa"],
    indoor: ["Badkamer", "Bathroom", "Any room", "Zimmer"],
    kitchen: ["Kitchen", "Küche", "Cuisine", "Кухня"],
    dining_room: ["Dining room", "Salle à manger", "Esszimmer"],
    kids_room: ["Kids' room", "Chambre enfant", "Kinderzimmer", "Playroom"],
    teen_room: ["Teen bedroom", "Chambre ado"],
    guest_room: ["Guest room", "Chambre d'amis", "Gästezimmer"],
    office: ["Office", "Bureau", "Büro"],
    hallway: ["Hallway", "Couloir", "Flur", "Escalier"],
    entryway: ["Hall d'entrée", "Foyer"],
    laundry: ["Laundry", "Buanderie", "Waschküche"],
    game_room: ["Games room", "Billard"],
    home_cinema: ["Home cinema", "Heimkino"],
    gym: ["Gym", "Salle de fitness", "Palestra"],
    workshop: ["Workshop", "Atelier", "Werkstatt"],
    cellar: ["Cellar", "Cave", "Basement", "Keller"],
    attic: ["Attic", "Grenier", "Dachboden"],
    veranda: ["Véranda", "Conservatory", "Wintergarten"],
    terrace: ["Terrace", "Terrasse", "Patio"],
    pool: ["Pool", "Piscine", "Schwimmbad"],
    living_room: ["Living room", "Salon", "Séjour", "Wohnzimmer", "Woonkamer", "Nappali", "Viesistaba", "Гостиная", "Вітальня", "Всекидневна", "Дневна соба", "Σαλόνι"],
    bedroom: ["Bedroom", "Chambre parents", "Schlafzimmer", "Slaapkamer", "Camera da letto", "Hálószoba", "Ložnice", "Guļamistaba", "Спальня", "Спаваћа соба", "Υπνοδωμάτιο"],
    nursery: ["Nursery", "Baby's room", "Chambre bébé", "Babyzimmer"],
    garden: ["Garden", "Jardin", "Garten", "Ogród", "Zahrada", "Garden gate", "Κήπος"],
    loggia: ["Loggia", "Logia", "Caméra loggia", "Lodžie", "Lodžija", "Лоджия", "Лоджія", "Лођа", "Lođa", "Λότζια", "Balcony", "Balcon", "Balkon", "Varanda", "Балкон", "Μπαλκόνι"],
    garage: ["Garage", "Driveway", "Allée", "Garaż", "Гараж"],
  };
  for (const [kind, list] of Object.entries(names)) for (const name of list) assert.equal(hcPlaceOf(name), kind, name);
  // A camera is no room, nor is a word that only starts like a short one
  for (const name of ["Camera", "Kamera 2", "camera.c200", "Carla", "", null]) assert.equal(hcPlaceOf(name), null, String(name));
  const hass = {
    entities: {
      "camera.one": { device_id: "d1" },
      "camera.two": { area_id: "a2" },
      "binary_sensor.cry": { translation_key: "baby_cry" },
    },
    devices: { d1: { area_id: "a1" } },
    areas: { a1: { name: "Garage" }, a2: { name: "Jardin" } },
  };
  const cam = (camera, name = "Camera", sound = []) => ({ camera, name, sound });
  const kind = (cams, config = { scene: "auto" }) => hcSceneKind(hass, config, cams);
  assert.equal(kind([cam("camera.one")]), "garage", "its device's area");
  assert.equal(kind([cam("camera.two")]), "garden", "its own area");
  assert.equal(kind([cam("camera.two", "Living room")]), "living_room", "its name before its area");
  assert.equal(kind([cam("camera.x", "Camera", ["binary_sensor.cry"])]), "nursery");
  assert.equal(kind([cam("camera.x", "Living room", ["binary_sensor.cry"])]), "living_room");
  assert.equal(kind([cam("camera.front_gate")]), "outdoor", "its entity id last");
  assert.equal(kind([cam("camera.x")]), "indoor", "nothing recognised");
  assert.equal(kind([]), "indoor");
  assert.equal(kind([cam("camera.one"), cam("camera.two")]), "mixed");
  assert.equal(kind([cam("camera.x", "Kitchen"), cam("camera.y", "Office"), cam("camera.z")]), "indoor");
  assert.equal(kind([cam("camera.x", "Living room"), cam("camera.y", "Bedroom")]), "indoor", "several rooms are still indoors");
  assert.equal(kind([cam("camera.x", "Bedroom"), cam("camera.y", "Garden")]), "mixed");
  assert.equal(kind([cam("camera.x", "Garden"), cam("camera.y", "Terrace"), cam("camera.z", "Pool")]), "garden", "around the house");
  assert.equal(kind([cam("camera.x", "Terrace"), cam("camera.y", "Kitchen")]), "mixed");
  assert.equal(kind([cam("camera.one")], { scene: "neutral" }), "neutral");
  assert.equal(kind([cam("camera.one")], { scene: "nursery" }), "nursery");
  assert.equal(kind([cam("camera.one")], { scene: "moon" }), "garage", "an unknown scene is auto");
});

test("every scene draws the camera in its four states, day and night, in the same structure", () => {
  const { hcSceneSvg, HC_SCENES } = loadCard("home-camera-card.js", ["hcSceneSvg", "HC_SCENES"]);
  for (const scene of HC_SCENES.filter((s) => s !== "auto"))
    for (const night of [false, true]) {
      const draw = (state, heard) => hcSceneSvg(state, 7, { scene, night, heard });
      const [live, motion, privacy, offline] = ["live", "motion", "privacy", "offline"].map((s) => draw(s));
      const what = `${scene} ${night ? "night" : "day"}`;
      for (const svg of [live, motion, privacy, offline]) {
        assert.match(svg, new RegExp(`data-scene="${scene}"`));
        assert.match(svg, /class="hc-body"/, `${what}: no camera`);
        assert.doesNotMatch(svg, /undefined|NaN|\[object/, what);
        const ids = [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
        assert.equal(new Set(ids).size, ids.length, `${what}: an id twice`);
        for (const [, ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(ref), `${what}: ${ref} missing`);
      }
      for (const svg of [live, motion]) {
        assert.match(svg, /hc-rec/, `${what}: no recording light`);
        // The desk watches its screen: no field of view of its own
        if (scene !== "mixed") assert.match(svg, /hc-fov/, `${what}: no field of view`);
      }
      for (const svg of [privacy, offline]) assert.doesNotMatch(svg, /hc-rec|hc-fov|hc-frame|hc-walker/, what);
      assert.match(motion, /hc-frame/, `${what}: nothing framed`);
      assert.doesNotMatch(live, /hc-frame|hc-walker/, what);
      assert.match(privacy, /hc-lens shut/, `${what}: lens open`);
      assert.match(offline, /hc-nosig"[^>]*><circle/, `${what}: no signal mark`);
      if (scene === "nursery") assert.match(draw("motion", "baby_cry"), /hc-cry/);
    }
});

test("every scene has a picture of its own", () => {
  const { hcSceneSvg, HC_SCENES } = loadCard("home-camera-card.js", ["hcSceneSvg", "HC_SCENES"]);
  const drawn = HC_SCENES.filter((s) => s !== "auto").map((scene) => hcSceneSvg("live", 7, { scene }).replace(/data-scene="[^"]*"/, ""));
  assert.equal(new Set(drawn).size, drawn.length);
});

test("the header shows the scene of its cameras, and HD / SD after the summary", () => {
  const cameras = [{ camera: "camera.a", name: "Garden" }, { camera: "camera.b", name: "Terrace" }];
  const html = (config, cams = cameras) => {
    const { card, render } = headCard(cams, { "camera.a": "idle", "camera.b": "idle" }, config);
    render();
    return card.shadowRoot.querySelector(".head").innerHTML;
  };
  assert.match(html(), /class="banner s-garden".*data-scene="garden"/);
  assert.match(html({}, [cameras[0], { camera: "camera.b", name: "Office" }]), /data-scene="mixed"/);
  assert.match(html({ scene: "garage" }), /class="banner s-garage".*data-scene="garage"/);
  assert.match(html(), /<div class="subrow"><div class="summary">2 cameras live<\/div><div class="chips"><span class="seg"/);
  // The classic header keeps it beside the title
  assert.match(html({ illustration: false }), /<div class="chips"><span class="seg".*<div class="summary">/);
});

test("every language has the illustration's editor labels", () => {
  const { HcI18n } = loadCard("home-camera-card.js", ["HcI18n"]);
  for (const [code, strings] of Object.entries(HcI18n))
    for (const key of ["ed_illustration", "ed_illustration_theme", "ed_theme_auto", "ed_theme_day", "ed_theme_night", "ed_scene", ...["auto", "outdoor", "indoor", "living_room", "bedroom", "mixed", "nursery", "garden", "loggia", "garage"].map((s) => `ed_scene_${s}`)])
      assert.ok(strings[key], `${code}: ${key}`);
});

test("the header's button opens the Cameras panel, only with the panel, and never on the panel's own wall", () => {
  const { card, render } = headCard([{ camera: "camera.terrace" }], { "camera.terrace": "idle" });
  const html = () => card.shadowRoot.querySelector(".head").innerHTML;
  render();
  assert.doesNotMatch(html(), /class="open-panel"/);
  card._hass.panels = { cameras: {} };
  render();
  assert.match(html(), /<a class="open-panel" href="\/cameras\/cameras" title="Open the panel" aria-label="Open the panel">/);
  card._config = { ...card._config, show_header: false };
  render();
  assert.doesNotMatch(html(), /class="open-panel"/);
});
