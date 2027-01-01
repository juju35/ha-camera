// ── home-camera-card ─────────────────────────────────────────────────────────
// A tile's player. Home Assistant's own (ha-camera-stream) starts HLS and WebRTC side by side and keeps the
// one that loads: two RTSP sessions per camera, while Tapo cameras and many others allow very few and drop
// one (go2rtc reconnecting, the image lagging, the player falling back to the slow HLS). A camera that
// offers WebRTC plays it alone here (ha-web-rtc-player: one session in go2rtc, under a second of latency);
// Home Assistant's player is the fallback, for the other cameras, the ones without a live stream (privacy
// mode: their still) and a WebRTC session that brings no video.
import { hcWatchPlay } from "./play-watch.js";
import { pickerDefine } from "./card-picker.js";
import { HC_DEFAULTS, HC_OVERLAY, HC_LENS_READ_MS, HC_LENS_SEND_MS, HC_LENS_WAIT_MS, HC_PENDING_MS, HC_PTZ_DIRS, HC_PTZ_HOLD_MS, HC_PTZ_ICONS, HC_PTZ_REPEAT_MS, HC_SNAPSHOT_MS, hcEsc, hcLang, hcMorph, hcT, hcTextWidth, hcWallColumns } from "./i18n-helpers.js";
import { HC_DETECT_ICONS, HC_LIGHT_ICONS, HC_SOUND_ICONS, hcDetectKind, hcDetectSub, hcHidden, hcLightKind, hcLoadStream, hcOwnControl, hcRatio, hcSoundKind } from "./entity-discovery.js";
import { HC_AGE_TICK_MS, HC_CAPTURE_WAIT_MS, hcAgo, hcSnapTime } from "./snapshot-helpers.js";
import { hcRecAllowed, hcRecSources } from "./recordings-source.js";
import { HC_FRIGATE_DEFAULTS, hcCamera, hcFrigateConf, hcFrigateSource } from "./frigate.js";
import { HcLensInset, hcEachLens, hcLensView, hcPairLenses, hcSwapLens } from "./dual-lens.js";
import { HC_EVENTS_LIMIT, HC_EVENTS_MS, HC_EVENT_GROUPS, HC_QUALITY_EVENT, HC_QUALITY_KEY, hcClipPath, hcDuration, hcFetchEvents, hcLabelGroup, hcLabelIcon, hcLabelName, hcLazyThumbs, hcScore, hcSigned, hcStartOfDay, hcThumbPath, hcWhen } from "./frigate-events.js";
import { HC_BANNER_STYLE, hcIsNight } from "./illustrated-header.js";
import { hcSceneKind } from "./scene-kind.js";
import { hcSceneSvg } from "./scenes.js";
import { HcTileIdle } from "./tile-idle.js";
import { HcTalk } from "./talk.js";
import { HC_DOUBLE_TAP_MS, HcTileZoom, hcKeepScroll } from "./tile-zoom.js";

export let hcUid = 0;

// The switch buttons of a tile (bottom right): their icon and the word of their on / off labels
export const HC_SWITCH_ICONS = { fdetect: 'mdi:motion-sensor', frec: 'mdi:record-rec', mrec: 'mdi:record-rec', track: 'mdi:target-account', patrol: 'mdi:autorenew', siren: 'mdi:alarm-light' };
export const HC_SWITCH_WORDS = { fdetect: 'detect', frec: 'rec', mrec: 'rec', light: 'light', track: 'track', siren: 'siren' };
// The sound mark of an image's label (shown and given its icon by _syncMotion)
export const HC_SOUND_MARK = '<span class="snd" role="img"><ha-icon icon="mdi:waveform"></ha-icon></span>';
// How long the alarm's confirmation waits for an answer
export const HC_SIREN_ASK_MS = 6000;
export const HC_STREAM_FEATURE = 2;
// How long a camera scrolled out of the screen plays on
export const HC_AWAY_MS = 3000;
// A camera without a live stream (HomeKit, a Tapo in privacy mode…): Home Assistant's player shows it as
// MJPEG, a multipart/x-mixed-replace <img> that Safari leaves broken. Its still is refreshed here instead,
// the next one asked once the previous one has loaded, at most one every HC_STILL_MS.
export const HC_STILL_MS = 1000;
export const HC_STILL_RETRY_MS = 5000;
// The card's own players (still, Frigate): fitted in the tile as Home Assistant's player is (fitMode, aspectRatio).
export class HcFittedPlayer extends HTMLElement {
  get fitMode() {
    return this._fit;
  }
  set fitMode(v) {
    this._fit = v;
    this._apply();
  }
  get aspectRatio() {
    return this._ratio;
  }
  set aspectRatio(v) {
    this._ratio = v;
    this._apply();
  }
}
export class HcCameraStill extends HcFittedPlayer {
  constructor() {
    super();
    this._img = document.createElement('img');
    this._img.alt = '';
    this._img.style.cssText = 'display: block; width: 100%; height: 100%; max-height: var(--video-max-height, none);';
    this._timer = null;
    this._next = null;
    this._shown = false;
    this._apply();
  }

  get stateObj() {
    return this._obj;
  }
  set stateObj(v) {
    const was = this._obj?.entity_id;
    this._obj = v;
    if (v?.entity_id !== was) {
      this._shown = false;
      this._img.removeAttribute('src');
      this._stop();
    }
    if (this.isConnected && !this._timer && !this._next) this._fetch();
  }
  get updateComplete() {
    return Promise.resolve(true);
  }

  // Fullscreen (no ratio): the picture at its own height; in a tile: it fills it.
  _apply() {
    this._img.style.objectFit = this._fit || 'contain';
    this._img.style.height = this._ratio ? '100%' : 'auto';
  }

  connectedCallback() {
    if (!this._img.isConnected) this.append(this._img);
    this._fetch();
  }

  disconnectedCallback() {
    this._stop();
  }

  _stop() {
    clearTimeout(this._timer);
    this._timer = null;
    if (this._next) {
      this._next.onload = this._next.onerror = null;
      this._next.src = '';
      this._next = null;
    }
  }

  // Loaded aside, then shown: the tile keeps the last still while the next one comes.
  _fetch() {
    this._timer = null;
    const obj = this._obj;
    if (!obj || !this.isConnected || this._next) return;
    const id = obj.entity_id;
    const pic = obj.attributes?.entity_picture || `/api/camera_proxy/${id}`;
    const url = `${pic}${pic.includes('?') ? '&' : '?'}_t=${Date.now()}`;
    const started = Date.now();
    const next = new Image();
    this._next = next;
    next.onload = () => {
      this._next = null;
      this._img.src = url;
      if (!this._shown) {
        this._shown = true;
        this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
      }
      this._timer = setTimeout(() => this._fetch(), Math.max(0, HC_STILL_MS - (Date.now() - started)));
    };
    next.onerror = () => {
      this._next = null;
      this._timer = setTimeout(() => this._fetch(), HC_STILL_RETRY_MS);
    };
    next.src = url;
  }
}
if (!customElements.get('hc-camera-still')) pickerDefine('hc-camera-still', HcCameraStill);

// A Frigate camera's stream straight from Frigate's go2rtc: WebRTC negotiated over go2rtc's WebSocket
// (webrtc/offer, webrtc/answer, webrtc/candidate), through the Frigate integration's proxy
// (/api/frigate[/<instance>]/webrtc/api/ws?src=<stream>), on a path signed by Home Assistant (a browser WebSocket
// carries no token). Used for Frigate's sub-stream (SD), or for every stream with `player: frigate`. A session that
// brings no picture within HC_FRIGATE_TIMEOUT_MS says so (hc-frigate-failed): hc-camera-stream falls back to
// Home Assistant's player.
export const HC_FRIGATE_TIMEOUT_MS = 15000;
export class HcFrigatePlayer extends HcFittedPlayer {
  static elementProperties = new Map([['hass', {}]]);

  constructor() {
    super();
    this._video = document.createElement('video');
    this._video.muted = true;
    this._video.autoplay = true;
    this._video.playsInline = true;
    this._video.setAttribute('playsinline', '');
    this._video.style.cssText = 'display: block; width: 100%; height: 100%; max-height: var(--video-max-height, none);';
    this._video.addEventListener('loadeddata', () => this._loaded());
    this._run = 0;
    this._apply();
  }

  get hass() {
    return this._hass;
  }
  set hass(v) {
    this._hass = v;
    if (this.isConnected && !this._pc && !this._starting && !this._failed) this._start();
  }
  get source() {
    return this._source;
  }
  set source(v) {
    this._source = v;
  }
  get muted() {
    return this._video.muted;
  }
  set muted(v) {
    this._video.muted = !!v;
  }
  set posterUrl(v) {
    if (v) this._video.poster = v;
  }
  get updateComplete() {
    return Promise.resolve(true);
  }

  _apply() {
    this._video.style.objectFit = this._fit || 'contain';
    this._video.style.height = this._ratio ? '100%' : 'auto';
  }

  connectedCallback() {
    if (!this._video.isConnected) this.append(this._video);
    this._start();
  }

  disconnectedCallback() {
    this._close();
  }

  _close() {
    this._run++;
    // A session given up while its path was being signed: the next one may start
    this._starting = false;
    clearTimeout(this._timer);
    this._timer = null;
    if (this._ws) {
      this._ws.onopen = this._ws.onmessage = this._ws.onerror = this._ws.onclose = null;
      try {
        this._ws.close();
      } catch (_e) {
        // already closed
      }
    }
    this._ws = null;
    this._pc?.close();
    this._pc = null;
    this._video.srcObject = null;
    // Put back on the page, its picture is waited for again: _loaded() then stops the new timer
    this._shown = false;
  }

  _fail() {
    if (this._failed) return;
    this._failed = true;
    this._close();
    this.dispatchEvent(new Event('hc-frigate-failed', { bubbles: true }));
  }

  _loaded() {
    if (this._shown) return;
    this._shown = true;
    clearTimeout(this._timer);
    const media = this._video.srcObject;
    this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
    this.dispatchEvent(
      new CustomEvent('streams', {
        detail: { hasAudio: !!media?.getAudioTracks?.().length, hasVideo: true },
        bubbles: true,
        composed: true,
      }),
    );
  }

  async _start() {
    const src = this._source;
    if (!this._hass?.callWS || !src || this._pc || this._starting || this._failed || !this.isConnected) return;
    if (typeof RTCPeerConnection !== 'function' || typeof WebSocket !== 'function') {
      this._fail();
      return;
    }
    this._starting = true;
    const run = ++this._run;
    // An answer that comes late, for a session closed since (moved in the page), says nothing of the new one
    const fail = () => run === this._run && this._fail();
    this._timer = setTimeout(fail, HC_FRIGATE_TIMEOUT_MS);
    try {
      const { path } = await this._hass.callWS({
        type: 'auth/sign_path',
        path: `${src.path}?src=${encodeURIComponent(src.stream)}`,
        expires: 300,
      });
      if (run !== this._run) return;
      const http = this._hass.hassUrl ? this._hass.hassUrl(path) : new URL(path, location.href).href;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      this._pc = pc;
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
      const media = new MediaStream();
      pc.ontrack = (ev) => {
        media.addTrack(ev.track);
        if (this._video.srcObject !== media) this._video.srcObject = media;
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') fail();
      };
      const ws = new WebSocket(http.replace(/^http/, 'ws'));
      this._ws = ws;
      const send = (type, value) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, value }));
      };
      pc.onicecandidate = (ev) => send('webrtc/candidate', ev.candidate ? ev.candidate.candidate : '');
      ws.onopen = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          send('webrtc/offer', offer.sdp);
        } catch (_e) {
          fail();
        }
      };
      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (_e) {
          return;
        }
        if (msg.type === 'webrtc/answer') pc.setRemoteDescription({ type: 'answer', sdp: msg.value }).catch(fail);
        else if (msg.type === 'webrtc/candidate' && msg.value) pc.addIceCandidate({ candidate: msg.value, sdpMid: '0' }).catch(() => {});
        else if (msg.type === 'error') fail();
      };
      ws.onerror = fail;
      // go2rtc keeps the socket open for the session: closed before the picture, the stream is not there
      ws.onclose = () => {
        if (!this._shown) fail();
      };
    } catch (_e) {
      fail();
    } finally {
      if (run === this._run) this._starting = false;
    }
  }
}
if (!customElements.get('hc-frigate-player')) pickerDefine('hc-frigate-player', HcFrigatePlayer);

// A WebRTC session that brings no video gives way to HLS alone (ha-hls-player): Home Assistant's player would start
// WebRTC again beside it, two sessions once more. WebRTC is then tried behind the HLS, later and later, and takes its
// place with its first frame. A camera back on screen starts with HLS until then.
export const HC_RTC_RETRY_MS = [60000, 300000, 900000];
export const HC_RTC_TRIAL_MS = 60000;
// How long a Frigate source that failed is left out
export const HC_FRIGATE_FORGET_MS = 300000;
// "2 cameras live · 1 connecting"
export const hcPlaySummary = ({ live, connecting }, t) =>
  [live ? t(live > 1 ? 'live_many' : 'live_one', { n: live }) : '', connecting ? t('connecting_n', { n: connecting }) : ''].filter(Boolean).join(' · ');

export class HcCameraStream extends HTMLElement {
  // The card gives hass only to a player that declares it; passed on to the inner one if it asks.
  static elementProperties = new Map([['hass', {}]]);

  constructor() {
    super();
    this._muted = false;
    this._caps = new Map(); // entity → true (WebRTC), false, or the pending request
    this._hls = new Set(); // entities that offer HLS too
    this._twoWay = new Set(); // entities that take a microphone
    this._failed = new Set(); // entities whose WebRTC session brought no video
    this._hlsFailed = new Set(); // entities whose HLS brought none either: Home Assistant's player
    this._alone = new Set(); // entities whose HLS stopped during a trial: one session at a time
    this._tries = 0;
    this._frigateFailed = new Map(); // Frigate sources that brought no video → when: Home Assistant's player instead
    this._frigate = null;
    this._player = null;
    this.addEventListener('hc-frigate-failed', (ev) => {
      ev.stopPropagation();
      if (ev.target !== this._player || !this._frigate) return;
      this._frigateFailed.set(this._frigate.key, Date.now());
      this._sync();
    });
    this.addEventListener('streams', (ev) => {
      const none = ev.detail?.hasVideo === false;
      if (this._trial && ev.target === this._trial) {
        ev.stopPropagation();
        if (none) this._retryLater();
        else this._takeTrial();
        return;
      }
      if (ev.target !== this._player || !none) return;
      const id = this._player.entityid;
      if (this._player.localName === 'ha-web-rtc-player') this._failed.add(id);
      else if (this.hls && this._trial) {
        // The camera does not stand a second session: HLS again, alone, and no more trial behind it
        this._alone.add(id);
        this._use(null);
      } else if (this.hls) this._hlsFailed.add(id);
      else return;
      this._sync();
    });
  }

  connectedCallback() {
    if (this.hls) this._retryLater();
  }

  disconnectedCallback() {
    this._stopTrial();
  }

  get stateObj() {
    return this._obj;
  }
  set stateObj(v) {
    if (!v && this._obj) this._forget(this._obj.entity_id);
    this._obj = v;
    this._sync();
  }
  // A Frigate source ({ key, path, stream }, see HcFrigatePlayer), or null: Home Assistant's player.
  get frigate() {
    return this._frigate;
  }
  set frigate(v) {
    if ((v?.key || null) === (this._frigate?.key || null)) return;
    this._frigate = v || null;
    this._sync();
  }
  get hass() {
    return this._hass;
  }
  set hass(v) {
    this._hass = v;
    this._pass('hass', v);
  }
  get muted() {
    return this._muted;
  }
  set muted(v) {
    this._muted = !!v;
    this._pass('muted', this._muted);
  }
  get fitMode() {
    return this._fit;
  }
  set fitMode(v) {
    this._fit = v;
    this._pass('fitMode', v);
  }
  get aspectRatio() {
    return this._ratio;
  }
  set aspectRatio(v) {
    this._ratio = v;
    this._pass('aspectRatio', v);
  }
  get updateComplete() {
    return this._player?.updateComplete ?? Promise.resolve(true);
  }

  // Two-way audio (talk.js): Home Assistant's WebRTC player has the microphone, which browsers give to HTTPS pages only
  get canTalk() {
    const p = this._player;
    return !!window.isSecureContext && p?.localName === 'ha-web-rtc-player' && typeof p.toggleMicrophone === 'function' && this._twoWay.has(p.entityid);
  }

  get micState() {
    return this._player?.microphoneState || 'off';
  }

  toggleMicrophone() {
    return this.canTalk ? Promise.resolve(this._player.toggleMicrophone()) : Promise.reject(new Error('no microphone'));
  }

  _pass(key, v) {
    const p = this._player;
    if (!p || (key === 'hass' && !p.constructor.elementProperties?.has?.('hass'))) return;
    p[key] = v;
  }

  // Emptied (off screen, a camera going away). A failed WebRTC is not waited for again where HLS plays: the camera comes
  // back with HLS, and WebRTC is tried behind it. Without HLS, or without
  // trials (_alone), it gets another chance.
  _forget(id) {
    if (!this._hls.has(id) || this._hlsFailed.has(id) || this._alone.has(id)) this._failed.delete(id);
    for (const [key, at] of this._frigateFailed) if (Date.now() - at > HC_FRIGATE_FORGET_MS) this._frigateFailed.delete(key);
    this._hlsFailed.delete(id);
    this._tries = 0;
  }

  // Whether HLS plays alone, in place of a WebRTC that failed
  get hls() {
    return this._player?.localName === 'ha-hls-player';
  }

  // One of Home Assistant's players (ha-web-rtc-player, ha-hls-player) for a camera.
  _single(tag, obj) {
    const player = document.createElement(tag);
    player.entityid = obj.entity_id;
    // The camera's last still while the session starts (connection, then the first keyframe): a picture at once
    // instead of a black frame.
    const still = obj.attributes?.entity_picture;
    if (still) player.posterUrl = this._hass?.hassUrl ? this._hass.hassUrl(still) : still;
    player.setAttribute('autoplay', '');
    player.setAttribute('playsinline', '');
    player.autoplay = true;
    player.playsinline = true;
    return player;
  }

  // ── WebRTC tried again behind the HLS ──
  _stopTrial() {
    clearTimeout(this._retry);
    this._trial?.remove();
    this._trial = null;
  }

  _retryLater() {
    this._stopTrial();
    if (this._alone.has(this._obj?.entity_id)) return;
    this._retry = setTimeout(() => this._tryRtc(), HC_RTC_RETRY_MS[Math.min(this._tries, HC_RTC_RETRY_MS.length - 1)]);
  }

  // Heard, or in picture in picture: the player is not changed under the user
  _busy() {
    if (!this._muted || document.pictureInPictureElement) return true;
    return hcFindMedia(this._player, 'video')?.webkitPresentationMode === 'picture-in-picture';
  }

  _tryRtc() {
    if (!this.hls || !this._obj || !this.isConnected) return;
    if (this._busy()) {
      this._retryLater();
      return;
    }
    this._tries++;
    const trial = this._single('ha-web-rtc-player', this._obj);
    this._dress(trial);
    trial.style.cssText = 'position: absolute; inset: 0; opacity: 0; pointer-events: none;';
    this._trial = trial;
    this.append(trial);
    this._retry = setTimeout(() => this._retryLater(), HC_RTC_TRIAL_MS);
  }

  _takeTrial() {
    if (this._busy()) {
      this._retryLater();
      return;
    }
    const trial = this._trial;
    this._trial = null;
    clearTimeout(this._retry);
    this._failed.delete(trial.entityid);
    this._player.remove();
    this._player = trial;
    this._dress(trial);
    trial.style.cssText = '';
    this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('hc-player'));
  }

  // WebRTC alone when the camera offers it; asked once per camera.
  _webRtc(id) {
    const known = this._caps.get(id);
    if (typeof known === 'boolean') return known;
    if (known) return undefined; // asking
    if (!this._hass?.callWS || !customElements.get('ha-web-rtc-player')) return false;
    const ask = this._hass
      .callWS({ type: 'camera/capabilities', entity_id: id })
      .then(
        (caps) => {
          this._caps.set(id, !!caps?.frontend_stream_types?.includes('web_rtc'));
          if (caps?.frontend_stream_types?.includes('hls')) this._hls.add(id);
          if (caps?.two_way_audio === true) this._twoWay.add(id);
          // As Home Assistant's player does: the card shows the sound button from it.
          this.dispatchEvent(
            new CustomEvent('camera-capabilities-changed', { detail: { capabilities: caps }, bubbles: true, composed: true }),
          );
        },
        () => this._caps.set(id, false),
      )
      .then(() => {
        if (this._obj?.entity_id === id) this._sync();
      });
    this._caps.set(id, ask);
    return undefined;
  }

  _sync() {
    const obj = this._obj;
    const id = obj?.entity_id;
    const live = !!id && (obj.attributes?.supported_features & HC_STREAM_FEATURE) !== 0;
    const f = this._frigate;
    if (live && f && !this._frigateFailed.has(f.key)) {
      const p = this._player;
      if (p?.localName !== 'hc-frigate-player' || p.source?.key !== f.key) {
        const player = document.createElement('hc-frigate-player');
        player.source = f;
        const still = obj.attributes?.entity_picture;
        if (still) player.posterUrl = this._hass?.hassUrl ? this._hass.hassUrl(still) : still;
        this._use(player);
      }
      return;
    }
    const rtc = live && !this._failed.has(id) ? this._webRtc(id) : false;
    if (rtc === undefined) {
      this._use(null); // nothing until the camera says what it offers: no HLS session for nothing
      return;
    }
    if (rtc) {
      const p = this._player;
      if (p?.localName !== 'ha-web-rtc-player' || p.entityid !== id) this._use(this._single('ha-web-rtc-player', obj));
      return;
    }
    if (live && this._failed.has(id) && this._hls.has(id) && !this._hlsFailed.has(id) && customElements.get('ha-hls-player')) {
      if (!this.hls || this._player.entityid !== id) {
        this._use(this._single('ha-hls-player', obj));
        this._tries = 0;
        this._retryLater();
      }
      return;
    }
    if (!id && ['ha-web-rtc-player', 'ha-hls-player', 'hc-camera-still', 'hc-frigate-player'].includes(this._player?.localName)) {
      this._use(null);
      return;
    }
    if (id && !live) {
      if (this._player?.localName !== 'hc-camera-still') this._use(document.createElement('hc-camera-still'));
      this._player.stateObj = obj;
      return;
    }
    if (this._player?.localName !== 'ha-camera-stream') this._use(document.createElement('ha-camera-stream'));
    this._player.stateObj = obj;
  }

  // What the tile plays, for the stream badge: webrtc, hls, mjpeg or still (null before the player starts).
  get kind() {
    const name = this._player?.localName;
    if (name === 'ha-web-rtc-player' || name === 'hc-frigate-player') return 'webrtc';
    if (name === 'ha-hls-player') return 'hls';
    if (name === 'hc-camera-still') return 'still';
    if (name !== 'ha-camera-stream') return null;
    const inner = hcFindMedia(this._player, 'video') ? 'hls' : hcFindMedia(this._player, 'img') ? 'mjpeg' : null;
    return this._type === 'web_rtc' ? 'webrtc' : this._type === 'mjpeg' ? 'mjpeg' : this._type === 'hls' ? 'hls' : inner;
  }

  // The <video> (or, for MJPEG and stills, the <img>) of the player, through its shadow roots.
  media() {
    return hcFindMedia(this._player, 'video') || hcFindMedia(this._player, 'img');
  }

  _use(player) {
    this._stopTrial();
    this._player?.remove();
    this._player = player;
    if (player) {
      this._dress(player);
      this.append(player);
      this.dispatchEvent(new Event('player-changed'));
    }
    this.dispatchEvent(new Event('hc-player'));
  }

  _dress(player) {
    player.muted = this._muted;
    player.fitMode = this._fit;
    player.aspectRatio = this._ratio;
    if (player.constructor.elementProperties?.has?.('hass')) player.hass = this._hass;
  }
}
if (!customElements.get('hc-camera-stream')) pickerDefine('hc-camera-stream', HcCameraStream);

// The first <video> or <img> under an element, its shadow roots included (Home Assistant's players nest them).
export function hcFindMedia(root, tag, depth = 0) {
  if (!root || depth > 6) return null;
  if (root.localName === tag) return root;
  const scopes = [root.shadowRoot, root].filter(Boolean);
  for (const scope of scopes) {
    const direct = scope.querySelector?.(tag);
    if (direct) return direct;
    for (const child of scope.children || []) {
      const found = hcFindMedia(child, tag, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

// Picture in picture: the browser's own (requestPictureInPicture), or Safari's presentation mode.
export function hcPipSupported() {
  return !!(document.pictureInPictureEnabled || HTMLVideoElement.prototype.webkitSetPresentationMode);
}

export class HomeCameraCard extends HTMLElement {
  // What the card is drawn in: Home Assistant's <ha-card> on a dashboard; the panel's wall has a plain element.
  static get shell() {
    return 'ha-card';
  }

  static getConfigElement() {
    return document.createElement('home-camera-card-editor');
  }

  static getStubConfig(hass) {
    const cams = Object.keys(hass?.states || {})
      .filter((id) => id.startsWith('camera.'))
      .slice(0, 2);
    return { cameras: cams };
  }

  setConfig(config) {
    if (!config) throw new Error('Invalid configuration');
    if (config.cameras && !Array.isArray(config.cameras)) throw new Error('cameras must be a list');
    this._config = Object.assign({}, HC_DEFAULTS, config);
    // hide_overlay: what is left out of the images (an entry or a list)
    this._bare = new Set([].concat(config.hide_overlay || []).filter((k) => HC_OVERLAY.includes(k)));
    if (!this._uid) this._uid = ++hcUid;
    // show_title: the header's title, hidden by the stylesheet (HD / SD and the summary stay)
    this.toggleAttribute?.('hide-title', config.show_title === false);
    // Video wall (the Cameras panel, or `layout: wall` on a dashboard): no card around the grid, a status bar
    // instead of the header, and as many columns as fit unless `columns` is set.
    this._wall = config.layout === 'wall' && !this.hasAttribute?.('mini');
    this._columnsSet = config.columns != null;
    this.toggleAttribute?.('wall', this._wall);
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      const inner = '<div class="head"></div><div class="view"></div>';
      this.shadowRoot.innerHTML = `${this._styles()}${this.constructor.shell === 'ha-card' ? `<ha-card>${inner}</ha-card>` : `<div class="shell">${inner}</div><span class="btn wallx" data-wall role="button" tabindex="0"><ha-icon icon="mdi:fullscreen-exit"></ha-icon></span>`}`;
      this.shadowRoot.addEventListener('click', (ev) => this._onClick(ev));
      this.shadowRoot.addEventListener('keydown', (ev) => this._onKey(ev));
      this.shadowRoot.addEventListener('pointerdown', (ev) => this._onPointerDown(ev));
      // A finger held on the talk button, or on the second lens' pill, opens no menu
      this.shadowRoot.addEventListener('contextmenu', (ev) => {
        if (ev.composedPath().some((n) => ['talk', 'ptalk', 'lens_open'].includes(n.dataset?.action))) ev.preventDefault();
      });
      this.shadowRoot.addEventListener('change', (ev) => this._onChange(ev));
      this.shadowRoot.addEventListener('input', (ev) => this._onLensInput(ev));
    }
    this._headSig = null;
    this._viewSig = null;
    // snapshot_interval may have changed: the timer starts again with it
    this._stopSnapshots();
    this._update();
  }

  // The header's status pill goes right after the title, on its row, only while the title stays whole and the
  // pill's whole label fits beside it (with the HD / SD switch, which ends the row); otherwise it takes a line of its
  // own under the summary (.below), the title whole on its row (cut only when it does not fit alone). There, in the
  // banner, the summary keeps one line; if the text still does not fit above the floor strip, the pill keeps its dot
  // alone (.dot-only, its label in its tooltip and for screen readers). Measured after each render and on each new
  // width, whatever the language: no fixed width threshold.
  _fitPill() {
    // Home Assistant's <ha-card> (a Lit element) shows its content only from its first update, a microtask after it
    // is connected: measured before, everything is 0 px wide and the pill lands on the wrong line. Fitted then.
    const haCard = this.shadowRoot?.querySelector?.('ha-card');
    if (haCard && haCard.hasUpdated === false) {
      this._pillWait ??= (haCard.updateComplete?.then ? haCard.updateComplete : new Promise((r) => requestAnimationFrame(r))).then(() => {
        this._pillWait = null;
        this._fitPill();
      });
      return;
    }
    if (!this.isConnected) return;
    for (const t of this.shadowRoot?.querySelectorAll?.('.head .titles') || []) {
      const row = t.querySelector('.name-row');
      const pill = row?.querySelector(':scope > .stpill');
      if (!pill?.getBoundingClientRect) continue;
      t.classList.remove('below', 'dot-only');
      const name = row.querySelector(':scope > .name');
      const chips = row.querySelector(':scope > .chips');
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const title = name && getComputedStyle(name).display !== 'none' ? hcTextWidth(name) + gap : 0;
      const tail = chips && chips.children.length ? chips.getBoundingClientRect().width + gap : 0;
      // A card of 200 px or less: the dot alone beside the title (its label in its tooltip), as in the banner.
      if (this.getBoundingClientRect().width <= 200) {
        t.classList.add('dot-only');
        continue;
      }
      if (title + pill.getBoundingClientRect().width + tail > row.getBoundingClientRect().width - 0.5) {
        t.classList.add('below');
        const banner = t.closest('.banner');
        if (banner) {
          const b = banner.getBoundingClientRect();
          // Each element as it shows: its box cut by its ancestors that hide their overflow (a clamped line).
          const out = [...t.querySelectorAll('*')].some((n) => {
            let { top, bottom } = n.getBoundingClientRect();
            for (let p = n.parentElement; p && p !== t; p = p.parentElement) {
              if (getComputedStyle(p).overflowY === 'visible') continue;
              top = Math.max(top, p.getBoundingClientRect().top);
              bottom = Math.min(bottom, p.getBoundingClientRect().bottom);
            }
            return bottom - top > 0.5 && (top < b.top - 0.5 || bottom > b.bottom - 10 + 0.5);
          });
          if (out) t.classList.add('dot-only');
        }
      }
      // A summary cut by its ellipsis keeps its whole text in its tooltip.
      const s = t.querySelector('.summary');
      if (s) {
        const cut = s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1;
        if (cut) s.title = s.textContent.trim();
        else s.removeAttribute('title');
      }
    }
    this._fitScene();
  }

  // The header's picture fades in right of its text, never as far as its camera.
  _fitScene() {
    const banner = this.shadowRoot?.querySelector?.('.head > .banner');
    const box = banner?.querySelector('.hc-scene')?.getBoundingClientRect?.();
    if (!box?.width) return;
    // A line's text, not its box: the summary's runs the whole row
    const right = (n) => Math.min(n.getBoundingClientRect().right, n.getBoundingClientRect().left + (n.matches('.name, .summary') ? hcTextWidth(n) : Infinity));
    const end = Math.max(0, ...[...banner.querySelectorAll('.titles :is(.name, .stpill, .summary, .seg)')].map(right));
    const to = Math.round(Math.min(Math.max(end - box.left + 14, 34), box.width * 0.44));
    banner.style.setProperty('--hc-f0', `${Math.max(0, to - 34)}px`);
    banner.style.setProperty('--hc-f1', `${to}px`);
  }

  connectedCallback() {
    // A new width (or the web font loaded): the status pill is fitted again, in the next frame.
    if (typeof ResizeObserver === 'function') {
      this._resize ??= new ResizeObserver((entries) => {
        // The exact width: a CSS breakpoint crossed by a fraction of a pixel changes the header too.
        const w = entries.at(-1).contentRect.width;
        if (w === this._fitWidth) return;
        this._fitWidth = w;
        cancelAnimationFrame(this._fitFrame);
        this._fitFrame = requestAnimationFrame(() => {
          this._fitPill();
          // Room for the second lens' picture, or no longer
          for (const tile of this._tiles?.values() || []) tile._lens2.sync(!this._paused(tile) && !tile._clip);
        });
      });
      this._resize.observe(this);
    }
    document.fonts?.ready?.then(() => this._fitPill());
    if (!this._onQuality) {
      this._onQuality = (ev) => {
        if (!ev.key || ev.key === HC_QUALITY_KEY) this._update();
      };
      // The page hidden while an arrow is held (phone locked, other tab): its release will never come
      this._onVisibility = () => {
        if (document.visibilityState === 'hidden') this._stopRepeat();
        this._syncLive();
      };
      // Escape leaves the card's own fullscreen (the browser handles its native one).
      this._onEscape = (ev) => {
        if (ev.key !== 'Escape') return;
        if (this._pseudo) this._setPseudo(this._pseudo, false);
        else if (this._wallPseudo) this._setWallPseudo(false);
      };
      this._onWall = () => this._wallChanged();
    }
    window.addEventListener('storage', this._onQuality);
    window.addEventListener(HC_QUALITY_EVENT, this._onQuality);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('keydown', this._onEscape);
    window.addEventListener('resize', this._onWall);
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) this.addEventListener(type, this._onWall);
    // Taken off the page in fullscreen, then put back: no longer on the whole screen
    this._wallChanged();
    // Scrolled out of view (or in a closed view, a collapsed stack): the streams and snapshots stop until
    // the card shows again. Without IntersectionObserver the card counts as always on screen.
    if (!this._observer && window.IntersectionObserver) {
      this._observer = new window.IntersectionObserver((entries) => {
        const off = !entries[entries.length - 1].isIntersecting;
        if (off === this._offscreen) return;
        this._offscreen = off;
        this._syncLive();
      });
    }
    this._observer?.observe(this);
    // Each camera of a grid taller than the screen too, a little ahead of the scroll
    if (!this._tileObserver && window.IntersectionObserver) {
      this._tileObserver = new window.IntersectionObserver((entries) => {
        for (const entry of entries) this._tileSeen(entry.target, entry.isIntersecting);
      }, { rootMargin: '200px 0px' });
    }
    for (const tile of this._tiles?.values() || []) this._tileObserver?.observe(tile);
    this._syncLive();
    for (const tile of this._tiles?.values() || []) tile._idle.wake();
    // The HD/SD choice may have changed while detached (listeners removed): catch up. _update() is
    // a no-op before setConfig/hass, and the signatures skip the render when nothing changed.
    this._update();
  }

  disconnectedCallback() {
    this._resize?.disconnect();
    this._fitWidth = null;
    window.removeEventListener('storage', this._onQuality);
    window.removeEventListener(HC_QUALITY_EVENT, this._onQuality);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('keydown', this._onEscape);
    window.removeEventListener('resize', this._onWall);
    this._observer?.disconnect();
    this._tileObserver?.disconnect();
    this._stopSnapshots();
    for (const cap of this._captures?.values() || []) clearTimeout(cap.timer);
    this._captures?.clear();
    this._stopRepeat();
    for (const tile of this._tiles?.values() || []) tile._talk.stop();
    // Privacy badges waiting for their switch: drop their timers so none fires on the detached card.
    for (const p of this._pending?.values() || []) clearTimeout(p.timer);
    this._pending?.clear();
    if (this._pseudo) this._setPseudo(this._pseudo, false);
    if (this._wallPseudo) this._setWallPseudo(false);
    this._keepAwake(false);
    this._stopPipCanvas();
    // Back to the whole image, and no fullscreen from a tap that was still waiting
    for (const tile of this._tiles?.values() || []) {
      clearTimeout(tile._tap);
      tile._tap = null;
      tile._zoom.reset();
      // Left the page: a camera that waits for a press waits for another one
      tile._asked = false;
      tile._idle.stop();
      tile._lens2.stop();
      clearTimeout(tile._leave);
      this._clearTileTimers(tile);
      this._fullQuality(tile, false);
    }
  }

  set hass(hass) {
    this._hass = hass;
    this._viewRendered = false;
    this._update();
    // _renderView has just synced the tiles it rendered: no second pass over them.
    if (!this._viewRendered) {
      this._syncTiles();
      // A failed player load is retried on every update until it succeeds, not only when the grid changes.
      this._loadStream();
    }
    this._syncSnapshots();
  }

  // The live parts of the card follow the page and the viewport: players and snapshot refresh.
  _syncLive() {
    this._syncTiles();
    this._syncSnapshots();
  }

  // Nothing live while the page is hidden (other tab, phone locked) or the card is off screen. A tile in
  // fullscreen keeps playing when the card itself is scrolled away (the browser's fullscreen may report it so).
  _paused(tile) {
    // The camera in picture in picture keeps playing in its window: another app, another tab or scrolled away
    if (tile && tile === this._pipTile) return false;
    if (document.visibilityState === 'hidden') return true;
    if (tile && this._fullscreen(tile)) return false;
    if (this._offscreen) return true;
    // Scrolled away alone: it stops too, unless it is listened to, or plays a clip chosen in the list under the grid
    return !!tile?._away && !this._wallOn && !tile._clip && tile._stream.muted;
  }

  // A tile out of the screen stops after HC_AWAY_MS (a mere scroll past does not cut its stream), at once when it was
  // never seen; back on screen, it plays at once.
  _tileSeen(tile, on) {
    clearTimeout(tile._leave);
    const leave = () => {
      tile._away = true;
      this._syncTiles();
    };
    const first = tile._away === undefined;
    if (on) {
      tile._away = false;
      if (!first) this._syncTiles();
    } else if (first) leave();
    else if (!tile._away) tile._leave = setTimeout(leave, HC_AWAY_MS);
  }

  // Overridden by the mini card: compact view and its detail button.
  _compact() {
    return false;
  }

  _zoomButton() {
    return '';
  }

  // The header's round button that opens the Cameras panel; nothing without it in `hass.panels`.
  _openPanel() {
    if (!this._hass?.panels?.cameras) return '';
    const title = hcEsc(this._t('open_panel'));
    return `<a class="open-panel" href="/cameras/cameras" title="${title}" aria-label="${title}"><ha-icon icon="mdi:open-in-new"></ha-icon></a>`;
  }

  // Home Assistant's player, loaded through the first tile's camera; tiles spin until it is defined.
  _loadStream() {
    if (!this._streamEntity || customElements.get('ha-camera-stream')) return;
    hcLoadStream(this._streamEntity).catch(() => {});
  }

  getCardSize() {
    return 8;
  }

  getGridOptions() {
    return { columns: 'full', min_columns: 6 };
  }

  _lang() {
    return hcLang(this._config?.language || this._hass?.language || document.documentElement.lang || 'en');
  }

  _t(k, vars) {
    let s = hcT(this._lang(), k);
    for (const v of Object.keys(vars || {})) s = s.replace(`{${v}}`, vars[v]);
    return s;
  }

  _state(id) {
    return id ? this._hass.states[id]?.state : undefined;
  }

  // HD unless the quality selector (or the card's own toggle) says SD.
  // The local choice is read from storage each time, so every card of the dashboard agrees.
  _hd() {
    const c = this._config;
    if (c.quality_entity) return this._state(c.quality_entity) !== c.sd_option;
    // Tapo Cameras: what the cameras' own stream quality selects say (the first one; the switch sets them all)
    const select = this._qualitySelects()[0];
    if (select && this._usable(select)) return this._state(select) !== 'sd';
    let quality = this._quality;
    try {
      quality = localStorage.getItem(HC_QUALITY_KEY) || quality;
    } catch (_e) {
      // storage unavailable: the card's own choice
    }
    return quality !== 'sd';
  }

  // A camera is hidden when its privacy switch is on or its power switch is off.
  _hidden(cam) {
    return hcHidden(this._hass, cam);
  }

  // `live_permission` (#200): whether Home Assistant allows the live view of a camera now. Only `on` does: an entity that
  // is off, missing, unknown or unavailable does not. Without the option, always.
  _allowed(cam) {
    return (cam?.permission || []).every((id) => this._state(id) === 'on');
  }

  // A tile whose camera waits for a press before it plays, allowed or not: no stream is asked. A permission lost, even for
  // a moment, takes another press.
  _held(tile) {
    if (!tile._cam?.permission?.length) return false;
    if (!this._allowed(tile._cam)) tile._asked = false;
    return !tile._asked;
  }

  _askLive(tile) {
    if (!this._allowed(tile._cam)) return;
    tile._asked = true;
    this._syncTiles();
    tile.querySelector('.open').focus({ preventScroll: true });
  }

  // What a held tile says in place of its image, and what its button does
  _renderHeld(tile, held) {
    const allowed = held && this._allowed(tile._cam);
    const said = held ? `${this._lang()}|${allowed}` : '';
    if (tile._heldSaid === said) return;
    tile._heldSaid = said;
    tile.classList.toggle('held', held);
    const text = this._t(allowed ? 'see_live' : 'live_denied');
    const el = tile.querySelector('.hold');
    el.innerHTML = held ? `<span class="${allowed ? 'ask' : 'deny'}"><ha-icon icon="${allowed ? 'mdi:play-circle-outline' : 'mdi:video-off-outline'}"></ha-icon>${hcEsc(text)}</span>` : '';
    const open = tile.querySelector('.open');
    if (held) open.setAttribute('aria-label', `${tile._cam.name}: ${text}`);
    else open.removeAttribute('aria-label');
    this._renderLabel(tile);
    if (held && tile === this._pipTile) document.exitPictureInPicture?.().catch(() => {});
  }

  // False for a switch that is unavailable, unknown or missing: toggling it would do nothing (Home Assistant
  // skips unavailable entities without an error), so its badge is shown disabled instead.
  _usable(id) {
    const state = this._state(id);
    return state !== undefined && state !== 'unavailable' && state !== 'unknown';
  }

  // The switch a tap on the camera's badge toggles: its power switch while that is off (the privacy
  // switch cannot bring the camera back then, and is usually unavailable with the power cut), else
  // its privacy switch, or its power switch when it has no privacy switch.
  _target(cam) {
    if (cam.power && this._state(cam.power) === 'off') return cam.power;
    return cam.privacy || cam.power;
  }

  // Each camera gets a unique key (the same camera listed twice gets two tiles, not one shared tile).
  // Computed once per hass and config objects: an update asks for them several times (header, view, events)
  _cameras() {
    const compact = this._compact();
    if (this._camsMemo?.hass === this._hass && this._camsMemo.config === this._config && this._camsMemo.compact === compact) return this._camsMemo.cams;
    const seen = new Set();
    const listed = new Set((this._config.cameras || []).map((raw) => (typeof raw === 'string' ? raw : raw?.camera || raw?.entity)));
    const make = (raw, i = 0) => {
      const cam = hcCamera(this._hass, raw, i, hcFrigateConf(this._config), listed);
      for (const k of ['ptz', 'preset', 'light', 'track', 'siren', 'reply']) if (this._bare?.has(k)) cam[k] = null;
      if (this._bare?.has('record')) cam.mrec = null;
      if (this._bare?.has('patrol') && cam.ptz) delete cam.ptz.patrol;
      if (this._bare?.has('settings')) cam.dayNight = cam.floodlightMode = cam.autoReply = cam.chime = null;
      if (this._bare?.has('ptz') || this._bare?.has('optical_zoom')) cam.lens = null;
      return cam;
    };
    let cams = (this._config.cameras || [])
      .map(make)
      .filter((cam) => cam.camera)
      .map((cam, i) => {
        if (seen.has(cam.key)) cam.key = `${cam.key}_${i}`;
        seen.add(cam.key);
        return cam;
      });
    // The two lenses of a camera on one tile (the compact view keeps a still picture of each)
    if (!compact) cams = hcPairLenses(this._hass, cams, make).map((cam) => (cam.lenses && hcLensView(cam.lenses[0].asked).swap ? hcSwapLens(cam) : cam));
    this._camsMemo = { hass: this._hass, config: this._config, compact, cams };
    return cams;
  }

  // Privacy switches toggled from the card, until Home Assistant reports their new state.
  _setPending(id) {
    if (!this._pending) this._pending = new Map();
    clearTimeout(this._pending.get(id)?.timer);
    // A camera that never answers: the badge stops waiting after a while.
    const timer = setTimeout(() => {
      this._pending.delete(id);
      this._headSig = null;
      this._update();
    }, HC_PENDING_MS);
    this._pending.set(id, { from: this._state(id), timer });
    this._headSig = null;
    this._update();
  }

  _isPending(id) {
    return !!id && !!this._pending?.has(id);
  }

  _update() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    for (const [id, p] of this._pending || []) {
      if (this._state(id) === p.from) continue;
      clearTimeout(p.timer);
      this._pending.delete(id);
    }
    const cams = this._cameras();
    const hd = this._hd();
    const visible = cams.filter((cam) => !this._hidden(cam));
    const compact = this._compact();
    this._shellEl()?.classList.toggle('mini', compact);
    // A lone camera on screen: its image runs edge to edge, under the header and down to the card's edges.
    this._shellEl()?.classList.toggle('solo', !compact && !this._wall && cams.length === 1 && visible.length === 1);

    const banner = this._config.illustration !== false;
    const headSig = JSON.stringify([
      this._lang(),
      compact,
      this._headState(cams, visible),
      this._playCounts(visible),
      this._heard(visible),
      banner && hcIsNight(this._hass, this._config),
      banner && this._scene(cams),
      this._zoomButton(),
      this._openPanel(),
      hd,
      [...(this._pending?.keys() || [])],
      cams.map((cam) => [
        cam.name,
        cam.short,
        cam.privacy,
        cam.power,
        this._hidden(cam),
        this._target(cam),
        this._usable(this._target(cam)),
        cam.notify,
        cam.notify && this._state(cam.notify),
      ]),
    ]);
    if (headSig !== this._headSig) {
      this._headSig = headSig;
      this._renderHead(cams, visible, hd);
    }

    const viewSig = compact
      ? JSON.stringify([
          this._lang(),
          'compact',
          this._config.aspect_ratio,
          this._config.zoom,
          cams.map((cam) => [cam.key, this._snapEntity(cam), cam.snapshot, !!cam.capture, cam.name, cam.short, cam.down, this._thumbState(cam), cam.motion, cam.sound]),
        ])
      : JSON.stringify([
          this._lang(),
          hd,
          this._config.columns,
          this._config.aspect_ratio,
          cams.length,
          visible.map((cam) => [cam.key, cam.camera, cam.sd, cam.sdStream, cam.quality, cam.player, cam.frigate, cam.down, cam.name, cam.ptz, cam.lens, cam.motion, cam.sound, cam.big, cam.lensNames, cam.featured]),
        ]);
    if (viewSig !== this._viewSig) {
      this._viewSig = viewSig;
      if (compact) this._renderThumbs(cams);
      else this._renderView(visible, hd, cams.length);
    }
    this._syncMotion();
    this._syncEvents();
    this._syncRecordings();
  }

  // ── Recordings (#151) ──
  // Under the grid: a row, unfolded into the timeline (hc-recordings). Nothing is asked before it is unfolded. Not on
  // the wall (the panel has its own tab) nor in the mini card's compact view.
  _syncRecordings() {
    const shell = this._shellEl();
    this._recAgain ??= () => this.isConnected && this._syncRecordings();
    const sources = this._wall || this._compact() || !hcRecAllowed(this._hass, this._recAgain, this._config.recordings_admin_only) ? [] : hcRecSources(this._hass, hcEachLens(this._cameras()), this._recAgain);
    if (!sources.length || !shell) {
      this._recEl?.remove();
      return;
    }
    if (!this._recEl) {
      this._recEl = document.createElement('div');
      this._recEl.className = 'recs';
      this._recEl.addEventListener('hc-recordings-live', (ev) => {
        this._openRecordings(false);
        const cam = this._cameras().find((c) => hcEachLens([c]).some((l) => l.key === ev.detail.key));
        this._tiles?.get(cam?.key)?.scrollIntoView?.({ block: 'nearest', behavior: this._config.animations === false ? 'auto' : 'smooth' });
      });
    }
    if (this._recEl.parentNode !== shell) shell.appendChild(this._recEl);
    const open = !!this._recOpen;
    const title = hcEsc(this._t('rec_title'));
    const sub = sources.length === 1 && this._cameras().length === 1 ? '' : `<div class="s">${hcEsc(sources.map((s) => s.title).join(', '))}</div>`;
    const html =
      `<div class="evfold" data-rec="toggle" role="button" tabindex="0" aria-expanded="${open}"><ha-icon icon="mdi:filmstrip"></ha-icon>` +
      `<div class="tx"><div class="k">${title}</div>${open ? '' : sub}</div><ha-icon class="chev" icon="mdi:chevron-${open ? 'up' : 'down'}"></ha-icon></div>`;
    if (this._recHtml !== html) {
      this._recHtml = html;
      const head = this._recEl.querySelector('.evfold');
      if (head) head.outerHTML = html;
      else this._recEl.insertAdjacentHTML('afterbegin', html);
    }
    if (!open) {
      this._recs?.remove();
      this._recs = null;
      return;
    }
    if (!this._recs) {
      this._recs = document.createElement('hc-recordings');
      this._recEl.appendChild(this._recs);
    }
    this._recs.toggleAttribute('still', this._config.animations === false);
    this._recs.setup({ sources, options: this._config.recordings || {}, lang: this._lang(), t: (k, vars) => this._t(k, vars) });
    this._recs.hass = this._hass;
  }

  _openRecordings(open, focus) {
    this._recOpen = open;
    this._syncRecordings();
    if (focus) this._recEl?.querySelector('.evfold')?.focus({ preventScroll: true });
  }

  // Motion badge of each tile and snapshot: shown while one of its camera's motion sensors is on.
  // Toggled in place, so a motion never reloads a snapshot or a player.
  _syncMotion() {
    const show = this._config.show_motion !== false;
    for (const el of this.shadowRoot.querySelectorAll('[data-motion]')) {
      const ids = el.dataset.motion.split(' ').filter(Boolean);
      const detect = (el.dataset.detect || '').split(' ').filter(Boolean);
      const onDetect = detect.find((id) => this._state(id) === 'on');
      const onMotion = ids.some((id) => this._state(id) === 'on');
      el.classList.toggle('motion', show && (!!onDetect || onMotion));
      const mark = el.querySelector(':scope > .label .mot');
      if (!mark) continue;
      const kind = onDetect ? hcDetectKind(this._hass, onDetect) : 'motion';
      const baseLabel = onDetect ? this._hass?.states?.[onDetect]?.attributes?.friendly_name || this._t('motion') : this._t('motion');
      const sub = onDetect ? hcDetectSub(this._hass, el._cam?.detectTypes, kind) : null;
      const iconKey = sub?.icon ? `${kind}:${sub.key}` : kind;
      const label = sub ? `${baseLabel} · ${sub.text}` : baseLabel;
      if (mark.dataset.kind !== iconKey) {
        mark.dataset.kind = iconKey;
        mark.querySelector('ha-icon')?.setAttribute('icon', sub?.icon || HC_DETECT_ICONS[kind] || 'mdi:motion-sensor');
      }
      if (mark.title !== label) {
        mark.title = label;
        mark.setAttribute('aria-label', label);
      }
    }
    // Sound marks (a baby crying, a dog barking…): the icon of what the first sensor on hears
    for (const el of this.shadowRoot.querySelectorAll('[data-sound]')) {
      const on = el.dataset.sound.split(' ').find((id) => id && this._state(id) === 'on');
      el.classList.toggle('sound', !!on);
      const mark = el.querySelector(':scope > .label .snd');
      if (!on || !mark) continue;
      const kind = hcSoundKind(this._hass, on);
      if (mark.dataset.kind === kind) continue;
      mark.dataset.kind = kind;
      mark.setAttribute('aria-label', this._t(`heard_${kind}`));
      mark.title = this._t(`heard_${kind}`);
      mark.querySelector('ha-icon').setAttribute('icon', HC_SOUND_ICONS[kind] || 'mdi:waveform');
    }
  }

  // What the cameras on screen hear (the kind of the first sound sensor on of a camera shown and available: baby_cry,
  // bark…), null when quiet. The header's colour and its pill both read it, so they never disagree.
  _heard(visible) {
    for (const cam of visible) {
      if (this._hidden(cam) || !this._usable(cam.camera)) continue;
      const on = cam.sound.find((id) => this._state(id) === 'on');
      if (on) return hcSoundKind(this._hass, on);
    }
    return null;
  }

  // The motion mark of a snapshot label (shown by _syncMotion); a tile has its own, labelled in _fillTile.
  _motionMark() {
    const label = hcEsc(this._t('motion'));
    return `<span class="mot" role="img" aria-label="${label}"><ha-icon icon="mdi:motion-sensor"></ha-icon></span>${HC_SOUND_MARK}`;
  }

  // ── Compact view (mini card): a snapshot per camera ──
  // The lighter SD stream when the camera has one: a thumbnail needs no more.
  _snapEntity(cam) {
    return cam.sd || cam.camera;
  }

  // What a thumbnail shows (#127): with `snapshot`, its newest picture by time (the first one when no time is known),
  // dated; else its stream's snapshot, as before (no time, no age shown).
  _snapSource(cam) {
    if (!cam.snapshot?.length) return { entity: this._snapEntity(cam), source: null, time: null, dated: false };
    const list = cam.snapshot.map((s) => ({ ...s, time: hcSnapTime(this._hass.states[s.entity]) }));
    const known = list.filter((s) => s.time != null).sort((a, b) => b.time - a.time);
    return { ...(known[0] || list[0]), dated: true };
  }

  // live, hidden (privacy: no snapshot is fetched) or off (camera unavailable).
  _thumbState(cam) {
    if (this._hidden(cam)) return 'hidden';
    const ids = cam.snapshot?.length ? cam.snapshot.map((s) => s.entity) : [this._snapEntity(cam)];
    return ids.some((id) => {
      const st = this._hass.states[id];
      return st && st.state !== 'unavailable';
    })
      ? 'live'
      : 'off';
  }

  _renderThumbs(cams) {
    this._viewRendered = true;
    this._dropTiles();
    this._thumbCams = new Map(cams.map((cam) => [cam.key, cam]));
    const view = this.shadowRoot.querySelector('.view');
    if (!cams.length) {
      view.innerHTML = `<div class="empty"><ha-icon icon="mdi:cctv-off"></ha-icon>${hcEsc(this._t('no_cameras'))}</div>`;
      this._syncSnapshots();
      return;
    }
    // A lone hidden camera: the header says so, no locked thumbnail under it.
    if (cams.length === 1 && this._hidden(cams[0])) {
      view.replaceChildren();
      this._syncSnapshots();
      return;
    }
    const thumbs = cams.map((cam) => {
      const state = this._thumbState(cam);
      const mark =
        state === 'live'
          ? cam.down
            ? '<ha-icon icon="mdi:alert"></ha-icon>'
            : '<span class="dot"></span>'
          : `<ha-icon icon="${state === 'hidden' ? 'mdi:eye-lock' : 'mdi:cctv-off'}"></ha-icon>`;
      // A tap on a thumbnail opens the full card, so a hidden one's tooltip only says it is hidden.
      const title = state === 'hidden' ? this._t('cam_hidden', { c: cam.name }) : state === 'off' ? this._t(cam.down ? 'frigate_down' : 'unavailable') : cam.down ? `${cam.name} · ${this._t('frigate_down')}` : cam.name;
      // Screen readers get the state the image shows: hidden or offline, not just the camera's name.
      const label =
        state === 'hidden'
          ? this._t('cam_hidden', { c: cam.name })
          : state === 'off'
            ? this._t('privacy_unavailable', { c: cam.name })
            : title;
      // Its picture's age and source (top left), and its capture button (top right): filled by _syncSnapshots
      const live = state === 'live';
      // The capture button sits beside the thumbnail, not in it: a button inside the thumbnail's own button
      // would be lost to screen readers.
      const age = live && cam.snapshot.length ? '<span class="age" hidden></span>' : '';
      const cap =
        live && cam.capture
          ? `<span class="cap" data-action="capture" data-key="${hcEsc(cam.key)}" role="button" tabindex="0"><ha-icon icon="mdi:camera"></ha-icon></span>`
          : '';
      return (
        '<div class="tcell">' +
        `<div class="thumb ${state}" data-action="zoom" data-key="${hcEsc(cam.key)}" data-entity="${hcEsc(cam.camera)}"` +
        ` data-motion="${hcEsc(cam.motion.join(' '))}" data-sound="${hcEsc(cam.sound.join(' '))}" data-name="${hcEsc(cam.name)}" role="button" tabindex="0"` +
        ` title="${hcEsc(title)}" aria-label="${hcEsc(label)}">` +
        (live ? '<img alt="">' : '') +
        '<div class="na"></div>' +
        `<div class="label">${mark}<span class="text">${hcEsc(cam.short)}</span>${this._motionMark()}</div>${age}</div>${cap}</div>`
      );
    });
    view.innerHTML =
      `<div class="thumbs" style="--hc-ratio: ${hcRatio(this._config.aspect_ratio)}">${thumbs.join('')}</div>`;
    for (const img of view.querySelectorAll('.thumb img')) {
      img.addEventListener('error', () => this._snapFailed(img, true));
      img.addEventListener('load', () => this._snapFailed(img, false));
    }
    this._syncSnapshots();
  }

  // A snapshot that fails to load shows the offline look instead of a broken image, until one loads again.
  _snapFailed(img, failed) {
    const thumb = img.closest('.thumb');
    if (!thumb || thumb.classList.contains('failed') === failed) return;
    const name = thumb.dataset.name;
    thumb.classList.toggle('failed', failed);
    const mark = failed ? document.createElement('ha-icon') : Object.assign(document.createElement('span'), { className: 'dot' });
    if (failed) mark.setAttribute('icon', 'mdi:cctv-off');
    thumb.querySelector('.label').firstElementChild.replaceWith(mark);
    thumb.title = failed ? this._t('unavailable') : name;
    thumb.setAttribute('aria-label', failed ? this._t('privacy_unavailable', { c: name }) : name);
  }

  // Seconds between two snapshots of a stream (snapshot_interval, 0: once, when the thumbnails show)
  _snapEvery() {
    const v = Number(this._config.snapshot_interval ?? HC_SNAPSHOT_MS / 1000);
    return Number.isFinite(v) && v > 0 ? Math.max(2, v) * 1000 : 0;
  }

  // Snapshot of each live thumbnail. A stream's snapshot has a stamp that moves every snapshot_interval; a dated
  // picture (image entity) is fetched again only when its time changes, so an idle battery camera costs nothing.
  // The timer only runs while thumbnails are shown and the card is on screen in a visible page (it also moves the
  // ages on); a stream's snapshot is taken again as soon as it starts again.
  _syncSnapshots() {
    const thumbs = this.isConnected && this._hass ? this.shadowRoot?.querySelectorAll('.thumb.live') || [] : [];
    if (!thumbs.length || this._paused()) {
      this._stopSnapshots();
      return;
    }
    const every = this._snapEvery();
    if (!this._snapTimer) {
      this._snapAt = Date.now();
      this._snapTimer = setInterval(
        () => {
          if (every && Date.now() - this._snapAt >= every - 50) this._snapAt = Date.now();
          this._syncSnapshots();
        },
        Math.min(every || HC_AGE_TICK_MS, HC_AGE_TICK_MS),
      );
    }
    for (const thumb of thumbs) {
      const cam = this._thumbCams?.get(thumb.dataset.key);
      const img = thumb.querySelector('img');
      if (!cam || !img) continue;
      const src = this._snapSource(cam);
      const st = this._hass.states[src.entity];
      const kind = src.entity.startsWith('image.') ? 'image' : 'camera';
      const pic = st?.attributes?.entity_picture || `/api/${kind}_proxy/${src.entity}`;
      const url = `${pic}${pic.includes('?') ? '&' : '?'}_t=${src.time ?? this._snapAt}`;
      if (img.getAttribute('src') !== url) img.setAttribute('src', url);
      this._syncAge(thumb, cam, src);
    }
  }

  // Where a picture comes from and how old it is, in words: { taken, tone, icon, text, source }
  _snapAge(src) {
    if (src.time == null) return { taken: '', tone: '', icon: 'mdi:clock-alert-outline', text: this._t('snap_unknown'), source: '' };
    const lang = this._lang();
    const age = Date.now() - src.time;
    const old = Number(this._config.snapshot_max_age ?? 60);
    return {
      taken: new Date(src.time).toLocaleString(lang, { dateStyle: 'short', timeStyle: 'short' }),
      tone: old > 0 && age > old * 60000 ? 'old' : 'ok',
      icon: src.source === 'motion' ? 'mdi:motion-sensor' : src.source === 'manual' ? 'mdi:gesture-tap' : 'mdi:clock-outline',
      text: hcAgo(lang, Math.max(0, age), this._t('snap_now')),
      source: src.source ? this._t(`snap_${src.source}`) : '',
    };
  }

  // The age pill (top left) and the capture button (top right) of a thumbnail. A capture waits for a newer picture
  // than the one shown when it was asked; it is marked failed when the action fails or none comes in time, the old
  // picture kept with its own time.
  _syncAge(thumb, cam, src) {
    const cap = this._captures?.get(cam.key);
    if (cap && src.time != null && src.time > cap.before) {
      clearTimeout(cap.timer);
      this._captures.delete(cam.key);
    }
    const state = this._captures?.get(cam.key)?.state || '';
    const pill = thumb.querySelector('.age');
    if (pill) {
      const failed = state === 'failed';
      const { taken, ...dated } = this._snapAge(src);
      const { tone, icon, text, source } = failed ? { tone: 'ko', icon: 'mdi:alert-outline', text: this._t('snap_failed'), source: '' } : dated;
      const html =
        `<ha-icon icon="${icon}"></ha-icon>` +
        (source ? `<span class="src">${hcEsc(source)}</span><span class="src sep">·</span>` : '') +
        `<span>${hcEsc(text)}</span>`;
      if (pill._html !== html) {
        pill._html = html;
        pill.innerHTML = html;
      }
      pill.className = `age ${tone}`;
      pill.hidden = false;
      const said = [source, failed ? text : taken ? this._t('snap_taken', { t: taken }) : text].filter(Boolean).join(' · ');
      pill.title = said;
      pill.setAttribute('aria-label', said);
    }
    const btn = thumb.parentElement?.querySelector(':scope > .cap');
    if (btn) {
      const icon = state === 'busy' ? 'mdi:loading' : state === 'failed' ? 'mdi:refresh' : 'mdi:camera';
      const ha = btn.firstElementChild;
      if (ha.getAttribute('icon') !== icon) ha.setAttribute('icon', icon);
      btn.classList.toggle('busy', state === 'busy');
      const label = this._t(state === 'busy' ? 'capture_busy' : 'capture');
      btn.title = label;
      btn.setAttribute('aria-label', `${label} · ${cam.name}`);
      btn.setAttribute('aria-disabled', String(state === 'busy'));
    }
  }

  // Take a picture now (capture_action): the button spins until a newer picture comes, or says it failed.
  // A camera with no dated picture has nothing to wait for: its snapshot is just fetched again.
  async _capture(key) {
    const cam = this._thumbCams?.get(key);
    if (!cam?.capture || this._captures?.get(key)?.state === 'busy') return;
    this._captures ||= new Map();
    clearTimeout(this._captures.get(key)?.timer);
    const entry = { state: 'busy', before: this._snapSource(cam).time ?? 0, timer: null };
    this._captures.set(key, entry);
    this._syncSnapshots();
    const { action, data, target } = cam.capture;
    const [domain, service] = action.split('.');
    try {
      await this._call(domain, service, target ? { ...data, ...target } : data);
    } catch {
      entry.state = 'failed';
      this._syncSnapshots();
      return;
    }
    if (this._captures.get(key) !== entry) return;
    if (!cam.snapshot.some((s) => s.entity.startsWith('image.'))) {
      this._captures.delete(key);
      this._snapAt = Date.now();
      this._syncSnapshots();
      return;
    }
    entry.timer = setTimeout(() => {
      if (this._captures?.get(key) !== entry) return;
      entry.state = 'failed';
      this._syncSnapshots();
    }, HC_CAPTURE_WAIT_MS);
  }

  _stopSnapshots() {
    clearInterval(this._snapTimer);
    this._snapTimer = null;
  }

  // A badge: an icon, or the red live dot when icon is null.
  _chip(cls, attrs, icon, label, title) {
    const mark = icon ? `<ha-icon icon="${icon}"></ha-icon>` : '<span class="dot"></span>';
    // No label: the icon alone (its meaning in the tooltip and the aria-label)
    return (
      `<span class="chip ${cls}${label ? '' : ' solo-icon'}" ${attrs} role="button" tabindex="0" title="${hcEsc(title)}">` +
      `${mark}${label ? `<span>${hcEsc(label)}</span>` : ''}</span>`
    );
  }

  _renderHead(cams, visible, hd) {
    const c = this._config;
    // A single camera: its name is the title, and its badge says what a tap does.
    const single = cams.length === 1;
    let title = c.title;
    if (title == null || title === '') title = single ? cams[0].name : this._t('title');
    const hidden = cams.length - visible.length;

    let summary = '';
    if (c.show_summary && cams.length) {
      if (!visible.length) summary = this._t(single ? 'one_hidden' : 'all_hidden');
      else if (!single) {
        summary = hcPlaySummary(this._playCounts(visible), (k, v) => this._t(k, v)) || this._t('camera_count', { n: visible.length });
        if (hidden) summary += ` · ${this._t(hidden > 1 ? 'hidden_many' : 'hidden_one', { n: hidden })}`;
      }
    }

    // HD / SD as a two-way switch: both options shown, the current one raised.
    const opt = (q, on) =>
      `<span class="opt${on ? ' on' : ''}" data-quality="${q}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}">${this._t(q)}</span>`;
    const quality = `<span class="seg" role="radiogroup" title="${hcEsc(this._t('quality_hint'))}">${opt('hd', hd)}${opt('sd', !hd)}</span>`;

    // Lock icon by state; a spinning icon while the switch toggled from the card has not answered yet.
    const lock = (cam) => {
      const target = this._target(cam);
      if (this._isPending(target)) return { cls: 'pending', icon: 'mdi:loading', title: this._t('pending') };
      // Its switch unavailable (camera offline): a tap would do nothing, the badge says so instead of "visible".
      if (!this._usable(target)) return { cls: 'dis', icon: 'mdi:cancel', title: this._t('privacy_unavailable', { c: cam.name }) };
      const off = this._hidden(cam);
      return {
        cls: off ? 'private' : 'exposed',
        icon: off ? 'mdi:eye-lock' : 'mdi:eye-lock-open',
        title: this._t(off ? 'privacy_on' : 'privacy_off', { c: cam.name }),
      };
    };
    // Badges: a live camera shows the red dot, a hidden one its lock.
    const badgeIcon = (l) => (l.cls === 'exposed' ? null : l.icon);
    // Its detection notifications switch (`notify`): a bell, struck through while off. It never hides the camera.
    const bell = (cam) => {
      if (this._isPending(cam.notify)) return { cls: 'pending', icon: 'mdi:loading', title: this._t('pending') };
      if (!this._usable(cam.notify)) return { cls: 'dis', icon: 'mdi:bell-cancel', title: this._t('notify_unavailable', { c: cam.name }) };
      const on = this._state(cam.notify) === 'on';
      return {
        cls: on ? 'notify' : 'mute',
        icon: on ? 'mdi:bell' : 'mdi:bell-off',
        title: this._t(on ? 'notify_on' : 'notify_off', { c: cam.name }),
      };
    };
    const attrsOf = (id, l, extra = '') => `data-toggle="${hcEsc(id)}"${l.cls === 'dis' ? ' aria-disabled="true"' : ''}${extra}`;

    let badges = '';
    if (c.show_badges) {
      badges = cams
        .filter((cam) => cam.privacy || cam.power || cam.notify)
        .map((cam) => {
          let out = '';
          const lockable = cam.privacy || cam.power;
          if (lockable) {
            const l = lock(cam);
            const label = single ? this._t(this._hidden(cam) ? 'enable' : 'disable') : cam.short;
            // On the wall, the badge of a camera in motion turns amber (toggled in place by _syncMotion)
            const motion = this._wall && cam.motion.length ? ` data-motion="${hcEsc(cam.motion.join(' '))}"` : '';
            out += this._chip(l.cls, attrsOf(this._target(cam), l, motion), badgeIcon(l), label, l.title);
          }
          if (cam.notify) {
            // Right after the camera's privacy badge, the bell alone (its camera named in the tooltip); the
            // camera's short name when it has no privacy badge to sit by.
            const b = bell(cam);
            const label = lockable ? '' : single ? this._t('notifications') : cam.short;
            out += this._chip(`bell ${b.cls}`, `${attrsOf(cam.notify, b)} aria-label="${hcEsc(b.title)}"`, b.icon, label, b.title);
          }
          // Both: one joined pill that wraps as a whole, so the bell never strays from its camera's badge.
          return lockable && cam.notify ? `<span class="pair">${out}</span>` : out;
        })
        .join('');
    }

    // A single camera with a toggle: the toggle sits on the right of the title, the quality under it
    // (only while the camera films: once it is hidden, the line says so instead).
    // No camera on screen: nothing to choose a quality for.
    let right = visible.length ? quality : '';
    let side = '';
    let sub = summary ? `<div class="summary">${hcEsc(summary)}</div>` : '';
    if (single && badges && !this._wall) {
      // Icon only, the size of the header icon; the text stays in the tooltip and for screen readers.
      // Same marks as the badges: the red live dot while the camera films, the lock while it is hidden.
      const cam = cams[0];
      const round = (cls, id, l, label, icon) =>
        `<span class="toggle ${cls}" ${attrsOf(id, l)} role="button" tabindex="0"` +
        ` title="${hcEsc(label)}" aria-label="${hcEsc(label)}">` +
        `${icon ? `<ha-icon icon="${icon}"></ha-icon>` : '<span class="dot"></span>'}</span>`;
      right = '';
      // The notifications bell first, then the privacy toggle at the card's edge, where it always was.
      if (cam.notify) {
        const b = bell(cam);
        side += round(`bell ${b.cls}`, cam.notify, b, b.title, b.icon);
      }
      if (cam.privacy || cam.power) {
        const l = lock(cam);
        const label = l.cls === 'pending' || l.cls === 'dis' ? l.title : this._t(this._hidden(cam) ? 'enable' : 'disable');
        side += round(l.cls, this._target(cam), l, label, badgeIcon(l));
      }
      if (visible.length) sub = `<div class="chips sub">${quality}</div>`;
      badges = '';
    }
    // Compact view (mini card): the title and its status only; the toggles and HD / SD are in the full view.
    if (this._compact()) {
      right = '';
      side = '';
      badges = '';
      sub = summary ? `<div class="summary">${hcEsc(summary)}</div>` : '';
    }

    // The header's status: its icon's colour, and the illustration's picture.
    const state = this._headState(cams, visible);
    // Every camera on screen unavailable: the pill says so, a count of live cameras would contradict it.
    if (state === 'offline' && sub.startsWith('<div class="summary">')) sub = '';

    const head = this.shadowRoot.querySelector('.head');
    // Replacing the header drops the keyboard focus (HD/SD toggled, a badge tapped): remember which
    // control held it, and give it back to its replacement.
    const focused = this.shadowRoot.activeElement;
    const kind = head.contains(focused) && (focused.dataset?.quality ? 'quality' : focused.dataset?.toggle ? 'toggle' : null);
    // Video wall too: the illustrated header, as a card of its own above the wall (see the styles)
    this._renderHeader(head, { title, right, side, sub, badges, state, scene: this._scene(cams), heard: state === 'motion' ? this._heard(visible) : null });
    if (kind) {
      for (const el of head.querySelectorAll(`[data-${kind}]`)) {
        if (el.dataset[kind] !== focused.dataset[kind]) continue;
        el.focus({ preventScroll: true });
        break;
      }
    }
  }

  // The place the header's picture shows (`scene`). Worked out again only with the registries or the cameras' names: the
  // cameras are read at every update.
  _scene(cams) {
    const h = this._hass;
    const key = cams.map((cam) => `${cam.camera} ${cam.name} ${cam.sound}`).join('\n');
    const m = this._sceneMemo;
    if (m && m.key === key && m.config === this._config && m.entities === h.entities && m.devices === h.devices && m.areas === h.areas) return m.kind;
    this._sceneMemo = { key, config: this._config, entities: h.entities, devices: h.devices, areas: h.areas, kind: hcSceneKind(h, this._config, cams) };
    return this._sceneMemo.kind;
  }

  // What the header shows: offline (no camera, or every camera on screen unavailable), privacy (every camera
  // hidden), motion (a motion sensor of a camera on screen is on), live (a stream plays), connecting (none plays
  // yet), still (pictures only) or paused (an event's clip plays instead).
  _headState(cams, visible) {
    if (cams.length && !visible.length) return 'privacy';
    const up = visible.filter((cam) => this._usable(cam.camera));
    if (!up.length) return 'offline';
    // A sound heard (a baby crying…) is an alert too: the header turns amber as for a motion
    if (this._heard(up)) return 'motion';
    if (this._config.show_motion !== false && up.some((cam) => [...cam.motion, ...(cam.detect || [])].some((id) => this._state(id) === 'on'))) return 'motion';
    const plays = up.map((cam) => this._playState(cam));
    return ['live', 'connecting', 'still', 'paused'].find((s) => plays.includes(s)) || 'connecting';
  }

  // What a camera's image is now: 'live' once its player shows the stream, 'connecting' until then (and again when the
  // stream drops), 'still' for pictures (the compact view, a camera without a stream), 'paused' while its tile is
  // out of sight. Told by the players themselves: nothing more is asked of the cameras.
  _playState(cam) {
    if (this._compact()) return 'still';
    const tile = this._tiles?.get(cam.key);
    if (!tile) return 'connecting';
    if (tile._clip || this._paused(tile) || this._held(tile)) return 'paused';
    if (tile.classList.contains('loading') || !tile._stream.stateObj) return 'connecting';
    return tile._stream.kind === 'still' ? 'still' : 'live';
  }

  // How many cameras play, and how many are still connecting.
  _playCounts(visible) {
    const plays = visible.filter((cam) => this._usable(cam.camera)).map((cam) => this._playState(cam));
    const count = (state) => plays.filter((s) => s === state).length;
    return { live: count('live'), connecting: count('connecting') };
  }

  // A tile starts or stops playing: its own label, the card's header and the panel's top bar follow.
  _setLoading(tile, on) {
    tile.classList.toggle('loading', on);
    this._renderLabel(tile);
    if (this._playQueued) return;
    this._playQueued = true;
    queueMicrotask(() => {
      this._playQueued = false;
      this._update();
      this.dispatchEvent(new Event('hc-play-changed'));
    });
  }

  // A single camera already has its name as the card title: its image says whether it is live.
  _renderLabel(tile) {
    const text = tile.querySelector('.label .text');
    if (!text || !tile._cam) return;
    const key = tile.classList.contains('loading') ? 'connecting' : tile._stream?.kind === 'still' ? 'snapshot' : 'live';
    const label = tile._single && !tile.classList.contains('held') ? this._t(key) : tile._cam.name;
    if (text.textContent !== label) text.textContent = label;
  }

  // The card's own header: icon, title with HD / SD, status line, then the privacy badges. With the illustration
  // (default), the icon and the titles sit left of a camera drawn in its place (`scene`) and the header's state.
  _renderHeader(head, { title, right, side, sub, badges, state, scene, heard }) {
    const c = this._config;
    // show_header: false (the Cameras panel, whose top bar carries the title, status and HD / SD): the privacy
    // badges alone
    if (c.show_header === false) {
      hcMorph(head, badges ? `<div class="chips badges">${badges}</div>` : '');
      return;
    }
    const zoom = this._zoomButton();
    const open = this._openPanel();
    // The status pill right after the title, in the icon's colour: live, connecting, snapshot (still pictures), motion,
    // private (every camera hidden) or unavailable.
    // A sound heard (a baby crying…) says what it is, over a motion.
    const label = heard ? this._t(`heard_${heard}`) : this._t({ connecting: 'connecting', still: 'snapshot', motion: 'motion', privacy: 'st_private', offline: 'unavailable' }[state] || 'live');
    // While an event's clip plays, the picture is neither live nor connecting: no pill, as in the panel's top bar.
    const pill = state === 'paused' ? '' : `<span class="stpill ${state}" role="status" title="${hcEsc(label)}" aria-label="${hcEsc(label)}"><span class="sdot"></span><span class="st-text">${hcEsc(label)}</span></span>`;
    const banner = c.illustration !== false;
    // On the picture, HD / SD goes after the summary: the title and its pill have the first line
    if (banner && right) {
      sub = `<div class="subrow">${sub}<div class="chips">${right}</div></div>`;
      right = '';
    }
    const night = banner && hcIsNight(this._hass, c);
    const row =
      `<div class="header"><div class="hicon ${state}"><ha-icon icon="${hcEsc(c.icon || 'mdi:cctv')}"></ha-icon></div>` +
      `<div class="titles"><div class="tstack"><div class="name-row"><div class="name">${hcEsc(title)}</div>${pill}<div class="chips">${right}</div></div>` +
      sub +
      `</div></div>${side}`;
    const top = banner
      ? `<div class="banner${night ? ' night' : ''}${zoom || open ? ' zoomable' : ''}${zoom && open ? ' two' : ''} s-${scene}">` +
        `${hcSceneSvg(['connecting', 'still', 'paused'].includes(state) ? 'live' : state, this._uid, { scene, night, heard })}${row}</div>${open}${zoom}</div>`
      : `${row}${open}${zoom}</div>`;
    hcMorph(head, top + (badges ? `<div class="chips badges">${badges}</div>` : ''));
    this._fitPill();
  }

  // The grid of tiles, one per visible camera. Tiles are kept across renders and only added or removed
  // where needed: a tile that stays in place keeps its stream running (moving a player reconnects it).
  // count: cameras the card shows (entries without a camera entity are skipped), as in the header.
  _renderView(visible, hd, count) {
    this._viewRendered = true;
    const view = this.shadowRoot.querySelector('.view');
    if (!this._tiles) this._tiles = new Map();
    // Back from the compact view: its thumbnails give way to the grid.
    if (view.querySelector('.thumbs')) view.replaceChildren();
    if (!visible.length) {
      this._dropTiles();
      const n = count;
      // Every camera hidden: what brings one back, where the grid would be. A lone camera needs no hint:
      // the header's toggle already says Enable, so nothing shows under it.
      if (n > 1 && this._config.show_badges) {
        view.innerHTML =
          `<div class="asleep"><ha-icon icon="mdi:eye-lock"></ha-icon>` +
          `<span>${hcEsc(this._t('hint_all'))}</span></div>`;
      } else {
        view.innerHTML = n
          ? ''
          : `<div class="empty"><ha-icon icon="mdi:cctv-off"></ha-icon>${hcEsc(this._t('no_cameras'))}</div>`;
      }
      return;
    }
    this._streamEntity = visible[0].camera;
    this._loadStream();
    let grid = view.querySelector('.grid');
    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'grid';
      view.replaceChildren(grid);
    }
    // The wall fits as many tiles of at least 360 px as the width takes (one per row on a phone)
    const cols = this._wall && !this._columnsSet ? 0 : hcColumns(this._config, visible.length);
    grid.style.gridTemplateColumns = cols
      ? `repeat(${cols}, minmax(0, 1fr))`
      : 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))';
    grid.classList.toggle('has-2cols', cols >= 2);
    grid.classList.toggle('has-3cols', cols >= 3);
    this._grid = { el: grid, columns: grid.style.gridTemplateColumns };
    grid.style.setProperty('--hc-ratio', String(hcRatio(this._config.aspect_ratio)));

    const keys = new Set(visible.map((cam) => cam.key));
    for (const [key, tile] of this._tiles) {
      if (keys.has(key)) continue;
      this._dropTile(tile);
      tile.remove();
      this._tiles.delete(key);
    }
    visible.forEach((cam, i) => {
      let tile = this._tiles.get(cam.key);
      if (!tile) {
        tile = this._tile();
        this._tiles.set(cam.key, tile);
        this._tileObserver?.observe(tile);
      }
      this._fillTile(tile, cam, hd, count === 1);
      if (grid.children[i] !== tile) grid.insertBefore(tile, grid.children[i] || null);
    });
    this._syncTiles();
    this._fitWall();
  }

  // Every tile goes (all cameras hidden, or the compact view): their players close with them.
  _dropTiles() {
    for (const tile of this._tiles?.values() || []) this._dropTile(tile);
    this._tiles?.clear();
    this._streamEntity = null;
  }

  _clearTileTimers(tile) {
    for (const el of tile.querySelectorAll('.btn, .presetsel, .fullbar select')) {
      clearTimeout(el._sentTimer);
      clearTimeout(el._busyTimer);
      el._sentTimer = null;
      el._busyTimer = null;
    }
  }

  // A tile leaving the grid: it gives back the page scroll if it covered the screen, and stops a held arrow.
  _dropTile(tile) {
    this._stopClip(tile, true);
    clearTimeout(tile._tap);
    tile._tap = null;
    if (tile === this._pseudo) this._setPseudo(tile, false);
    this._fullQuality(tile, false);
    tile._idle.stop();
    tile._lens2.stop();
    this._tileObserver?.unobserve(tile);
    clearTimeout(tile._leave);
    this._clearTileTimers(tile);
    if (this._repeatBtn && tile.contains(this._repeatBtn)) this._stopRepeat();
  }

  _tile() {
    const tile = document.createElement('div');
    tile.className = 'tile';
    // A group of controls; the image itself is a button (.open) under the other buttons, never around them.
    tile.setAttribute('role', 'group');
    tile.innerHTML =
      '<div class="na"><ha-icon icon="mdi:cctv-off"></ha-icon><span></span></div><div class="spin"></div><div class="hold"></div>' +
      '<div class="label"><span class="dot"></span><span class="text"></span><span class="mot" role="img"><ha-icon icon="mdi:motion-sensor"></ha-icon></span>' + HC_SOUND_MARK + '<span class="bat" hidden></span><span class="slp" hidden><ha-icon icon="mdi:sleep"></ha-icon></span><span class="wif" hidden><ha-icon icon="mdi:wifi-strength-alert-outline"></ha-icon></span><span class="kind" hidden></span></div>' +
      '<span class="open" data-action="open" role="button" tabindex="0"></span>' +
      '<div class="fdown" hidden><ha-icon icon="mdi:alert"></ha-icon><span></span></div>' +
      '<div class="tools"></div><div class="pad"></div><div class="lens" role="group"></div>' +
      '<span class="btn unzoom" data-action="unzoom" role="button" tabindex="0" hidden></span>';
    const stream = document.createElement('hc-camera-stream');
    stream.muted = true;
    stream.fitMode = 'cover';
    tile.prepend(stream);
    tile._stream = stream;
    tile._audio = false;
    const badge = tile.querySelector('.unzoom');
    tile._zoom = new HcTileZoom(tile, stream, {
      full: () => this._fullscreen(tile),
      changed: (k) => {
        badge.hidden = k === 1;
        badge.textContent = `${k.toLocaleString(this._lang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
      },
      // Not a tap followed by a fullscreen under the finger
      gesture: () => {
        clearTimeout(tile._tap);
        tile._tap = null;
      },
    });
    tile._talk = new HcTalk(stream, {
      button: () => tile.querySelector('.btn.talk'),
      hear: () => this._hear(tile),
    });
    tile._lens2 = new HcLensInset(tile, {
      swap: () => this._swapLens(tile),
      fold: (fold) => this._foldLens(tile, fold),
      every: () => this._snapEvery(),
      url: (cam, at) => this._stillUrl(this._snapEntity(cam), at),
    });
    tile.querySelector('.tools').before(tile._lens2.el);
    // The button comes and goes with the player that can take the microphone
    stream.addEventListener('hc-player', () => this._renderTools(tile));
    tile._idle = new HcTileIdle(tile, {
      after: () => Math.max(0, Number(this._config.overlay_timeout) || 0) * 1000,
      busy: () => !!tile._clip || ['asking', 'set-open'].some((k) => tile.classList.contains(k)) || !!tile._lensDrag || tile._talk.held || (!!this._repeatBtn && tile.contains(this._repeatBtn)),
    });
    tile.addEventListener('fullscreenchange', () => this._fullscreenChanged(tile));
    tile.addEventListener('webkitfullscreenchange', () => this._fullscreenChanged(tile));
    // The players report their first frame (load) and whether the stream carries sound (streams).
    hcWatchPlay(stream, () => stream.media(), (on) => (on || stream.stateObj) && this._setLoading(tile, !on));
    tile.addEventListener('streams', (ev) => {
      if (!ev.detail?.hasAudio || tile._audio) return;
      tile._audio = true;
      this._renderTools(tile);
    });
    // Home Assistant's WebRTC player drops the sound of a muted session (it never adds its audio track), so
    // a muted WebRTC stream always says it has none: G.711 cameras (Tapo C2xx…), whose sound only WebRTC
    // plays, never got the button. A camera that can play WebRTC gets it, as soon as its capabilities are
    // known (whichever player is shown first); unmuting it plays the stream again (_replay) so that the
    // new session keeps its sound.
    const webRtc = (on) => {
      if (!on || tile._webrtc) return;
      tile._webrtc = true;
      if (tile._audio) return;
      tile._audio = true;
      this._renderTools(tile);
    };
    tile.addEventListener('camera-capabilities-changed', (ev) =>
      webRtc(!!ev.detail?.capabilities?.frontend_stream_types?.includes('web_rtc')),
    );
    tile.addEventListener('stream-type-changed', (ev) => {
      tile._stream._type = ev.detail?.type;
      webRtc(ev.detail?.type === 'web_rtc');
      this._renderKind(tile);
    });
    tile.addEventListener('load', () => this._renderKind(tile));
    // Fullscreen: a horizontal swipe of one finger, or of the mouse, goes to the next camera
    let sw = null;
    const openEl = tile.querySelector('.open');
    openEl.addEventListener('pointerdown', (ev) => {
      const one = ev.isPrimary && !(ev.button > 0) && this._fullscreen(tile) && tile._zoom.k === 1;
      sw = one ? { x: ev.clientX, y: ev.clientY, id: ev.pointerId } : null;
    });
    openEl.addEventListener('pointerup', (ev) => {
      if (!sw || ev.pointerId !== sw.id) return;
      const dx = ev.clientX - sw.x;
      const dy = ev.clientY - sw.y;
      sw = null;
      if (!this._fullscreen(tile) || tile._zoom.k !== 1) return;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) {
        clearTimeout(tile._tap);
        tile._tap = null;
        // A mouse sends a click after it, which is no tap on either camera
        this._swiped = ev.timeStamp;
        this._stepFullscreen(tile, dx < 0 ? 1 : -1);
      }
    });
    openEl.addEventListener('pointercancel', () => {
      sw = null;
    });
    return tile;
  }

  // Name and buttons of a tile; the stream element itself is left alone.
  _fillTile(tile, cam, hd, single) {
    tile._cam = cam;
    tile._hd = hd;
    this._pickStream(tile);
    tile.classList.toggle('no-name', this._bare.has('name'));
    tile.classList.toggle('featured', !!cam.featured && !single);
    tile.dataset.cam = cam.key;
    tile.setAttribute('aria-label', cam.name);
    tile.querySelector('.open').title = cam.name;
    tile._single = single;
    this._renderLabel(tile);
    const unzoom = tile.querySelector('.unzoom');
    unzoom.title = this._t('zoom_reset');
    unzoom.setAttribute('aria-label', this._t('zoom_reset'));
    // Frigate unavailable: said on the image of the camera that stands for it, or in place of the image
    tile.querySelector('.na span').textContent = this._t(cam.down ? 'frigate_down' : 'unavailable');
    tile.querySelector('.fdown').hidden = !cam.down;
    tile.querySelector('.fdown span').textContent = this._t('frigate_down');
    tile.dataset.motion = cam.motion.join(' ');
    tile.dataset.detect = (cam.detect || []).join(' ');
    tile.dataset.sound = cam.sound.join(' ');
    tile.querySelector('.mot').setAttribute('aria-label', this._t('motion'));
    if (!this._fullscreen(tile)) tile._stream.aspectRatio = hcRatio(this._config.aspect_ratio);
    this._renderTools(tile);
    this._renderKind(tile);
    tile._lens2.render(this._lang(), cam.lenses && hcLensView(cam.lenses[0].asked).fold);
    tile._idle.wake();
  }

  // ── The second lens of a tile (dual-lens.js) ──
  // A camera's still picture, `at` a time; null while it is unavailable
  _stillUrl(entity, at) {
    const st = this._hass?.states?.[entity];
    if (!st || st.state === 'unavailable') return null;
    const pic = st.attributes?.entity_picture || `/api/camera_proxy/${entity}`;
    return `${pic}${pic.includes('?') ? '&' : '?'}_t=${at}`;
  }

  _foldLens(tile, fold) {
    hcLensView(tile._cam.lenses[0].asked, { fold });
    tile._lens2.render(this._lang(), fold);
    this._syncTiles();
    // The button pressed is gone: the focus goes to the one in its place
    tile._lens2.el.querySelector(fold ? '.lpill' : '.inset').focus({ preventScroll: true });
  }

  // The other lens large and live, in the same player; the sound stays on
  async _swapLens(tile) {
    if (tile === this._pipTile) await this._togglePip(tile);
    const cam = tile._cam;
    if (!cam?.lenses) return;
    // Each lens its own quality select: the fullscreen quality moves to the other one's. A select for both stays as it is
    const other = this._fullscreen(tile) && cam.lenses[1 - cam.big].quality !== cam.quality;
    this._stopRepeat();
    if (other) this._fullQuality(tile, false);
    tile._zoom.reset();
    tile._keepSound = true;
    hcLensView(cam.lenses[0].asked, { swap: !cam.big });
    this._camsMemo = null;
    this._update();
    if (other) this._fullQuality(tile, true);
  }

  // ── The stream of a tile (#148) ──
  // hd or sd, the stream of a camera in fullscreen: picked there, else `fullscreen_quality`; null: the grid's.
  _fullWant(tile) {
    if (tile._pick) return tile._pick;
    const q = String(this._config.fullscreen_quality || '').toLowerCase();
    return q === 'hd' || q === 'sd' ? q : null;
  }

  // The camera entity and the Frigate stream a tile plays, in the grid's quality or the fullscreen one. In picture in
  // picture, the stream stays as it is: another one would close the window. `same`: the camera was playing in its other
  // stream, its sound goes on.
  _pickStream(tile, same = false) {
    const cam = tile._cam;
    if (!cam) return;
    const want = this._fullWant(tile);
    const full = want && this._fullscreen(tile);
    if (want && tile === this._pipTile && tile._entity) return;
    const hd = full ? want === 'hd' : tile._hd && (!this._light() || this._fullscreen(tile));
    const entity = hd || !cam.sd ? cam.camera : cam.sd;
    const frigate = this._frigateSource(cam, hd);
    if (same && entity !== tile._entity) tile._keepSound = true;
    tile._entity = entity;
    tile._stream.frigate = frigate;
  }

  // A camera that switches its stream itself (Tapo Cameras): its own select goes to the fullscreen quality, and back to
  // what it was on the way out, for every viewer.
  _fullQuality(tile, on) {
    const want = this._fullWant(tile);
    const id = tile._cam?.quality;
    if (on) {
      if (!want || !id || tile._before || !this._usable(id) || this._state(id) === want) return;
      tile._before = { id, option: this._state(id) };
      this._call('select', 'select_option', { entity_id: id, option: want }).catch(() => {});
    } else if (tile._before && tile !== this._pipTile) {
      const { id: entity_id, option } = tile._before;
      tile._before = null;
      this._call('select', 'select_option', { entity_id, option }).catch(() => {});
    }
  }

  // HD or SD picked in fullscreen: for this camera, until it leaves fullscreen.
  _pickQuality(tile, q) {
    if (q === this._fullShown(tile)) return;
    tile._pick = q;
    const id = tile._cam.quality;
    if (id && this._usable(id)) {
      tile._before ||= { id, option: this._state(id) };
      this._call('select', 'select_option', { entity_id: id, option: q }).catch(() => {});
    }
    this._pickStream(tile, true);
    this._syncTiles();
  }

  // The quality a tile shows in fullscreen
  _fullShown(tile) {
    const id = tile._cam?.quality;
    if (!tile._pick && id && this._usable(id)) return this._state(id) === 'sd' ? 'sd' : 'hd';
    return this._fullWant(tile) || (tile._hd ? 'hd' : 'sd');
  }

  // Its HD / SD switch there: only for a camera that has both
  _renderFullQuality(tile, full) {
    const cam = tile._cam;
    const has = full && !this._bare.has('quality') && !!(cam.sd || cam.sdStream || cam.quality);
    let el = tile.querySelector('.fullq');
    if (!has) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'fullq';
      el.setAttribute('role', 'group');
      tile.querySelector('.label').append(el);
    }
    el.setAttribute('aria-label', this._t('quality_hint'));
    el.innerHTML = ['hd', 'sd']
      .map((q) => `<span class="fq" data-action="fullq" data-q="${q}" role="button" tabindex="0">${hcEsc(this._t(q))}</span>`)
      .join('');
    this._syncFullQuality(tile);
  }

  _syncFullQuality(tile) {
    const on = tile.querySelector('.fullq') ? this._fullShown(tile) : null;
    if (!on) return;
    for (const b of tile.querySelectorAll('.fq')) {
      b.classList.toggle('on', b.dataset.q === on);
      b.setAttribute('aria-pressed', String(b.dataset.q === on));
    }
  }

  // Buttons of a tile: pan & tilt, sound (when the stream has some), and the camera dialog. In
  // fullscreen: sound and an exit button; the arrows are always shown there, and the dialog would open
  // behind the fullscreen tile.
  _renderTools(tile) {
    const cam = tile._cam;
    if (!cam) return;
    const full = this._fullscreen(tile);
    const frigateUrl = this._frigateUrl(cam);
    const presets = cam.ptz && cam.preset ? this._hass?.states?.[cam.preset]?.attributes?.options || [] : [];
    const replies = cam.reply ? this._hass?.states?.[cam.reply]?.attributes?.options || [] : [];
    // The camera's settings, in fullscreen only: behind one button
    const fullSels = full
      ? [
          ['dnsl', cam.dayNight, 'cam_day_night'],
          ['flmsl', cam.floodlightMode, 'cam_lamp_mode'],
          ['arsl', cam.autoReply, 'cam_auto_reply'],
        ]
          .map(([cls, id, key]) => [cls, id, key, id ? this._options(id) : []])
          .filter(([, , , opts]) => opts.length)
      : [];
    const chime = full && cam.chime ? cam.chime : null;
    const talk = tile._stream.canTalk && !this._bare.has('talk');
    const sig = JSON.stringify([this._lang(), [...this._bare], talk, cam.ptz, cam.lens, full, tile._audio, frigateUrl, cam.switches, cam.mrec, cam.light, cam.track, cam.siren, cam.preset, presets, cam.reply, replies, fullSels, chime, !!(cam.sd || cam.sdStream || cam.quality)]);
    if (sig === tile._toolsSig) return;
    tile._toolsSig = sig;
    this._renderFullQuality(tile, full);

    tile.querySelector('.open').setAttribute('aria-label', full ? this._t('exit_fullscreen') : this._t('open', { c: cam.name }));
    const btn = (cls, attrs, icon, label) =>
      `<span class="btn ${cls}" ${attrs} role="button" tabindex="0" title="${hcEsc(label)}" aria-label="${hcEsc(label)}">` +
      `<ha-icon icon="${icon}"></ha-icon></span>`;
    let tools = '';
    if (cam.ptz && !full) tools += btn('ptz', 'data-action="ptz"', 'mdi:arrow-all', this._t('ptz'));
    else if (cam.lens && !full) tools += btn('ptz', 'data-action="ptz"', 'mdi:magnify-plus-outline', this._t('lens'));
    if (tile._audio && !this._bare.has('sound')) tools += btn('sound', 'data-action="sound"', 'mdi:volume-off', this._t('sound_on'));
    if (hcPipSupported() && !this._bare.has('pip')) tools += btn('pip', 'data-action="pip"', 'mdi:picture-in-picture-bottom-right', this._t('pip'));
    if (frigateUrl && !full) tools += btn('frigate', 'data-action="frigate"', 'mdi:open-in-new', this._t('open_frigate'));
    if (fullSels.length || chime) tools += btn('cset', 'data-action="cset" aria-expanded="false"', 'mdi:tune-variant', this._t('cam_settings'));
    if (full) tools += btn('full', 'data-action="fullscreen"', 'mdi:fullscreen-exit', this._t('exit_fullscreen'));
    else if (!this._bare.has('details')) tools += btn('details', 'data-action="details"', 'mdi:information-outline', this._t('details'));
    tile.querySelector('.tools').innerHTML = tools;
    tile.querySelector('.pad').innerHTML = cam.ptz
      ? HC_PTZ_DIRS.filter((d) => cam.ptz[d])
          .map((d) =>
            btn(
              `move ${d}`,
              `data-action="move" data-dir="${d}" data-entity="${hcEsc(cam.ptz[d])}"` +
                (cam.ptz.service ? ` data-service="${cam.ptz.service}"` : '') +
                (cam.ptz.stop ? ` data-stop="${hcEsc(cam.ptz.stop)}"` : '') +
                (cam.ptz.service === 'frigate' || cam.ptz.stop ? ' data-cont="1"' : ''),
              HC_PTZ_ICONS[d],
              this._t(`move_${d}`),
            ),
          )
          .join('') +
        (cam.ptz.guard
          ? btn(
              'move guard',
              `data-action="guard" data-entity="${hcEsc(cam.ptz.guard)}"`,
              'mdi:home-outline',
              this._t('ptz_guard'),
            )
          : '')
      : '';
    this._renderLens(tile, cam.lens);
    let frs = tile.querySelector('.frs');
    if (!frs) {
      frs = document.createElement('div');
      frs.className = 'frs';
      tile.querySelector('.pad').before(frs);
    }
    // Frigate's switches, then the camera's own: its lamp (a baby camera's night light, a spotlight, a floodlight), its
    // auto tracking and its alarm
    const switches = [...cam.switches, ['mrec', cam.mrec], ['light', cam.light], ['track', cam.track], ['patrol', cam.ptz?.patrol], ['siren', cam.siren]].filter(([, e]) => e);
    const hasReply = !presets.length && replies.length > 0;
    const rlabel = hasReply ? this._t('cam_reply') : '';
    const icon = (action, entity) =>
      action === 'light' ? HC_LIGHT_ICONS[hcLightKind(this._hass, entity)] : HC_SWITCH_ICONS[action];
    frs.innerHTML =
      (talk ? btn('talk', 'data-action="talk" aria-pressed="false"', 'mdi:microphone', this._t('hold_talk')) : '') +
      switches.map(([action, entity]) => btn(action, `data-action="${action}" data-entity="${hcEsc(entity)}"`, icon(action, entity), '')).join('') +
      (hasReply ? btn('reply', 'data-action="reply"', 'mdi:message-reply-text-outline', rlabel) : '');
    tile._talk.sync();
    // In fullscreen, the talk button is larger
    const corner = switches.length + (hasReply ? 1 : 0) + (talk ? (full ? 1.4 : 1) : 0);
    tile.classList.toggle('has-frs', corner > 0);
    // The name stops before as many buttons as there are
    tile.style.setProperty('--frs-n', String(corner));
    if (!cam.siren) this._sirenAsk(tile, null);
    // Preset positions with the arrows (Reolink's PTZ preset select)
    let sel = tile.querySelector('.presetsel');
    if (presets.length) {
      if (!sel) {
        sel = document.createElement('select');
        sel.className = 'presetsel';
        tile.querySelector('.pad').before(sel);
      }
      sel.dataset.preset = cam.preset;
      sel.setAttribute('aria-label', this._t('ptz_preset'));
      sel.innerHTML =
        `<option value="" disabled selected>${hcEsc(this._t('ptz_preset'))}</option>` +
        presets.map((o) => `<option value="${hcEsc(o)}">${hcEsc(o)}</option>`).join('');
    } else sel?.remove();
    // Quick reply messages (Reolink doorbell), when there is no PTZ preset list in that corner
    let rsel = tile.querySelector('.replysel');
    if (hasReply) {
      if (!rsel) {
        rsel = document.createElement('select');
        rsel.className = 'replysel';
        tile.querySelector('.pad').before(rsel);
      }
      rsel.dataset.reply = cam.reply;
      rsel.setAttribute('aria-label', rlabel);
      rsel.innerHTML =
        `<option value="" disabled selected>${hcEsc(rlabel)}</option>` +
        replies.map((o) => `<option value="${hcEsc(o)}">${hcEsc(o)}</option>`).join('');
    } else {
      rsel?.remove();
      tile.classList.remove('reply-open');
    }
    tile.classList.toggle('has-ptz', !!cam.ptz);
    tile.classList.toggle('has-lens', !!cam.lens);
    let fbar = tile.querySelector('.fullbar');
    if (fullSels.length || chime) {
      if (!fbar) {
        fbar = document.createElement('div');
        fbar.className = 'fullbar';
        fbar.setAttribute('role', 'group');
        tile.querySelector('.pad').before(fbar);
      }
      fbar.setAttribute('aria-label', this._t('cam_settings'));
      fbar.innerHTML =
        fullSels
          .map(([cls, id, key, opts]) => `<label><span>${hcEsc(this._t(key))}</span><select class="${cls}" data-select="${hcEsc(id)}">${opts.map(([o, text]) => `<option value="${hcEsc(o)}">${hcEsc(text)}</option>`).join('')}</select></label>`)
          .join('') + (chime ? `<div class="row"><span>${hcEsc(this._t('cam_chime'))}</span>${btn('chime', `data-action="chime" data-entity="${hcEsc(chime)}"`, 'mdi:bell-ring-outline', '')}</div>` : '');
    } else {
      fbar?.remove();
      tile.classList.remove('set-open');
    }
    tile.querySelector('.btn.cset')?.setAttribute('aria-expanded', String(tile.classList.contains('set-open')));
    if (!cam.ptz && !cam.lens) tile.classList.remove('ptz-open');
    this._soundIcon(tile);
    this._syncPtz(tile);
    this._syncFrigate(tile);
  }

  // Live state of every tile: the camera's state object, and which PTZ buttons can be pressed.
  // While the page is hidden (other tab, phone locked) or the card off screen, the players are emptied,
  // which closes the streams; they connect again once it shows.
  _syncTiles() {
    if (!this._tiles || !this._hass) return;
    for (const tile of this._tiles.values()) {
      const paused = this._paused(tile);
      const st = this._hass.states[tile._entity];
      const ok = !!st && st.state !== 'unavailable';
      tile.classList.toggle('off', !ok);
      if (!ok) {
        const cam = tile._cam;
        const sleepOn = !!cam?.sleep && this._state(cam.sleep) === 'on';
        const naIcon = sleepOn ? 'mdi:sleep' : 'mdi:cctv-off';
        const naText = this._t(sleepOn ? 'cam_asleep' : cam?.down ? 'frigate_down' : 'unavailable');
        const naI = tile.querySelector('.na ha-icon');
        const naS = tile.querySelector('.na span');
        if (naI && naI.getAttribute('icon') !== naIcon) naI.setAttribute('icon', naIcon);
        if (naS && naS.textContent !== naText) naS.textContent = naText;
      }
      if (!ok && tile._zoom.k > 1) tile._zoom.reset();
      const stream = tile._stream;
      // Older Home Assistant versions take hass; newer ones read it from the page (Lit context) and
      // do not declare it, so it is only given to a player that asks for it.
      if (stream.constructor.elementProperties?.has?.('hass')) stream.hass = this._hass;
      // A clip playing over the tile: its live stream stops meanwhile; the clip itself pauses off screen
      const held = this._held(tile);
      this._renderHeld(tile, held);
      const obj = ok && !paused && !tile._clip && !held ? st : undefined;
      if (tile._clip && paused) tile.querySelector('.clipv')?.pause();
      // A new camera (or the same one coming back) loads again: spinner until its first frame, and
      // its sound is unknown until its player says. A mere state update keeps both.
      // (Not while a replay has emptied the player on purpose.)
      if (!tile._replaying && obj?.entity_id !== stream.stateObj?.entity_id) {
        this._setLoading(tile, !!obj);
        const keep = tile._keepSound && !!obj;
        if (!keep) tile._webrtc = false;
        if (tile._audio && !keep) {
          tile._audio = false;
          stream.muted = true;
          this._renderTools(tile);
        }
      }
      if (obj) tile._keepSound = false;
      // A camera that switched its stream itself (Tapo Cameras: the stream_quality attribute) plays again,
      // so the player negotiates the new stream instead of keeping the old one.
      const q = obj?.attributes?.stream_quality;
      const replay = obj && stream.stateObj && tile._q !== undefined && q !== tile._q;
      if (obj) tile._q = q;
      if (replay) this._replay(tile);
      else if (stream.stateObj !== obj && !tile._replaying) stream.stateObj = obj;
      this._syncPtz(tile);
      this._syncFrigate(tile);
      this._syncFullQuality(tile);
      this._syncBattery(tile);
      this._syncFullSelects(tile);
      tile._lens2.sync(this.isConnected && !paused && !tile._clip && !held);
    }
  }

  _syncBattery(tile) {
    const cam = tile._cam;
    const bat = tile.querySelector('.bat');
    if (bat) {
      const raw = cam?.battery ? this._state(cam.battery) : undefined;
      const pct = raw !== undefined ? Number.parseFloat(raw) : Number.NaN;
      const low = Number.isFinite(pct) && pct <= 20;
      const chg = !!cam?.batteryState && this._state(cam.batteryState) === 'charging';
      const show = low || chg;
      if (bat.hidden !== !show) bat.hidden = !show;
      if (bat.classList.contains('chg') !== chg) bat.classList.toggle('chg', chg);
      if (show) {
        const text = Number.isFinite(pct) ? `${Math.round(pct)}%` : '';
        const icon = chg ? 'mdi:battery-charging' : 'mdi:battery-alert-variant-outline';
        const label = chg ? this._t('cam_charging') : this._hass?.states?.[cam.battery]?.attributes?.friendly_name || text;
        if (bat._drawn !== icon + text) {
          bat._drawn = icon + text;
          bat.innerHTML = `<ha-icon icon="${icon}"></ha-icon>${hcEsc(text)}`;
        }
        const aria = text ? `${label}: ${text}` : label;
        if (bat.title !== label || bat.getAttribute('aria-label') !== aria) {
          bat.title = label;
          bat.setAttribute('aria-label', aria);
        }
      }
    }
    const slp = tile.querySelector('.slp');
    if (slp) {
      const asleep = !!cam?.sleep && this._state(cam.sleep) === 'on';
      if (slp.hidden !== !asleep) slp.hidden = !asleep;
      if (asleep) {
        const label = this._t('cam_asleep');
        if (slp.title !== label) {
          slp.title = label;
          slp.setAttribute('aria-label', label);
        }
      }
    }
    const wif = tile.querySelector('.wif');
    if (wif) {
      const st = cam?.wifiSignal ? this._hass?.states?.[cam.wifiSignal] : null;
      const val = st ? Number.parseFloat(st.state) : Number.NaN;
      const unit = st?.attributes?.unit_of_measurement || '';
      const weak = Number.isFinite(val) && (unit.toLowerCase() === 'dbm' || val < 0 ? val <= -80 : unit === '%' ? val <= 20 : val <= 1);
      if (wif.hidden !== !weak) wif.hidden = !weak;
      if (weak) {
        const label = `${this._t('cam_wifi')}: ${Math.round(val)}${unit ? ` ${unit}` : ''}`;
        if (wif.title !== label) {
          wif.title = label;
          wif.setAttribute('aria-label', label);
        }
      }
    }
  }

  _syncFullSelects(tile) {
    for (const sel of tile.querySelectorAll('.fullbar select')) {
      const id = sel.dataset.select;
      const state = this._state(id);
      if (state && sel.value !== state && [...sel.options].some((o) => o.value === state)) sel.value = state;
      const dis = !this._usable(id);
      if (sel.disabled !== dis) sel.disabled = dis;
    }
  }

  _syncPtz(tile) {
    if (!tile._cam?.ptz && !tile._cam?.lens) return;
    for (const b of tile.querySelectorAll('.move, .lz')) {
      const state = this._state(b.dataset.entity);
      // A button never pressed is unknown too, but a number that is unknown cannot be stepped
      b.classList.toggle('dis', state === 'unavailable' || (!!b.dataset.level && !Number.isFinite(Number.parseFloat(state))));
    }
    this._syncLens(tile);
  }

  // The optical zoom's bar: − and +, with a slider between them when the camera tells its zoom (a number)
  _renderLens(tile, lens) {
    const bar = tile.querySelector('.lens');
    // The same lens drawn again (fullscreen): the value asked for still holds
    if (!lens?.level || bar.querySelector('input')?.dataset.lens !== lens.level) tile._lensWant = null;
    tile._lensDrag = false;
    if (!lens) {
      bar.innerHTML = '';
      return;
    }
    bar.setAttribute('aria-label', this._t('lens'));
    const btn = (dir, icon) => {
      const entity = lens.level || lens.entity || lens[dir];
      if (!entity) return '';
      const label = hcEsc(this._t(`lens_${dir}`));
      return (
        `<span class="lz" data-action="lens" data-dir="${dir}" data-entity="${hcEsc(entity)}"` +
        (lens.service ? ` data-service="${hcEsc(lens.service)}"` : '') +
        (lens.level ? ' data-level="1"' : '') +
        (lens.stop ? ` data-stop="${hcEsc(lens.stop)}"` : '') +
        (lens.service === 'frigate' || lens.stop ? ' data-cont="1"' : '') +
        ` role="button" tabindex="0" title="${label}" aria-label="${label}"><ha-icon icon="${icon}"></ha-icon></span>`
      );
    };
    const level = lens.level ? `<input type="range" data-lens="${hcEsc(lens.level)}" aria-label="${hcEsc(this._t('lens_level'))}">` : '';
    bar.innerHTML = btn('out', 'mdi:minus') + level + btn('in', 'mdi:plus');
  }

  // The number's range and value; the value asked for stays until the camera reports it (its integration may be slow)
  _lensRange(entity) {
    const st = this._hass?.states?.[entity];
    const { min = 0, max = 100, step = 1 } = st?.attributes || {};
    return { min: Number(min), max: Number(max), step: Number(step) || 1, value: Number(st?.state) };
  }

  _syncLens(tile) {
    const input = tile.querySelector('.lens input');
    if (!input) return;
    const { min, max, step, value } = this._lensRange(input.dataset.lens);
    const known = Number.isFinite(value);
    input.disabled = !known;
    if (tile._lensDrag) return;
    if (tile._lensWant !== null && Math.abs(value - tile._lensWant) < step) tile._lensWant = null;
    // Written only when they change: this runs at every state of the home
    for (const [k, v] of Object.entries({ min, max, step })) if (input[k] !== String(v)) input[k] = v;
    input.value = tile._lensWant ?? (known ? value : min);
    this._fillLens(input);
  }

  _fillLens(input) {
    const span = input.max - input.min;
    input.style.setProperty('--v', `${span > 0 ? Math.round(((input.value - input.min) / span) * 100) : 0}%`);
  }

  // `rest`: sent once no other value comes for that long
  _setLens(tile, entity, value, rest = 0) {
    tile._lensWant = value;
    clearTimeout(tile._lensTimer);
    clearTimeout(tile._lensSend);
    // Refused or never reported: back to what the camera says, unless another value was asked for since
    const drop = () => {
      if (tile._lensWant !== value) return;
      tile._lensWant = null;
      this._syncLens(tile);
    };
    // Still not there: a slow lens was read on its way, and its integration may not look again before a minute. Asked for
    // once, then shown as it is.
    const ask = () => {
      if (tile._lensWant !== value) return;
      const later = () => {
        if (tile._lensWant === value) tile._lensTimer = setTimeout(drop, HC_LENS_READ_MS);
      };
      this._call('homeassistant', 'update_entity', { entity_id: entity }).then(later, drop);
    };
    const send = () => {
      tile._lensTimer = setTimeout(ask, HC_LENS_WAIT_MS);
      this._call(entity.split('.')[0], 'set_value', { entity_id: entity, value }).catch(drop);
    };
    if (rest) tile._lensSend = setTimeout(send, rest);
    else send();
    this._syncLens(tile);
  }

  // − or +: a tenth of the range, a button, or the integration's own action
  _moveLens(b) {
    const { entity, dir, service } = b.dataset;
    if (service === 'frigate') this._call('frigate', 'ptz', { entity_id: entity, action: 'zoom', argument: dir }).catch(() => {});
    // Relative: the stop Home Assistant sends after a continuous move leaves the zoom running
    else if (service === 'onvif') this._call('onvif', 'ptz', { entity_id: entity, zoom: `ZOOM_${dir.toUpperCase()}`, move_mode: 'RelativeMove', distance: 0.1, speed: 0.5 }).catch(() => {});
    else if (b.dataset.level) {
      const tile = b.closest('.tile');
      const { min, max, step, value } = this._lensRange(entity);
      const from = tile?._lensWant ?? value;
      if (!tile || !Number.isFinite(from)) return;
      const by = Math.max(step, Math.round((max - min) / 10 / step) * step);
      const to = Number(Math.max(min, Math.min(max, from + (dir === 'in' ? by : -by))).toFixed(4));
      if (to !== from) this._setLens(tile, entity, to, HC_LENS_SEND_MS);
    } else this._call('button', 'press', { entity_id: entity }).catch(() => {});
  }

  // Every camera at once on the whole screen (the button of the Cameras panel). Where the browser has no fullscreen
  // (iPhone), the wall covers the page.
  toggleWall() {
    if (this._wallPseudo) this._setWallPseudo(false);
    else if (this._wallFull()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    else {
      this._back = hcKeepScroll(this);
      const fallback = () => this._setWallPseudo(true);
      const request = this.requestFullscreen || this.webkitRequestFullscreen;
      if (!request) fallback();
      else {
        try {
          Promise.resolve(request.call(this)).catch(fallback);
        } catch (_e) {
          fallback();
        }
      }
    }
  }

  // More than four cameras on the whole screen: their pictures are small, their SD stream spares the network. One alone
  // plays its fullscreen quality.
  _light() {
    return !!this._wallOn && (this._tiles?.size || 0) > 4;
  }

  _wallFull() {
    if (this._wallPseudo) return true;
    // The wall stays in fullscreen under a camera alone
    let own = false;
    try {
      own = !!this.matches?.(':fullscreen');
    } catch (_e) {
      // Home Assistant's app for the Mac: its pages have no fullscreen, and the selector is an error there
    }
    return own || (this.getRootNode?.().webkitFullscreenElement ?? null) === this;
  }

  _setWallPseudo(on) {
    this._wallPseudo = on;
    this._topLayer(this, on);
    const styles = [document.documentElement.style, document.body.style];
    if (on) this._overflow ||= styles.map((s) => s.overflow);
    styles.forEach((s, i) => {
      s.overflow = on ? 'hidden' : this._overflow?.[i] || '';
    });
    if (!on) this._overflow = null;
    this._wallChanged();
  }

  _wallChanged() {
    const on = this._wallFull();
    if (on !== !!this._wallOn) {
      this._wallOn = on;
      this.toggleAttribute('full', on);
      this._keepAwake(on);
      for (const tile of this._tiles?.values() || []) this._pickStream(tile, true);
      this._syncTiles();
    }
    this._fitWall();
    if (!on) {
      this._back?.();
      this._back = null;
    }
  }

  // As many columns as make the pictures the largest
  _fitWall() {
    const { el, columns } = this._grid || {};
    if (!el) return;
    el.style.gridTemplateColumns = this._wallOn ? `repeat(${hcWallColumns(window.innerWidth, window.innerHeight, el.children.length || 1)}, minmax(0, 1fr))` : columns;
    const label = this._t('exit_fullscreen');
    const exit = this.shadowRoot.querySelector('.wallx');
    if (!exit) return;
    exit.title = label;
    exit.setAttribute('aria-label', label);
  }

  // Fullscreen: the browser's own (the tile is the fullscreen element), or the card's (iPhone).
  _fullscreen(tile) {
    const root = this.shadowRoot;
    return (
      !!tile &&
      (root.fullscreenElement === tile || root.webkitFullscreenElement === tile || tile.classList.contains('pseudo'))
    );
  }

  // The card's own fullscreen, where pages cannot use the browser's (iPhone): the tile covers the
  // screen with position: fixed. It stays where it is in the page, so its stream keeps playing.
  _setPseudo(tile, on) {
    tile.classList.toggle('pseudo', on);
    this._pseudo = on ? tile : null;
    this._topLayer(tile, on);
    // The tile only covers the page: a drag on the image would still scroll the dashboard behind it.
    // The page's own overflow is put back on the way out, not cleared.
    const html = document.documentElement.style;
    const body = document.body.style;
    if (on) {
      if (!this._overflow) this._overflow = [html.overflow, body.overflow];
      html.overflow = 'hidden';
      body.overflow = 'hidden';
    } else if (this._overflow && !this._wallPseudo) {
      [html.overflow, body.overflow] = this._overflow;
      this._overflow = null;
    }
    this._fullscreenChanged(tile);
  }

  // In a dashboard, an ancestor of the card (a section, a theme's transform, filter or backdrop-filter on
  // ha-card, containment) holds a position: fixed tile inside the card, as in the Home Assistant app where
  // the browser's fullscreen is not offered. The tile is raised to the top layer as a popover, which no
  // ancestor confines; it stays in place in the page, so its stream keeps playing.
  _topLayer(tile, on) {
    if (typeof tile.showPopover !== 'function') return;
    try {
      if (on) {
        tile.setAttribute('popover', 'manual');
        if (!tile.matches(':popover-open')) tile.showPopover();
      } else if (tile.hasAttribute('popover')) {
        if (tile.matches(':popover-open')) tile.hidePopover();
        tile.removeAttribute('popover');
      }
    } catch (_e) {
      tile.removeAttribute('popover');
    }
  }

  // The stream badge of a tile: WebRTC, HLS, MJPEG, or the refreshed still of a camera without a live stream.
  _renderKind(tile) {
    const el = tile.querySelector('.kind');
    const kind = this._bare?.has('stream') ? null : tile._stream?.kind;
    if (!el) return;
    el.hidden = !kind;
    el.textContent = kind ? (kind === 'still' ? this._t('kind_still') : { webrtc: 'WebRTC', hls: 'HLS', mjpeg: 'MJPEG' }[kind]) : '';
  }

  // Picture in picture of a tile: its <video>; MJPEG and stills are drawn into a canvas whose stream plays in
  // a hidden <video> (a still image cannot go picture in picture). Pressed again, or on another tile, it closes.
  async _togglePip(tile) {
    const current = document.pictureInPictureElement;
    if (current) {
      const mine = current === this._pipVideo || tile.contains(current) || hcFindMedia(tile, 'video') === current;
      await document.exitPictureInPicture().catch(() => {});
      if (mine) return;
    }
    const media = tile._stream.media();
    if (!media) return;
    const video = media.localName === 'video' ? media : await this._pipCanvas(media);
    if (!video) return;
    try {
      if (video.requestPictureInPicture && document.pictureInPictureEnabled) await video.requestPictureInPicture();
      else if (video.webkitSetPresentationMode) {
        video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
      }
      this._pipTile = tile;
      const left = () => {
        if (this._pipTile !== tile) return;
        this._pipTile = null;
        // Left fullscreen meanwhile: back to the grid's stream
        if (!this._fullscreen(tile)) this._fullQuality(tile, false);
        if (!this._fullscreen(tile)) tile._pick = null;
        this._pickStream(tile, true);
        this._syncLive();
      };
      video.addEventListener('leavepictureinpicture', left, { once: true });
      video.addEventListener('webkitpresentationmodechanged', () => video.webkitPresentationMode !== 'picture-in-picture' && left());
    } catch (_err) {
      this._stopPipCanvas();
    }
  }

  // A hidden <video> playing an image redrawn 4 times a second, until picture in picture closes.
  async _pipCanvas(img) {
    this._stopPipCanvas();
    const canvas = document.createElement('canvas');
    const draw = () => {
      if (!img.naturalWidth) return;
      if (canvas.width !== img.naturalWidth) [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
      try {
        canvas.getContext('2d').drawImage(img, 0, 0);
      } catch (_err) {
        // A tainted image (another origin): the last frame stays
      }
    };
    draw();
    if (!canvas.captureStream) return null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = 'position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none;';
    video.srcObject = canvas.captureStream(4);
    this.shadowRoot.append(video);
    this._pipVideo = video;
    this._pipTimer = setInterval(draw, 250);
    video.addEventListener('leavepictureinpicture', () => this._stopPipCanvas(), { once: true });
    await video.play().catch(() => {});
    return video;
  }

  _stopPipCanvas() {
    clearInterval(this._pipTimer);
    this._pipTimer = null;
    this._pipVideo?.remove();
    this._pipVideo = null;
  }

  // The screen stays awake while a camera is fullscreen (Screen Wake Lock; nothing where it is not offered).
  _keepAwake(on) {
    if (!on) {
      this._wakeLock?.release?.().catch?.(() => {});
      this._wakeLock = null;
      return;
    }
    if (this._wakeLock || !navigator.wakeLock?.request) return;
    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        if (this._pseudo || this._wallFull() || this.shadowRoot.fullscreenElement || this.shadowRoot.webkitFullscreenElement) this._wakeLock = lock;
        else lock.release().catch(() => {});
      })
      .catch(() => {});
  }

  _fullscreenChanged(tile) {
    const on = this._fullscreen(tile);
    // Escape or the button right after a tap: that tap does not turn it round again
    clearTimeout(tile._tap);
    tile._tap = null;
    // Fullscreen, in and out, starts from the whole image
    tile._zoom.reset();
    this._keepAwake(on || this._wallFull());
    // The arrows are always shown in fullscreen: the grid's own toggle does not apply.
    tile.classList.remove('ptz-open', 'reply-open', 'set-open');
    tile._stream.fitMode = on ? 'contain' : 'cover';
    tile._stream.aspectRatio = on ? undefined : hcRatio(this._config.aspect_ratio);
    this._renderTools(tile);
    this._fullQuality(tile, on);
    if (!on && tile !== this._pipTile) tile._pick = null;
    this._pickStream(tile, true);
    this._syncTiles();
    if (!on) {
      tile._back?.();
      tile._back = null;
    }
    tile._idle.wake();
  }

  // The tile goes fullscreen with its buttons and its pan & tilt arrows. Where the browser cannot put
  // an element fullscreen (iPhone), or refuses, the card covers the screen itself.
  _toggleFullscreen(tile) {
    if (this._fullscreen(tile)) {
      if (tile.classList.contains('pseudo')) this._setPseudo(tile, false);
      else (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      return;
    }
    tile._back = hcKeepScroll(tile);
    const fallback = () => this._setPseudo(tile, true);
    const request = tile.requestFullscreen || tile.webkitRequestFullscreen;
    if (!request) {
      fallback();
      return;
    }
    try {
      Promise.resolve(request.call(tile)).catch(fallback);
    } catch (_e) {
      fallback();
    }
  }

  // Sound on one camera at a time: unmuting a tile mutes the others.
  // One camera is heard at a time
  _hushOthers(tile) {
    for (const t of this._tiles?.values() || []) {
      if (t === tile || t._stream.muted) continue;
      t._stream.muted = true;
      this._soundIcon(t);
    }
  }

  // Talking to a camera, its answer is heard: its sound on, the others' off. The microphone starts a session of its own
  // (or has one already), so the stream is not played again for it.
  _hear(tile) {
    if (!tile._stream.muted) return;
    this._hushOthers(tile);
    tile._stream.muted = false;
    this._soundIcon(tile);
  }

  _toggleSound(tile) {
    const on = tile._stream.muted;
    this._hushOthers(tile);
    tile._stream.muted = !on;
    this._soundIcon(tile);
    // A WebRTC session started muted has no sound at all: a new one, unmuted, has.
    // (The HLS that replaced a failed WebRTC already has it.)
    if (on && tile._webrtc && !tile._stream.hls) this._replay(tile);
    // One muted off screen stops
    this._syncTiles();
  }

  // Plays a tile's stream again with a new session. The player only restarts when its camera changes, and
  // within one update a cleared then restored camera is no change at all: the empty camera is rendered first.
  async _replay(tile) {
    const stream = tile._stream;
    if (!stream.stateObj || tile._replaying) return;
    tile._replaying = true;
    this._setLoading(tile, true);
    stream.stateObj = undefined;
    try {
      await stream.updateComplete;
    } finally {
      tile._replaying = false;
      const st = this._hass?.states[tile._entity];
      if (st && st.state !== 'unavailable' && !this._paused(tile) && !this._held(tile)) stream.stateObj = st;
      else this._setLoading(tile, false);
    }
  }

  _soundIcon(tile) {
    const b = tile.querySelector('.sound');
    if (!b) return;
    const on = !tile._stream.muted;
    const label = this._t(on ? 'sound_off' : 'sound_on');
    b.classList.toggle('on', on);
    b.title = label;
    b.setAttribute('aria-label', label);
    b.querySelector('ha-icon').setAttribute('icon', on ? 'mdi:volume-high' : 'mdi:volume-off');
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  // PTZ: one press per tap, repeated while the arrow is held down.
  _move(b) {
    if (b.classList.contains('dis')) return;
    if (b.dataset.action === 'lens') {
      this._moveLens(b);
      return;
    }
    // Frigate and ONVIF: the camera moves until it is told to stop (_ptzStop)
    if (b.dataset.service === 'frigate') {
      this._call('frigate', 'ptz', { entity_id: b.dataset.entity, action: 'move', argument: b.dataset.dir }).catch(() => {});
      return;
    }
    if (b.dataset.service === 'onvif') {
      const axis = b.dataset.dir === 'left' || b.dataset.dir === 'right' ? 'pan' : 'tilt';
      // A short continuous move, repeated while the arrow is held: a lost release never leaves the camera turning
      this._call('onvif', 'ptz', {
        entity_id: b.dataset.entity,
        [axis]: b.dataset.dir.toUpperCase(),
        move_mode: 'ContinuousMove',
        speed: 0.5,
        continuous_duration: 0.6,
      }).catch(() => {});
      return;
    }
    this._call('button', 'press', { entity_id: b.dataset.entity }).catch(() => {});
  }

  // The end of a continuous move: Frigate's stop, or the stop button (Reolink)
  _ptzStop(b) {
    if (b.dataset.service === 'frigate') this._call('frigate', 'ptz', { entity_id: b.dataset.entity, action: 'stop' }).catch(() => {});
    else if (b.dataset.stop) this._call('button', 'press', { entity_id: b.dataset.stop }).catch(() => {});
  }

  // ── Frigate events (frigate.events) ──
  // The Frigate cameras of the card, as frigate/events/get takes them.
  _eventCams() {
    return this._cameras().flatMap((tile) =>
      hcEachLens([tile])
        .filter((cam) => cam.frigate)
        .map((cam) => ({ name: cam.frigate.name, instance: cam.frigate.instance, key: tile.key, title: cam.name })),
    );
  }

  // Asked again at most every HC_EVENTS_MS, soon after a motion of a Frigate camera ends, never while the card is
  // off screen or on the wall (the panel has its own Events tab).
  _syncEvents() {
    const fc = hcFrigateConf(this._config);
    const cams = fc.events === false || this._wall ? [] : this._eventCams();
    if (!cams.length) {
      this._events = null;
      this._evEl?.remove();
      return;
    }
    const motion = hcEachLens(this._cameras())
      .filter((cam) => cam.frigate)
      .map((cam) => cam.motion.some((id) => this._state(id) === 'on'))
      .join();
    const ended = this._evMotion !== undefined && motion !== this._evMotion;
    this._evMotion = motion;
    const sig = JSON.stringify([cams.map((c) => [c.name, c.instance]), fc.events_labels || null]);
    const stale = sig !== this._evSig || Date.now() - (this._evAt || 0) > HC_EVENTS_MS;
    if (!this._evBusy && !this._paused() && this._hass?.callWS && (stale || ended)) {
      this._evSig = sig;
      this._evAt = Date.now();
      this._evBusy = true;
      const labels = Array.isArray(fc.events_labels) ? fc.events_labels : fc.events_labels ? [fc.events_labels] : null;
      hcFetchEvents(this._hass, cams, { after: hcStartOfDay(), limit: HC_EVENTS_LIMIT, labels })
        .then((events) => {
          this._events = events;
          this._renderEvents();
        })
        .finally(() => {
          this._evBusy = false;
        });
    }
    this._renderEvents();
  }

  // The events block, last in the view: folded (count, last event, three thumbnails) or the list with its filters.
  _renderEvents() {
    const view = this.shadowRoot?.querySelector('.view');
    if (!view || !this._events) return;
    const fc = hcFrigateConf(this._config);
    const lang = this._lang();
    const compact = this._compact();
    if (this._evOpen === undefined) this._evOpen = !!fc.events_expanded;
    const open = this._evOpen && !compact;
    const cams = this._eventCams();
    const camName = (ev) => cams.find((c) => c.name === ev.camera && c.instance === ev.instance)?.title || ev.camera;
    const groups = HC_EVENT_GROUPS.filter((g) => this._events.some((ev) => hcLabelGroup(ev.label) === g));
    if (this._evFilter && !groups.includes(this._evFilter)) this._evFilter = null;
    const shown = this._events.filter((ev) => !this._evFilter || hcLabelGroup(ev.label) === this._evFilter);
    const limit = Math.max(1, Number(fc.events_limit) || HC_FRIGATE_DEFAULTS.events_limit);
    const single = cams.length === 1;
    const sig = JSON.stringify([lang, open, compact, this._evFilter, limit, this._events.map((ev) => [ev.id, ev.end_time, ev.label]), Math.floor(Date.now() / 60000)]);
    if (!this._evEl) {
      this._evEl = document.createElement('div');
      this._evEl.className = 'events';
    }
    if (this._evEl.parentNode !== view || view.lastElementChild !== this._evEl) view.appendChild(this._evEl);
    if (sig === this._evRendered) return;
    this._evRendered = sig;
    const thumb = (ev, cls) =>
      `<span class="${cls}" data-thumb="${hcEsc(hcThumbPath(ev))}" role="img" aria-label="${hcEsc(hcLabelName(lang, ev.label))}"></span>`;
    if (!open) {
      const last = this._events[0];
      const n = this._events.length;
      const title = this._t(compact ? 'ev_title_short' : 'ev_title', { n: n >= HC_EVENTS_LIMIT ? `${n}+` : n });
      // The mini card: the object, the camera and when, without the "Last:" lead
      const sub = last && compact
        ? [hcLabelName(lang, last.label), single ? '' : camName(last), hcWhen(lang, last.start_time)].filter(Boolean).join(' · ')
        : last
        ? this._t('ev_last', { l: hcLabelName(lang, last.label), c: single ? '' : camName(last), t: hcWhen(lang, last.start_time) })
            .replace(/ · ,/, ',')
            .replace(/ · $/, '')
        : this._t('ev_none');
      this._evEl.innerHTML =
        `<div class="evfold${compact ? ' mini' : ''}" data-ev="toggle" role="button" tabindex="0" aria-expanded="false" title="${hcEsc(this._t('ev_expand'))}">` +
        '<ha-icon icon="mdi:history"></ha-icon>' +
        `<div class="tx"><div class="k">${hcEsc(n ? title : this._t('ev_title_short', { n: 0 }))}</div><div class="s">${hcEsc(sub)}</div></div>` +
        `<div class="stack">${this._events.slice(0, compact ? 1 : 3).map((ev) => thumb(ev, 'th')).join('')}</div>` +
        '<ha-icon class="chev" icon="mdi:chevron-down"></ha-icon></div>';
    } else {
      const chips = groups.length > 1
        ? `<span class="chips">${['all', ...groups]
            .map((g) => {
              const on = (this._evFilter || 'all') === g;
              return `<span class="chip${on ? ' on' : ''}" data-ev="filter" data-group="${g}" role="button" tabindex="0" aria-pressed="${on}">${hcEsc(this._t(g === 'all' ? 'ev_all' : `ev_group_${g}`))}</span>`;
            })
            .join('')}</span>`
        : '';
      const rows = shown.slice(0, limit).map((ev) => {
        const name = hcLabelName(lang, ev.label);
        return (
          `<div class="evrow${ev.has_clip === false || !ev.end_time ? ' noclip' : ''}" data-ev="play" data-id="${hcEsc(ev.id)}" role="button" tabindex="0" title="${hcEsc(ev.has_clip === false ? this._t('ev_no_clip') : name)}">` +
          `${thumb(ev, 'th')}<div class="tx"><div class="k"><ha-icon icon="${hcLabelIcon(ev.label)}" class="g-${hcLabelGroup(ev.label)}"></ha-icon>` +
          `${hcEsc(single ? name : `${name} · ${camName(ev)}`)}</div><div class="s">${hcEsc(`${hcWhen(lang, ev.start_time)} · ${hcDuration(lang, ev)}`)}</div></div>` +
          `<span class="sc">${hcEsc(hcScore(lang, ev))}</span></div>`
        );
      });
      this._evEl.innerHTML =
        `<div class="evlist"><div class="evhead"><span class="t">${hcEsc(this._t('ev_heading'))}</span><small>${hcEsc(this._t('ev_today'))}</small>${chips}` +
        `<span class="chev" data-ev="toggle" role="button" tabindex="0" aria-expanded="true" title="${hcEsc(this._t('ev_collapse'))}" aria-label="${hcEsc(this._t('ev_collapse'))}"><ha-icon icon="mdi:chevron-up"></ha-icon></span></div>` +
        (rows.length ? rows.join('') : `<div class="evnone">${hcEsc(this._t('ev_none'))}</div>`) +
        '</div>';
    }
    // Thumbnails on signed paths, asked once each, only for the rows on screen
    hcLazyThumbs(this._hass, this._evEl);
  }

  _onEvent(el, ev) {
    const what = el.dataset.ev;
    if (what === 'toggle') {
      // The mini card opens its full view with the list
      if (this._compact()) {
        this._evOpen = true;
        this._setZoom?.(true);
        return;
      }
      this._evOpen = !this._evOpen;
      this._evRendered = null;
      this._renderEvents();
      // Keyboard use (no click count) keeps the focus on the toggle
      if (!ev?.detail) this._evEl?.querySelector('[data-ev="toggle"]')?.focus({ preventScroll: true });
    } else if (what === 'filter') {
      this._evFilter = el.dataset.group === 'all' ? null : el.dataset.group;
      this._evRendered = null;
      this._renderEvents();
    } else if (what === 'play') {
      const ev = this._events?.find((e) => e.id === el.dataset.id);
      // Frigate writes the clip once the event ends
      if (ev && ev.has_clip !== false && ev.end_time) this._playClip(ev);
    }
  }

  // An event's clip in its camera's tile, over the live stream (which stops meanwhile), with a Live button back.
  // A camera without a tile here (hidden): the clip opens in a new tab.
  async _playClip(ev) {
    const cam = this._eventCams().find((c) => c.name === ev.camera && c.instance === ev.instance);
    const tile = cam && this._tiles?.get(cam.key);
    let url;
    try {
      url = await hcSigned(this._hass, hcClipPath(ev));
    } catch (_e) {
      return;
    }
    if (!tile?.isConnected) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    // One clip at a time in the card
    for (const t of this._tiles?.values() || []) this._stopClip(t, true);
    tile._clip = ev.id;
    const video = document.createElement('video');
    video.className = 'clipv';
    video.preload = 'metadata';
    video.src = url;
    video.controls = true;
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    const back = document.createElement('span');
    back.className = 'btn livebtn';
    back.dataset.action = 'live';
    back.setAttribute('role', 'button');
    back.tabIndex = 0;
    back.innerHTML = `<ha-icon icon="mdi:cctv"></ha-icon><span>${hcEsc(this._t('ev_live_btn'))}</span>`;
    tile.append(video, back);
    tile.classList.add('clip');
    this._syncTiles();
    tile.scrollIntoView?.({ block: 'nearest', behavior: this._config.animations === false ? 'auto' : 'smooth' });
  }

  _stopClip(tile, quiet) {
    if (!tile?._clip) return;
    tile._clip = null;
    const video = tile.querySelector('.clipv');
    if (video) {
      // Stops its download too
      video.pause();
      video.removeAttribute('src');
      video.load();
      video.remove();
    }
    tile.querySelector('.livebtn')?.remove();
    tile.classList.remove('clip');
    if (!quiet) this._syncTiles();
  }

  // The alarm's confirmation, at the top of the tile (entity: shown for that siren; null: closed). It closes by itself
  // after HC_SIREN_ASK_MS, and with the tile (another camera, the card leaving the page).
  _sirenAsk(tile, entity) {
    clearTimeout(tile._sirenTimer);
    tile.querySelector('.sirenask')?.remove();
    tile.classList.toggle('asking', !!entity);
    if (!entity) return;
    const ask = document.createElement('div');
    ask.className = 'sirenask';
    ask.dataset.action = 'sirenask';
    ask.setAttribute('role', 'alertdialog');
    const text = this._t('siren_ask', { c: tile._cam?.name || '' });
    ask.setAttribute('aria-label', text);
    ask.classList.toggle('pre', !!tile._cam?.preSiren);
    const pre = tile._cam?.preSiren;
    const preOk = !!pre && !['unavailable', undefined].includes(this._state(pre));
    const b = (action, label, target = entity) =>
      `<span class="sbtn ${action}" data-action="${action}" data-entity="${hcEsc(target)}" role="button" tabindex="0">${hcEsc(label)}</span>`;
    ask.innerHTML = `<ha-icon icon="mdi:alarm-light"></ha-icon><span class="stext">${hcEsc(text)}</span>${preOk ? b('siren_pre', this._t('pre_siren'), pre) : ''}${b('siren_yes', this._t('siren_yes'))}${b('siren_no', this._t('cancel'))}`;
    tile.append(ask);
    ask.querySelector('.siren_no').focus({ preventScroll: true });
    tile._sirenTimer = setTimeout(() => this._sirenAsk(tile, null), HC_SIREN_ASK_MS);
  }

  // The switch buttons of a tile (Frigate's detection and recording, the lamp, auto tracking, the alarm): lit while on,
  // dimmed while off, greyed while unavailable.
  _syncFrigate(tile) {
    for (const b of tile.querySelectorAll('.frs .btn:not(.talk):not(.reply), .fullbar .btn.chime')) {
      const state = this._state(b.dataset.entity);
      const on = state === 'on';
      if (b.classList.contains('off') !== !on) b.classList.toggle('off', !on);
      if (b.classList.contains('busy') && state !== b._busyFrom) {
        clearTimeout(b._busyTimer);
        b._busyTimer = null;
        b._busyFrom = undefined;
        b.classList.remove('busy');
      }
      const action = b.dataset.action;
      if (action === 'chime') {
        const ic = b.querySelector('ha-icon');
        const wantIcon = on ? 'mdi:bell-ring-outline' : 'mdi:bell-off-outline';
        if (ic && ic.getAttribute('icon') !== wantIcon) ic.setAttribute('icon', wantIcon);
      }
      if (action === 'light') {
        const icon = b.querySelector('ha-icon');
        if (icon) {
          if (on) {
            const attrs = this._hass?.states?.[b.dataset.entity]?.attributes || {};
            const k = Number(attrs.color_temp_kelvin);
            const color = Number.isFinite(k) && k >= 5000 ? '#9fd4ff' : Number.isFinite(k) && k >= 3800 ? '#ffeaa8' : '#ffd54f';
            const br = Number(attrs.brightness);
            const opacity = Number.isFinite(br) && br > 0 ? (0.55 + (Math.min(255, br) / 255) * 0.45).toFixed(2) : '';
            if (icon._lc !== color) {
              icon._lc = color;
              icon.style.color = color;
            }
            if (icon._lo !== opacity) {
              icon._lo = opacity;
              icon.style.opacity = opacity;
            }
          } else {
            if (icon._lc) {
              icon._lc = '';
              icon.style.color = '';
            }
            if (icon._lo) {
              icon._lo = '';
              icon.style.opacity = '';
            }
          }
        }
      }
      // A siren whose state the camera does not report (unknown) can still be started
      const usable = action === 'siren' ? !['unavailable', undefined].includes(state) : this._usable(b.dataset.entity);
      if (b.classList.contains('dis') !== !usable) b.classList.toggle('dis', !usable);
      const label =
        action === 'patrol' || action === 'chime'
          ? this._t(action === 'chime' ? 'cam_chime' : 'ptz_patrol')
          : this._t(`${action === 'light' ? hcLightKind(this._hass, b.dataset.entity) : HC_SWITCH_WORDS[action]}_${on ? 'on' : 'off'}`);
      if (b.title !== label || b.getAttribute('aria-pressed') !== String(on)) {
        b.title = label;
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-pressed', String(on));
      }
    }
    // How many buttons the smallest tiles keep (the lit ones), and how many the small ones leave out: the name's place
    const own = [...tile.querySelectorAll('.frs .btn:not(.talk)')];
    const counts = { '--frs-on': own.filter((b) => !b.matches('.off, .patrol, .reply')).length, '--frs-less': own.filter((b) => b.matches('.mrec.off, .patrol.off')).length };
    for (const [k, v] of Object.entries(counts)) if (tile.style.getPropertyValue(k) !== String(v)) tile.style.setProperty(k, String(v));
  }

  // The choices of a select of Home Assistant, [value, text]: in the user's words when it has them
  _options(id) {
    const st = this._hass?.states?.[id];
    return (st?.attributes?.options || []).map((o) => [o, this._hass.formatEntityState?.(st, o) || o]);
  }

  _flashSent(btn) {
    if (!btn) return;
    clearTimeout(btn._sentTimer);
    btn.classList.remove('sent');
    btn.classList.add('sent');
    btn._sentTimer = setTimeout(() => {
      btn._sentTimer = null;
      btn.classList.remove('sent');
    }, 1200);
  }

  _markTileBusy(btn, entity) {
    if (!btn || !entity) return;
    btn._busyFrom = this._state(entity);
    clearTimeout(btn._busyTimer);
    btn.classList.add('busy');
    btn._busyTimer = setTimeout(() => {
      btn._busyTimer = null;
      btn._busyFrom = undefined;
      btn.classList.remove('busy');
    }, 4000);
  }

  _stepFullscreen(tile, dir) {
    const tiles = [...(this._tiles?.values() || [])].filter((t) => t.isConnected);
    if (tiles.length < 2) return;
    const idx = tiles.indexOf(tile);
    if (idx < 0) return;
    const next = tiles[(idx + dir + tiles.length) % tiles.length];
    // Where the page was goes with the fullscreen: put back once out of the last camera, not between two of them
    next._back = tile._back;
    tile._back = null;
    if (tile.classList.contains('pseudo')) {
      this._setPseudo(tile, false);
      this._setPseudo(next, true);
      next.querySelector('.open')?.focus({ preventScroll: true });
    } else if (this._fullscreen(tile)) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      const req = next.requestFullscreen || next.webkitRequestFullscreen;
      Promise.resolve(exit?.call(document))
        .catch(() => {})
        .then(() => {
          const done = () => next.querySelector('.open')?.focus({ preventScroll: true });
          if (req) Promise.resolve(req.call(next)).catch(() => this._setPseudo(next, true)).then(done);
          else {
            this._setPseudo(next, true);
            done();
          }
        });
    }
  }

  _frigateSource(cam, hd) {
    return hcFrigateSource(cam, hd);
  }

  // Where "Open in Frigate" goes: the `frigate.url` option, else the sidebar panel of a Frigate app (its slug ends
  // with frigate, or has frigate in it: Frigate, Frigate Proxy…). Null: no button.
  _frigateUrl(cam) {
    const fc = hcFrigateConf(this._config);
    if (!cam?.frigate || fc.open_in_frigate === false) return null;
    if (fc.url) return String(fc.url);
    const panels = Object.keys(this._hass?.panels || {}).filter((k) => /frigate/i.test(k));
    const panel = panels.find((k) => /proxy/i.test(k)) || panels[0];
    return panel ? `/${panel}` : null;
  }

  _openFrigate(url) {
    if (/^https?:\/\//i.test(url)) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    history.pushState(null, '', url);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  // A service call as a promise, whether Home Assistant's callService throws, rejects or returns nothing.
  _call(domain, service, data) {
    try {
      return Promise.resolve(this._hass.callService(domain, service, data));
    } catch (err) {
      return Promise.reject(err);
    }
  }

  // The talk button pressed, or Enter / Space held down on it: true when it was one
  _onTalk(ev) {
    const b = ev.composedPath().find((n) => n.dataset?.action === 'talk' || n.dataset?.action === 'ptalk');
    if (!b) return false;
    if (ev.button > 0) return true;
    ev.preventDefault();
    if (!ev.repeat) (b.dataset.action === 'ptalk' ? this._pop?.talk : b.closest('.tile')?._talk)?.start(ev);
    return true;
  }

  _onPointerDown(ev) {
    if (this._onTalk(ev)) return;
    const pill = ev.composedPath().find((n) => n.dataset?.action === 'lens_open');
    if (pill && !(ev.button > 0)) pill.closest('.tile')._lens2.press();
    const b = ev.composedPath().find((n) => n.dataset?.action === 'move' || n.dataset?.action === 'lens');
    if (!b || ev.button > 0) return;
    this._stopRepeat();
    this._move(b);
    this._repeatBtn = b;
    // Continuous moves (Frigate, a stop button): one move from the press, a stop at the release, no repeat
    if (!b.dataset.cont) this._repeat = setTimeout(() => {
      this._repeat = setInterval(() => {
        // The arrow was re-rendered or its tile removed while held: its pointerup will never come.
        if (!b.isConnected) this._stopRepeat();
        else this._move(b);
      }, HC_PTZ_REPEAT_MS);
    }, HC_PTZ_HOLD_MS);
    // The release is heard on the window (it still arrives if the arrow is replaced meanwhile); the
    // listeners all go away together, so none piles up on the button.
    this._repeatAbort = new AbortController();
    const opts = { signal: this._repeatAbort.signal };
    const stop = () => this._stopRepeat();
    window.addEventListener('pointerup', stop, opts);
    window.addEventListener('pointercancel', stop, opts);
    b.addEventListener('pointerleave', stop, opts);
  }

  _stopRepeat() {
    if (this._repeatBtn?.dataset.cont && !this._repeatBtn.classList.contains('dis')) this._ptzStop(this._repeatBtn);
    clearTimeout(this._repeat);
    clearInterval(this._repeat);
    this._repeat = null;
    this._repeatBtn = null;
    this._repeatAbort?.abort();
    this._repeatAbort = null;
  }

  _onKey(ev) {
    const path = ev.composedPath();
    // HD / SD radio group: the arrow keys select the other option and move the focus to it.
    const radio = path.find((n) => n.dataset?.quality);
    if (radio && /^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
      ev.preventDefault();
      const other = radio.parentNode.querySelector(`[data-quality="${radio.dataset.quality === 'hd' ? 'sd' : 'hd'}"]`);
      other?.focus({ preventScroll: true });
      if ((other?.dataset.quality === 'hd') !== this._hd()) this._toggleQuality();
      return;
    }
    // Arrow keys move the camera whose pan & tilt arrows are shown (always, in fullscreen); not in the preset list nor on
    // the optical zoom's slider.
    if (ev.key?.startsWith('Arrow') && !path.some((n) => n.localName === 'select' || n.localName === 'input')) {
      const tile = path.find((n) => n.dataset?.cam);
      if (tile && this._fullscreen(tile) && !tile._cam?.ptz && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
        ev.preventDefault();
        this._stepFullscreen(tile, ev.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      const shown = tile && (tile.classList.contains('ptz-open') || this._fullscreen(tile));
      const b = shown && tile.querySelector(`.move.${ev.key.slice(5).toLowerCase()}`);
      if (!b) return;
      ev.preventDefault();
      this._move(b);
      if (b.dataset.cont) setTimeout(() => this._ptzStop(b), HC_PTZ_HOLD_MS);
      return;
    }
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (this._onTalk(ev)) return;
    // Only the card's own controls: keys bubbling up from elsewhere keep their behaviour.
    if (!hcOwnControl(path)) return;
    ev.preventDefault();
    this._onClick(ev);
  }

  _shellEl() {
    return this.shadowRoot?.querySelector(this.constructor.shell === 'ha-card' ? 'ha-card' : '.shell');
  }

  // The stylesheet, written for <ha-card>; in a plain shell (the panel's wall) the same rules apply to .shell, which
  // also gets what <ha-card> brings by itself (its text colour, a positioned box).
  _styles() {
    const css = this._cardStyles();
    if (this.constructor.shell === 'ha-card') return css;
    return css.replace(/(^|[^-\w])ha-card(?![-\w])/g, '$1.shell').replace('</style>', '.shell { position: relative; color: var(--primary-text-color); }</style>');
  }

  _cardStyles() {
    return (
      '<style>' +
      // --hc-glass: the smoked glass of everything laid over the images (labels, buttons, arrows).
      // --hc-on-ink: the hidden state's green for text and lone icons, pulled toward the text colour so it
      // stays readable on its tinted badge (darker in a light theme, lighter in a dark one).
      // A one-column grid whose track may shrink to 0: the card takes its width from its parent (its header and tiles
      // never set a minimum width, so in a 1fr 1fr grid it keeps to its half, placed directly or in a <div>), while a
      // parent sized by its content (inline-block, an auto grid column) still gets the card's natural width.
      ':host { display: grid; grid-template-columns: minmax(0, 1fr); --hc-on: var(--success-color, #43a047);' +
      ' --hc-on-ink: color-mix(in srgb, var(--hc-on) 60%, var(--primary-text-color, #212121));' +
      ' --hc-live: var(--error-color, #db4437); --hc-glass: rgba(14, 16, 20, 0.46); --hc-glass-line: rgba(255, 255, 255, 0.14); }' +
      'ha-card { box-sizing: border-box; padding: 12px; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }' +
      // Icon and single-camera toggle at the top of the header row (12 px from the card's edge), the titles
      // centred beside them, even when the HD / SD switch under a single camera's name makes them taller.
      '.header { display: flex; align-items: flex-start; gap: 10px; }' +
      '.hicon { width: 40px; height: 40px; border-radius: 50%; flex: none; display: grid; place-items: center;' +
      ' --hc-c: var(--primary-color, #03a9f4); background: color-mix(in srgb, var(--hc-c) 16%, transparent); color: var(--hc-c); }' +
      // The icon's colour says the header's state: live, motion (amber), privacy (grey), offline (red).
      '.hicon.motion { --hc-c: var(--warning-color, #ffa600); }' +
      '.hicon.privacy { --hc-c: var(--secondary-text-color, #727272); }' +
      '.hicon.offline { --hc-c: var(--error-color, #db4437); }' +
      '.hicon ha-icon { --mdc-icon-size: 24px; }' +
      // Narrow card (half a Sections view, or a narrow column): the title shrinks to an ellipsis but keeps a few letters,
      // the HD / SD switch goes under it rather than out of the card, and the round buttons never shrink.
      '.titles { flex: 1 1 auto; min-width: 0; align-self: center; }' +
      ':host([hide-title]) .name-row > .name { display: none; }' +
      '.name-row { display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; row-gap: 4px; }' +
      '.name-row > .chips { flex: none; margin-left: auto; }' +
      '.chips:empty { display: none; }' +
      '.name { flex: 0 1 auto; min-width: 0; font-size: 16px; font-weight: 500; line-height: 1.25; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.summary { font-size: 12px; line-height: 1.35; margin-top: 2px; color: var(--secondary-text-color); }' +
      // The status pill right after the title, in the header icon's colour, while the title stays whole beside it
      // (measured by the card, see _fitPill). Otherwise it goes on its own line under a one-line summary, the HD / SD
      // switch staying beside the title; with its dot alone when even that does not fit the header, or below 200 px
      // (the text in its tooltip and for screen readers).
      '.stpill { display: inline-flex; align-items: center; gap: 4px; flex: none; max-width: 100%; box-sizing: border-box; padding: 1px 8px; border-radius: 12px;' +
      ' font-size: 11px; font-weight: 500; line-height: 16px; white-space: nowrap; --c: var(--primary-color, #03a9f4);' +
      ' background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 50%, var(--primary-text-color)); }' +
      '.stpill.motion { --c: var(--warning-color, #ffa600); } .stpill:is(.privacy, .connecting, .still) { --c: var(--secondary-text-color, #727272); } .stpill.offline { --c: var(--error-color, #db4437); }' +
      '.stpill .sdot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--c); }' +
      '.stpill .st-text { white-space: nowrap; }' +
      '.titles.below:not(.dot-only) .tstack { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 8px; }' +
      '.titles.below:not(.dot-only) .tstack > .name-row { display: contents; }' +
      '.titles.below:not(.dot-only) .name-row > .name { grid-column: 1; grid-row: 1; justify-self: start; max-width: 100%; }' +
      '.titles.below:not(.dot-only) .name-row > .chips { grid-column: 2; grid-row: 1; margin-left: 0; }' +
      '.titles.below:not(.dot-only) .tstack > .summary, .titles.below:not(.dot-only) .tstack > .chips.sub { grid-column: 1 / -1; }' +
      '.titles.below:not(.dot-only) .stpill { grid-column: 1 / -1; grid-row: 9; justify-self: start; margin-top: 3px; }' +
      '.titles.below .summary { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.titles.below .chips.sub { flex-wrap: nowrap; overflow: hidden; }' +
      '.titles.dot-only .stpill { padding: 4px; } .titles.dot-only .stpill .st-text { display: none; }' +
      '@container hc-card (max-width: 200px) { .stpill { padding: 4px; } .stpill .st-text { display: none; } }' +
      '.chips { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }' +
      '.chips.badges, .chips.sub { justify-content: flex-start; }' +
      '.chips.badges { margin-top: 8px; }' +
      '.chips.sub { margin-top: 4px; }' +
      // HD / SD switch, a segmented control as on the other ha-* cards: no frame of its own, each option an outline
      // button, the current one outlined in the accent color (no tint). 1 px padding + 1 px outline keep its 22 px.
      '.seg { display: inline-flex; gap: 4px; }' +
      '.opt { font-size: 11px; font-weight: 600; letter-spacing: 0.02em; line-height: 18px; padding: 1px 8px; border-radius: 10px; cursor: pointer;' +
      ' box-sizing: border-box; background: transparent; border: 1px solid color-mix(in srgb, var(--primary-text-color, #212121) 18%, transparent);' +
      ' color: var(--secondary-text-color); user-select: none; transition: background 0.15s, color 0.15s, border-color 0.15s; }' +
      '.opt:not(.on):hover { background: color-mix(in srgb, var(--primary-color, #03a9f4) 8%, transparent); border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 40%, transparent); }' +
      '.opt.on { border-color: color-mix(in srgb, var(--primary-color, #03a9f4) 60%, transparent);' +
      ' color: color-mix(in srgb, var(--primary-color, #03a9f4) 40%, var(--primary-text-color, #212121)); cursor: default; }' +
      '.opt:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      // Single camera: its badge as a round button, styled like the badges (neutral with the live dot,
      // green-tinted with the lock).
      '.toggle { width: 40px; height: 40px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; cursor: pointer;' +
      ' background: var(--secondary-background-color, rgba(128,128,128,0.12)); color: var(--primary-text-color); }' +
      '.toggle.private { background: color-mix(in srgb, var(--hc-on) 16%, transparent); color: var(--hc-on-ink); }' +
      '.toggle.pending { color: var(--secondary-text-color); cursor: progress; }' +
      '.toggle ha-icon { --mdc-icon-size: 22px; }' +
      '.toggle .dot { width: 12px; height: 12px; }' +
      // Badges: neutral with a red live dot while the camera films, green-tinted with a lock while hidden.
      '.chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-width: 0; box-sizing: border-box; font-size: 11px; font-weight: 500; line-height: 18px; padding: 1px 9px 1px 7px; border-radius: 12px;' +
      ' cursor: pointer; white-space: nowrap; user-select: none; background: var(--secondary-background-color, rgba(128,128,128,0.12)); color: var(--primary-text-color); }' +
      '.chip ha-icon { --mdc-icon-size: 13px; flex: none; }' +
      // A long badge name ends with an ellipsis instead of running out of the card (the full name is in the title).
      '.chip > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }' +
      '.chip.private { background: color-mix(in srgb, var(--hc-on) 16%, transparent); color: var(--hc-on-ink); }' +
      ':is(.chip, .toggle).private:hover { background: color-mix(in srgb, var(--hc-on) 24%, transparent); }' +
      '.chip.pending { cursor: progress; color: var(--secondary-text-color); }' +
      // Notifications bell: neutral while on, greyed and struck through while off (it never hides the camera).
      ':is(.chip, .toggle).bell.mute { color: var(--secondary-text-color); }' +
      '.chip.solo-icon { padding: 1px 7px; }' +
      // A camera's privacy badge and its bell: two halves of one pill, a hairline apart, never split by a wrap.
      '.pair { display: inline-flex; gap: 2px; min-width: 0; max-width: 100%; }' +
      '.pair > .chip:first-child { border-top-right-radius: 4px; border-bottom-right-radius: 4px; min-width: 0; }' +
      '.pair > .chip:last-child { border-top-left-radius: 4px; border-bottom-left-radius: 4px; flex: none; }' +
      // Switch unavailable: greyed out, and a tap does nothing.
      ':is(.chip, .toggle).dis { opacity: 0.5; cursor: not-allowed; color: var(--secondary-text-color); }' +
      '.chip:focus-visible, .toggle:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; background: var(--hc-live); }' +
      '.pending ha-icon { animation: hc-spin 0.9s linear infinite; }' +
      '@keyframes hc-spin { to { transform: rotate(360deg); } }' +
      // The one moving thing: the live dot on the images breathes, like a recording light.
      '@keyframes hc-live { 50% { opacity: 0.35; } }' +
      '.view:empty { display: none; }' +
      // Video wall: no card around the grid, edge to edge; the header is a card of its own above it (the
      // illustrated banner, then the privacy badges as pills), as the headers of the ha-* panels.
      ':host([wall]) ha-card { background: none; border: none; box-shadow: none; border-radius: 0; padding: 0; gap: 12px; overflow: visible; }' +
      ':host([wall]) .head { padding: 12px; overflow: hidden; background: var(--ha-card-background, var(--card-background-color, #fff));' +
      ' border-radius: var(--ha-card-border-radius, 12px); box-shadow: var(--ha-card-box-shadow, none);' +
      ' border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color, #e0e0e0)); }' +
      // Nothing under the banner: the header card ends on its parquet strip.
      ':host([wall]) .head:not(:has(> .badges)) .banner { margin-bottom: -12px; }' +
      ':host([wall]) .head > .chips.badges { margin-top: 12px; gap: 8px; }' +
      ':host([wall]) .head > .badges .chip { font-size: 13px; line-height: 20px; padding: 7px 14px 7px 12px; border-radius: 17px; gap: 8px; }' +
      ':host([wall]) .head > .badges .chip ha-icon { --mdc-icon-size: 16px; }' +
      ':host([wall]) .head > .badges .chip.solo-icon { padding: 7px 12px; }' +
      ':host([wall]) .head > .badges .chip .dot { width: 8px; height: 8px; }' +
      // A camera in motion: its badge and its tile in amber.
      ':host([wall]) .chip.motion:not(.private):not(.dis) { background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent);' +
      ' color: color-mix(in srgb, var(--warning-color, #ffa600) 45%, var(--primary-text-color, #212121));' +
      ' box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--warning-color, #ffa600) 35%, transparent); }' +
      ':host([wall]) .grid { gap: 8px; }' +
      ':host([wall]) .tile { border-radius: 12px; }' +
      ':host([wall]) :is(.tile.motion, .tile.sound) { outline: 2px solid var(--warning-color, #ffa600); outline-offset: -2px; }' +
      '.grid { display: grid; gap: 8px; }' +
      '@media (min-width: 560px) { :host(:not([full])) .grid.has-2cols .tile.featured { grid-column: span 2; } :host(:not([full])) .grid.has-3cols:has(> :nth-child(3)) .tile.featured { grid-row: span 2; aspect-ratio: auto; min-height: 0; } }' +
      '@media (min-width: 760px) { :host([wall]:not([full])) .grid .tile.featured { grid-column: span 2; } }' +
      '@media (min-width: 1120px) { :host([wall]:not([full])) .grid:has(> :nth-child(3)) .tile.featured { grid-row: span 2; aspect-ratio: auto; min-height: 0; } }' +
      // Every camera at once on the whole screen
      '.btn.wallx { display: none; }' +
      ':host([full]) { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; border: 0; box-sizing: border-box; overflow: hidden; z-index: 9999; background: #000;' +
      ' padding: max(6px, env(safe-area-inset-top)) max(6px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(6px, env(safe-area-inset-left)); }' +
      ':host([full]) .head { display: none; }' +
      ':host([full]) :is(.shell, .view) { display: block; height: 100%; margin: 0; padding: 0; }' +
      ':host([full]) .grid { height: 100%; gap: 6px; grid-auto-rows: minmax(0, 1fr); }' +
      ':host([full]) .tile:not(:is(:fullscreen)):not(.pseudo) { aspect-ratio: auto; min-height: 0; }' +
      ':host([full]) .btn.wallx { display: flex; position: fixed; z-index: 3; width: 40px; height: 40px; left: 50%; margin-left: -20px; top: max(14px, env(safe-area-inset-top)); }' +
      // A lone camera: the image bleeds to the card's sides and bottom (the card's corners round it), right
      // under the illustrated header's ground strip; no hairline ring on the card's edge.
      'ha-card.solo .view { margin: 0 -12px -12px; }' +
      'ha-card.solo .head:has(.banner) + .view { margin-top: -8px; }' +
      'ha-card.solo .tile { border-radius: 0; }' +
      'ha-card.solo .tile::after { display: none; }' +
      // container-type: size gives the tile no width of its own: in a parent sized by its content (inline-block,
      // an auto grid column) the card would fold to its padding. contain-intrinsic-width stands in for the image
      // there, and changes nothing where the card is given its width (the Sections view, a stack).
      '.tile { position: relative; aspect-ratio: var(--hc-ratio, 1.7778); border-radius: 12px; overflow: hidden; background: #0d0f12; container-type: size;' +
      ' contain-intrinsic-width: 240px; }' +
      // A hairline ring over the image, so dark scenes keep their edge on a dark card.
      '.tile::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.07); pointer-events: none; }' +
      ':is(.tile:fullscreen, .tile.pseudo)::after { display: none; }' +
      '.open { position: absolute; inset: 0; outline: none; border-radius: inherit; -webkit-tap-highlight-color: transparent; }' +
      '.open:focus-visible { box-shadow: inset 0 0 0 2px var(--primary-color, #03a9f4); }' +
      // Zoomed: the player alone is scaled, under the buttons. One finger scrolls the page until then.
      '.tile { touch-action: pan-x pan-y; }' +
      '.tile.zoomed, :is(.tile:fullscreen, .tile.pseudo) { touch-action: none; }' +
      '.open { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }' +
      '.tile > hc-camera-stream { transform-origin: 0 0; }' +
      '.tile.zoom-ease > hc-camera-stream { transition: transform 0.2s ease-out; }' +
      '@media (prefers-reduced-motion: reduce) { .tile.zoom-ease > hc-camera-stream { transition: none; } }' +
      // A tap on the image puts it fullscreen, a second tap brings it back.
      '.open { cursor: zoom-in; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .open { cursor: zoom-out; }' +
      '.tile.zoomed .open { cursor: grab; }' +
      '.tile.zoomed .open:active { cursor: grabbing; }' +
      '.tile :is(hc-camera-stream, ha-camera-stream, ha-web-rtc-player, ha-hls-player, hc-camera-still) { display: block; width: 100%; height: 100%; --video-max-height: 100%; }' +
      ':is(.tile:fullscreen, .tile.pseudo) { display: flex; align-items: center; justify-content: center; border-radius: 0; background: #000; }' +
      '.tile.pseudo { position: fixed; inset: 0; z-index: 10000; aspect-ratio: auto; }' +
      // Raised as a popover (top layer): the browser's popover box (centred, sized to its content, bordered) is undone.
      '.tile.pseudo:popover-open { width: 100%; height: 100%; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; overflow: hidden; color: inherit; }' +
      '.tile.pseudo::backdrop { background: #000; }' +
      ':is(.tile:fullscreen, .tile.pseudo) :is(hc-camera-stream, ha-camera-stream, ha-web-rtc-player, ha-hls-player, hc-camera-still) { height: auto; --video-max-height: 100vh; }' +
      '.tile.off hc-camera-stream { display: none; }' +
      '.na { position: absolute; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 8px; font-size: 12px;' +
      ' color: rgba(255,255,255,0.62); background: radial-gradient(circle at 50% 42%, #2a2e35, #121418 72%); }' +
      '.na ha-icon { --mdc-icon-size: 20px; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 50%;' +
      ' background: rgba(255,255,255,0.07); }' +
      '.tile.off .na { display: flex; }' +
      '.tile:is(.off, .loading, .held) .label .dot { display: none; }' +
      '.hold { display: none; } .tile.held:not(.off) .hold { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 0 12px; pointer-events: none; color: rgba(255,255,255,0.72);' +
      ' background: radial-gradient(circle at 50% 42%, #2a2e35, #121418 72%); }' +
      '.hold span { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; box-sizing: border-box; font-size: 13px; font-weight: 500; line-height: 18px; } .hold ha-icon { --mdc-icon-size: 20px; flex: none; }' +
      '.hold .ask { padding: 8px 16px; border-radius: 999px; color: #fff; border: 1px solid rgba(255,255,255,0.45); background: rgba(255,255,255,0.1); }' +
      '.tile.held :is(.pad, .lens, .spin, .kind, .tools .btn.pip) { display: none; }' +
      '.fdown { position: absolute; left: 8px; bottom: 40px; max-width: calc(100% - 60px); box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; padding: 3px 10px 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; line-height: 18px; color: #fff; pointer-events: none; background: var(--hc-glass); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }' +
      '.fdown span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fdown ha-icon { --mdc-icon-size: 14px; flex: none; color: var(--warning-color, #ffa600); }' +
      '.fdown[hidden], .tile.off .fdown { display: none; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .fdown { font-size: 15px; left: max(16px, env(safe-area-inset-left)); bottom: calc(max(16px, env(safe-area-inset-bottom)) + 40px); }' +
      '.spin { position: absolute; inset: 0; margin: auto; width: 24px; height: 24px; box-sizing: border-box; border-radius: 50%; display: none;' +
      ' border: 2px solid rgba(255,255,255,0.18); border-top-color: rgba(255,255,255,0.9); animation: hc-spin 0.8s linear infinite; pointer-events: none; }' +
      '.tile.loading:not(.off) .spin { display: block; }' +
      // Name on the image: a glass pill with the live dot, not a dark gradient over the bottom of the picture.
      '.label { position: absolute; left: 8px; bottom: 8px; max-width: calc(100% - 16px); box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px;' +
      ' padding: 3px 10px 3px 8px; border-radius: 999px; font-size: 12px; font-weight: 500; line-height: 18px; color: #fff; pointer-events: none;' +
      ' background: var(--hc-glass); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); }' +
      '.label .dot { animation: hc-live 2.4s ease-in-out infinite; }' +
      '.label .text { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.label .kind { flex: none; padding: 0 6px; border-radius: 999px; font-size: 10px; font-weight: 500; letter-spacing: 0.02em; background: rgba(255,255,255,0.18); }' +
      '.label .kind[hidden] { display: none; }' +
      // HD / SD in fullscreen, at the right of the name (above it on a narrow screen with the pan & tilt pad): the
      // switch of ha-baby-monitor-card
      '.fullq { position: absolute; left: calc(100% + 6px); top: 50%; transform: translateY(-50%); display: inline-flex; padding: 2px; gap: 2px; border-radius: 12px;' +
      ' pointer-events: auto; background: rgba(15,15,22,0.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.25); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }' +
      '.fq { font-size: 11px; font-weight: 600; letter-spacing: 0.02em; line-height: 18px; padding: 0 8px; border-radius: 10px; cursor: pointer; color: rgba(255,255,255,0.8);' +
      ' user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }' +
      '.fq.on { background: #fff; color: #1b1b22; box-shadow: 0 1px 2px rgba(0,0,0,0.18); cursor: default; }' +
      '.fq:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '@media (max-width: 600px) { .tile.has-ptz .fullq { left: 0; top: auto; bottom: calc(100% + 8px); transform: none; } }' +
      // Nothing left on the name's label (hide_overlay): the switch alone in its place
      '.tile.no-name:not(.motion):not(.sound) .label:has(.fullq):not(:has(.kind:not([hidden]))) { display: inline-flex; padding: 0; background: none; -webkit-backdrop-filter: none; backdrop-filter: none; }' +
      '.tile.no-name:not(.motion):not(.sound) .label:not(:has(.kind:not([hidden]))) .fullq { position: static; transform: none; }' +
      // hide_overlay: name — the label keeps the stream badge and the motion and sound marks, and goes without any
      '.tile.no-name .label :is(.dot, .text) { display: none; }' +
      '.tile.no-name:not(.motion):not(.sound) .label:not(:has(.fullq)):not(:has(.kind:not([hidden]))) { display: none; }' +
      '.tile.no-name .label { padding: 3px 8px; }' +
      // overlay_timeout: everything over the image fades out, except a motion or a sound heard and an unavailable camera
      '.fullq, .lfold, .lpill, .tile > :is(.label, .pad, .lens, .frs, .presetsel, .replysel, .fullbar) { transition: opacity 0.3s; }' +
      '.tile.idle:not(.motion):not(.sound):not(.off) > .label, .tile.idle :is(.fullq, .lfold, .lpill), .tile.idle > :is(.tools, .pad, .lens, .frs, .presetsel, .replysel, .fullbar, .unzoom) { opacity: 0; }' +
      '.tile.off .slp { display: none; }' +
      '.tile.locked > :is(.lens2, .tools, .pad, .lens, .frs, .presetsel, .replysel, .fullbar, .unzoom), .tile.locked .fullq { pointer-events: none; }' +
      ':is(.tile:fullscreen, .tile.pseudo).idle .open { cursor: none; }' +
      '.tile.off .tools .btn.pip { display: none; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .label .kind { font-size: 12px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .label { font-size: 15px; padding: 5px 14px 5px 12px; left: max(16px, env(safe-area-inset-left));' +
      ' bottom: max(16px, env(safe-area-inset-bottom)); }' +
      // Above the pan & tilt pad: on narrow tiles the pad reaches the corner of the pan & tilt button.
      '.tools { position: absolute; top: 8px; right: 8px; z-index: 1; display: flex; gap: 6px; transition: opacity 0.15s; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .tools { top: max(16px, env(safe-area-inset-top)); right: max(16px, env(safe-area-inset-right)); }' +
      '.btn { width: 30px; height: 30px; box-sizing: border-box; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer;' +
      ' color: #fff; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3);' +
      ' -webkit-tap-highlight-color: transparent; user-select: none; transition: background 0.15s, transform 0.1s; }' +
      '.btn:hover { background: rgba(14, 16, 20, 0.66); }' +
      '.btn:active { transform: scale(0.94); }' +
      '.btn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.btn ha-icon { --mdc-icon-size: 17px; }' +
      // The zoom level, top left: a tap goes back to the whole image
      '.tile .btn.unzoom:not(.move) { position: absolute; z-index: 1; top: 8px; left: 8px; width: auto; min-width: 46px; padding: 0 8px; border-radius: 999px; font-size: 13px; font-weight: 500;' +
      ' font-variant-numeric: tabular-nums; }' +
      '.tile .btn.unzoom[hidden], .tile.clip .btn.unzoom { display: none; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .btn.unzoom:not(.move) { top: max(16px, env(safe-area-inset-top)); left: max(16px, env(safe-area-inset-left)); width: auto; font-size: 15px; }' +
      // Under the list of the preset positions, when it shows
      '.tile.ptz-open:has(.presetsel) .btn.unzoom:not(.move) { top: 44px; }' +
      ':is(.tile:fullscreen, .tile.pseudo).has-ptz:has(.presetsel) .btn.unzoom:not(.move) { top: calc(max(16px, env(safe-area-inset-top)) + 50px); }' +
      // The second lens of a dual lens camera, top left: a still picture, the button that folds it, and the pill left then
      // (alone too on a tile without room for the picture: HC_LENS_ROOM)
      '.lens2 { --l2: min(190px, 36cqw); position: absolute; top: 8px; left: 8px; z-index: 1; }' +
      '.lens2[hidden], .tile.clip .lens2, .tile.zoomed.ptz-open .lens2 { display: none; }' +
      '.inset { position: relative; display: block; width: var(--l2); box-sizing: border-box; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 9px; cursor: pointer; color: rgba(255,255,255,0.7);' +
      ' background: #1b1e23; border: 2px solid rgba(255,255,255,0.9); box-shadow: 0 2px 10px rgba(0,0,0,0.35); -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }' +
      '.inset img { display: block; width: 100%; height: 100%; object-fit: cover; -webkit-touch-callout: none; pointer-events: none; }' +
      '.inset ha-icon { visibility: hidden; position: absolute; inset: 0; margin: auto; width: 20px; height: 20px; --mdc-icon-size: 20px; }' +
      '.lens2:is(.off, .ko) .inset img { visibility: hidden; } .lens2:is(.off, .ko) .inset ha-icon { visibility: visible; }' +
      '.lname { position: absolute; left: 4px; bottom: 4px; max-width: calc(100% - 8px); box-sizing: border-box; padding: 0 8px; border-radius: 999px; font-size: 11px; font-weight: 500; line-height: 17px; color: #fff;' +
      ' background: rgba(14, 16, 20, 0.6); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.lens2 .lfold { position: absolute; top: 4px; left: calc(var(--l2) - 34px); }' +
      '.lpill { display: none; align-items: center; gap: 6px; height: 30px; max-width: 45cqw; box-sizing: border-box; padding: 0 12px 0 9px; border-radius: 999px; font-size: 12px; font-weight: 500; color: #fff; cursor: pointer;' +
      ' background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); touch-action: manipulation;' +
      ' -webkit-tap-highlight-color: transparent; -webkit-touch-callout: none; user-select: none; -webkit-user-select: none; }' +
      '.lpill ha-icon { --mdc-icon-size: 17px; flex: none; } .lpill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
      ':is(.inset, .lpill):focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.lens2.folded :is(.inset, .lfold) { display: none; } .lens2.folded .lpill { display: inline-flex; }' +
      '@container (max-width: 339px) { .lens2 :is(.inset, .lfold) { display: none; } .lens2 .lpill { display: inline-flex; } }' +
      '@media (pointer: coarse) { .lens2 .lfold { left: calc(var(--l2) - 40px); } .lpill { height: 36px; } }' +
      '.tile.ptz-open:has(.presetsel) .lens2 { top: 44px; }' +
      '.tile.zoomed .lens2 { margin-top: 44px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lens2 { --l2: clamp(140px, 26cqw, 320px); top: max(16px, env(safe-area-inset-top)); left: max(16px, env(safe-area-inset-left)); }' +
      ':is(.tile:fullscreen, .tile.pseudo).has-ptz:has(.presetsel) .lens2 { top: calc(max(16px, env(safe-area-inset-top)) + 50px); }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lens2 .lfold { left: calc(var(--l2) - 44px); }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lpill { height: 40px; font-size: 14px; padding: 0 16px 0 12px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lname { font-size: 13px; line-height: 20px; }' +
      // On: the same glass, the icon in the accent colour (no fill, like the other ha-* cards), and a faint
      // accent ring that keeps the state readable where light scenes turn the glass grey.
      '.tile.ptz-open .btn.ptz, .tile.reply-open .btn.reply, .tile.set-open .btn.cset, .btn.sound.on, .move:active { color: var(--primary-color, #03a9f4);' +
      ' box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-color, #03a9f4) 40%, transparent); }' +
      // Narrow tiles: the up arrow would run into the other buttons.
      '.tile.ptz-open .tools .btn:not(.ptz) { display: none; }' +
      // Pan & tilt: a round pad, its four arrows around a centre dot, in the bottom right corner (under the
      // thumb), sized to the tile (container units). Lightly tinted and not blurred: the image stays visible
      // through it, the arrows keep a shadow to stay readable on any scene.
      '.tile { --pad: min(120px, 58cqh); }' +
      '.pad { display: none; position: absolute; width: var(--pad); height: var(--pad); border-radius: 50%;' +
      ' right: 8px; bottom: 8px; background: rgba(14, 16, 20, 0.26); border: 1px solid rgba(255, 255, 255, 0.2); }' +
      '.tile.ptz-open.has-ptz .pad, :is(.tile:fullscreen, .tile.pseudo).has-ptz .pad { display: block; }' +
      '.pad::after { content: ""; position: absolute; inset: 0; margin: auto; width: calc(var(--pad) * 0.07); height: calc(var(--pad) * 0.07); border-radius: 50%;' +
      ' background: rgba(255,255,255,0.22); pointer-events: none; }' +
      '.pad:has(.guard)::after { display: none; }' +
      '.move.guard { inset: 0; margin: auto; }' +
      '.bat, .slp, .wif { display: inline-flex; align-items: center; gap: 2px; flex: none; font-size: 11px; font-variant-numeric: tabular-nums; }' +
      '.bat, .wif { color: var(--warning-color, #ffa600); } .bat.chg { color: var(--success-color, #43a047); } .bat ha-icon, .slp ha-icon, .wif ha-icon { --mdc-icon-size: 13px; } .slp { color: rgba(255,255,255,0.75); }' +
      '.bat[hidden], .slp[hidden], .wif[hidden] { display: none; }' +
      '.move { --s: calc(var(--pad) * 0.32); position: absolute; width: var(--s); height: var(--s); touch-action: none;' +
      ' background: transparent; border-color: transparent; -webkit-backdrop-filter: none; backdrop-filter: none; }' +
      '.move:hover { background: rgba(255,255,255,0.12); }' +
      '.move:active { background: var(--hc-glass); }' +
      '.move ha-icon { --mdc-icon-size: calc(var(--s) * 0.62); filter: drop-shadow(0 1px 2px rgba(0,0,0,0.7)); }' +
      '.move.left { left: 2px; top: calc(50% - var(--s) / 2); }' +
      '.move.right { right: 2px; top: calc(50% - var(--s) / 2); }' +
      '.move.up { top: 2px; left: calc(50% - var(--s) / 2); }' +
      '.move.down { bottom: 2px; left: calc(50% - var(--s) / 2); }' +
      '.move.dis { opacity: 0.35; cursor: default; }' +
      // The name keeps clear of the pad.
      '.tile.ptz-open .label { max-width: calc(100% - var(--pad) - 24px); }' +
      ':is(.tile:fullscreen, .tile.pseudo) { --pad: 164px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .pad { right: max(24px, env(safe-area-inset-right)); bottom: max(24px, env(safe-area-inset-bottom)); }' +
      ':is(.tile:fullscreen, .tile.pseudo) .btn:not(.move) { width: 40px; height: 40px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .btn:not(.move) ha-icon { --mdc-icon-size: 20px; }' +
      // Mouse: the buttons show on hover, so the image stays clear. Touch: always shown, and larger.
      '@media (hover: hover) and (pointer: fine) {' +
      ' .tile:not(:hover):not(:focus-within):not(.ptz-open) .tools { opacity: 0; } }' +
      // Touch: buttons larger, and a pad never too small for a finger, even on a narrow tile.
      '@media (pointer: coarse) { .btn:not(.move) { width: 36px; height: 36px; } .btn:not(.move) ha-icon { --mdc-icon-size: 20px; }' +
      ' .tile { --pad: min(120px, max(84px, 58cqh)); } }' +
      // Motion badge on the image's label: an amber sensor icon that pulses while a motion sensor is on.
      '.mot { display: none; flex: none; color: var(--warning-color, #ffa600); animation: hc-motion 1.2s ease-in-out infinite; }' +
      '.label .mot ha-icon { --mdc-icon-size: 14px; }' +
      '.tile.motion .label .mot, .thumb.live.motion .label .mot { display: inline-flex; }' +
      // Sound mark (a baby crying…): the same amber pulse, its icon saying what is heard
      '.snd { display: none; flex: none; color: var(--warning-color, #ffa600); animation: hc-motion 1.2s ease-in-out infinite; }' +
      '.label .snd ha-icon { --mdc-icon-size: 14px; }' +
      '.tile.sound .label .snd, .thumb.live.sound .label .snd { display: inline-flex; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .label .snd ha-icon { --mdc-icon-size: 18px; }' +
      // The lamp, lit: warm yellow
      '.frs .btn.light:not(.off) ha-icon { color: #ffd54f; }' +
      // Auto tracking on: accent; the alarm sounding: red, pulsing
      '.frs .btn:is(.track, .patrol):not(.off) ha-icon { color: var(--primary-color, #03a9f4); }' +
      '.frs .btn.siren:not(.off) ha-icon { color: #ff5a52; animation: hc-motion 0.8s ease-in-out infinite; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .label .mot ha-icon { --mdc-icon-size: 18px; }' +
      '@keyframes hc-motion { 50% { opacity: 0.45; transform: scale(0.82); } }' +
      '.btn.sent, .presetsel.sent, .fullbar select.sent { box-shadow: inset 0 0 0 1.5px var(--primary-color, #03a9f4), 0 0 0 2px color-mix(in srgb, var(--primary-color, #03a9f4) 40%, transparent); }' +
      '.frs .btn.busy ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }' +
      '@media (prefers-reduced-motion: reduce) { .label .dot, .spin, .pending ha-icon, .mot, .snd, .frs .btn.siren ha-icon, .frs .btn.busy ha-icon, .fullbar .btn.chime ha-icon { animation: none; } }' +
      // Every camera hidden: a quiet panel where the grid would be, saying how to bring one back.
      '.asleep { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 64px; padding: 12px; box-sizing: border-box;' +
      ' border-radius: 12px; border: 1px dashed var(--divider-color, rgba(128,128,128,0.3)); font-size: 12px; color: var(--secondary-text-color); text-align: center; }' +
      '.asleep ha-icon { --mdc-icon-size: 18px; color: var(--hc-on); }' +
      '.empty { display: flex; align-items: center; gap: 10px; color: var(--secondary-text-color); }' +
      HC_BANNER_STYLE +
      // Mini card. Only its compact ha-card is a size container; a size container takes no width from its
      // content, so in a parent sized by its content it would fold to its padding: an empty, zero-height grid
      // before it gives the host up to 240px there, and no minimum. The header icon keeps its 40px.
      ':host([mini]) { display: block; min-width: 0; }' +
      ':host([mini])::before { content: ""; display: grid; grid-template-columns: minmax(0, 240px); height: 0; }' +
      'ha-card.mini { container: hc-card / inline-size; }' +
      // Top right of the header: the button that opens the panel, and the detail button (the full card and back).
      '.zoom, .open-panel { flex: none; cursor: pointer; width: 24px; height: 24px; margin: -4px -4px 0 0; border-radius: 50%; display: grid; place-items: center;' +
      ' color: var(--secondary-text-color); --mdc-icon-size: 16px; -webkit-tap-highlight-color: transparent; }' +
      '.zoom:hover, .open-panel:hover { background: color-mix(in srgb, var(--secondary-text-color) 14%, transparent); color: var(--primary-text-color); }' +
      '.zoom:focus-visible, .open-panel:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      // Compact view: a snapshot per camera, as many per row as fit (one camera takes the whole width).
      '.thumbs { display: grid; gap: 6px; grid-template-columns: repeat(auto-fit, minmax(84px, 1fr)); }' +
      '.thumb { position: relative; aspect-ratio: var(--hc-ratio, 1.7778); border-radius: 10px; overflow: hidden; background: #0d0f12; cursor: pointer;' +
      ' -webkit-tap-highlight-color: transparent; }' +
      '.thumb::after { content: ""; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.07); pointer-events: none; }' +
      '.thumb:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.thumb img { display: block; width: 100%; height: 100%; object-fit: cover; }' +
      '.thumb .na { display: block; }' +
      '.thumb.live:not(.failed) .na, .thumb.failed img { display: none; }' +
      '.thumb .label { left: 4px; bottom: 4px; max-width: calc(100% - 8px); padding: 1px 8px 1px 6px; font-size: 11px; gap: 5px; }' +
      '.thumb .label ha-icon { --mdc-icon-size: 13px; flex: none; }' +
      '.thumb.hidden .label { color: color-mix(in srgb, var(--hc-on) 55%, #fff); }' +
      '.thumb:is(.off, .failed) .label { color: rgba(255,255,255,0.62); }' +
      // Its picture's age and source, top left (amber when old, red when a capture failed), and its capture button, top
      // right, in the frosted glass of the tile buttons. A small thumbnail keeps the icon and the age only.
      '.tcell { position: relative; min-width: 0; container-type: inline-size; }' +
      '.thumb .age { position: absolute; top: 4px; left: 4px; z-index: 1; max-width: calc(100% - 44px); box-sizing: border-box; display: inline-flex; align-items: center;' +
      ' gap: 4px; padding: 1px 7px 1px 5px; border-radius: 999px; font-size: 11px; line-height: 16px; color: #fff; white-space: nowrap; overflow: hidden;' +
      ' background: var(--hc-glass); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); }' +
      '.thumb .age[hidden] { display: none; }' +
      '.thumb .age ha-icon { --mdc-icon-size: 13px; flex: none; }' +
      '.thumb .age span { overflow: hidden; text-overflow: ellipsis; }' +
      '.thumb .age.ok ha-icon { color: #9fe1cb; }' +
      '.thumb .age.old { color: #fac775; }' +
      '.thumb .age.ko { color: #f7a1a1; }' +
      '.tcell > .cap { position: absolute; top: 4px; right: 4px; z-index: 1; width: 30px; height: 30px; border-radius: 50%; box-sizing: border-box; display: grid;' +
      ' place-items: center; color: #fff; --mdc-icon-size: 17px; cursor: pointer; background: var(--hc-glass); border: 1px solid var(--hc-glass-line);' +
      ' -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); -webkit-tap-highlight-color: transparent; }' +
      '.tcell > .cap:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.tcell > .cap.busy { cursor: progress; }' +
      '.tcell > .cap.busy ha-icon { animation: hc-spin 1s linear infinite; }' +
      // A picture that failed to load has no age to show; its capture button stays, to try again
      '.thumb.failed .age { display: none; }' +
      '@container (max-width: 159px) { .thumb .age .src { display: none; } }' +
      // The mini card's live player (#127): a popup at the top of the card, over the thumbnails (dimmed under it).
      ':host([mini]) ha-card { position: relative; }' +
      '.pop { position: absolute; left: 8px; right: 8px; top: 8px; z-index: 5; box-sizing: border-box; padding: 8px; border-radius: 12px;' +
      ' background: var(--ha-card-background, var(--card-background-color, #fff)); border: 1px solid var(--divider-color, rgba(127,127,127,0.25));' +
      ' box-shadow: 0 8px 28px rgba(0,0,0,0.28); }' +
      'ha-card:has(.pop) .view, ha-card:has(.pop) .head { filter: blur(1.5px); opacity: 0.5; pointer-events: none; }' +
      '.phead { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; min-width: 0; }' +
      '.pname { flex: 1; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
      '.pstate { display: inline-flex; align-items: center; gap: 5px; flex: none; padding: 2px 10px; border-radius: 999px; font-size: 12px;' +
      ' background: var(--secondary-background-color, rgba(127,127,127,0.12)); color: var(--secondary-text-color); }' +
      '.pstate ha-icon { --mdc-icon-size: 14px; }' +
      '.pstate .rec { width: 8px; height: 8px; border-radius: 50%; background: var(--hc-live); animation: hc-live 1.6s ease-in-out infinite; }' +
      '.pop.still .psnap { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }' +
      '.pop.still .pstate.old { color: color-mix(in srgb, var(--warning-color, #ffa600) 70%, var(--primary-text-color)); background: color-mix(in srgb, var(--warning-color, #ffa600) 16%, transparent); }' +
      '.pfoot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 8px; font-size: 12px; color: var(--secondary-text-color); }' +
      '.pfoot > span:first-child { flex: 1 1 150px; }' +
      '.plive { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; box-sizing: border-box; padding: 0 14px; border-radius: 999px; border: 1px solid var(--divider-color, rgba(127,127,127,0.3)); color: var(--primary-text-color); font-size: 13px; font-weight: 500; cursor: pointer; --mdc-icon-size: 18px; -webkit-tap-highlight-color: transparent; }' +
      '.plive.deny { cursor: default; color: var(--secondary-text-color); border-style: dashed; }' +
      '.plive:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.pop.live .pstate { color: var(--hc-live); background: color-mix(in srgb, var(--hc-live) 12%, transparent); }' +
      '.pop.off .pstate { color: var(--warning-color, #ffa600); background: color-mix(in srgb, var(--warning-color, #ffa600) 14%, transparent); }' +
      '.phead .pbtn { position: static; color: var(--secondary-text-color); background: none; border: 0; -webkit-backdrop-filter: none; backdrop-filter: none; }' +
      '.pvid { position: relative; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; background: #0d0f12; }' +
      '.pvid > hc-camera-stream, .pvid > .ppost { position: absolute; inset: 0; width: 100%; height: 100%; }' +
      '.pvid :is(ha-camera-stream, ha-web-rtc-player, ha-hls-player, hc-camera-still, hc-frigate-player) { display: block; width: 100%; height: 100%; --video-max-height: 100%; }' +
      '.pop:focus { outline: none; }' +
      '.pvid > .ppost { object-fit: cover; filter: blur(6px) brightness(0.6); transform: scale(1.06); }' +
      '.pop.live .ppost, .pop.connecting hc-camera-stream, .pop.off hc-camera-stream { visibility: hidden; }' +
      '.pover { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: #fff;' +
      ' font-size: 13px; pointer-events: none; }' +
      '.pover:empty { display: none; }' +
      '.pover ha-icon { --mdc-icon-size: 26px; color: #fac775; }' +
      '.pop.off .pover > span:not(.pretry) { color: #fac775; }' +
      '.pspin { width: 26px; height: 26px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.25); border-top-color: #fff; animation: hc-spin 0.8s linear infinite; }' +
      '.pretry { pointer-events: auto; cursor: pointer; padding: 3px 14px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.55); color: #fff; }' +
      '.pretry:focus-visible, .pbtn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.ptools { position: absolute; right: 6px; bottom: 6px; display: flex; gap: 6px; }' +
      '.pbtn { width: 32px; height: 32px; border-radius: 50%; box-sizing: border-box; display: grid; place-items: center; color: #fff; --mdc-icon-size: 18px;' +
      ' cursor: pointer; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);' +
      ' -webkit-tap-highlight-color: transparent; }' +
      '.pop:not(.live) .ptools [data-action="psound"], .pop:not(.live, .still) .ptools [data-action="pfull"] { display: none; }' +
      '.pvid:fullscreen { border-radius: 0; }' +
      // A tiny thumbnail (four in a row on a phone): the age alone, and a smaller button clear of the name
      '@container (max-width: 119px) { .thumb .age { padding: 1px 6px; max-width: calc(100% - 36px); } .thumb .age ha-icon { display: none; }' +
      ' .tcell > .cap { width: 24px; height: 24px; --mdc-icon-size: 14px; } }' +
      // Preset positions, with the arrows (top left of the tile)
      '.presetsel, .replysel { display: none; position: absolute; top: 8px; left: 8px; z-index: 2; max-width: calc(100% - 60px); height: 30px; padding: 0 28px 0 12px;' +
      // Its own look and chevron: WebKit may paint its native light control under the white text
      ' -webkit-appearance: none; appearance: none; text-overflow: ellipsis;' +
      ' border-radius: 15px; border: 1px solid var(--hc-glass-line); background: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 6%22%3E%3Cpath d=%22M1 1l4 4 4-4%22 fill=%22none%22 stroke=%22%23fff%22 stroke-width=%221.6%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") no-repeat right 11px center / 10px 6px var(--hc-glass); color: #fff; font: inherit; font-size: 13px;' +
      ' -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); cursor: pointer; }' +
      ':is(.presetsel, .replysel, .fullbar select) option { color: #000; }' +
      '.tile.ptz-open .presetsel, :is(.tile:fullscreen, .tile.pseudo).has-ptz .presetsel { display: block; }' +
      '.tile.reply-open .replysel { display: block; }' +
      // The camera's settings: a small panel under its button
      '.fullbar { display: none; flex-direction: column; gap: 4px; position: absolute; z-index: 2; top: calc(max(16px, env(safe-area-inset-top)) + 50px); right: max(16px, env(safe-area-inset-right));' +
      ' box-sizing: border-box; width: min(340px, calc(100% - 32px)); max-height: calc(100% - 90px); overflow-y: auto; padding: 10px 10px 10px 16px; border-radius: 16px; border: 1px solid var(--hc-glass-line);' +
      ' background: rgba(14, 16, 20, 0.78); color: #fff; font-size: 14px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }' +
      '.fullbar :is(label, .row) { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 40px; }' +
      ':is(.tile:fullscreen, .tile.pseudo).set-open .fullbar { display: flex; }' +
      '.fullbar select { flex: 0 1 auto; min-width: 0; max-width: 170px; height: 34px; padding: 0 28px 0 12px; -webkit-appearance: none; appearance: none; text-overflow: ellipsis; border-radius: 16px; border: 1px solid var(--hc-glass-line); background: url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 6%22%3E%3Cpath d=%22M1 1l4 4 4-4%22 fill=%22none%22 stroke=%22%23fff%22 stroke-width=%221.6%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") no-repeat right 11px center / 10px 6px var(--hc-glass); color: #fff; font: inherit; font-size: 13px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); cursor: pointer; }' +
      '.fullbar select:disabled { opacity: 0.45; cursor: default; }' +
      '.fullbar .btn.chime { width: 36px; height: 36px; flex: none; } .fullbar .btn.chime.off { color: rgba(255,255,255,0.55); } .fullbar .btn.chime:not(.off) ha-icon { color: var(--primary-color, #03a9f4); } .fullbar .btn.chime.busy ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }' +
      '.tile:is(.clip, .off, .asking) :is(.presetsel, .replysel, .fullbar) { display: none !important; }' +
      // Frigate: detection and recording switches in the bottom right corner (hidden with the pan & tilt pad there and
      // in fullscreen); the name stops before them.
      '.frs { position: absolute; right: 8px; bottom: 8px; z-index: 1; display: flex; gap: 6px; }' +
      '.frs .btn:not(.off) { color: #fff; } .frs .btn:is(.frec, .mrec):not(.off) ha-icon { color: #ff5a52; }' +
      '.frs .btn.off { color: rgba(255,255,255,0.55); } .frs .btn.dis { opacity: 0.45; cursor: default; }' +
      '.tile.clip .frs { display: none; }' +
      // Hold to talk: red once the camera hears, pulsing until then
      '.btn.talk, .pbtn[data-action="ptalk"] { touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }' +
      ':is(.btn.talk, .pbtn[data-action="ptalk"]):is(.held, .on) { color: #ff5a52; box-shadow: inset 0 0 0 1px rgba(255, 90, 82, 0.8); }' +
      '.frs .btn.talk:is(.held, .on) { color: #ff5a52; }' +
      ':is(.btn.talk, .pbtn[data-action="ptalk"]).held:not(.on) ha-icon { animation: hc-motion 0.8s ease-in-out infinite; }' +
      '@media (prefers-reduced-motion: reduce) { :is(.btn.talk, .pbtn[data-action="ptalk"]) ha-icon { animation: none !important; } }' +
      ':is(.tile:fullscreen, .tile.pseudo) .frs { align-items: center; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .btn.talk:not(.move) { width: 56px; height: 56px; }' +
      ':is(.tile:fullscreen, .tile.pseudo) .btn.talk:not(.move) ha-icon { --mdc-icon-size: 26px; }' +
      '.pbtn[data-action="ptalk"][hidden], .pop:not(.live) .ptools [data-action="ptalk"]:not(.held) { display: none; }' +
      // Kept with the arrows shown and in fullscreen (a baby camera's night light, auto tracking while steering):
      // stacked above the pad, or in the fullscreen corner
      '.tile { --frs-b: 30px; } @media (pointer: coarse) { .tile { --frs-b: 36px; } } :is(.tile:fullscreen, .tile.pseudo) { --frs-b: 40px; }' +
      '.tile.ptz-open .frs { bottom: calc(16px + var(--pad)); }' +
      ':is(.tile:fullscreen, .tile.pseudo) .frs { right: max(24px, env(safe-area-inset-right)); bottom: max(24px, env(safe-area-inset-bottom)); }' +
      ':is(.tile:fullscreen, .tile.pseudo).has-ptz .frs { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 12px); }' +
      // The name stops before the buttons, however many
      '.tile.has-frs:not(.ptz-open) .label { max-width: calc(100% - 24px - var(--frs-n, 2) * (var(--frs-b) + 6px)); }' +
      // Small tiles (a phone's two-column wall): smaller buttons closer to the edges, so the image stays visible.
      // Fullscreen keeps its own sizes (a phone in portrait is narrow too).
      '@container (max-width: 399px) or (max-height: 224px) {' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) { --frs-b: 28px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) :is(.tools, .frs) { gap: 4px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .tools { top: 6px; right: 6px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo):not(.ptz-open) .btn.unzoom:not(.move) { top: 6px; left: 6px; font-size: 12px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo):not(.ptz-open) .frs { right: 6px; bottom: 6px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .btn:not(.move) { width: 28px; height: 28px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .btn:not(.move) ha-icon { --mdc-icon-size: 16px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .label { left: 6px; bottom: 6px; padding: 2px 8px 2px 6px; font-size: 11px; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .label .kind { display: none; }' +
      // The recording and the patrol, off, wait for a larger tile: the name keeps its place
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .frs :is(.mrec, .patrol).off { display: none; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo).has-frs:not(.ptz-open) .label { max-width: calc(100% - 18px - (var(--frs-n, 2) - var(--frs-less, 0)) * 32px); } }' +
      // Very small tiles: only the essentials (pan & tilt, sound, details); picture in picture, Frigate's page and the
      // switches that are off wait for fullscreen, a tap away. A switch that is on (the alarm sounding, the night
      // light lit) stays, so it can be seen and turned off.
      '@container (max-width: 279px) or (max-height: 157px) {' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .tools :is(.pip, .frigate) { display: none; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo) .frs :is(.btn.off, .patrol, .reply, .btn.talk:not(.held)), .tile:not(:is(:fullscreen)):not(.pseudo) .label :is(.wif, .bat.chg), .tile.ptz-open:not(:is(:fullscreen)):not(.pseudo) .frs { display: none; }' +
      ' .tile:not(:is(:fullscreen)):not(.pseudo).has-frs:not(.ptz-open) .label { max-width: calc(100% - 18px - var(--frs-on, 1) * 32px); }' +
      ' .na { padding-bottom: 18px; } }' +
      // Optical zoom: a bar at the bottom of the image, in the place of the name (a motion or a sound stays, above it) while the pan & tilt pad is open; bottom centre
      // in fullscreen, above the pad on a phone.
      '.lens { display: none; position: absolute; z-index: 1; left: 8px; bottom: 8px; width: calc(100% - var(--pad) - 24px); max-width: 220px; height: 30px; box-sizing: border-box; align-items: center; border-radius: 999px; color: #fff; background: var(--hc-glass); border: 1px solid var(--hc-glass-line); -webkit-backdrop-filter: blur(10px) saturate(1.3); backdrop-filter: blur(10px) saturate(1.3); }' +
      '.lens:not(:has(input)) { width: auto; }' +
      '.tile.has-lens.ptz-open .lens, :is(.tile:fullscreen, .tile.pseudo).has-lens .lens { display: flex; }' +
      '.tile.has-lens.ptz-open:not(.motion):not(.sound) .label { display: none; }' +
      '.tile.has-lens.ptz-open .label { bottom: 44px; }' +
      '.tile.has-lens.ptz-open .label :is(.dot, .text, .kind) { display: none; }' +
      '.tile.has-lens.ptz-open:is(.motion, .sound) .fdown { bottom: 76px; }' +
      '.tile:is(.off, .clip) .lens { display: none !important; }' +
      '.tile.ptz-open:not(.has-ptz) .lens { width: min(220px, calc(100% - 16px)); }' +
      '.tile.ptz-open:not(.has-ptz) .lens:not(:has(input)) { width: auto; }' +
      '.tile.ptz-open:not(.has-ptz) .frs { bottom: 46px; }' +
      '.lz { flex: none; width: 32px; height: 100%; display: grid; place-items: center; border-radius: 999px; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }' +
      '.lz ha-icon { --mdc-icon-size: 18px; }' +
      '.lz:hover { background: rgba(255,255,255,0.12); }' +
      '.lz:active { color: var(--primary-color, #03a9f4); }' +
      '.lz:focus-visible, .lens input:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: -2px; border-radius: 999px; }' +
      '.lz.dis, .lens input:disabled { opacity: 0.35; cursor: default; }' +
      '.lens input { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; width: 0; height: 100%; margin: 0; padding: 0; background: none; cursor: pointer; touch-action: none; }' +
      '.lens input::-webkit-slider-runnable-track { height: 2px; border-radius: 2px; background: linear-gradient(to right, #fff var(--v, 0%), rgba(255,255,255,0.35) var(--v, 0%)); }' +
      '.lens input::-moz-range-track { height: 2px; border-radius: 2px; background: linear-gradient(to right, #fff var(--v, 0%), rgba(255,255,255,0.35) var(--v, 0%)); }' +
      '.lens input::-webkit-slider-thumb { -webkit-appearance: none; width: 12px; height: 12px; margin-top: -5px; border: 0; border-radius: 50%; background: #fff; }' +
      '.lens input::-moz-range-thumb { width: 12px; height: 12px; border: 0; border-radius: 50%; background: #fff; }' +
      '@media (pointer: coarse) { .lens { height: 36px; } .tile.has-lens.ptz-open :is(.label, .fdown) { bottom: 50px; } .tile.ptz-open:not(.has-ptz) .frs { bottom: 52px; } }' +
      '@container (max-height: 119px) { .tile.has-lens.ptz-open:has(.presetsel) .label { top: 8px; bottom: auto; height: 30px; padding: 0 8px; }' +
      ' .tile.has-lens.ptz-open:is(.motion, .sound) .presetsel { left: 44px; max-width: calc(100% - 96px); }' +
      ' .tile.has-lens.ptz-open.motion.sound .presetsel { left: 64px; max-width: calc(100% - 116px); } }' +
      '@container (max-width: 199px) { .tile.has-ptz:not(:is(:fullscreen)):not(.pseudo) .lens { width: auto; } .tile.has-ptz:not(:is(:fullscreen)):not(.pseudo) .lens input { display: none; } }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lens { left: 50%; bottom: max(24px, env(safe-area-inset-bottom)); width: 240px; max-width: none; height: 40px; transform: translateX(-50%); }' +
      ':is(.tile:fullscreen, .tile.pseudo) .lz { width: 44px; }' +
      ':is(.tile:fullscreen, .tile.pseudo).has-lens .label { max-width: calc(50% - 236px); }' +
      '@media (max-width: 767px) {' +
      ' :is(.tile:fullscreen, .tile.pseudo) .lens { left: auto; right: max(24px, env(safe-area-inset-right)); bottom: calc(max(24px, env(safe-area-inset-bottom)) + 48px); width: 200px; transform: none; }' +
      ' :is(.tile:fullscreen, .tile.pseudo).has-ptz .lens { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 12px); }' +
      ' :is(.tile:fullscreen, .tile.pseudo).has-ptz.has-lens .frs { bottom: calc(max(24px, env(safe-area-inset-bottom)) + var(--pad) + 64px); }' +
      ' :is(.tile:fullscreen, .tile.pseudo).has-lens .label { max-width: calc(100% - 32px); }' +
      '}' +
      // The alarm's confirmation, at the top of the tile
      '.sirenask { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); z-index: 3; max-width: calc(100% - 16px); box-sizing: border-box;' +
      ' display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 10px; border-radius: 18px; border: 1px solid var(--hc-glass-line);' +
      ' background: rgba(14, 16, 20, 0.78); color: #fff; font-size: 13px; -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); }' +
      // The tile's own buttons step aside while it asks
      '.tile.asking .tools { visibility: hidden; }' +
      // With the warning first, its three buttons take a row of their own on a narrow tile
      '@container (max-width: 599px) { .sirenask.pre { flex-wrap: wrap; justify-content: flex-end; width: max-content; } .sirenask.pre .stext { flex: 1 1 calc(100% - 40px); white-space: normal; } }' +
      '.sirenask ha-icon { --mdc-icon-size: 18px; color: #ff5a52; flex: none; }' +
      '.sirenask .stext { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }' +
      '.sirenask .sbtn { flex: none; padding: 4px 10px; border-radius: 14px; cursor: pointer; border: 1px solid var(--hc-glass-line); }' +
      '.sirenask .siren_yes { color: #ff5a52; border-color: color-mix(in srgb, #ff5a52 55%, transparent); }' +
      '.sirenask .siren_pre { color: var(--warning-color, #ffa600); border-color: color-mix(in srgb, var(--warning-color, #ffa600) 55%, transparent); }' +
      '.sirenask .sbtn:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      // An event's clip over the tile, with its Live button back
      '.clipv { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; background: #000; z-index: 2; }' +
      '.livebtn { position: absolute; top: 8px; left: 8px; z-index: 3; width: auto; padding: 0 12px 0 10px; gap: 6px; border-radius: 15px; font-size: 13px; font-weight: 500; }' +
      '.tile.clip .tools, .tile.clip .label { display: none; }' +
      // The events of the Frigate cameras under the grid: folded (a row) or listed
      '.events { margin-top: 12px; min-width: 0; }' +
      'ha-card.solo .events { margin: 12px; }' +
      // The recordings: the same row, unfolded into their timeline
      '.recs { min-width: 0; } ha-card.solo .recs { margin: 12px; } .recs hc-recordings { margin-top: 12px; }' +
      '.recs > .evfold > ha-icon:first-child { color: var(--primary-color, #03a9f4); }' +
      '.evfold { display: flex; align-items: center; gap: 10px; padding: 8px 10px 8px 12px; border-radius: 12px; cursor: pointer;' +
      ' background: var(--secondary-background-color, rgba(127,127,127,0.1)); -webkit-tap-highlight-color: transparent; }' +
      '.evfold:focus-visible, .events [data-ev]:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 1px; }' +
      '.evfold > ha-icon { --mdc-icon-size: 20px; color: var(--warning-color, #ffa600); flex: none; }' +
      '.evfold .tx, .evrow .tx { flex: 1; min-width: 0; }' +
      '.evfold .k { font-size: 14px; font-weight: 500; }' +
      '.evfold .s, .evrow .s { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.evfold .stack { display: flex; flex: none; padding-left: 12px; }' +
      '.evfold .stack .th { width: 44px; height: 28px; border-radius: 6px; margin-left: -12px; border: 2px solid var(--card-background-color, #fff);' +
      ' background: #20232a center / cover; }' +
      '.evfold.mini { gap: 8px; padding: 6px 8px 6px 10px; margin-top: 10px; } .evfold.mini .k { font-size: 13px; }' +
      '.events .chev { --mdc-icon-size: 22px; color: var(--secondary-text-color); display: inline-flex; cursor: pointer; border-radius: 50%; }' +
      '.evhead { display: flex; align-items: center; gap: 8px; padding: 10px 0 6px; border-top: 1px solid var(--divider-color); }' +
      '.evhead .t { font-size: 14px; font-weight: 500; } .evhead small { font-size: 12px; color: var(--secondary-text-color); }' +
      '.evhead .chips { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }' +
      '.evhead .chips + .chev { margin-left: 2px; } .evhead small + .chev { margin-left: auto; }' +
      '.events .chip { font-size: 12px; padding: 2px 9px; border-radius: 10px; cursor: pointer; background: var(--secondary-background-color, rgba(127,127,127,0.1)); }' +
      '.events .chip.on { background: color-mix(in srgb, var(--primary-color, #03a9f4) 18%, transparent); color: var(--primary-color, #03a9f4); }' +
      '.evrow { display: flex; gap: 10px; align-items: center; padding: 7px 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }' +
      '.evrow + .evrow { border-top: 1px solid var(--divider-color); }' +
      '.evrow .th { flex: none; width: 76px; height: 43px; border-radius: 7px; background: #20232a center / cover; }' +
      '.evrow.noclip { cursor: default; } .evrow:not(.noclip):hover .k { color: var(--primary-color, #03a9f4); }' +
      '.evrow .k { font-size: 13px; font-weight: 500; display: flex; gap: 6px; align-items: center; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }' +
      '.evrow .k ha-icon { --mdc-icon-size: 16px; flex: none; color: var(--warning-color, #ffa600); } .evrow .k ha-icon.g-animal { color: #26a69a; }' +
      '.evrow .k ha-icon.g-vehicle { color: #5c6bc0; } .evrow .k ha-icon.g-other { color: var(--secondary-text-color); }' +
      '.evrow .sc { font-size: 12px; color: var(--secondary-text-color); flex: none; }' +
      '.evnone { font-size: 13px; color: var(--secondary-text-color); padding: 8px 0; }' +
      '</style>'
    );
  }

  // A preset chosen: the camera goes there; the list shows its placeholder again
  // The optical zoom's slider: followed while it is dragged, sent once let go (each value is a move of the lens)
  _onLensInput(ev) {
    const input = ev.composedPath().find((n) => n.dataset?.lens);
    const tile = input?.closest('.tile');
    if (!tile) return false;
    tile._lensDrag = ev.type === 'input';
    if (tile._lensDrag) {
      this._fillLens(input);
      // Let go where it started, there is no change event
      tile._lensAbort?.abort();
      tile._lensAbort = new AbortController();
      const release = () => {
        tile._lensAbort.abort();
        setTimeout(() => {
          if (!tile._lensDrag) return;
          tile._lensDrag = false;
          this._syncLens(tile);
        });
      };
      for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, release, { signal: tile._lensAbort.signal, capture: true });
    } else this._setLens(tile, input.dataset.lens, Number(input.value));
    return true;
  }

  _onChange(ev) {
    if (this._onLensInput(ev)) return;
    const sel = ev.composedPath().find((n) => n.dataset?.preset || n.dataset?.reply || n.dataset?.select);
    if (!sel || !sel.value) return;
    const tile = sel.closest('.tile');
    if (sel.dataset.select) {
      this._call('select', 'select_option', { entity_id: sel.dataset.select, option: sel.value }).catch(() => {});
      this._flashSent(sel);
      return;
    }
    this._call('select', 'select_option', { entity_id: sel.dataset.preset || sel.dataset.reply, option: sel.value }).catch(() => {});
    sel.selectedIndex = 0;
    if (sel.dataset.reply && tile) {
      tile.classList.remove('reply-open');
      this._flashSent(tile.querySelector('.btn.reply'));
    } else if (sel.dataset.preset) this._flashSent(sel);
  }

  _onClick(ev) {
    const path = ev.composedPath();
    if (this._swiped && ev.detail && ev.timeStamp - this._swiped < 100) {
      this._swiped = 0;
      return;
    }
    // The preset list is a native select: its clicks are its own
    if (path.some((n) => n.localName === 'select')) return;
    // The controls of a clip playing over a tile are the video's own
    if (path.some((n) => n.classList?.contains?.('clipv'))) return;
    if (path.some((n) => n.dataset?.wall !== undefined)) {
      this.toggleWall();
      return;
    }
    const evEl = path.find((n) => n.dataset?.ev);
    if (evEl) {
      this._onEvent(evEl, ev);
      return;
    }
    if (path.some((n) => n.dataset?.rec)) {
      this._openRecordings(!this._recOpen, !ev.detail);
      return;
    }
    const q = path.find((n) => n.dataset?.quality)?.dataset.quality;
    if (q) {
      if ((q === 'hd') !== this._hd()) this._toggleQuality();
      return;
    }
    const toggle = path.find((n) => n.dataset?.toggle);
    if (toggle) {
      const id = toggle.dataset.toggle;
      // One toggle at a time: taps while the switch has not answered are ignored, and so are taps on an
      // unavailable switch (its badge is disabled).
      if (this._isPending(id) || !this._usable(id)) return;
      // A camera as its own privacy control: turned on or off (cameras have no toggle action)
      const [domain] = id.split('.');
      const service = domain === 'camera' ? (this._state(id) === 'off' ? 'turn_on' : 'turn_off') : 'toggle';
      this._call(domain, service, { entity_id: id }).catch(() => {
        // Refused (not allowed, entity gone): the badge stops waiting at once instead of spinning for 15 s.
        const p = this._pending?.get(id);
        if (!p) return;
        clearTimeout(p.timer);
        this._pending.delete(id);
        this._headSig = null;
        this._update();
      });
      this._setPending(id);
      return;
    }
    const tile = path.find((n) => n.dataset?.cam);
    if (!tile) return;
    // The tap that brings the faded controls back does nothing else; a second one right after still zooms in
    const revealed = tile._idle?.revealed && ev.type === 'click' && !!ev.detail;
    const btn = path.find((n) => n.dataset?.action);
    const action = btn?.dataset.action;
    if (revealed && action !== 'open') return;
    // Between the optical zoom's buttons, or on its slider: not a tap on the image
    if (!btn && path.some((n) => n.classList?.contains?.('lens'))) return;
    // Held, not tapped (_onTalk)
    if (action === 'talk') return;
    if (action === 'ptz') tile.classList.toggle('ptz-open');
    else if (action === 'cset') btn.setAttribute('aria-expanded', String(tile.classList.toggle('set-open')));
    else if (path.some((n) => n.classList?.contains?.('fullbar')) && !btn) return;
    else if (action === 'reply') tile.classList.toggle('reply-open');
    else if (action === 'sound') this._toggleSound(tile);
    else if (action === 'pip') this._togglePip(tile);
    else if (action === 'fullscreen') this._toggleFullscreen(tile);
    else if (action === 'fullq') this._pickQuality(tile, btn.dataset.q);
    else if (action === 'unzoom') tile._zoom.reset();
    else if (action === 'lens_swap') this._swapLens(tile);
    else if (action === 'lens_fold') this._foldLens(tile, true);
    else if (action === 'lens_open') tile._lens2.open();
    else if (action === 'details') this._moreInfo(tile._cam?.camera || tile._entity);
    else if (action === 'live') this._stopClip(tile);
    else if (action === 'sirenask') {
      // A tap on the confirmation's text: nothing (no fullscreen behind it)
    } else if (action === 'siren_yes' || action === 'siren_no' || action === 'siren_pre') {
      // The alarm's confirmation: sounded on yes only; pre-siren plays a shorter deterrent warning
      if (action === 'siren_yes') this._call('siren', 'turn_on', { entity_id: btn.dataset.entity }).catch(() => {});
      else if (action === 'siren_pre') {
        this._flashSent(tile.querySelector('.btn.siren'));
        this._call('button', 'press', { entity_id: btn.dataset.entity }).catch(() => {});
      }
      this._sirenAsk(tile, null);
    } else if (HC_SWITCH_WORDS[action] || action === 'patrol') {
      const entity = btn.dataset.entity;
      if (btn.classList.contains('dis')) return;
      // A siren has no toggle, and a stray tap must not sound it: stopped at once while sounding, else asked first
      if (action === 'siren') {
        if (this._state(entity) === 'on') this._call('siren', 'turn_off', { entity_id: entity }).catch(() => {});
        else this._sirenAsk(tile, entity);
        return;
      }
      this._markTileBusy(btn, entity);
      this._call(action === 'light' ? 'light' : 'switch', 'toggle', { entity_id: entity }).catch(() => {});
    } else if (action === 'frigate') {
      const url = this._frigateUrl(tile._cam);
      if (url) this._openFrigate(url);
    }
    else if (action === 'chime') {
      if (!btn.classList.contains('dis')) {
        this._markTileBusy(btn, btn.dataset.entity);
        this._call('switch', 'toggle', { entity_id: btn.dataset.entity }).catch(() => {});
      }
    } else if (action === 'guard') {
      if (!btn.classList.contains('dis')) {
        this._flashSent(btn);
        this._call('button', 'press', { entity_id: btn.dataset.entity }).catch(() => {});
      }
    } else if (action === 'move' || action === 'lens') {
      // A pointer press already moved the camera (pointerdown); a click without a pointer did not.
      if (ev.type !== 'click' || !ev.detail) {
        this._move(btn);
        if (btn.dataset.cont) setTimeout(() => this._ptzStop(btn), HC_PTZ_HOLD_MS);
      }
    } else if (this._held(tile) && (this._allowed(tile._cam) || !this._fullscreen(tile))) this._askLive(tile);
    else this._tapImage(tile, ev, revealed);
  }

  // A tap on the image: fullscreen, and out of it again (arrows or not); a double tap zooms in on that point, and back.
  // A tap waits a moment for a second one; the keyboard and assistive tools (no pointer: detail 0) do not.
  _tapImage(tile, ev, revealed = false) {
    const single = () => {
      tile._tap = null;
      if (revealed) return;
      if (['ptz-open', 'reply-open', 'set-open'].some((c) => tile.classList.contains(c))) {
        tile.classList.remove('ptz-open', 'reply-open', 'set-open');
        tile.querySelector('.btn.cset')?.setAttribute('aria-expanded', 'false');
      }
      else this._toggleFullscreen(tile);
    };
    if (ev.type !== 'click' || !ev.detail || tile.classList.contains('off')) {
      single();
      return;
    }
    // The end of a pinch or of a drag, not a tap
    if (tile._zoom.moved) return;
    if (tile._tap) {
      clearTimeout(tile._tap);
      tile._tap = null;
      tile._zoom.toggle(ev.clientX, ev.clientY);
    } else tile._tap = setTimeout(single, HC_DOUBLE_TAP_MS);
  }

  // The stream quality selects of the cameras that switch their stream themselves (Tapo Cameras)
  _qualitySelects() {
    if (!this._hass || !this._config) return [];
    // One select for both lenses of a camera
    return [...new Set(hcEachLens(this._cameras()).map((cam) => cam.quality))].filter(Boolean);
  }

  _toggleQuality() {
    const c = this._config;
    const next = !this._hd();
    // Tapo Cameras: each camera's own select switches its stream (for every viewer: it is the camera's stream)
    const option = next ? 'hd' : 'sd';
    for (const select of this._qualitySelects()) {
      if (this._usable(select) && this._state(select) !== option) {
        this._call('select', 'select_option', { entity_id: select, option }).catch(() => {});
      }
    }
    if (c.quality_entity) {
      const domain = c.quality_entity.split('.')[0];
      this._call(domain, 'select_option', {
        entity_id: c.quality_entity,
        option: next ? c.hd_option : c.sd_option,
      }).catch(() => {});
      return;
    }
    this._quality = next ? 'hd' : 'sd';
    try {
      localStorage.setItem(HC_QUALITY_KEY, this._quality);
    } catch (_e) {
      // storage unavailable: the choice lasts until the page reloads
    }
    this._update();
    // The other cards of this page follow (the storage event only reaches the other tabs).
    window.dispatchEvent(new CustomEvent(HC_QUALITY_EVENT));
  }
}

// Grid columns, never more than the cameras shown: one camera takes the full width.
export function hcColumns(config, count) {
  return Math.max(1, Math.min(Number(config.columns) || 2, count));
}
