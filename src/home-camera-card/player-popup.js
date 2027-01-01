// ── The mini card's own live player (#127) ──────────────────────────────────
// A popup at the top of the card, over the thumbnails: the camera's name, its state (Connecting…, Live with the time
// watched, Unavailable), the stream, and its buttons (sound, fullscreen, details). Opened on demand from a thumbnail,
// it is the only stream the mini card holds: closed with ✕, Escape, a click outside the card, or when the card leaves
// the screen or the page is hidden — the stream stops then. A camera that does not answer within HC_CONNECT_MS is
// Unavailable, with a Retry button and no attempt of its own, so a camera on battery is not woken again and again.
import { hcWatchPlay } from "./play-watch.js";
import { hcEsc } from "./i18n-helpers.js";
import { HcTalk } from "./talk.js";
import { hcFindMedia } from "./card.js";

export const HC_CONNECT_MS = 20000;

// m:ss (h:mm:ss past an hour) of the time a stream has been watched
export function hcClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const hcPopButton = (action, icon, label, extra = '') =>
  `<span class="pbtn" data-action="${action}" role="button" tabindex="0" title="${hcEsc(label)}" aria-label="${hcEsc(label)}"${extra}><ha-icon icon="${icon}"></ha-icon></span>`;

// Mixed into the mini card: the popup's state lives in this._pop ({ key, entity, el, stream, state, since, timers }).
export const HcPlayerPopup = (Base) =>
  class extends Base {
    // ── `tap: snapshot` (#193) ──
    // The picture of a thumbnail, enlarged as it is there: the same address, already loaded, so neither the camera nor
    // Home Assistant is asked for another. Its source and age are told; See live opens the player, for this camera only.
    _openPicture(key) {
      const cam = this._thumbCams?.get(key);
      const shell = this._shellEl();
      if (!cam || !shell) return;
      this._closePlayer();
      const thumb = this.shadowRoot.querySelector(`.thumb[data-key="${CSS.escape(key)}"]`);
      const url = thumb?.classList.contains('failed') ? null : thumb?.querySelector('img')?.getAttribute('src');
      const el = document.createElement('div');
      el.className = 'pop still';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', cam.name);
      el.innerHTML =
        `<div class="phead"><span class="pname">${hcEsc(cam.name)}</span><span class="pstate"></span>${hcPopButton('pclose', 'mdi:close', this._t('close'))}</div>` +
        '<div class="pvid">' +
        (url
          ? `<img class="psnap" alt="${hcEsc(cam.name)}" src="${hcEsc(url)}">${document.fullscreenEnabled ? `<div class="ptools">${hcPopButton('pfull', 'mdi:fullscreen', this._t('fullscreen'))}</div>` : ''}`
          : `<div class="pover"><ha-icon icon="mdi:image-off-outline"></ha-icon><span>${hcEsc(this._t('unavailable'))}</span></div>`) +
        `</div><div class="pfoot"><span>${url ? hcEsc(this._t('still_note')) : ''}</span>` +
        '<span class="plive" data-action="plive" role="button" tabindex="0"></span></div>';
      shell.appendChild(el);
      this._pop = { key, cam, el, still: true, src: url ? this._snapSource(cam) : null };
      this._popAllowed();
      this._popAge();
      this._pop.tick = setInterval(() => this._popAge(), 30000);
      this._popShow();
    }

    // Its button: See live, or why it cannot be asked (`live_permission`, #200)
    _popAllowed() {
      const { el, cam } = this._pop;
      const on = this._allowed(cam);
      const b = el.querySelector('.plive');
      if (b._on === on) return;
      b._on = on;
      b.classList.toggle('deny', !on);
      b.setAttribute('aria-disabled', String(!on));
      b.innerHTML = `<ha-icon icon="${on ? 'mdi:play-circle-outline' : 'mdi:video-off-outline'}"></ha-icon>${hcEsc(this._t(on ? 'see_live' : 'live_denied'))}`;
    }

    // "Motion · 4 min", of the picture shown (a newer one that comes meanwhile does not replace it)
    _popAge() {
      const { el, src } = this._pop;
      const pill = el.querySelector('.pstate');
      pill.hidden = !src;
      if (!src) return;
      const { taken, tone, icon, text, source } = this._snapAge(src);
      const html = `<ha-icon icon="${icon}"></ha-icon><span>${hcEsc([source || (src.dated ? '' : this._t('snapshot')), text].filter(Boolean).join(' · '))}</span>`;
      pill.className = `pstate ${tone}`;
      pill.title = taken ? this._t('snap_taken', { t: taken }) : '';
      if (pill._html !== html) {
        pill._html = html;
        pill.innerHTML = html;
      }
    }

    // The card grows to hold the popup when it is shorter than it (one row of small thumbnails), and follows its
    // height when the card's width changes (a phone turned, the dashboard's columns)
    _popShow() {
      const { el } = this._pop;
      this._popFit();
      if (typeof ResizeObserver === 'function') {
        this._pop.resize = new ResizeObserver(() => this._popFit());
        this._pop.resize.observe(el);
      }
      // The focus moves into the popup (screen readers announce it), without ringing its close button
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    }

    // The stream it plays: the SD one in SD (a thumbnail's camera is often a battery one: the lighter, the better)
    _popEntity(cam) {
      return this._hd() || !cam.sd ? cam.camera : cam.sd;
    }

    _openPlayer(key) {
      const cam = this._thumbCams?.get(key);
      const shell = this._shellEl();
      if (!cam || !shell) return;
      // Not allowed now (`live_permission`): its picture, which says so, and no stream
      if (!this._allowed(cam)) {
        if (!this._pop?.still || this._pop.key !== key) this._openPicture(key);
        return;
      }
      this._closePlayer();
      const el = document.createElement('div');
      el.className = 'pop';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', cam.name);
      const btn = hcPopButton;
      const thumb = this.shadowRoot.querySelector(`.thumb[data-key="${CSS.escape(key)}"] img`)?.getAttribute('src');
      el.innerHTML =
        `<div class="phead"><span class="pname">${hcEsc(cam.name)}</span><span class="pstate"></span>` +
        `${btn('pclose', 'mdi:close', this._t('close'))}</div>` +
        `<div class="pvid">${thumb ? `<img class="ppost" alt="" src="${hcEsc(thumb)}">` : ''}<div class="pover"></div>` +
        `<div class="ptools">${this._bare?.has('talk') ? '' : btn('ptalk', 'mdi:microphone', this._t('hold_talk'), ' hidden')}${btn('psound', 'mdi:volume-off', this._t('sound_on'))}` +
        `${document.fullscreenEnabled ? btn('pfull', 'mdi:fullscreen', this._t('fullscreen')) : ''}` +
        `${btn('pdetails', 'mdi:information-outline', this._t('details'))}</div></div>`;
      const stream = document.createElement('hc-camera-stream');
      stream.muted = true;
      stream.fitMode = 'contain';
      el.querySelector('.pvid').prepend(stream);
      shell.appendChild(el);
      this._pop = { key, cam, entity: this._popEntity(cam), el, stream, state: '', since: 0, wait: null, tick: null, look: null, resize: null };
      const ptalk = () => el.querySelector('[data-action="ptalk"]');
      this._pop.talk = new HcTalk(stream, {
        button: ptalk,
        hear: () => {
          stream.muted = false;
          this._popSound();
        },
      });
      stream.addEventListener('hc-player', () => {
        if (ptalk()) ptalk().hidden = !stream.canTalk;
      });
      hcWatchPlay(stream, () => stream.media(), (on) => (on ? this._popLive() : this._popLost()));
      this._popConnect();
      this._popShow();
    }

    // (Again) asks the camera for its stream: Connecting… until its first frame, Unavailable past HC_CONNECT_MS
    _popConnect() {
      const pop = this._pop;
      if (!pop) return;
      clearTimeout(pop.wait);
      const st = this._hass?.states[pop.entity];
      if (!st || st.state === 'unavailable') {
        this._popOff();
        return;
      }
      if (pop.stream.constructor.elementProperties?.has?.('hass')) pop.stream.hass = this._hass;
      pop.stream.stateObj = undefined;
      pop.stream.stateObj = st;
      this._popState('connecting');
      pop.wait = setTimeout(() => this._popOff(), HC_CONNECT_MS);
      // Not every player says when its first frame is in (an MJPEG picture never does): a frame seen is Live too
      clearInterval(pop.look);
      pop.look = setInterval(() => {
        const video = hcFindMedia(pop.stream, 'video');
        const img = hcFindMedia(pop.stream, 'img');
        if ((video && video.readyState >= 2) || (img?.complete && img.naturalWidth > 0)) this._popLive();
      }, 500);
    }

    _popLive() {
      const pop = this._pop;
      if (!pop || pop.state === 'live' || pop.state === 'off') return;
      clearTimeout(pop.wait);
      clearInterval(pop.look);
      pop.since = Date.now();
      pop.tick = setInterval(() => this._popState('live'), 1000);
      this._popState('live');
    }

    // The stream dropped: Connecting… again while the player starts it over, Unavailable past HC_CONNECT_MS
    _popLost() {
      const pop = this._pop;
      if (pop?.state !== 'live') return;
      clearInterval(pop.tick);
      this._popState('connecting');
      pop.wait = setTimeout(() => this._popOff(), HC_CONNECT_MS);
    }

    // Unavailable: the stream stops, the last picture stays behind, and Retry asks again
    _popOff() {
      const pop = this._pop;
      if (!pop) return;
      clearTimeout(pop.wait);
      clearInterval(pop.tick);
      clearInterval(pop.look);
      pop.stream.stateObj = undefined;
      this._popState('off');
    }

    _popState(state) {
      const pop = this._pop;
      if (!pop) return;
      const changed = state !== pop.state;
      pop.state = state;
      pop.el.className = `pop ${state}`;
      const label =
        state === 'live'
          ? `${this._t('live')} · ${hcClock(Date.now() - pop.since)}`
          : state === 'connecting'
            ? this._t('connecting')
            : this._t('unavailable');
      const pill = pop.el.querySelector('.pstate');
      const icon = state === 'live' ? '<span class="rec"></span>' : state === 'connecting' ? '' : '<ha-icon icon="mdi:lan-disconnect"></ha-icon>';
      const html = `${icon}<span>${hcEsc(label)}</span>`;
      if (pill._html !== html) {
        pill._html = html;
        pill.innerHTML = html;
      }
      if (!changed) return;
      const over = pop.el.querySelector('.pover');
      over.innerHTML =
        state === 'connecting'
          ? `<span class="pspin"></span><span>${hcEsc(this._t('connecting'))}</span>`
          : state === 'off'
            ? `<ha-icon icon="mdi:lan-disconnect"></ha-icon><span>${hcEsc(this._t('unavailable'))}</span>` +
              `<span class="pretry" data-action="pretry" role="button" tabindex="0">${hcEsc(this._t('retry'))}</span>`
            : '';
      pop.el.setAttribute('aria-busy', String(state === 'connecting'));
    }

    _popFit() {
      const shell = this._shellEl();
      if (!shell) return;
      shell.style.minHeight = '';
      if (this._pop) shell.style.minHeight = `${this._pop.el.offsetHeight + 16}px`;
    }

    // `restore`: closed from the popup itself (✕, Escape), the focus goes back to the thumbnail that opened it
    _closePlayer(restore = false) {
      const pop = this._pop;
      if (!pop) return;
      this._pop = null;
      pop.talk?.stop();
      pop.resize?.disconnect();
      clearTimeout(pop.wait);
      clearInterval(pop.tick);
      clearInterval(pop.look);
      if (pop.stream) pop.stream.stateObj = undefined;
      if (document.fullscreenElement && pop.el.contains(document.fullscreenElement)) document.exitFullscreen?.().catch(() => {});
      pop.el.remove();
      this._popFit();
      if (restore) this.shadowRoot.querySelector(`.thumb[data-key="${CSS.escape(pop.key)}"]`)?.focus({ preventScroll: true });
    }

    _popSound() {
      const { el, stream } = this._pop;
      const b = el.querySelector('[data-action="psound"]');
      b.firstElementChild.setAttribute('icon', stream.muted ? 'mdi:volume-off' : 'mdi:volume-high');
      const label = this._t(stream.muted ? 'sound_on' : 'sound_off');
      b.title = label;
      b.setAttribute('aria-label', label);
    }

    // Its buttons; true when the click was the popup's
    _popClick(path) {
      if (!this._pop) return false;
      const b = path.find((n) => n.dataset?.action?.startsWith?.('p') && this._pop.el.contains(n));
      if (!b) return path.includes(this._pop.el);
      const action = b.dataset.action;
      if (action === 'pclose') this._closePlayer(true);
      else if (action === 'plive') this._openPlayer(this._pop.key);
      else if (action === 'pretry') this._popConnect();
      else if (action === 'pdetails') this._moreInfo(this._pop.cam.camera);
      else if (action === 'psound') {
        this._pop.stream.muted = !this._pop.stream.muted;
        this._popSound();
      } else if (action === 'pfull') {
        const vid = this._pop.el.querySelector('.pvid');
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        else vid.requestFullscreen?.().catch(() => {});
      }
      return true;
    }

    // Each update: the card off screen, the page hidden, or the camera made private (its privacy switch on, its plug
    // off: hidden like its thumbnail): closed, its stream stopped. The camera gone unavailable while watched:
    // Unavailable. HD / SD switched: the other stream, asked again.
    _popSync() {
      const pop = this._pop;
      if (!pop) return;
      const cam = this._hass && this._config ? this._cameras().find((c) => c.key === pop.key) : null;
      // A picture holds no stream to stop: it stays while the card is off screen, or the page hidden
      if ((this._paused() && !pop.still) || !this.isConnected || !cam || this._hidden(cam)) {
        this._closePlayer();
        return;
      }
      if (pop.still) {
        this._popAllowed();
        return;
      }
      // The live view no longer allowed: its player goes, and only a press brings it back
      if (!this._allowed(pop.cam)) {
        this._closePlayer();
        return;
      }
      const entity = this._popEntity(cam);
      if (entity !== pop.entity) {
        pop.entity = entity;
        pop.cam = cam;
        if (pop.state !== 'off') this._popConnect();
        return;
      }
      const st = this._hass?.states[pop.entity];
      if (pop.state !== 'off' && (!st || st.state === 'unavailable')) this._popOff();
      else if (pop.stream.constructor.elementProperties?.has?.('hass')) pop.stream.hass = this._hass;
    }
  };
