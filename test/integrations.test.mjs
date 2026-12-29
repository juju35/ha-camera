import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCard } from "./load.mjs";

const { hcStreamRank, hcCamera, hcHidden, hcSoundKind, hcLightKind, hcPairLenses, hcStorage, hcRecSources } = loadCard("home-camera-card.js", ["hcStreamRank", "hcCamera", "hcHidden", "hcSoundKind", "hcLightKind", "hcPairLenses", "hcStorage", "hcRecSources"]);
const plain = (v) => JSON.parse(JSON.stringify(v));

test("stream cameras ranked from their entity id, as the server's discovery does", () => {
  assert.equal(hcStreamRank("camera.garden_clear"), 3);
  assert.equal(hcStreamRank("camera.garden_balanced"), 2);
  assert.equal(hcStreamRank("camera.garden_fluent"), 1);
  assert.equal(hcStreamRank("camera.door_high_resolution_channel"), 3);
  assert.equal(hcStreamRank("camera.attic_profile_000"), 3);
  assert.equal(hcStreamRank("camera.attic_profile_1"), 2);
  assert.equal(hcStreamRank("camera.salon"), null);
});

const reolink = () => {
  const ent = (id) => ({ entity_id: id, device_id: "r", platform: "reolink" });
  const ids = [
    "camera.garden_clear",
    "camera.garden_fluent",
    "camera.garden_snapshots_fluent",
    "switch.garden_privacy_mode",
    "button.garden_ptz_left",
    "button.garden_ptz_right",
    "button.garden_ptz_stop",
    "select.garden_ptz_preset",
  ];
  return {
    entities: Object.fromEntries(ids.map((id) => [id, ent(id)])),
    states: Object.fromEntries(ids.map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
};

test("Reolink: Clear plays HD and Fluent SD, PTZ buttons with their stop, the preset select and the privacy switch", () => {
  const cam = hcCamera(reolink(), "camera.garden_clear", 0);
  assert.equal(cam.sd, "camera.garden_fluent");
  assert.equal(cam.privacy, "switch.garden_privacy_mode");
  assert.deepEqual(plain(cam.ptz), { left: "button.garden_ptz_left", right: "button.garden_ptz_right", stop: "button.garden_ptz_stop" });
  assert.equal(cam.preset, "select.garden_ptz_preset");
  // The lighter stream itself has no SD
  assert.equal(hcCamera(reolink(), "camera.garden_fluent", 0).sd, null);
});

test("Tapo: Cameras Control: its move_to_preset select lists the saved positions with the arrows", () => {
  const ids = ["camera.salon_hd_stream", "camera.salon_sd_stream", "button.salon_move_left", "button.salon_move_right", "select.salon_move_to_preset"];
  const hass = {
    entities: Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: "t", platform: "tapo_control" }])),
    states: Object.fromEntries(ids.map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
  assert.equal(hcCamera(hass, "camera.salon_hd_stream", 0).preset, "select.salon_move_to_preset");
  assert.equal(hcCamera(hass, { camera: "camera.salon_hd_stream", preset: false }, 0).preset, null);
});

test("a camera that can be turned off is its own privacy control, hidden while off; ONVIF moves with onvif.ptz", () => {
  const hass = {
    entities: { "camera.porch": { entity_id: "camera.porch", platform: "aarlo" } },
    states: { "camera.porch": { state: "off", attributes: { supported_features: 3 } } },
  };
  const cam = hcCamera(hass, "camera.porch", 0);
  assert.equal(cam.privacy, "camera.porch");
  assert.equal(hcHidden(hass, cam), true);
  hass.states["camera.porch"].state = "idle";
  assert.equal(hcHidden(hass, cam), false);
  const onvif = hcCamera(hass, { camera: "camera.porch", ptz: "onvif", privacy: false }, 0);
  assert.equal(onvif.ptz.service, "onvif");
  assert.equal(onvif.ptz.up, "camera.porch");
  assert.equal(onvif.privacy, null);
});

test("an NVR's channels whose names hold stream words are not taken for streams of one camera", () => {
  const ids = ["camera.nvr_main_gate", "camera.nvr_back_low_wall"];
  const hass = {
    entities: Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: "nvr" }])),
    states: Object.fromEntries(ids.map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
  assert.equal(hcCamera(hass, "camera.nvr_main_gate", 0).sd, null);
});

// A Tapo C840 (Tapo Cameras, ha-tapo): entity ids in the user's language, translation keys in the registry
const babyCamera = () => {
  const reg = {
    "camera.chambre": { translation_key: null },
    "binary_sensor.chambre_mouvement": { translation_key: "motion" },
    "binary_sensor.chambre_pleurs": { translation_key: "baby_cry" },
    "light.chambre_veilleuse": { translation_key: "night_light" },
    "switch.chambre_confidentialite": { translation_key: "privacy_mode" },
  };
  return {
    entities: Object.fromEntries(Object.entries(reg).map(([id, e]) => [id, { entity_id: id, device_id: "c840", platform: "tapo_cameras", ...e }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "off", attributes: { supported_features: 2 } }])),
  };
};

test("Tapo C840: its crying sensor and its night light are found on its device by translation key", () => {
  const hass = babyCamera();
  const cam = hcCamera(hass, "camera.chambre", 0);
  assert.deepEqual(plain(cam.sound), ["binary_sensor.chambre_pleurs"]);
  assert.deepEqual(plain(cam.motion), ["binary_sensor.chambre_mouvement"]);
  assert.equal(cam.light, "light.chambre_veilleuse");
  assert.equal(hcSoundKind(hass, "binary_sensor.chambre_pleurs"), "baby_cry");
  assert.equal(hcLightKind(hass, "light.chambre_veilleuse"), "night_light");
  // The config wins, false drops them
  const off = hcCamera(hass, { camera: "camera.chambre", sound: false, light: false }, 0);
  assert.deepEqual(plain(off.sound), []);
  assert.equal(off.light, null);
  const own = hcCamera(hass, { camera: "camera.chambre", sound: "binary_sensor.x", light: "light.y" }, 0);
  assert.deepEqual(plain(own.sound), ["binary_sensor.x"]);
  assert.equal(own.light, "light.y");
});

test("sound sensors without a known translation key are found by their sound device class", () => {
  const hass = babyCamera();
  delete hass.entities["binary_sensor.chambre_pleurs"].translation_key;
  hass.states["binary_sensor.chambre_pleurs"].attributes.device_class = "sound";
  delete hass.entities["light.chambre_veilleuse"];
  const cam = hcCamera(hass, "camera.chambre", 0);
  assert.deepEqual(plain(cam.sound), ["binary_sensor.chambre_pleurs"]);
  assert.equal(cam.light, null);
  assert.equal(hcSoundKind(hass, "binary_sensor.chambre_pleurs"), "sound");
});

test("Tapo C225: its preset select, alarm and auto-tracking switch are found on its device by translation key", () => {
  const reg = {
    "camera.salon": null,
    "select.salon_position_predefinie": "preset",
    "siren.salon_sirene": "siren",
    "switch.salon_suivi_automatique": "auto_track",
    "binary_sensor.salon_aboiement": "bark",
  };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, key]) => [id, { entity_id: id, device_id: "c225", platform: "tapo_cameras", translation_key: key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "off", attributes: { supported_features: 2 } }])),
  };
  const cam = hcCamera(hass, "camera.salon", 0);
  assert.equal(cam.preset, "select.salon_position_predefinie");
  assert.equal(cam.siren, "siren.salon_sirene");
  assert.equal(cam.track, "switch.salon_suivi_automatique");
  assert.deepEqual(plain(cam.sound), ["binary_sensor.salon_aboiement"]);
  assert.equal(hcSoundKind(hass, "binary_sensor.salon_aboiement"), "bark");
  // Any other select whose id ends in _preset is not taken for the preset list
  hass.entities["select.salon_position_predefinie"].translation_key = "day_night_preset";
  hass.entities["select.salon_night_preset"] = { entity_id: "select.salon_night_preset", device_id: "c225", translation_key: "night_mode" };
  assert.equal(hcCamera(hass, "camera.salon", 0).preset, null);
  // A light of the config's own is a plain lamp
  assert.equal(hcLightKind(hass, "light.desk"), "lamp");
  const none = hcCamera(hass, { camera: "camera.salon", siren: false, track: false }, 0);
  assert.equal(none.siren, null);
  assert.equal(none.track, null);
});

test("optical zoom: the number that tells the zoom first, else the zoom buttons with their stop, never a digital zoom", () => {
  const with_ = (...ids) => {
    const hass = reolink();
    for (const id of ids) {
      hass.entities[id] = { entity_id: id, device_id: "r" };
      hass.states[id] = { state: "0", attributes: {} };
    }
    return hass;
  };
  const buttons = ["button.garden_ptz_zoom_in", "button.garden_ptz_zoom_out"];
  const lens = (hass, conf = {}) => plain(hcCamera(hass, { camera: "camera.garden_clear", ...conf }, 0).lens);
  assert.equal(lens(reolink()), null);
  assert.deepEqual(lens(with_(...buttons)), { in: buttons[0], out: buttons[1], stop: "button.garden_ptz_stop" });
  assert.equal(lens(with_(buttons[0])), null);
  assert.deepEqual(lens(with_(...buttons, "number.garden_zoom")), { level: "number.garden_zoom" });
  assert.deepEqual(lens(with_("number.garden_zoom_level")), { level: "number.garden_zoom_level" });
  assert.equal(lens(with_("number.garden_digital_zoom")), null);
  assert.deepEqual(lens(with_("number.garden_digital_zoom", "number.garden_zoom")), { level: "number.garden_zoom" });
  // A device whose own name says digital
  assert.deepEqual(lens(with_("number.digital_gate_zoom")), { level: "number.digital_gate_zoom" });
  // A prefix takes the stop of the buttons' own device
  assert.equal(lens(with_(...buttons), { optical_zoom: "button.garden_ptz_zoom" }).stop, "button.garden_ptz_stop");
  // Named in the user's language: found by the translation key
  const fr = with_("button.garden_zoom_avant", "button.garden_zoom_arriere");
  fr.entities["button.garden_zoom_avant"].translation_key = "ptz_zoom_in";
  fr.entities["button.garden_zoom_arriere"].translation_key = "ptz_zoom_out";
  assert.equal(lens(fr).in, "button.garden_zoom_avant");
  // ptz: false leaves the zoom out too, unless it is set; optical_zoom: false drops it alone
  const all = with_("number.garden_zoom");
  assert.equal(lens(all, { ptz: false }), null);
  assert.deepEqual(lens(all, { ptz: false, optical_zoom: "number.garden_zoom" }), { level: "number.garden_zoom" });
  assert.equal(lens(all, { optical_zoom: false }), null);
  assert.deepEqual(lens(all, { optical_zoom: "onvif" }), { service: "onvif", entity: "camera.garden_clear" });
  assert.deepEqual(lens(all, { optical_zoom: "button.g_zoom" }), { in: "button.g_zoom_in", out: "button.g_zoom_out" });
  // Not a Frigate camera
  assert.equal(lens(all, { optical_zoom: "frigate" }), null);
});

test("lenses of one device told apart by their ids: each with its own SD stream", () => {
  const ids = ["clear", "fluent"].flatMap((s) => [0, 1].map((n) => `camera.gate_${s}_lens_${n}`));
  const hass = {
    entities: Object.fromEntries(ids.map((id) => [id, { entity_id: id, device_id: "gate", platform: "reolink" }])),
    states: Object.fromEntries(ids.map((id) => [id, { entity_id: id, state: "idle", attributes: { supported_features: 2 } }])),
  };
  assert.equal(hcCamera(hass, "camera.gate_clear_lens_1", 0).sd, "camera.gate_fluent_lens_1");
  const [cam, ...others] = hcPairLenses(hass, [hcCamera(hass, "camera.gate_clear_lens_1", 0), hcCamera(hass, "camera.gate_clear_lens_0", 1)]);
  assert.equal(others.length, 0);
  assert.deepEqual(plain(cam.lenses.map((c) => c.camera)), ["camera.gate_clear_lens_0", "camera.gate_clear_lens_1"]);
});

test("Reolink FR (E1 Zoom): streams, auto_tracking, cry and controls found by translation key", () => {
  const reg = {
    "camera.salon_net": "main",
    "camera.salon_fluide": "sub",
    "camera.salon_equilibre": "ext",
    "camera.salon_instantanes_net": "snapshots_main",
    "switch.salon_suivi_automatique": "auto_tracking",
    "binary_sensor.salon_pleurs_de_bebe": "cry",
    "switch.salon_notifications_push": "push_notifications",
    "switch.salon_mode_prive": "privacy_mode",
    "number.salon_zoom": "zoom",
    "siren.salon_sirene": "siren",
    "select.salon_pre_reglage_ptz": "ptz_preset",
    "button.salon_ptz_gauche": "ptz_left",
    "button.salon_ptz_droit": "ptz_right",
    "button.salon_ptz_haut": "ptz_up",
    "button.salon_ptz_bas": "ptz_down",
    "button.salon_arret_ptz": "ptz_stop",
  };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, key]) => [id, { entity_id: id, device_id: "salon", platform: "reolink", translation_key: key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
  const cam = hcCamera(hass, "camera.salon_net", 0);
  assert.equal(cam.sd, "camera.salon_fluide");
  assert.equal(cam.track, "switch.salon_suivi_automatique");
  assert.deepEqual(plain(cam.sound), ["binary_sensor.salon_pleurs_de_bebe"]);
  assert.equal(hcSoundKind(hass, "binary_sensor.salon_pleurs_de_bebe"), "baby_cry");
  // The switch of the Reolink app's own alerts: a bell only when `notify` names it
  assert.equal(cam.notify, null);
  assert.equal(hcCamera(hass, { camera: "camera.salon_net", notify: "switch.salon_notifications_push" }, 0).notify, "switch.salon_notifications_push");
  assert.equal(cam.privacy, "switch.salon_mode_prive");
  assert.deepEqual(plain(cam.lens), { level: "number.salon_zoom" });
  assert.equal(cam.siren, "siren.salon_sirene");
  assert.equal(cam.preset, "select.salon_pre_reglage_ptz");
  assert.deepEqual(plain(cam.ptz), {
    left: "button.salon_ptz_gauche",
    right: "button.salon_ptz_droit",
    up: "button.salon_ptz_haut",
    down: "button.salon_ptz_bas",
    stop: "button.salon_arret_ptz",
  });
  // entity_id containing _ext without translation_key is not ranked as balanced
  assert.equal(hcStreamRank("camera.jardin_ext"), null);
  assert.equal(hcStreamRank("camera.salon_equilibre", "ext"), 2);
});

test("Reolink FR (TrackFlex): dual-lens paired by translation key with per-lens SD and shared controls", () => {
  const reg = {
    "camera.jardin_net": "main_lens_0",
    "camera.jardin_fluide": "sub_lens_0",
    "camera.jardin_net_2": "main_lens_1",
    "camera.jardin_fluide_2": "sub_lens_1",
    "camera.jardin_instantanes_net": "snapshots_main_lens_0",
    "light.jardin_projecteur": "floodlight",
    "siren.jardin_sirene": "siren",
    "switch.jardin_suivi_automatique": "auto_tracking",
    "switch.jardin_notifications_push": "push_notifications",
  };
  const hass = {
    devices: { jardin: { name: "Jardin" } },
    entities: Object.fromEntries(Object.entries(reg).map(([id, key]) => [id, { entity_id: id, device_id: "jardin", platform: "reolink", translation_key: key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: { supported_features: 2 } }])),
  };
  const l0 = hcCamera(hass, "camera.jardin_net", 0);
  const l1 = hcCamera(hass, "camera.jardin_net_2", 1);
  assert.equal(l0.sd, "camera.jardin_fluide");
  assert.equal(l1.sd, "camera.jardin_fluide_2");
  // Both lenses listed: merged into one tile with lens 0 first
  const [paired, ...rest] = hcPairLenses(hass, [l1, l0]);
  assert.equal(rest.length, 0);
  assert.deepEqual(plain(paired.lenses.map((c) => c.camera)), ["camera.jardin_net", "camera.jardin_net_2"]);
  assert.equal(paired.light, "light.jardin_projecteur");
  assert.equal(paired.siren, "siren.jardin_sirene");
  assert.equal(paired.track, "switch.jardin_suivi_automatique");
  assert.equal(paired.notify, null);
  // Only one lens listed: the second lens is still discovered at the matching stream rank
  const [autoPaired] = hcPairLenses(hass, [l0]);
  assert.deepEqual(plain(autoPaired.lenses.map((c) => c.camera)), ["camera.jardin_net", "camera.jardin_net_2"]);
  assert.equal(autoPaired.lenses[1].sd, "camera.jardin_fluide_2");
});

test("two cameras of one device with the same translation keys: each keeps its own SD stream", () => {
  const reg = { "camera.gate_main": "main", "camera.gate_sub": "sub", "camera.yard_main": "main", "camera.yard_sub": "sub" };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, translation_key]) => [id, { entity_id: id, device_id: "nvr", translation_key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: {} }])),
  };
  assert.equal(hcCamera(hass, "camera.gate_main", 0).sd, "camera.gate_sub");
  assert.equal(hcCamera(hass, "camera.yard_main", 0).sd, "camera.yard_sub");
});

test("a translation key that names no stream, or a snapshot's, shared on the device: the streams are still paired", () => {
  const reg = { "camera.salon_net": "main", "camera.salon_fluide": "sub", "camera.salon_a": "snapshots_main", "camera.salon_b": "snapshots_main", "camera.salon_c": "camera", "camera.salon_d": "camera" };
  const hass = {
    entities: Object.fromEntries(Object.entries(reg).map(([id, translation_key]) => [id, { entity_id: id, device_id: "salon", translation_key }])),
    states: Object.fromEntries(Object.keys(reg).map((id) => [id, { state: "idle", attributes: {} }])),
  };
  assert.equal(hcCamera(hass, "camera.salon_net", 0).sd, "camera.salon_fluide");
});

test("Reolink storage discovery passes sensor to hcRecSources", () => {
  const ent = (id, key) => ({ entity_id: id, device_id: "d", platform: "reolink", translation_key: key });
  const hass = {
    devices: { d: { name: "Door", primary_config_entry: "e1" } },
    entities: {
      "camera.door": ent("camera.door", "main"),
      "sensor.door_sd_storage": ent("sensor.door_sd_storage", "sd_storage"),
    },
    states: {
      "camera.door": { entity_id: "camera.door", state: "idle", attributes: {} },
      "sensor.door_sd_storage": { entity_id: "sensor.door_sd_storage", state: "78", attributes: { unit_of_measurement: "%" } },
    },
  };
  const cam = hcCamera(hass, "camera.door", 0);
  assert.equal(hcStorage(hass, {}, "camera.door"), "sensor.door_sd_storage");
  assert.equal(hcStorage(hass, { storage: false }, "camera.door"), null);
  assert.equal(cam.storage, "sensor.door_sd_storage");
  const [src] = hcRecSources(hass, [{ key: "door", name: "Door", storage: cam.storage, recordings: { path: "media-source://reolink/RES|e1|0|sub" } }], () => {});
  assert.equal(src.storage, "sensor.door_sd_storage");
});
