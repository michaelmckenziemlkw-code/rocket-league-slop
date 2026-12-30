import './base.css';
import './title.css';
import './panels.css';
import './small.css';
import './hud.css';
import './detail.css';
import './collection.css';
import './signs.css';
import { Renderer } from './render/draw.js';
import { uploadSheets } from './render/load.js';
import { paintFinale } from './render/finale.js';
import { paintIntro } from './render/sea.js';
import { Dive } from './render/dive.js';
import { home, nav } from './menu.js';
import { lobby, camp, result, vista, modalContent, inviteURL } from './view.js';
import { Session, failureText } from './network.js';
import { Input } from './input.js';
import { Sound } from './audio/index.js';
import { Hud } from './hud.js';
import {
  getSettings,
  saveSettings,
  mobile,
  setTicket,
  readTicket,
  register,
  wakes,
  journal,
} from './storage.js';
import { normalizeName, isLive, isEnd, clockString, CODELETTERS } from '../shared/design.js';
import { clamp, mix } from '../shared/math.js';

const $ = (id) => document.getElementById(id);
const query = new URLSearchParams(location.search);
const codeOf = (s) =>
  String(s || '')
    .trim()
    .toUpperCase()
    .replace(/\s/g, '')
    .replace(/[АВЕКМНРСТХУ]/g, (c) => 'ABEKMHPCTXY'['АВЕКМНРСТХУ'.indexOf(c)]);
const valid = (s) => s.length === 5 && Array.from(s).every((c) => CODELETTERS.includes(c));
const page = $('pages'),
  panel = $('overlay'),
  navEl = $('nav');

function chooseGraphics(prefs) {
  if (prefs.quality !== -1) return prefs.quality;
  return mobile() ? 1 : 2;
}
class App {
  meta = null;
  mode = 'menu';
  modal = null;
  stack = [];
  prefs = getSettings();
  sound = new Sound();
  dive = new Dive();
  fade = 0;
  last = 0;
  elapsed = 0;
  pointer = { x: 0, y: 0 };
  frames = 0;
  measuring = 0;
  fps = 60;
  slow = 0;
  low = 0;
  ready = false;
  status = '';
  lastSample = null;
  constructor() {
    this.input = new Input(this);
    this.hud = new Hud(this);
    this.level = chooseGraphics(this.prefs);
    const v = codeOf(query.get('room'));
    this.invited = valid(v) ? v : '';
    this.net = new Session({
      state: (...args) => this.state(...args),
      effects: (events, frame) => {
        for (const e of events) {
          this.dive.handle(e, this.net.id, this.sound, frame);
          this.hud.note(e, this.net.id);
        }
      },
      ping: (latency, transport) => {
        this.ping = latency;
      },
      status: (s) => this.statusChanged(s),
      error: (why) => this.error(why),
      ticket: (data) => {
        setTicket({ code: data.code, resume: data.resume });
        this.link(data.code);
      },
    });
    this.sound.settings(this.prefs);
    this.updateClasses();
    this.listen();
  }
  get playing() {
    return isLive(this.mode);
  }
  get active() {
    return this.playing && !this.modal && !this.meta?.paused && this.net.ready;
  }
  get self() {
    return this.meta?.roster.find((p) => p.id === this.net.id);
  }
  updateClasses() {
    document.body.classList.toggle('still', this.prefs.still);
    $('game').classList.toggle('reverse', this.prefs.leftHand);
  }
  compactSheets() {
    const budget = mobile() || navigator.deviceMemory <= 3;
    return (budget && this.prefs.quality !== 2) || this.prefs.quality === 0;
  }
  async changeSheets() {
    const r = this.r;
    const compact = this.compactSheets();
    if (r.pending !== undefined || this.recovering || compact === r.compact) return;
    r.pending = compact;
    this.say('Обновляем детали…', 1100);
    const current = () => this.r === r && compact === this.compactSheets();
    try {
      if (await uploadSheets(r, compact, undefined, current)) this.say('Детализация обновлена', 1300);
    } catch {
      if (current()) this.say('Сохранили прежние текстуры. Попробуй ещё раз.');
    } finally {
      delete r.pending;
    }
  }
  async graphics(cpu = false) {
    let canvas = $('sea');
    if (this.r || canvas.dataset.used) {
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
      this.input.canvas = canvas;
    }
    canvas.dataset.used = 'true';
    const r = new Renderer(canvas, cpu);
    this.r = r;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      if (this.r !== r || !this.ready) return;
      this.recovering = true;
      this.ensurePause();
      this.say('Восстанавливаем изображение…');
      this.graphics(true)
        .then(() => {
          this.recovering = false;
          this.say('Включён режим совместимости');
        })
        .catch(fatal);
    });
    // A renderer recovery must not request the largest set again on a low-memory device.
    const compact = this.compactSheets() || (cpu && this.recovering);
    this.resize();
    const meter = (n) => {
      if ($('meter')) $('meter').firstElementChild.style.width = 11 + 89 * n + '%';
    };
    try {
      await uploadSheets(r, compact, meter);
    } catch (e) {
      if (r.gl?.isContextLost()) throw e;
      // Try the independent artwork set if a transfer or GPU upload failed.
      await uploadSheets(r, !compact, meter);
    }
  }
  async boot() {
    if (!getComputedStyle(document.documentElement).getPropertyValue('--amber').trim())
      throw Error('Stylesheet unavailable');
    try {
      await this.graphics(__QA__ && query.has('cpu'));
    } catch (e) {
      if (this.r && !this.r.gl) throw e;
      console.warn('Using 2D renderer:', e.message);
      await this.graphics(true);
    }
    this.ready = true;
    this.showHome();
    const ticket = readTicket(),
      navtype = performance.getEntriesByType('navigation')[0]?.type;
    if (
      this.invited &&
      ticket.code === this.invited &&
      ticket.resume &&
      (navtype === 'reload' || navtype === 'back_forward')
    )
      this.connect(this.invited, ticket.resume);
    requestAnimationFrame((t) => this.tick(t));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        $('startup').classList.add('ready');
        setTimeout(() => ($('startup').hidden = true), 620);
      }),
    );
  }
  resize() {
    if (!this.r) return;
    const w = Math.round(document.documentElement.clientWidth),
      h = Math.round(document.documentElement.clientHeight);
    const q = this.level;
    const caps = [1.0, 1.43, 2.1],
      maxPx = [1140000, 2380000, 5200000];
    let scale = Math.min(devicePixelRatio || 1, caps[q], Math.sqrt(maxPx[q] / (w * h)));
    if (q === 0) scale *= this.prefs.quality === -1 ? 0.79 : 0.86;
    this.r.resize(w, h, scale, q);
  }
  listen() {
    const unlock = (event) => {
      // The mute action unlocks after changing the setting. Let the very
      // first tap silence the game without requesting audio in the meantime.
      if (event.code !== 'KeyM' && !event.target.closest?.('[data-do="mute"]')) this.sound.unlock();
    };
    for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown'])
      addEventListener(ev, unlock, { capture: true, passive: true });
    // A second finger can open the map or pause while the thumb is still
    // steering. Chromium does not synthesize click for non-primary touches.
    const extraTouches = new Map();
    let used;
    const activate = (el, e) => {
      if (!this.ready || !el?.dataset.do || el.disabled || el.closest('[inert]')) return;
      if (el.id === 'map-key' && this.hud.big && (e.detail > 0 || e.type === 'pointerup') && this.active) {
        this.hud.pin(e.clientX, e.clientY);
        return;
      }
      this.action(el.dataset.do, el);
    };
    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || e.isPrimary) return;
      const el = e.target.closest?.('button[data-do]');
      if (el && !el.disabled) extraTouches.set(e.pointerId, el);
    });
    document.addEventListener('pointercancel', (e) => extraTouches.delete(e.pointerId));
    addEventListener('blur', () => extraTouches.clear());
    document.addEventListener('pointerup', (e) => {
      const el = extraTouches.get(e.pointerId);
      extraTouches.delete(e.pointerId);
      if (!el?.isConnected || !el.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
      used = { el, id: e.pointerId, at: performance.now() };
      activate(el, e);
    });
    document.addEventListener('click', (e) => {
      if (!this.ready) return;
      const el = e.target.closest('button');
      if (
        used &&
        el === used.el &&
        e.detail > 0 &&
        performance.now() - used.at < 440 &&
        (e.pointerId == null || e.pointerId === used.id)
      ) {
        used = null;
        return;
      }
      if (e.target === panel.firstElementChild && e.target.classList.contains('veil')) return this.dismiss();
      if (e.target.id === 'shareurl') e.target.select();
      if (el?.dataset.press && e.detail === 0 && this.active) {
        this.input.presses |= Number(el.dataset.press);
        return;
      }
      activate(el, e);
    });
    document.addEventListener('pointerover', (e) => {
      const el = e.target.closest?.('button');
      if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget) && this.ready)
        this.sound.play('hover', 0, 0.66);
    });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Tab' && this.active && !e.repeat) this.hud.map();
      else if (e.code === 'Tab' && this.modal) {
        const focus = Array.from(panel.querySelectorAll('button:not(:disabled),input,a'));
        if (!focus.length) return;
        const i = focus.indexOf(document.activeElement);
        if (i === -1 || (!e.shiftKey && i === focus.length - 1) || (e.shiftKey && i === 0)) {
          e.preventDefault();
          focus[e.shiftKey ? focus.length - 1 : 0].focus();
        }
      }
    });
    document.addEventListener('submit', (e) => {
      e.preventDefault();
      this.action(e.target.id === 'code-form' ? 'join' : 'saveName');
    });
    document.addEventListener('paste', (e) => {
      if (e.target.id !== 'code' || !e.clipboardData) return;
      // Apply the length limit after trimming whitespace or reading a shared URL.
      let s = e.clipboardData.getData('text/plain').trim();
      try {
        s = new URL(s).searchParams.get('room') || s;
      } catch {}
      const code = codeOf(s);
      if (!valid(code)) return;
      e.preventDefault();
      e.target.value = code;
      e.target.dispatchEvent(new Event('input', { bubbles: true }));
    });
    document.addEventListener('input', (e) => {
      const el = e.target;
      if (el.id === 'code') el.value = codeOf(el.value);
      if (el.id === 'code' || el.id === 'nick') {
        el.removeAttribute('aria-invalid');
        $('field-error')?.remove();
      }
      const k = el.dataset.slider;
      if (!k) return;
      const hadVolume = !!this.prefs.master;
      this.prefs[k] = Number(el.value) / 100;
      el.nextElementSibling.textContent = el.value;
      if (k !== 'zoom') this.sound.settings(this.prefs);
      if (hadVolume !== !!this.prefs.master) this.navigation();
      saveSettings(this.prefs);
    });
    // Mobile keyboards often resize only the visual viewport, leaving
    // normal layout and 100vh under the keyboard on iOS and Android.
    const vv = window.visualViewport;
    this.fitForm = () => {
      const form = panel.querySelector('#name-form,#code-form');
      if (!form) return;
      const veil = panel.firstElementChild;
      const height = Math.round(vv?.height || innerHeight);
      veil.style.top = Math.round(vv?.offsetTop || 0) + 'px';
      veil.style.height = height + 'px';
      veil.style.bottom = 'auto';
      veil.classList.toggle('writing', height < 320);
    };
    vv?.addEventListener('resize', this.fitForm);
    vv?.addEventListener('scroll', this.fitForm);
    let sizeJob = 0;
    addEventListener('resize', () => {
      cancelAnimationFrame(sizeJob);
      sizeJob = requestAnimationFrame(() => {
        this.resize();
        this.fitForm();
      });
    });
    document.addEventListener('fullscreenchange', () => {
      this.navigation();
      this.resize();
    });
    document.addEventListener('visibilitychange', () => {
      this.last = 0;
      this.frames = 0;
      this.measuring = 0;
      if (document.hidden) this.ensurePause();
      else this.resize();
    });
    addEventListener('pageshow', (e) => {
      if (e.persisted && this.net.live) this.net.dial();
    });
  }
  statusChanged(status) {
    if (this.status === status) return;
    this.status = status;
    const el = $('banner');
    el.hidden = !this.meta || status === 'ok' || !status;
    el.textContent = status === 'delay' ? 'Сеть задерживается…' : 'Возвращаемся в комнату…';
  }
  link(code = '') {
    const dest = code ? inviteURL(code) : location.origin + '/';
    try {
      history.replaceState(null, '', dest);
    } catch {}
  }
  showHome() {
    this.mode = 'menu';
    this.inSky = false;
    this.meta = null;
    this.hud.hide();
    this.dive.clear();
    this.lastSample = null;
    page.innerHTML = home(!!this.invited);
    this.navigation();
    this.clearModal();
    this.statusChanged('');
  }
  navigation() {
    navEl.innerHTML = this.playing || this.mode === 'camp' ? '' : nav(!this.prefs.muted && !!this.prefs.master);
  }
  back() {
    if (!this.ready) return;
    if (this.modal) this.dismiss();
    else if (this.hud.big && this.playing) this.hud.map();
    else if (this.playing || this.mode === 'camp') this.show('pause');
    else if (this.mode === 'win' && this.inSky) this.action('reveal');
    else if (this.mode === 'lobby' || isEnd(this.mode)) this.action('leave');
    else this.show('prefs');
  }
  ensurePause() {
    if (
      (this.playing || this.mode === 'camp') &&
      !this.modal &&
      this.meta.roster.filter((p) => p.online).length === 1
    )
      this.show('pause');
  }
  show(type, replace = false) {
    if (!this.modal) {
      this.anchor = document.activeElement;
      if ((this.playing || this.mode === 'camp') && !this.meta.paused)
        this.net.command('pause', { value: true });
    } else if (!replace) this.stack.push(this.modal);
    this.input.clear();
    this.modal = type;
    page.inert = navEl.inert = $('game').inert = true;
    panel.innerHTML = modalContent(type, this);
    this.fitForm();
    const el = panel.querySelector('input:not([type="range"]):not([readonly])');
    if (el) {
      el.focus({ preventScroll: true });
      el.select();
    } else {
      const btn = panel.querySelector('button.cta,button.secondary,button.circle');
      btn?.focus({ preventScroll: true });
    }
  }
  clearModal() {
    this.modal = null;
    this.stack.length = 0;
    panel.textContent = '';
    page.inert = navEl.inert = $('game').inert = false;
    this.input.clear();
  }
  dismiss() {
    if (this.modal === 'opening' || this.modal === 'error') {
      this.net.stop();
      this.reset();
      return;
    }
    if (this.stack.length) {
      this.show(this.stack.pop(), true);
      return;
    }
    this.clearModal();
    if (this.playing || this.mode === 'camp') this.net.command('pause', { value: false });
    else if (this.anchor?.isConnected) this.anchor.focus({ preventScroll: true });
  }
  defaultClick() {
    const root = this.modal ? panel : page;
    (root.querySelector('.cta:enabled') || root.querySelector('button:enabled'))?.click();
  }
  fieldError(input, message) {
    input.setAttribute('aria-invalid', 'true');
    let note = $('field-error');
    if (!note) {
      note = document.createElement('p');
      note.id = 'field-error';
      note.setAttribute('role', 'alert');
      input.form.after(note);
    }
    note.textContent = message;
    input.focus({ preventScroll: true });
  }
  say(s, ms = 2300) {
    const el = $('toast');
    clearTimeout(this.toastId);
    el.textContent = s;
    el.hidden = false;
    this.toastId = setTimeout(() => {
      el.hidden = true;
    }, ms);
  }
  connect(code = '', resume = '') {
    this.lastCode = code;
    this.clearModal();
    this.show('opening');
    this.net.start({ name: this.prefs.name, paint: this.prefs.paint, wake: this.prefs.wake }, code, resume);
  }
  reset() {
    this.invited = '';
    setTicket({});
    this.link('');
    this.showHome();
  }
  error(why) {
    const lastCode = this.lastCode;
    this.reset();
    this.lastCode = lastCode;
    this.failure = failureText[why] || failureText.offline;
    this.stale = why === 'version';
    this.correctCode = (why === 'missing' || why === 'idle') && !!lastCode;
    this.show('error');
  }
  state(m, old, reset) {
    this.meta = m;
    const prev = this.mode;
    const entered = !old || prev !== m.phase || m.rev !== old.rev;
    this.mode = m.phase;
    const self = this.self;
    if (!self) return;
    if (reset) {
      this.inSky = false;
      if (old && prev !== m.phase && !this.prefs.still && !document.hidden) {
        $('sea')?.animate?.([{ opacity: 0.34 }, { opacity: 1 }], {
          duration: m.phase === 'win' ? 710 : 340,
          easing: 'ease-out',
        });
      }
      this.dive.clear();
      this.lastSample = null;
      this.hud.hide();
      this.input.clear();
      this.selected = self.choices[0];
      this.branch = 0;
      this.clearModal();
      this.navigation();
      if (this.playing) {
        page.textContent = '';
        this.hud.mount(m);
        if (entered) this.sound.play(m.phase === 'rise' ? 'whale' : 'launch');
      }
      if ((this.playing || this.mode === 'camp') && m.paused) this.show('pause');
    }
    if (m.phase === 'lobby') {
      this.refreshPage(lobby(m, this.net.id));
      if (old && m.roster.length > old.roster.length) this.sound.play('join');
    } else if (m.phase === 'camp') {
      this.paintCamp();
    } else if (isEnd(m.phase)) {
      if (reset && entered) {
        this.record = register(m, this.net.id);
        this.sound.play(m.phase === 'win' ? 'victory' : 'defeat');
        if (m.phase === 'win') {
          this.sound.play('whale', 0, 0.82);
          this.celebrate = performance.now();
          this.inSky = prev === 'rise' && !this.prefs.still;
        }
      }
      this.paintResult();
    }
    if (
      old &&
      this.modal &&
      (this.playing || this.mode === 'camp') &&
      old.roster.filter((p) => p.online).length !== m.roster.filter((p) => p.online).length
    ) {
      if (old.paused && !m.paused && (this.modal === 'invite' || this.modal === 'pause')) this.clearModal();
      if (!m.paused && m.roster.filter((p) => p.online).length === 1)
        this.net.command('pause', { value: true });
      if (this.modal === 'pause') this.show('pause', true);
    }
    if (this.playing && old?.rev === m.rev) {
      const newcomer = m.roster.find((p) => p.online && !old.roster.some((q) => q.id === p.id && q.online));
      if (newcomer && newcomer.id !== this.net.id) {
        this.say(newcomer.name + ' в игре');
        this.sound.play('join');
      }
    }
  }
  paintResult() {
    if (this.inSky && page.querySelector('.vista')) return;
    this.refreshPage(this.inSky ? vista() : result(this.meta, this.net.id, this.record));
  }
  refreshPage(source) {
    const layer = page.querySelector('.scroll,.room-wrap');
    const scrollTop = layer?.scrollTop || 0;
    const before = document.activeElement;
    const buttons = Array.from(page.querySelectorAll('button'));
    const index = buttons.indexOf(before);
    page.innerHTML = source;
    const next = page.querySelector('.scroll,.room-wrap');
    if (
      layer &&
      next &&
      layer.className === next.className &&
      layer.firstElementChild?.className === next.firstElementChild?.className
    ) {
      next.scrollTop = scrollTop;
      next.style.animation = 'none';
      if (next.firstElementChild) next.firstElementChild.style.animation = 'none';
      if (index < 0) return;
      const candidates = Array.from(page.querySelectorAll('button'));
      const sameChoice = (b) => b?.dataset.do === before.dataset.do && b.dataset.n === before.dataset.n;
      const target = sameChoice(candidates[index]) ? candidates[index] : candidates.find(sameChoice);
      target?.focus({ preventScroll: true });
    }
  }
  paintCamp() {
    this.refreshPage(camp(this.meta, this.net.id, this.selected, this.branch));
  }
  async copy() {
    const url = inviteURL(this.meta.code);
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      const el = document.createElement('textarea');
      el.value = url;
      el.style.cssText = 'position:fixed;opacity:0;top:3px;left:2px;user-select:text;pointer-events:none';
      document.body.append(el);
      el.focus();
      el.select();
      el.setSelectionRange(0, url.length);
      try {
        ok = document.execCommand('copy');
      } catch {}
      el.remove();
    }
    if (ok) this.say('Ссылка скопирована');
    else {
      if (this.modal !== 'invite') this.show('invite');
      $('shareurl')?.select();
      this.say('Скопируйте выделенную ссылку');
    }
  }
  async full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
      else this.say('В этом браузере нет полноэкранного режима');
    } catch {
      this.say('Браузер не разрешил полный экран');
    }
  }
  action(key, el) {
    if (!this.ready) return;
    const n = el ? Number(el.dataset.n) : 0;
    const field = el?.dataset.id;
    const m = this.meta;
    if (!['mute', 'full'].includes(key))
      this.sound.play(['dismiss', 'leave', 'back'].includes(key) ? 'back' : 'click');
    switch (key) {
      case 'mute':
        this.prefs.muted = !!this.prefs.master && !this.prefs.muted;
        if (!this.prefs.muted && !this.prefs.master) this.prefs.master = 0.8;
        this.sound.settings(this.prefs);
        this.sound.unlock();
        this.navigation();
        saveSettings(this.prefs);
        if (this.modal === 'prefs') this.show('prefs', true);
        break;
      case 'full':
        this.full();
        break;
      case 'reset':
        this.reset();
        break;
      case 'leave':
        this.net.stop();
        this.reset();
        break;
      case 'back':
        this.back();
        break;
      case 'dismiss':
        this.dismiss();
        break;
      case 'create':
        this.connect();
        break;
      case 'enter':
        this.connect(this.invited);
        break;
      case 'retry':
        if (this.stale) location.reload();
        else if (this.correctCode) {
          this.show('code', true);
          $('code').value = this.lastCode;
          $('code').select();
        } else this.connect(this.lastCode);
        break;
      case 'join': {
        const code = codeOf($('code').value);
        if (!valid(code)) {
          this.fieldError($('code'), 'Введите 5 символов кода латиницей');
          return;
        }
        this.connect(code);
        break;
      }
      case 'reveal':
        if (this.mode === 'win') {
          this.inSky = false;
          this.paintResult();
        }
        break;
      case 'continue':
        this.net.command('continue');
        break;
      case 'start':
        this.net.command('start');
        break;
      case 'lobby':
        this.net.command('lobby');
        break;
      case 'pick':
      case 'route':
        if (key === 'pick') this.selected = n;
        else this.branch = n;
        if (this.self.pick !== -1) this.net.command('pick', { pick: this.selected, vote: this.branch });
        else {
          for (const node of page.querySelectorAll('button[data-do="' + key + '"]'))
            node.setAttribute('aria-pressed', String(Number(node.dataset.n) === n));
        }
        break;
      case 'ready':
        this.net.command('pick', { pick: this.selected, vote: this.branch });
        break;
      case 'mode':
        this.net.command('options', { skill: n === 3 ? 1 : n, daily: n === 3 });
        break;
      case 'copy':
        this.copy();
        break;
      case 'saveName': {
        const name = normalizeName($('nick').value);
        if (!name) return this.fieldError($('nick'), 'Придумайте имя пилота');
        this.prefs.name = name;
        this.dismiss();
        this.net.command('profile', { name });
        saveSettings(this.prefs);
        break;
      }
      case 'paint':
        this.prefs.paint = n;
        this.net.command('profile', { paint: n });
        saveSettings(this.prefs);
        break;
      case 'wake':
        if (!wakes[n]?.open(journal())) return;
        this.prefs.wake = n;
        this.net.command('profile', { wake: n });
        saveSettings(this.prefs);
        for (const b of panel.querySelectorAll('.wake-list button'))
          b.setAttribute('aria-pressed', String(Number(b.dataset.n) === n));
        this.sound.play('hook', 0, 0.5);
        break;
      case 'sign':
        this.hud.signs?.send(n);
        break;
      case 'map':
        this.hud.map();
        break;
      case 'quality':
        this.prefs.quality = n;
        this.level = chooseGraphics(this.prefs);
        this.slow = this.low = 0;
        this.changeSheets();
        for (const b of panel.querySelectorAll('.quality button'))
          b.setAttribute('aria-pressed', String(b === el));
        saveSettings(this.prefs);
        this.resize();
        break;
      case 'toggle':
        this.prefs[field] = !this.prefs[field];
        el.setAttribute('aria-checked', this.prefs[field]);
        this.updateClasses();
        this.sound.settings(this.prefs);
        this.sound.unlock();
        saveSettings(this.prefs);
        this.navigation();
        break;
      case 'invite':
        if (m) this.show('invite');
        break;
      case 'quit':
      case 'pause':
      case 'prefs':
      case 'book':
      case 'wakes':
      case 'help':
      case 'credits':
      case 'code':
      case 'nickname':
        this.show(key);
        break;
    }
  }
  adapt(t) {
    if (!this.measuring) {
      this.measuring = t;
      this.frames = 0;
      return;
    }
    this.frames++;
    const span = t - this.measuring;
    if (span < 1300) return;
    this.fps = (this.frames * 1000) / span;
    this.frames = 0;
    this.measuring = t;
    if (this.prefs.quality !== -1 || this.recovering) return;
    if (!this.level) {
      this.low = this.fps < 14 ? this.low + 1 : 0;
      if (this.r.gl && this.low >= 2) this.switchRenderer();
      return;
    }
    this.slow = this.fps < (this.level === 2 ? 47 : 32) ? this.slow + 1 : 0;
    if (this.slow > 1) {
      this.slow = 0;
      this.level--;
      this.resize();
    }
  }
  async switchRenderer() {
    const old = this.r;
    this.recovering = true;
    try {
      await this.graphics(true);
      old.gl?.getExtension('WEBGL_lose_context')?.loseContext();
      this.measuring = 0;
      this.low = 0;
    } catch (e) {
      fatal(e);
    } finally {
      this.recovering = false;
    }
  }
  tick(t) {
    if (this.recovering || document.hidden) {
      this.last = 0;
      requestAnimationFrame((u) => this.tick(u));
      return;
    }
    const dt = this.last ? Math.min(0.12, Math.max(0, (t - this.last) / 1000)) : 1 / 60;
    this.last = t;
    this.elapsed += dt;
    if (this.elapsed > 0.85) this.adapt(t);
    if (this.recovering) {
      requestAnimationFrame((u) => this.tick(u));
      return;
    }
    const m = this.meta;
    const u = this.input.sample(t, this.dive.cam, this.lastSample?.me);
    const frame = {
      scene: this.mode === 'camp' ? 'interlude' : this.mode,
      zone: m?.zone || 0,
      stage: m?.stage || 0,
      finale: this.mode === 'rise',
      finaleTime: 0,
      finaleProgress: 0,
      thrust: 0,
      speed: 0,
      depth: 0,
      danger: 0,
      hurt: 0,
      carry: false,
      paused: !!m?.paused || (!!this.modal && this.playing),
    };
    if (this.playing && this.net.stream.latest?.players) {
      const s = this.net.sample(u, dt, t);
      if (s?.me) {
        const p = s.me;
        this.dive.local(u, p, this.sound);
        const data = this.dive.render(this.r, s, m, this.prefs, dt);
        this.hud.update(s, m, data.cam, u, t, this.fps);
        this.lastSample = s;
        Object.assign(frame, {
          thrust: Math.min(1, Math.hypot(u.x, u.y)),
          speed: Math.min(1, Math.hypot(p.vx, p.vy) / 355),
          depth: data.depth,
          danger: Math.max(data.danger, clamp((24 - s.remaining) / 24, 0, 1)),
          hurt: p.down ? 1 : data.hurt,
          carry: !!p.count,
          finaleTime: s.time,
          finaleProgress: clamp(1 - p.y / s.map.height, 0, 1),
        });
      }
    } else {
      if (this.mode === 'camp' && $('campClock') && this.net.stream.latest)
        $('campClock').textContent = clockString(this.net.stream.latest.remaining);
      const goal = this.mode === 'lobby' ? 1 : 0;
      this.fade = mix(this.fade, goal, this.prefs.still ? 1 : 1 - Math.exp(-dt * 5.8));
      for (const k of ['x', 'y'])
        this.pointer[k] = mix(
          this.pointer[k],
          this.prefs.still ? 0 : this.input.target[k],
          1 - Math.exp(-dt * 3.4),
        );
      if (this.mode === 'win') {
        const age = (t - this.celebrate) / 1000;
        paintFinale(this.r, age, m.total, this.prefs.still, m.rescued);
        if (this.inSky && (age > 5.3 || this.prefs.still)) this.action('reveal');
      } else
        paintIntro(this.r, this.elapsed, {
          paint: this.self?.paint ?? this.prefs.paint,
          wake: this.self?.wake ?? this.prefs.wake,
          mode: this.mode,
          px: this.pointer.x,
          py: this.pointer.y,
          reduce: this.prefs.still,
          focus: this.fade,
        });
    }
    this.sound.update(frame);
    requestAnimationFrame((u) => this.tick(u));
  }
}
function fatal(e) {
  console.error(e);
  $('startup').hidden = false;
  $('startup').classList.remove('ready');
  $('loading').textContent = 'Не удалось загрузить игру';
  $('boot-reload').hidden = true;
  if (!$('meter')) return;
  const b = document.createElement('button');
  b.className = 'secondary';
  b.textContent = 'Попробовать снова';
  b.onclick = () => location.reload();
  $('meter').replaceWith(b);
}
const app = new App();
if (__QA__) window.game = app;
app.boot().catch(fatal);
