// The ha-* charter: no filled button. The panel's buttons are an outline on a see-through face, the block's main
// action outlined in the accent color; the buttons posed on a camera image keep their glass.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const panel = readFileSync(new URL("../src/home-camera-panel/panel.js", import.meta.url), "utf8");

test("charter: no filled button in the panel — an outline on a see-through face, at rest, main and danger", () => {
  for (const [, sel, body] of panel.matchAll(/([^{}]*(?:\.act|\.round)\b[^{}]*)\{([^}]*)\}/g)) {
    if (/:hover/.test(sel)) continue;
    const bg = body.match(/background(?:-color)?:\s*([^;]+)/);
    if (bg) assert.equal(bg[1].trim(), "transparent", `${sel.trim()} is filled: ${bg[1]}`);
  }
  const act = panel.match(/\.act \{ display:inline-flex;([^}]*)\}/)[1];
  assert.match(act, /border:1px solid color-mix\(in srgb, var\(--primary-text-color, #212121\) 18%, transparent\)/);
  assert.match(panel, /\.act:not\(\.quiet\) \{ border-color:color-mix\(in srgb, var\(--primary-color\) 60%, transparent\); color:color-mix\(in srgb, var\(--primary-color\) 40%/);
  assert.match(panel, /\.act\.danger \{ border-color:color-mix\(in srgb, var\(--error-color, #db4437\) 60%, transparent\)/);
});
