import { TAU, clamp, near, dist2, crossesRock } from '../shared/math.js';
import { rangeOf, lifeOf, capacityOf, chargeOf, boostOf } from '../shared/motion.js';
import { receiver, inReach } from '../shared/cooperation.js';
import { ZONES, TIDES, clockString, RELICS, CALF_REACH } from '../shared/design.js';
import { waypoint, suggestLight } from '../shared/course.js';
import { paints } from './art/actors/index.js';
import { circle } from './menu.js';
import { icon } from './icons.js';
import { panel as signPanel, Signals } from './signs.js';

const $ = (id) => document.getElementById(id);
function text(el, value) {
  if (el.textContent !== String(value)) el.textContent = String(value);
}
const action = (id, key, name, ico, num) =>
  `<button id="${id}" data-press="${num}" class="ability" aria-label="${name}"><i></i><b>${icon(ico, 31)}</b><strong></strong><span>${name}</span><kbd>${key}</kbd></button>`;
function pill(ctx, value, x, y, ink = '#fff1bf', size = 13, avoid) {
  ctx.font = '800 ' + size + 'px Manrope,sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  const w = ctx.measureText(value).width + 18;
  if (ctx.canvas.id === 'marks') x = clamp(x, w / 2 + 6, innerWidth - w / 2 - 6);
  if (avoid) {
    // At spawn, names, wayfinding and the arrival banner compete for the same
    // few pixels. Stack short labels vertically, keeping them near the pilot.
    const left = x - w / 2,
      right = x + w / 2,
      h = size / 2 + 6;
    const free = (cy) =>
      cy >= h &&
      cy + h <= innerHeight &&
      !avoid.some((r) => left < r.right + 3 && right > r.left - 3 && cy - h < r.bottom && cy + h > r.top);
    const step = h * 2 + 2;
    if (!free(y)) {
      if (free(y - step)) y -= step;
      else if (free(y + step)) y += step;
      else if (free(y - 2 * step)) y -= 2 * step;
      else if (!value.startsWith('SOS') && value !== 'Вы') return;
    }
    avoid.push({ left, right, top: y - h, bottom: y + h });
  }
  ctx.fillStyle = '#061629da';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - w * 0.5, y - size * 0.5 - 5, w, size + 10, 9);
  else ctx.rect(x - w * 0.5, y - size * 0.5 - 5, w, size + 10);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText(value, x, y + 0.5);
}
function diamond(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.71, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.71, y);
  ctx.closePath();
  ctx.fill();
}
function oval(ctx, x, y, rx, ry, col, edge = false) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = col;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}
function arrow(ctx, dx, dy, x, y, color, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(size, size);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#051a32';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
const colors = ['#ffd77f', '#72ffdf', '#ffac90'];
export class Hud {
  constructor(app) {
    this.app = app;
    this.root = $('game');
  }
  mount(meta) {
    const me = meta.roster.find((p) => p.id === this.app.net.id);
    const ascent = meta.phase === 'rise';
    this.root.innerHTML = `
    <canvas id="marks"></canvas>
    <div class="topbar">
     <div class="vessel">
       <div class="portrait"><img src="/illustrations/pilot-${me.paint}.webp" alt=""></div>
       <div><div id="hp"></div><div id="cargo"></div></div>
     </div>
     <div class="goal"><div class="objective">${icon(ascent ? 'crew' : 'star', 22, true)} <strong id="lit"></strong><i></i>${icon('clock', 18)}<strong id="clock"></strong></div><div id="above"></div></div>
     <div class="actions"><button id="points" title="Код комнаты" data-do="invite">${icon('crew', 17)} ${meta.code}</button>${circle('pause', 'menu', 'Меню · Esc')}</div>
    </div>
    <div class="cartography">
      <button id="map-key" data-do="map" aria-label="Развернуть карту" aria-expanded="false"><canvas id="chart" width="720" height="472"></canvas></button>
      ${signPanel}
      <div id="map-note"><span>Укажи цель на карте</span>${circle('map', 'close', 'Закрыть карту')}</div>
    </div>
    <div id="stick" aria-hidden="true"><div></div></div>
    <div id="abilities">${action('boost', 'Shift', 'Рывок', 'boost', 2)}${action('pulse', 'Пробел', 'Волна', 'pulse', 1)}${action('call', 'Q', 'Позвать', 'bell', 4)}</div>
    <div id="goalHint"></div><div id="event" hidden></div>
    <div id="readout" hidden></div><div id="reward"></div>
  `;
    this.nodes = {};
    for (const name of [
      'marks',
      'hp',
      'cargo',
      'lit',
      'clock',
      'chart',
      'above',
      'pulse',
      'boost',
      'call',
      'goalHint',
      'event',
      'readout',
      'reward',
    ])
      this.nodes[name] = $(name);
    this.ctx = this.nodes.marks.getContext('2d');
    this.radar = this.nodes.chart.getContext('2d');
    this.radar.setTransform(2, 0, 0, 2, 0, 0);
    this.signs = new Signals(this);
    this.pins = [];
    this.pinnedAt = -1e4;
    this.navAt = this.radarAt = this.dialAt = 0;
    this.next = null;
    this.retargetAt = 0;
    this.suggested = null;
    this.last = null;
    this.big = false;
    this.pops = [];
    this.flashUntil = 0;
    this.arrived = performance.now();
    this.root.hidden = false;
    this.root.classList.toggle('ascent', ascent);
    this.root.classList.remove('enlarged');
    this.root.classList.toggle('reverse', this.app.prefs.leftHand);
    this.announce(ascent ? 'Вверх, к свету!' : ZONES[meta.zone].title, ascent ? 2.35 : 2.06, true);
    this.ruleShown = false;
    this.duetHintAt = -Infinity;
    this.signal = '';
    this.mapUntil = 0;
    this.recallUntil = 0;
  }
  hide() {
    this.root.hidden = true;
    this.root.textContent = '';
    this.nodes = null;
    this.signs = null;
    this.ctx = this.radar = null;
    this.pops = [];
  }
  map() {
    if (!this.nodes) return;
    this.big = !this.big;
    this.root.classList.toggle('enlarged', this.big);
    const button = $('map-key');
    button.setAttribute('aria-expanded', String(this.big));
    button.setAttribute('aria-label', this.big ? 'Указать точку экипажу' : 'Развернуть карту');
    this.radarAt = 0;
  }
  pin(clientX, clientY) {
    const map = this.app.lastSample?.map;
    if (!map || !this.big) return;
    const rect = this.nodes.chart.getBoundingClientRect();
    const x = Math.round(map.width * clamp((((clientX - rect.left) * 360) / rect.width - 11) / 338, 0, 1));
    const y = Math.round(map.height * clamp((((clientY - rect.top) * 236) / rect.height - 12) / 212, 0, 1));
    const t = performance.now();
    if (t - this.pinnedAt < 1420) return;
    if (this.app.net.command('pin', { x, y })) {
      this.pinnedAt = t;
      this.map();
    }
  }
  announce(title, duration = 2, main = false) {
    if (!this.nodes) return;
    text(this.nodes.event, title);
    this.nodes.event.hidden = false;
    this.nodes.event.classList.toggle('headline', main);
    this.flashUntil = performance.now() + duration * 1000;
    this.bannerBounds = null;
  }
  note(e, self) {
    if (!this.nodes) return;
    const [type, id, x, y, a, b] = e;
    let label = '';
    if (type === 'sign') {
      this.signs.receive(id, a, b);
      return;
    }
    if (type === 'pin') {
      const paint = paints[a];
      this.pins = this.pins.filter((p) => p.id !== id);
      this.pins.push({ x, y, id, paint, at: performance.now() });
      this.mapUntil = performance.now() + 3000;
      this.app.sound.play('ping', 0, id === self ? 0.53 : 0.73);
      this.app.dive.pulse(x, y, 152, Number('0x' + paint.slice(1)), 1.12);
      if (id !== self)
        this.announce(
          (this.app.meta.roster.find((p) => p.id === id)?.name || 'Друг') + ' · Метка на карте',
          1.73,
        );
      return;
    }
    if (type === 'bank') label = '+' + b;
    if (type === 'pickup') label = ['+8 с', 'Раковина · +350', 'Щит · +75', '+40'][a];
    if (type === 'heal') label = '+1';
    if (type === 'pass') {
      const to = this.app.meta.roster.find((p) => p.id === a);
      if (a === self) this.announce('Тебе передали звезду!', 1.43);
      if (id === self) label = 'Пас · ' + (to?.name || '');
    }
    if (type === 'lock') label = 'Ещё волна!';
    if (type === 'calfWake' || type === 'calfCall') {
      this.recallUntil = 0;
      if (a === self) this.announce(type === 'calfWake' ? 'Китёнок проснулся!' : 'Китёнок за тобой!', 1.7);
      else if (type === 'calfWake') this.announce('Китёнок проснулся!', 1.85);
    }
    if (type === 'calfWait' && a === self) {
      this.mapUntil = this.recallUntil = performance.now() + 8500;
      this.announce('Китёнок отстал!', 1.97);
    }
    if (type === 'calfHome') this.announce('Китёнок дома · +' + a, 2.7, true);
    if (type === 'relic' && (a !== 2 || id === self)) this.announce(RELICS[a].result, 2.4);
    if (type === 'pearl') this.announce('Жемчужина! Щит для всех · +' + a, 2.7, true);
    if (type === 'counter') this.announce('Страж отступил · +' + a, 2);
    if (type === 'ping' && id === self) this.mapUntil = performance.now() + 3900;
    if (type === 'revive') label = 'Снова в строю';
    if (type === 'combo') label = 'Серия ×' + a + '  +' + b;
    if (type === 'hit') label = '−1';
    if (type === 'stun') label = 'Оглушение';
    if (type === 'duet' && (id === self || a === self) && performance.now() - this.duetHintAt > 13400) {
      this.announce(
        this.app.mode === 'rise' || !this.app.prefs.hints
          ? 'Дуэт! Усиленная волна'
          : 'Дуэт · Поймайте звезду нитью!',
        2.4,
      );
      this.duetHintAt = performance.now();
    }
    if (type === 'weave' && (id === self || a === self)) {
      label = 'Поймали вместе!';
      this.announce('Нить · +120 за доставку', 1.93);
    }
    if (type === 'lastLight') this.announce('Последний шанс!', 1.88, true);
    if (type === 'down' && id !== self) this.announce('Пилот в беде! Помоги волной', 2);
    if (type === 'gate' && !id) this.announce('Маяк зажёгся!', 2.5, true);
    if (label) {
      this.pops.push({
        x,
        y: y - (type === 'combo' ? 80 : 54),
        start: performance.now(),
        label,
        col: type === 'hit' ? '#ff9572' : type === 'pickup' || type === 'heal' ? '#72ffdf' : '#ffe596',
      });
      if (this.pops.length > 28) this.pops.shift();
    }
  }
  ability(el, time, full, key) {
    const dur = Math.round(1000 * clamp(time / full, 0, 1));
    el.style.setProperty('--ready', 100 - dur / 10 + '%');
    el.classList.toggle('cooling', time > 0.05);
    text(el.querySelector('strong'), time > 0.05 ? time.toFixed(1) : '');
    text(el.querySelector('kbd'), key);
  }
  update(s, meta, cam, input, t, drawTime) {
    if (!this.ctx || !s.me || !cam) return;
    const me = s.me,
      prefs = this.app.prefs;
    const { nodes: n, ctx: c } = this,
      W = cam.w,
      H = cam.h;
    const mobile = this.app.input.touch;
    const pad = this.app.input.padActive;
    const ratio = Math.min(2, devicePixelRatio || 1);
    if (n.marks.width !== Math.round(W * ratio) || n.marks.height !== Math.round(H * ratio)) {
      n.marks.width = Math.round(W * ratio);
      n.marks.height = Math.round(H * ratio);
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    c.clearRect(0, 0, W, H);
    if (t > this.flashUntil) n.event.hidden = true;
    if (!this.ruleShown && meta.tide && s.time > 2.16) {
      this.announce(TIDES[meta.tide][0] + ' · ' + TIDES[meta.tide][1], 3.7);
      this.ruleShown = true;
    }
    const labels = [];
    if (!n.event.hidden) {
      if (!this.bannerBounds || this.bannerW !== W || this.bannerH !== H) {
        this.bannerBounds = n.event.getBoundingClientRect();
        this.bannerW = W;
        this.bannerH = H;
      }
      labels.push(this.bannerBounds);
    }
    labels.push({
      left: W / 2 - Math.min(115, W * 0.225),
      right: W / 2 + Math.min(115, W * 0.225),
      top: 0,
      bottom: H < 500 ? 71 : 86,
    });
    this.signs.update(s, cam, t, labels);
    const rise = meta.phase === 'rise';
    const inRange = s.stars.some((a) => a.owner === 0 && inReach(a, me, s.map.rocks, rangeOf(me)));
    const calf = s.calf;
    const guide = calf?.mode === 1 && calf.guide === me.id;
    const lost = calf?.mode === 1 && !calf.guide;
    const canCall =
      calf && (!calf.mode || lost) && inReach(calf, me, s.map.rocks, lost ? CALF_REACH : rangeOf(me) + 55);
    const recall = lost && t < this.recallUntil && !canCall && !s.overtime;
    let closest;
    if (!me.count && !rise && !inRange && !me.down && !guide && !recall) {
      closest = s.stars.find((q) => q.id === this.suggested && !q.owner);
      if (t >= this.retargetAt || (!closest && this.suggested != null)) {
        closest = suggestLight(s, me);
        this.suggested = closest?.id;
        this.retargetAt = t + 260;
      }
    } else {
      this.suggested = null;
      this.retargetAt = 0;
    }
    const partner = receiver(s, me);
    const relic = s.map.relics.find((q, i) => !(s.usedRelics & (1 << i)) && near(q, me, 270));
    const chest = s.shell && !s.shell.open && inReach(s.shell, me, s.map.rocks, rangeOf(me) + 21);
    const w = s.warden;
    const run = w && w.mode < 3 && Math.abs(me.y - w.y) < 143 && (w.mode === 1 || (me.x - w.x) * w.dir > -155);
    const fallen = s.players.find((q) => q.online && q.down && q.id !== me.id);
    const home = (!!me.count || rise || guide) && !recall;
    const target = fallen && near(fallen, me, 410) ? fallen : recall ? calf : home ? s.map.dock : closest;
    if (target && !me.down && !me.escaped && (home || fallen || recall || !inRange)) {
      if (t > this.navAt || this.last !== target.id || this.home !== home || this.recall !== recall) {
        this.next = waypoint(s.map, me, target);
        this.navAt = t + 218;
        this.last = target.id;
        this.home = home;
        this.recall = recall;
      }
      const tx = cam.left(target),
        ty = cam.top(target),
        mx = cam.left(me),
        my = cam.top(me);
      const off = tx < 40 || ty < 81 || tx > W - 40 || ty > H - 70;
      const goal = this.next || target;
      const dx = goal.x - me.x,
        dy = goal.y - me.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const radius = clamp(109 * cam.z, 70, 111) + 5 * Math.sin(t * 0.004);
      const x = mx + (dx / len) * radius,
        y = my + (dy / len) * radius;
      const col = colors[target === fallen ? 2 : home ? 1 : 0];
      if (prefs.hints && !off && closest === target && !home && !fallen) {
        const radius = clamp(44 * cam.z, 26, 53) + (prefs.still ? 0 : 2 * Math.sin(t * 0.004));
        c.save();
        c.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const a = Math.PI * (0.25 + 0.5 * i);
          c.beginPath();
          c.arc(tx, ty, radius, a - 0.18, a + 0.18);
          c.lineWidth = 4;
          c.strokeStyle = '#12213985';
          c.stroke();
          c.lineWidth = 1.9;
          c.strokeStyle = '#ffde89ed';
          c.stroke();
        }
        c.restore();
      }
      if (off || home || recall || target === fallen || crossesRock(me, target, s.map.rocks, 22))
        arrow(c, dx, dy, x, y, col, mobile ? 0.86 : 1);
      if ((off || (home && dist2(me, target) > 300 ** 2)) && !rise) {
        const label = target === fallen ? 'SOS' : recall ? 'Китёнок' : home ? 'Маяк' : 'Звезда';
        const labelY = dy > 0 ? y + 22 : y - 22;
        const margin = prefs.stats ? 98 : 78;
        if (!mobile || H >= 500 || labelY < H - margin || target === fallen)
          pill(c, label, x, labelY, col, 11, labels);
      }
    }
    for (const q of s.players) {
      if (q.id === me.id || !q.online || q.escaped) continue;
      const x = cam.left(q),
        y = cam.top(q),
        color = q.down ? '#ff9078' : paints[q.paint];
      if (x < 28 || y < 46 || x > W - 28 || y > H - 25) {
        const dx = x - W * 0.5,
          dy = y - H * 0.5;
        const u = Math.min(
          (W * 0.5 - 27) / Math.max(1, Math.abs(dx)),
          (H * 0.5 - 74) / Math.max(1, Math.abs(dy)),
        );
        const ox = W * 0.5 + dx * u,
          oy = H * 0.5 + dy * u;
        arrow(c, dx, dy, ox, oy, color, 0.71);
        if (q.down) pill(c, 'SOS', ox, oy + 17, color, 10, labels);
      } else if (q.down || !this.signs.active.has(q.id))
        pill(
          c,
          q.down ? 'SOS  ' + Math.ceil(q.down) : q.name,
          x,
          y - Math.max(34, cam.z * 49),
          color,
          W > 800 ? 12 : 10,
          labels,
        );
    }
    if (partner && !me.call) {
      const px = cam.left(partner),
        py = cam.top(partner);
      const alpha = 0.56 + 0.21 * Math.sin(t * 0.009);
      c.globalAlpha = alpha;
      c.beginPath();
      c.arc(px, py, clamp(54 * cam.z, 26, 71), 0, TAU);
      c.lineWidth = 2;
      c.strokeStyle = '#ffcb70';
      c.setLineDash([6, 6]);
      c.lineDashOffset = -t * 0.018;
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
    }
    if (chest && s.shell.left > 0)
      pill(
        c,
        '× 2  ·  ' + s.shell.left.toFixed(1),
        cam.left(s.shell),
        cam.top(s.shell) - Math.max(51, cam.z * 93),
        '#8affec',
        12,
      );
    if (
      me.online &&
      !this.signs.active.has(me.id) &&
      (s.time < 4.25 || t - this.arrived < 3800) &&
      s.players.length > 1
    )
      pill(c, 'Вы', cam.left(me), cam.top(me) - Math.max(38, cam.z * 54), '#fff9ce', 12, labels);
    for (const f of s.foes) {
      if (!f.kind || f.stun || f.mode !== 1) continue;
      const x = clamp(cam.left(f), 25, W - 25),
        y = clamp(cam.top(f) - 56 * cam.z, 75, H - 55);
      if (near(f, me, 635)) pill(c, '!', x, y, '#ff815e', 17);
    }
    this.drawPins(c, t, cam);
    for (const tag of this.app.dive.marks) {
      const q = s.players.find((p) => p.id === tag.id),
        x = clamp(cam.left(q || tag), 47, W - 47),
        y = clamp(cam.top(q || tag) - 81 * cam.z, 93, H - 45);
      pill(c, tag.help ? 'Помогите!' : 'Сюда!', x, y, tag.help ? '#ff9b80' : '#90fbea', 12);
    }
    this.pops = this.pops.filter((a) => t - a.start < 1260);
    for (const p of this.pops) {
      const u = (t - p.start) / 1260;
      c.globalAlpha = clamp(1.7 - 1.7 * u, 0, 1);
      pill(c, p.label, cam.left(p), cam.top(p) - u * 52, p.col, p.label === 'Оглушение' ? 11 : 14);
    }
    c.globalAlpha = 1;
    if (t > this.radarAt) {
      this.drawMap(s, cam);
      this.radarAt = t + 67;
    }
    if (t < this.dialAt) return;
    this.dialAt = t + 42;
    const pulse = mobile && !pad ? '«Волна»' : pad ? 'A' : 'Пробел';
    text(
      n.lit,
      s.lit + ' / ' + (rise ? Math.max(s.lit, s.players.filter((q) => q.online).length) : meta.quota),
    );
    text(n.clock, clockString(s.finish ? Math.min(s.finish, s.remaining) : s.remaining));
    n.clock.classList.toggle('urgent', (s.finish || s.remaining) <= 15);
    text(
      n.above,
      s.overtime
        ? s.finish
          ? 'Успели!'
          : 'Последний свет'
        : s.finish
          ? rise
            ? 'К выходу'
            : 'Бонусное время'
          : rise
            ? 'Финал'
            : (meta.lap > 1 ? 'Круг ' + meta.lap + ' · ' : '') + 'Глубина ' + meta.stage + ' из 3',
    );
    text(n.reward, s.score.toLocaleString('ru-RU') + ' очк.');
    if (n.hp.dataset.value !== me.hull + ':' + me.mods) {
      n.hp.dataset.value = me.hull + ':' + me.mods;
      n.hp.innerHTML = Array.from(
        { length: lifeOf(me) },
        (_, i) => '<span class="' + (i < me.hull ? '' : 'empty') + '">' + icon('heart', 17, true) + '</span>',
      ).join('');
    }
    text(n.cargo, me.down ? 'SOS' : rise ? 'Подъём' : 'В пути  ' + me.count + ' / ' + capacityOf(me));
    this.ability(n.pulse, me.pulse, chargeOf(me), pad ? 'A' : 'Пробел');
    this.ability(n.boost, me.boost, boostOf(me), pad ? 'B' : 'Shift');
    text(n.call.querySelector('kbd'), pad ? 'X' : 'Q');
    const allies = s.players.some((p) => p.id !== me.id && p.online && !p.escaped);
    const signal = partner ? 'Пас' : allies ? 'Позвать' : 'Поиск';
    if (this.signal !== signal) {
      this.signal = signal;
      n.call.setAttribute('aria-label', signal);
      n.call.classList.toggle('relay', !!partner);
      n.call.title = signal;
      text(n.call.querySelector('span'), signal);
      n.call.querySelector('b').innerHTML = icon(
        partner ? 'arrow' : signal === 'Поиск' ? 'compass' : 'bell',
        24,
      );
    }
    n.call.classList.toggle('cooling', me.call > 0.03);
    let hint = '';
    if (me.down) hint = 'Спасение через ' + Math.ceil(me.down) + ' с' + (allies ? ' · Позови друга' : '');
    else if (me.escaped) hint = 'Вы на месте! Ждём остальных';
    else if (fallen && near(me, fallen, rangeOf(me) + 60)) hint = pulse + ' · Спаси друга';
    else if (run) hint = (mobile ? 'Рывок' : pad ? 'B' : 'Shift') + ' · Уйди с пути стража!';
    else if (guide && !near(calf, me, 418) && !s.overtime) hint = 'Подожди китёнка!';
    else if (canCall && !s.overtime) hint = pulse + (lost ? ' · Позови китёнка' : ' · Разбуди китёнка');
    else if (recall) hint = 'Подплыви и позови волной';
    else if (guide && !s.overtime)
      hint = near(me, s.map.dock, 250) ? 'Жди китёнка у маяка' : 'Веди китёнка к маяку';
    else if (relic && !me.dash && meta.zone === 3 && !s.players.some((p) => p.online && p.count))
      hint = 'Колокол · Собери звёзды для отправки';
    else if (relic && !me.dash && prefs.hints)
      hint = (mobile ? 'Рывок' : pad ? 'B' : 'Shift') + ' · ' + RELICS[meta.zone].action;
    else if (me.ember > 0.1) hint = 'Сила огня · Рывок каждые 0,5 с · ' + Math.ceil(me.ember);
    else if (chest) hint = pulse + (s.shell.left ? ' · Повтори до конца отсчёта' : ' · Разбуди раковину');
    else if (rise) hint = 'Плыви вверх к сияющей арке';
    else if (s.overtime)
      hint = s.finish
        ? 'Звёзды спасены!'
        : me.count
          ? 'Скорее к маяку!'
          : s.players.some((p) => p.online && p.count)
            ? 'Помоги друзьям вернуться'
            : pulse + ' · Верни звезду';
    else if (s.finish) hint = 'Лови ещё звёзды ради очков';
    else if (prefs.hints) {
      if (partner && !me.call)
        hint = (mobile ? 'Стрелка' : pad ? 'X' : 'Q') + ' · Передай звезду · ' + partner.name;
      else if (me.count > 0 && !me.saved)
        hint = (mobile ? 'Стик' : pad ? 'Левый стик' : 'WASD или стрелки') + ' · Войди в круг маяка';
      else if (me.count && me.count < capacityOf(me) && inRange)
        hint = pulse + (me.pulse > 0 ? ' · Удерживай, чтобы взять ещё' : ' · Возьми ещё звезду');
      else if (me.count > 0)
        hint = me.count === capacityOf(me) ? 'Полный караван! К маяку' : 'Плыви к маяку или лови ещё';
      else if (inRange && !me.pulse) hint = pulse + ' · Притяни звезду';
      else if ((s.time < 11 || t - this.arrived < 12500) && !me.saved)
        hint = (mobile || pad ? 'Левый стик' : 'WASD или стрелки') + ' · Подплыви к звезде';
      else if (s.time < 21 && meta.stage === 1) hint = pulse + ' · Оглуши врага рядом';
      else if (s.time > 24 && s.time < 31 && allies) hint = 'Выпустите волны рядом, чтобы усилить их';
      else if (me.hull < 2) hint = 'Маяк чинит корпус';
      else if (!inRange && meta.stage > 1 && s.time < 8 && s.shell && !s.shell.open)
        hint = 'Раковина на карте · открой двумя волнами';
      else if (!inRange && calf?.mode === 0 && s.time > 9 && s.time < 15)
        hint = 'Китёнок на карте · ищи сердечко';
    }
    if (mobile && prefs.leftHand) hint = hint.replace('Левый стик', 'Правый стик');
    text(n.goalHint, hint);
    n.goalHint.hidden = !hint;
    n.readout.hidden = !prefs.stats;
    if (prefs.stats)
      text(
        n.readout,
        Math.round(drawTime) +
          ' FPS  ·  ' +
          this.app.net.transport +
          '  ' +
          Math.round(this.app.net.stream.rtt) +
          ' мс',
      );
  }
  drawPins(c, t, cam) {
    if (!this.pins.length) return;
    this.pins = this.pins.filter((a) => t - a.at < 8930);
    for (const a of this.pins) {
      const x = cam.left(a),
        y = cam.top(a),
        { w, h } = cam;
      const age = t - a.at;
      const px = clamp(x, 31, w - 31),
        py = clamp(y, 92, h - 82);
      const outside = x !== px || y !== py;
      const sz = outside ? 6 : 10;
      c.save();
      c.globalAlpha = clamp((8930 - age) / 1100, 0, 1);
      const ring = sz + 1 + 4 * (1 + Math.cos(age * 0.007));
      oval(c, px, py, ring, ring, '#07193348', a.paint);
      if (outside) arrow(c, x - px, y - py, px, py, a.paint, 0.81);
      else {
        diamond(c, px, py, sz + 4, '#0e1e37');
        diamond(c, px, py, sz, a.paint);
        diamond(c, px, py, sz * 0.42, '#fff7db');
      }
      c.restore();
    }
  }
  drawMap(s, cam) {
    const c = this.radar,
      m = s.map,
      w = 360,
      h = 236;
    const kx = (w - 22) / m.width,
      ky = (h - 24) / m.height;
    const x = (p) => 11 + p.x * kx,
      y = (p) => 12 + p.y * ky;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#68b4ce0d';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#66bac02d';
    c.lineWidth = 1.6;
    for (let i = 1; i < 6; i++) {
      c.beginPath();
      c.moveTo(i * 60, 0);
      c.lineTo(i * 60, h);
      c.stroke();
    }
    for (let i = 1; i < 4; i++) {
      c.beginPath();
      c.moveTo(0, i * 59);
      c.lineTo(w, i * 59);
      c.stroke();
    }
    if (this.big)
      for (const flow of m.flows) {
        oval(c, x(flow), y(flow), kx * flow.rx, ky * flow.ry, '#73ffe325');
        arrow(c, flow.vx, flow.vy, x(flow), y(flow), '#99ffdbab', 0.44);
      }
    for (const b of m.rocks) {
      if (this.big) {
        oval(c, x(b), y(b), kx * b.rx + 2.7, ky * b.ry + 2.7, '#67b4bf13', '#82b8cb1f');
        oval(c, x(b), y(b), kx * b.rx, ky * b.ry, '#387292c4', '#6092a8');
        oval(c, x(b) - 1, y(b) - 1, kx * b.rx * 0.59, ky * b.ry * 0.58, '#0e334c6f');
      } else oval(c, x(b), y(b), kx * b.rx, ky * b.ry, '#3979968a');
    }
    const dx = cam.x * kx + 11,
      dy = cam.y * ky + 12;
    c.strokeStyle = '#b2f3ff70';
    c.lineWidth = this.big ? 1.12 : 2.1;
    if (this.big) c.setLineDash([6, 3]);
    c.strokeRect(dx, dy, (cam.w * kx) / cam.z, (cam.h * ky) / cam.z);
    if (this.big) c.setLineDash([]);
    for (const a of s.stars)
      if (!a.owner) diamond(c, x(a), y(a), a.rare ? 10 : 6.5, a.rare ? '#fffbd1' : '#ffce61');
    if (m.relics.length) {
      const color = '#' + RELICS[m.zone].hue.toString(16);
      if (m.zone === 2) {
        c.lineWidth = 1.5;
        c.setLineDash([6, 8]);
        c.strokeStyle = '#77e8ff80';
        c.beginPath();
        c.moveTo(x(m.relics[0]), y(m.relics[0]));
        c.lineTo(x(m.relics[1]), y(m.relics[1]));
        c.stroke();
        c.setLineDash([]);
      }
      m.relics.forEach((v, i) => {
        if (s.usedRelics & (1 << i)) return;
        c.lineWidth = 2.7;
        oval(c, x(v), y(v), 9, 9, '#06162b', color);
        c.lineWidth = 1.9;
        c.strokeStyle = '#fffbdb';
        c.beginPath();
        c.moveTo(x(v) - 2, y(v) - 4);
        c.lineTo(x(v) + 2, y(v));
        c.lineTo(x(v) - 2, y(v) + 4);
        c.stroke();
      });
    }
    const scan = this.big || this.mapUntil > performance.now();
    if (scan) for (const e of s.foes) oval(c, x(e), y(e), 3.7, 3.7, e.stun ? '#52c9dc' : '#ff7b76');
    for (const g of s.gifts) {
      if (g.kind === 1 && !s.shell?.open) {
        oval(c, x(g), y(g), 9, 9, '#a581ff', '#fff8ee');
        oval(c, x(g), y(g), 3.7, 3.7, '#fffada');
      }
      if (scan && g.kind === 0) oval(c, x(g), y(g), 4.4, 4.4, '#0e577d', '#8affec');
    }
    if (s.calf && s.calf.mode !== 2) {
      c.save();
      c.translate(x(s.calf), y(s.calf));
      c.fillStyle = s.calf.guide ? '#fff5c3' : '#ffa49a';
      c.lineWidth = 2.3;
      c.strokeStyle = '#13283f';
      c.beginPath();
      c.moveTo(0, 9);
      c.bezierCurveTo(-20, -2, -6, -15, 0, -6);
      c.bezierCurveTo(6, -15, 20, -2, 0, 9);
      c.stroke();
      c.fill();
      c.restore();
    }
    if (s.warden && s.warden.mode < 3) {
      c.fillStyle = '#ff604785';
      c.fillRect(0, y(s.warden) - ky * 86, w, ky * 172);
    }
    oval(c, x(m.dock), y(m.dock), 11, 11, '#58eead77', '#8affec');
    diamond(c, x(m.dock), y(m.dock), 9, '#94ffdf');
    if (s.wall) {
      c.fillStyle = '#ff2e536f';
      c.fillRect(0, s.wall * ky + 12, w, h);
    }
    const dots = s.players.filter((p) => p.online);
    for (const thread of s.threads || []) {
      const a = dots.find((p) => p.id === thread.a),
        b = dots.find((p) => p.id === thread.b);
      if (!a || !b || thread.blocked) continue;
      c.beginPath();
      c.moveTo(x(a), y(a));
      c.lineTo(x(b), y(b));
      c.strokeStyle = '#c2ffff';
      c.lineWidth = 2.2;
      c.stroke();
    }
    const occupied = this.big
      ? [...dots, m.dock, ...this.pins, ...(s.calf ? [s.calf] : [])].map((a) => ({
          x: x(a),
          y: y(a),
          rx: 10,
          ry: 10,
        }))
      : [];
    for (const p of dots) {
      const col = paints[p.paint];
      if (p.id === s.me.id) oval(c, x(p), y(p), 13, 13, '#fff5cd45', '#fff');
      oval(c, x(p), y(p), p.down ? 10 : 7.7, p.down ? 10 : 7.7, p.down ? '#ff6948' : col, '#020a1e');
      if (p.down) diamond(c, x(p), y(p), 6, '#fff');
      if (this.big) {
        const label = p.id === s.me.id ? 'Вы' : p.name.length > 9 ? p.name.slice(0, 8) + '…' : p.name;
        c.font = '800 9px Manrope,sans-serif';
        const rx = c.measureText(label).width * 0.5 + 9;
        // Keep pilot labels clear of the dock, other pilots and earlier names.
        for (const [u, v] of [
          [0, -23],
          [0, 23],
          [1, 0],
          [-1, 0],
          [1, -23],
          [-1, -23],
          [1, 23],
          [-1, 23],
          [0, 44],
          [0, -44],
        ]) {
          const tx = clamp(x(p) + u * (rx + 13), rx + 3, w - rx - 3),
            ty = y(p) + v;
          if (
            ty < 12 ||
            ty > h - 12 ||
            occupied.some((b) => Math.abs(tx - b.x) < rx + b.rx + 1 && Math.abs(ty - b.y) < b.ry + 10)
          )
            continue;
          occupied.push({ x: tx, y: ty, rx, ry: 10 });
          if (Math.hypot(tx - x(p), ty - y(p)) > 30) {
            c.lineWidth = 0.8;
            c.strokeStyle = col + '99';
            c.beginPath();
            c.moveTo(x(p), y(p));
            c.lineTo(tx, ty);
            c.stroke();
          }
          pill(c, label, tx, ty, col, 9);
          break;
        }
      }
    }
    for (const a of this.pins) {
      const size = 12 + 2 * Math.cos((performance.now() - a.at) * 0.009);
      oval(c, x(a), y(a), size, size, '#0b172a6b', a.paint);
      diamond(c, x(a), y(a), 9, a.paint);
      diamond(c, x(a), y(a), 4, '#fff');
    }
  }
}
