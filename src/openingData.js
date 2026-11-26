// Carga (una sola vez) los datos de aperturas que comparten el entrenador y el explorador.
// Todo sale de scripts/build-openings.mjs.
import { bookFromJson, openingIndex } from './openingBook.js';

let data = null;

/** { lines, names, book, index } */
export function loadOpeningData() {
  data ??= Promise.all([
    fetch('opening-lines.json').then((r) => r.json()),
    fetch('openings.json').then((r) => r.json()),
    fetch('opening-book.json').then((r) => r.json()),
  ]).then(([lines, names, book]) => ({ lines, names, book: bookFromJson(book, lines), index: openingIndex(lines) }));
  data.catch(() => { data = null; });
  return data;
}
