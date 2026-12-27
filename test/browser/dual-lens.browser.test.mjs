// Dual lens cameras, in Chromium: one tile, the second lens a still picture over the large one.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const cardJs = readFileSync(fileURLToPath(new URL("../../dist/home-camera-card.js", import.meta.url)), "utf8");
let browser;
before(async () => {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
});
after(() => browser?.close());

const open = async (config, { width = 460, tag = "home-camera-card" } = {}) => {
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(err.message));
  // An origin of its own, whose storage works
  await page.route("http://ha.test/**", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><body style='margin:0'></body>" }));
  await page.goto("http://ha.test/");
  await page.evaluate(() => {
    for (const name of ["ha-card", "ha-icon"]) customElements.define(name, class extends HTMLElement {});
    window.played = [];
    customElements.define(
      "ha-camera-stream",
      class extends HTMLElement {
        set stateObj(st) {
          if (st && st.entity_id !== this._id) played.push(st.entity_id);
          this._id = st?.entity_id;
        }
      },
    );
  });
  await page.addScriptTag({ content: cardJs });
  await page.evaluate(
    async ({ config, tag }) => {
      const states = {};
      const entities = {};
      const add = (id, device_id, state = "unknown", attributes = {}) => {
        states[id] = { entity_id: id, state, attributes };
        entities[id] = { entity_id: id, device_id };
      };
      const picture = (id) => `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"><title>${id}</title></svg>#`;
      const devices = { yard: { id: "yard", name: "Yard" } };
      for (const [n, key, name] of [[0, "wide", "Wide lens"], [1, "tele", "Telephoto lens"]]) {
        devices[key] = { id: key, name, parent_device_id: "yard", identifiers: [["reolink", `yard_lens${n}`]] };
        for (const s of ["clear", "fluent"]) add(`camera.yard_${key}_${s}`, key, "idle", { supported_features: 2, friendly_name: name, entity_picture: picture(`${key}_${s}`) });
        add(`button.yard_${key}_ptz_left`, key);
      }
      add("light.yard_floodlight", "yard", "off");
      add("camera.door", "door", "idle", { supported_features: 2, friendly_name: "Door", entity_picture: picture("door") });
      window.calls = [];
      const el = document.createElement(tag);
      el.setConfig(config);
      document.body.append(el);
      window.hass = { states, entities, devices, language: "en", callService: async (d, s, data) => calls.push(`${d}.${s} ${data.entity_id}`) };
      el.hass = hass;
      window.el = el;
      window.$ = (s) => el.shadowRoot.querySelector(s);
      window.look = () => {
        const shown = (s) => $(s)?.offsetWidth > 0;
        const src = $(".inset img")?.getAttribute("src") || "";
        return {
          tiles: el.shadowRoot.querySelectorAll(".tile").length,
          large: $(".tile")._entity,
          name: $(".tile").getAttribute("aria-label"),
          inset: shown(".inset") ? src.match(/<title>(.*)<\/title>/)[1] : null,
          pill: shown(".lpill") ? $(".lpill").title : null,
        };
      };
      await new Promise((r) => setTimeout(r, 50));
    },
    { config, tag },
  );
  return page;
};
const look = (page) => page.evaluate(() => look());
const WIDE = "camera.yard_wide_clear";
const TELE = "camera.yard_tele_clear";
const OPEN = { tiles: 1, large: WIDE, name: "Yard", inset: "tele_fluent", pill: null };

test("one lens listed or both, in any order: one tile, named after the camera, one stream and a still picture", async () => {
  for (const cameras of [[WIDE], [WIDE, TELE], [TELE, WIDE]]) {
    const page = await open({ cameras });
    assert.deepEqual(await look(page), OPEN);
    assert.deepEqual(await page.evaluate(() => [played, $(".lname").textContent, $(".frs .light")?.dataset.entity]), [[WIDE], "Tele", "light.yard_floodlight"]);
    assert.deepEqual(page.errors, []);
    await page.close();
  }
});

test("a tap on the picture swaps the lenses, in fullscreen too: the stream, the arrows and the picture follow", async () => {
  const page = await open({ cameras: [WIDE, "camera.door"], columns: 1 });
  const left = () => page.evaluate(() => $(".move.left").dataset.entity);
  assert.equal(await left(), "button.yard_wide_ptz_left");
  await page.locator(".inset").first().click();
  assert.deepEqual(await look(page), { ...OPEN, tiles: 2, large: TELE, inset: "wide_fluent" });
  assert.equal(await left(), "button.yard_tele_ptz_left");
  assert.equal(await page.evaluate(() => el._fullscreen($(".tile"))), false);
  await page.evaluate(() => el._setPseudo($(".tile"), true));
  await page.locator(".inset").first().click();
  assert.deepEqual(await look(page), { ...OPEN, tiles: 2 });
  assert.equal(await page.evaluate(() => el._fullscreen($(".tile"))), true);
  assert.deepEqual(await page.evaluate(() => played), [WIDE, "camera.door", TELE, WIDE]);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("folded: its button alone, no picture asked; a tap brings it back, held it swaps; kept by the browser", async () => {
  const page = await open({ cameras: [WIDE], snapshot_interval: 2 });
  await page.locator(".lfold").click();
  assert.deepEqual(await look(page), { ...OPEN, inset: null, pill: "Show Tele" });
  assert.equal(await page.evaluate(() => $(".tile")._lens2._timer), null);
  const pill = page.locator(".lpill");
  await pill.hover();
  await page.mouse.down();
  await page.waitForTimeout(650);
  await page.mouse.up();
  assert.deepEqual(await look(page), { ...OPEN, large: TELE, inset: null, pill: "Show Wide" });
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("home-camera-card-lenses"))), { [WIDE]: { fold: true, swap: true } });
  await pill.click();
  assert.deepEqual(await look(page), { ...OPEN, large: TELE, inset: "wide_fluent" });
  // With the keyboard
  await page.locator(".lfold").focus();
  await page.keyboard.press("Enter");
  assert.equal((await look(page)).pill, "Show Wide");
  await page.keyboard.press("Enter");
  assert.equal((await look(page)).inset, "wide_fluent");
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("the picture is taken again while it shows, not off screen; unavailable, it says so", async () => {
  const page = await open({ cameras: [WIDE], snapshot_interval: 2 });
  const src = () => page.evaluate(() => $(".inset img").getAttribute("src"));
  const first = await src();
  await page.waitForTimeout(2300);
  const second = await src();
  assert.notEqual(second, first);
  await page.evaluate(() => {
    el._offscreen = true;
    el._syncLive();
  });
  await page.waitForTimeout(2300);
  assert.equal(await src(), second);
  await page.evaluate(() => {
    el._offscreen = false;
    el.hass = { ...hass, states: { ...hass.states, "camera.yard_tele_fluent": { ...hass.states["camera.yard_tele_fluent"], state: "unavailable" } } };
  });
  assert.equal(await page.evaluate(() => $(".lens2").classList.contains("off")), true);
  // The card taken away: nothing goes on
  await page.evaluate(() => el.remove());
  assert.equal(await page.evaluate(() => $(".tile")._lens2._timer), null);
  await page.close();
});

test("a narrow tile has the button alone, and a tap swaps; second_lens: false keeps two cameras, an entity pairs any", async () => {
  let page = await open({ cameras: [WIDE, "camera.door"] });
  assert.deepEqual(await look(page), { ...OPEN, tiles: 2, inset: null, pill: "Show Tele" });
  await page.locator(".lpill").first().click();
  assert.equal((await look(page)).large, TELE);
  await page.close();
  for (const cameras of [[{ camera: WIDE, second_lens: false }, TELE], [WIDE, { camera: TELE, second_lens: "none" }]]) {
    page = await open({ cameras });
    assert.deepEqual(await look(page), { ...OPEN, tiles: 2, name: "Wide lens", inset: null });
    await page.close();
  }
  page = await open({ cameras: [{ camera: "camera.door", second_lens: TELE }, TELE] });
  assert.deepEqual(await look(page), { ...OPEN, large: "camera.door", name: "Door" });
  await page.close();
});

test("the mini card keeps a picture per camera listed, and pairs the lenses once unfolded", async () => {
  const page = await open({ cameras: [WIDE, TELE] }, { tag: "home-camera-mini-card" });
  assert.equal(await page.evaluate(() => el.shadowRoot.querySelectorAll(".thumb").length), 2);
  await page.evaluate(() => el._setZoom(true));
  assert.deepEqual(await look(page), OPEN);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("Tapo C840: its telephoto camera, on the same device, is the second lens; the quality select of both stays put", async () => {
  const page = await open({ cameras: [{ camera: "camera.nursery", name: "Nursery" }], fullscreen_quality: "hd" });
  await page.evaluate(() => {
    const cam = (id) => [id, { entity_id: id, state: "idle", attributes: { supported_features: 3, friendly_name: id, stream_quality: "sd", entity_picture: `data:image/svg+xml,<title>${id}</title>#` } }];
    const entity = (id, translation_key) => [id, { entity_id: id, device_id: "c840", platform: "tapo_cameras", translation_key }];
    const [wide, tele, quality] = ["camera.nursery", "camera.nursery_telephoto", "select.nursery_stream_quality"];
    window.at = (state) => ({
      ...hass,
      entities: Object.fromEntries([entity(wide), entity(tele, "telephoto"), entity(quality, "stream_quality")]),
      states: Object.fromEntries([cam(wide), cam(tele), [quality, { entity_id: quality, state, attributes: {} }]]),
      callService: async (d, s, data) => calls.push(`${data.entity_id} ${data.option}`),
    });
    el.hass = at("sd");
  });
  const seen = { tiles: 1, large: "camera.nursery", name: "Nursery", inset: "camera.nursery_telephoto", pill: null };
  assert.deepEqual(await look(page), seen);
  await page.evaluate(() => el._setPseudo($(".tile"), true));
  await page.evaluate(() => (el.hass = at("hd")));
  await page.locator(".inset").click();
  assert.deepEqual(await look(page), { ...seen, large: "camera.nursery_telephoto", inset: "camera.nursery" });
  assert.deepEqual(await page.evaluate(() => calls), ["select.nursery_stream_quality hd"]);
  await page.evaluate(() => el._setPseudo($(".tile"), false));
  assert.deepEqual(await page.evaluate(() => calls.slice(1)), ["select.nursery_stream_quality sd"]);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("out of fullscreen, the page is where it was: a camera, the whole wall, a recording", async () => {
  for (const native of [true, false]) {
    const page = await open({ cameras: ["camera.door"], columns: 1, layout: "wall" });
    await page.evaluate((native) => {
      if (!native) Element.prototype.requestFullscreen = undefined;
      // Safari puts nothing back by itself
      document.scrollingElement.style.overflowAnchor = "none";
      document.body.insertAdjacentHTML("beforeend", '<div style="height:2000px"></div>');
      document.body.append(el);
      window.tile = el.shadowRoot.querySelector(".tile");
      scrollTo(0, 1e6);
    }, native);
    const y = await page.evaluate(() => scrollY);
    const steps = {
      tile: [() => void el._toggleFullscreen(tile), (on) => el._fullscreen(tile) === on],
      wall: [() => void el.toggleWall(), (on) => el._wallFull() === on],
    };
    for (const [what, [turn, full]] of Object.entries(steps)) {
      await page.evaluate(turn);
      await page.waitForFunction(full, true);
      assert.notEqual(await page.evaluate(() => scrollY), y, `${what}: the page closed up`);
      await page.evaluate(turn);
      await page.waitForFunction(full, false);
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => scrollY), y, `${what} ${native}`);
    }
    if (native) {
      await page.evaluate(() => {
        el.remove();
        window.el = document.createElement("hc-recordings");
        el.setup({ sources: [{ key: "a", title: "A" }], lang: "en", t: (k) => k });
        document.body.append(el);
        el._build();
        scrollTo(0, 1e6);
      });
      const at = await page.evaluate(() => scrollY);
      await page.evaluate(() => el._full());
      await page.waitForFunction(() => document.fullscreenElement);
      await page.evaluate(() => el._full());
      await page.waitForFunction(() => !document.fullscreenElement);
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => scrollY), at, "recording");
    }
    await page.close();
  }
});

test("drawn again with the same words, the second lens writes nothing", async () => {
  const page = await open({ cameras: [WIDE] });
  const writes = await page.evaluate(async () => {
    let n = 0;
    new MutationObserver((l) => (n += l.length)).observe($(".lens2"), { subtree: true, childList: true, characterData: true, attributeFilter: ["title"] });
    const tile = $(".tile");
    for (let i = 0; i < 3; i++) el._fillTile(tile, tile._cam, tile._hd);
    await Promise.resolve();
    return n;
  });
  assert.equal(writes, 0);
  await page.close();
});
