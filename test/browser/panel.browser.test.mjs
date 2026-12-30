// Runs the built panel in Chromium with the built card and stand-ins for Home Assistant's elements and connection:
// the Cameras tab for every user, the Settings tab for administrators only, saving and copying from a dashboard.
// Usage: npm run test:browser (CHROMIUM_PATH=... to use an installed Chromium)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const dist = (f) => readFileSync(fileURLToPath(new URL(`../../dist/${f}`, import.meta.url)), "utf8");
const cardJs = dist("home-camera-card.js");
const panelJs = dist("home-camera-panel.js");

const stubs = `
for (const tag of ["ha-card", "ha-icon", "ha-menu-button", "ha-circular-progress"]) customElements.define(tag, class extends HTMLElement {});
customElements.define("ha-camera-stream", class extends HTMLElement { static elementProperties = new Map([["hass", {}]]); });
// ha-form: keeps what it is given; window.formChange(value) plays a change made in the form.
customElements.define("ha-form", class extends HTMLElement {
  connectedCallback() { window.form = this; }
});
window.formChange = (value) => form.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
window.sent = [];
window.makeHass = ({ admin, card, title = "", hide = "never" }) => {
  const listeners = [];
  window.push = (data) => listeners.forEach((cb) => cb(data));
  const settings = (c, t, h = hide) => ({ configured: true, card: c, title: t, hide_toolbar: h, sidebar_title: t || "Cameras", default_title: "Cameras" });
  return {
    language: "en",
    user: { is_admin: admin },
    states: { "camera.a": { entity_id: "camera.a", state: "idle", attributes: {} }, "camera.b": { entity_id: "camera.b", state: "idle", attributes: {} } },
    entities: {},
    callService: () => {},
    connection: {
      subscribeMessage: (cb, msg) => {
        sent.push(msg);
        listeners.push(cb);
        setTimeout(() => cb(settings(card, title)));
        return Promise.resolve(() => {});
      },
    },
    callWS: async (msg) => {
      sent.push(msg);
      if (msg.type === "home_camera/update_settings") return settings(msg.card, msg.title, msg.hide_toolbar);
      if (msg.type === "home_camera/discover") {
        return {
          cameras: [
            { camera: "camera.a", name: "Living room", area: "Living room", sd: null },
            { camera: "camera.b_hd_stream", name: "Kids", area: "Bedroom", sd: "camera.b_sd_stream" },
            { camera: "camera.c_hd_stream", name: "Office", area: null, sd: "camera.c_sd_stream" },
            {
              camera: "camera.d",
              name: "Terrace",
              area: null,
              sd: null,
              privacy: "switch.d_mode_prive",
              ptz: { left: "button.d_gauche" },
              motion: ["binary_sensor.d_mouvement"],
            },
          ],
        };
      }
      if (msg.type === "lovelace/dashboards/list") return [{ url_path: "dashboard-cameras", title: "Cameras", mode: "storage" }];
      if (msg.type === "lovelace/config" && msg.url_path === "dashboard-cameras") {
        return { views: [{ sections: [{ cards: [{ type: "custom:home-camera-card", cameras: ["camera.b"], grid_options: { columns: 36 } }] }] }] };
      }
      return { views: [] };
    },
  };
};
window.open = async (opts, path = "") => {
  document.body.replaceChildren();
  sent.length = 0;
  const el = document.createElement("home-camera-panel");
  el.panel = { url_path: "cameras", config: opts.panelConfig || {} };
  el.route = { path };
  document.body.appendChild(el);
  el.hass = makeHass(opts);
  window.panel = el;
  await new Promise((r) => setTimeout(r, 50));
  return el;
};
window.$ = (sel) => panel.shadowRoot.querySelector(sel);
// The cameras as the Settings tab edits them (camera ids), and the rows of its list
window.camIds = () => (panel._formValues().card.cameras || []).map((c) => (typeof c === "string" ? c : c.camera));
window.rows = () => [...panel.shadowRoot.querySelectorAll("[data-shown] [data-row] .who .n")].map((n) => n.textContent);
window.tabs = () => [...panel.shadowRoot.querySelectorAll(".tab")].map((t) => t.dataset.tab);
`;

let browser;
let page;

before(async () => {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  page = await browser.newPage();
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ content: stubs });
  await page.addScriptTag({ content: cardJs });
  await page.addScriptTag({ content: panelJs });
});

after(async () => {
  await browser?.close();
});

test("every user gets the cameras full page, without the Settings tab", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: false, card: { cameras: ["camera.a", "camera.b"] } });
    const card = $("#tab-cameras hc-camera-wall");
    return {
      subscribed: sent.some((m) => m.type === "home_camera/subscribe"),
      tabs: tabs(),
      tabsHidden: $(".tabs").hidden,
      settingsLink: !!$(".toolbar a"),
      tiles: card?.shadowRoot.querySelectorAll(".tile").length,
      wall: card?.hasAttribute("wall"),
      // The panel draws its own wall: no dashboard card in the page, no <ha-card> around the grid.
      cards: $("#tab-cameras").querySelectorAll("home-camera-card, home-camera-mini-card").length,
      haCard: !!card?.shadowRoot.querySelector("ha-card"),
      head: card?.shadowRoot.querySelector(".head")?.childElementCount ?? 0,
    };
  });
  assert.deepEqual(r, { subscribed: true, tabs: ["cameras"], tabsHidden: true, settingsLink: false, tiles: 2, wall: true, cards: 0, haCard: false, head: 0 });
});

test("a user cannot open Settings from the address", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: false, card: { cameras: ["camera.a"] } }, "settings");
    return { cameras: !$("#tab-cameras").hidden, settings: !$("#tab-settings").hidden };
  });
  assert.deepEqual(r, { cameras: true, settings: false });
});

test("no camera yet: a user is told an administrator chooses them, an administrator gets a button", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: false, card: { cameras: [] } });
    const user = $("#tab-cameras .note").textContent;
    await open({ admin: true, card: { cameras: [] } });
    $("[data-choose]").click();
    return { user, adminTabs: tabs(), now: !$("#tab-settings").hidden };
  });
  assert.match(r.user, /an administrator chooses them/);
  assert.deepEqual(r.adminTabs, ["cameras", "settings"]);
  assert.equal(r.now, true);
});

test("new settings pushed by the server redraw the card, the same ones never do", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: false, card: { cameras: ["camera.a"] } });
    const card = $("#tab-cameras hc-camera-wall");
    const tile = card.shadowRoot.querySelector(".tile");
    const settings = (c) => ({ configured: true, card: c, title: "", sidebar_title: "Cameras", default_title: "Cameras" });
    push(settings({ cameras: ["camera.a"] }));
    const kept = card.shadowRoot.querySelector(".tile") === tile;
    push(settings({ cameras: ["camera.a", "camera.b"] }));
    return { kept, same: $("#tab-cameras hc-camera-wall") === card, tiles: card.shadowRoot.querySelectorAll(".tile").length };
  });
  assert.deepEqual(r, { kept: true, same: true, tiles: 2 });
});

test("an administrator edits a camera and the title in Settings, then saves them", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a"] } }, "settings");
    const before = { save: $("[data-save]").disabled, rows: rows(), pill: $("[data-banner] .stpill").textContent.trim() };
    $('[data-edit="0"]').click();
    await new Promise((r) => setTimeout(r, 20));
    const editor = $("[data-cam-editor] home-camera-card-editor");
    const opened = { section: editor?.section, data: form.data, expanded: $('[data-edit="0"]').getAttribute("aria-expanded") };
    formChange({ camera: "camera.a", name: "Garden" });
    const input = $("[data-title]");
    input.value = "Surveillance";
    input.dispatchEvent(new Event("input"));
    const dirty = { save: $("[data-save]").disabled, msg: $("[data-msg]").textContent, rows: rows(), pill: $("[data-banner] .stpill").textContent.trim(), same: $("[data-cam-editor] home-camera-card-editor") === editor };
    $("[data-save]").click();
    await new Promise((r) => setTimeout(r, 50));
    return { before, opened, dirty, saved: sent.find((m) => m.type === "home_camera/update_settings"), msg: $("[data-msg]").textContent, toolbar: $(".toolbar .grow").textContent };
  });
  assert.deepEqual(r.before, { save: true, rows: ["camera.a"], pill: "Up to date" });
  assert.deepEqual(r.opened, { section: "camera", data: { camera: "camera.a" }, expanded: "true" });
  assert.deepEqual(r.dirty, { save: false, msg: "Unsaved changes", rows: ["Garden"], pill: "Unsaved changes", same: true });
  assert.deepEqual(r.saved, {
    type: "home_camera/update_settings",
    card: { cameras: [{ camera: "camera.a", name: "Garden" }] },
    title: "Surveillance",
    hide_toolbar: "never",
    phone_header: "normal",
    recordings_admin_only: false,
  });
  assert.equal(r.msg, "Saved");
  assert.equal(r.toolbar, "Surveillance");
});

test("the cameras shown are reordered with the arrow keys on their handle, and removed from their fields", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a", "camera.b"] } }, "settings");
    $('[data-move="0"]').dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, composed: true }));
    const moved = { ids: camIds(), focus: panel.shadowRoot.activeElement?.dataset.move, save: $("[data-save]").disabled };
    $('[data-edit="0"]').click();
    await new Promise((r) => setTimeout(r, 20));
    $('[data-remove="0"]').click();
    await new Promise((r) => setTimeout(r, 20));
    return { moved, removed: camIds(), head: $("[data-shown-head]").textContent };
  });
  assert.deepEqual(r.moved, { ids: ["camera.b", "camera.a"], focus: "1", save: false });
  assert.deepEqual(r.removed, ["camera.a"]);
  assert.equal(r.head, "Cameras shown · 1");
});

test("Copy from a dashboard takes the first camera card, without its type or layout", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: [] } }, "settings");
    $("[data-import]").click();
    await new Promise((r) => setTimeout(r, 50));
    return { msg: $("[data-msg]").textContent, data: camIds(), rows: rows(), save: $("[data-save]").disabled };
  });
  assert.match(r.msg, /copied from “Cameras”/);
  assert.deepEqual(r.data, ["camera.b"]);
  assert.deepEqual(r.rows, ["camera.b"]);
  assert.equal(r.save, false);
});

test("Settings lists the cameras found that the panel does not show yet, and adds them", async () => {
  const r = await page.evaluate(async () => {
    // camera.a is shown; Office is listed through its SD stream
    await open({ admin: true, card: { cameras: ["camera.a", { camera: "camera.x", sd: "camera.c_sd_stream" }] } }, "settings");
    const names = () => [...panel.shadowRoot.querySelectorAll(".found .n")].map((n) => n.textContent);
    const first = { names: names(), sub: $(".found .s").textContent, addAll: !!$('[data-add=""]') };
    $('[data-add="camera.d"]').click();
    await new Promise((r) => setTimeout(r));
    const one = { names: names(), cameras: camIds(), save: $("[data-save]").disabled };
    $('[data-add="camera.b_hd_stream"]').click();
    await new Promise((r) => setTimeout(r));
    return { first, one, all: { names: names(), msg: $("[data-msg]").textContent, none: $("[data-found] .msg").textContent }, cameras: panel._formValues().card.cameras };
  });
  assert.deepEqual(r.first, { names: ["Kids", "Terrace"], sub: "Bedroom · camera.b_hd_stream · HD + SD", addAll: true });
  assert.deepEqual(r.one, { names: ["Kids"], cameras: ["camera.a", "camera.x", "camera.d"], save: false });
  assert.deepEqual(r.all, { names: [], msg: "Cameras added: 1. Save to keep them.", none: "Every camera found is already in the panel." });
  assert.deepEqual(r.cameras.at(-1), { camera: "camera.b_hd_stream", name: "Kids" });
  assert.deepEqual(r.cameras.at(-2), {
    camera: "camera.d",
    name: "Terrace",
    privacy: "switch.d_mode_prive",
    ptz: { left: "button.d_gauche" },
    motion: "binary_sensor.d_mouvement",
  });
});

test("Add all takes every camera found at once", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: [] } }, "settings");
    $('[data-add=""]').click();
    await new Promise((r) => setTimeout(r));
    return { cameras: camIds(), msg: $("[data-msg]").textContent };
  });
  assert.deepEqual(r.cameras, ["camera.a", "camera.b_hd_stream", "camera.c_hd_stream", "camera.d"]);
  assert.equal(r.msg, "Cameras added: 4. Save to keep them.");
});

test("on the wall, the column count is empty by default and 2 is kept when chosen", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a", "camera.b"] } }, "settings");
    const before = form.data.columns;
    formChange({ cameras: [{ camera: "camera.a" }, { camera: "camera.b" }], columns: 2 });
    $("[data-save]").click();
    await new Promise((r) => setTimeout(r, 50));
    const saved = sent.find((m) => m.type === "home_camera/update_settings").card;
    const grid = $("#tab-cameras hc-camera-wall").shadowRoot.querySelector(".grid").style.gridTemplateColumns;
    return { before, saved, grid };
  });
  assert.equal(r.before, undefined);
  assert.deepEqual(r.saved, { cameras: ["camera.a", "camera.b"], columns: 2 });
  assert.equal(r.grid, "repeat(2, minmax(0px, 1fr))");
});

test("the top bar hidden for non-admins: a user gets the wall alone, an administrator keeps the bar", async () => {
  const r = await page.evaluate(async () => {
    const shown = (sel) => getComputedStyle($(sel)).display !== "none";
    await open({ admin: false, hide: "users", card: { cameras: ["camera.a"] } });
    const user = { bare: panel.hasAttribute("bare"), bar: shown(".toolbar"), fab: !!$("[data-fab]") };
    await open({ admin: true, hide: "users", card: { cameras: ["camera.a"] } });
    return { user, admin: { bare: panel.hasAttribute("bare"), bar: shown(".toolbar") } };
  });
  assert.deepEqual(r, { user: { bare: true, bar: false, fab: false }, admin: { bare: false, bar: true } });
});

test("the top bar hidden for everyone: the title bar goes on both tabs, the tabs stay", async () => {
  const r = await page.evaluate(async () => {
    const shown = (sel) => getComputedStyle($(sel)).display !== "none";
    await open({ admin: true, hide: "everyone", card: { cameras: ["camera.a"] } });
    const wall = { bare: panel.hasAttribute("bare"), bar: shown(".toolbar"), tabs: shown(".tabs"), top: getComputedStyle($(".tabs")).top, fab: !!$("[data-fab]") };
    $('.tab[data-tab="settings"]').click();
    await new Promise((r) => setTimeout(r, 20));
    return { wall, settings: { bare: panel.hasAttribute("bare"), bar: shown(".toolbar"), tabs: shown(".tabs"), tab: !$("#tab-settings").hidden } };
  });
  assert.deepEqual(r.wall, { bare: true, bar: false, tabs: true, top: "0px", fab: false });
  assert.deepEqual(r.settings, { bare: true, bar: false, tabs: true, tab: true });
});

test("Settings saves the top bar choice", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a"] } }, "settings");
    const before = $('[data-hide="never"]').getAttribute("aria-checked");
    $('[data-hide="users"]').click();
    const dirty = { checked: $('[data-hide="users"]').getAttribute("aria-checked"), save: $("[data-save]").disabled };
    $("[data-save]").click();
    await new Promise((r) => setTimeout(r, 50));
    return { before, dirty, saved: sent.find((m) => m.type === "home_camera/update_settings").hide_toolbar };
  });
  assert.deepEqual(r, { before: "true", dirty: { checked: "true", save: false }, saved: "users" });
});

test("the top bar hidden: the menu button stays where Home Assistant shows it", async () => {
  const r = await page.evaluate(async () => {
    const shown = (sel) => getComputedStyle($(sel)).display !== "none";
    await open({ admin: false, hide: "users", card: { cameras: ["camera.a"] } });
    const wide = { menu: panel.hasAttribute("menu"), bar: shown(".toolbar") };
    panel.narrow = true;
    const bar = getComputedStyle($(".toolbar"));
    const user = { menu: panel.hasAttribute("menu"), bar: bar.display !== "none", position: bar.position, title: shown(".toolbar .grow"), button: shown(".toolbar ha-menu-button") };
    await open({ admin: true, hide: "everyone", card: { cameras: ["camera.a"] } });
    panel.narrow = true;
    const admin = { bar: shown(".toolbar"), tabMenu: shown(".tabs .tabmenu") };
    panel.narrow = false;
    return { wide, user, admin, adminWide: { tabMenu: shown(".tabs .tabmenu") } };
  });
  assert.deepEqual(r.wide, { menu: false, bar: false });
  // No tabs for a user: the menu button floats at the bottom left
  assert.deepEqual(r.user, { menu: true, bar: true, position: "fixed", title: false, button: true });
  // An administrator: the menu button at the start of the tabs
  assert.deepEqual(r.admin, { bar: false, tabMenu: true });
  assert.deepEqual(r.adminWide, { tabMenu: false });
});

test("the top bar hidden in the panel's registration: never shown while the settings load", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-panel");
    el.panel = { url_path: "cameras", config: { hide_toolbar: "everyone" } };
    el.route = { path: "" };
    document.body.appendChild(el);
    // Settings that never arrive: what the page shows while loading
    el.hass = { language: "en", user: { is_admin: true }, states: {}, connection: { subscribeMessage: () => new Promise(() => {}) } };
    window.panel = el;
    await new Promise((r) => setTimeout(r, 20));
    return { bare: el.hasAttribute("bare"), bar: getComputedStyle($(".toolbar")).display, tabs: getComputedStyle($(".tabs")).display };
  });
  assert.deepEqual(r, { bare: true, bar: "none", tabs: "flex" });
});

test("the top bar shows the state of the cameras, the wall comes right under the tabs", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a", { camera: "camera.b", motion: ["binary_sensor.b_motion"] }, { camera: "camera.c", privacy: "switch.c_privacy" }] } });
    const hass = panel._hass;
    panel.hass = {
      ...hass,
      states: {
        ...hass.states,
        "camera.a": { ...hass.states["camera.a"], attributes: { supported_features: 2 } },
        "camera.b": { ...hass.states["camera.b"], attributes: { supported_features: 2 } },
        "camera.c": { entity_id: "camera.c", state: "idle", attributes: {} },
        "binary_sensor.b_motion": { entity_id: "binary_sensor.b_motion", state: "on", attributes: {} },
        "switch.c_privacy": { entity_id: "switch.c_privacy", state: "on", attributes: {} },
      },
    };
    await new Promise((res) => setTimeout(res, 50));
    const card = $("#tab-cameras hc-camera-wall");
    const starting = $(".toolbar .bsub").textContent;
    for (const s of card.shadowRoot.querySelectorAll("hc-camera-stream")) s.dispatchEvent(new Event("load", { bubbles: true, composed: true }));
    await new Promise((res) => setTimeout(res, 50));
    const top = { pill: $(".toolbar .stpill")?.textContent.trim(), sub: $(".toolbar .bsub").textContent, tab: $("#tabbtn-cameras .cnt")?.textContent };
    return { top, starting, overview: [...panel.shadowRoot.querySelectorAll("#tab-cameras > :not(#wall)")].length, all: card._config.cameras.length, header: card._config.show_header };
  });
  assert.equal(r.starting, "2 connecting · 1 hidden");
  assert.deepEqual(r.top, { pill: "Motion detected", sub: "2 cameras live · 1 hidden", tab: "1" });
  assert.equal(r.overview, 0, "no filter or tiles over the wall");
  assert.equal(r.all, 3);
  assert.equal(r.header, false, "the card's own header is left to the top bar");
});

test("a baby crying: the top bar says so, as the card's header does, and the tab counts it", async () => {
  const r = await page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a", { camera: "camera.b", sound: ["binary_sensor.b_cry"], motion: false }] } });
    const hass = panel._hass;
    panel.hass = {
      ...hass,
      entities: { ...hass.entities, "binary_sensor.b_cry": { entity_id: "binary_sensor.b_cry", translation_key: "baby_cry" } },
      states: { ...hass.states, "binary_sensor.b_cry": { entity_id: "binary_sensor.b_cry", state: "on", attributes: {} } },
    };
    await new Promise((res) => setTimeout(res, 50));
    return { pill: $(".toolbar .stpill")?.textContent.trim(), tab: $("#tabbtn-cameras .cnt")?.textContent };
  });
  assert.deepEqual(r, { pill: "Baby crying", tab: "1" });
});

test("Frigate cameras bring an Events tab, for every user, with the day's timeline and today's count", async () => {
  const r = await page.evaluate(async () => {
    const now = Date.now() / 1000;
    await open({ admin: false, card: { cameras: ["camera.a", "camera.f"] } }, "/events");
    const hass = makeHass({ admin: false, card: { cameras: ["camera.a", "camera.f"] } });
    hass.states["camera.f"] = { entity_id: "camera.f", state: "idle", attributes: { camera_name: "f", client_id: "frigate" } };
    hass.entities = { "camera.f": { entity_id: "camera.f", platform: "frigate" } };
    const callWS = hass.callWS;
    hass.callWS = async (msg) => {
      if (msg.type === "frigate/events/get")
        return [
          { id: "e1", camera: "f", label: "person", start_time: now - 30, end_time: now - 10, has_clip: true },
          { id: "e2", camera: "f", label: "dog", start_time: now - 4000, end_time: now - 3990, has_clip: true },
        ];
      if (msg.type === "auth/sign_path") return { path: `${msg.path}?authSig=x` };
      return callWS(msg);
    };
    document.body.replaceChildren();
    const el = document.createElement("home-camera-panel");
    el.panel = { url_path: "cameras", config: {} };
    el.route = { path: "/events" };
    document.body.appendChild(el);
    el.hass = hass;
    window.panel = el;
    await new Promise((res) => setTimeout(res, 150));
    const tl = $("#tab-events hc-frigate-timeline");
    const items = [...(tl?.shadowRoot.querySelectorAll(".it") || [])].map((i) => i.querySelector(".k span").textContent);
    return {
      tabs: tabs(),
      active: $(".tab.active")?.dataset.tab,
      items,
      selected: tl?.shadowRoot.querySelector(".it.sel")?.dataset.id,
      video: tl?.shadowRoot.querySelector(".screen video")?.getAttribute("src"),
      // The newest event is selected, its clip not downloaded until it is played
      preload: tl?.shadowRoot.querySelector(".screen video")?.preload,
      autoplay: tl?.shadowRoot.querySelector(".screen video")?.autoplay,
      count: $("#tabbtn-events .cnt")?.textContent,
      inactive: (panel._goTab("cameras"), tl.active),
    };
  });
  assert.deepEqual(r.tabs, ["cameras", "events"]);
  assert.equal(r.active, "events");
  assert.deepEqual(r.items, ["Person", "Dog"]);
  assert.equal(r.selected, "e1");
  assert.equal(r.video, "/api/frigate/frigate/notifications/e1/clip.mp4?authSig=x");
  assert.equal(r.preload, "none");
  assert.equal(r.autoplay, false);
  assert.equal(r.count, "2");
  assert.equal(r.inactive, false);
});

test("recordings: a tab for the cameras that have some, asked only once shown, back to the cameras with Live", async () => {
  const r = await page.evaluate(async () => {
    const root = "media-source://media_source/local/a";
    const el = await open({ admin: false, card: { cameras: [{ camera: "camera.a", recordings: "/media/a" }, "camera.b"] } });
    const asked = [];
    const callWS = el.hass?.callWS;
    el.hass = {
      ...el._hass,
      callWS: async (msg) => {
        asked.push(msg.type);
        if (msg.type === "media_source/resolve_media") return { url: "/none.mp4" };
        if (msg.type !== "media_source/browse_media") return callWS ? callWS(msg) : { value: null };
        return msg.media_content_id === root
          ? { children: [{ title: "2026-12-22", media_content_id: `${root}/d`, can_expand: true }] }
          : { children: ["10-15-00_10-16-02.mp4", "08-00-00_08-00-30.mp4"].map((title) => ({ title, media_content_id: `${root}/d/${title}`, can_play: true, media_class: "video" })) };
      },
    };
    const before = asked.length;
    const list = tabs();
    $("#tabbtn-recordings").click();
    await new Promise((d) => setTimeout(d, 100));
    const rec = $("#tab-recordings hc-recordings").shadowRoot;
    const out = {
      list,
      before,
      clips: rec.querySelectorAll(".clip").length,
      blocks: rec.querySelectorAll(".day i").length,
      chosen: rec.querySelector(".clip.sel b").textContent,
      resolved: asked.includes("media_source/resolve_media"),
      cams: rec.querySelectorAll('[data-act="cam"]').length,
    };
    rec.querySelector('[data-act="live"]').click();
    out.back = !$("#tab-cameras").hidden;
    return out;
  });
  assert.deepEqual(r, { list: ["cameras", "recordings"], before: 0, clips: 2, blocks: 2, chosen: "10:15 AM", resolved: false, cams: 0, back: true });
});

test("on a phone, the top bar has HD / SD and fullscreen, without the integration's button", async () => {
  const size = page.viewportSize();
  const shown = () => page.evaluate(async () => {
    await open({ admin: true, card: { cameras: ["camera.a", "camera.b"] } });
    return [getComputedStyle($(".toolbar .tacts a")).display !== "none", getComputedStyle($(".toolbar .tfull")).display !== "none"];
  });
  await page.setViewportSize({ width: 390, height: 800 });
  assert.deepEqual(await shown(), [false, true]);
  await page.setViewportSize(size);
  assert.deepEqual(await shown(), [true, true]);
});

test("every camera at once: on the whole screen from the Cameras tab only, and their recordings at the same moment", async () => {
  const r = await page.evaluate(async () => {
    const wait = (ms) => new Promise((d) => setTimeout(d, ms));
    const el = await open({ admin: false, card: { cameras: ["a", "b"].map((k) => ({ camera: `camera.${k}`, name: k, recordings: `/media/${k}` })) } });
    const names = { a: ["10-15-00_10-16-02.mp4"], b: ["08-00-00_08-00-30.mp4", "10-15-30_10-16-30.mp4"] };
    el.hass = {
      ...el._hass,
      callWS: async (msg) => {
        if (msg.type !== "media_source/browse_media") return { value: null };
        const [, k, day] = msg.media_content_id.match(/local\/(\w)(\/d)?$/);
        return day
          ? { children: names[k].map((title) => ({ title, media_content_id: `${msg.media_content_id}/${title}`, can_play: true, media_class: "video" })) }
          : { children: [{ title: "2026-12-22", media_content_id: `${msg.media_content_id}/d`, can_expand: true }] };
      },
    };
    await wait(100);
    const button = $(".tfull");
    const wall = $("hc-camera-wall");
    // As an iPhone, whose pages have no fullscreen
    wall.requestFullscreen = wall.webkitRequestFullscreen = null;
    const out = { shown: !button.hidden };
    button.click();
    const exit = wall.shadowRoot.querySelector(".wallx");
    out.full = [wall.hasAttribute("full"), getComputedStyle(exit).display, document.body.style.overflow, exit.title];
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    out.left = [wall.hasAttribute("full"), getComputedStyle(exit).display, document.body.style.overflow];
    $("#tabbtn-recordings").click();
    await wait(100);
    out.hidden = button.hidden;
    $("#tab-recordings hc-recordings").shadowRoot.querySelector('[data-act="all"]').click();
    await wait(100);
    const all = $("#tab-recordings hc-recordings-all").shadowRoot;
    out.on = [...all.querySelectorAll(".cam")].map((c) => c.classList.contains("on"));
    out.lanes = [...all.querySelectorAll(".lanes div[data-key]")].map((l) => l.children.length);
    $("#tabbtn-cameras").click();
    out.gone = !$("hc-recordings-all");
    $("#tabbtn-recordings").click();
    await wait(100);
    $("hc-recordings-all").shadowRoot.querySelectorAll(".cam")[1].click();
    await wait(100);
    const one = $("#tab-recordings hc-recordings").shadowRoot;
    out.one = [one.querySelector(".chip.on").textContent, one.querySelector(".clip.sel b").textContent];
    // The card of a dashboard keeps one camera at a time
    const rec = document.createElement("hc-recordings");
    document.body.append(rec);
    rec.setup({ sources: [{ key: "a", title: "a" }, { key: "b", title: "b" }], lang: "en", t: (k) => k });
    rec.hass = el._hass;
    await wait(50);
    out.card = [rec.shadowRoot.querySelectorAll('[data-act="cam"]').length, rec.shadowRoot.querySelectorAll('[data-act="all"]').length];
    rec.remove();
    return out;
  });
  assert.deepEqual(r, {
    shown: true,
    full: [true, "flex", "hidden", "Exit fullscreen"],
    left: [false, "none", ""],
    hidden: true,
    on: [true, true],
    lanes: [1, 2],
    gone: true,
    one: ["b", "10:15 AM"],
    card: [2, 0],
  });
});

test("every camera at once: the page behind stays still, and nothing is lost when the panel is drawn again or comes back", async () => {
  const r = await page.evaluate(async () => {
    const wait = (ms) => new Promise((d) => setTimeout(d, ms));
    const cameras = ["a", "b"].map((k) => ({ camera: `camera.${k}`, name: k, recordings: `/media/${k}` }));
    const el = await open({ admin: false, card: { cameras } });
    const browse = async ({ type, media_content_id: id }) => {
      if (type !== "media_source/browse_media") return { value: null };
      if (id.endsWith("/d")) return { children: [{ title: "10-15-00_10-16-02.mp4", media_content_id: `${id}/x.mp4`, can_play: true, media_class: "video" }] };
      return { children: [{ title: "2026-12-22", media_content_id: `${id}/d`, can_expand: true }] };
    };
    el.hass = { ...el._hass, callWS: browse };
    await wait(100);
    const out = {};
    const wall = $("hc-camera-wall");
    wall.requestFullscreen = wall.webkitRequestFullscreen = null;
    document.body.style.overflow = "clip";
    wall.toggleWall();
    const tile = wall.shadowRoot.querySelector(".tile");
    wall._setPseudo(tile, true);
    wall._setPseudo(tile, false);
    out.behind = document.body.style.overflow;
    wall.toggleWall();
    out.after = document.body.style.overflow;
    document.body.style.overflow = "";
    $("#tabbtn-recordings").click();
    await wait(80);
    $("hc-recordings").shadowRoot.querySelector('[data-act="all"]').click();
    await wait(80);
    // Moved in the page, as a panel drawn again does
    const all = $("hc-recordings-all");
    all._seek(500);
    all.parentNode.replaceChildren(all);
    await wait(50);
    out.at = all._at;
    // Every folder fails: said, not shown as a day without recordings
    const none = document.createElement("hc-recordings-all");
    document.body.append(none);
    none.setup({ sources: [{ key: "a", title: "a", path: "p" }, { key: "b", title: "b", path: "q" }], lang: "en", t: (k, v) => k + (v ? v.e : "") });
    none.hass = { callWS: () => Promise.reject(new Error("no")) };
    await wait(50);
    out.none = none.shadowRoot.querySelector(".none").textContent;
    none.remove();
    // One camera left with recordings: its timeline, which works
    push({ configured: true, card: { cameras: cameras.slice(0, 1) }, title: "", hide_toolbar: "never", sidebar_title: "Cameras", default_title: "Cameras" });
    $("#tabbtn-cameras").click();
    $("#tabbtn-recordings").click();
    await wait(100);
    out.left = [$("hc-recordings").shadowRoot.querySelectorAll(".clip").length, $("hc-recordings")._off];
    return out;
  });
  assert.deepEqual(r, { behind: "hidden", after: "clip", at: 500, none: "rec_errorno", left: [1, false] });

  await page.evaluate(async () => {
    await open({ admin: false, card: { cameras: ["camera.a", "camera.b"] } });
    await new Promise((d) => setTimeout(d, 100));
    window.wall = $("hc-camera-wall");
  });
  await page.locator("home-camera-panel .tfull").click();
  await page.waitForFunction(() => window.wall.hasAttribute("full"));
  const back = await page.evaluate(async () => {
    const panel = document.querySelector("home-camera-panel");
    panel.remove();
    await new Promise((d) => setTimeout(d, 200));
    document.body.append(panel);
    return [window.wall.isConnected, window.wall.hasAttribute("full")];
  });
  assert.deepEqual(back, [true, false], "the browser's back button in fullscreen, then the panel again");
});

test("every camera on the whole screen: in SD beyond four, the one alone in HD", async () => {
  const played = (n) => page.evaluate(async (n) => {
    const cameras = Array.from({ length: n }, (_, i) => ({ camera: `camera.c${i}`, name: `c${i}`, ...(i ? { sd: `camera.c${i}_sd` } : {}) }));
    const el = await open({ admin: false, card: { cameras } });
    const states = Object.fromEntries(cameras.flatMap((c) => [c.camera, c.sd].filter(Boolean)).map((id) => [id, { entity_id: id, state: "idle", attributes: {} }]));
    el.hass = { ...el._hass, states };
    await new Promise((d) => setTimeout(d, 100));
    const wall = $("hc-camera-wall");
    wall.requestFullscreen = wall.webkitRequestFullscreen = null;
    const tiles = [...wall.shadowRoot.querySelectorAll(".tile")];
    const now = () => tiles.slice(0, 3).map((t) => t._entity.slice(7)).join();
    const out = [now()];
    wall.toggleWall();
    out.push(now());
    wall._setPseudo(tiles[1], true);
    out.push(now());
    wall._setPseudo(tiles[1], false);
    out.push(now());
    wall.toggleWall();
    out.push(now());
    return out;
  }, n);
  const hd = "c0,c1,c2";
  const sd = "c0,c1_sd,c2_sd";
  assert.deepEqual(await played(5), [hd, sd, "c0,c1,c2_sd", sd, hd]);
  assert.deepEqual(await played(4), [hd, hd, hd, hd, hd]);
});

test("every camera's recordings: a stuck video holds the clock a while, and not the next ones", async () => {
  const r = await page.evaluate(async () => {
    const all = document.createElement("hc-recordings-all");
    document.body.append(all);
    all.setup({ sources: [{ key: "a", title: "a", path: "p" }, { key: "b", title: "b", path: "q" }], lang: "en", t: (k) => k });
    all.hass = { callWS: (msg) => (msg.type === "media_source/browse_media" ? Promise.resolve({ children: [] }) : new Promise(() => {})) };
    await new Promise((d) => setTimeout(d, 50));
    const [a, b] = all._cams.values();
    a.clips = [{ id: "a", start: 0, end: 100 }];
    b.clips = [{ id: "b", start: 50, end: 100 }];
    const now = Date.now;
    let t = now();
    Date.now = () => t;
    // As on the screen: the page of this test shows no picture
    all._unseen = false;
    all._seek(0);
    all._run(true);
    const after = (s) => {
      t += s * 1000;
      all._tick();
      return all._held;
    };
    const out = [after(1), after(9), after(50), after(1), after(9)];
    Date.now = now;
    all.remove();
    return out;
  });
  assert.deepEqual(r, [true, false, false, true, false]);
});

test("every camera's recordings: the late video is left playing, or Safari would not load it", async () => {
  const r = await page.evaluate(async () => {
    const all = document.createElement("hc-recordings-all");
    document.body.append(all);
    all.setup({ sources: [{ key: "a", title: "a", path: "p" }, { key: "b", title: "b", path: "q" }], lang: "en", t: (k) => k });
    all.hass = { callWS: async () => ({ children: [] }) };
    await new Promise((d) => setTimeout(d, 50));
    const cams = [...all._cams.values()];
    const state = [4, 2];
    cams.forEach((c, i) => {
      c.paused = true;
      Object.defineProperties(c.video, { readyState: { get: () => state[i] }, paused: { get: () => c.paused }, currentTime: { get: () => all._at, set() {} } });
      c.video.play = async () => (c.paused = false);
      c.video.pause = () => (c.paused = true);
      c.clip = { id: c.source.key, start: 0, end: 100 };
      c.clips = [c.clip];
      c.video.setAttribute("src", "data:,");
    });
    all._unseen = false;
    all._run(true);
    const after = () => {
      all._tick();
      return cams.map((c) => !c.paused);
    };
    const out = [after()];
    state[1] = 4;
    out.push(after());
    // Scrolled away: everything waits, then goes on
    all._unseen = true;
    const at = all._at;
    out.push([...after(), all._at === at]);
    all._unseen = false;
    out.push(after());
    all.remove();
    return out;
  });
  assert.deepEqual(r, [[false, true], [true, true], [false, false, true], [true, true]]);
});

test("recordings of Tapo Cameras: copied from the camera first, then given to the player", async () => {
  const r = await page.evaluate(async () => {
    const root = "media-source://tapo_cameras/ENTRY";
    const real = window.fetch;
    const asked = [];
    window.fetch = (url, { signal }) => new Promise((ok, no) => {
      asked.push({ url, copied: () => ok({ ok: true, status: 206 }), signal });
      signal.addEventListener("abort", () => no(signal.reason));
    });
    const el = await open({ admin: false, card: { cameras: [{ camera: "camera.a", recordings: root }] } });
    el.hass = {
      ...el._hass,
      callWS: async (msg) => {
        // ha-tapo before 1.8.0 knows no playlist
        if (msg.media_content_id?.endsWith(".m3u8")) throw { code: "resolve_media_failed" };
        if (msg.type === "media_source/resolve_media") return { url: `/${msg.media_content_id.split("/").at(-1)}.mp4` };
        if (msg.type !== "media_source/browse_media") return { value: null };
        return msg.media_content_id === root
          ? { children: [{ title: "2026-12-22", media_content_id: `${root}/d`, can_expand: true }] }
          : { children: ["10:15:00 - 10:16:02", "08:00:00 - 08:00:30"].map((title, i) => ({ title, media_content_id: `${root}/d/${i}`, can_play: true, media_class: "video" })) };
      },
    };
    const wait = (ms) => new Promise((d) => setTimeout(d, ms));
    $("#tabbtn-recordings").click();
    await wait(100);
    const rec = $("#tab-recordings hc-recordings").shadowRoot;
    const video = rec.querySelector("video");
    const src = () => video.getAttribute("src");
    const given = []; // there is no such file: an address given is taken back at once
    new MutationObserver(() => src() && given.push(src())).observe(video, { attributeFilter: ["src"] });
    const hint = () => rec.querySelector(".hint").textContent;
    const play = rec.querySelector(".ctl [data-act='play']");
    rec.querySelector(".big").click();
    await wait(50);
    play.click(); // tapped again while it waits: not asked twice
    const out = { first: [src(), hint(), asked.length] };
    await wait(1600);
    out.later = hint();
    rec.querySelectorAll(".clip")[0].click(); // another one: the first is given up
    await wait(50);
    out.other = [src(), asked.length, asked[0].signal.aborted];
    asked[1].copied();
    await wait(50);
    out.copied = [...given];
    rec.querySelectorAll(".clip")[1].click();
    await wait(50);
    $("#tabbtn-cameras").click(); // left while it waits: nothing plays in a hidden tab
    asked.at(-1).copied();
    await wait(50);
    out.left = [given.length, hint(), rec.querySelector(".big").hidden];
    window.fetch = real;
    return out;
  });
  assert.deepEqual(r, {
    first: [null, "Loading…", 1],
    later: "Copying from the camera…",
    other: [null, 2, true],
    copied: ["/1.mp4"],
    left: [1, "", false],
  });
});

test("recordings of Tapo Cameras: played while they are copied (ha-tapo 1.8.0), once whole when that stops", async () => {
  const r = await page.evaluate(async () => {
    const root = "media-source://tapo_cameras/ENTRY";
    const real = window.fetch;
    const asked = [];
    const playlist = "#EXTM3U\n#EXTINF:6.0,\n0.m4s\n";
    window.fetch = async (url) => {
      asked.push(url);
      return { ok: true, status: 200, text: async () => playlist };
    };
    if (!customElements.get("ha-hls-player")) customElements.define("ha-hls-player", class extends HTMLElement { videoElement = document.createElement("video"); });
    const el = await open({ admin: false, card: { cameras: [{ camera: "camera.a", recordings: root }] } });
    el.hass = {
      ...el._hass,
      callWS: async ({ type, media_content_id: id }) => {
        if (type === "media_source/resolve_media") return id.endsWith(".m3u8") ? { url: `/${id.split("/").at(-1)}`, mime_type: "application/vnd.apple.mpegurl" } : { url: `/${id.split("/").at(-1)}.mp4`, mime_type: "video/mp4" };
        if (type !== "media_source/browse_media") return { value: null };
        return id === root ? { children: [{ title: "2026-12-22", media_content_id: `${root}/d`, can_expand: true }] } : { children: [{ title: "10:15:00 - 10:16:02", media_content_id: `${root}/d/0`, can_play: true, media_class: "video" }] };
      },
    };
    const wait = (ms) => new Promise((d) => setTimeout(d, ms));
    $("#tabbtn-recordings").click();
    await wait(100);
    const host = $("#tab-recordings hc-recordings");
    const rec = host.shadowRoot;
    const video = rec.querySelector("video");
    const given = [];
    new MutationObserver(() => video.getAttribute("src") && given.push(video.getAttribute("src"))).observe(video, { attributeFilter: ["src"] });
    rec.querySelector(".big").click();
    await wait(100);
    const player = rec.querySelector("ha-hls-player");
    const out = { live: [player?.url, given.length, rec.querySelector(".len").textContent, asked.length] };
    // The copy stops: Home Assistant's player says so
    Object.assign(player, { updateComplete: Promise.resolve() });
    (player.shadowRoot || player.attachShadow({ mode: "open" })).append(document.createElement("ha-alert"));
    player.dispatchEvent(new CustomEvent("streams", { detail: { hasAudio: false, hasVideo: false } }));
    await wait(100);
    out.whole = [rec.querySelector("ha-hls-player"), given, asked.at(-1)];
    window.fetch = real;
    return out;
  });
  assert.deepEqual(r, { live: ["/0.m3u8", 0, "1:02", 1], whole: [null, ["/0.mp4"], "/0.mp4"] });
});

test("recordings for administrators only: no tab for the others, saved from Settings", async () => {
  const r = await page.evaluate(async () => {
    const card = { cameras: [{ camera: "camera.a", recordings: "/media/a" }] };
    const kept = { configured: true, card, title: "", hide_toolbar: "never", default_title: "Cameras", recordings_admin_only: true };
    const out = {};
    for (const admin of [false, true]) {
      await open({ admin, card });
      const before = tabs();
      push(kept);
      out[admin ? "admin" : "user"] = [before, tabs()];
    }
    await open({ admin: true, card }, "settings");
    const checked = () => $('[data-rec][aria-checked="true"]').dataset.rec;
    out.before = checked();
    $('[data-rec="admins"]').click();
    out.after = checked();
    $("[data-save]").click();
    await new Promise((d) => setTimeout(d, 20));
    out.saved = sent.find((m) => m.type === "home_camera/update_settings").recordings_admin_only;
    return out;
  });
  assert.deepEqual(r, {
    user: [["cameras", "recordings"], ["cameras"]],
    admin: [["cameras", "recordings", "settings"], ["cameras", "recordings", "settings"]],
    before: "everyone",
    after: "admins",
    saved: true,
  });
});
