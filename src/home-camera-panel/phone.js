// ── Phones: the header ──
// Home Assistant keeps a panel clear of the screen's edges (the status bar, a camera or a status capsule at the side) by
// padding around it. The header, the tabs and the folded bar are drawn up to the edges all the same, their content
// staying clear: the padding is measured on the element around the panel and handed to the styles as `--ph-t`, `--ph-r`
// and `--ph-l` (0 where there is none). With `phone_header: tall`, a panel under 600 px gets a 118 px header, the scene
// under the title and the buttons (`ph-tall` on the panel).
export const homeCameraPanelPhone = (host, choice) => {
  const around = host.parentElement;
  const style = around && typeof getComputedStyle === "function" ? getComputedStyle(around) : null;
  const px = (side) => Math.max(0, Math.round(Number.parseFloat(style?.[`padding${side}`]) || 0));
  // Not laid out yet (its first render): the page's width, until the next measure
  const width = host.clientWidth || globalThis.innerWidth || 0;
  for (const [name, side] of [["t", "Top"], ["r", "Right"], ["l", "Left"]]) host.style?.setProperty?.(`--ph-${name}`, `${px(side)}px`);
  host.toggleAttribute?.("ph-tall", choice === "tall" && width > 0 && width < 600);
};

/** Keeps the header measured: when the panel comes in, when the window changes, and on `_phone()` after a new setting. */
export const homeCameraPanelPhoneWatch = (Panel, choice) => {
  const { connectedCallback, disconnectedCallback } = Panel.prototype;
  Panel.prototype._phone = function () {
    homeCameraPanelPhone(this, choice(this));
  };
  Panel.prototype.connectedCallback = function (...args) {
    this._onPhone ??= () => this._phone();
    globalThis.addEventListener?.("resize", this._onPhone);
    this._phone();
    return connectedCallback?.apply(this, args);
  };
  Panel.prototype.disconnectedCallback = function (...args) {
    globalThis.removeEventListener?.("resize", this._onPhone);
    return disconnectedCallback?.apply(this, args);
  };
};

export const HOME_CAMERA_PHONE_CSS = `
  .toolbar { margin:calc(-1 * var(--ph-t,0px)) calc(-1 * var(--ph-r,0px)) 0 calc(-1 * var(--ph-l,0px)); }
  /* A see-through border at the sides: the row's background runs under it, no tab does. */
  .tabs, .pf-fold { margin-inline:calc(-1 * var(--ph-l,0px)) calc(-1 * var(--ph-r,0px)); border-inline:0 solid transparent;
    border-left-width:var(--ph-l,0px); border-right-width:var(--ph-r,0px); }
  .pf-fold { padding-top:var(--ph-t,0px); }
  .toolbar { height:calc(90px + var(--ph-t,0px)); }
  .toolbar .bhead { top:var(--ph-t,0px); left:var(--ph-l,0px); }
  .toolbar .tacts { top:calc(var(--ph-t,0px) + 23px); right:calc(12px + var(--ph-r,0px)); }
  @media (max-width:600px) { .toolbar .bhead { right:calc(var(--tb-acts, 150px) + var(--ph-r,0px)); container:hcp-head / inline-size; }
    .toolbar .stpill { box-sizing:border-box; max-width:100%; overflow:hidden; } .toolbar .stpill .sdot { flex:none; } }
  /* A status capsule takes the side: the title keeps the place of the round picture */
  @container hcp-head (max-width:190px) { .toolbar .bicon { display:none; } }
  :host([ph-tall]) .toolbar { height:calc(118px + var(--ph-t,0px)); }
  :host([ph-tall]) .toolbar .bhead { bottom:48px; }
  :host([ph-tall]) .toolbar .tacts { top:calc(var(--ph-t,0px) + 18px); }
  :host([ph-tall]) .toolbar .hc-scene { display:block; --hc-w:180px; right:calc(var(--ph-r,0px) - 12px); height:58px; }
  :host([bare]) .toolbar { height:44px; margin:0; }
`;
