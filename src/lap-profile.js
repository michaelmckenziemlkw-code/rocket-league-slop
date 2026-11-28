export function validLapProfile(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/.test(value);
}

export function createLapProfile() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
}
