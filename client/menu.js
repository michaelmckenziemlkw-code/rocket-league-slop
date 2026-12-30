import { icon } from './icons.js';
import { logo } from './logo.js';
import { VERSION } from '../shared/design.js';

export const circle = (key, name, hint) =>
  '<button type="button" class="circle" data-do="' +
  key +
  '" title="' +
  hint +
  '" aria-label="' +
  hint +
  '">' +
  icon(name) +
  '</button>';
export const cta = (key, name, detail = '') =>
  '<button type="button" class="cta" data-do="' +
  key +
  '"><span class="glaze"></span>' +
  detail +
  name +
  '</button>';
export function home(invited = false) {
  return `<section class="cover">
 <div class="title-art">${logo()}</div>
 <div class="cover-actions">
 ${cta(invited ? 'enter' : 'create', invited ? 'Присоединиться' : 'Играть', icon(invited ? 'crew' : 'play', 24, !invited))}
 <button data-do="${invited ? 'reset' : 'code'}" class="secondary">${icon(invited ? 'back' : 'code')}${invited ? 'Главное меню' : 'Войти по коду'}</button>
 </div>
 </section>
 <div class="title-foot">
 <button class="text-action" data-do="help">${icon('help', 21)} Как играть</button><i></i>
 <button class="text-action" data-do="book">${icon('book', 22)} Журнал</button>
 </div><span class="version">v${VERSION}</span>`;
}
export function nav(audio, url = false) {
  return (
    '<div class="quick">' +
    circle('mute', audio ? 'sound' : 'quiet', audio ? 'Выключить звук · M' : 'Включить звук · M') +
    (document.fullscreenEnabled
      ? circle('full', document.fullscreenElement ? 'shrink' : 'full', 'Во весь экран · F')
      : '') +
    circle('prefs', 'settings', 'Настройки') +
    '</div>'
  );
}
