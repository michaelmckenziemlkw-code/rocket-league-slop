// Hand-lettered Cyrillic wordmark in local 100 unit cap-height coordinates.
const letters = {
  С: [
    83,
    'M76 5 L81 34 Q66 9 48 10 C16 11 15 86 47 89 Q68 92 84 64 Q77 102 45 102 Q3 101 3 51 Q3 8 45 0 Q59 -2 70 6 L76 5Z',
  ],
  В: [
    82,
    'M0 1 Q18 3 43 1 C88 -1 88 37 58 47 C92 50 91 96 48 99 H0 Q11 95 11 87 V15 Q11 5 0 1Z M31 10 V45 C61 46 64 6 31 10 Z M31 53 V90 C72 96 70 46 31 53Z',
  ],
  Е: [
    79,
    'M0 1 H70 L75 26 Q66 8 32 10 L31 44 Q52 46 59 29 L58 69 Q50 52 31 53 L32 90 Q64 94 79 65 L72 100 H1 Q11 94 11 84 V15 Q11 5 0 1Z',
  ],
  Т: [86, 'M4 -2 Q37 2 82 -2 L86 31 Q72 7 53 10 V79 Q53 95 71 100 L17 100 Q33 95 33 79 V10 Q12 7 0 31Z'],
  О: [90, 'M45 -2 C104 -2 103 102 45 102 C-13 102 -13 -2 45 -2Z M44 7 C16 7 17 93 46 93 C75 93 73 7 44 7Z'],
  Л: [
    94,
    'M0 100 Q17 92 25 65 L45 -2 H52 L83 85 Q86 96 98 99 L50 99 Q65 94 61 84 L42 29 L30 73 Q24 95 36 99 L0 100Z',
  ],
  Ы: [
    113,
    'M0 0 L46 0 Q33 4 33 17 V41 Q77 37 77 69 Q77 98 42 100 H0 Q12 94 12 82 V18 Q12 4 0 0Z M33 50 V91 C66 94 64 45 33 50Z M69 1 H113 Q102 5 102 17 V84 Q102 96 115 100 H69 Q82 95 82 84 V17 Q82 6 69 1Z',
  ],
};
export function logo() {
  const chars = Array.from('СВЕТОЛОВЫ');
  let cursor = 0;
  const ws = chars.map((k) => letters[k][0]);
  const full = ws.reduce((a, b) => a + b) + 3 * 8;
  let shapes = '';
  for (const [i, k] of chars.entries()) {
    const at = cursor + ws[i] / 2 - full * 0.5;
    const h = 1 + 0.22 * Math.pow(Math.abs(at) / 400, 2);
    const x = 440 + at,
      y = 141 + 0.00021 * at * at;
    shapes +=
      '<g transform="translate(' +
      x +
      ' ' +
      y +
      ') rotate(' +
      at * 0.023 +
      ') scale(1 ' +
      h +
      ') translate(' +
      -ws[i] / 2 +
      ' -50)"><path fill-rule="evenodd" d="' +
      letters[k][1] +
      '"/></g>';
    cursor += ws[i] + 3;
  }
  const lobe = `<path d="M398 71C329 15 152 108 64 62C132 131 315 15 398 71Z" fill="url(#brass)"/>
 <path d="M346 70C264 57 160 136 101 91C190 124 237 54 346 70Z" fill="url(#brass)"/>
 <path d="M370 77 Q298 57 249 74 M285 81 Q188 117 131 115 M402 79 Q326 62 263 89" fill="none" stroke="#fdd182" stroke-width="1.5"/>
 <path d="M70 66 Q192 99 297 43 Q200 80 70 66Z M353 54 Q317 43 291 55 Q311 36 353 54Z" fill="url(#pearl)"/>`;
  const spark = 'M0 -21 Q1 -2 12 0 Q1 2 0 21 Q-1 2 -12 0 Q-1 -2 0 -21Z';
  return `<svg class="wordmark" viewBox="0 0 880 277" fill="none" role="img" aria-label="Светоловы">
  <defs>
   <linearGradient id="pearl" x1="0" x2="0.13" y1="0" y2="1"><stop stop-color="#fff5c9"/><stop offset=".38" stop-color="#fffcef"/><stop offset=".67" stop-color="#ffedb3"/><stop offset="1" stop-color="#ffc675"/></linearGradient>
   <linearGradient id="brass" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffffdf"/><stop offset=".4" stop-color="#ffdc8c"/><stop offset=".71" stop-color="#ffb951"/><stop offset="1" stop-color="#b35830"/></linearGradient>
   <g id="letters">${shapes}</g>
   <g id="sail">${lobe}</g>
   <g id="trail"><path d="M400 236 C297 228 269 265 117 244 C216 282 316 230 400 236Z M369 227 Q290 216 234 238 Q279 226 369 227Z" fill="url(#brass)"/>
    <path d="M389 243 Q313 235 214 270 Q298 248 389 243Z" fill="url(#pearl)"/>
    <circle cx="402" cy="236" r="3" fill="#ffe89b"/><circle cx="414" cy="236" r="2" fill="#ffcd5b"/>
   </g>
  </defs>
  <use href="#sail"/><use href="#sail" transform="translate(880 0) scale(-1 1)"/>
  <g transform="translate(440 49)" stroke="#ffda82">
   <circle r="31" stroke-width="2"/><circle r="37" stroke-dasharray="1 9" stroke-width="3"/>
   <path d="M0 -48 L8 -10 L25 -25 L12 -8 L55 0 L12 8 L24 24 L8 11 L0 42 L-8 11 L-24 24 L-12 8 L-55 0 L-12 -8 L-25 -25 L-8 -10Z" fill="url(#brass)"/>
   <path d="M0 -39 L0 0 L8 -8 M47 0 L0 0L9 8 M0 37 L0 0 L-8 8 M-47 0 L0 0L-8 -8" fill="#9d4929" stroke="none"/>
   <circle r="8" fill="#fffcdd" stroke-width="3"/>
  </g>
  <use href="#letters" transform="translate(0 10)" fill="#021933" stroke="#031933" stroke-width="9"/>
  <use href="#letters" transform="translate(0 6)" fill="#99512b" stroke="#854025" stroke-width="3"/>
  <use href="#letters" fill="url(#pearl)" stroke="#fff1b7" stroke-width="1.4"/>
  <path d="${spark}" transform="translate(415 142) scale(1.13 1.5)" fill="url(#brass)"/>
  <g class="twinkle" fill="#fff5bc"><path d="${spark}" transform="translate(163 56) scale(.8)"/><path d="${spark}" transform="translate(714 59) scale(.71)"/><path d="${spark}" transform="translate(637 105) scale(.75)"/></g>
  <use href="#trail"/><use href="#trail" transform="translate(880 0) scale(-1 1)"/>
  <path d="M440 266 Q437 239 420 237 Q438 233 440 210 Q442 233 460 237 Q443 239 440 266Z" fill="url(#brass)"/>
 </svg>`;
}
