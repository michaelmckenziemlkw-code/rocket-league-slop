export const VERSION = '1.0.0';
export const PROTOCOL = 1;
export const MAX_PLAYERS = 4;
export const CODELETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const SKILLS = [
  { title: 'Тихий дрейф', detail: 'Больше времени, редкие атаки', factor: 0.75 },
  { title: 'Экспедиция', detail: 'Для первого путешествия', factor: 1 },
  { title: 'Шторм', detail: 'Быстрые хищники, двойные очки', factor: 2 },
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
  ['Дальний звон', 'Радиус волны больше на 80 м', 'range'],
  ['Частый пульс', 'Волна готова через 1,65 с', 'pulse'],
  ['Турбина', 'Рывок готов через 1,65 с', 'boost'],
  ['Караван', 'Бери до 4 звёзд с меньшей потерей скорости', 'chain'],
  ['Панцирь', 'Две дополнительные ячейки прочности', 'heart'],
  ['Плавники', 'Скорость выше на 17%', 'fin'],
  ['Близнецы', 'Одна волна ловит сразу две звезды', 'stars'],
  ['Колокол', 'Враги оглушены почти вдвое дольше', 'bell'],
];
export const dailySeed = (when = Date.now()) => Math.imul(Math.floor(when / 86400000), 0x6a2c83f7) >>> 0;
export const needed = (stage, count, skill) =>
  [0, 4, 6, 7][stage] + (count - 1) * [0, 2, 3, 3][stage] + (skill === 2 ? stage : 0);
export const allowedTime = (stage, skill) => [0, 108, 122, 134][stage] * [1.46, 1, 0.91][skill];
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
