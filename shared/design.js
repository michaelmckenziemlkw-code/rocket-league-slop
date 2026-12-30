export const VERSION = '1.0.0';
export const PROTOCOL = 1;
export const MAX_PLAYERS = 4;
export const CODELETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SKILLS = [
  { title: 'Тихий дрейф', detail: 'Больше времени, редкие атаки', factor: 0.75 },
  { title: 'Экспедиция', detail: 'Обычная сложность', factor: 1 },
  { title: 'Шторм', detail: 'Мало времени, очки ×2', factor: 2 },
];
export const ZONES = [
  { title: 'Колыбель прилива', hint: 'Здесь звёзды ещё помнят небо.', mood: 'shallows' },
  { title: 'Багряные сады', hint: 'Медузы стерегут редкие звёзды.', mood: 'coral' },
  { title: 'Тихая обсерватория', hint: 'Потоки воды несут тебя быстрее.', mood: 'glass' },
  { title: 'Затонувший хор', hint: 'Хищники слышат даже слабый свет.', mood: 'temple' },
  { title: 'Сердце вулкана', hint: 'Лови восходящие течения у жерла.', mood: 'rift' },
  { title: 'На зов неба', hint: 'Выше! Достигни света до прихода тьмы.', mood: 'sky' },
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
export const allowedTime = (stage, skill) =>
  [
    [0, 129, 160, 192],
    [0, 89, 106, 124],
    [0, 46, 61, 72],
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
  return String(s || '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\-_. ]+/gu, '')
    .replace(/\s+/g, ' ')
    .slice(0, 16)
    .trim();
}
