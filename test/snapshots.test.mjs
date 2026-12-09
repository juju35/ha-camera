import assert from "node:assert/strict";
import { test } from "node:test";
import { loadCard } from "./load.mjs";

const { hcSnapshots, hcSnapTime, hcCaptureAction, hcAgo, hcCamera } = loadCard("home-camera-card.js", [
  "hcSnapshots",
  "hcSnapTime",
  "hcCaptureAction",
  "hcAgo",
  "hcCamera",
]);
const plain = (v) => JSON.parse(JSON.stringify(v));

test("snapshot: an entity or a list, its source named or guessed, anything else dropped", () => {
  assert.deepEqual(plain(hcSnapshots("image.gate_last_motion")), [{ entity: "image.gate_last_motion", source: "motion" }]);
  assert.deepEqual(
    plain(hcSnapshots(["image.gate_capture", { entity: "image.gate_pic", source: "motion" }, "camera.gate", "sensor.x", 3, null])),
    [
      { entity: "image.gate_capture", source: "manual" },
      { entity: "image.gate_pic", source: "motion" },
      { entity: "camera.gate", source: null },
    ],
  );
  assert.deepEqual(plain(hcSnapshots(undefined)), []);
});

test("snapshot time: an image entity's state, never a camera's nor an unknown one", () => {
  assert.equal(hcSnapTime({ entity_id: "image.a", state: "2026-12-09T10:00:00+00:00" }), Date.parse("2026-12-09T10:00:00Z"));
  assert.equal(hcSnapTime({ entity_id: "image.a", state: "unknown" }), null);
  assert.equal(hcSnapTime({ entity_id: "camera.a", state: "idle" }), null);
  assert.equal(hcSnapTime(undefined), null);
});

test("capture action: action or service, data and target kept; anything else refused", () => {
  assert.deepEqual(plain(hcCaptureAction({ action: "ezviz_cloud.capture_picture", data: { serial: "X" } })), {
    action: "ezviz_cloud.capture_picture",
    data: { serial: "X" },
    target: null,
  });
  assert.equal(hcCaptureAction({ service: "button.press", target: { entity_id: "button.a" } }).action, "button.press");
  assert.equal(hcCaptureAction({ action: "not a service" }), null);
  assert.equal(hcCaptureAction(undefined), null);
});

test("age: now under a minute, then minutes, hours, days", () => {
  assert.equal(hcAgo("en", 20_000, "now"), "now");
  assert.match(hcAgo("en", 4 * 60_000, "now"), /^4 min/);
  assert.match(hcAgo("en", 3 * 3_600_000, "now"), /^3 hr/);
  assert.match(hcAgo("en", 3 * 86_400_000, "now"), /^3 days?/);
});

test("a camera carries its snapshot pictures and capture action", () => {
  const hass = { states: { "camera.gate": { entity_id: "camera.gate", state: "idle", attributes: {} } }, entities: {} };
  const cam = hcCamera(hass, { camera: "camera.gate", snapshot: ["image.gate_last_motion"], capture_action: { action: "ezviz_cloud.capture_picture" } }, 0);
  assert.deepEqual(plain(cam.snapshot), [{ entity: "image.gate_last_motion", source: "motion" }]);
  assert.equal(cam.capture.action, "ezviz_cloud.capture_picture");
  const bare = hcCamera(hass, "camera.gate", 0);
  assert.deepEqual(plain(bare.snapshot), []);
  assert.equal(bare.capture, null);
});

test("the snapshot options are offered by the mini card's editor only, not the full card's nor the panel's", () => {
  const { customElements } = loadCard("home-camera-card.js", ["HcI18n"]);
  const flat = (schema) => schema.flatMap((f) => (f.type === "grid" ? f.schema : [f]));
  const cameraFields = (editor) => Object.keys(flat(editor._schema()).find((f) => f.name === "cameras")?.selector.object.fields || {});
  const mini = new (customElements.get("home-camera-mini-card-editor"))();
  mini._config = { cameras: [] };
  assert.ok(cameraFields(mini).includes("snapshot"));
  assert.ok(flat(mini._schema()).some((f) => f.name === "snapshot_interval"));
  const full = new (customElements.get("home-camera-card-editor"))();
  full._config = { cameras: [] };
  assert.ok(!cameraFields(full).includes("snapshot"));
  assert.ok(!flat(full._schema()).some((f) => f.name === "snapshot_interval"));
  const panel = new (customElements.get("home-camera-card-editor"))();
  panel.section = "camera";
  panel._config = { cameras: [] };
  const names = flat(panel._schema()).map((f) => f.name);
  assert.ok(names.includes("sd") && !names.includes("snapshot"));
});
