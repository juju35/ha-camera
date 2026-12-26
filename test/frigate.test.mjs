import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCard } from "./load.mjs";

const { hcCamera, hcFrigateConf, hcNative, HomeCameraCard, HomeCameraCardEditor } = loadCard("home-camera-card.js", [
  "hcCamera",
  "hcFrigateConf",
  "hcNative",
  "HomeCameraCard",
  "HomeCameraCardEditor",
], {
  // The editor's config-changed carries its config in `detail`
  CustomEvent: class {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  },
});

// A Tapo camera (its privacy switch, PTZ buttons and motion sensor on its device) and its Frigate camera, both in the
// living room; a second Frigate camera alone in the garden.
const home = () => ({
  entities: {
    "camera.sejour": { entity_id: "camera.sejour", device_id: "tapo", platform: "tapo_cameras" },
    "switch.sejour_privacy_mode": { entity_id: "switch.sejour_privacy_mode", device_id: "tapo", platform: "tapo_cameras" },
    "button.sejour_move_left": { entity_id: "button.sejour_move_left", device_id: "tapo", platform: "tapo_cameras" },
    "binary_sensor.sejour_motion": { entity_id: "binary_sensor.sejour_motion", device_id: "tapo", platform: "tapo_cameras" },
    "camera.salon": { entity_id: "camera.salon", device_id: "fr1", platform: "frigate" },
    "binary_sensor.salon_motion": { entity_id: "binary_sensor.salon_motion", device_id: "fr1", platform: "frigate" },
    "camera.jardin": { entity_id: "camera.jardin", device_id: "fr2", platform: "frigate" },
  },
  devices: {
    tapo: { name: "Séjour", area_id: "living" },
    fr1: { name: "Salon", area_id: "living" },
    fr2: { name: "Jardin", area_id: "garden" },
  },
  states: {
    "camera.sejour": { state: "idle", attributes: { friendly_name: "Séjour" } },
    "camera.salon": { state: "streaming", attributes: { friendly_name: "Salon", camera_name: "salon", client_id: "frigate" } },
    "camera.jardin": { state: "streaming", attributes: { friendly_name: "Jardin", camera_name: "jardin", client_id: "frigate" } },
    "binary_sensor.salon_motion": { state: "off", attributes: { device_class: "motion" } },
    "binary_sensor.sejour_motion": { state: "off", attributes: { device_class: "motion" } },
  },
});

test("a Frigate camera takes the privacy switch and PTZ buttons of the native camera of its area", () => {
  const hass = home();
  assert.equal(hcNative(hass, "camera.salon"), "camera.sejour");
  assert.equal(hcNative(hass, "camera.jardin"), null);
  const cam = hcCamera(hass, "camera.salon", 0);
  assert.equal(cam.privacy, "switch.sejour_privacy_mode");
  assert.equal(cam.ptz.left, "button.sejour_move_left");
  // Its motion sensor is Frigate's own; the native camera's only when Frigate has none
  assert.deepEqual([...cam.motion], ["binary_sensor.salon_motion"]);
  assert.equal(cam.frigate.name, "salon");
  assert.equal(cam.frigate.instance, "frigate");
  assert.equal(cam.sdStream, "salon_sub");
  assert.equal(cam.player, "auto");
});

test("controls_from, ptz and player are set per camera, the frigate options for the card", () => {
  const hass = home();
  const fc = hcFrigateConf({ frigate: { player: "frigate", sd_stream: "{camera}_low", instance: "nas" } });
  const cam = hcCamera(hass, { camera: "camera.jardin", controls_from: "camera.sejour", ptz: "frigate" }, 0, fc);
  assert.equal(cam.privacy, "switch.sejour_privacy_mode");
  assert.equal(cam.ptz.service, "frigate");
  assert.equal(cam.ptz.left, "camera.jardin");
  assert.equal(cam.player, "frigate");
  assert.equal(cam.sdStream, "jardin_low");
  assert.equal(cam.frigate.instance, "nas");
  assert.equal(hcCamera(hass, { camera: "camera.salon", ptz: false }, 0).ptz, null);
  assert.equal(hcCamera(hass, { camera: "camera.salon", controls_from: false }, 0).privacy, null);
  const ha = hcCamera(hass, { camera: "camera.salon", player: "home_assistant" }, 0);
  assert.equal(ha.sdStream, null);
  // Not Frigate: no Frigate source, ptz: frigate gives no arrows
  const tapo = hcCamera(hass, { camera: "camera.sejour", ptz: "frigate" }, 0);
  assert.equal(tapo.frigate, null);
  assert.equal(tapo.ptz, null);
});

test("the player source: Frigate's sub-stream in SD (auto), every stream with player: frigate, none otherwise", () => {
  const hass = home();
  const card = new HomeCameraCard();
  card._config = {};
  const auto = hcCamera(hass, "camera.salon", 0);
  assert.equal(card._frigateSource(auto, true), null);
  const sd = card._frigateSource(auto, false);
  assert.equal(sd.stream, "salon_sub");
  assert.equal(sd.path, "/api/frigate/frigate/webrtc/api/ws");
  const always = hcCamera(hass, { camera: "camera.salon", player: "frigate" }, 0);
  assert.equal(card._frigateSource(always, true).stream, "salon");
  assert.equal(card._frigateSource(hcCamera(hass, "camera.sejour", 0), false), null);
});

test("Open in Frigate: the frigate.url option, else a Frigate app's panel, else no button", () => {
  const hass = home();
  const card = new HomeCameraCard();
  card._hass = hass;
  card._config = {};
  const cam = hcCamera(hass, "camera.salon", 0);
  assert.equal(card._frigateUrl(cam), null);
  hass.panels = { lovelace: {}, ccab4aaf_frigate: {}, "ccab4aaf_frigate-proxy": {} };
  assert.equal(card._frigateUrl(cam), "/ccab4aaf_frigate-proxy");
  card._config = { frigate: { url: "https://frigate.example.com" } };
  assert.equal(card._frigateUrl(cam), "https://frigate.example.com");
  card._config = { frigate: { open_in_frigate: false } };
  assert.equal(card._frigateUrl(cam), null);
  assert.equal(card._frigateUrl(hcCamera(hass, "camera.sejour", 0)), null);
});

test("the editor keeps only the frigate options that differ from their defaults", () => {
  const editor = new HomeCameraCardEditor();
  editor._config = {};
  let sent;
  editor.dispatchEvent = (ev) => {
    sent = ev.detail.config;
  };
  editor._render = () => {};
  editor._valueChanged({ stopPropagation() {}, detail: { value: { frigate: { ...hcFrigateConf({}), player: "frigate" } } } });
  assert.deepEqual(JSON.parse(JSON.stringify(sent.frigate)), { player: "frigate" });
  editor._valueChanged({ stopPropagation() {}, detail: { value: { frigate: hcFrigateConf({}) } } });
  assert.equal(sent.frigate, undefined);
});

test("while Frigate is unavailable, its native camera plays in its place, under the same name", () => {
  const hass = {
    entities: {
      "camera.door": { entity_id: "camera.door", platform: "frigate", area_id: "hall" },
      "camera.tapo": { entity_id: "camera.tapo", platform: "tapo_cameras", area_id: "hall" },
    },
    devices: {},
    states: {
      "camera.door": { state: "unavailable", attributes: { friendly_name: "Door" } },
      "camera.tapo": { state: "idle", attributes: { friendly_name: "Tapo" } },
    },
  };
  const fc = hcFrigateConf({ frigate: { player: "frigate" } });
  const read = () => {
    const c = hcCamera(hass, { camera: "camera.door", sd: "camera.door_sd" }, 0, fc);
    return [c.key, c.name, c.camera, c.sd, c.down, c.player, c.sdStream];
  };
  assert.deepEqual(read(), ["door", "Door", "camera.tapo", null, true, "home_assistant", null]);
  hass.states["camera.tapo"].state = "unavailable";
  assert.deepEqual(read().slice(2, 5), ["camera.door", "camera.door_sd", true], "neither: Frigate's, said unavailable");
  hass.states["camera.tapo"].state = "idle";
  hass.states["camera.door"].state = "streaming";
  assert.deepEqual(read().slice(2, 6), ["camera.door", "camera.door_sd", false, "frigate"]);
});

test("Frigate unavailable: its native camera is found all the same, its sensors watch, and a stream is not played twice", () => {
  const entity = (id, platform, name, extra = {}) => ({ entity_id: id, platform, name, area_id: "hall", ...extra });
  const home = (state) => ({
    devices: {},
    entities: {
      "camera.gate": entity("camera.gate", "frigate", "Gate"),
      "camera.tapo": entity("camera.tapo", "tapo_cameras", "Tapo hall", { device_id: "t" }),
      "binary_sensor.tapo_motion": entity("binary_sensor.tapo_motion", "tapo_cameras", null, { device_id: "t" }),
      "camera.other": entity("camera.other", "reolink", "Other"),
    },
    states: {
      "camera.gate": { state, attributes: state === "unavailable" ? {} : { camera_name: "tapo_hall", client_id: "frigate" } },
      "camera.tapo": { state: "idle", attributes: {} },
      "camera.other": { state: "idle", attributes: {} },
      "binary_sensor.tapo_motion": { state: "on", attributes: { device_class: "motion" } },
      "binary_sensor.gate_motion": { state, attributes: { device_class: "motion" } },
    },
  });
  const read = (hass, cam = "camera.gate", listed) => hcCamera(hass, cam, 0, undefined, listed);
  // Opened while Frigate is down, nothing to tell by: not said missing for good, found once it is back
  const hass = home("unavailable");
  assert.equal(read(hass).camera, "camera.gate");
  hass.states = home("streaming").states;
  assert.deepEqual([read(hass).camera, read(hass).native], ["camera.gate", "camera.tapo"]);
  // Down again, another registry: the pair is remembered
  const down = home("unavailable");
  assert.equal(read(down).camera, "camera.tapo");
  // The motion sensor given (the panel's) went with Frigate
  const given = { camera: "camera.gate", motion: ["binary_sensor.gate_motion"] };
  assert.deepEqual([...read(down, given).motion], ["binary_sensor.tapo_motion"]);
  assert.deepEqual([...read(down, { ...given, motion: false }).motion], []);
  assert.deepEqual([...read(home("streaming"), given).motion], ["binary_sensor.gate_motion"]);
  // Its native camera is shown beside it
  const both = read(down, "camera.gate", new Set(["camera.gate", "camera.tapo"]));
  assert.deepEqual([both.camera, both.down], ["camera.gate", true]);
  const card = new HomeCameraCard();
  card._hass = down;
  card._config = { cameras: ["camera.gate", { camera: "camera.tapo" }] };
  assert.deepEqual([...card._cameras()].map((cam) => cam.camera), ["camera.gate", "camera.tapo"]);
});
