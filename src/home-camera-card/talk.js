// ── Hold to talk ────────────────────────────────────────────────────────────
// Home Assistant's own two-way audio, as on ha-doorbell-card: its WebRTC player takes the microphone, for the cameras
// whose integration says they can (`two_way_audio`), on an HTTPS page. The microphone is open only while the button is
// held: let go, the window left, the page hidden or the stream gone, it is off.

// One stream and its button. `button()`: the button now (drawn again at will); `hear()`: turns the sound on.
export class HcTalk {
  constructor(stream, { button, hear }) {
    this._stream = stream;
    this._button = button;
    this._hear = hear;
    this.held = false;
    // The microphone's state is the player's (off, connecting, on, denied). One that comes on once let go (the browser's
    // question answered late) is turned off.
    stream.addEventListener('microphone-changed', () => {
      if (!this.held && this._open()) this._toggle();
      this.sync();
    });
    // Another player, that may not take the microphone (HLS, Frigate's own stream)
    stream.addEventListener('hc-player', () => {
      if (this.held && !stream.canTalk) this.stop();
    });
  }

  _open() {
    return ['on', 'connecting'].includes(this._stream.micState);
  }

  _toggle() {
    this._stream.toggleMicrophone().catch(() => this.stop());
  }

  start() {
    if (this.held || !this._stream.canTalk || this._stream.micState === 'denied') return;
    this.held = true;
    this._abort = new AbortController();
    const opts = { signal: this._abort.signal, capture: true };
    const stop = () => this.stop();
    // On the window: the release still arrives if the button is drawn again meanwhile
    for (const type of ['pointerup', 'pointercancel', 'blur', 'keyup']) window.addEventListener(type, stop, opts);
    document.addEventListener('visibilitychange', stop, opts);
    // Before the microphone: the session it starts has the camera's sound only if it is not muted
    this._hear();
    if (!this._open()) this._toggle();
    this.sync();
  }

  stop() {
    if (!this.held) return;
    this.held = false;
    this._abort.abort();
    if (this._open()) this._toggle();
    this.sync();
  }

  // Red once the camera hears; it pulses until then
  sync() {
    const b = this._button();
    if (!b) return;
    const state = this._stream.micState;
    const on = this.held && state === 'on';
    b.classList.toggle('on', on);
    b.classList.toggle('held', this.held);
    b.classList.toggle('dis', state === 'denied');
    b.setAttribute('aria-pressed', String(on));
    b.firstElementChild?.setAttribute('icon', state === 'denied' ? 'mdi:microphone-off' : 'mdi:microphone');
  }
}
