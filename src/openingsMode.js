// Modo "Aperturas" de la pestaña de ejercicios: explorar, aprender, practicar y trampas.
import { Chess } from 'chess.js';
import { FAMILIES, buildTree, OpeningDrill } from './openingDrill.js';
import { ABOUT } from './openingAbout.js';
import { createTraps } from './trapsMode.js';
import { createExplorer } from './explorerMode.js';
import { loadOpeningData } from './openingData.js';
import { bookMoves, familyOf, searchOpenings, sideOf } from './openingBook.js';
import { nameEs, searchKey, fold } from './openingNames.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const epd = (fen) => fen.split(' ').slice(0, 4).join(' ');
const MODES = ['explore', 'learn', 'practice', 'traps'];

export function createOpenings(ctx) {
  const { setBoard, shapes, store, $, sfx } = ctx;
  const traps = createTraps(ctx, $('#op-traps'));
  const st = {
    family: store.get('pp:op:family', 'italiana'),
    custom: store.get('pp:op:custom', null), // { name, side } para cualquier apertura del libro
    mode: MODES.includes(store.get('pp:op:mode', 'explore')) ? store.get('pp:op:mode', 'explore') : 'explore',
    stats: store.get('pp:op:stats', {}),
    data: null,
    drill: null,
    chess: null,
    last: null,
    msg: '',
    msgKind: '',
    posName: '',
    busy: false,
  };
  const explorer = createExplorer({
    ...ctx,
    onPractice(name, side) {
      pickCustom(name, side);
      setMode('learn');
    },
    onTrap(id) {
      setMode('traps');
      traps.openTrap(id);
    },
  }, $('#op-explore'));

  /** La apertura elegida: una de las 19 explicadas o cualquiera del libro. */
  function fam() {
    if (st.family === 'custom' && st.custom) {
      const { name, side } = st.custom;
      const base = familyOf(name);
      return {
        id: `x:${name}`, name: nameEs(name), side, match: [name], custom: true, en: name,
        desc: base ? `Es una línea de la ${base.name}. ${base.desc}` : '', about: base?.id,
      };
    }
    const f = FAMILIES.find((x) => x.id === st.family) ?? FAMILIES[0];
    return { ...f, about: f.id };
  }
  const sideName = (s) => (s === 'w' ? 'blancas' : 'negras');

  // selector de aperturas
  const group = (side, label) => `<optgroup label="${label}">${FAMILIES.filter((f) => f.side === side).map((f) => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</optgroup>`;
  function fillSelect() {
    const custom = st.custom ? `<optgroup label="Elegida en el buscador"><option value="custom">${esc(nameEs(st.custom.name))}</option></optgroup>` : '';
    $('#op-family').innerHTML = custom + group('w', 'Con blancas') + group('b', 'Con negras');
    $('#op-family').value = st.family === 'custom' && !st.custom ? 'italiana' : st.family;
  }
  fillSelect();
  $('#op-family').addEventListener('change', (e) => {
    st.family = e.target.value;
    store.set('pp:op:family', st.family);
    start();
  });

  // buscador de cualquier apertura
  const search = $('#op-search');
  const results = $('#op-results');
  search.addEventListener('input', async () => {
    const q = fold(search.value.trim());
    if (q.length < 2) {
      results.hidden = true;
      return;
    }
    const data = await loadOpeningData().catch(() => null);
    if (!data) return;
    const hits = searchOpenings(data.index, q, searchKey, 10);
    results.innerHTML = hits.length
      ? hits.map((o) => `<button type="button" data-name="${esc(o.name)}"><b>${esc(nameEs(o.name))}</b><span class="muted small">${esc(o.eco)} · ${esc(o.name)}</span></button>`).join('')
      : '<p class="muted small">No encontré ninguna apertura con ese nombre.</p>';
    results.hidden = false;
  });
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') results.querySelector('button')?.click();
    if (e.key === 'Escape') results.hidden = true;
  });
  results.addEventListener('click', (e) => {
    const b = e.target.closest('[data-name]');
    if (!b) return;
    search.value = '';
    results.hidden = true;
    pickCustom(b.dataset.name, sideOf(b.dataset.name));
    start();
  });

  function pickCustom(name, side) {
    st.custom = { name, side };
    st.family = 'custom';
    store.set('pp:op:custom', st.custom);
    store.set('pp:op:family', 'custom');
    fillSelect();
  }

  function setMode(mode) {
    const was = st.mode;
    st.mode = mode;
    store.set('pp:op:mode', st.mode);
    if (layout()) return;
    if ((was === 'traps' || was === 'explore') && st.drill && !st.drill.finished && st.drill.tree.familyId === fam().id) {
      draw(st.drill.myTurn);
      render();
    } else start();
  }
  document.querySelectorAll('.op-mode button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.m)));

  /** Muestra la sección que toca. Devuelve true si no es el entrenador (trampas o explorador). */
  function layout() {
    const t = st.mode === 'traps';
    const x = st.mode === 'explore';
    $('#op-traps').hidden = !t;
    $('#op-explore').hidden = !x;
    $('#op-drill').hidden = t || x;
    document.querySelectorAll('.op-mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === st.mode));
    if (!x) explorer.hide();
    if (t) traps.show();
    if (x) explorer.show();
    return t || x;
  }
  $('#op-actions').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.a === 'again') start();
    else if (b.dataset.a === 'hint') showHint(true);
    else if (b.dataset.a === 'explore') {
      explorer.load(st.drill.moves, st.drill.moves.length, fam().side === 'w' ? 'white' : 'black');
      setMode('explore');
    }
  });
  $('#op-card').addEventListener('click', (e) => {
    if (e.target.closest('[data-a=side]')) {
      st.custom.side = st.custom.side === 'w' ? 'b' : 'w';
      store.set('pp:op:custom', st.custom);
      start();
    }
  });

  function sanOf(uci, fen) {
    try {
      return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
    } catch {
      return uci;
    }
  }

  function updateName() {
    const hit = st.data?.names[epd(st.chess.fen())];
    if (hit) st.posName = hit[1];
  }

  function draw(interactive) {
    if (st.mode === 'traps' || st.mode === 'explore') return;
    setBoard(st.chess.fen(), st.last, {
      orientation: fam().side === 'w' ? 'white' : 'black',
      movable: interactive ? (fam().side === 'w' ? 'white' : 'black') : null,
    });
    if (interactive && st.mode === 'learn') showHint(false);
  }

  function showHint(full) {
    const exp = st.drill?.expected;
    if (!exp || !st.drill.myTurn) return;
    const others = alternatives().map((u) => ({ orig: u.slice(0, 2), dest: u.slice(2, 4), brush: 'paleBlue' }));
    shapes([...(full ? [] : others), { orig: exp.slice(0, 2), dest: exp.slice(2, 4), brush: 'hint' }]);
    if (full && st.mode === 'practice') {
      st.msg = `Aquí se juega <b>${esc(sanOf(exp, st.chess.fen()))}</b>.`;
      st.msgKind = '';
      render();
    }
  }

  /** Otras jugadas que también son teoría en esta posición (las más jugadas primero). */
  function alternatives() {
    const exp = st.drill?.expected;
    return [...(st.drill?.node.children ?? [])]
      .filter(([u]) => u !== exp)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 3)
      .map(([u]) => u);
  }

  async function start() {
    st.busy = true;
    st.msg = '';
    st.posName = '';
    render();
    try {
      st.data = await loadOpeningData();
    } catch (e) {
      st.msg = `No pude cargar las aperturas (${esc(e.message)}).`;
      st.msgKind = 'wrong';
      st.busy = false;
      render();
      return;
    }
    const f = fam();
    const tree = buildTree(st.data.lines, f);
    tree.familyId = f.id;
    st.drill = new OpeningDrill(tree, f.side);
    st.chess = new Chess();
    st.last = null;
    st.busy = false;
    if (!tree.children.size) {
      st.msg = 'No encontré líneas para esta apertura.';
      st.msgKind = 'wrong';
      render();
      return;
    }
    draw(false);
    if (!st.drill.myTurn) await opponent();
    else {
      draw(true);
      render();
    }
  }

  async function opponent() {
    await sleep(450);
    const uci = st.drill.reply();
    if (!uci) return finish();
    const m = st.chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    st.last = m.lan;
    updateName();
    // si la apertura arranca con varias jugadas del rival seguidas, se juegan solas
    while (!st.drill.finished && !st.drill.myTurn) {
      await sleep(350);
      const u = st.drill.reply();
      const mm = st.chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      st.last = mm.lan;
      updateName();
    }
    if (st.drill.finished) return finish();
    draw(true);
    render();
  }

  function finish() {
    const key = fam().id;
    const s = (st.stats[key] ??= { done: 0, perfect: 0 });
    s.done++;
    if (st.drill.errors === 0) s.perfect++;
    store.set('pp:op:stats', st.stats);
    draw(false);
    st.msg = st.drill.errors === 0
      ? '¡Línea completa y sin errores! 🎉'
      : `Línea completa, con ${st.drill.errors} ${st.drill.errors === 1 ? 'error' : 'errores'}.`;
    st.msgKind = 'solved';
    setTimeout(sfx.good, 150);
    render();
  }

  /** Explica una jugada que no es de la apertura elegida. */
  function wrongMessage(m, before) {
    const f = fam();
    let txt = `<b>${esc(m.san)}</b> no es parte de la ${esc(f.name)}.`;
    const other = st.data ? bookMoves(st.data.book, before, st.data.names).find((x) => x.uci === m.lan) : null;
    if (other?.name) txt = `<b>${esc(m.san)}</b> es teoría, pero te lleva a otra cosa: <b>${esc(nameEs(other.name))}</b>.`;
    else if (other) txt = `<b>${esc(m.san)}</b> es teoría, pero de otra línea.`;
    return `${txt} Prueba otra vez${st.mode === 'practice' ? ' (toca «Pista» si no te acuerdas)' : ''}.`;
  }

  async function onMove(orig, dest) {
    if (st.mode === 'traps') return traps.onMove(orig, dest);
    if (st.mode === 'explore') return explorer.onMove(orig, dest);
    if (!st.drill || st.busy || !st.drill.myTurn) return;
    const before = st.chess.fen();
    let m;
    try {
      m = new Chess(before).move({ from: orig, to: dest, promotion: 'q' });
    } catch {
      draw(true);
      return;
    }
    if (!st.drill.play(m.lan)) {
      st.msg = wrongMessage(m, before);
      st.msgKind = 'wrong';
      sfx.error();
      render();
      await sleep(400);
      draw(true);
      return;
    }
    st.chess.move(m.san);
    st.last = m.lan;
    updateName();
    st.msg = `<b>${esc(m.san)}</b> ✓`;
    st.msgKind = 'ok';
    if (st.drill.finished) return finish();
    draw(false);
    render();
    st.busy = true;
    await opponent();
    st.busy = false;
  }

  function moveList() {
    const c = new Chess();
    const out = [];
    st.drill.moves.forEach((u, i) => {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      if (i % 2 === 0) out.push(`<span class="ln">${i / 2 + 1}.</span>`);
      out.push(`<span class="lv">${esc(m.san)}</span>`);
    });
    return out.join(' ');
  }

  function render() {
    document.querySelectorAll('.op-mode button').forEach((b) => b.classList.toggle('on', b.dataset.m === st.mode));
    const f = fam();
    const s = st.stats[f.id];
    let html = `<div class="pz-head"><span class="pz-turn ${f.side}"></span><div><b>${esc(f.name)}</b><div class="muted small">Juegas con ${sideName(f.side)} · ${st.mode === 'learn' ? 'la flecha te muestra la jugada' : 'de memoria'}`
      + `${f.custom ? ` · <button class="link" data-a="side">jugar con ${sideName(f.side === 'w' ? 'b' : 'w')}</button>` : ''}</div></div></div>`;
    if (f.custom && f.en !== f.name) html += `<p class="muted small">${esc(f.en)}</p>`;
    if (f.desc) html += `<p class="small">${esc(f.desc)}</p>`;
    const a = ABOUT[f.about];
    if (a) {
      html += `<details class="op-about"${(st.drill?.moves.length ?? 0) > 1 ? '' : ' open'}><summary>¿De qué se trata?</summary>`
        + `<p><b>La idea:</b> ${esc(a.idea)}</p>`
        + `<p><b>Planes típicos:</b></p><ul>${a.plans.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
        + `<p><b>Ojo con:</b> ${esc(a.watch)}</p>`
        + `<p class="muted"><b>Para quién:</b> ${esc(a.who)}</p></details>`;
    }
    if (st.busy && !st.drill) html += '<p class="muted">Cargando aperturas…</p>';
    if (st.drill) {
      if (st.posName) html += `<p class="op-name" title="${esc(st.posName)}">📖 ${esc(nameEs(st.posName))}</p>`;
      if (st.drill.moves.length) html += `<p class="line">${moveList()}</p>`;
    }
    if (st.msg) html += `<p class="pz-msg ${st.msgKind}">${st.msg}</p>`;
    if (st.drill?.myTurn && !st.drill.finished && st.mode === 'learn') {
      const fen = st.chess.fen();
      const alts = alternatives().map((u) => `<b>${esc(sanOf(u, fen))}</b>`);
      html += `<p>Juega <b>${esc(sanOf(st.drill.expected, fen))}</b> (flecha azul)${alts.length ? `. También son teoría: ${alts.join(', ')} (flechas claras)` : ''}.</p>`;
    }
    if (s) html += `<p class="muted small">Líneas completadas: ${s.done} · sin errores: ${s.perfect}</p>`;
    $('#op-card').innerHTML = html;
    const done = st.drill?.finished;
    const exploreBtn = st.drill?.moves.length ? '<button data-a="explore" class="ghost">🔎 Ver en el explorador</button>' : '';
    $('#op-actions').innerHTML = done
      ? `<button data-a="again" class="primary">Otra línea →</button>${exploreBtn}`
      : `${st.mode === 'practice' ? '<button data-a="hint">Pista</button>' : ''}<button data-a="again" class="ghost">Reiniciar</button>${exploreBtn}`;
  }

  return {
    onMove,
    show() {
      if (layout()) return;
      if (!st.drill) start();
      else {
        draw(st.drill.myTurn && !st.drill.finished);
        render();
      }
    },
    hide() {
      explorer.hide();
    },
    /** Abre el explorador con una línea concreta (por ejemplo, la partida analizada). */
    explore(ucis, ply, orientation) {
      explorer.load(ucis, ply, orientation);
      st.mode = 'explore';
      store.set('pp:op:mode', 'explore');
    },
  };
}
