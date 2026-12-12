import { cars } from './catalog.js';
import { createLapProfile, validLapProfile } from './lap-profile.js';
import { normalizeNickname } from './nickname.js';
const key = 'apex-next-settings';
function read(id) {
  try {
    return JSON.parse(localStorage.getItem(id)) ?? {};
  } catch {
    return {};
  }
}
const old = read('apex-player-settings'),
  legacyKeys = read('apex-keys-v1');
const next = read(key);
const setup = {
  nickname: '',
  car: 'Apex F1',
  tire: 'Слики',
  transmission: 'auto',
  cockpit: false,
  showGhost: true,
  sound: true,
  stability: false,
  quality: 1,
  volume: 62,
  front: 0,
  rear: 0,
  abs: true,
  tc: true,
  lookSpeed: 1,
  distance: 6.95,
  speedPullback: 0.86,
  brakeCurve: 25,
  curve: 48,
  deadZone: 10,
  minimapWindowed: 100,
  minimapFullscreen: 110,
  minimapTransparency: 72,
  ghostTransparency: 63,
  sunset: true,
  guide: true,
  diagnostics: false,
  botLevel: 1,
  botCar: 1,
  offlineTrack: 'spa',
  offlineMode: 'race',
  raceBests: {},
  ...old,
  ...read('apex-track-width'),
  ...(legacyKeys.steering && {
    curve: Math.round(legacyKeys.steering.curve * 100),
    deadZone: Math.round(legacyKeys.steering.deadZone * 100),
  }),
  ...next,
};
if (!validLapProfile(setup.lapProfile)) setup.lapProfile = createLapProfile();
setup.nickname = normalizeNickname(setup.nickname);
if (!cars[setup.botCar]) setup.botCar = 1;
if (![0, 1, 2].includes(setup.botLevel)) setup.botLevel = 1;
setup.index = cars.findIndex((s) => s.name === setup.car);
if (setup.index < 0) setup.index = 5;
export const prefs = setup;
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(setup));
    return true;
  } catch {
    return false;
  }
}
save();
