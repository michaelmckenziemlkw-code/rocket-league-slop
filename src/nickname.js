export const nicknameLength = 24;

export function normalizeNickname(value) {
  if (typeof value !== 'string') return '';
  const clean = value.replace(/\s+/gu, ' ').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '').trim();
  return Array.from(clean).slice(0, nicknameLength).join('').trimEnd();
}

export const driverName = (name, id) => name || `Игрок ${id}`;
