// Runs the built card in Chromium with a stand-in ha-camera-stream: tile reuse, PTZ, sound, dialog, pause.
// Usage: npm run test:browser (CHROMIUM_PATH=... to use an installed Chromium)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const cardJs = readFileSync(fileURLToPath(new URL("../../dist/home-camera-card.js", import.meta.url)), "utf8");

// The stand-in player counts how often it is (re)connected: a moved or recreated player reconnects its stream.
const stubs = `
customElements.define("ha-card", class extends HTMLElement {});
customElements.define("ha-icon", class extends HTMLElement {});
window.__connects = 0;
customElements.define("ha-camera-stream", class extends HTMLElement {
  static elementProperties = new Map([["hass", {}]]);
  connectedCallback() { window.__connects++; }
  // Like a Lit element: the cameras it was given, and updateComplete after a change.
  get stateObj() { return this._obj; }
  set stateObj(v) { this._obj = v; (this.history ||= []).push(v?.entity_id); }
  get updateComplete() { return Promise.resolve(true); }
});
customElements.define("ha-web-rtc-player", class extends HTMLElement {
  connectedCallback() { window.__connects++; }
  get updateComplete() { return Promise.resolve(true); }
});
window.st = (id, state) => ({ entity_id: id, state, attributes: { supported_features: 2 } });
window.baseStates = () => {
  const out = {};
  for (const [id, s] of [
    ["camera.a_hd_stream", "idle"], ["camera.a_sd_stream", "idle"], ["camera.b_hd_stream", "idle"], ["camera.c", "idle"],
    ["switch.b_privacy", "off"], ["button.a_move_left", "unknown"], ["button.a_move_right", "unavailable"],
    ["button.a_move_up", "unknown"], ["button.a_move_down", "unknown"],
  ]) out[id] = st(id, s);
  return out;
};
window.calls = [];
window.makeHass = (states) => ({
  states,
  entities: {
    "camera.b_hd_stream": { entity_id: "camera.b_hd_stream", device_id: "b" },
    "switch.b_privacy": { entity_id: "switch.b_privacy", device_id: "b" },
  },
  language: "en",
  callService: (domain, service, data) => calls.push([domain, service, data.entity_id]),
});
window.mount = (cameras) => {
  document.body.replaceChildren();
  const el = document.createElement("home-camera-card");
  el.setConfig({ cameras });
  document.body.appendChild(el);
  el.hass = makeHass(baseStates());
  window.el = el;
  window.tiles = () => [...el.shadowRoot.querySelectorAll(".tile")];
  window.streams = () => tiles().map((t) => t.querySelector("ha-camera-stream"));
  return el;
};
window.emit = (i, type, detail) =>
  streams()[i].dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }));
// Waits for the IntersectionObserver to report (it calls back on the next rendering steps).
window.frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50))));
window.CAMS = [{ camera: "camera.a_hd_stream", ptz: "button.a_move" }, "camera.b_hd_stream", "camera.c"];
`;

let browser;
let page;

before(async () => {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  page = await browser.newPage();
  await page.setContent("<!doctype html><html><body></body></html>");
  await page.addScriptTag({ content: stubs });
  await page.addScriptTag({ content: cardJs });
});

after(async () => {
  await browser?.close();
});

test("one tile per visible camera, each player given its camera and hass", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    return {
      cams: tiles().map((t) => t.dataset.cam),
      entities: streams().map((s) => s.stateObj?.entity_id),
      hass: streams().every((s) => s.hass === el._hass),
      muted: streams().every((s) => s.muted),
    };
  });
  assert.deepEqual(r.cams, ["a_hd_stream", "b_hd_stream", "c"]);
  assert.deepEqual(r.entities, ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]);
  assert.equal(r.hass, true);
  assert.equal(r.muted, true);
});

test("hiding, showing a camera or switching HD/SD never reconnects the other players", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const [a, , c] = streams();
    const start = window.__connects;
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    const hidden = { count: tiles().length, same: streams()[0] === a && streams()[1] === c, connects: window.__connects - start };
    el.hass = makeHass(baseStates());
    const shown = { order: tiles().map((t) => t.dataset.cam).join(","), connects: window.__connects - start };
    el._toggleQuality();
    const sd = { entity: streams()[0].stateObj?.entity_id, same: streams()[0] === a, connects: window.__connects - start };
    el._toggleQuality();
    return { hidden, shown, sd };
  });
  assert.deepEqual(r.hidden, { count: 2, same: true, connects: 0 });
  // Only the camera shown again gets a new player.
  assert.deepEqual(r.shown, { order: "a_hd_stream,b_hd_stream,c", connects: 1 });
  assert.deepEqual(r.sd, { entity: "camera.a_sd_stream", same: true, connects: 1 });
});

test("an unavailable camera shows its placeholder and an empty player", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    el.hass = makeHass({ ...baseStates(), "camera.c": st("camera.c", "unavailable") });
    return { off: tiles()[2].classList.contains("off"), empty: streams()[2].stateObj === undefined };
  });
  assert.deepEqual(r, { off: true, empty: true });
});

test("PTZ: arrows press their button, unavailable ones are greyed out and ignored", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    calls.length = 0;
    const tile = tiles()[0];
    tile.querySelector('[data-action="ptz"]').click();
    const open = tile.classList.contains("ptz-open");
    tile.querySelector(".move.left").click();
    tile.querySelector(".move.right").click();
    return {
      open,
      dis: tile.querySelector(".move.right").classList.contains("dis"),
      calls: [...calls],
      noPtzOnOthers: !tiles()[1].querySelector('[data-action="ptz"]'),
    };
  });
  assert.equal(r.open, true);
  assert.equal(r.dis, true);
  assert.deepEqual(r.calls, [["button", "press", "button.a_move_left"]]);
  assert.equal(r.noPtzOnOthers, true);
});

test("a tap on a camera puts its tile fullscreen, without reconnecting any player", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const start = window.__connects;
    const requested = [];
    const original = Element.prototype.requestFullscreen;
    Element.prototype.requestFullscreen = function () {
      requested.push(this.dataset.cam);
      return Promise.resolve();
    };
    tiles()[1].querySelector(".open").click();
    tiles()[0].querySelector(".open").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true }));
    Element.prototype.requestFullscreen = original;
    return { requested, connects: window.__connects - start };
  });
  assert.deepEqual(r.requested, ["b_hd_stream", "a_hd_stream"]);
  assert.equal(r.connects, 0);
});

// #145: digital zoom. The transform of the first tile's player, and where its zoom badge stands.
const zoomOf = () =>
  page.evaluate(() => {
    const tile = tiles()[0];
    const m = new DOMMatrix(getComputedStyle(tile._stream).transform);
    const [s, t] = [tile._stream, tile].map((n) => n.getBoundingClientRect());
    return {
      k: Math.round(m.a * 100) / 100,
      x: Math.round(m.e),
      // No gap between the image and the edges of the tile
      covered: s.left <= t.left + 0.5 && s.right >= t.right - 0.5 && s.top <= t.top + 0.5 && s.bottom >= t.bottom - 0.5,
      badge: tile.querySelector(".unzoom").hidden ? "" : tile.querySelector(".unzoom").textContent,
      full: tile.classList.contains("pseudo"),
    };
  });
const mountZoom = () =>
  page.evaluate(() => {
    mount(["camera.c"]);
    window.scrollTo(0, 0);
    window.__fs ??= [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const r = tiles()[0].getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
const unmountZoom = () =>
  page.evaluate(() => {
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = window.__fs;
    document.body.replaceChildren();
  });

test("zoom: a double tap zooms in on the point and back, a drag moves the image, a single tap still goes fullscreen (#145)", async () => {
  const r = await mountZoom();
  const start = await page.evaluate(() => window.__connects);
  // On the left edge: that edge stays at the edge
  await page.mouse.dblclick(r.x + 2, r.y + r.h / 2);
  await page.waitForTimeout(350);
  let z = await zoomOf();
  assert.deepEqual([z.k, z.covered, z.badge, z.full], [2.5, true, "2.5×", false]);
  assert.ok(z.x > -10, `on the left of the image: ${z.x}`);
  // Dragged to the left, then far past the edge: the image follows, never leaves a gap, and the drag is no tap
  await page.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.w / 2 - 100, r.y + r.h / 2, { steps: 4 });
  await page.mouse.up();
  const moved = await zoomOf();
  assert.ok(Math.abs(moved.x - z.x + 100) <= 2, `${z.x} -> ${moved.x}`);
  await page.mouse.move(r.x + r.w - 5, r.y + r.h / 2);
  await page.mouse.down();
  await page.mouse.move(r.x - 3000, r.y + r.h / 2, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  z = await zoomOf();
  assert.deepEqual([z.k, z.covered, z.full], [2.5, true, false]);
  // Its badge, then a double tap: the whole image again
  await page.evaluate(() => tiles()[0].querySelector(".unzoom").click());
  assert.deepEqual([(await zoomOf()).k, (await zoomOf()).badge], [1, ""]);
  await page.mouse.dblclick(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(350);
  await page.mouse.dblclick(r.x + r.w / 2, r.y + r.h / 2);
  await page.waitForTimeout(350);
  assert.equal((await zoomOf()).k, 1);
  // One tap: fullscreen, once no second one came; the double tap zooms there too, and leaving works while zoomed
  await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
  assert.equal((await zoomOf()).full, false);
  await page.waitForTimeout(350);
  assert.equal((await zoomOf()).full, true);
  // The stand-in player has no picture to give it a height there
  await page.evaluate(() => {
    tiles()[0]._stream.style.minHeight = "400px";
  });
  await page.mouse.dblclick(200, 200);
  await page.waitForTimeout(350);
  z = await zoomOf();
  assert.deepEqual([z.k, z.full], [2.5, true]);
  await page.mouse.click(300, 300);
  await page.waitForTimeout(350);
  z = await zoomOf();
  assert.deepEqual([z.full, z.k], [false, 1], "left: the whole image");
  assert.equal(await page.evaluate(() => window.__connects), start, "the stream goes on");
  // The card leaving the page: back to the whole image
  await page.evaluate(() => {
    el.remove();
    document.body.appendChild(el);
  });
  assert.equal((await zoomOf()).k, 1);
  await unmountZoom();
});

test("zoom: two fingers pinch, one finger still scrolls the page until then; trackpad pinch, not the plain wheel (#145)", async () => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 400, height: 500 } });
  const phone = await context.newPage();
  const desktop = page;
  page = phone;
  try {
    await phone.setContent("<!doctype html><html><body></body></html>");
    await phone.addScriptTag({ content: stubs });
    await phone.addScriptTag({ content: cardJs });
    const r = await mountZoom();
    await phone.evaluate(() => document.body.append(Object.assign(document.createElement("div"), { style: "height: 2000px" })));
    const cdp = await context.newCDPSession(phone);
    const touch = (type, ...pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
    // One finger: the page scrolls
    await touch("touchStart", [cx, cy]);
    for (const d of [10, 30, 60, 80]) await touch("touchMove", [cx, cy - d]);
    await touch("touchEnd");
    await phone.waitForTimeout(400);
    assert.ok((await phone.evaluate(() => scrollY)) > 20, "the page scrolls");
    assert.equal((await zoomOf()).k, 1);
    // (its momentum over)
    await phone.waitForTimeout(1000);
    await phone.evaluate(() => scrollTo(0, 0));
    await phone.waitForTimeout(100);
    assert.equal(await phone.evaluate(() => scrollY), 0);
    // Two fingers, twice as far apart: twice as large, the page left where it is
    await touch("touchStart", [cx - 40, cy]);
    await touch("touchStart", [cx - 40, cy], [cx + 40, cy]);
    for (const d of [50, 60, 80]) await touch("touchMove", [cx - d, cy], [cx + d, cy]);
    await touch("touchEnd");
    await phone.waitForTimeout(350);
    let z = await zoomOf();
    assert.ok(Math.abs(z.k - 2) < 0.05, String(z.k));
    assert.deepEqual([z.covered, z.full, await phone.evaluate(() => scrollY)], [true, false, 0]);
    // Zoomed: one finger moves the image, not the page
    await touch("touchStart", [cx, cy]);
    for (const d of [10, 30, 50]) await touch("touchMove", [cx - d, cy - d]);
    await touch("touchEnd");
    await phone.waitForTimeout(350);
    const moved = await zoomOf();
    assert.ok(moved.x < z.x - 20, `${z.x} -> ${moved.x}`);
    assert.deepEqual([moved.full, await phone.evaluate(() => scrollY)], [false, 0]);
    // Past the bottom of the image, the same finger scrolls the page
    await touch("touchStart", [cx, cy + 60]);
    for (const d of [50, 100, 150, 200]) await touch("touchMove", [cx, cy + 60 - d]);
    await touch("touchEnd");
    await phone.waitForTimeout(350);
    const down = await phone.evaluate(() => scrollY);
    assert.ok(down > 40 && down < 200, `scrolled by what the image could not follow: ${down}`);
    assert.deepEqual([(await zoomOf()).covered, (await zoomOf()).full], [true, false]);
    await phone.evaluate(() => scrollTo(0, 0));
    // Pinched back in: the whole image
    await touch("touchStart", [cx - 80, cy]);
    await touch("touchStart", [cx - 80, cy], [cx + 80, cy]);
    for (const d of [60, 40, 20]) await touch("touchMove", [cx - d, cy], [cx + d, cy]);
    await touch("touchEnd");
    z = await zoomOf();
    assert.deepEqual([z.k, z.badge], [1, ""]);
    // Wheel: the page's; with Ctrl (a trackpad pinch): the zoom
    const wheel = (ctrlKey, deltaY) =>
      phone.evaluate(
        ([ctrlKey, deltaY, x, y]) => tiles()[0].querySelector(".open").dispatchEvent(new WheelEvent("wheel", { ctrlKey, deltaY, clientX: x, clientY: y, bubbles: true, composed: true, cancelable: true })),
        [ctrlKey, deltaY, cx, cy],
      );
    assert.equal(await wheel(false, -50), true, "not taken");
    assert.equal((await zoomOf()).k, 1);
    assert.equal(await wheel(true, -50), false);
    assert.ok((await zoomOf()).k > 1.5);
    // The camera gone: back to the whole image
    await phone.evaluate(() => {
      el.hass = makeHass({ ...baseStates(), "camera.c": st("camera.c", "unavailable") });
    });
    assert.equal(await phone.evaluate(() => tiles()[0]._zoom.k), 1);
  } finally {
    page = desktop;
    await context.close();
  }
});

test("zoom: a slow pinch zooms too, and a gesture right after a tap cancels that tap (#145)", async () => {
  const r = await mountZoom();
  const fire = (type, id, x, y) =>
    page.evaluate(
      ([type, pointerId, clientX, clientY]) =>
        tiles()[0]
          .querySelector(".open")
          .dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY, pointerType: "touch", isPrimary: pointerId === 11, bubbles: true, composed: true })),
      [type, id, x, y],
    );
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  // Less than 1 % further apart at each move
  await fire("pointerdown", 11, cx - 60, cy);
  await fire("pointerdown", 12, cx + 60, cy);
  for (let i = 1; i <= 60; i++) await fire("pointermove", 12, cx + 60 + i, cy);
  assert.ok(Math.abs((await zoomOf()).k - 1.5) < 0.02, String((await zoomOf()).k));
  await fire("pointerup", 12, cx + 120, cy);
  await fire("pointerup", 11, cx - 60, cy);
  // A tap, then a drag at once: no fullscreen under the drag
  await page.mouse.click(cx, cy);
  await page.mouse.move(cx + 5, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 60, cy, { steps: 4 });
  await page.waitForTimeout(400);
  assert.equal((await zoomOf()).full, false);
  await page.mouse.up();
  await unmountZoom();
});

test("zoom: let go outside the image, it does not follow the mouse; Escape after a tap leaves fullscreen for good", async () => {
  const r = await mountZoom();
  const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
  await page.mouse.dblclick(cx, cy);
  await page.waitForTimeout(350);
  await page.mouse.move(r.x + 3, cy);
  await page.mouse.down();
  await page.mouse.move(Math.max(0, r.x - 7), cy + r.h, { steps: 1 });
  await page.mouse.up();
  const before = await zoomOf();
  await page.mouse.move(cx, cy);
  await page.mouse.move(cx + 80, cy + 20, { steps: 4 });
  assert.deepEqual(await zoomOf(), before);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(350);
  const full = await zoomOf();
  assert.deepEqual([full.full, full.k, full.badge], [true, 1, ""], "fullscreen from a zoomed tile: the whole image");
  await page.mouse.click(300, 300);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(350);
  assert.equal((await zoomOf()).full, false);
  await unmountZoom();
});

test("fullscreen_quality: HD in fullscreen by default and back, sound kept; a camera's own select is put back (#148)", async () => {
  await mountZoom();
  const r = await page.evaluate(() => {
    const out = {};
    mount([]);
    const quality = { ...st("select.c_stream_quality", "sd") };
    const hass = () => {
      const h = makeHass({ ...baseStates(), "select.c_stream_quality": { ...quality } });
      for (const id of ["camera.c", "select.c_stream_quality"]) h.entities[id] = { entity_id: id, device_id: "c" };
      h.callService = (domain, service, data) => calls.push([service, data.entity_id, data.option]);
      return h;
    };
    el.setConfig({ cameras: ["camera.a_hd_stream", "camera.c"], quality_entity: "input_select.q", sd_option: "SD" });
    const h = () => {
      const x = hass();
      x.states["input_select.q"] = st("input_select.q", "SD");
      return x;
    };
    el.hass = h();
    const [a, c] = tiles();
    a._audio = true;
    a._stream.muted = false;
    const play = () => a._stream.stateObj?.entity_id;
    out.grid = play();
    calls.length = 0;
    el._toggleFullscreen(a);
    el.hass = h();
    out.full = [play(), a._stream.muted, a.classList.contains("pseudo")];
    el._toggleFullscreen(a);
    out.back = [play(), a._stream.muted, calls.length];
    // In picture in picture: the stream stays until its window closes
    el._toggleFullscreen(a);
    el._pipTile = a;
    el._toggleFullscreen(a);
    out.pip = play();
    el._pipTile = null;
    el._toggleFullscreen(c);
    out.set = calls.splice(0);
    quality.state = "hd";
    el.hass = h();
    // Removed while fullscreen: put back too
    el.remove();
    out.reset = calls.splice(0);
    // same: nothing changes
    document.body.append(el);
    el.setConfig({ cameras: ["camera.a_hd_stream", "camera.c"], fullscreen_quality: "same", quality_entity: "input_select.q" });
    el.hass = h();
    el._toggleFullscreen(tiles()[0]);
    out.same = [tiles()[0]._stream.stateObj?.entity_id, calls.length];
    return out;
  });
  assert.deepEqual(r, {
    grid: "camera.a_sd_stream",
    full: ["camera.a_hd_stream", false, true],
    back: ["camera.a_sd_stream", false, 0],
    pip: "camera.a_hd_stream",
    set: [["select_option", "select.c_stream_quality", "hd"]],
    reset: [["select_option", "select.c_stream_quality", "sd"]],
    same: ["camera.a_sd_stream", 0],
  });
  await unmountZoom();
});

test("HD / SD in fullscreen: that camera alone, sound kept, the grid's again on the way out (#148)", async () => {
  await mountZoom();
  const r = await page.evaluate(() => {
    const out = {};
    const quality = st("select.c_stream_quality", "sd");
    const give = () => {
      const h = makeHass({ ...baseStates(), "select.c_stream_quality": { ...quality } });
      for (const id of ["camera.c", "select.c_stream_quality"]) h.entities[id] = { entity_id: id, device_id: "c" };
      h.callService = (domain, service, data) => calls.push([data.entity_id, data.option]);
      el.hass = h;
    };
    mount([]);
    el.setConfig({ cameras: ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"], sd_option: "SD", fullscreen_quality: "same", quality_entity: "input_select.none" });
    give();
    const [a, b, c] = tiles();
    a._audio = true;
    a._stream.muted = false;
    const play = () => a._stream.stateObj?.entity_id;
    const on = (t) => t.querySelector(".fq.on")?.dataset.q || null;
    out.grid = [play(), !!a.querySelector(".fullq")];
    el._toggleFullscreen(a);
    out.full = [play(), on(a)];
    a.querySelector('.fq[data-q="sd"]').click();
    out.sd = [play(), on(a), a._stream.muted, a.classList.contains("pseudo")];
    el._toggleFullscreen(a);
    out.back = [play(), a._stream.muted, !!a.querySelector(".fullq")];
    // Nothing to choose: no switch
    el._toggleFullscreen(b);
    out.none = !!b.querySelector(".fullq");
    el._toggleFullscreen(b);
    // Its own select: set, then put back
    calls.length = 0;
    el._toggleFullscreen(c);
    out.select = on(c);
    c.querySelector('.fq[data-q="hd"]').click();
    quality.state = "hd";
    give();
    out.picked = on(c);
    el._toggleFullscreen(c);
    out.calls = [...calls];
    el.setConfig({ cameras: ["camera.a_hd_stream"], hide_overlay: ["quality"] });
    el._toggleFullscreen(tiles()[0]);
    out.hidden = !!tiles()[0].querySelector(".fullq");
    el._toggleFullscreen(tiles()[0]);
    return out;
  });
  assert.deepEqual(r, {
    grid: ["camera.a_hd_stream", false],
    full: ["camera.a_hd_stream", "hd"],
    sd: ["camera.a_sd_stream", "sd", false, true],
    back: ["camera.a_hd_stream", false, false],
    none: false,
    select: "sd",
    picked: "hd",
    calls: [["select.c_stream_quality", "hd"], ["select.c_stream_quality", "sd"]],
    hidden: false,
  });
  await unmountZoom();
});

test("overlay_timeout: the controls fade out and come back; a finger's first tap only brings them back (#149)", async () => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 400, height: 500 } });
  const phone = await context.newPage();
  const desktop = page;
  page = phone;
  try {
    await phone.setContent("<!doctype html><html><body></body></html>");
    await phone.addScriptTag({ content: stubs });
    await phone.addScriptTag({ content: cardJs });
    const r = await mountZoom();
    await phone.evaluate(() => {
      el.setConfig({ cameras: ["camera.c"], overlay_timeout: 0.6 });
      window.details = 0;
      el.addEventListener("hass-more-info", () => window.details++);
    });
    const see = () =>
      phone.evaluate(() => {
        const t = tiles()[0];
        return { shown: !t.classList.contains("idle"), full: t.classList.contains("pseudo"), k: Math.round(t._zoom.k * 10) / 10, details };
      });
    const [cx, cy] = [r.x + r.w / 2, r.y + r.h / 2];
    assert.equal((await see()).shown, true);
    await phone.waitForTimeout(1000);
    assert.equal((await see()).shown, false);
    assert.equal(await phone.evaluate(() => getComputedStyle(tiles()[0].querySelector(".tools")).opacity), "0");
    // On the Details button nobody sees: they come back, the button is not pressed, no fullscreen
    const b = await phone.locator(".btn.details").boundingBox();
    await phone.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    assert.deepEqual(await see(), { shown: true, full: false, k: 1, details: 0 });
    await phone.waitForTimeout(1300);
    assert.deepEqual(await see(), { shown: false, full: false, k: 1, details: 0 });
    // Shown: the tap goes fullscreen, where they fade out too, and one tap does not leave
    await phone.touchscreen.tap(cx, cy);
    await phone.waitForTimeout(320);
    await phone.touchscreen.tap(cx, cy);
    await phone.waitForTimeout(320);
    assert.equal((await see()).full, true);
    await phone.waitForTimeout(700);
    assert.deepEqual(await see(), { shown: false, full: true, k: 1, details: 0 });
    await phone.touchscreen.tap(200, 200);
    await phone.waitForTimeout(320);
    assert.deepEqual(await see(), { shown: true, full: true, k: 1, details: 0 });
    // A mouse move brings them back, and its click acts at once
    await phone.waitForTimeout(900);
    await phone.mouse.move(150, 150);
    assert.equal((await see()).shown, true);
    await phone.mouse.click(150, 150);
    await phone.waitForTimeout(320);
    assert.equal((await see()).full, false);
    // A motion stays shown; without the option, nothing fades
    await phone.evaluate(() => tiles()[0].classList.add("motion"));
    await phone.waitForTimeout(1100);
    assert.deepEqual(await phone.evaluate(() => [".label", ".tools"].map((s) => getComputedStyle(tiles()[0].querySelector(s)).opacity)), ["1", "0"]);
    await phone.evaluate(() => el.setConfig({ cameras: ["camera.c"] }));
    await phone.waitForTimeout(900);
    assert.equal((await see()).shown, true);
    await unmountZoom();
  } finally {
    page = desktop;
    await context.close();
  }
});

test("hide_overlay: the parts named are left out of the images, the others stay (#149)", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const see = () => {
      const t = tiles()[0];
      return {
        tools: [...t.querySelectorAll(".tools .btn")].map((n) => n.dataset.action),
        label: getComputedStyle(t.querySelector(".label")).display !== "none",
        pad: t.querySelectorAll(".move").length,
      };
    };
    const all = see();
    el.setConfig({ cameras: CAMS, hide_overlay: ["name", "stream", "pip", "details", "ptz", "nothing"] });
    const bare = see();
    el.setConfig({ cameras: CAMS, hide_overlay: "details" });
    return { all, bare, one: see() };
  });
  assert.ok(r.all.tools.includes("ptz") && r.all.tools.includes("details") && r.all.label && r.all.pad === 4);
  assert.deepEqual(r.bare, { tools: [], label: false, pad: 0 });
  assert.deepEqual(r.one, { ...r.all, tools: r.all.tools.filter((t) => t !== "details") });
});

test("in fullscreen: image fitted, arrows shown, exit button instead of details, a tap exits", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const tile = tiles()[0];
    tile.querySelector('[data-action="ptz"]').click(); // opened in the grid: replaced by the fullscreen arrows
    // Fullscreen as the browser reports it.
    Object.defineProperty(el.shadowRoot, "fullscreenElement", { configurable: true, get: () => tile });
    tile.dispatchEvent(new Event("fullscreenchange"));
    const inside = {
      fit: tile.querySelector("ha-camera-stream").fitMode,
      buttons: [...tile.querySelectorAll(".tools [data-action]")].map((b) => b.dataset.action),
      arrows: tile.querySelectorAll(".move").length,
      label: tile.querySelector(".open").getAttribute("aria-label"),
    };
    calls.length = 0;
    tile.querySelector(".open").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, composed: true }));
    inside.key = calls.at(-1)?.[2];
    let exited = 0;
    const original = document.exitFullscreen;
    document.exitFullscreen = () => {
      exited++;
      return Promise.resolve();
    };
    tile.querySelector(".open").click();
    tile.querySelector('[data-action="fullscreen"]').click();
    document.exitFullscreen = original;
    delete el.shadowRoot.fullscreenElement;
    tile.dispatchEvent(new Event("fullscreenchange"));
    return {
      inside,
      exited,
      after: [...tile.querySelectorAll(".tools [data-action]")].map((b) => b.dataset.action),
    };
  });
  assert.deepEqual(r.inside, {
    fit: "contain",
    buttons: ["pip", "fullscreen"],
    arrows: 4,
    label: "Exit fullscreen",
    key: "button.a_move_left",
  });
  assert.equal(r.exited, 2);
  assert.deepEqual(r.after, ["ptz", "pip", "details"]);
});

test("without element fullscreen (iPhone), the card covers the screen itself, with the arrows", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const original = [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const start = window.__connects;
    const tile = tiles()[0];
    tile.querySelector(".open").click();
    const rect = tile.getBoundingClientRect();
    const pad = getComputedStyle(tile.querySelector(".pad")).display;
    calls.length = 0;
    tile.querySelector(".move.up").click();
    const press = calls.at(-1)?.[2];
    // A tap on the image leaves; Escape too.
    tile.querySelector(".open").click();
    const afterTap = tile.classList.contains("pseudo");
    tile.querySelector(".open").click();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    const afterEscape = tile.classList.contains("pseudo");
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = original;
    return {
      covers: Math.round(rect.width) === innerWidth && Math.round(rect.height) === innerHeight,
      pad,
      press,
      afterTap,
      afterEscape,
      connects: window.__connects - start,
    };
  });
  assert.deepEqual(r, {
    covers: true,
    pad: "block",
    press: "button.a_move_up",
    afterTap: false,
    afterEscape: false,
    connects: 0,
  });
});

test("the card's own fullscreen covers the screen inside a dashboard that holds fixed elements", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    // A section or a theme effect on an ancestor (transform, filter, containment) confines position: fixed.
    const box = document.createElement("div");
    box.style.cssText = "transform: translateZ(0); width: 300px; margin: 40px;";
    document.body.appendChild(box);
    box.appendChild(el);
    const original = [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const start = window.__connects;
    const tile = tiles()[0];
    tile.querySelector(".open").click();
    const rect = tile.getBoundingClientRect();
    const raised = tile.matches(":popover-open");
    tile.querySelector(".open").click();
    const after = { popover: tile.hasAttribute("popover"), shown: getComputedStyle(tile).display !== "none" };
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = original;
    return {
      covers: Math.round(rect.left) === 0 && Math.round(rect.top) === 0 && Math.round(rect.width) === innerWidth && Math.round(rect.height) === innerHeight,
      raised,
      after,
      connects: window.__connects - start,
    };
  });
  assert.deepEqual(r, { covers: true, raised: true, after: { popover: false, shown: true }, connects: 0 });
});

test("in fullscreen, a camera without pan & tilt shows no pad", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const original = [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const tile = tiles()[1];
    tile.querySelector(".open").click();
    const pseudo = tile.classList.contains("pseudo");
    const pad = getComputedStyle(tile.querySelector(".pad")).display;
    tile.querySelector(".open").click();
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = original;
    return { pseudo, pad };
  });
  assert.deepEqual(r, { pseudo: true, pad: "none" });
});

test("the details button opens the camera dialog", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const opened = [];
    el.addEventListener("hass-more-info", (e) => opened.push(e.detail.entityId));
    tiles()[1].querySelector('[data-action="details"]').click();
    return opened;
  });
  assert.deepEqual(r, ["camera.b_hd_stream"]);
});

test("with the arrows shown, a tap on the image closes them instead of going fullscreen", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    let requested = 0;
    const original = Element.prototype.requestFullscreen;
    Element.prototype.requestFullscreen = () => {
      requested++;
      return Promise.resolve();
    };
    const tile = tiles()[0];
    tile.querySelector('[data-action="ptz"]').click();
    tile.querySelector(".open").click();
    Element.prototype.requestFullscreen = original;
    return { closed: !tile.classList.contains("ptz-open"), requested };
  });
  assert.deepEqual(r, { closed: true, requested: 0 });
});

test("a held arrow keeps moving the camera; arrow keys move it too", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    calls.length = 0;
    const tile = tiles()[0];
    tile.querySelector('[data-action="ptz"]').click();
    const left = tile.querySelector(".move.left");
    left.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    await new Promise((r) => setTimeout(r, 1000));
    left.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, composed: true }));
    const held = calls.length;
    await new Promise((r) => setTimeout(r, 500));
    const afterRelease = calls.length;
    // The click that follows a pointer press does not press again.
    left.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));
    const afterClick = calls.length;
    tile.querySelector(".open").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, composed: true }));
    return { held, afterRelease, afterClick, last: calls.at(-1) };
  });
  // Press at 0, then 500 ms hold, then every 350 ms: 2 or 3 presses within a second.
  assert.ok(r.held >= 2 && r.held <= 3, `held: ${r.held}`);
  assert.equal(r.afterRelease, r.held);
  assert.equal(r.afterClick, r.held);
  assert.deepEqual(r.last, ["button", "press", "button.a_move_up"]);
});

test("a spinner shows until the first frame", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const loading = tiles().map((t) => t.classList.contains("loading"));
    emit(0, "load");
    el.hass = makeHass(baseStates()); // a mere state update keeps it loaded
    return { loading, after: tiles().map((t) => t.classList.contains("loading")) };
  });
  assert.deepEqual(r.loading, [true, true, true]);
  assert.deepEqual(r.after, [false, true, true]);
});

test("a privacy badge spins until its switch answers, and ignores taps meanwhile", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    calls.length = 0;
    const chip = () => el.shadowRoot.querySelector('[data-toggle="switch.b_privacy"]');
    chip().click();
    const pending = chip().classList.contains("pending");
    chip().click();
    const taps = calls.length;
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    return { pending, taps, after: chip().className };
  });
  assert.equal(r.pending, true);
  assert.equal(r.taps, 1);
  assert.match(r.after, /private/);
});

test("the sound button shows on streams with sound, for one camera at a time", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const sound = (i) => tiles()[i].querySelector('[data-action="sound"]');
    const before = !!sound(0);
    for (const i of [0, 1]) emit(i, "streams", { hasAudio: true, hasVideo: true });
    emit(2, "streams", { hasAudio: false, hasVideo: true });
    const shown = [0, 1, 2].map((i) => !!sound(i));
    sound(0).click();
    const first = streams().map((s) => s.muted);
    sound(1).click();
    const second = streams().map((s) => s.muted);
    sound(1).click();
    return {
      before,
      shown,
      first,
      second,
      third: streams().map((s) => s.muted),
      icon: sound(0).querySelector("ha-icon").getAttribute("icon"),
    };
  });
  // Only streams that carry sound get the button.
  assert.equal(r.before, false);
  assert.deepEqual(r.shown, [true, true, false]);
  assert.deepEqual(r.first, [false, true, true]);
  assert.deepEqual(r.second, [true, false, true]);
  assert.deepEqual(r.third, [true, true, true]);
  assert.equal(r.icon, "mdi:volume-off");
});

test("a WebRTC stream gets the sound button, and unmuting plays it again so that it keeps its sound", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const sound = (i) => tiles()[i].querySelector('[data-action="sound"]');
    const before = !!sound(0);
    // Muted, Home Assistant's WebRTC player has no audio track: it says so.
    emit(0, "streams", { hasAudio: false, hasVideo: true });
    emit(0, "stream-type-changed", { type: "web_rtc" });
    emit(1, "stream-type-changed", { type: "hls" });
    const shown = [!!sound(0), !!sound(1)];
    const s = streams()[0];
    s.history = [];
    sound(0).click();
    await frames();
    const afterOn = { muted: s.muted, history: s.history, entity: s.stateObj?.entity_id };
    s.history = [];
    sound(0).click();
    await frames();
    return { before, shown, afterOn, afterOff: { muted: s.muted, history: s.history } };
  });
  assert.equal(r.before, false);
  assert.deepEqual(r.shown, [true, false]);
  // Unmuted, then emptied and given its camera again: a new session, with sound.
  assert.equal(r.afterOn.muted, false);
  assert.deepEqual(r.afterOn.history, [undefined, "camera.a_hd_stream"]);
  assert.equal(r.afterOn.entity, "camera.a_hd_stream");
  // Muting again just mutes.
  assert.equal(r.afterOff.muted, true);
  assert.deepEqual(r.afterOff.history, []);
});

test("a camera that can play WebRTC gets the sound button as soon as its capabilities are known", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const sound = (i) => tiles()[i].querySelector('[data-action="sound"]');
    // HLS shown first, without sound (G.711 is not in HLS); the camera also offers WebRTC.
    emit(0, "stream-type-changed", { type: "hls" });
    emit(0, "camera-capabilities-changed", { capabilities: { frontend_stream_types: ["hls", "web_rtc"] } });
    emit(1, "camera-capabilities-changed", { capabilities: { frontend_stream_types: ["hls"] } });
    const shown = [!!sound(0), !!sound(1)];
    const s = streams()[0];
    s.history = [];
    sound(0).click();
    await frames();
    return { shown, history: s.history, muted: s.muted };
  });
  assert.deepEqual(r.shown, [true, false]);
  // Unmuting plays it again, so the player can pick WebRTC with its sound.
  assert.equal(r.muted, false);
  assert.deepEqual(r.history, [undefined, "camera.a_hd_stream"]);
});

test("a camera offering WebRTC plays it alone, with Home Assistant's player as the fallback", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const states = baseStates();
    for (const id of Object.keys(states)) states[id].attributes = { supported_features: 2, entity_picture: `/api/camera_proxy/${id}?token=t` };
    const hass = makeHass(states);
    hass.callWS = async ({ entity_id }) => ({
      frontend_stream_types: entity_id === "camera.a_hd_stream" ? ["hls", "web_rtc"] : ["hls"],
    });
    mount(CAMS);
    el.hass = hass;
    await frames();
    const t = tiles();
    const rtc = () => t[0].querySelector("ha-web-rtc-player");
    const first = {
      rtc: rtc()?.entityid,
      hls0: !!t[0].querySelector("ha-camera-stream"),
      hls1: t[1].querySelector("ha-camera-stream")?.stateObj?.entity_id,
      sound: !!t[0].querySelector('[data-action="sound"]'),
      muted: rtc()?.muted,
      poster: rtc()?.posterUrl,
    };
    // Turning the sound on starts a new WebRTC session, unmuted.
    const before = rtc();
    t[0].querySelector('[data-action="sound"]').click();
    await frames();
    const replay = { fresh: rtc() !== before && !!rtc(), muted: rtc()?.muted };
    // A session without video: Home Assistant's player takes over.
    rtc().dispatchEvent(new CustomEvent("streams", { detail: { hasAudio: false, hasVideo: false }, bubbles: true, composed: true }));
    await frames();
    const fallback = { rtc: !!rtc(), hls: t[0].querySelector("ha-camera-stream")?.stateObj?.entity_id };
    return { first, replay, fallback };
  });
  assert.deepEqual(r.first, { rtc: "camera.a_hd_stream", hls0: false, hls1: "camera.b_hd_stream", sound: true, muted: true, poster: "/api/camera_proxy/camera.a_hd_stream?token=t" });
  assert.deepEqual(r.replay, { fresh: true, muted: false });
  assert.deepEqual(r.fallback, { rtc: false, hls: "camera.a_hd_stream" });
});

test("a camera switching its stream (Tapo stream_quality) plays again", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const s = streams()[2];
    s.history = [];
    const states = { ...baseStates() };
    states["camera.c"] = { ...states["camera.c"], attributes: { supported_features: 2, stream_quality: "hd" } };
    el.hass = makeHass(states);
    await frames();
    s.history = [];
    const next = { ...states, "camera.c": { ...states["camera.c"], attributes: { supported_features: 2, stream_quality: "sd" } } };
    el.hass = makeHass(next);
    await frames();
    return { history: s.history, entity: s.stateObj?.entity_id, quality: s.stateObj?.attributes?.stream_quality };
  });
  // Emptied, then given the camera again after the player rendered: the player starts a new session.
  assert.deepEqual(r.history.slice(0, 2), [undefined, "camera.c"]);
  assert.equal(r.entity, "camera.c");
  assert.equal(r.quality, "sd");
});

test("players are emptied while the page is hidden and filled again when it comes back", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const setVisibility = (v) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    setVisibility("hidden");
    const paused = streams().every((s) => s.stateObj === undefined);
    setVisibility("visible");
    return { paused, resumed: streams().map((s) => s.stateObj?.entity_id) };
  });
  assert.equal(r.paused, true);
  assert.deepEqual(r.resumed, ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]);
});

test("the same camera listed twice gets two tiles", async () => {
  const n = await page.evaluate(() => {
    mount(["camera.c", "camera.c"]);
    return tiles().length;
  });
  assert.equal(n, 2);
});

test("the HD / SD switch selects the option tapped, and a tap on the current one does nothing", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    const opt = (q) => el.shadowRoot.querySelector(`[data-quality="${q}"]`);
    const state = () => ({ hd: opt("hd").classList.contains("on"), entity: streams()[0].stateObj?.entity_id });
    opt("hd").click();
    const first = state();
    opt("sd").click();
    const second = state();
    opt("sd").click();
    const third = state();
    opt("hd").click();
    return { first, second, third, checked: opt("hd").getAttribute("aria-checked") };
  });
  assert.deepEqual(r.first, { hd: true, entity: "camera.a_hd_stream" });
  assert.deepEqual(r.second, { hd: false, entity: "camera.a_sd_stream" });
  assert.deepEqual(r.third, r.second);
  assert.equal(r.checked, "true");
});

test("a single camera fills the card: no margin around the image, right under the header", async () => {
  const r = await page.evaluate(() => {
    mount(["camera.a_hd_stream"]);
    const card = el.shadowRoot.querySelector("ha-card").getBoundingClientRect();
    const banner = el.shadowRoot.querySelector(".banner").getBoundingClientRect();
    const tile = tiles()[0].getBoundingClientRect();
    const solo = [card.left - tile.left, card.right - tile.right, card.bottom - tile.bottom, tile.top - banner.bottom].map(Math.round);
    mount(["camera.a_hd_stream", "camera.c"]);
    const t = tiles()[0].getBoundingClientRect();
    const c = el.shadowRoot.querySelector("ha-card").getBoundingClientRect();
    return { solo, several: Math.round(t.left - c.left) };
  });
  assert.deepEqual(r, { solo: [0, 0, 0, 0], several: 12 });
});

test("a single hidden camera: no quality switch and nothing under the header", async () => {
  const r = await page.evaluate(() => {
    mount(["camera.b_hd_stream"]);
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    const view = el.shadowRoot.querySelector(".view");
    return {
      tiles: tiles().length,
      quality: !!el.shadowRoot.querySelector(".seg"),
      empty: view.childElementCount === 0 && getComputedStyle(view).display === "none",
      // The banner runs to the card's bottom edge: no blank strip under it.
      gap: Math.round(el.shadowRoot.querySelector("ha-card").getBoundingClientRect().bottom - el.shadowRoot.querySelector(".banner").getBoundingClientRect().bottom),
    };
  });
  assert.deepEqual(r, { tiles: 0, quality: false, empty: true, gap: 0 });
});

test("an entry without a camera entity does not count: header, tile label and hidden panel all treat the card as single", async () => {
  const r = await page.evaluate(() => {
    // A mistyped key: the second entry has no camera and is skipped.
    mount(["camera.b_hd_stream", { entity_id: "camera.c" }]);
    emit(0, "load");
    const head = {
      toggle: !!el.shadowRoot.querySelector(".toggle"),
      label: tiles()[0].querySelector(".label .text").textContent,
    };
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    return { ...head, panel: !!el.shadowRoot.querySelector(".asleep") };
  });
  assert.deepEqual(r, { toggle: true, label: "Live", panel: false });
});

test("several cameras all hidden still point to the badges", async () => {
  const r = await page.evaluate(() => {
    mount(["camera.b_hd_stream", "camera.b_hd_stream"]);
    const label = tiles()[0].querySelector(".label .text").textContent;
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    return { label, panel: el.shadowRoot.querySelector(".asleep")?.textContent };
  });
  assert.notEqual(r.label, "Live");
  assert.equal(r.panel, "Tap a badge to show a camera");
});

test("a tile kept when the card goes from two cameras to one switches its label to Live", async () => {
  const r = await page.evaluate(() => {
    mount(["camera.c", "camera.b_hd_stream"]);
    const tile = tiles()[0];
    emit(0, "load");
    const before = tile.querySelector(".label .text").textContent;
    el.setConfig({ cameras: ["camera.c"] });
    return { before, same: tiles()[0] === tile, after: tiles()[0].querySelector(".label .text").textContent };
  });
  assert.deepEqual(r, { before: "camera.c", same: true, after: "Live" });
});

test("entries without any camera entity show the empty-card message, not a hint about badges", async () => {
  const r = await page.evaluate(() => {
    mount([{ entity_id: "camera.c" }]);
    return { asleep: !!el.shadowRoot.querySelector(".asleep"), empty: !!el.shadowRoot.querySelector(".empty") };
  });
  assert.deepEqual(r, { asleep: false, empty: true });
});

test("a single camera's toggle uses the badge marks: live dot while filming, lock while hidden", async () => {
  const r = await page.evaluate(() => {
    mount(["camera.b_hd_stream"]);
    const mark = () => {
      const t = el.shadowRoot.querySelector(".toggle");
      return { cls: t.className, dot: !!t.querySelector(".dot"), icon: t.querySelector("ha-icon")?.getAttribute("icon") ?? null };
    };
    const live = mark();
    el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
    return { live, hidden: mark() };
  });
  assert.deepEqual(r.live, { cls: "toggle exposed", dot: true, icon: null });
  assert.deepEqual(r.hidden, { cls: "toggle private", dot: false, icon: "mdi:eye-lock" });
});

test("a fullscreen tile (iPhone) removed by its camera going hidden gives the page scroll back", async () => {
  const r = await page.evaluate(() => {
    const scroll = () => [document.documentElement.style.overflow, document.body.style.overflow];
    const original = [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const out = {};
    // One of several cameras hidden, then the only camera hidden.
    for (const [name, cams, index] of [["some", CAMS, 1], ["all", ["camera.b_hd_stream"], 0]]) {
      mount(cams);
      tiles()[index].querySelector(".open").click();
      const locked = scroll();
      el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
      out[name] = { locked, released: scroll(), pseudo: el._pseudo };
    }
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = original;
    return out;
  });
  for (const name of ["some", "all"]) {
    assert.deepEqual(r[name], { locked: ["hidden", "hidden"], released: ["", ""], pseudo: null }, name);
  }
});

test("a held arrow stops when it is re-rendered or its tile removed before the release", async () => {
  const r = await page.evaluate(async () => {
    const hold = async (detach) => {
      mount(CAMS);
      const tile = tiles()[0];
      tile.querySelector('[data-action="ptz"]').click();
      calls.length = 0;
      tile.querySelector(".move.left").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
      detach(tile);
      await new Promise((r) => setTimeout(r, 1300));
      return calls.length;
    };
    return {
      // The player reports sound: the buttons and arrows are re-rendered under the finger.
      rerendered: await hold(() => emit(0, "streams", { hasAudio: true, hasVideo: true })),
      removed: await hold(() => el.setConfig({ cameras: ["camera.c"] })),
    };
  });
  // Only the press at pointerdown: no repeat on a button that is gone.
  assert.deepEqual(r, { rerendered: 1, removed: 1 });
});

test("a refused privacy toggle stops the badge spinning at once", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    const unhandled = [];
    const onUnhandled = (e) => unhandled.push(String(e.reason));
    window.addEventListener("unhandledrejection", onUnhandled);
    el._hass.callService = () => Promise.reject(new Error("Unauthorized"));
    const chip = () => el.shadowRoot.querySelector('[data-toggle="switch.b_privacy"]');
    chip().click();
    const pending = chip().classList.contains("pending");
    await new Promise((r) => setTimeout(r, 50));
    window.removeEventListener("unhandledrejection", onUnhandled);
    return { pending, after: chip().classList.contains("pending"), unhandled };
  });
  assert.deepEqual(r, { pending: true, after: false, unhandled: [] });
});

// WCAG contrast of the hidden camera's badge and toggle over the card, in HA's default light and dark themes:
// the label is 11 px text (4.5:1), the toggle's lock an icon that carries the state on its own (3:1).
const THEMES = {
  light: { "--success-color": "#43a047", "--primary-text-color": "#212121", "--card-background-color": "#ffffff" },
  dark: { "--success-color": "#43a047", "--primary-text-color": "#e1e1e1", "--card-background-color": "#1c1c1c" },
  // A theme that leaves --success-color out: the card's own green fallback.
  "light (no --success-color)": { "--primary-text-color": "#212121", "--card-background-color": "#ffffff" },
};
const parseColor = (s) => {
  let m = s.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);
  if (m) return { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] };
  m = s.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)$/);
  if (m) return { rgb: [+m[1] * 255, +m[2] * 255, +m[3] * 255], a: m[4] === undefined ? 1 : +m[4] };
  throw new Error(`unparsed colour ${s}`);
};
const over = (top, under) => top.rgb.map((c, i) => c * top.a + under[i] * (1 - top.a));
const lum = (rgb) => {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [name, vars] of Object.entries(THEMES)) {
  test(`a hidden camera's badge text and toggle icon stay readable in the ${name} theme`, async () => {
    const styles = await page.evaluate((vars) => {
      const read = (cameras) => {
        mount(cameras);
        for (const [k, v] of Object.entries(vars)) el.style.setProperty(k, v);
        el.hass = makeHass({ ...baseStates(), "switch.b_privacy": st("switch.b_privacy", "on") });
        return el.shadowRoot;
      };
      let root = read(["camera.b_hd_stream", "camera.c"]);
      const chip = root.querySelector(".chip.private");
      const badge = { text: getComputedStyle(chip.querySelector("span")).color, bg: getComputedStyle(chip).backgroundColor };
      root = read(["camera.b_hd_stream"]);
      const t = root.querySelector(".toggle.private");
      const toggle = { text: getComputedStyle(t.querySelector("ha-icon")).color, bg: getComputedStyle(t).backgroundColor };
      return { badge, toggle };
    }, vars);
    const card = parseColor(vars["--card-background-color"].replace(/^#(..)(..)(..)$/, (_, r, g, b) => `rgb(${parseInt(r, 16)}, ${parseInt(g, 16)}, ${parseInt(b, 16)})`)).rgb;
    const ratio = ({ text, bg }) => {
      const back = over(parseColor(bg), card);
      return contrast(over(parseColor(text), back), back);
    };
    const badge = ratio(styles.badge);
    const toggle = ratio(styles.toggle);
    assert.ok(badge >= 4.5, `badge label ${badge.toFixed(2)}:1 < 4.5:1 (${JSON.stringify(styles.badge)})`);
    assert.ok(toggle >= 3, `toggle icon ${toggle.toFixed(2)}:1 < 3:1 (${JSON.stringify(styles.toggle)})`);
  });
}

// Narrow header (Sections view, 4 to 6 columns: about 160 to 250 px): the title keeps a few letters, and no
// badge, toggle or HD / SD switch sticks out of the card, with a long title and long badge names.
for (const width of [160, 245]) {
  test(`at ${width} px the header keeps its title readable and every control inside the card`, async () => {
    const r = await page.evaluate((width) => {
      const out = [];
      for (const language of ["en", "pl", "sr-Latn", "el", "bg", "ro"]) {
        for (const cameras of [
          [{ camera: "camera.b_hd_stream", name: "Living room camera by the window", privacy: "switch.b_privacy" }],
          [
            { camera: "camera.a_hd_stream", short_name: "Living room by the window", privacy: "switch.a_privacy" },
            { camera: "camera.b_hd_stream", short_name: "Garden and terrace", privacy: "switch.b_privacy" },
            "camera.c",
          ],
        ]) {
          document.body.replaceChildren();
          const box = document.createElement("div");
          box.style.width = `${width}px`;
          document.body.appendChild(box);
          const card = document.createElement("home-camera-card");
          card.setConfig({ cameras, language, title: cameras.length > 1 ? "Cameras of the house and garden" : undefined });
          box.appendChild(card);
          const states = baseStates();
          states["switch.a_privacy"] = st("switch.a_privacy", "off");
          card.hass = makeHass(states);
          const root = card.shadowRoot;
          // The stand-in ha-icon has no size of its own: give it Home Assistant's.
          for (const i of root.querySelectorAll("ha-icon"))
            Object.assign(i.style, { display: "inline-block", width: "var(--mdc-icon-size, 24px)", height: "var(--mdc-icon-size, 24px)" });
          const inner = root.querySelector(".head").getBoundingClientRect();
          const name = root.querySelector(".name");
          // The illustrated header's wall and floor run edge to edge on purpose (over the card's padding).
          const outside = [...root.querySelectorAll(".head *")]
            .filter((n) => !n.matches(".banner, :is(.hc-walls, .hc-scene), :is(.hc-walls, .hc-scene) *"))
            .filter((n) => {
              const b = n.getBoundingClientRect();
              return b.width && (b.right > inner.right + 0.5 || b.left < inner.left - 0.5);
            })
            .map((n) => n.className || n.tagName);
          const ch = parseFloat(getComputedStyle(name).fontSize) * 0.5;
          out.push({ language, cameras: cameras.length, name: name.getBoundingClientRect().width, ch, outside });
        }
      }
      return out;
    }, width);
    for (const m of r) {
      const what = `${m.language}, ${m.cameras} camera(s)`;
      assert.ok(m.name >= 4 * m.ch, `${what}: title ${m.name.toFixed(1)} px, under 4 characters`);
      assert.deepEqual(m.outside, [], `${what}: outside the card`);
    }
  });
}

test("a header re-render gives the focus back without scrolling the page", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    // The card below the fold, its badge focused, the page scrolled back to the top.
    const spacer = document.createElement("div");
    spacer.style.height = "3000px";
    document.body.appendChild(spacer);
    const card = document.createElement("home-camera-card");
    card.setConfig({ cameras: CAMS });
    document.body.appendChild(card);
    card.hass = makeHass(baseStates());
    card.shadowRoot.querySelector('.chip[data-toggle="switch.b_privacy"]').focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const args = [];
    const focus = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function (...a) {
      args.push(a[0] ?? null);
      return focus.apply(this, a);
    };
    try {
      // The switch turns on: the header is rebuilt and the new badge takes the focus back.
      const states = baseStates();
      states["switch.b_privacy"] = st("switch.b_privacy", "on");
      card.hass = makeHass(states);
    } finally {
      HTMLElement.prototype.focus = focus;
    }
    const active = card.shadowRoot.activeElement;
    return { args, scrollY: window.scrollY, toggle: active?.dataset?.toggle };
  });
  assert.equal(r.toggle, "switch.b_privacy");
  assert.deepEqual(r.args, [{ preventScroll: true }]);
  assert.equal(r.scrollY, 0);
});

// Six layouts, each with the card placed directly and wrapped in a <div> (as layout-card, button-card or a
// custom stack do): a parent sized by its content (inline-block, an auto grid column) must not fold the card,
// and two cards side by side in a 1fr 1fr grid (layout-card, grid card, horizontal-stack) must shrink to their
// half instead of overflowing it, at 320, 360 and 500 px.
test("in content-sized containers the card keeps a usable width, and in a 1fr 1fr grid it shrinks to its half", async () => {
  const r = await page.evaluate(() => {
    const out = [];
    for (const [name, css, width] of [
      ["inline-block", "display: inline-block", 0],
      ["grid auto", "display: grid; grid-template-columns: auto", 0],
      ["grid 1fr 1fr at 320 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 320],
      ["grid 1fr 1fr at 360 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 360],
      ["grid 1fr 1fr at 500 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 500],
    ]) {
      for (const wrapped of [false, true]) {
        document.body.replaceChildren();
        const box = document.createElement("div");
        box.style.cssText = css;
        if (width) box.style.width = `${width}px`;
        document.body.appendChild(box);
        const cards = [];
        for (const cameras of width ? [CAMS, ["camera.c"]] : [CAMS]) {
          const card = document.createElement("home-camera-card");
          card.setConfig({ cameras });
          if (wrapped) {
            const div = document.createElement("div");
            div.appendChild(card);
            box.appendChild(div);
          } else box.appendChild(card);
          card.hass = makeHass(baseStates());
          // The stand-in ha-icon has no size of its own: give it Home Assistant's.
          for (const i of card.shadowRoot.querySelectorAll("ha-icon"))
            Object.assign(i.style, { display: "inline-block", width: "var(--mdc-icon-size, 24px)", height: "var(--mdc-icon-size, 24px)" });
          cards.push(card);
        }
        const outer = box.getBoundingClientRect();
        for (const card of cards) {
          const c = card.getBoundingClientRect();
          const tile = card.shadowRoot.querySelector(".tile").getBoundingClientRect();
          out.push({
            what: `${name}, ${wrapped ? "in a div" : "direct"}, ${card._config.cameras.length} camera(s)`,
            split: !!width,
            half: width ? (width - 8) / 2 : 0,
            card: c.width,
            overflow: Math.max(c.right - outer.right, 0),
            tile: tile.width,
            h: tile.height,
            tileOut: Math.max(tile.right - c.right, 0),
            // Content cut off by ha-card (overflow: hidden): its scroll width goes past its own.
            clipped: (() => {
              const ha = card.shadowRoot.querySelector("ha-card");
              return ha.scrollWidth - ha.clientWidth;
            })(),
          });
        }
      }
    }
    return out;
  });
  for (const m of r) {
    if (m.split) {
      assert.ok(Math.abs(m.card - m.half) < 1, `${m.what}: card ${m.card} px wide, its column ${m.half} px`);
      assert.ok(m.overflow < 0.5, `${m.what}: ${m.overflow} px past the grid`);
      assert.ok(m.tile > 0 && m.tileOut < 0.5, `${m.what}: tile ${m.tile} px, ${m.tileOut} px past the card`);
      assert.ok(m.clipped <= 0, `${m.what}: ${m.clipped} px of content cut off inside the card`);
    } else {
      assert.ok(m.card >= 240, `${m.what}: card ${m.card} px wide`);
      assert.ok(m.tile >= 200 && m.h >= 100, `${m.what}: tile ${m.tile} x ${m.h} px`);
    }
  }
});

// The header's text must not set the card's minimum width: `.name` and the badges are nowrap, and overflow: hidden
// does not lower an element's min-content width, so a long title, a single camera's long name or its privacy badge
// made the card refuse its half of a 1fr 1fr grid (layout-card) and run 35 to 395 px past it, placed directly or
// wrapped in a <div>. Each header ends with an ellipsis instead, and content-sized parents keep their width.
test("a long title, a single camera's long name or its privacy badge never widens the card past its grid column", async () => {
  const r = await page.evaluate(() => {
    const out = [];
    const configs = [
      ["long title", { title: "Cameras of the house and garden", cameras: [{ camera: "camera.a_hd_stream", short_name: "Living room by the window", privacy: "switch.b_privacy" }, "camera.b_hd_stream", "camera.c"] }],
      ["single camera, long name", { cameras: [{ camera: "camera.c", name: "Living room camera by the window", privacy: "switch.b_privacy" }] }],
      ["single camera, privacy off", { cameras: [{ camera: "camera.c", privacy: "switch.b_privacy" }] }],
      ["single camera, privacy unavailable", { cameras: [{ camera: "camera.c", privacy: "switch.u" }] }],
    ];
    for (const [name, css, width] of [
      ["inline-block", "display: inline-block", 0],
      ["grid auto", "display: grid; grid-template-columns: auto", 0],
      ["grid 1fr 1fr at 320 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 320],
      ["grid 1fr 1fr at 360 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 360],
      ["grid 1fr 1fr at 500 px", "display: grid; grid-template-columns: 1fr 1fr; gap: 8px", 500],
    ]) {
      for (const wrapped of [false, true]) {
        for (const [cfgName, cfg] of configs) {
          document.body.replaceChildren();
          const box = document.createElement("div");
          box.style.cssText = css;
          if (width) box.style.width = `${width}px`;
          document.body.appendChild(box);
          const cards = [];
          for (let i = 0; i < (width ? 2 : 1); i++) {
            const card = document.createElement("home-camera-card");
            card.setConfig(cfg);
            if (wrapped) {
              const div = document.createElement("div");
              div.appendChild(card);
              box.appendChild(div);
            } else box.appendChild(card);
            const states = baseStates();
            states["switch.u"] = st("switch.u", "unavailable");
            card.hass = makeHass(states);
            for (const ic of card.shadowRoot.querySelectorAll("ha-icon"))
              Object.assign(ic.style, { display: "inline-block", width: "var(--mdc-icon-size, 24px)", height: "var(--mdc-icon-size, 24px)" });
            cards.push(card);
          }
          const outer = box.getBoundingClientRect();
          for (const card of cards) {
            const c = card.getBoundingClientRect();
            const ha = card.shadowRoot.querySelector("ha-card");
            const head = card.shadowRoot.querySelector(".header").getBoundingClientRect();
            const title = card.shadowRoot.querySelector(".name");
            out.push({
              what: `${cfgName}, ${name}, ${wrapped ? "in a div" : "direct"}`,
              split: !!width,
              half: width ? (width - 8) / 2 : 0,
              card: c.width,
              overflow: Math.max(c.right - outer.right, 0),
              headOut: Math.max(head.right - c.right, 0),
              clipped: ha.scrollWidth - ha.clientWidth,
              title: title ? title.getBoundingClientRect().width : null,
            });
          }
        }
      }
    }
    return out;
  });
  assert.equal(r.length, 4 * (2 + 3 * 2) * 2);
  for (const m of r) {
    if (m.split) {
      assert.ok(Math.abs(m.card - m.half) < 1, `${m.what}: card ${m.card} px wide, its column ${m.half} px`);
      assert.ok(m.overflow < 0.5, `${m.what}: ${m.overflow} px past the grid`);
    } else assert.ok(m.card >= 240, `${m.what}: card ${m.card} px wide`);
    assert.ok(m.headOut < 0.5 && m.clipped <= 0, `${m.what}: header ${m.headOut} px past the card, ${m.clipped} px cut off`);
    // The title keeps a few letters (min-width: 4ch on .name, about 30 px at 16 px).
    if (m.title !== null) assert.ok(m.title >= 28, `${m.what}: title ${m.title} px`);
  }
});


test("players are emptied while the card is scrolled off screen and filled again when it comes back", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    await frames();
    const shown = streams().map((s) => s.stateObj?.entity_id);
    el.style.display = "block";
    el.style.marginTop = "5000px";
    await frames();
    const paused = streams().every((s) => s.stateObj === undefined);
    // A state update while off screen does not bring the streams back.
    el.hass = makeHass(baseStates());
    const stillPaused = streams().every((s) => s.stateObj === undefined);
    el.style.marginTop = "";
    await frames();
    const resumed = streams().map((s) => s.stateObj?.entity_id);
    el.remove();
    return { shown, paused, stillPaused, resumed };
  });
  assert.deepEqual(r.shown, ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]);
  assert.equal(r.paused, true);
  assert.equal(r.stillPaused, true);
  assert.deepEqual(r.resumed, r.shown);
});

test("a tile in the card's own fullscreen keeps playing while the card is off screen", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    el._setPseudo(tiles()[0], true);
    el.style.display = "block";
    el.style.marginTop = "5000px";
    await frames();
    const out = streams().map((s) => s.stateObj?.entity_id);
    el._setPseudo(tiles()[0], false);
    el.remove();
    return out;
  });
  assert.deepEqual(r, ["camera.a_hd_stream", undefined, undefined]);
});

// The mini card, on the same cameras; camera.a has a snapshot URL, camera.b is hidden by its privacy switch.
const mountMini = (config = {}) =>
  page.evaluate((config) => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-mini-card");
    el.setConfig({ cameras: CAMS, ...config });
    document.body.appendChild(el);
    const states = baseStates();
    states["camera.a_sd_stream"].attributes = { entity_picture: "/api/camera_proxy/camera.a_sd_stream?token=abc" };
    states["switch.b_privacy"] = st("switch.b_privacy", "on");
    el.hass = makeHass(states);
    window.el = el;
    window.$ = (sel) => el.shadowRoot.querySelector(sel);
    window.$$ = (sel) => [...el.shadowRoot.querySelectorAll(sel)];
  }, config);

test("mini card: a snapshot per camera, no player, the header icon at 40px and a detail button", async () => {
  await mountMini();
  const r = await page.evaluate(() => {
    const thumbs = $$(".thumb");
    const icon = $(".hicon").getBoundingClientRect();
    return {
      mini: el.hasAttribute("mini") && $("ha-card").classList.contains("mini"),
      container: getComputedStyle($("ha-card")).containerType,
      players: $$("ha-camera-stream").length,
      // Snapshot URLs do not resolve on this test page: a failed load is covered by its own test.
      states: thumbs.map((t) => t.className.replace(" failed", "")),
      srcs: thumbs.map((t) => t.querySelector("img")?.getAttribute("src") ?? null),
      labels: thumbs.map((t) => t.querySelector(".text").textContent),
      icon: [icon.width, icon.height],
      zoom: $(".zoom")?.getAttribute("aria-label"),
      quality: !!$(".seg"),
      badges: !!$(".badges"),
      grid: el.getGridOptions(),
      size: el.getCardSize(),
      registered: window.customCards.some((c) => c.type === "home-camera-mini-card"),
    };
  });
  assert.equal(r.mini, true);
  assert.equal(r.container, "inline-size");
  assert.equal(r.players, 0);
  assert.deepEqual(r.states, ["thumb live", "thumb hidden", "thumb live"]);
  // The SD stream's snapshot when there is one; a hidden camera's snapshot is never fetched.
  assert.match(r.srcs[0], /^\/api\/camera_proxy\/camera\.a_sd_stream\?token=abc&_t=\d+$/);
  assert.equal(r.srcs[1], null);
  assert.match(r.srcs[2], /^\/api\/camera_proxy\/camera\.c\?_t=\d+$/);
  assert.deepEqual(r.labels, ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]);
  assert.deepEqual(r.icon, [40, 40]);
  assert.equal(r.zoom, "Show the full card");
  assert.equal(r.quality, false);
  assert.equal(r.badges, false);
  assert.deepEqual(r.grid, { columns: 6, min_columns: 6, rows: "auto" });
  assert.equal(r.size, 3);
  assert.equal(r.registered, true);
});

test("mini card: a single hidden camera shows nothing under the header", async () => {
  await mountMini({ cameras: ["camera.b_hd_stream"] });
  const r = await page.evaluate(() => {
    const view = $(".view");
    return {
      thumbs: $$(".thumb").length,
      empty: view.childElementCount === 0 && getComputedStyle(view).display === "none",
      gap: Math.round($("ha-card").getBoundingClientRect().bottom - $(".banner").getBoundingClientRect().bottom),
    };
  });
  assert.deepEqual(r, { thumbs: 0, empty: true, gap: 0 });
});

test("mini card: the detail button opens the full card, a click outside folds it back", async () => {
  await mountMini();
  const r = await page.evaluate(() => {
    $(".zoom").click();
    const full = {
      players: $$("ha-camera-stream").length,
      thumbs: $$(".thumb").length,
      mini: $("ha-card").classList.contains("mini"),
      quality: !!$(".seg"),
      zoom: $(".zoom").getAttribute("aria-label"),
    };
    // Inside the card (a tile's button) or in a dialog opened from it: it stays open.
    $$(".tile")[0].querySelector('[data-action="ptz"]').click();
    const dialog = document.createElement("ha-dialog");
    document.body.appendChild(dialog);
    dialog.click();
    const stays = $$("ha-camera-stream").length;
    document.body.click();
    return { full, stays, folded: { players: $$("ha-camera-stream").length, thumbs: $$(".thumb").length, mini: $("ha-card").classList.contains("mini") } };
  });
  assert.deepEqual(r.full, { players: 2, thumbs: 0, mini: false, quality: true, zoom: "Back to the compact view" });
  assert.equal(r.stays, 2);
  assert.deepEqual(r.folded, { players: 0, thumbs: 3, mini: true });
});

test("mini card: a tap on a snapshot opens the full card; without the detail button it opens the camera's dialog", async () => {
  await mountMini();
  const opened = await page.evaluate(() => {
    $(".thumb").click();
    return $$("ha-camera-stream").length;
  });
  assert.equal(opened, 2);
  await mountMini({ zoom: false });
  const r = await page.evaluate(() => {
    const seen = [];
    el.addEventListener("hass-more-info", (ev) => seen.push(ev.detail.entityId));
    // A hidden camera: its dialog; a live one: the card's own live player (#127)
    $$(".thumb")[1].click();
    $$(".thumb")[2].click();
    return { button: !!$(".zoom"), seen, pop: !!$(".pop"), name: $(".pname")?.textContent, thumbs: $$(".thumb").length };
  });
  assert.deepEqual(r, { button: false, seen: ["camera.b_hd_stream"], pop: true, name: "camera.c", thumbs: 3 });
});

test("Live only once a stream plays: connecting until its first frame, and again when it drops (#127)", async () => {
  const r = await page.evaluate(async () => {
    mount(CAMS);
    await frames();
    const seen = () => [
      el.shadowRoot.querySelector(".stpill").textContent,
      el.shadowRoot.querySelector(".summary").textContent,
      tiles().map((t) => t.classList.contains("loading")).join(),
    ];
    const out = { start: seen() };
    const video = document.createElement("video");
    Object.defineProperty(video, "readyState", { value: 4 });
    streams()[0].appendChild(video);
    emit(0, "load");
    await frames();
    out.one = seen();
    emit(1, "load");
    emit(2, "load");
    await frames();
    out.all = seen();
    const connects = window.__connects;
    video.dispatchEvent(new Event("emptied"));
    await frames();
    out.dropped = seen();
    video.dispatchEvent(new Event("playing"));
    await frames();
    out.back = seen();
    out.connects = window.__connects - connects;
    return out;
  });
  assert.deepEqual(r.start, ["Connecting…", "3 connecting", "true,true,true"]);
  assert.deepEqual(r.one, ["Live", "1 camera live · 2 connecting", "false,true,true"]);
  assert.deepEqual(r.all, ["Live", "3 cameras live", "false,false,false"]);
  assert.deepEqual(r.dropped, ["Live", "2 cameras live · 1 connecting", "true,false,false"]);
  assert.deepEqual(r.back, ["Live", "3 cameras live", "false,false,false"]);
  assert.equal(r.connects, 0, "no stream asked again");
});

test("a single camera's tile says Connecting, then Live; the mini card says Snapshot (#127)", async () => {
  const r = await page.evaluate(async () => {
    mount(["camera.c"]);
    await frames();
    const label = () => el.shadowRoot.querySelector(".tile .label .text").textContent;
    const before = label();
    emit(0, "load");
    await frames();
    return { before, after: label() };
  });
  assert.deepEqual(r, { before: "Connecting…", after: "Live" });
  await mountMini({ zoom: false });
  assert.deepEqual(await page.evaluate(() => [$(".stpill").textContent, $(".summary").textContent]), ["Snapshot", "Cameras: 2 · 1 hidden"]);
});

test("mini card live player: Connecting, then Live with its clock, the stream stopped when closed", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    $$(".thumb")[2].click();
    const stream = $(".pop hc-camera-stream");
    const connecting = { cls: $(".pop").className, state: $(".pstate").textContent, over: $(".pover").textContent, obj: stream.stateObj?.entity_id };
    stream.dispatchEvent(new Event("load", { bubbles: true, composed: true }));
    const live = { cls: $(".pop").className, state: $(".pstate").textContent, over: $(".pover").textContent };
    $('[data-action="psound"]').click();
    const unmuted = !stream.muted;
    $('[data-action="pclose"]').click();
    return { connecting, live, unmuted, gone: !$(".pop"), stopped: stream.stateObj === undefined, height: $("ha-card").style.minHeight };
  });
  assert.deepEqual(r.connecting, { cls: "pop connecting", state: "Connecting…", over: "Connecting…", obj: "camera.c" });
  assert.deepEqual(r.live, { cls: "pop live", state: "Live · 0:00", over: "" });
  assert.equal(r.unmuted, true);
  assert.equal(r.gone, true);
  assert.equal(r.stopped, true);
  assert.equal(r.height, "");
});

test("tap: snapshot enlarges the picture already there, without a stream nor a request; See live starts one (#193)", async () => {
  for (const zoom of [true, false]) {
    await mountMini({ zoom, tap: "snapshot" });
    const r = await page.evaluate(async () => {
      const calls = [];
      el._hass = { ...el._hass, callService: async (...a) => calls.push(a), callWS: async (...a) => calls.push(a) };
      const thumb = $$(".thumb")[2];
      const src = thumb.querySelector("img").getAttribute("src");
      // No server here: its picture could not load
      thumb.classList.remove("failed");
      thumb.click();
      const open = { cls: $(".pop").className, same: $(".psnap").getAttribute("src") === src, streams: $$("hc-camera-stream").length, state: $(".pstate").textContent, zoomed: el._zoomed, calls: calls.length, note: $(".pfoot").textContent };
      // Off screen or the page hidden: nothing to stop, it stays
      const paused = el._paused;
      el._paused = () => true;
      el._popSync();
      open.kept = !!$(".pop");
      el._paused = paused;
      $('[data-action="plive"]').click();
      const live = { cls: $(".pop").className, pops: $$(".pop").length, obj: $(".pop hc-camera-stream").stateObj?.entity_id, streams: $$("hc-camera-stream").length };
      $('[data-action="pclose"]').click();
      return { open, live, gone: !$(".pop") };
    });
    assert.deepEqual(r.open, { cls: "pop still", same: true, streams: 0, state: "Snapshot · Time unknown", zoomed: false, calls: 0, note: "Picture already there: nothing was asked of the cameraSee live", kept: true });
    assert.deepEqual(r.live, { cls: "pop connecting", pops: 1, obj: "camera.c", streams: 1 });
    assert.equal(r.gone, true);
  }
});

test("tap: snapshot: closed when the camera is made private, no picture of a private camera, and a picture that failed is not shown", async () => {
  await mountMini({ tap: "snapshot" });
  const r = await page.evaluate(async () => {
    $$(".thumb")[2].classList.add("failed");
    $$(".thumb")[2].click();
    const failed = { img: !!$(".psnap"), over: $(".pover").textContent, state: $(".pstate").hidden, live: !!$('[data-action="plive"]') };
    el._closePlayer(true);
    const focus = el.shadowRoot.activeElement?.dataset.key;
    let info = null;
    el._moreInfo = (id) => { info = id; };
    $(".thumb.hidden").click();
    const hidden = { pop: !!$(".pop"), info: !!info };
    $$(".thumb")[0].click();
    const opened = !!$(".pop.still");
    el._cameras = () => [];
    el._popSync();
    return { failed, focus, hidden, opened, closed: !$(".pop") };
  });
  assert.deepEqual(r.failed, { img: false, over: "Unavailable", state: true, live: true });
  assert.ok(r.focus);
  assert.deepEqual(r.hidden, { pop: false, info: true });
  assert.deepEqual([r.opened, r.closed], [true, true]);
});

test("mini card live player: a frame seen is Live even when the player never says so (MJPEG)", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    $$(".thumb")[2].click();
    const img = new Image();
    img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
    await img.decode().catch(() => {});
    $(".pop hc-camera-stream").appendChild(img);
    await new Promise((res) => setTimeout(res, 700));
    const cls = $(".pop").className;
    el._closePlayer();
    return cls;
  });
  assert.equal(r, "pop live");
});

test("mini card live player: Unavailable when no frame comes, Retry asks again, never by itself", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    $$(".thumb")[2].click();
    const stream = $(".pop hc-camera-stream");
    el._popOff();
    const off = { cls: $(".pop").className, state: $(".pstate").textContent, obj: stream.stateObj, retry: !!$(".pretry") };
    $(".pretry").click();
    const again = { cls: $(".pop").className, obj: stream.stateObj?.entity_id };
    // The camera goes unavailable while watched
    const states = { ...el._hass.states, "camera.c": st("camera.c", "unavailable") };
    el.hass = makeHass(states);
    return { off, again, gone: $(".pop").className };
  });
  assert.deepEqual(r.off, { cls: "pop off", state: "Unavailable", obj: undefined, retry: true });
  assert.deepEqual(r.again, { cls: "pop connecting", obj: "camera.c" });
  assert.equal(r.gone, "pop off");
});

test("mini card live player: closed at once when the camera is made private; ✕ gives the focus back", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    $$(".thumb")[0].click();
    const stream = $(".pop hc-camera-stream");
    $('[data-action="pclose"]').click();
    const focus = el.shadowRoot.activeElement?.dataset.key;
    // Camera b is private: shown again, then its privacy switch is turned on while it is watched
    const states = baseStates();
    states["camera.a_sd_stream"].attributes = { entity_picture: "/api/camera_proxy/camera.a_sd_stream?token=abc" };
    el.hass = makeHass(states);
    $$(".thumb")[1].click();
    const opened = !!$(".pop");
    const s2 = $(".pop hc-camera-stream");
    el.hass = makeHass({ ...states, "switch.b_privacy": st("switch.b_privacy", "on") });
    return { focus, first: stream.stateObj, opened, closed: !$(".pop"), stopped: s2.stateObj === undefined };
  });
  assert.equal(r.focus, "a_hd_stream");
  assert.deepEqual({ opened: r.opened, closed: r.closed, stopped: r.stopped }, { opened: true, closed: true, stopped: true });
});

test("mini card live player: HD / SD switched while watched asks for the other stream; follows the card's width", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    $$(".thumb")[0].click();
    const stream = $(".pop hc-camera-stream");
    const first = stream.stateObj?.entity_id;
    el._toggleQuality();
    await frames();
    const second = stream.stateObj?.entity_id;
    const h1 = parseFloat($("ha-card").style.minHeight);
    el.style.display = "block";
    el.style.width = "600px";
    await frames();
    const h2 = parseFloat($("ha-card").style.minHeight);
    const fits = Math.abs(h2 - ($(".pop").offsetHeight + 16)) < 1;
    el._closePlayer();
    el.style.width = "";
    return { first, second, follows: h2 < h1 && fits };
  });
  assert.notEqual(r.first, r.second);
  assert.deepEqual([r.first, r.second].sort(), ["camera.a_hd_stream", "camera.a_sd_stream"]);
  assert.equal(r.follows, true);
});

test("mini card live player: closed by Escape, a click outside, or the page hidden", async () => {
  await mountMini({ zoom: false });
  const r = await page.evaluate(async () => {
    const open = () => $$(".thumb")[2].click();
    open();
    $('[data-action="pclose"]').dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    const escaped = !$(".pop");
    open();
    $(".pop").click();
    const inside = !!$(".pop");
    document.body.click();
    const outside = !$(".pop");
    open();
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    const hidden = !$(".pop");
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
    return { escape: escaped, inside, outside, hidden };
  });
  assert.deepEqual(r, { escape: true, inside: true, outside: true, hidden: true });
});

test("mini card: snapshots stop refreshing while the page is hidden or the card off screen, and refresh on return", async () => {
  await mountMini();
  const r = await page.evaluate(async () => {
    await frames();
    const running = !!el._snapTimer;
    const before = $("img").getAttribute("src");
    const setVisibility = (v) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    setVisibility("hidden");
    const hidden = !!el._snapTimer;
    await new Promise((res) => setTimeout(res, 5));
    setVisibility("visible");
    const back = { timer: !!el._snapTimer, fresh: $("img").getAttribute("src") !== before };
    el.style.marginTop = "5000px";
    await frames();
    const offscreen = !!el._snapTimer;
    el.style.marginTop = "";
    await frames();
    const onscreen = !!el._snapTimer;
    el.remove();
    return { running, hidden, back, offscreen, onscreen, detached: !!el._snapTimer };
  });
  assert.deepEqual(r, { running: true, hidden: false, back: { timer: true, fresh: true }, offscreen: false, onscreen: true, detached: false });
});

// #127: a battery camera's thumbnail shows its newest picture (image entities), dated, fetched only when it changes,
// with a capture button that waits for a newer picture or says it failed.
const mountSnap = (config = {}) =>
  page.evaluate((config) => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-mini-card");
    el.setConfig({
      cameras: [
        {
          camera: "camera.c",
          snapshot: ["image.c_last_motion", "image.c_capture"],
          capture_action: { action: "ezviz_cloud.capture_picture", data: { serial: "X" } },
        },
      ],
      ...config,
    });
    document.body.appendChild(el);
    const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
    window.snapStates = (motion, capture) => {
      const states = baseStates();
      states["image.c_last_motion"] = { entity_id: "image.c_last_motion", state: motion, attributes: { entity_picture: "/api/image_proxy/image.c_last_motion?token=m" } };
      states["image.c_capture"] = { entity_id: "image.c_capture", state: capture, attributes: { entity_picture: "/api/image_proxy/image.c_capture?token=c" } };
      return states;
    };
    window.ago = ago;
    el.hass = makeHass(snapStates(ago(4), ago(180)));
    window.el = el;
    window.$ = (sel) => el.shadowRoot.querySelector(sel);
    window.$$ = (sel) => [...el.shadowRoot.querySelectorAll(sel)];
  }, config);

test("mini card snapshot: the newest picture, its source and age, fetched again only when it changes", async () => {
  await mountSnap();
  const r = await page.evaluate(async () => {
    await frames();
    const pill = $(".age");
    const first = { src: $("img").getAttribute("src"), text: pill.textContent, tone: pill.className, title: pill.title, cap: $(".cap").getAttribute("aria-label") };
    // Same pictures again (another entity changed, the stream timer ticked): the image is not fetched again
    el.hass = makeHass({ ...el._hass.states, "switch.other": st("switch.other", "on") });
    el._snapAt = Date.now() + 99999;
    el._syncSnapshots();
    return { first, same: $("img").getAttribute("src") === first.src };
  });
  assert.match(r.first.src, /^\/api\/image_proxy\/image\.c_last_motion\?token=m&_t=\d+$/);
  assert.match(r.first.text, /^Motion·4 min/);
  assert.equal(r.first.tone, "age ok");
  assert.match(r.first.title, /^Motion · Picture of /);
  assert.equal(r.first.cap, "Take a picture · camera.c");
  assert.equal(r.same, true);
});

test("mini card snapshot: old pictures in amber, the source dropped on a small thumbnail", async () => {
  await mountSnap({ snapshot_max_age: 2 });
  const r = await page.evaluate(async () => {
    await frames();
    const tone = $(".age").className;
    el.style.display = "block";
    el.style.width = "150px";
    await frames();
    const small = getComputedStyle($(".age .src")).display;
    return { tone, small };
  });
  assert.deepEqual(r, { tone: "age old", small: "none" });
});

test("mini card snapshot: capture spins until a newer picture comes, then shows it", async () => {
  await mountSnap();
  const r = await page.evaluate(async () => {
    await frames();
    calls.length = 0;
    $(".cap").click();
    await frames();
    const busy = { icon: $(".cap ha-icon").getAttribute("icon"), cls: $(".cap").className, call: calls[0] };
    el.hass = makeHass(snapStates(ago(4), new Date().toISOString()));
    await frames();
    return { busy, after: { icon: $(".cap ha-icon").getAttribute("icon"), src: $("img").getAttribute("src"), text: $(".age").textContent }, opened: $$("ha-camera-stream").length };
  });
  assert.deepEqual(r.busy, { icon: "mdi:loading", cls: "cap busy", call: ["ezviz_cloud", "capture_picture", undefined] });
  assert.equal(r.after.icon, "mdi:camera");
  assert.match(r.after.src, /image\.c_capture\?token=c&_t=\d+$/);
  assert.match(r.after.text, /^Manual·now/);
  assert.equal(r.opened, 0);
});

test("mini card snapshot: the capture button stays beside a picture that cannot load, outside the thumbnail's button", async () => {
  await mountSnap();
  const r = await page.evaluate(async () => {
    await frames();
    el._snapFailed($("img"), true);
    const cap = $(".cap");
    return {
      failed: $(".thumb").classList.contains("failed"),
      shown: getComputedStyle(cap).display !== "none",
      nested: !!cap.closest(".thumb"),
      age: getComputedStyle($(".age")).display,
    };
  });
  assert.deepEqual(r, { failed: true, shown: true, nested: false, age: "none" });
});

test("mini card snapshot: a new snapshot_interval takes effect at once", async () => {
  await mountMini();
  const r = await page.evaluate(async () => {
    await frames();
    const before = el._snapTimer;
    el.setConfig({ cameras: CAMS, snapshot_interval: 30 });
    await frames();
    return { restarted: !!el._snapTimer && el._snapTimer !== before, every: el._snapEvery() };
  });
  assert.deepEqual(r, { restarted: true, every: 30000 });
});

test("mini card snapshot: a capture that fails keeps the old picture and says so", async () => {
  await mountSnap();
  const r = await page.evaluate(async () => {
    await frames();
    const src = $("img").getAttribute("src");
    el._hass.callService = () => Promise.reject(new Error("camera asleep"));
    $(".cap").click();
    await frames();
    return { src: $("img").getAttribute("src") === src, text: $(".age").textContent, tone: $(".age").className, icon: $(".cap ha-icon").getAttribute("icon") };
  });
  assert.deepEqual(r, { src: true, text: "Update failed", tone: "age ko", icon: "mdi:refresh" });
});

test("motion badge: shown on a tile and its snapshot while a motion sensor of its device is on, and show_motion: false removes it", async () => {
  const r = await page.evaluate(() => {
    const withMotion = (on) => {
      const states = baseStates();
      states["binary_sensor.b_motion"] = st("binary_sensor.b_motion", on ? "on" : "off");
      const hass = makeHass(states);
      hass.entities["binary_sensor.b_motion"] = { entity_id: "binary_sensor.b_motion", device_id: "b" };
      return hass;
    };
    const shown = (node) => getComputedStyle(node.querySelector(".mot")).display !== "none";
    mount(CAMS);
    el.hass = withMotion(false);
    const start = window.__connects;
    const off = tiles().map(shown);
    el.hass = withMotion(true);
    const on = tiles().map(shown);
    const label = tiles()[1].querySelector(".mot").getAttribute("aria-label");
    const connects = window.__connects - start;
    el.setConfig({ cameras: CAMS, show_motion: false });
    const disabled = tiles().map(shown);

    document.body.replaceChildren();
    const mini = document.createElement("home-camera-mini-card");
    mini.setConfig({ cameras: CAMS });
    document.body.appendChild(mini);
    mini.hass = withMotion(true);
    const thumbs = [...mini.shadowRoot.querySelectorAll(".thumb")];
    const img = thumbs[1].querySelector("img");
    const thumbOn = thumbs.map(shown);
    mini.hass = withMotion(false);
    return { off, on, label, connects, disabled, thumbOn, thumbOff: thumbs.map(shown), sameImg: mini.shadowRoot.querySelectorAll(".thumb")[1].querySelector("img") === img };
  });
  assert.deepEqual(r.off, [false, false, false]);
  assert.deepEqual(r.on, [false, true, false]);
  assert.equal(r.label, "Motion detected");
  assert.equal(r.connects, 0);
  assert.deepEqual(r.disabled, [false, false, false]);
  assert.deepEqual(r.thumbOn, [false, true, false]);
  assert.deepEqual(r.thumbOff, [false, false, false]);
  // Toggled in place: the snapshot is not reloaded.
  assert.equal(r.sameImg, true);
});

test("HD / SD radio group: one tab stop, the arrow keys select the other option and move the focus", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    el._toggleQuality();
    if (!el._hd()) el._toggleQuality();
    const opt = (q) => el.shadowRoot.querySelector(`[data-quality="${q}"]`);
    const tabs = () => [opt("hd").tabIndex, opt("sd").tabIndex];
    const key = (k) => el.shadowRoot.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true }));
    const start = tabs();
    opt("hd").focus();
    key("ArrowRight");
    const right = { focus: el.shadowRoot.activeElement?.dataset.quality, hd: el._hd(), tabs: tabs(), entity: streams()[0].stateObj?.entity_id };
    key("ArrowLeft");
    const left = { focus: el.shadowRoot.activeElement?.dataset.quality, hd: el._hd(), tabs: tabs() };
    return { start, right, left };
  });
  assert.deepEqual(r.start, [0, -1]);
  assert.deepEqual(r.right, { focus: "sd", hd: false, tabs: [-1, 0], entity: "camera.a_sd_stream" });
  assert.deepEqual(r.left, { focus: "hd", hd: true, tabs: [0, -1] });
});

test("mini card: a snapshot's accessible name says when its camera is hidden or offline", async () => {
  await mountMini();
  const r = await page.evaluate(() => {
    const states = baseStates();
    states["switch.b_privacy"] = st("switch.b_privacy", "on");
    states["camera.c"] = st("camera.c", "unavailable");
    el.hass = makeHass(states);
    return $$(".thumb").map((t) => t.getAttribute("aria-label"));
  });
  assert.deepEqual(r, ["camera.a_hd_stream", "camera.b_hd_stream: hidden", "camera.c: unavailable"]);
});

test("mini card: a snapshot that fails to load shows the offline look until one loads again", async () => {
  await mountMini();
  // Snapshot URLs do not resolve on this test page, so every live thumbnail's image fails to load.
  await page.waitForFunction(() => $$(".thumb.failed").length === 2);
  const r = await page.evaluate(() => {
    const thumb = $$(".thumb")[2];
    const look = () => ({
      cls: thumb.className,
      title: thumb.title,
      label: thumb.getAttribute("aria-label"),
      img: getComputedStyle(thumb.querySelector("img")).display,
      na: getComputedStyle(thumb.querySelector(".na")).display,
      mark: thumb.querySelector(".label").firstElementChild.outerHTML,
    });
    const failed = look();
    thumb.querySelector("img").dispatchEvent(new Event("load"));
    return { failed, loaded: look(), hiddenTitle: $$(".thumb")[1].title };
  });
  assert.deepEqual(r.failed, {
    cls: "thumb live failed",
    title: "Unavailable",
    label: "camera.c: unavailable",
    img: "none",
    na: "block",
    mark: '<ha-icon icon="mdi:cctv-off"></ha-icon>',
  });
  assert.deepEqual(r.loaded, {
    cls: "thumb live",
    title: "camera.c",
    label: "camera.c",
    img: "block",
    na: "none",
    mark: '<span class="dot"></span>',
  });
  // A tap on a hidden thumbnail opens the full card: its tooltip does not offer to show the camera.
  assert.equal(r.hiddenTitle, "camera.b_hd_stream: hidden");
});

test("the card's own fullscreen gives the page its previous overflow back on the way out", async () => {
  const r = await page.evaluate(() => {
    mount(CAMS);
    document.documentElement.style.overflow = "auto";
    document.body.style.overflow = "scroll";
    const original = [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen];
    Element.prototype.requestFullscreen = undefined;
    Element.prototype.webkitRequestFullscreen = undefined;
    const tile = tiles()[0];
    tile.querySelector(".open").click();
    const during = [document.documentElement.style.overflow, document.body.style.overflow];
    tile.querySelector(".open").click();
    const after = [document.documentElement.style.overflow, document.body.style.overflow];
    [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = original;
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    return { during, after };
  });
  assert.deepEqual(r, { during: ["hidden", "hidden"], after: ["auto", "scroll"] });
});

test("layout: wall puts the illustrated header in a card of its own, the grid edge to edge under it, as many columns as fit", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: CAMS, layout: "wall" });
    document.body.appendChild(el);
    el.hass = makeHass(baseStates());
    const grid = el.shadowRoot.querySelector(".grid");
    const head = el.shadowRoot.querySelector(".head");
    const wall = {
      attr: el.hasAttribute("wall"),
      bar: !!el.shadowRoot.querySelector(".wallbar"),
      banner: !!head.querySelector(".banner .header"),
      headCard: getComputedStyle(head).borderTopLeftRadius,
      columns: grid.style.gridTemplateColumns,
      badges: head.querySelectorAll(":scope > .badges .chip").length,
      quality: !!head.querySelector(".banner .seg"),
    };
    el.setConfig({ cameras: CAMS, layout: "wall", columns: 2 });
    const set = el.shadowRoot.querySelector(".grid").style.gridTemplateColumns;
    el.setConfig({ cameras: CAMS });
    return { wall, set, back: { attr: el.hasAttribute("wall"), header: !!el.shadowRoot.querySelector(".header") } };
  });
  assert.deepEqual(r.wall, {
    attr: true,
    bar: false,
    banner: true,
    headCard: "12px",
    columns: "repeat(auto-fit, minmax(min(100%, 360px), 1fr))",
    badges: 1,
    quality: true,
  });
  assert.equal(r.set, "repeat(2, minmax(0px, 1fr))");
  assert.deepEqual(r.back, { attr: false, header: true });
});

test("on the wall, a camera in motion has its badge and its tile in amber", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    const cams = [{ camera: "camera.a", name: "A", privacy: "switch.a", motion: "binary_sensor.a_motion" }, { camera: "camera.b", name: "B" }];
    el.setConfig({ cameras: cams, layout: "wall" });
    document.body.appendChild(el);
    const states = {
      "camera.a": { entity_id: "camera.a", state: "idle", attributes: {} },
      "camera.b": { entity_id: "camera.b", state: "idle", attributes: {} },
      "switch.a": { entity_id: "switch.a", state: "off", attributes: {} },
      "binary_sensor.a_motion": { entity_id: "binary_sensor.a_motion", state: "on", attributes: {} },
    };
    el.hass = makeHass(states);
    const chip = el.shadowRoot.querySelector(".head > .badges .chip");
    const tile = el.shadowRoot.querySelector(".tile");
    return { chip: chip.classList.contains("motion"), tile: tile.classList.contains("motion"), outline: getComputedStyle(tile).outlineStyle };
  });
  assert.deepEqual(r, { chip: true, tile: true, outline: "solid" });
});

test("Tapo Cameras (ha-tapo): privacy_mode switch, and HD / SD through the camera's stream quality select", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const states = {
      "camera.garage": { entity_id: "camera.garage", state: "idle", attributes: { supported_features: 2, stream_quality: "hd" } },
      "switch.garage_privacy_mode": st("switch.garage_privacy_mode", "off"),
      "select.garage_stream_quality": st("select.garage_stream_quality", "hd"),
    };
    const hass = (s) => ({
      ...makeHass(s),
      entities: {
        "camera.garage": { entity_id: "camera.garage", device_id: "g" },
        "switch.garage_privacy_mode": { entity_id: "switch.garage_privacy_mode", device_id: "g" },
        "select.garage_stream_quality": { entity_id: "select.garage_stream_quality", device_id: "g" },
      },
    });
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.garage", "camera.c"] });
    document.body.appendChild(el);
    el.hass = hass({ ...baseStates(), ...states });
    calls.length = 0;
    const badge = el.shadowRoot.querySelector("[data-toggle]")?.dataset.toggle;
    const hdBefore = el._hd();
    el._toggleQuality();
    const sent = [...calls];
    // The select answers: the card shows SD, and the camera's player plays again
    const tile = el.shadowRoot.querySelector('.tile[data-cam="garage"]');
    tile.classList.remove("loading");
    el.hass = hass({
      ...baseStates(),
      ...states,
      "camera.garage": { entity_id: "camera.garage", state: "idle", attributes: { supported_features: 2, stream_quality: "sd" } },
      "select.garage_stream_quality": st("select.garage_stream_quality", "sd"),
    });
    const reloaded = tile.classList.contains("loading");
    // The player gets its camera back once it has rendered without it (a new session).
    await frames();
    return {
      badge,
      hdBefore,
      sent,
      hdAfter: el._hd(),
      reloaded,
      entity: tile.querySelector("ha-camera-stream").stateObj?.entity_id,
    };
  });
  assert.equal(r.badge, "switch.garage_privacy_mode");
  assert.equal(r.hdBefore, true);
  assert.deepEqual(r.sent, [["select", "select_option", "select.garage_stream_quality"]]);
  assert.equal(r.hdAfter, false);
  assert.equal(r.reloaded, true);
  assert.equal(r.entity, "camera.garage");
});

test("Tapo Cameras with entity ids in the user's language: found by their translation keys", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const ids = {
      "button.salon_gauche": "move_left",
      "button.salon_droite": "move_right",
      "button.salon_monter": "move_up",
      "button.salon_descendre": "move_down",
      "switch.salon_mode_prive": "privacy_mode",
      "select.salon_qualite_du_flux": "stream_quality",
      "binary_sensor.salon_mouvement": "motion",
      "binary_sensor.salon_personne": "person",
      "binary_sensor.salon_vehicule": "vehicle",
    };
    const states = { "camera.salon": { entity_id: "camera.salon", state: "idle", attributes: { stream_quality: "hd" } } };
    const entities = { "camera.salon": { entity_id: "camera.salon", device_id: "s" } };
    for (const [id, key] of Object.entries(ids)) {
      states[id] = st(id, id.startsWith("switch.") ? "off" : id.startsWith("select.") ? "hd" : "unknown");
      if (id.startsWith("binary_sensor.")) states[id].attributes = { device_class: "motion" };
      entities[id] = { entity_id: id, device_id: "s", translation_key: key };
    }
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.salon", "camera.c"] });
    document.body.appendChild(el);
    el.hass = { ...makeHass({ ...baseStates(), ...states }), entities };
    const cam = el._cameras()[0];
    const tile = el.shadowRoot.querySelector('.tile[data-cam="salon"]');
    return {
      ptz: cam.ptz,
      privacy: cam.privacy,
      quality: cam.quality,
      motion: cam.motion,
      arrows: [...tile.querySelectorAll(".move")].map((b) => b.dataset.entity),
    };
  });
  assert.deepEqual(r.ptz, {
    left: "button.salon_gauche",
    right: "button.salon_droite",
    up: "button.salon_monter",
    down: "button.salon_descendre",
  });
  assert.equal(r.privacy, "switch.salon_mode_prive");
  assert.equal(r.quality, "select.salon_qualite_du_flux");
  assert.deepEqual(r.motion, ["binary_sensor.salon_mouvement", "binary_sensor.salon_personne"]);
  assert.equal(r.arrows.length, 4);
});

test("a camera without a live stream shows its still, refreshed, instead of Home Assistant's MJPEG player", async () => {
  const r = await page.evaluate(async () => {
    // The stills asked for, whatever comes of them (there is no server here).
    const desc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    const asked = [];
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      configurable: true,
      get: desc.get,
      set(v) { asked.push(v); desc.set.call(this, v); },
    });
    mount(["camera.c"]);
    const states = baseStates();
    states["camera.c"] = { entity_id: "camera.c", state: "idle", attributes: { supported_features: 0, entity_picture: "/api/camera_proxy/camera.c?token=t" } };
    el.hass = makeHass(states);
    await frames();
    const tile = tiles()[0];
    Object.defineProperty(HTMLImageElement.prototype, "src", desc);
    return {
      still: !!tile.querySelector("hc-camera-still"),
      ha: !!tile.querySelector("ha-camera-stream"),
      asks: asked.some((u) => u.startsWith("/api/camera_proxy/camera.c?token=t&_t=")),
      loading: tile.classList.contains("loading"),
    };
  });
  assert.deepEqual(r, { still: true, ha: false, asks: true, loading: true });
  // Its first still shown: the spinner goes.
  const loaded = await page.evaluate(async () => {
    const tile = tiles()[0];
    tile.querySelector("hc-camera-still").dispatchEvent(new Event("load", { bubbles: true, composed: true }));
    return tile.classList.contains("loading");
  });
  assert.equal(loaded, false);
  // Hidden page: the still player goes, and with it its refresh.
  const hidden = await page.evaluate(async () => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    await frames();
    const out = !!tiles()[0].querySelector("hc-camera-still");
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    await frames();
    return { out, back: !!tiles()[0].querySelector("hc-camera-still") };
  });
  assert.deepEqual(hidden, { out: false, back: true });
});

// The header's status pill (live, motion, private, unavailable): right after the title only while the title stays
// whole beside it, else on its own line under the summary; its label whole, or its dot alone (at 200 px or less, or
// when even its own line does not fit the banner); nothing of the banner's text under its floor strip.
test("the status pill sits beside a whole title or under the summary, its label whole or its dot alone", async () => {
  const r = await page.evaluate(async () => {
    const out = [];
    const rect = (n) => n.getBoundingClientRect();
    const whole = (n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return range.getBoundingClientRect().width;
    };
    for (const language of ["en", "fr", "de", "hu", "el", "ru"])
      for (const width of [190, 245, 300, 400, 460, 500])
        for (const illustration of [true, false])
          for (const cameras of [[{ camera: "camera.b_hd_stream", name: "Kids' room" }], ["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]]) {
            document.body.replaceChildren();
            const box = document.createElement("div");
            box.style.width = `${width}px`;
            document.body.appendChild(box);
            const card = document.createElement("home-camera-card");
            card.setConfig({ cameras, language, illustration });
            card.hass = makeHass(baseStates());
            box.appendChild(card);
            const root = card.shadowRoot;
            for (const i of root.querySelectorAll("ha-icon"))
              Object.assign(i.style, { display: "inline-block", width: "var(--mdc-icon-size, 24px)", height: "var(--mdc-icon-size, 24px)" });
            card._fitPill();
            await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
            const pill = root.querySelector(".stpill");
            const txt = pill.querySelector(".st-text");
            const name = root.querySelector(".name");
            const mid = (n) => (rect(n).top + rect(n).bottom) / 2;
            const banner = root.querySelector(".banner");
            const low = banner
              ? [...banner.querySelectorAll(".header *")]
                  .filter((n) => n.getClientRects().length && n.children.length === 0 && n.textContent.trim())
                  .filter((n) => {
                    let { top, bottom } = rect(n);
                    for (let p = n.parentElement; p && p !== banner; p = p.parentElement)
                      if (getComputedStyle(p).overflowY !== "visible") {
                        top = Math.max(top, rect(p).top);
                        bottom = Math.min(bottom, rect(p).bottom);
                      }
                    return bottom - top > 0.5 && (bottom > rect(banner).bottom - 10 + 0.5 || top < rect(banner).top - 0.5);
                  })
                  .map((n) => n.textContent.trim())
              : [];
            out.push({
              what: `${language} ${width}px ${illustration ? "banner" : "classic"} ${cameras.length} camera(s)`,
              width,
              dotOnly: getComputedStyle(txt).display === "none",
              cut: txt.scrollWidth > txt.clientWidth + 1,
              onRow: Math.abs(mid(pill) - mid(name)) < 4,
              nameWhole: whole(name) <= rect(name).width + 0.05,
              low,
            });
          }
    return out;
  });
  for (const m of r) {
    assert.deepEqual(m.low, [], `${m.what}: under the floor strip`);
    if (m.width <= 200) assert.ok(m.dotOnly, `${m.what}: label shown at 200 px or less`);
    else assert.ok(m.dotOnly || !m.cut, `${m.what}: pill label cut`);
    if (m.onRow && !m.dotOnly) assert.ok(m.nameWhole, `${m.what}: title cut beside the pill`);
  }
});

test("state updates: nothing changes for other entities, a motion patches the header in place at a steady height", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: [{ camera: "camera.a_hd_stream", motion: "binary_sensor.a_motion" }, "camera.b_hd_stream"] });
    document.body.appendChild(el);
    let states = { ...baseStates(), "binary_sensor.a_motion": st("binary_sensor.a_motion", "off") };
    el.hass = makeHass(states);
    await frames();
    const svg = el.shadowRoot.querySelector(".head svg.hc-scene");
    const icon = el.shadowRoot.querySelector(".head .hicon");
    const h0 = el.getBoundingClientRect().height;
    const heights = [];
    const muts = { other: 0, own: 0, removed: 0 };
    let bucket = "other";
    const mo = new MutationObserver((list) => {
      for (const m of list) {
        muts[bucket]++;
        if (m.type === "childList")
          for (const n of m.removedNodes) if (n.nodeType === 1 && /^(svg|DIV|SPAN)$/.test(n.nodeName) && !n.closest?.(".hc-walker") && !n.classList?.contains("hc-walker") && !n.classList?.contains("hc-fov")) muts.removed++;
      }
    });
    mo.observe(el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 10; i++) {
      bucket = "other";
      states = { ...states, "sensor.power": { entity_id: "sensor.power", state: String(i), attributes: {} } };
      el.hass = makeHass(states);
      await frames();
      bucket = "own";
      states = { ...states, "binary_sensor.a_motion": st("binary_sensor.a_motion", i % 2 ? "off" : "on") };
      el.hass = makeHass(states);
      await frames();
      heights.push(el.getBoundingClientRect().height);
    }
    mo.disconnect();
    return {
      other: muts.other,
      own: muts.own > 0,
      removed: muts.removed,
      sameSvg: el.shadowRoot.querySelector(".head svg.hc-scene") === svg,
      sameIcon: el.shadowRoot.querySelector(".head .hicon") === icon,
      heights: [...new Set(heights.map((h) => h - h0))],
    };
  });
  assert.equal(r.other, 0, "an update of another entity changed the card");
  assert.equal(r.own, true);
  assert.equal(r.removed, 0, "header nodes were replaced");
  assert.equal(r.sameSvg, true, "the header picture was rebuilt");
  assert.equal(r.sameIcon, true, "the header icon was rebuilt");
  assert.deepEqual(r.heights, [0]);
});

test("Frigate: PTZ moves from the press to the release; SD plays Frigate's sub-stream, else Home Assistant's player", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: [{ camera: "camera.f", ptz: "frigate" }] });
    document.body.appendChild(el);
    const got = [];
    const states = { "camera.f": { ...st("camera.f", "streaming"), attributes: { supported_features: 2, camera_name: "f", client_id: "frigate" } } };
    const signed = [];
    el.hass = {
      states,
      entities: { "camera.f": { entity_id: "camera.f", device_id: "fr", platform: "frigate" } },
      language: "en",
      callService: (domain, service, data) => got.push([domain, service, data.action, data.argument]),
      // No Frigate proxy here: signing fails, so the Frigate player gives way to Home Assistant's
      callWS: (msg) => {
        if (msg.type === "auth/sign_path") signed.push(msg.path);
        return Promise.reject(new Error("no"));
      },
    };
    const tile = el.shadowRoot.querySelector(".tile");
    const left = tile.querySelector(".move.left");
    left.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    window.dispatchEvent(new PointerEvent("pointerup"));
    const hdPlayer = tile.querySelector("hc-camera-stream").firstElementChild?.localName;
    if (el._hd()) el._toggleQuality();
    const sdPlayer = tile.querySelector("hc-camera-stream").firstElementChild?.localName;
    const source = tile.querySelector("hc-frigate-player")?.source?.stream;
    for (let i = 0; i < 5; i++) await new Promise((res) => setTimeout(res, 0));
    const fallback = tile.querySelector("hc-camera-stream").firstElementChild?.localName;
    el._toggleQuality();
    return { got, hdPlayer, sdPlayer, source, signed, fallback };
  });
  assert.deepEqual(r.got, [
    ["frigate", "ptz", "move", "left"],
    ["frigate", "ptz", "stop", undefined],
  ]);
  assert.notEqual(r.hdPlayer, "hc-frigate-player");
  assert.equal(r.sdPlayer, "hc-frigate-player");
  assert.equal(r.source, "f_sub");
  assert.deepEqual(r.signed, ["/api/frigate/frigate/webrtc/api/ws?src=f_sub"]);
  assert.equal(r.fallback, "ha-camera-stream");
});

test("Frigate events: folded under the grid, unfolded on a tap; an event's clip plays in its tile, Live goes back", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.f"] });
    document.body.appendChild(el);
    const now = Date.now() / 1000;
    const got = [];
    const states = {
      "camera.f": { ...st("camera.f", "streaming"), attributes: { supported_features: 2, camera_name: "f", client_id: "frigate" } },
      "switch.f_detect": st("switch.f_detect", "on"),
      "switch.f_recordings": st("switch.f_recordings", "off"),
    };
    el.hass = {
      states,
      entities: {
        "camera.f": { entity_id: "camera.f", device_id: "fr", platform: "frigate" },
        "switch.f_detect": { entity_id: "switch.f_detect", device_id: "fr", platform: "frigate" },
        "switch.f_recordings": { entity_id: "switch.f_recordings", device_id: "fr", platform: "frigate" },
      },
      language: "en",
      callService: (domain, service, data) => got.push([domain, service, data.entity_id]),
      callWS: async (msg) => {
        if (msg.type === "frigate/events/get")
          return [
            { id: "e1", camera: "f", label: "person", start_time: now - 60, end_time: now - 40, has_clip: true },
            { id: "e2", camera: "f", label: "cat", start_time: now - 600, end_time: now - 590, has_clip: true },
          ];
        if (msg.type === "auth/sign_path") return { path: `${msg.path}?authSig=x` };
        throw new Error("no");
      },
    };
    await new Promise((res) => setTimeout(res, 20));
    const root = el.shadowRoot;
    const fold = root.querySelector(".events .evfold");
    const folded = { title: fold?.querySelector(".k").textContent, thumbs: fold?.querySelectorAll(".th").length };
    fold.click();
    const rows = [...root.querySelectorAll(".evrow")].map((r) => r.querySelector(".k").textContent);
    const chips = [...root.querySelectorAll(".events .chip")].map((c) => c.textContent);
    root.querySelector('.evrow[data-id="e1"]').click();
    await new Promise((res) => setTimeout(res, 20));
    const tile = root.querySelector(".tile");
    const clip = { src: tile.querySelector(".clipv")?.getAttribute("src"), live: tile.querySelector("hc-camera-stream").stateObj };
    // The live view is stopped on purpose: the header does not say it connects
    const pill = () => root.querySelector(".head .stpill")?.textContent;
    const pills_ = [pill()];
    tile.querySelector(".livebtn").click();
    await new Promise((res) => setTimeout(res, 20));
    pills_.push(pill());
    const back = { video: !!tile.querySelector(".clipv"), live: tile.querySelector("hc-camera-stream").stateObj?.entity_id };
    // Frigate's switches on the tile
    const pills = [...tile.querySelectorAll(".frs .btn")].map((b) => [b.dataset.action, b.classList.contains("off")]);
    tile.querySelector(".frs .fdetect").click();
    return { folded, rows, chips, clip, back, pills, got, said: pills_.map((p) => p || "") };
  });
  assert.deepEqual(r.said, ["", "Connecting…"]);
  assert.deepEqual(r.folded, { title: "Events · 2 today", thumbs: 2 });
  assert.deepEqual(r.rows, ["Person", "Cat"]);
  assert.deepEqual(r.chips, ["All", "Person", "Animal"]);
  assert.equal(r.clip.src, "/api/frigate/frigate/notifications/e1/clip.mp4?authSig=x");
  assert.equal(r.clip.live, undefined);
  assert.deepEqual(r.back, { video: false, live: "camera.f" });
  assert.deepEqual(r.pills, [
    ["fdetect", false],
    ["frec", true],
  ]);
  assert.deepEqual(r.got, [["switch", "toggle", "switch.f_detect"]]);
});

test("Reolink-style PTZ: a press moves, the release presses stop; presets go to their select; a camera turns itself off", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.g_clear", "camera.porch"] });
    document.body.appendChild(el);
    const got = [];
    const s = (id, state, attrs = {}) => ({ entity_id: id, state, attributes: { supported_features: 2, ...attrs } });
    const states = {
      "camera.g_clear": s("camera.g_clear", "idle"),
      "camera.g_fluent": s("camera.g_fluent", "idle"),
      "button.g_ptz_left": s("button.g_ptz_left", "unknown"),
      "button.g_ptz_stop": s("button.g_ptz_stop", "unknown"),
      "select.g_ptz_preset": s("select.g_ptz_preset", "Gate", { options: ["Gate", "Drive"] }),
      "camera.porch": s("camera.porch", "idle", { supported_features: 3 }),
    };
    const entities = Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, device_id: id.includes(".g_") ? "g" : "p" }]));
    el.hass = { states, entities, language: "en", callService: (domain, service, data) => got.push([domain, service, data.entity_id, data.option]) };
    const tile = el.shadowRoot.querySelector('.tile[data-cam="g_clear"]');
    const left = tile.querySelector(".move.left");
    left.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    window.dispatchEvent(new PointerEvent("pointerup"));
    const sel = tile.querySelector(".presetsel");
    const options = [...sel.options].map((o) => o.value);
    sel.value = "Drive";
    sel.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    // The porch camera's badge turns it off
    el.shadowRoot.querySelector('[data-toggle="camera.porch"]').click();
    return { got, options, sd: el._cameras()[0].sd };
  });
  assert.deepEqual(r.got, [
    ["button", "press", "button.g_ptz_left", undefined],
    ["button", "press", "button.g_ptz_stop", undefined],
    ["select", "select_option", "select.g_ptz_preset", "Drive"],
    ["camera", "turn_off", "camera.porch", undefined],
  ]);
  assert.deepEqual(r.options, ["", "Gate", "Drive"]);
  assert.equal(r.sd, "camera.g_fluent");
});

test("optical zoom: − and + with the pad, a slider when the camera tells its zoom, a stop at the release", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({
      cameras: ["camera.g", "camera.n", { camera: "camera.o", optical_zoom: "onvif" }, "camera.p"],
    });
    document.body.appendChild(el);
    const got = [];
    const s = (id, state, attributes = { supported_features: 2 }) => ({ entity_id: id, state, attributes });
    const list = [
      s("camera.g", "idle"), s("button.g_ptz_left", "unknown"), s("button.g_ptz_stop", "unknown"),
      s("button.g_ptz_zoom_in", "unknown"), s("button.g_ptz_zoom_out", "unavailable"),
      s("camera.n", "idle"), s("number.n_zoom", "10", { min: 0, max: 30, step: 1 }),
      s("camera.o", "idle"), s("camera.p", "idle"),
    ];
    const states = Object.fromEntries(list.map((e) => [e.entity_id, e]));
    const entities = Object.fromEntries(list.map((e) => [e.entity_id, { entity_id: e.entity_id, device_id: e.entity_id.split(".")[1][0] }]));
    const hass = { states, entities, language: "en", callService: async (domain, service, data) => got.push([domain, service, data]) };
    el.hass = hass;
    const tile = (k) => el.shadowRoot.querySelector(`.tile[data-cam="${k}"]`);
    const shown = (n) => !!n && getComputedStyle(n).display !== "none";
    const press = (n) => {
      n.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
      window.dispatchEvent(new PointerEvent("pointerup"));
    };
    const [g, n, o] = ["g", "n", "o"].map(tile);
    const out = { before: shown(g.querySelector(".lens")), none: tile("p").querySelector(".lens").childElementCount };
    g.querySelector(".btn.ptz").click();
    out.after = shown(g.querySelector(".lens"));
    out.name = shown(g.querySelector(".label"));
    out.slider = !!g.querySelector(".lens input");
    press(g.querySelector('.lz[data-dir="in"]'));
    press(g.querySelector('.lz[data-dir="out"]')); // unavailable
    // A zoom without pan & tilt: its own button, no pad
    n.querySelector(".btn.ptz").click();
    out.alone = [shown(n.querySelector(".lens")), shown(n.querySelector(".pad"))];
    let input = n.querySelector(".lens input");
    out.range = [input.min, input.max, input.value];
    press(n.querySelector('.lz[data-dir="in"]'));
    press(n.querySelector('.lz[data-dir="in"]')); // from the value asked for, not the one still reported
    out.asked = input.value;
    out.early = got.length;
    // Drawn again meanwhile (fullscreen, in and out): the value asked for holds
    el._setPseudo(n, true);
    el._setPseudo(n, false);
    n.querySelector(".btn.ptz").click();
    out.kept = n.querySelector(".lens input").value;
    await new Promise((done) => setTimeout(done, 450));
    input = n.querySelector(".lens input");
    input.value = 25;
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    el.hass = { ...hass, states: { ...states } };
    out.dragged = [input.value, got.length];
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    // A tap between the buttons is not a tap on the image
    n.querySelector(".lens").click();
    out.still = n.classList.contains("ptz-open");
    // Reported at last, then moved from elsewhere
    const at = (v) => { el.hass = { ...hass, states: { ...states, "number.n_zoom": { ...states["number.n_zoom"], state: v } } }; return input.value; };
    out.reported = [at("25"), at("3")];
    // Dragged and let go where it started: no change event, the slider follows the camera again
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    window.dispatchEvent(new PointerEvent("pointerup"));
    await new Promise((done) => setTimeout(done, 5));
    out.back = at("7");
    // Home Assistant sends every state of the home: the slider's bounds are not written again
    const written = new MutationObserver(() => {});
    written.observe(input, { attributes: true, attributeFilter: ["min", "max", "step"] });
    at("7");
    out.written = written.takeRecords().length;
    n.classList.add("clip");
    out.clip = shown(n.querySelector(".lens"));
    n.classList.remove("clip");
    // A motion stays said, above the bar
    out.mark = [shown(n.querySelector(".label"))];
    n.classList.add("motion");
    out.mark.push(shown(n.querySelector(".label")), shown(n.querySelector(".label .text")), shown(n.querySelector(".label .mot")));
    n.classList.remove("motion");
    at("unknown");
    out.unknown = n.querySelectorAll(".lz.dis").length;
    press(o.querySelector('.lz[data-dir="out"]'));
    out.got = got;
    return out;
  });
  assert.equal(r.before, false);
  assert.equal(r.none, 0);
  assert.equal(r.written, 0);
  assert.equal(r.after, true);
  assert.equal(r.name, false);
  assert.equal(r.slider, false);
  assert.deepEqual(r.alone, [true, false]);
  assert.deepEqual(r.range, ["0", "30", "10"]);
  assert.equal(r.asked, "16");
  assert.equal(r.early, 2);
  assert.equal(r.kept, "16");
  assert.deepEqual(r.dragged, ["25", 3]);
  assert.deepEqual(r.mark, [false, true, false, true]);
  assert.equal(r.unknown, 2);
  assert.equal(r.still, true);
  assert.deepEqual(r.reported, ["25", "3"]);
  assert.equal(r.back, "7");
  assert.equal(r.clip, false);
  assert.deepEqual(r.got, [
    ["button", "press", { entity_id: "button.g_ptz_zoom_in" }],
    ["button", "press", { entity_id: "button.g_ptz_stop" }],
    ["number", "set_value", { entity_id: "number.n_zoom", value: 16 }],
    ["number", "set_value", { entity_id: "number.n_zoom", value: 25 }],
    ["onvif", "ptz", { entity_id: "camera.o", zoom: "ZOOM_OUT", move_mode: "RelativeMove", distance: 0.1, speed: 0.5 }],
  ]);
});

test("optical zoom: a slow lens read on its way is read again once, the value asked for shown meanwhile", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const real = window.setTimeout;
    // 20 times faster
    window.setTimeout = (fn, ms = 0, ...a) => real(fn, ms / 20, ...a);
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.n"] });
    document.body.appendChild(el);
    const got = [];
    let after = "30";
    const at = (v) => {
      const states = { "camera.n": { entity_id: "camera.n", state: "idle", attributes: { supported_features: 2 } }, "number.n_zoom": { entity_id: "number.n_zoom", state: v, attributes: { min: 0, max: 30, step: 1 } } };
      const entities = Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, device_id: "n" }]));
      const callService = async (domain, service, data) => {
        got.push([service, data.value]);
        // Read 3 seconds after: the lens is halfway
        if (service === "set_value") real(() => at("15"), 20);
        else at(after);
      };
      el.hass = { states, entities, language: "en", callService };
    };
    at("0");
    const input = el.shadowRoot.querySelector(".lens input");
    const go = async () => {
      input.value = 30;
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      await new Promise((done) => real(done, 200));
      const half = input.value;
      await new Promise((done) => real(done, 450));
      return [half, input.value];
    };
    const there = await go();
    // Stopped on its way for good: shown where it is
    at("0");
    after = "20";
    const stuck = await go();
    window.setTimeout = real;
    return { there, stuck, got };
  });
  assert.deepEqual(r.there, ["30", "30"]);
  assert.deepEqual(r.stuck, ["30", "20"]);
  assert.deepEqual(r.got.map(([s]) => s), ["set_value", "update_entity", "set_value", "update_entity"]);
});

test("on a phone's tile, the light and siren buttons stay above the open pad", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const box = document.createElement("div");
    box.style.width = "340px";
    document.body.append(box);
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.n"] });
    box.append(el);
    const ids = ["camera.n", "button.n_ptz_left", "light.n_spotlight", "siren.n_siren"];
    el.hass = {
      states: Object.fromEntries(ids.map((id) => [id, { entity_id: id, state: "off", attributes: { supported_features: 2 } }])),
      entities: Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: "n" }])),
      language: "en",
      callService: async () => {},
    };
    const $ = (s) => el.shadowRoot.querySelector(s);
    $(".btn.ptz").click();
    return { buttons: $(".frs").getBoundingClientRect().bottom, pad: $(".pad").getBoundingClientRect().top, width: $(".tile").clientWidth };
  });
  assert.ok(r.width > 279 && r.width < 400);
  assert.ok(r.buttons <= r.pad, `${r.buttons} <= ${r.pad}`);
});

test("optical zoom with frigate.ptz: zoom from the press, stop at the release; hide_overlay leaves it out", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    const cameras = [{ camera: "camera.f", ptz: "frigate", optical_zoom: "frigate" }];
    el.setConfig({ cameras });
    document.body.appendChild(el);
    const got = [];
    el.hass = {
      states: { "camera.f": { entity_id: "camera.f", state: "idle", attributes: { supported_features: 2, camera_name: "f", client_id: "frigate" } } },
      entities: { "camera.f": { entity_id: "camera.f", platform: "frigate" } },
      language: "en",
      callService: async (domain, service, data) => got.push([service, data.action, data.argument]),
    };
    const count = () => el.shadowRoot.querySelectorAll(".lz").length;
    const all = count();
    el.shadowRoot.querySelector('.lz[data-dir="in"]').dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, button: 0 }));
    window.dispatchEvent(new PointerEvent("pointerup"));
    const hide = (what) => { el.setConfig({ cameras, hide_overlay: [what] }); return [count(), el.shadowRoot.querySelectorAll(".move").length]; };
    return { got, all, zoom: hide("optical_zoom"), ptz: hide("ptz") };
  });
  assert.equal(r.all, 2);
  assert.deepEqual(r.got, [["ptz", "zoom", "in"], ["ptz", "stop", undefined]]);
  assert.deepEqual(r.zoom, [0, 4]);
  assert.deepEqual(r.ptz, [0, 0]);
});

test("Tapo C840: the night light button toggles its light, the crying sensor marks the image and the header", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.nursery", "camera.c"] });
    document.body.appendChild(el);
    const ent = (id, key) => ({ entity_id: id, device_id: "c840", translation_key: key });
    const hass = (cry, light) => ({
      states: {
        ...baseStates(),
        "camera.nursery": st("camera.nursery", "idle"),
        "binary_sensor.nursery_baby_cry": st("binary_sensor.nursery_baby_cry", cry),
        "light.nursery_night_light": st("light.nursery_night_light", light),
      },
      entities: {
        "camera.nursery": ent("camera.nursery", null),
        "binary_sensor.nursery_baby_cry": ent("binary_sensor.nursery_baby_cry", "baby_cry"),
        "light.nursery_night_light": ent("light.nursery_night_light", "night_light"),
      },
      language: "en",
      callService: (domain, service, data) => calls.push([domain, service, data.entity_id]),
    });
    el.hass = hass("off", "off");
    calls.length = 0;
    for (const s of el.shadowRoot.querySelectorAll("ha-camera-stream")) s.dispatchEvent(new CustomEvent("load", { bubbles: true, composed: true }));
    await Promise.resolve();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="nursery"]');
    const btn = tile.querySelector('.frs [data-action="light"]');
    const quiet = { sound: tile.classList.contains("sound"), pill: el.shadowRoot.querySelector(".stpill").textContent, off: btn.classList.contains("off"), title: btn.title };
    btn.click();
    el.hass = hass("on", "on");
    const btn2 = tile.querySelector('.frs [data-action="light"]');
    return {
      quiet,
      icon: btn.querySelector("ha-icon").getAttribute("icon"),
      calls: [...calls],
      crying: {
        sound: tile.classList.contains("sound"),
        mark: tile.querySelector(".label .snd ha-icon").getAttribute("icon"),
        pill: el.shadowRoot.querySelector(".stpill").textContent,
        state: el.shadowRoot.querySelector(".hicon").classList.contains("motion"),
        lit: !btn2.classList.contains("off"),
        title: btn2.title,
      },
      other: !el.shadowRoot.querySelector('.tile[data-cam="c"] .frs [data-action="light"]'),
    };
  });
  assert.deepEqual(r.quiet, { sound: false, pill: "Live", off: true, title: "Night light off: tap to turn it on" });
  assert.equal(r.icon, "mdi:lightbulb-night");
  assert.deepEqual(r.calls, [["light", "toggle", "light.nursery_night_light"]]);
  assert.deepEqual(r.crying, { sound: true, mark: "mdi:baby-face-outline", pill: "Baby crying", state: true, lit: true, title: "Night light on: tap to turn it off" });
  assert.equal(r.other, true);
});

test("Tapo C225: the alarm sounds only once confirmed and stops at once; the tracking button toggles auto tracking", async () => {
  const r = await page.evaluate(() => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.salon"] });
    document.body.appendChild(el);
    const ent = (id, key) => ({ entity_id: id, device_id: "c225", translation_key: key });
    const hass = (siren, track) => ({
      states: {
        "camera.salon": st("camera.salon", "idle"),
        "siren.salon_siren": st("siren.salon_siren", siren),
        "switch.salon_auto_track": st("switch.salon_auto_track", track),
      },
      entities: {
        "camera.salon": ent("camera.salon", null),
        "siren.salon_siren": ent("siren.salon_siren", "siren"),
        "switch.salon_auto_track": ent("switch.salon_auto_track", "auto_track"),
      },
      language: "en",
      callService: (domain, service, data) => calls.push([domain, service, data.entity_id]),
    });
    calls.length = 0;
    el.hass = hass("unknown", "off");
    const tile = el.shadowRoot.querySelector(".tile");
    const siren = () => tile.querySelector('.frs [data-action="siren"]');
    const track = () => tile.querySelector('.frs [data-action="track"]');
    const ask = () => tile.querySelector(".sirenask");
    const unknown = { dis: siren().classList.contains("dis"), title: siren().title, icon: siren().querySelector("ha-icon").getAttribute("icon") };
    // First tap: only the question; Cancel closes it without a call; a tap on its text is no fullscreen
    siren().click();
    const asked = { text: ask()?.querySelector(".stext").textContent, calls: calls.length };
    ask().querySelector(".stext").click();
    const stillTile = !tile.classList.contains("pseudo") && !document.fullscreenElement && !!ask();
    ask().querySelector('[data-action="siren_no"]').click();
    const cancelled = { open: !!ask(), calls: calls.length };
    siren().click();
    ask().querySelector('[data-action="siren_yes"]').click();
    const closed = !ask();
    track().click();
    el.hass = hass("on", "on");
    const sounding = { off: siren().classList.contains("off"), title: siren().title, tracking: !track().classList.contains("off") };
    siren().click();
    return { unknown, asked, stillTile, cancelled, closed, sounding, noAskToStop: !ask(), calls: [...calls] };
  });
  assert.deepEqual(r.unknown, { dis: false, title: "Alarm: tap to sound it", icon: "mdi:alarm-light" });
  assert.deepEqual(r.asked, { text: "Sound the alarm of camera.salon?", calls: 0 });
  assert.equal(r.stillTile, true);
  assert.deepEqual(r.cancelled, { open: false, calls: 0 });
  assert.equal(r.closed, true);
  assert.deepEqual(r.sounding, { off: false, title: "Alarm sounding: tap to stop it", tracking: true });
  assert.equal(r.noAskToStop, true);
  assert.deepEqual(r.calls, [
    ["siren", "turn_on", "siren.salon_siren"],
    ["switch", "toggle", "switch.salon_auto_track"],
    ["siren", "turn_off", "siren.salon_siren"],
  ]);
});

test("the corner buttons stay with the arrows (above them) and in fullscreen, and the name stops before all of them", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: [{ camera: "camera.salon", ptz: "button.salon_move", name: "A rather long living room camera name" }] });
    el.style.width = "400px";
    document.body.appendChild(el);
    const ent = (id, key) => ({ entity_id: id, device_id: "c225", translation_key: key });
    const ids = { "camera.salon": null, "light.salon_spotlight": "spotlight", "siren.salon_siren": "siren", "switch.salon_auto_track": "auto_track" };
    const states = Object.fromEntries(Object.keys(ids).map((id) => [id, st(id, id.startsWith("camera") ? "idle" : "off")]));
    for (const d of ["left", "right", "up", "down"]) states[`button.salon_move_${d}`] = st(`button.salon_move_${d}`, "unknown");
    el.hass = { states, entities: Object.fromEntries(Object.entries(ids).map(([id, k]) => [id, ent(id, k)])), language: "en", callService() {} };
    await frames();
    const tile = el.shadowRoot.querySelector(".tile");
    const frs = tile.querySelector(".frs");
    const box = (n) => n.getBoundingClientRect();
    const n = tile.style.getPropertyValue("--frs-n");
    const label = box(tile.querySelector(".label"));
    const clear = label.right <= box(frs).left;
    tile.querySelector('[data-action="ptz"]').click();
    await frames();
    const withPad = { shown: getComputedStyle(frs).display !== "none", above: box(frs).bottom <= box(tile.querySelector(".pad")).top };
    tile.querySelector('[data-action="ptz"]').click();
    el._setPseudo(tile, true);
    await frames();
    const full = { shown: getComputedStyle(frs).display !== "none", above: box(frs).bottom <= box(tile.querySelector(".pad")).top };
    el._setPseudo(tile, false);
    return { n, clear, withPad, full };
  });
  assert.equal(r.n, "3");
  assert.equal(r.clear, true);
  assert.deepEqual(r.withPad, { shown: true, above: true });
  assert.deepEqual(r.full, { shown: true, above: true });
});

test("sound marks: on the mini card's snapshots too, and a camera offline never names what the header shows", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const ent = (id, dev, key) => ({ entity_id: id, device_id: dev, translation_key: key });
    const hass = (nurseryCam) => ({
      states: {
        "camera.nursery": st("camera.nursery", nurseryCam),
        "camera.hall": st("camera.hall", "idle"),
        "binary_sensor.nursery_baby_cry": st("binary_sensor.nursery_baby_cry", "on"),
        "binary_sensor.hall_motion": { ...st("binary_sensor.hall_motion", "on"), attributes: { device_class: "motion" } },
      },
      entities: {
        "camera.nursery": ent("camera.nursery", "n", null),
        "binary_sensor.nursery_baby_cry": ent("binary_sensor.nursery_baby_cry", "n", "baby_cry"),
        "camera.hall": ent("camera.hall", "h", null),
        "binary_sensor.hall_motion": ent("binary_sensor.hall_motion", "h", "motion"),
      },
      language: "en",
      callService() {},
    });
    const full = document.createElement("home-camera-card");
    full.setConfig({ cameras: ["camera.nursery", "camera.hall"] });
    document.body.appendChild(full);
    full.hass = hass("idle");
    const crying = full.shadowRoot.querySelector(".stpill").textContent;
    full.hass = hass("unavailable");
    const offline = full.shadowRoot.querySelector(".stpill").textContent;
    const mini = document.createElement("home-camera-mini-card");
    mini.setConfig({ cameras: ["camera.nursery", "camera.hall"] });
    document.body.appendChild(mini);
    mini.hass = hass("idle");
    const thumb = mini.shadowRoot.querySelector('.thumb[data-entity="camera.nursery"]');
    return { crying, offline, thumb: thumb?.classList.contains("sound"), icon: thumb?.querySelector(".snd ha-icon").getAttribute("icon") };
  });
  assert.equal(r.crying, "Baby crying");
  // The crying camera offline: the hall's motion is what the header says
  assert.equal(r.offline, "Motion detected");
  assert.equal(r.thumb, true);
  assert.equal(r.icon, "mdi:baby-face-outline");
});

test("Frigate: a player detached while its path is being signed starts again once back", async () => {
  const n = await page.evaluate(async () => {
    let asked = 0;
    const el = document.createElement("hc-frigate-player");
    el.source = { key: "f", path: "/api/frigate/webrtc", stream: "f_sub" };
    el.hass = { callWS: () => (asked++, new Promise(() => {})) };
    document.body.append(el);
    el.remove();
    document.body.append(el);
    const n = asked;
    el.remove();
    return n;
  });
  assert.equal(n, 2);
});

test("recordings_admin_only: the recordings under the card for an administrator, not for another user", async () => {
  const r = await page.evaluate(async () => {
    const shown = async (is_admin, option) => {
      const el = mount([{ camera: "camera.c", recordings: "/media/c" }]);
      el.setConfig({ cameras: [{ camera: "camera.c", recordings: "/media/c" }], ...option });
      el.hass = { ...makeHass(baseStates()), user: { is_admin }, callWS: async ({ type }) => (type === "home_camera/recordings_allowed" ? { allowed: true } : {}) };
      await new Promise((d) => setTimeout(d, 30));
      return !!el.shadowRoot.querySelector(".recs");
    };
    const only = { recordings_admin_only: true };
    return [await shown(true, {}), await shown(false, {}), await shown(true, only), await shown(false, only)];
  });
  assert.deepEqual(r, [true, true, true, false]);
});

test("Reolink recordings: storage pill and trigger chip filtering", async () => {
  const r = await page.evaluate(async () => {
    const rec = document.createElement("hc-recordings");
    rec.setup({
      sources: [{ key: "door", title: "Door", path: "media-source://reolink/RES|e1|0|sub", storage: "sensor.door_sd_storage" }],
      options: { autoplay: false },
      lang: "en",
      t: (k) => k,
    });
    document.body.appendChild(rec);
    rec.hass = {
      states: {
        "sensor.door_sd_storage": { entity_id: "sensor.door_sd_storage", state: "78", attributes: { friendly_name: "SD card", unit_of_measurement: "%" } },
      },
      callWS: async (msg) => {
        if (msg.type === "frontend/get_user_data") return { value: [] };
        if (msg.type === "media_source/browse_media") {
          if (msg.media_content_id === "media-source://reolink/RES|e1|0|sub") {
            return { children: [{ media_content_id: "media-source://reolink/DAY|e1|0|sub|2026|12|23", title: "2026-12-23", can_expand: true, media_class: "directory" }] };
          }
          if (msg.media_content_id === "media-source://reolink/DAY|e1|0|sub|2026|12|23") {
            return {
              children: [
                { media_content_id: "media-source://reolink/FILE|e1|0|sub|a.mp4|1|2", title: "10:00:00 0:00:15 Person Motion", can_play: true, media_content_type: "video/mp4" },
                { media_content_id: "media-source://reolink/FILE|e1|0|sub|b.mp4|1|2", title: "11:00:00 0:00:20 Vehicle Motion", can_play: true, media_content_type: "video/mp4" },
              ],
            };
          }
          return { children: [] };
        }
        return {};
      },
    };
    await new Promise((d) => setTimeout(d, 50));
    const stor = rec.shadowRoot.querySelector(".stor");
    const chips = [...rec.shadowRoot.querySelectorAll('.bar [data-act="trig"]')].map((b) => b.dataset.trig);
    rec.shadowRoot.querySelector('.bar [data-act="trig"][data-trig="person"]')?.click();
    await new Promise((d) => setTimeout(d, 10));
    const filtered = rec.shadowRoot.querySelectorAll(".strip .clip").length;
    rec.remove();
    return { storText: stor?.textContent, storTitle: stor?.title, chips, filtered };
  });
  assert.equal(r.storText, "78%");
  assert.equal(r.storTitle, "rec_storage: 78%");
  assert.deepEqual(r.chips, ["", "person", "vehicle"]);
  assert.equal(r.filtered, 1);
});

test("private camera hides its tile and sleep placeholder updates cleanly", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.priv"] });
    document.body.appendChild(el);
    const ent = (id, dev, key = null) => ({ entity_id: id, device_id: dev, translation_key: key });
    const entities = {
      "camera.priv": ent("camera.priv", "p"),
      "switch.priv_privacy": ent("switch.priv_privacy", "p", "privacy"),
      "camera.nap": ent("camera.nap", "n"),
      "binary_sensor.nap_sleep": ent("binary_sensor.nap_sleep", "n", "sleep"),
    };
    const states = {
      "camera.priv": st("camera.priv", "unavailable"),
      "switch.priv_privacy": st("switch.priv_privacy", "on"),
      "camera.nap": st("camera.nap", "unavailable"),
      "binary_sensor.nap_sleep": { entity_id: "binary_sensor.nap_sleep", state: "on", attributes: { friendly_name: "Deep sleep" } },
    };
    el.hass = { states, entities, language: "en", callService() {} };
    await frames();
    const privOnly = {
      tiles: el.shadowRoot.querySelectorAll(".tile").length,
      pill: el.shadowRoot.querySelector(".stpill")?.textContent,
    };
    el.setConfig({ cameras: ["camera.priv", "camera.nap"] });
    el.hass = { states, entities, language: "en", callService() {} };
    await frames();
    const napTile = el.shadowRoot.querySelector('.tile[data-cam="nap"]');
    const privHidden = !el.shadowRoot.querySelector('.tile[data-cam="priv"]');
    return {
      privOnly,
      privHidden,
      nap: {
        off: napTile.classList.contains("off"),
        icon: napTile.querySelector(".na ha-icon")?.getAttribute("icon"),
        text: napTile.querySelector(".na span")?.textContent,
      },
    };
  });
  assert.deepEqual(r.privOnly, { tiles: 0, pill: "Private" });
  assert.equal(r.privHidden, true);
  assert.deepEqual(r.nap, { off: true, icon: "mdi:sleep", text: "Asleep" });
});

test("Reolink AI detection updates the tile badge icon and switches the header pill to Motion detected", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.gate"] });
    document.body.appendChild(el);
    const entities = {
      "camera.gate": { entity_id: "camera.gate", device_id: "g", translation_key: null },
      "binary_sensor.gate_motion": { entity_id: "binary_sensor.gate_motion", device_id: "g", translation_key: "motion" },
      "binary_sensor.gate_intrusion_person": { entity_id: "binary_sensor.gate_intrusion_person", device_id: "g", translation_key: "intrusion_person" },
    };
    const states = {
      "camera.gate": st("camera.gate", "idle"),
      "binary_sensor.gate_motion": { ...st("binary_sensor.gate_motion", "off"), attributes: { device_class: "motion" } },
      "binary_sensor.gate_intrusion_person": {
        ...st("binary_sensor.gate_intrusion_person", "on"),
        attributes: { device_class: "motion", friendly_name: "Person intrusion" },
      },
    };
    el.hass = { states, entities, language: "en", callService() {} };
    await frames();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="gate"]');
    const mot = tile.querySelector(".label .mot");
    return {
      motion: tile.classList.contains("motion"),
      kind: mot?.dataset.kind,
      icon: mot?.querySelector("ha-icon")?.getAttribute("icon"),
      title: mot?.title,
      pill: el.shadowRoot.querySelector(".stpill")?.textContent,
    };
  });
  assert.deepEqual(r, {
    motion: true,
    kind: "intrusion",
    icon: "mdi:shield-alert-outline",
    title: "Person intrusion",
    pill: "Motion detected",
  });
});

test("quick reply opens, dismisses on image tap, selects an option, closes and flashes sent", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.door"] });
    document.body.appendChild(el);
    const calls = [];
    const entities = {
      "camera.door": { entity_id: "camera.door", device_id: "d", translation_key: null },
      "select.door_play_quick_reply_message": { entity_id: "select.door_play_quick_reply_message", device_id: "d", translation_key: null },
    };
    const states = {
      "camera.door": st("camera.door", "idle"),
      "select.door_play_quick_reply_message": {
        entity_id: "select.door_play_quick_reply_message",
        state: "unknown",
        attributes: { options: ["Leave package", "Be right there"], friendly_name: "Quick reply" },
      },
    };
    el.hass = {
      states,
      entities,
      language: "en",
      callService: (domain, service, data) => {
        calls.push([domain, service, data.entity_id, data.option]);
        return Promise.resolve();
      },
    };
    await frames();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="door"]');
    const btn = tile.querySelector(".btn.reply");
    const sel = tile.querySelector(".replysel");
    btn.click();
    const opened = tile.classList.contains("reply-open");
    tile.querySelector(".open").click();
    const dismissed = !tile.classList.contains("reply-open") && !tile.classList.contains("pseudo");
    btn.click();
    sel.value = "Leave package";
    sel.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    return {
      opened,
      dismissed,
      closed: !tile.classList.contains("reply-open"),
      sent: btn.classList.contains("sent"),
      resetIdx: sel.selectedIndex,
      calls,
    };
  });
  assert.deepEqual(r, {
    opened: true,
    dismissed: true,
    closed: true,
    sent: true,
    resetIdx: 0,
    calls: [["select", "select_option", "select.door_play_quick_reply_message", "Leave package"]],
  });
});

test("Reolink Lot 4: visitor beats numbered zone AI, charging battery shows green with zero DOM mutations, manual record and PTZ patrol toggle cleanly", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.gate"] });
    document.body.appendChild(el);
    const calls = [];
    const ent = (id, key = null) => ({ entity_id: id, device_id: "g", translation_key: key });
    const entities = {
      "camera.gate": ent("camera.gate", "main"),
      "button.gate_ptz_left": ent("button.gate_ptz_left", "ptz_left"),
      "switch.gate_ptz_patrol": ent("switch.gate_ptz_patrol", "ptz_patrol"),
      "switch.gate_manual_record": ent("switch.gate_manual_record", "manual_record"),
      "binary_sensor.gate_visitor": ent("binary_sensor.gate_visitor", "visitor"),
      "binary_sensor.gate_intrusion_person_2": ent("binary_sensor.gate_intrusion_person_2", "intrusion_person_2"),
      "sensor.gate_battery": ent("sensor.gate_battery", "battery"),
      "sensor.gate_battery_state": ent("sensor.gate_battery_state", "battery_state"),
    };
    const makeStates = (visitor, zone2, mrec, patrol, extra = {}) => ({
      "camera.gate": st("camera.gate", "idle"),
      "button.gate_ptz_left": st("button.gate_ptz_left", "unknown"),
      "switch.gate_ptz_patrol": { entity_id: "switch.gate_ptz_patrol", state: patrol, attributes: { friendly_name: "Gate patrol" } },
      "switch.gate_manual_record": { entity_id: "switch.gate_manual_record", state: mrec, attributes: { friendly_name: "Manual record" } },
      "binary_sensor.gate_visitor": { entity_id: "binary_sensor.gate_visitor", state: visitor, attributes: { friendly_name: "Visitor" } },
      "binary_sensor.gate_intrusion_person_2": { entity_id: "binary_sensor.gate_intrusion_person_2", state: zone2, attributes: { friendly_name: "Zone 2 person" } },
      "sensor.gate_battery": { entity_id: "sensor.gate_battery", state: "64", attributes: { device_class: "battery", unit_of_measurement: "%" } },
      "sensor.gate_battery_state": { entity_id: "sensor.gate_battery_state", state: "charging", attributes: { friendly_name: "Solar charging" } },
      ...extra,
    });
    const set = (states) => {
      el.hass = {
        states,
        entities,
        language: "en",
        callService: (domain, service, data) => {
          calls.push([domain, service, data.entity_id]);
          return Promise.resolve();
        },
      };
    };
    set(makeStates("on", "on", "off", "off"));
    await frames();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="gate"]');
    const mot = tile.querySelector(".label .mot");
    const bat = tile.querySelector(".bat");
    const visitorState = {
      kind: mot?.dataset.kind,
      icon: mot?.querySelector("ha-icon")?.getAttribute("icon"),
      pill: el.shadowRoot.querySelector(".stpill")?.textContent,
    };
    const charging = {
      hidden: bat.hidden,
      chg: bat.classList.contains("chg"),
      icon: bat.querySelector("ha-icon")?.getAttribute("icon"),
      text: bat.textContent,
    };
    let mutations = 0;
    const mo = new MutationObserver((list) => {
      mutations += list.length;
    });
    mo.observe(el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 10; i++) {
      set(makeStates("on", "on", "off", "off", { "sensor.power": { entity_id: "sensor.power", state: String(i), attributes: {} } }));
      await frames();
    }
    mo.disconnect();
    set(makeStates("off", "on", "off", "off"));
    const zone2State = {
      kind: mot?.dataset.kind,
      icon: mot?.querySelector("ha-icon")?.getAttribute("icon"),
      title: mot?.title,
    };
    const mrecBtn = tile.querySelector(".btn.mrec");
    const patrolBtn = tile.querySelector(".btn.patrol");
    mrecBtn.click();
    patrolBtn.click();
    const busyBefore = [mrecBtn.classList.contains("busy"), patrolBtn.classList.contains("busy")];
    set(makeStates("off", "on", "on", "on"));
    const afterOn = {
      busy: [mrecBtn.classList.contains("busy"), patrolBtn.classList.contains("busy")],
      pressed: [mrecBtn.getAttribute("aria-pressed"), patrolBtn.getAttribute("aria-pressed")],
    };
    return { visitorState, charging, mutations, zone2State, busyBefore, afterOn, calls };
  });
  assert.deepEqual(r.visitorState, { kind: "visitor", icon: "mdi:doorbell-video", pill: "Motion detected" });
  assert.deepEqual(r.charging, { hidden: false, chg: true, icon: "mdi:battery-charging", text: "64%" });
  assert.equal(r.mutations, 0);
  assert.deepEqual(r.zone2State, { kind: "intrusion", icon: "mdi:shield-alert-outline", title: "Zone 2 person" });
  assert.deepEqual(r.busyBefore, [true, true]);
  assert.deepEqual(r.afterOn, { busy: [false, false], pressed: ["true", "true"] });
  assert.deepEqual(r.calls, [
    ["switch", "toggle", "switch.gate_manual_record"],
    ["switch", "toggle", "switch.gate_ptz_patrol"],
  ]);
});

test("Reolink Lot 5: AI sub-types, weak Wi-Fi zero mutations, fullscreen day/night and floodlight mode, and pre-siren confirmation", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.yard"] });
    document.body.appendChild(el);
    const calls = [];
    const ent = (id, key = null) => ({ entity_id: id, device_id: "y", translation_key: key });
    const entities = {
      "camera.yard": ent("camera.yard", "main"),
      "binary_sensor.yard_pet": ent("binary_sensor.yard_pet", "pet"),
      "sensor.yard_animal_type": ent("sensor.yard_animal_type", "animal_type"),
      "sensor.yard_wifi_signal": ent("sensor.yard_wifi_signal", "wifi_signal"),
      "select.yard_day_night_mode": ent("select.yard_day_night_mode", "day_night_mode"),
      "select.yard_floodlight_mode": ent("select.yard_floodlight_mode", "floodlight_mode"),
      "siren.yard_siren": ent("siren.yard_siren", "siren"),
      "button.yard_pre_siren": ent("button.yard_pre_siren", "pre_siren"),
    };
    const makeStates = (animal, wifi, dayNight = "Auto", extra = {}) => ({
      "camera.yard": st("camera.yard", "idle"),
      "binary_sensor.yard_pet": { entity_id: "binary_sensor.yard_pet", state: "on", attributes: { friendly_name: "Pet" } },
      "sensor.yard_animal_type": { entity_id: "sensor.yard_animal_type", state: animal, attributes: {} },
      "sensor.yard_wifi_signal": { entity_id: "sensor.yard_wifi_signal", state: wifi, attributes: { friendly_name: "Wi-Fi", unit_of_measurement: "dBm" } },
      "select.yard_day_night_mode": { entity_id: "select.yard_day_night_mode", state: dayNight, attributes: { friendly_name: "Day/Night", options: ["Auto", "Color", "B&W"] } },
      "select.yard_floodlight_mode": { entity_id: "select.yard_floodlight_mode", state: "On at night", attributes: { friendly_name: "Floodlight mode", options: ["Off", "Auto", "On at night"] } },
      "siren.yard_siren": { entity_id: "siren.yard_siren", state: "off", attributes: { friendly_name: "Siren" } },
      "button.yard_pre_siren": { entity_id: "button.yard_pre_siren", state: "unknown", attributes: { friendly_name: "Pre-siren" } },
      ...extra,
    });
    const set = (states) => {
      el.hass = {
        states,
        entities,
        language: "en",
        callService: (domain, service, data) => {
          calls.push([domain, service, data.entity_id, data.option ?? null]);
          return Promise.resolve();
        },
      };
    };
    set(makeStates("dog", "-85"));
    await frames();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="yard"]');
    const mot = tile.querySelector(".label .mot");
    const wif = tile.querySelector(".wif");
    const dogState = { icon: mot?.querySelector("ha-icon")?.getAttribute("icon"), title: mot?.title };
    const weakWifi = { hidden: wif.hidden, title: wif.title };
    let mutations = 0;
    const mo = new MutationObserver((list) => {
      mutations += list.length;
    });
    mo.observe(el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 10; i++) {
      set(makeStates("dog", "-85", "Auto", { "sensor.power": { entity_id: "sensor.power", state: String(i), attributes: {} } }));
      await frames();
    }
    mo.disconnect();
    set(makeStates("cat", "-55"));
    const catState = { icon: mot?.querySelector("ha-icon")?.getAttribute("icon"), title: mot?.title };
    const strongWifiHidden = wif.hidden;
    const gridFullbar = !!tile.querySelector(".fullbar");
    el._setPseudo(tile, true);
    await frames();
    const dnsl = tile.querySelector(".fullbar .dnsl");
    const flmsl = tile.querySelector(".fullbar .flmsl");
    const fullbarInit = { dn: dnsl?.value, flm: flmsl?.value };
    dnsl.value = "Color";
    dnsl.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    const dnAfter = { value: dnsl.value, sent: dnsl.classList.contains("sent") };
    const sirenBtn = tile.querySelector(".btn.siren");
    sirenBtn.click();
    const fullbarHiddenWhileAsking = getComputedStyle(tile.querySelector(".fullbar")).display === "none";
    const preBtn = tile.querySelector(".sirenask .siren_pre");
    const preShown = !!preBtn;
    preBtn.click();
    const afterPre = { askGone: !tile.querySelector(".sirenask"), sirenSent: sirenBtn.classList.contains("sent") };
    el._setPseudo(tile, false);
    return { dogState, weakWifi, mutations, catState, strongWifiHidden, gridFullbar, fullbarInit, dnAfter, fullbarHiddenWhileAsking, preShown, afterPre, calls };
  });
  assert.deepEqual(r.dogState, { icon: "mdi:dog", title: "Pet · dog" });
  assert.deepEqual(r.weakWifi, { hidden: false, title: "Weak Wi-Fi: -85 dBm" });
  assert.equal(r.mutations, 0);
  assert.deepEqual(r.catState, { icon: "mdi:cat", title: "Pet · cat" });
  assert.equal(r.strongWifiHidden, true);
  assert.equal(r.gridFullbar, false);
  assert.deepEqual(r.fullbarInit, { dn: "Auto", flm: "On at night" });
  assert.deepEqual(r.dnAfter, { value: "Color", sent: true });
  assert.equal(r.fullbarHiddenWhileAsking, true);
  assert.equal(r.preShown, true);
  assert.deepEqual(r.afterPre, { askGone: true, sirenSent: true });
  assert.deepEqual(r.calls, [
    ["select", "select_option", "select.yard_day_night_mode", "Color"],
    ["button", "press", "button.yard_pre_siren", null],
  ]);
});

test("Reolink Lot 6: fullscreen auto-reply and chime toggle with zero DOM mutations", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.door"] });
    document.body.appendChild(el);
    const calls = [];
    const ent = (id, key = null) => ({ entity_id: id, device_id: "d", translation_key: key });
    const entities = {
      "camera.door": ent("camera.door", "main"),
      "select.door_auto_quick_reply_message": ent("select.door_auto_quick_reply_message", "auto_quick_reply_message"),
      "switch.door_doorbell_button_sound": ent("switch.door_doorbell_button_sound", "doorbell_button_sound"),
    };
    const makeStates = (chime, extra = {}) => ({
      "camera.door": st("camera.door", "idle"),
      "select.door_auto_quick_reply_message": {
        entity_id: "select.door_auto_quick_reply_message",
        state: "Off",
        attributes: { friendly_name: "Auto reply", options: ["Off", "Leave package"] },
      },
      "switch.door_doorbell_button_sound": {
        entity_id: "switch.door_doorbell_button_sound",
        state: chime,
        attributes: { friendly_name: "Doorbell chime" },
      },
      ...extra,
    });
    const set = (states) => {
      el.hass = {
        states,
        entities,
        language: "en",
        callService: (domain, service, data) => {
          calls.push([domain, service, data.entity_id, data.option ?? null]);
          return Promise.resolve();
        },
      };
    };
    set(makeStates("on"));
    await frames();
    const tile = el.shadowRoot.querySelector('.tile[data-cam="door"]');
    el._setPseudo(tile, true);
    await frames();
    const arsl = tile.querySelector(".fullbar .arsl");
    const chimeBtn = tile.querySelector(".fullbar .btn.chime");
    let mutations = 0;
    const mo = new MutationObserver((list) => {
      mutations += list.length;
    });
    mo.observe(el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 10; i++) {
      set(makeStates("on", { "sensor.power": { entity_id: "sensor.power", state: String(i), attributes: {} } }));
      await frames();
    }
    mo.disconnect();
    arsl.value = "Leave package";
    arsl.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    chimeBtn.click();
    const busy = chimeBtn.classList.contains("busy");
    set(makeStates("off"));
    const afterOff = {
      busy: chimeBtn.classList.contains("busy"),
      pressed: chimeBtn.getAttribute("aria-pressed"),
      icon: chimeBtn.querySelector("ha-icon")?.getAttribute("icon"),
    };
    el._setPseudo(tile, false);
    return { mutations, busy, afterOff, calls };
  });
  assert.equal(r.mutations, 0);
  assert.equal(r.busy, true);
  assert.deepEqual(r.afterOff, { busy: false, pressed: "false", icon: "mdi:bell-off-outline" });
  assert.deepEqual(r.calls, [
    ["select", "select_option", "select.door_auto_quick_reply_message", "Leave package"],
    ["switch", "toggle", "switch.door_doorbell_button_sound", null],
  ]);
});

test("floodlight icon reflects color temperature and brightness, marks busy on click, and clears on state change", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.yard"] });
    document.body.appendChild(el);
    const entities = {
      "camera.yard": { entity_id: "camera.yard", device_id: "y", translation_key: null },
      "light.yard_floodlight": { entity_id: "light.yard_floodlight", device_id: "y", translation_key: "floodlight" },
    };
    const make = (state, attrs = {}) => ({
      states: {
        "camera.yard": st("camera.yard", "idle"),
        "light.yard_floodlight": { entity_id: "light.yard_floodlight", state, attributes: attrs },
      },
      entities,
      language: "en",
      callService: () => Promise.resolve(),
    });
    el.hass = make("on", { color_temp_kelvin: 5500, brightness: 128 });
    await frames();
    const btn = el.shadowRoot.querySelector('.btn.light[data-entity="light.yard_floodlight"]');
    const icon = btn.querySelector("ha-icon");
    const cool = { color: icon.style.color, opacity: icon.style.opacity };
    let mutations = 0;
    const mo = new MutationObserver((list) => {
      mutations += list.length;
    });
    mo.observe(el.shadowRoot, { subtree: true, childList: true, attributes: true, characterData: true });
    for (let i = 0; i < 10; i++) {
      const s = make("on", { color_temp_kelvin: 5500, brightness: 128 });
      s.states["sensor.power"] = { entity_id: "sensor.power", state: String(i), attributes: {} };
      el.hass = s;
      await frames();
    }
    mo.disconnect();
    el.hass = make("on", { color_temp_kelvin: 3000, brightness: 255 });
    const warm = { color: icon.style.color, opacity: icon.style.opacity };
    btn.click();
    const busyOnClick = btn.classList.contains("busy");
    el.hass = make("off");
    return { cool, mutations, warm, busyOnClick, busyAfterChange: btn.classList.contains("busy"), cleared: icon.style.color === "" && icon.style.opacity === "" };
  });
  assert.deepEqual(r.cool, { color: "rgb(159, 212, 255)", opacity: "0.78" });
  assert.equal(r.mutations, 0);
  assert.deepEqual(r.warm, { color: "rgb(255, 213, 79)", opacity: "1" });
  assert.equal(r.busyOnClick, true);
  assert.equal(r.busyAfterChange, false);
  assert.equal(r.cleared, true);
});

test("pseudo-fullscreen ArrowRight advances focus and fullscreen across three non-PTZ cameras", async () => {
  const r = await page.evaluate(async () => {
    const el = mount(["camera.a_hd_stream", "camera.b_hd_stream", "camera.c"]);
    await frames();
    const list = tiles();
    el._setPseudo(list[0], true);
    list[0].querySelector(".open").focus();
    const pressRight = () => el.shadowRoot.activeElement.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, composed: true }));
    const step = () => ({
      pseudo: tiles().filter((t) => t.classList.contains("pseudo")).map((t) => t.dataset.cam),
      focused: el.shadowRoot.activeElement?.closest(".tile")?.dataset.cam,
    });
    pressRight();
    const first = step();
    pressRight();
    const second = step();
    el._setPseudo(list[2], false);
    return { first, second };
  });
  assert.deepEqual(r.first, { pseudo: ["b_hd_stream"], focused: "b_hd_stream" });
  assert.deepEqual(r.second, { pseudo: ["c"], focused: "c" });
});

test("hc-recordings: bounds disable prev/next nav and scrub tooltip follows pointer", async () => {
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("hc-recordings");
    el.style.display = "block";
    el.style.width = "600px";
    el.setup({
      sources: [{ key: "cam1", title: "Front", path: "/media/cam1" }],
      options: { autoplay: false },
      lang: "en",
      t: (k) => k,
    });
    const tree = {
      "/media/cam1": {
        children: [{ can_expand: true, title: "2026-12-29", media_content_id: "/media/cam1/2026-12-29" }],
      },
      "/media/cam1/2026-12-29": {
        children: [
          { can_expand: false, can_play: true, title: "08-00-00_08-00-30.mp4", media_content_id: "/media/cam1/2026-12-29/c1.mp4", media_content_type: "video/mp4" },
          { can_expand: false, can_play: true, title: "09-00-00_09-00-25.mp4", media_content_id: "/media/cam1/2026-12-29/c2.mp4", media_content_type: "video/mp4" },
          { can_expand: false, can_play: true, title: "10-00-00_10-00-20.mp4", media_content_id: "/media/cam1/2026-12-29/c3.mp4", media_content_type: "video/mp4" },
        ],
      },
    };
    document.body.appendChild(el);
    el.hass = {
      callWS: async (msg) => {
        if (msg.type === "frontend/get_user_data") return { value: [] };
        if (msg.type === "media_source/browse_media") return tree[msg.media_content_id] || { children: [] };
        if (msg.type === "media_source/resolve_media") return { url: "data:video/mp4;base64,", mime_type: "video/mp4" };
        return {};
      },
    };
    await new Promise((d) => setTimeout(d, 50));
    const q = (s) => el.shadowRoot.querySelector(s);
    const navState = () => ({
      clip: el._clip?.id,
      prev: q('[data-act="prev"]').disabled,
      next: q('[data-act="next"]').disabled,
    });
    const initial = navState();
    q('[data-act="prev"]').click();
    q('[data-act="prev"]').click();
    const atStart = navState();
    q('[data-act="next"]').click();
    const middle = navState();
    const day = q(".day");
    const box = day.getBoundingClientRect();
    day.dispatchEvent(new PointerEvent("pointermove", { clientX: box.left + box.width * 0.5, clientY: box.top + 4, bubbles: true }));
    const tipShown = { hidden: q(".scrub").hidden, text: q(".scrub").textContent };
    day.dispatchEvent(new PointerEvent("pointerleave", { bubbles: true }));
    const tipHidden = q(".scrub").hidden;
    return { initial, atStart, middle, tipShown, tipHidden };
  });
  assert.deepEqual(r.initial, { clip: "/media/cam1/2026-12-29/c3.mp4", prev: false, next: true });
  assert.deepEqual(r.atStart, { clip: "/media/cam1/2026-12-29/c1.mp4", prev: true, next: false });
  assert.deepEqual(r.middle, { clip: "/media/cam1/2026-12-29/c2.mp4", prev: false, next: false });
  assert.equal(r.tipShown.hidden, false);
  assert.match(r.tipShown.text, /12:00/);
  assert.equal(r.tipHidden, true);
});

test("featured tile keeps 16:9 height in a 2-column grid and spans 2x2 in a 3-column grid", async () => {
  const r = await page.evaluate(async () => {
    const measure = async (width, extra, ids) => {
      document.body.replaceChildren();
      const el = document.createElement("home-camera-card");
      el.style.display = "block";
      el.style.width = `${width}px`;
      el.setConfig({
        ...extra,
        cameras: ids.map((camera, i) => (i === 0 ? { camera, featured: true } : camera)),
      });
      document.body.appendChild(el);
      const states = Object.fromEntries(ids.map((id) => [id, st(id, "idle")]));
      el.hass = { states, entities: {}, language: "en", callService() {} };
      await frames();
      const tiles = [...el.shadowRoot.querySelectorAll(".tile")];
      const f = tiles[0].getBoundingClientRect();
      const s = tiles[1].getBoundingClientRect();
      return { fw: f.width, fh: f.height, sw: s.width, sh: s.height };
    };
    const twoCol = await measure(680, {}, ["camera.f1", "camera.f2", "camera.f3", "camera.f4"]);
    const threeCol = await measure(960, { columns: 3 }, ["camera.f1", "camera.f2", "camera.f3", "camera.f4", "camera.f5"]);
    return { twoCol, threeCol };
  });
  assert.ok(r.twoCol.fw >= 600, `2-col featured width ${r.twoCol.fw} should span full card width`);
  assert.ok(r.twoCol.fh >= 300, `2-col featured height ${r.twoCol.fh} should keep 16:9 hero height`);
  assert.ok(r.twoCol.fw > r.twoCol.sw * 1.8, "2-col featured should span 2 columns");
  assert.ok(r.threeCol.fw > r.threeCol.sw * 1.8, "3-col featured should span 2 columns");
  assert.ok(r.threeCol.fh > r.threeCol.sh * 1.8, "3-col featured should span 2 rows");
});

// ── Fullscreen from one camera to the next, the camera's settings, the recordings' keyboard ──
const near = async (count) =>
  page.evaluate(async (n) => {
    document.body.replaceChildren();
    const top = document.createElement("div");
    top.style.height = "1500px";
    const el = document.createElement("home-camera-card");
    document.body.append(top, el);
    const ids = Array.from({ length: n }, (_, i) => `camera.s${i}`);
    el.setConfig({ columns: 1, cameras: ids });
    el.hass = { states: Object.fromEntries(ids.map((id) => [id, st(id, "idle")])), entities: {}, language: "en", callService() {} };
    await frames();
    window.near = el;
    window.scrollTo(0, document.documentElement.scrollHeight);
    await frames();
    return Math.round(scrollY);
  }, count);
const opened = () => page.evaluate(() => [...near.shadowRoot.querySelectorAll(".tile")].flatMap((t, i) => (t.classList.contains("pseudo") ? [i] : [])));

test("fullscreen: the page is back where it was after going from camera to camera", async () => {
  for (const own of [false, true]) {
    const from = await near(3);
    // `own`: the card's fullscreen, where the browser has none (iPhone); else the browser's
    if (own) await page.evaluate(() => Object.assign(window, { kept: [Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] }, (Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = undefined)));
    const tile = page.locator("home-camera-card .tile");
    const full = () => page.evaluate(() => [...near.shadowRoot.querySelectorAll(".tile")].findIndex((t) => t.classList.contains("pseudo") || t.matches(":fullscreen")));
    await tile.nth(2).locator(".open").click();
    await page.waitForTimeout(500);
    const seen = [await full()];
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(500);
      seen.push(await full());
    }
    await page.evaluate((i) => near._toggleFullscreen(near.shadowRoot.querySelectorAll(".tile")[i]), seen[2]);
    await page.waitForTimeout(800);
    if (own) await page.evaluate(() => ([Element.prototype.requestFullscreen, Element.prototype.webkitRequestFullscreen] = window.kept));
    assert.deepEqual([...seen, await full()], [2, 0, 1, -1]);
    assert.ok(from > 1000);
    assert.equal(await page.evaluate(() => Math.round(scrollY)), from);
  }
});

test("fullscreen: a swipe of the mouse or of a finger opens the next camera, and that one alone", async () => {
  await near(3);
  const full = () =>
    page.evaluate(async () => {
      const tiles = [...near.shadowRoot.querySelectorAll(".tile")];
      for (const t of tiles) if (t.classList.contains("pseudo")) near._setPseudo(t, false);
      near._setPseudo(tiles[0], true);
      await frames();
    });
  await full();
  const { width, height } = page.viewportSize();
  await page.mouse.move(width * 0.7, height / 2);
  await page.mouse.down();
  await page.mouse.move(width * 0.3, height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(450);
  assert.deepEqual(await opened(), [1]);
  await full();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, x) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: height / 2 }] });
  await touch("touchStart", width * 0.3);
  for (const f of [0.4, 0.5, 0.6, 0.7]) await touch("touchMove", width * f);
  await touch("touchEnd");
  await page.waitForTimeout(450);
  assert.deepEqual(await opened(), [2]);
  await page.evaluate(() => near._setPseudo(near.shadowRoot.querySelectorAll(".tile")[2], false));
});

test("fullscreen: the camera's settings wait behind one button, in Home Assistant's words, over no other control on a phone", async () => {
  await page.setViewportSize({ width: 390, height: 760 });
  const r = await page.evaluate(async () => {
    document.body.replaceChildren();
    const el = document.createElement("home-camera-card");
    el.setConfig({ cameras: ["camera.yard"] });
    document.body.appendChild(el);
    const ent = (id, key) => ({ entity_id: id, device_id: "y", translation_key: key });
    const mode = (id, state, options) => ({ entity_id: id, state, attributes: { options } });
    const states = {
      "camera.yard": st("camera.yard", "idle"),
      "select.yard_day_night_mode": mode("select.yard_day_night_mode", "blackwhite", ["auto", "blackwhite"]),
      "switch.yard_doorbell_button_sound": { entity_id: "switch.yard_doorbell_button_sound", state: "on", attributes: {} },
    };
    el.hass = {
      states,
      entities: Object.fromEntries([["camera.yard", "main"], ["select.yard_day_night_mode", "day_night_mode"], ["switch.yard_doorbell_button_sound", "doorbell_button_sound"]].map(([id, k]) => [id, ent(id, k)])),
      language: "en",
      formatEntityState: (_s, o) => ({ auto: "Automatic", blackwhite: "Black and white" })[o],
      callService() {},
    };
    await frames();
    const tile = el.shadowRoot.querySelector(".tile");
    const inGrid = !!tile.querySelector(".btn.cset, .fullbar");
    el._setPseudo(tile, true);
    await frames();
    const bar = tile.querySelector(".fullbar");
    const shown = () => getComputedStyle(bar).display !== "none";
    const folded = !shown();
    tile.querySelector(".btn.cset").click();
    const open = shown();
    const box = bar.getBoundingClientRect();
    const over = [...tile.querySelectorAll(".tools .btn")].some((b) => b.getBoundingClientRect().bottom > box.top);
    const out = { inGrid, folded, open, over, inside: box.left >= 0 && box.right <= innerWidth, options: [...bar.querySelectorAll("option")].map((o) => o.textContent), value: bar.querySelector("select").value, labels: [...bar.querySelectorAll("label > span, .row > span:not(.btn)")].map((n) => n.textContent) };
    tile.querySelector(".open").click();
    out.closed = !shown() && tile.classList.contains("pseudo");
    el._setPseudo(tile, false);
    return out;
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  assert.deepEqual(r, { inGrid: false, folded: true, open: true, over: false, inside: true, options: ["Automatic", "Black and white"], value: "blackwhite", labels: ["Day and night", "Doorbell chime"], closed: true });
});

test("hc-recordings: a shortcut of the browser is left alone; the storage follows its sensor without drawing the bar again", async () => {
  const r = await page.evaluate(async () => {
    const rec = document.createElement("hc-recordings");
    rec.setup({ sources: [{ key: "a", title: "A", path: "media-source://x", storage: "sensor.sd" }], options: { autoplay: false }, lang: "en", t: (k) => k });
    document.body.appendChild(rec);
    const hass = (v) => ({ states: { "sensor.sd": { state: v, attributes: { unit_of_measurement: "%" } } }, callWS: async (m) => (m.type !== "media_source/browse_media" ? { value: [] } : { children: m.media_content_id === "media-source://x" ? [{ media_content_id: "media-source://x/d", title: "2026-12-23", can_expand: true, media_class: "directory" }] : [{ media_content_id: "media-source://x/d/f", title: "10:00:00 0:00:15", can_play: true, media_content_type: "video/mp4" }] }) });
    rec.hass = hass("40");
    await new Promise((d) => setTimeout(d, 60));
    const bar = rec.shadowRoot.querySelector(".bar select");
    let full = 0;
    rec._full = () => full++;
    const press = (init) => !rec.shadowRoot.querySelector(".stage").dispatchEvent(new KeyboardEvent("keydown", { key: "f", bubbles: true, composed: true, cancelable: true, ...init }));
    const taken = [press({ ctrlKey: true }), press({ metaKey: true }), press({})];
    rec.hass = hass("41");
    const out = { taken, full, storage: rec.shadowRoot.querySelector(".stor").textContent, same: bar === rec.shadowRoot.querySelector(".bar select") };
    rec.remove();
    return out;
  });
  assert.deepEqual(r, { taken: [false, false, true], full: 1, storage: "41%", same: true });
});

test("Home Assistant's app for the Mac, where `:fullscreen` is an error: the card opens and its cameras play", async () => {
  const r = await page.evaluate(async () => {
    const real = Element.prototype.matches;
    Element.prototype.matches = function (selector) {
      if (selector === ":fullscreen") throw new SyntaxError("':fullscreen' is not a valid selector.");
      return real.call(this, selector);
    };
    try {
      mount(CAMS);
      await new Promise((done) => setTimeout(done, 100));
      return { tiles: tiles().length, watched: !!el._observer, playing: streams().every((s) => !!s.stateObj), full: el._wallFull() };
    } finally {
      Element.prototype.matches = real;
    }
  });
  assert.deepEqual(r, { tiles: 3, watched: true, playing: true, full: false });
});

test("live_permission: no stream before a press, none without the permission, a new press once it is back (#200)", async () => {
  const r = await page.evaluate(async () => {
    const perm = (state) => {
      const states = { ...el._hass.states };
      if (state === null) delete states["binary_sensor.live"];
      else states["binary_sensor.live"] = st("binary_sensor.live", state);
      el.hass = { ...el._hass, states };
    };
    mount(["camera.a_hd_stream", { camera: "camera.c", live_permission: "binary_sensor.live" }]);
    await frames();
    const tile = tiles()[1];
    const press = () => tile.querySelector(".open").click();
    const seen = () => [tile._stream.stateObj?.entity_id ?? null, tile.querySelector(".hold").textContent, tile.classList.contains("held")];
    const out = { other: tiles()[0]._stream.stateObj?.entity_id, missing: seen() };
    press();
    out.pressedMissing = seen();
    for (const s of ["off", "unknown", "unavailable"]) {
      perm(s);
      press();
      (out.denied ||= []).push(seen());
    }
    perm("on");
    out.allowed = seen();
    press();
    out.live = seen();
    await frames();
    perm("off");
    out.lost = seen();
    // Its player has no camera any more
    out.player = !!tile.querySelector("ha-web-rtc-player") || !!tile.querySelector("ha-camera-stream")?.stateObj;
    perm("on");
    out.back = seen();
    out.full = el._fullscreen(tile);
    out.still = tiles()[0]._stream.stateObj?.entity_id;
    return out;
  });
  const deny = [null, "Live view not allowed", true];
  const ask = [null, "See live", true];
  assert.deepEqual(r, { other: "camera.a_hd_stream", missing: deny, pressedMissing: deny, denied: [deny, deny, deny], allowed: ask, live: ["camera.c", "", false], lost: deny, player: false, back: ask, full: false, still: "camera.a_hd_stream" });
});

test("live_permission: an answer of the camera that comes late starts nothing (#200)", async () => {
  const r = await page.evaluate(async () => {
    const set = (state) => {
      el.hass = { ...el._hass, states: { ...el._hass.states, "binary_sensor.live": st("binary_sensor.live", state) } };
    };
    mount([{ camera: "camera.c", live_permission: "binary_sensor.live" }]);
    let answer;
    const asked = [];
    el._hass = { ...el._hass, callWS: (m) => (asked.push(m.type), new Promise((ok) => (answer = ok))) };
    set("off");
    await frames();
    const before = asked.length;
    set("on");
    const tile = tiles()[0];
    tile._stream.hass = el._hass;
    tile._stream._caps.clear();
    tile.querySelector(".open").click();
    set("off");
    answer?.({ frontend_stream_types: ["web_rtc"] });
    await frames();
    return { before, asked, players: [...tile._stream.children].filter((p) => p.localName !== "ha-camera-stream" || p.stateObj).length };
  });
  assert.equal(r.before, 0);
  assert.deepEqual(r.asked, ["camera/capabilities"]);
  assert.equal(r.players, 0);
});

test("live_permission on the mini card: the picture without its live view, and a player closed when it is lost (#200)", async () => {
  const r = await page.evaluate(async () => {
    const mini = async (config) => {
      document.body.replaceChildren();
      window.el = document.createElement("home-camera-mini-card");
      el.setConfig({ cameras: [{ camera: "camera.c", live_permission: "binary_sensor.live" }], ...config });
      document.body.appendChild(el);
      el.hass = makeHass(baseStates());
      await frames();
    };
    const set = (state) => {
      el.hass = { ...el._hass, states: { ...el._hass.states, "binary_sensor.live": st("binary_sensor.live", state) } };
    };
    const $ = (q) => el.shadowRoot.querySelector(q);
    const seen = () => [$(".pop")?.className ?? null, $(".plive")?.textContent ?? null, $(".pop hc-camera-stream")?.stateObj?.entity_id ?? null];
    const out = [];
    for (const tap of [undefined, "snapshot"]) {
      await mini({ zoom: false, tap });
      $(".thumb").click();
      out.push(seen());
      $(".plive").click();
      out.push(seen());
      set("on");
      out.push(seen());
      $(".plive").click();
      out.push(seen());
      set("unavailable");
      out.push(seen());
      set("on");
      out.push(seen());
    }
    return out;
  });
  const one = [["pop still", "Live view not allowed", null], ["pop still", "Live view not allowed", null], ["pop still", "See live", null], ["pop connecting", null, "camera.c"], [null, null, null], [null, null, null]];
  assert.deepEqual(r, [...one, ...one]);
});
