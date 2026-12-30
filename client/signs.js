import { clamp } from '../shared/math.js';
import { paints } from './art/actors/index.js';
import { SIGNS } from '../shared/design.js';

// Hand-lettered expressions in little diving caps. Reuse the artwork in the
// chart and the speech bubbles, so the button matches what friends receive.
const glint =
  '<path fill="#fff3a7" stroke="#ad6035" stroke-width="1.5" d="M1 0Q2 8 8 9Q2 10 1 18Q0 10 -6 9Q0 8 1 0Z"/>';
const accents = [
  '<g transform="rotate(-13 64 25)"><path d="M62 36C56 29 44 24 48 14C51 6 59 9 62 14C68 4 82 10 76 22Z" fill="#ff6374" stroke="#732a3c" stroke-width="3"/><path d="M53 16q2-4 5-2" stroke="#ffe0cc" stroke-width="3"/></g>',
  '<g transform="rotate(18 66 40)"><path d="M66 21L71 32 83 33 74 42 76 54 65 48 55 54 57 42 49 34 61 32Z" fill="#ffcf44" stroke="#713937" stroke-width="2.8"/><path d="M63 40l3-6 2 4" stroke="#fff4b8" stroke-width="4"/></g>',
  '<path d="M59 30Q65 34 59 40 M65 25Q76 34 65 45 M72 21Q87 34 72 49" stroke="#0a475f" stroke-width="7"/><path d="M59 30Q65 34 59 40 M65 25Q76 34 65 45 M72 21Q87 34 72 49" stroke="#80ffee" stroke-width="3.6"/>',
  '<g transform="translate(68,7) scale(1.48)">' +
    glint +
    '</g><g transform="translate(8 30)">' +
    glint +
    '</g><g transform="translate(73 40) scale(.8)">' +
    glint +
    '</g>',
];
const eyes = [
  'M18 45Q23 38 29 44 M40 44Q46 38 51 45',
  'M19 46Q23 42 28 46 M42 45l5-3',
  'M19 44L28 46 M42 46L49 44',
  'M19 43L27 46 20 48 M49 43L41 46 48 48',
];
function sticker(n) {
  const scarf = ['#f46570', '#f0a92c', '#4acfbe', '#bb94fd'][n];
  const open = n === 1 || n === 2;
  return `<svg class="sticker" aria-hidden="true" viewBox="0 0 84 80" fill="none" stroke-linecap="round" stroke-linejoin="round">
 <g transform="rotate(${[-8, 6, -5, 9][n]} 35 42)" stroke="#182239" stroke-width="3">
 <path fill="${scarf}" d="M16 58Q9 63 18 70Q35 78 54 69L64 77L60 66L73 61L54 59Z"/>
 <path stroke="#ffffff99" stroke-width="2" d="M20 68Q30 72 47 69"/>
 <path fill="#a26238" d="M6 38Q0 17 10 15Q16 14 19 21Q32 10 47 20Q55 8 60 17Q67 24 61 37Q70 52 55 60Q36 73 14 61Q1 56 6 38Z"/>
 <path fill="#ca9162" d="M9 35Q13 23 25 21Q39 16 53 24Q59 28 60 35L59 47H9Z" stroke="none"/>
 <path fill="#ffebce" d="M13 34Q20 27 36 29Q56 28 57 43C68 56 53 66 35 66C16 66 3 55 12 43Z"/>
 <path fill="#fffae9" d="M11 49Q17 62 38 60Q50 60 59 53Q53 66 32 65Q12 64 11 49Z" stroke="none"/>
 <path stroke="#633941" stroke-width="4.3" d="M7 25Q34 16 62 25"/>
 ${[20, 47]
   .map(
     (x) => `<g transform="translate(${x},22)">
 <circle r="12.6" fill="#ba773c"/><circle r="10.6" fill="#ffcf65" stroke="#955234" stroke-width="1"/>
 <circle r="8" fill="#23506b" stroke-width="2"/>
 <path d="M-6 0Q-5 -8 3 -6" stroke="#9cffff" stroke-width="3.1"/><circle cx="4" cy="3" r="1.5" fill="#fff" stroke="none"/></g>`,
   )
   .join('')}
 <path d="${eyes[n]}" stroke="#482539" stroke-width="3.1"/>
 ${open ? '<g fill="#321f30" stroke="none"><ellipse cx="25" cy="47" rx="3" ry="4"/><ellipse cx="45" cy="47" rx="3" ry="4"/><circle cx="26" cy="45" r="1.4" fill="white"/><circle cx="46" cy="45" r="1.4" fill="white"/></g>' : ''}
 <path d="M31 49Q35 47 39 49Q35 55 31 49Z" fill="#4a2d32" stroke-width="1.6"/>
 <path d="M16 52l5 .6m28 0 5-.6" stroke="#f59d84" stroke-width="5"/>
 ${n === 3 ? '<path d="M27 54Q35 58 43 54Q36 69 27 54" fill="#ef7168" stroke-width="2.4"/>' : n === 2 ? '<ellipse cx="36" cy="56" rx="4" ry="3" fill="#6d3340" stroke-width="1.5"/>' : '<path d="M28 54Q31 57 35 52Q39 57 42 54" stroke="#653737" stroke-width="2.3"/>'}
 </g>${accents[n]}</svg>`;
}
const pictures = SIGNS.map((_, n) => sticker(n));
const arrows = ['←', '↑', '↓', '→'];
export const panel =
  '<div id="signals" aria-label="Сигналы друзьям" hidden>' +
  SIGNS.map(
    (title, i) =>
      '<button data-do="sign" data-n="' +
      i +
      '" aria-label="' +
      title +
      '">' +
      pictures[i] +
      '<span>' +
      title +
      '</span><kbd>' +
      (i + 1) +
      '</kbd><kbd>' +
      arrows[i] +
      '</kbd></button>',
  ).join('') +
  '</div>';
export class Signals {
  active = new Map();
  available = false;
  after = 0;
  constructor(hud) {
    this.hud = hud;
    this.root = hud.root;
    this.panel = document.getElementById('signals');
  }
  send(index) {
    const t = performance.now();
    const app = this.hud.app;
    if (!app.active || !this.available || !SIGNS[index]) return;
    if (t < this.after) return;
    if (app.net.command('sign', { n: index })) {
      this.after = t + 2460;
      if (this.hud.big) this.hud.map();
    }
  }
  receive(id, n, paint) {
    const app = this.hud.app;
    if (!app.prefs.signs || !SIGNS[n]) return;
    const who = app.meta.roster.find((q) => q.id === id);
    if (!who) return;
    const node = document.createElement('div');
    node.className = 'reaction';
    node.role = 'status';
    node.style.setProperty('--color', paints[paint]);
    node.innerHTML = '<div>' + pictures[n] + '<div><small></small><b>' + SIGNS[n] + '</b></div></div>';
    node.querySelector('small').textContent = who.name;
    this.active.get(id)?.node.remove();
    this.active.set(id, { node, until: performance.now() + 2620 });
    this.root.append(node);
    app.sound.play('sign', 0, id === app.net.id ? 0.65 : 0.87, n + 1);
  }
  update(s, cam, t, avoid) {
    const app = this.hud.app;
    this.available = app.prefs.signs && s.players.some((p) => p.online && p.id !== s.me.id);
    if (this.panel.hidden === this.available) this.panel.hidden = !this.available;
    if (this.hud.big && this.available) {
      this.panel.classList.toggle('pad', app.input.padActive);
      this.panel.classList.toggle('cooling', t < this.after);
    }
    if (!this.active.size) return;
    const { w, h } = cam,
      small = w < 710 || h < 500;
    const width = small ? 106 : 143,
      height = small ? 39 : 51;
    const top = small ? 80 : 91,
      bottom = Math.max(top, h - height - (small ? 98 : 115));
    let slot = 0;
    for (const [id, item] of this.active) {
      const p = s.players.find((p) => p.id === id && p.online);
      const el = item.node;
      if (!p || t > item.until || !app.prefs.signs) {
        el.remove();
        this.active.delete(id);
        continue;
      }
      let x = clamp(cam.left(p) - width / 2, 8, w - width - 8);
      const base = clamp(cam.top(p) - Math.max(32, cam.z * 48) - height, top, bottom);
      let y = base;
      if (h < 416 && this.active.size > 1) {
        // Four concurrent gestures must fit between the navigation controls
        // and the sticks, even on a 480×320 display.
        const right = slot % 2;
        y = (right ? 129 : 78) + Math.floor(slot / 2) * (height + 3);
        const inset = y > 163 ? 59 : 10;
        x = right ? w - width - inset : inset;
        slot++;
      } else {
        // Move only as far as necessary, vertically first. Fallback positions
        // at the edges handle several distant friends in the same direction.
        place: for (const u of [
          x,
          clamp(x - width - 5, 8, w - width - 8),
          clamp(x + width + 5, 8, w - width - 8),
          8,
          w - width - 8,
        ]) {
          for (const delta of [0, -1, 1, -2, 2, -3, 3, -4, 4]) {
            const v = clamp(base + delta * (height + 3), top, bottom);
            if (
              !avoid.some(
                (z) => z.left < u + width + 2 && z.right > u - 2 && z.top < v + height + 2 && z.bottom > v - 2,
              )
            ) {
              x = u;
              y = v;
              break place;
            }
          }
        }
      }
      el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)';
      el.style.opacity = String(clamp((item.until - t) / 350, 0, 1));
      avoid.push({ left: x, right: x + width, top: y, bottom: y + height });
    }
  }
}
