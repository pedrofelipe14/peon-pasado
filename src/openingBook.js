// Libro de aperturas completo (las ~3900 líneas de lichess-org/chess-openings),
// indexado por posición para que funcione aunque se llegue por transposición.
// Lógica pura: no toca el DOM, se prueba en test/openingBook.test.mjs.
import { Chess } from 'chess.js';
import { TRAPS, step } from './traps.js';
import { FAMILIES, matchesFamily } from './openingDrill.js';

export const epd = (fen) => fen.split(' ').slice(0, 4).join(' ');
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/**
 * lines: [[eco, name, "e2e4 e7e5 ..."]] ->
 * { next: Map(epd -> Map(uci -> cantidad de líneas)), lines }
 */
export function buildBook(lines) {
  const next = new Map();
  for (const [, , moves] of lines) {
    const c = new Chess();
    for (const uci of moves.split(' ')) {
      const key = epd(c.fen());
      let m;
      try {
        m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      } catch {
        break;
      }
      if (!next.has(key)) next.set(key, new Map());
      const map = next.get(key);
      map.set(m.lan, (map.get(m.lan) ?? 0) + 1);
    }
  }
  return { next, lines };
}

/** Libro -> objeto chico para guardar en JSON: { epd: "e2e4:120,d2d4:98" } */
export function bookToJson(book) {
  const out = {};
  for (const [key, map] of book.next) out[key] = [...map].map(([u, n]) => `${u}:${n}`).join(',');
  return out;
}

export function bookFromJson(obj, lines = []) {
  const next = new Map();
  for (const key in obj) {
    next.set(key, new Map(obj[key].split(',').map((s) => {
      const [u, n] = s.split(':');
      return [u, +n];
    })));
  }
  return { next, lines };
}

/**
 * Jugadas de teoría desde una posición, las más jugadas primero.
 * names: el mapa de openings.json (epd -> [eco, nombre, esFinal]).
 */
export function bookMoves(book, fen, names = {}) {
  const map = book.next.get(epd(fen));
  if (!map) return [];
  const out = [];
  for (const [uci, count] of map) {
    const c = new Chess(fen);
    let m;
    try {
      m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch {
      continue;
    }
    const hit = names[epd(c.fen())];
    out.push({ uci, san: m.san, count, eco: hit?.[0] ?? null, name: hit?.[1] ?? null });
  }
  return out.sort((a, b) => b.count - a.count);
}

/** ¿La posición está en el libro (tiene nombre o continuaciones conocidas)? */
export function inBook(book, fen, names = {}) {
  return book.next.has(epd(fen)) || !!names[epd(fen)];
}

/**
 * Recorre una partida (ucis) y dice hasta dónde fue teoría y qué apertura es.
 * Devuelve { opening: {eco, name, ply} | null, lastBookPly, leftAt: ply | null }
 */
export function followLine(ucis, names = {}, startFen = START_FEN) {
  const c = new Chess(startFen);
  let opening = null;
  let lastBookPly = 0;
  let leftAt = null;
  for (let i = 0; i < ucis.length; i++) {
    const u = ucis[i];
    try {
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    } catch {
      break;
    }
    const hit = names[epd(c.fen())];
    if (hit) {
      if (leftAt == null) {
        lastBookPly = i + 1;
        if (hit[2] || !opening) opening = { eco: hit[0], name: hit[1], ply: i + 1 };
      }
    } else if (leftAt == null) {
      leftAt = i + 1;
    }
  }
  return { opening, lastBookPly, leftAt };
}

/** La familia curada (con explicación) a la que pertenece un nombre, si hay. */
export function familyOf(name) {
  if (!name) return null;
  return FAMILIES.find((f) => matchesFamily(f, name)) ?? null;
}

/** SANs de la línea principal de una trampa. */
export function trapSans(trap) {
  return trap.moves.map((m) => step(m).s);
}

/**
 * Trampas relacionadas con lo jugado (sans). Se avisa cuando la partida va
 * camino a una trampa (lo jugado es el comienzo de la trampa, ≥ 2 jugadas)
 * o cuando ya se cayó en ella.
 * Devuelve [{ trap, ahead: jugadas que faltan, next: SAN que sigue }]
 */
export function trapsFor(sans) {
  if (sans.length < 2) return [];
  const out = [];
  const seen = new Set();
  for (const trap of TRAPS) {
    const line = trapSans(trap);
    const n = Math.min(line.length, sans.length);
    let same = true;
    for (let i = 0; i < n; i++) {
      if (line[i] !== sans[i]) {
        same = false;
        break;
      }
    }
    if (!same) continue;
    const key = trap.name;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ trap, ahead: Math.max(0, line.length - sans.length), next: line[sans.length] ?? null });
  }
  // primero las que están más cerca
  return out.sort((a, b) => a.ahead - b.ahead);
}

/** Lista de nombres distintos (con su primera línea) para el buscador. */
export function openingIndex(lines) {
  const map = new Map();
  for (const [eco, name, moves] of lines) {
    const prev = map.get(name);
    const plies = moves.split(' ').length;
    if (!prev || prev.plies > plies) map.set(name, { eco, name, moves, plies });
  }
  return [...map.values()];
}

/**
 * Busca aperturas. key(name) devuelve el texto en el que se busca (ya
 * normalizado); query también tiene que venir normalizada.
 */
export function searchOpenings(index, query, key, limit = 12) {
  const words = query.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const hits = [];
  for (const o of index) {
    const k = key(o.name);
    if (!words.every((w) => k.includes(w))) continue;
    // mejor: nombres cortos (familias) y que empiecen con lo buscado
    const score = (k.startsWith(words[0]) ? 0 : 1000) + o.name.length + o.plies * 2;
    hits.push([score, o]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map((h) => h[1]);
}

/** Bando que "juega" una apertura según su nombre (Defensa/Contragambito -> negras). */
export function sideOf(name) {
  const fam = name.split(':')[0];
  return /(Defen[cs]e|Countergambit)/.test(fam) ? 'b' : 'w';
}
