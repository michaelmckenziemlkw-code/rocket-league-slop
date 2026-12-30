import { plates } from '../art/actors/paint.js';
export async function uploadSheets(renderer, compact, report = () => {}) {
  const path = '/illustrations/' + (compact ? 'compact' : 'full');
  const res = await fetch(path + '.json', { cache: 'no-cache' });
  if (!res.ok) throw Error('illustrations HTTP ' + res.status);
  const book = await res.json();
  Object.assign(plates, book.plates);
  let decoded = 0;
  const pages = await Promise.all(
    Array.from({ length: book.sheets }, async (_, i) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = path + '-' + i + '.webp';
      await img.decode();
      report((++decoded / book.sheets) * 0.82);
      return img;
    }),
  );
  renderer.upload(book.metadata, pages);
  report(1);
}
