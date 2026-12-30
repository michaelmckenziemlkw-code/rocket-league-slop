import { normalizeName, validWake } from '../shared/design.js';
import { clamp } from '../shared/math.js';

const key = 'glow:v1';
function read(path, session = false) {
  try {
    return JSON.parse((session ? sessionStorage : localStorage).getItem(key + path)) || {};
  } catch {
    return {};
  }
}
export function write(path, v, session = false) {
  try {
    (session ? sessionStorage : localStorage).setItem(key + path, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
}
export const readTicket = () => read(':ticket', true);
export const setTicket = (data) => write(':ticket', data, true);
export const mobile = () =>
  matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1030);
export function getSettings() {
  const p = read(':prefs');
  const names = [
    'Рыжик',
    'Мая',
    'Капля',
    'Риф',
    'Чайка',
    'Север',
    'Нырок',
    'Персик',
    'Фонарик',
    'Астра',
    'Бриз',
    'Кора',
    'Ветер',
    'Бирюза',
    'Бусинка',
    'Вега',
    'Волна',
    'Пломбир',
    'Янтарь',
    'Соль',
    'Туман',
    'Роса',
    'Зефир',
    'Чипс',
    'Льдинка',
    'Блик',
    'Марта',
  ];
  const v = (k, d) => (Number.isFinite(p[k]) ? clamp(p[k], 0, 1) : d);
  const b = (k, d) => (typeof p[k] === 'boolean' ? p[k] : d);
  return {
    name: normalizeName(p.name) || names[Math.floor(Math.random() * names.length)],
    paint: Number.isInteger(p.paint) ? clamp(p.paint, 0, 5) : 0,
    wake: validWake(p.wake) && wakes[p.wake].open(journal()) ? p.wake : 0,
    master: v('master', 0.8),
    music: v('music', 0.7),
    effects: v('effects', 0.85),
    muted: b('muted', false),
    quality: [-1, 0, 1, 2].includes(p.quality) ? p.quality : -1,
    zoom: Number.isFinite(p.zoom) ? clamp(p.zoom, 0.82, 1.22) : 1,
    still: b('still', matchMedia('(prefers-reduced-motion: reduce)').matches),
    range: b('range', true),
    leftHand: b('leftHand', false),
    hints: b('hints', true),
    signs: b('signs', true),
    stats: b('stats', false),
  };
}
export const saveSettings = (p) => write(':prefs', p);
export const medals = [
  ['stars', 'Первый огонь', 'Верните звезду к маяку.', (b) => b.saved > 0],
  ['chain', 'Караван', 'Приведите сразу три звезды.', (b) => b.chain >= 3],
  ['pulse', 'В унисон', 'Сложите две волны в одну.', (b) => b.duets > 0],
  ['heart', 'Семья', 'Проводите китёнка к маяку.', (b) => b.family > 0],
  ['heart', 'Спасатель', 'Оживите товарища волной.', (b) => b.saves > 0],
  ['shell', 'Искатель', 'Найдите пять раковин.', (b) => b.shells >= 5],
  ['compass', 'Картограф', 'Исследуйте все пять глубин.', (b) => b.zones === 31],
  ['fin', 'Выше волн', 'Дойдите до конца экспедиции.', (b) => b.wins > 0],
  ['boost', 'Сквозь шторм', 'Завершите экспедицию в шторм.', (b) => b.storm > 0],
  ['wakes', 'Сеть света', 'Поймайте звезду общей нитью.', (b) => b.weaves > 0],
  ['arrow', 'Эстафета', 'Передайте звезду другому пилоту.', (b) => b.passes > 0],
  ['pulse', 'Хранитель', 'Остановите стража волной.', (b) => b.blocks > 0],
  ['compass', 'Дальнее плавание', 'Завершите второй круг.', (b) => b.laps > 1],
  ['fin', 'Хранитель тайн', 'Разбудите все четыре вида реликвий.', (b) => b.relics === 15],
  ['crown', 'Целый корпус', 'Победите без единого удара.', (b) => b.perfect > 0],
];
// Unlocks are local, cosmetic only. The room just relays the selected appearance.
export const wakes = [
  { title: 'Пена', note: 'Доступна с самого начала', open: () => true },
  { title: 'Золотая пыль', note: 'Верни три звезды за один раз', open: (b) => b.chain >= 3 },
  { title: 'Созвучие', note: 'Сыграй три дуэта с друзьями', open: (b) => b.duets >= 3 },
  { title: 'Спутники', note: 'Заверши экспедицию', open: (b) => b.wins > 0 },
  { title: 'Цветение', note: 'Разбуди все четыре вида реликвий', open: (b) => b.relics === 15 },
  { title: 'Северное сияние', note: 'Пройди два круга подряд', open: (b) => b.laps > 1 },
];
export function journal() {
  const data = read(':book');
  const out = {};
  for (const k of [
    'saved',
    'relics',
    'passes',
    'weaves',
    'family',
    'blocks',
    'laps',
    'series',
    'sessions',
    'wins',
    'storm',
    'perfect',
    'chain',
    'duets',
    'saves',
    'shells',
    'zones',
    'score',
    'high0',
    'high1',
    'high2',
    'daily',
    'date',
  ])
    out[k] = Number.isSafeInteger(data[k]) ? data[k] : 0;
  return out;
}
export function register(meta, id) {
  const p = meta.roster.find((a) => a.id === id);
  const k = meta.code + '-' + meta.rev + '-' + meta.seed;
  const last = read(':last', true);
  if (!p?.ran || last.id === k) return last.id === k ? last : null;
  const b = journal(),
    old = medals.map((m) => m[3](b)),
    had = wakes.map((w) => w.open(b));
  const day = Math.floor(Date.now() / 86400000);
  const victory = meta.phase === 'win';
  b.saved += p.saved;
  b.saves += p.saves;
  b.relics |= p.relics || 0;
  b.passes += p.passes;
  b.weaves += p.weaves || 0;
  if (p.family) b.family++;
  b.blocks += p.blocks;
  b.series = Math.max(b.series, meta.score + meta.series);
  b.duets += p.duets;
  b.shells += p.finds;
  b.sessions++;
  if (victory) {
    b.wins++;
    b.laps = Math.max(b.laps, meta.lap);
    if (!p.hits && p.saved) b.perfect++;
    if (meta.skill === 2) b.storm++;
  }
  b.chain = Math.max(b.chain, p.best);
  for (const d of meta.results) b.zones |= 1 << d.zone;
  if (meta.zone < 5) b.zones |= 1 << meta.zone;
  const record = meta.score > b.score;
  b.score = Math.max(b.score, meta.score);
  b['high' + meta.skill] = Math.max(b['high' + meta.skill], meta.score);
  if (meta.daily) {
    b.daily = Math.max(b.date === day ? b.daily : 0, meta.score);
    b.date = day;
  }
  const fresh = medals.filter((m, i) => !old[i] && m[3](b)).map((m) => m[1]);
  const unlocked = wakes.flatMap((w, i) => (!had[i] && w.open(b) ? [i] : []));
  const result = { id: k, fresh, record, unlocked };
  write(':book', b);
  write(':last', result, true);
  return result;
}
