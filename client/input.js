import { clamp, unit } from '../shared/math.js';
import { SONAR, DASH, CALL } from '../shared/motion.js';
import { mobile } from './storage.js';
const action = {
  Space: SONAR,
  KeyE: SONAR,
  ShiftLeft: DASH,
  ShiftRight: DASH,
  KeyX: DASH,
  KeyQ: CALL,
  KeyR: CALL,
};
const positive = (set, a, b) => Number(set.has(a) || set.has(b));
const neutral = () => ({ x: 0, y: 0, a: 0 });
export class Input {
  keys = new Set();
  presses = 0;
  stick = null;
  held = null;
  padActive = false;
  touch = mobile();
  target = { x: 0, y: 0 };
  padKeys = [];
  padTime = 0;
  constructor(app) {
    this.app = app;
    this.canvas = document.getElementById('sea');
    document.body.classList.toggle('touch', this.touch);
    addEventListener('keydown', (e) => this.down(e));
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => this.clear());
    addEventListener('resize', () => this.clear());
    addEventListener('contextmenu', (e) => {
      if (this.app.playing) e.preventDefault();
    });
    addEventListener('pointerdown', (e) => this.begin(e));
    addEventListener('pointermove', (e) => this.move(e), { passive: true });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      addEventListener(name, (e) => this.end(e));
  }
  clear() {
    this.keys.clear();
    this.presses = 0;
    this.held = null;
    this.pressPointer = null;
    this.pendingMove = null;
    this.lastRepeat = -Infinity;
    this.stick = null;
    this.showStick();
  }
  down(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Escape') {
      if (!e.repeat) this.app.back();
      return;
    }
    if (e.target.matches('input,textarea,select') && !(e.code === 'KeyM' && e.target.type === 'range')) return;
    if (e.repeat) {
      if (e.code === 'Space' || (e.code === 'Tab' && this.app.active)) e.preventDefault();
      return;
    }
    if (e.code === 'KeyM') return this.app.action('mute');
    if (e.code === 'KeyF') return this.app.action('full');
    if (e.code === 'KeyP' && this.app.playing) return this.app.back();
    if (!this.app.active) {
      if (e.code === 'Enter' && e.target === document.body) this.app.defaultClick();
      return;
    }
    this.padActive = false;
    if (/^(Digit|Numpad)[1-4]$/.test(e.code)) {
      this.app.hud.signs?.send(Number(e.code.at(-1)) - 1);
      return;
    }
    if (action[e.code] || e.code.startsWith('Arrow') || e.code === 'Tab') e.preventDefault();
    this.keys.add(e.code);
    this.presses |= action[e.code] || 0;
    if (/^(Key[WASD]|Arrow(Left|Right|Down|Up))$/.test(e.code) || action[e.code] === DASH) {
      const { x, y } = this.keyboard();
      if (x || y) this.pendingMove = { x, y, at: performance.now() };
      else this.pendingMove = null;
    }
  }
  begin(e) {
    if (e.pointerType === 'touch' && !this.touch) {
      this.touch = true;
      document.body.classList.add('touch');
    }
    this.padActive = false;
    if (!this.app.active) return;
    const trigger = e.target.closest('[data-press]');
    if (trigger) {
      e.preventDefault();
      const n = Number(trigger.dataset.press);
      this.presses |= n;
      if (n === SONAR) this.pressPointer = e.pointerId;
      trigger.classList.add('pressed');
      setTimeout(() => trigger.classList.remove('pressed'), 130);
      return;
    }
    if (e.target.closest('button,input,select,.window')) return;
    if (this.app.hud.big) {
      e.preventDefault();
      this.app.hud.map();
      return;
    }
    if (e.pointerType === 'mouse') {
      if (e.button === 2) {
        this.presses |= SONAR;
        this.pressPointer = e.pointerId;
      } else if (e.button === 1) this.presses |= DASH;
      else if (e.button === 0) this.held = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else {
      const reversed = this.app.prefs.leftHand;
      const rect = document.getElementById('stick')?.getBoundingClientRect();
      const onSide = reversed ? e.clientX > innerWidth * 0.45 : e.clientX < innerWidth * 0.55;
      if (!onSide || !rect) {
        this.presses |= SONAR;
        this.pressPointer = e.pointerId;
        return;
      }
      if (this.stick) return;
      const radius = rect.width * 0.36;
      const x = rect.x + rect.width / 2,
        y = rect.y + rect.height / 2;
      const fixed = Math.hypot(e.clientX - x, e.clientY - y) <= rect.width * 0.68;
      this.stick = {
        id: e.pointerId,
        cx: fixed ? x : e.clientX,
        cy: fixed ? y : e.clientY,
        radius,
        x: 0,
        y: 0,
        dx: fixed ? 0 : e.clientX - x,
        dy: fixed ? 0 : e.clientY - y,
      };
      this.move(e);
    }
    if (e.target.setPointerCapture)
      try {
        e.target.setPointerCapture(e.pointerId);
      } catch {}
  }
  move(e) {
    if (e.pointerType === 'mouse') {
      this.target.x = e.clientX / innerWidth - 0.5;
      this.target.y = e.clientY / innerHeight - 0.5;
    }
    const s = this.stick;
    if (s?.id === e.pointerId) {
      const x = (e.clientX - s.cx) / s.radius,
        y = (e.clientY - s.cy) / s.radius;
      const l = Math.max(1, Math.hypot(x, y));
      s.x = x / l;
      s.y = y / l;
      if (Math.hypot(s.x, s.y) > 0.115) this.pendingMove = { x: s.x, y: s.y, at: performance.now() };
      this.showStick();
    }
    if (this.held?.id === e.pointerId) {
      this.held.x = e.clientX;
      this.held.y = e.clientY;
    }
  }
  showStick() {
    const el = document.getElementById('stick');
    if (!el) return;
    const s = this.stick;
    el.style.transform = s ? 'translate(' + s.dx + 'px,' + s.dy + 'px)' : '';
    el.classList.toggle('moving', !!s);
    el.firstElementChild.style.transform = s
      ? 'translate(' + s.x * s.radius + 'px,' + s.y * s.radius + 'px)'
      : '';
  }
  end(e) {
    if (e.pointerId === this.pressPointer) this.pressPointer = null;
    if (this.held?.id === e.pointerId) this.held = null;
    if (this.stick?.id === e.pointerId) {
      this.stick = null;
      this.showStick();
    }
  }
  gamepad(t) {
    let pad;
    try {
      pad = navigator.getGamepads?.().find((x) => x?.connected);
    } catch {}
    if (!pad) {
      this.padActive = false;
      this.padKeys = [];
      return null;
    }
    const pressed = pad.buttons.map((x) => x.pressed);
    const edge = (i) => pressed[i] && !this.padKeys[i];
    const x = pad.axes[0] || 0,
      y = pad.axes[1] || 0,
      l = Math.hypot(x, y);
    if (l > 0.21 || pressed.some(Boolean)) this.padActive = true;
    if (edge(9) || (edge(1) && !this.app.active)) this.app.back();
    else if (this.app.active) {
      if (edge(3) || edge(8)) this.app.hud.map();
      if (this.app.hud.big && this.app.hud.signs?.available) {
        const n = [14, 12, 13, 15].findIndex(edge);
        if (n >= 0) {
          this.app.hud.signs.send(n);
          this.awaitDpad = true;
        }
      }
      if (edge(0) || edge(7)) this.presses |= SONAR;
      if (edge(1) || edge(5)) this.presses |= DASH;
      if (edge(2) || edge(4)) this.presses |= CALL;
    } else if (edge(0)) {
      const active = document.activeElement;
      if (active.matches('button')) active.click();
      else this.app.defaultClick();
    } else if (t - this.padTime > 207 && (l > 0.58 || pressed.slice(12, 16).some(Boolean))) {
      const list = Array.from(
        document.querySelectorAll((this.app.modal ? '#overlay' : '#pages') + ' button:not([disabled])'),
      ).filter((b) => b.offsetHeight);
      const step = pressed[12] || pressed[14] || y < -0.58 || x < -0.58 ? -1 : 1;
      const idx = list.indexOf(document.activeElement);
      list[(idx + list.length + step) % list.length]?.focus();
      this.padTime = t;
    }
    this.padKeys = pressed;
    if (this.awaitDpad) {
      if (!pressed.slice(12, 16).some(Boolean)) this.awaitDpad = false;
      else if (l <= 0.16) return { x: 0, y: 0 };
    }
    const amp = clamp((l - 0.16) / 0.84, 0, 1);
    return l > 0.16
      ? { x: (x / l) * amp, y: (y / l) * amp }
      : { x: Number(!!pressed[15]) - Number(!!pressed[14]), y: Number(!!pressed[13]) - Number(!!pressed[12]) };
  }
  keyboard() {
    const keys = this.keys;
    return {
      x: positive(keys, 'KeyD', 'ArrowRight') - positive(keys, 'KeyA', 'ArrowLeft'),
      y: positive(keys, 'KeyS', 'ArrowDown') - positive(keys, 'KeyW', 'ArrowUp'),
    };
  }
  sample(t, cam, me) {
    const pad = this.gamepad(t);
    if (!this.app.active) {
      this.presses = 0;
      return neutral();
    }
    let { x, y } = this.keyboard();
    // A movement and release can both arrive between two low-rate frames.
    if (!x && !y && this.pendingMove && t - this.pendingMove.at < 240) ({ x, y } = this.pendingMove);
    this.pendingMove = null;
    const holding =
      this.pressPointer != null ||
      this.keys.has('Space') ||
      this.keys.has('KeyE') ||
      (this.padActive && (this.padKeys[0] || this.padKeys[7]));
    if (holding && me && !me.down && !me.escaped && me.pulse <= 0 && t - (this.lastRepeat ?? -Infinity) > 320)
      this.presses |= SONAR;
    if (this.presses & SONAR) this.lastRepeat = t;
    if (this.stick) {
      x = this.stick.x;
      y = this.stick.y;
      if (Math.hypot(x, y) < 0.115) x = y = 0;
    } else if (this.held && cam && me) {
      x = (this.held.x - cam.left(me)) / 57;
      y = (this.held.y - cam.top(me)) / 57;
      if (Math.hypot(x, y) < 0.15) x = y = 0;
    } else if (pad && this.padActive && (pad.x || pad.y)) {
      x = pad.x;
      y = pad.y;
    }
    const l = Math.max(1, Math.hypot(x, y));
    const result = {
      x: Math.round((x / l) * 1000) / 1000,
      y: Math.round((y / l) * 1000) / 1000,
      a: this.presses,
    };
    this.presses = 0;
    return result;
  }
}
