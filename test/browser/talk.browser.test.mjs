// Hold to talk, in Chromium on an HTTPS page, with a stand-in for Home Assistant's WebRTC player and its microphone.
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

// `slow`: the microphone waits for allow() (the browser's question); `denied`: refused
const open = async (config = {}, { tag = "home-camera-card", origin = "https://ha.test/" } = {}) => {
  const page = await browser.newPage({ viewport: { width: 460, height: 700 } });
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(err.message));
  await page.route(`${origin}**`, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }));
  await page.goto(origin);
  await page.evaluate(() => {
    window.mic = [];
    for (const name of ["ha-card", "ha-icon", "ha-camera-stream", "ha-hls-player"]) customElements.define(name, class extends HTMLElement {});
    customElements.define(
      "ha-web-rtc-player",
      class extends HTMLElement {
        microphoneState = "off";
        _set(state) {
          this.microphoneState = state;
          mic.push(`${this.entityid.slice(7)}:${state}${state === "connecting" ? (this.muted ? ":muted" : ":heard") : ""}`);
          this.dispatchEvent(new CustomEvent("microphone-changed", { bubbles: true, composed: true }));
        }
        async toggleMicrophone() {
          if (this.microphoneState === "denied") return;
          if (this.microphoneState !== "off") return this._set("off");
          this._set("connecting");
          const done = () => this.microphoneState === "connecting" && this._set(window.denied ? "denied" : "on");
          // Late: answered after the button was let go
          if (window.slow) window.allow = () => this._set("on");
          else done();
        }
      },
    );
  });
  await page.addScriptTag({ content: cardJs });
  await page.evaluate(
    async ({ config, tag }) => {
      const cam = (id) => ({ entity_id: id, state: "idle", attributes: { supported_features: 2, friendly_name: id } });
      const ids = ["camera.gate", "camera.yard", "camera.old"];
      const el = document.createElement(tag);
      el.setConfig({ cameras: ids, ...config });
      document.body.append(el);
      el.hass = {
        states: Object.fromEntries(ids.map((id) => [id, cam(id)])),
        entities: {},
        language: "en",
        callService: async () => {},
        callWS: async ({ entity_id }) => ({ frontend_stream_types: ["web_rtc", "hls"], two_way_audio: entity_id !== "camera.old" }),
      };
      window.el = el;
      window.$ = (s) => el.shadowRoot.querySelector(s);
      window.tile = (key) => $(`.tile[data-cam="${key}"]`);
      window.talk = (key) => tile(key)?.querySelector(".btn.talk");
      window.down = (n) => n.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, cancelable: true, button: 0 }));
      window.up = () => window.dispatchEvent(new PointerEvent("pointerup"));
      await new Promise((r) => setTimeout(r, 50));
    },
    { config, tag },
  );
  return page;
};

test("the talk button: only on cameras with two-way audio, on HTTPS, and not left out by hide_overlay", async () => {
  const shown = (page) => page.evaluate(() => ["gate", "yard", "old"].map((k) => !!talk(k)));
  let page = await open();
  assert.deepEqual(await shown(page), [true, true, false]);
  assert.deepEqual(await page.evaluate(() => [talk("gate").className, talk("gate").title]), ["btn talk", "Hold to talk"]);
  // HLS in place of a WebRTC that failed: no microphone
  await page.evaluate(() => tile("gate").querySelector("ha-web-rtc-player").dispatchEvent(new CustomEvent("streams", { detail: { hasVideo: false }, bubbles: true, composed: true })));
  assert.deepEqual(await shown(page), [false, true, false]);
  await page.close();
  page = await open({ hide_overlay: ["talk"] });
  assert.deepEqual(await shown(page), [false, false, false]);
  await page.close();
  page = await open({}, { origin: "http://ha.test/" });
  assert.deepEqual(await shown(page), [false, false, false]);
  await page.close();
});

test("held, the microphone is open and the camera heard; let go, it is closed and a tap does nothing else", async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const b = () => talk("gate");
    down(b());
    const held = [b().classList.contains("on"), b().getAttribute("aria-pressed"), tile("gate")._stream.muted, tile("yard")._stream.muted];
    up();
    const after = [b().classList.contains("on"), b().classList.contains("held"), tile("gate")._stream.muted];
    b().click();
    return { held, after, full: el._fullscreen(tile("gate")), mic: [...mic] };
  });
  assert.deepEqual(r.held, [true, "true", false, true]);
  // Its answer is still heard
  assert.deepEqual(r.after, [false, false, false]);
  assert.equal(r.full, false);
  // Unmuted before the microphone: its session has the camera's sound
  assert.deepEqual(r.mic, ["gate:connecting:heard", "gate:on", "gate:off"]);
  // Another camera: the first one is no longer heard
  assert.deepEqual(await page.evaluate(() => (down(talk("yard")), up(), [tile("gate")._stream.muted, tile("yard")._stream.muted])), [true, false]);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("the microphone closes with the window left, the page hidden, the card gone and the keyboard; a late permission too", async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const run = (stop) => {
      mic.length = 0;
      down(talk("gate"));
      stop();
      return mic.at(-1);
    };
    const key = (type, more) => talk("gate").dispatchEvent(new KeyboardEvent(type, { key: " ", bubbles: true, composed: true, cancelable: true, ...more }));
    const out = {
      blur: run(() => window.dispatchEvent(new Event("blur"))),
      hidden: run(() => document.dispatchEvent(new Event("visibilitychange"))),
      cancel: run(() => window.dispatchEvent(new PointerEvent("pointercancel"))),
    };
    mic.length = 0;
    key("keydown");
    key("keydown", { repeat: true });
    out.keys = [...mic];
    key("keyup");
    out.keyup = mic.at(-1);
    // Drawn again while held: the release still counts, the new button is red
    mic.length = 0;
    down(talk("gate"));
    tile("gate")._toolsSig = null;
    el._renderTools(tile("gate"));
    out.redrawn = talk("gate").classList.contains("on");
    up();
    out.release = mic.at(-1);
    window.slow = true;
    mic.length = 0;
    down(talk("gate"));
    out.wait = [talk("gate").classList.contains("held"), talk("gate").classList.contains("on")];
    up();
    allow();
    out.late = [...mic];
    window.slow = false;
    mic.length = 0;
    down(talk("gate"));
    el.remove();
    out.gone = mic.at(-1);
    return out;
  });
  assert.deepEqual(r, {
    blur: "gate:off",
    hidden: "gate:off",
    cancel: "gate:off",
    keys: ["gate:connecting:heard", "gate:on"],
    keyup: "gate:off",
    redrawn: true,
    release: "gate:off",
    wait: [true, false],
    late: ["gate:connecting:heard", "gate:off", "gate:on", "gate:off"],
    gone: "gate:off",
  });
  await page.close();
});

test("only the finger or the key that holds the button ends it; another player in place of the first ends it too", async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const finger = (type, id, on = window) => on.dispatchEvent(new PointerEvent(type, { bubbles: true, composed: true, cancelable: true, button: 0, pointerId: id }));
    const key = (type, k, on = window) => on.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, composed: true, cancelable: true }));
    const out = {};
    // A second finger on the arrows
    finger("pointerdown", 1, talk("gate"));
    finger("pointerup", 2);
    out.other = mic.at(-1);
    finger("pointerup", 1);
    out.own = mic.at(-1);
    key("keydown", " ", talk("gate"));
    key("keyup", "ArrowLeft");
    out.otherKey = mic.at(-1);
    key("keyup", " ");
    out.ownKey = mic.at(-1);
    const stream = tile("gate")._stream;
    const swap = () => stream._use(stream._single("ha-web-rtc-player", stream.stateObj));
    down(talk("gate"));
    swap();
    out.swapped = [tile("gate")._talk.held, talk("gate").className, talk("gate").getAttribute("aria-pressed")];
    up();
    window.denied = true;
    down(talk("gate"));
    up();
    // A new player asks the browser again
    swap();
    out.asked = [talk("gate").className, talk("gate").firstElementChild.getAttribute("icon")];
    return out;
  });
  assert.deepEqual(r, {
    other: "gate:on",
    own: "gate:off",
    otherKey: "gate:on",
    ownKey: "gate:off",
    swapped: [false, "btn talk", "false"],
    asked: ["btn talk", "mdi:microphone"],
  });
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("a microphone refused by the browser: struck through, and not asked for again", async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    window.denied = true;
    down(talk("gate"));
    up();
    const n = mic.length;
    down(talk("gate"));
    up();
    return [talk("gate").classList.contains("dis"), talk("gate").firstElementChild.getAttribute("icon"), mic.length === n];
  });
  assert.deepEqual(r, [true, "mdi:microphone-off", true]);
  await page.close();
});

test("the panel's wall and the mini card's live player talk too", async () => {
  let page = await open({}, { tag: "hc-camera-wall" });
  assert.deepEqual(await page.evaluate(() => (down(talk("gate")), up(), mic.length)), 3);
  await page.close();
  page = await open({ zoom: false }, { tag: "home-camera-mini-card" });
  const r = await page.evaluate(async () => {
    el._openPlayer("gate");
    await new Promise((done) => setTimeout(done, 50));
    const b = () => $('[data-action="ptalk"]');
    el._popLive();
    const shown = getComputedStyle(b()).display !== "none";
    down(b());
    const on = [b().classList.contains("on"), el._pop.stream.muted, $('[data-action="psound"] ha-icon').getAttribute("icon")];
    el._closePlayer();
    const closed = mic.at(-1);
    el._openPlayer("old");
    await new Promise((done) => setTimeout(done, 50));
    el._popLive();
    return { shown, on, closed, old: getComputedStyle(b()).display };
  });
  assert.deepEqual(r, { shown: true, on: [true, false, "mdi:volume-high"], closed: "gate:off", old: "none" });
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("a dual lens camera talks too, through the lens shown large; swapped while held, the microphone closes", async () => {
  const page = await open({ cameras: [{ camera: "camera.gate", second_lens: "camera.yard" }] });
  const swap = () => page.evaluate(async () => {
    $(".inset").click();
    await new Promise((r) => setTimeout(r, 50));
  });
  const hold = () => page.evaluate(async () => {
    down(talk("gate"));
    await new Promise((r) => setTimeout(r, 20));
  });
  await hold();
  await swap();
  assert.equal(await page.evaluate(() => tile("gate")._talk.held), false);
  assert.equal(await page.evaluate(() => talk("gate").classList.contains("on")), false);
  await page.evaluate(() => mic.splice(0));
  await hold();
  await page.evaluate(() => up());
  assert.deepEqual(await page.evaluate(() => mic), ["yard:connecting:heard", "yard:on", "yard:off"]);
  assert.deepEqual(page.errors, []);
  await page.close();
});
