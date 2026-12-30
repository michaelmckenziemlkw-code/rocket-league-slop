import { plates } from '../art/actors/paint.js';

// An explicit quality change can arrive while a different set is decoding.
// Never mix coordinates, source images and textures from different sets.
export async function uploadSheets(renderer, compact, report = () => {}, current = () => true) {
  const path = '/illustrations/' + (compact ? 'compact' : 'full');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  const pages = [];
  const cancel = () => {
    for (const img of pages) img.removeAttribute('src');
  };
  controller.signal.addEventListener('abort', cancel, { once: true });
  try {
    const res = await fetch(path + '.json', { cache: 'no-cache', signal: controller.signal });
    if (!res.ok) throw Error('illustrations HTTP ' + res.status);
    const book = await res.json();
    if (!current()) return false;
    let decoded = 0;
    await Promise.all(
      Array.from({ length: book.sheets }, async (_, i) => {
        const img = new Image();
        pages.push(img);
        img.decoding = 'async';
        img.src = path + '-' + i + '.webp';
        await img.decode();
        report((++decoded / book.sheets) * 0.82);
      }),
    );
    if (!current()) return false;
    renderer.upload(book.metadata, pages);
    Object.assign(plates, book.plates);
    renderer.compact = compact;
    report(1);
    return true;
  } catch (e) {
    cancel();
    throw e;
  } finally {
    clearTimeout(timer);
    controller.signal.removeEventListener('abort', cancel);
  }
}
