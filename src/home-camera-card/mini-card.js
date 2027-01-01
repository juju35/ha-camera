/**
 * Compact card: the header with its status, and a snapshot of each camera (no stream). Its detail button
 * (top right, `zoom: false` removes it) or a tap on a snapshot switches it to the full card and back; a
 * click outside the card brings the compact view back.
 */
import { hcEsc } from "./i18n-helpers.js";
import { HomeCameraCard } from "./card.js";
import { hcInDialog } from "./mini-helpers.js";
import { HcPlayerPopup } from "./player-popup.js";

export class HomeCameraMiniCard extends HcPlayerPopup(HomeCameraCard) {
  constructor() {
    super();
    this._zoomed = false;
    this._onOutside = (ev) => {
      if (ev.composedPath().includes(this) || hcInDialog(ev)) return;
      // A click outside the card: its live player closes, the full card folds back
      this._closePlayer();
      if (this._zoomed) this._setZoom(false);
    };
  }

  static getConfigElement() {
    return document.createElement('home-camera-mini-card-editor');
  }

  setConfig(config) {
    // The host attribute behind the mini card's styles (its size container); never set in the constructor.
    this.setAttribute?.('mini', '');
    this._closePlayer();
    super.setConfig(config);
  }

  set hass(hass) {
    super.hass = hass;
    this._popSync();
  }

  // Every redraw (HD / SD switched on this page or another one, a camera made private…): the live player follows
  _update() {
    super._update();
    this._popSync();
  }

  connectedCallback() {
    super.connectedCallback();
    document.addEventListener('click', this._onOutside, true);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('click', this._onOutside, true);
    // Left the page (another view, a conditional card hidden): back to the compact view, its live player closed.
    this._closePlayer();
    this._zoomed = false;
  }

  getCardSize() {
    return this._zoomed ? super.getCardSize() : 3;
  }

  getGridOptions() {
    return this._zoomed ? super.getGridOptions() : { columns: 6, min_columns: 6, rows: 'auto' };
  }

  _compact() {
    return !this._zoomed;
  }

  // The card off screen or the page hidden: the snapshots stop, and so does the live player
  _syncLive() {
    super._syncLive();
    this._popSync();
  }

  _onKey(ev) {
    if (ev.key === 'Escape' && this._pop) {
      this._closePlayer(true);
      return;
    }
    super._onKey(ev);
  }

  _setZoom(zoomed) {
    this._closePlayer();
    this._zoomed = zoomed;
    if (!zoomed) this._recOpen = false;
    this._update();
    this._syncLive();
  }

  _zoomButton() {
    if (this._config?.zoom === false) return '';
    const label = this._t(this._zoomed ? 'zoom_out' : 'zoom_in');
    return (
      `<span class="zoom" data-action="zoom" role="button" tabindex="0" title="${hcEsc(label)}" aria-label="${hcEsc(label)}">` +
      `<ha-icon icon="${this._zoomed ? 'mdi:arrow-collapse' : 'mdi:arrow-expand'}"></ha-icon></span>`
    );
  }

  _onClick(ev) {
    // The live player's own buttons (and any click inside it): nothing else happens under it
    if (this._popClick(ev.composedPath())) {
      ev.stopPropagation?.();
      return;
    }
    // The capture button of a thumbnail (#127): takes a picture, without opening anything
    const cap = ev.composedPath().find((n) => n.dataset?.action === 'capture');
    if (cap) {
      ev.stopPropagation?.();
      this._capture(cap.dataset.key);
      return;
    }
    const target = ev.composedPath().find((n) => n.dataset?.action === 'zoom');
    if (!target) {
      super._onClick(ev);
      return;
    }
    ev.stopPropagation?.();
    // `tap: snapshot` (#193): a thumbnail's picture is enlarged, whatever the detail button; a private camera keeps its
    // picture to itself. No stream starts, not even that of the full card.
    if (this._config.tap === 'snapshot' && target.dataset.key) {
      if (target.classList.contains('hidden')) this._moreInfo(target.dataset.entity);
      else this._openPicture(target.dataset.key);
      return;
    }
    // Without the detail button, a live snapshot opens the card's own live player (#127); a hidden or offline one,
    // its camera's dialog.
    if (this._config.zoom === false) {
      if (target.classList?.contains('live') && target.dataset.key) this._openPlayer(target.dataset.key);
      else if (target.dataset.entity) this._moreInfo(target.dataset.entity);
      return;
    }
    this._setZoom(!this._zoomed);
    // Keyboard use (Enter / Space: no click count) keeps the focus on the button, without scrolling the page.
    if (!ev.detail) this.shadowRoot.querySelector('.zoom')?.focus({ preventScroll: true });
  }
}

// The Cameras panel's video wall: the card's camera grid drawn bare, in a plain element (no <ha-card>, no header).
// An element of the panel's own, like hc-camera-stream: not a dashboard card (not listed in the card picker).
