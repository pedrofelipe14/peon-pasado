import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import {
  buildBook, bookToJson, bookFromJson, bookMoves, followLine, familyOf, trapsFor, openingIndex, searchOpenings, sideOf, START_FEN,
} from '../src/openingBook.js';
import { nameEs, searchKey, fold } from '../src/openingNames.js';

const lines = JSON.parse(readFileSync(new URL('../public/opening-lines.json', import.meta.url)));
const names = JSON.parse(readFileSync(new URL('../public/openings.json', import.meta.url)));
const book = buildBook(lines);

const play = (...sans) => {
  const c = new Chess();
  const ucis = sans.map((s) => c.move(s).lan);
  return { fen: c.fen(), ucis };
};

test('desde la posición inicial la teoría empieza con e4 y d4', () => {
  const moves = bookMoves(book, START_FEN, names);
  assert.ok(moves.length >= 15);
  assert.deepEqual(moves.slice(0, 2).map((m) => m.san).sort(), ['d4', 'e4']);
  assert.equal(moves.find((m) => m.san === 'c4').name, 'English Opening');
});

test('reconoce la Najdorf y sus continuaciones', () => {
  const { fen, ucis } = play('e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6');
  const f = followLine(ucis, names);
  assert.equal(f.opening.name, 'Sicilian Defense: Najdorf Variation');
  assert.equal(f.leftAt, null);
  const next = bookMoves(book, fen, names).map((m) => m.san);
  for (const san of ['Be3', 'Bg5', 'Be2']) assert.ok(next.includes(san), san);
});

test('funciona por transposición', () => {
  // Gambito de dama por orden de jugadas distinto: 1.c4 e6 2.d4 d5
  const { fen } = play('c4', 'e6', 'd4', 'd5');
  assert.ok(bookMoves(book, fen, names).length > 0);
  assert.match(names[fen.split(' ').slice(0, 4).join(' ')][1], /Queen's Gambit Declined/);
});

test('detecta dónde se sale de la teoría', () => {
  const { ucis } = play('e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'h4', 'h5');
  const f = followLine(ucis, names);
  assert.match(f.opening.name, /^Ruy Lopez/);
  assert.equal(f.leftAt, 7);
  assert.equal(f.lastBookPly, 6);
});

test('familia explicada a partir del nombre', () => {
  assert.equal(familyOf('Sicilian Defense: Najdorf Variation').id, 'siciliana');
  assert.equal(familyOf('Italian Game: Evans Gambit').id, 'italiana');
  assert.equal(familyOf('Bongcloud Attack'), null);
});

test('avisa de una trampa en camino', () => {
  const t = trapsFor(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5']);
  const pastor = t.find((x) => x.trap.id === 'pastor');
  assert.ok(pastor);
  assert.equal(pastor.next, 'Nf6');
  assert.deepEqual(trapsFor(['d4']), []);
});

test('nombres en castellano', () => {
  assert.equal(nameEs('Sicilian Defense: Najdorf Variation'), 'Defensa Siciliana: Variante Najdorf');
  assert.equal(nameEs("Queen's Gambit Declined: Exchange Variation"), 'Gambito de dama rehusado: Variante del cambio');
  assert.equal(nameEs('Ruy Lopez: Berlin Defense'), 'Apertura Española (Ruy López): Defensa Berlinesa');
  assert.equal(nameEs('Italian Game: Two Knights Defense, Fried Liver Attack'), 'Apertura Italiana: Defensa de los dos caballos, Ataque Fegatello (hígado frito)');
  assert.equal(nameEs("King's Indian Defense: Main Line"), 'Defensa India de rey: Línea principal');
  // todos los nombres se traducen sin romperse
  for (const [, n] of lines) assert.ok(nameEs(n).length > 0);
});

test('buscador en castellano o inglés, sin tildes', () => {
  const index = openingIndex(lines);
  const first = (q) => searchOpenings(index, fold(q), searchKey, 5)[0]?.name;
  assert.equal(first('najdorf'), 'Sicilian Defense: Najdorf Variation');
  assert.equal(first('siciliana'), 'Sicilian Defense');
  assert.equal(first('espanola'), 'Ruy Lopez');
  assert.match(first('gambito evans'), /Evans Gambit/);
  assert.equal(first('caro kann'), 'Caro-Kann Defense');
});

test('bando que juega cada apertura', () => {
  assert.equal(sideOf('Sicilian Defense: Najdorf Variation'), 'b');
  assert.equal(sideOf('Italian Game: Evans Gambit'), 'w');
  assert.equal(sideOf('Blumenfeld Countergambit'), 'b');
});

test('el libro guardado en JSON da lo mismo que el armado en el momento', () => {
  const back = bookFromJson(JSON.parse(JSON.stringify(bookToJson(book))));
  const { fen } = play('e4', 'e5', 'Nf3');
  assert.deepEqual(bookMoves(back, fen, names), bookMoves(book, fen, names));
  assert.equal(back.next.size, book.next.size);
});