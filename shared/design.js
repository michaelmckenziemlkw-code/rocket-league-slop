export const VERSION = '1.0.0';
export const PROTOCOL = 1;
export const MAX_PLAYERS = 4;
export const CALF_REACH = 460,
  CALF_BONUS = 1250,
  CALF_TEAM_BONUS = 350;
export const SIGNS = ['Спасибо!', 'Дай пас!', 'Дуэт?', 'Ура!'];
export const WAKE_COUNT = 6;
export const validWake = (n) => Number.isInteger(n) && n >= 0 && n < WAKE_COUNT;
export const CODELETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SKILLS = [
  { title: 'Тихий дрейф', detail: 'Больше времени, редкие атаки', factor: 0.75 },
  { title: 'Экспедиция', detail: 'Обычная сложность', factor: 1 },
  { title: 'Шторм', detail: 'Мало времени, очки ×2', factor: 2 },
];
export const ZONES = [
  { title: 'Колыбель прилива', hint: 'Здесь звёзды ещё помнят небо.', mood: 'shallows' },
  { title: 'Багряные сады', hint: 'Живые цветы дарят звёзды всей команде.', mood: 'coral' },
  { title: 'Тихая обсерватория', hint: 'Два зеркала соединяют глубину и маяк.', mood: 'glass' },
  { title: 'Затонувший хор', hint: 'Звон колокола вернёт ваш груз к маяку.', mood: 'temple' },
  { title: 'Сердце вулкана', hint: 'Ускорь весь экипаж силой огня.', mood: 'rift' },
  { title: 'На зов неба', hint: 'Выше! Достигни света до прихода тьмы.', mood: 'sky' },
];
export const RELICS = [
  null,
  {
    name: 'Цветок',
    action: 'В цветок за звёздами',
    result: 'Звёзды в подарок! Корпус восстановлен',
    hue: 0xff91b7,
  },
  { name: 'Зеркало', action: 'В зеркало на другую сторону', result: 'Зеркальный переход', hue: 0x79f0ff },
  {
    name: 'Колокол',
    action: 'В колокол, чтобы сдать груз',
    result: 'Колокол вернул звёзды к маяку',
    hue: 0xe4b0ff,
  },
  { name: 'Жерло', action: 'В жерло за силой огня', result: 'Частые рывки и щит для всех!', hue: 0xffb255 },
];
export const MODS = [
  ['Дальний звон', 'Волна достаёт на 40% дальше', 'range'],
  ['Частый пульс', 'Волна готова через 1,65 с', 'pulse'],
  ['Турбина', 'Рывок готов через 1,65 с', 'boost'],
  ['Караван', 'Веди до 4 звёзд и плыви быстрее', 'chain'],
  ['Панцирь', 'Две дополнительные ячейки прочности', 'heart'],
  ['Плавники', 'Скорость выше на 17%', 'fin'],
  ['Близнецы', 'Одна волна ловит сразу две звезды', 'stars'],
  ['Колокол', 'Враги оглушены почти вдвое дольше', 'bell'],
];
export const dailySeed = (when = Date.now()) => Math.imul(Math.floor(when / 86400000), 0x6a2c83f7) >>> 0;
export const needed = (stage, count, skill) => {
  const base = [
    [0, 4, 6, 7],
    [0, 5, 8, 10],
    [0, 6, 10, 12],
  ][skill];
  const extra = [
    [0, 2, 2, 3],
    [0, 3, 4, 5],
    [0, 4, 5, 6],
  ][skill];
  return base[stage] + (count - 1) * extra[stage];
};
// Storm rewards collection in groups. Set the time once when entering a zone.
export const allowedTime = (stage, skill, players = 1) =>
  [
    [0, 129, 160, 192],
    [0, 89, 106, 124],
    players === 1 ? [0, 46, 69, 85] : players === 2 ? [0, 46, 65, 79] : [0, 46, 61, 72],
  ][skill][stage];
export const TIDES = [
  ['', ''],
  ['Стремнина', 'Быстрые течения и мощный рывок'],
  ['Лунное затмение', 'Темнота, но редких звёзд больше'],
  ['Охота', 'Больше хищников, волна готова быстрее'],
  ['Хрупкий свет', 'Удар рвёт всю цепочку, награда ×2'],
];
export const isLive = (phase) => phase === 'dive' || phase === 'rise';
export const isEnd = (phase) => phase === 'win' || phase === 'loss';
export function clockString(n) {
  const t = Math.max(0, Math.ceil(n));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}
export function normalizeName(s) {
  const name = String(s || '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\-_. ]+/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(name).slice(0, 16).join('').trimEnd();
}
