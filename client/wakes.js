import { icon } from './icons.js';
import { journal, wakes } from './storage.js';

const stamps = [
  '<g fill="none" stroke="#abdbe5" stroke-width="1.25"><circle cx="19" cy="12" r="3"/><circle cx="34" cy="23" r="6"/><circle cx="49" cy="16" r="4"/><circle cx="57" cy="28" r="3"/><circle cx="28" cy="33" r="2"/><circle cx="11" cy="25" r="1.5"/></g>',
  '<g fill="#fff09f"><path d="M37 4 Q39 18 51 20 Q39 22 37 37 Q35 22 23 20 Q35 18 37 4M15 5 Q16 12 22 13 Q16 14 15 21 Q14 14 9 13 Q14 12 15 5"/><path fill="#fdaa43" d="M20 20 Q21 28 28 29 Q21 30 20 38 Q19 30 12 29 Q19 28 20 20M55 5 Q56 12 61 14 Q56 15 55 23 Q54 15 48 14 Q54 12 55 5"/></g>',
  '<g stroke-width="2.4" fill="none" stroke-linecap="round"><path d="M5 10c17 0 24 31 44 14l14-12" stroke="#ff8bc1"/><path d="M5 29C25 29 32 -6 52 16l11 12" stroke="#52f7f2"/><circle cx="15" cy="14" r="3" fill="#febeda"/><circle cx="44" cy="10" r="3" fill="#92fdfc"/></g>',
  '<g fill="#79e3dc"><path d="M6 22l7 3q8-10 18 1q-9 10-18 2l-7 3 2-5z"/><path d="M21 5l6 4q8-9 17 1q-9 9-17 1l-6 4 2-5z" fill="#ffe193"/><path d="M35 17l8 5q11-12 21 1q-11 12-21 2l-8 5 2-6z"/></g><g fill="#0c405d"><circle cx="26" cy="25" r="1.4"/><circle cx="39" cy="9" r="1.4"/><circle cx="58" cy="22" r="1.6"/></g>',
  '<g fill="#fd80ac"><path d="M31 19C13 -9 50 0 34 19C58 -1 58 30 35 23C58 37 27 48 32 25C21 52 2 17 28 22C0 20 24 0 31 19"/><circle cx="32" cy="21" r="3.8" fill="#ffe4a3"/><path fill="#ffcece" d="M6 21q-2-9 9-14 3 8-9 14M56 19q-4-10 8-11 1 7-8 11M52 34q-3-7 8-9 3 10-8 9"/></g>',
  '<g fill="none" stroke-linecap="round"><path d="M6 18Q21 3 36 18T63 9" stroke="#65ffa7" stroke-width="5"/><path d="M6 24Q21 9 36 24T63 15" stroke="#4feaec" stroke-width="3"/><path d="M6 30Q21 15 36 30T63 21" stroke="#b48cff" stroke-width="2"/><path d="M32 2v10m-4-5h8M52 26v11m-5-5h10" stroke="#fff" stroke-width="2"/></g>',
];
export function stamp(i) {
  return '<svg class="stamp" viewBox="0 0 68 42" aria-hidden="true">' + stamps[i] + '</svg>';
}
export function wakePicker(index) {
  const b = journal();
  return (
    '<div class="scroll wake-list">' +
    wakes
      .map(({ title, note, open }, i) => {
        const earned = open(b);
        return (
          '<button data-do="wake" data-n="' +
          i +
          '" aria-pressed="' +
          (i === index) +
          '" ' +
          (earned ? '' : 'disabled') +
          '>' +
          stamp(i) +
          '<span><b>' +
          title +
          '</b><small>' +
          (earned ? 'В коллекции' : note) +
          '</small></span>' +
          icon(earned ? 'check' : 'lock', 18) +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
