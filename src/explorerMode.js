// Explorador de aperturas: juegas lo que quieras (con los dos colores) y en
// cada posición ves cómo se llama, qué dice la teoría, qué jugaron los maestros
// (base de lichess) y qué piensa Stockfish.
import { Chess } from 'chess.js';
import { loadOpeningData } from './openingData.js';
import { bookMoves, familyOf, followLine, trapsFor, trapSans, sideOf, START_FEN } from './openingBook.js';
import { nameEs } from './openingNames.js';
import { ABOUT } from './openingAbout.js';
import { EngineWorker } from './engine.js';
import { toWhite, formatScore, pvToSan, winPct } from './analysis.js';
import { evalWords } from './explain.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fmt = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));

const MASTERS = 'https://explorer.lichess.ovh/masters';

export function createExplorer(ctx, root) {
  const { setBoard, shapes, store, onPractice } = ctx;
  const st = {
    ucis: store.get('pp:ex:line', []),
    ply: 0,
    orientation: store.get('pp:ex:orient', 'white'),
    engineOn: store.get('pp:ex:engine', true),
    data: null,
    masters: new Map(), // fen -> { state: 'loading'|'ok'|'error', res, msg }
    eval: new Map(), // fen -> { lines, depth }
    hover: null,
  };
  st.ply = st.ucis.length;

  root.innerHTML = `
    <div id="ex-card" class="explain ex-card"></div>
    <div class="ex-nav">
      <button data-n="first" title="Al principio (Inicio)">⏮</button>
      <button data-n="prev" title="Atrás (←)">◀</button>
      <button data-n="next" title="Adelante (→)">▶</button>
      <button data-n="last" title="Al final (Fin)">⏭</button>
      <button data-n="flip" title="Girar el tablero">⇅</button>
      <button data-n="reset" class="ghost" title="Empezar de cero">Nueva</button>
    </div>
    <div id="ex-moves" class="ex-moves"></div>
    <div id="ex-engine" class="ex-engine"></div>
    <div id="ex-table" class="ex-table"></div>
    <div id="ex-extra"></div>`;
  const $r = (s) => root.querySelector(s);

  root.addEventListener('click', (e) => {
    const n = e.target.closest('[data-n]')?.dataset.n;
    if (n) return nav(n);
    const play = e.target.closest('[data-play]')?.dataset.play;
    if (play) return playUci(play);
    const goto = e.target.closest('[data-goto]')?.dataset.goto;
    if (goto != null) return go(+goto);
    const trap = e.target.closest('[data-trap]')?.dataset.trap;
    if (trap) return ctx.onTrap(trap);
    const x = e.target.closest('[data-x]')?.dataset.x;
    if (x === 'engine') {
      st.engineOn = !st.engineOn;
      store.set('pp:ex:engine', st.engineOn);
      if (!st.engineOn) stopEngine();
      refresh();
    } else if (x === 'practice') {
      const op = current().opening;
      if (op) onPractice(op.name, sideOf(op.name));
    } else if (x === 'retry-masters') {
      st.masters.delete(fen());
      refresh();
    }
  });
  root.addEventListener('mouseover', (e) => {
    const u = e.target.closest('[data-play]')?.dataset.play ?? null;
    if (u !== st.hover) {
      st.hover = u;
      drawShapes();
    }
  });
  root.addEventListener('mouseleave', () => {
    st.hover = null;
    drawShapes();
  });
  document.addEventListener('keydown', (e) => {
    if (!root.offsetParent || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? '')) return;
    const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last' }[e.key];
    if (k) {
      e.preventDefault();
      nav(k);
    }
  });

  /* ---------- estado de la línea ---------- */
  function fenAt(ply) {
    const c = new Chess(START_FEN);
    for (let i = 0; i < ply; i++) {
      const u = st.ucis[i];
      try {
        c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      } catch {
        st.ucis.length = i;
        break;
      }
    }
    return c.fen();
  }
  const fen = () => fenAt(st.ply);

  function sans(upto = st.ucis.length) {
    const c = new Chess(START_FEN);
    const out = [];
    for (let i = 0; i < upto; i++) {
      const u = st.ucis[i];
      try {
        out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san);
      } catch {
        break;
      }
    }
    return out;
  }

  /** Qué apertura es hasta la jugada actual y si se salió de la teoría. */
  function current() {
    if (!st.data) return { opening: null, leftAt: null, lastBookPly: 0 };
    return followLine(st.ucis.slice(0, st.ply), st.data.names);
  }

  function save() {
    store.set('pp:ex:line', st.ucis);
  }

  function nav(n) {
    if (n === 'first') go(0);
    else if (n === 'prev') go(st.ply - 1);
    else if (n === 'next') go(st.ply + 1);
    else if (n === 'last') go(st.ucis.length);
    else if (n === 'flip') {
      st.orientation = st.orientation === 'white' ? 'black' : 'white';
      store.set('pp:ex:orient', st.orientation);
      refresh();
    } else if (n === 'reset') {
      st.ucis = [];
      st.ply = 0;
      save();
      refresh();
    }
  }

  function go(ply) {
    ply = Math.max(0, Math.min(st.ucis.length, ply));
    if (ply === st.ply) return;
    st.ply = ply;
    refresh();
  }

  /** Juega una jugada en la posición actual (desde el tablero o la tabla). */
  function playUci(uci) {
    const c = new Chess(fen());
    let m;
    try {
      m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? 'q' });
    } catch {
      refresh();
      return;
    }
    if (st.ucis[st.ply] === m.lan) {
      st.ply++;
    } else {
      st.ucis = [...st.ucis.slice(0, st.ply), m.lan];
      st.ply = st.ucis.length;
      save();
    }
    refresh();
  }

  /* ---------- maestros (lichess) ---------- */
  let mastersTimer = null;
  /**
   * Pide a lichess qué jugaron los maestros en una posición. La actual se pide
   * con una pequeña espera (por si se avanza rápido con las flechas); otras
   * (la posición donde se salió de la teoría) se piden enseguida.
   */
  function wantMasters(f = fen()) {
    if (st.masters.has(f)) return;
    if (f !== fen()) {
      fetchMasters(f);
      return;
    }
    clearTimeout(mastersTimer);
    mastersTimer = setTimeout(() => fetchMasters(f), 280);
  }

  async function fetchMasters(f) {
    if (st.masters.has(f)) return;
    st.masters.set(f, { state: 'loading' });
    if (fen() === f) renderTable();
    try {
      const r = await fetch(`${MASTERS}?fen=${encodeURIComponent(f)}&moves=14&topGames=4`);
      if (r.status === 429) throw new Error('lichess pidió esperar un minuto');
      if (!r.ok) throw new Error(`lichess respondió ${r.status}`);
      st.masters.set(f, { state: 'ok', res: await r.json() });
    } catch (e) {
      st.masters.set(f, { state: 'error', msg: e.message });
    }
    if (fen() === f) {
      renderTable();
      renderExtra();
    }
    renderCard(); // el aviso de "fuera de la teoría" depende de esto
  }

  /* ---------- motor ---------- */
  let engine = null;
  let thinking = null; // fen que se está analizando
  function stopEngine() {
    engine?.terminate();
    engine = null;
    thinking = null;
  }
  async function think() {
    if (!st.engineOn || !root.offsetParent) return;
    const f = fen();
    if (st.eval.has(f) || thinking) return;
    if (new Chess(f).isGameOver()) return;
    engine ??= new EngineWorker();
    thinking = f;
    const w = engine;
    try {
      const res = await Promise.race([w.analyze(f, { depth: 18, movetime: 1500 }), w.failed]);
      st.eval.set(f, res);
    } catch {
      if (engine === w) stopEngine();
    }
    if (thinking === f) thinking = null;
    if (fen() === f) {
      renderEngine();
      drawShapes();
    } else think();
  }

  /* ---------- dibujo ---------- */
  function refresh() {
    const f = fen();
    const last = st.ply > 0 ? st.ucis[st.ply - 1] : null;
    setBoard(f, last, { orientation: st.orientation, movable: new Chess(f).isGameOver() ? null : 'both' });
    render();
    wantMasters();
    think();
  }

  function drawShapes() {
    const s = [];
    const ev = st.engineOn ? st.eval.get(fen()) : null;
    const best = ev?.lines?.[0]?.pv?.[0];
    if (best) s.push({ orig: best.slice(0, 2), dest: best.slice(2, 4), brush: 'green' });
    if (st.hover && st.hover !== best) s.push({ orig: st.hover.slice(0, 2), dest: st.hover.slice(2, 4), brush: 'hint' });
    shapes(s);
  }

  function render() {
    renderCard();
    renderMoves();
    renderEngine();
    renderTable();
    renderExtra();
    drawShapes();
    const atEnd = st.ply >= st.ucis.length;
    $r('[data-n=next]').disabled = atEnd;
    $r('[data-n=last]').disabled = atEnd;
    $r('[data-n=prev]').disabled = st.ply === 0;
    $r('[data-n=first]').disabled = st.ply === 0;
  }

  function renderCard() {
    const el = $r('#ex-card');
    if (!st.data) {
      el.innerHTML = '<p class="muted">Cargando las aperturas…</p>';
      return;
    }
    const cur = current();
    const s = sans(st.ply);
    const turn = new Chess(fen()).turn() === 'w' ? 'blancas' : 'negras';
    let html = '';
    if (!cur.opening) {
      html += `<div class="ex-head"><span><b>${st.ply === 0 ? 'Posición inicial' : 'Sin nombre conocido'}</b></span></div>`;
      html += st.ply === 0
        ? '<p>Mueve las piezas de cualquiera de los dos bandos. Te voy diciendo qué apertura es, qué dice la teoría, qué jugaron los maestros y qué piensa el motor.</p>'
        : '<p class="muted">Esta posición no aparece en el libro de aperturas.</p>';
    } else {
      const es = nameEs(cur.opening.name);
      html += `<p class="op-name ex-name"><span class="eco">${esc(cur.opening.eco)}</span> ${esc(es)}</p>`;
      if (es !== cur.opening.name) html += `<p class="muted small ex-en">${esc(cur.opening.name)}</p>`;
      if (cur.leftAt != null) {
        const n = cur.leftAt - 1;
        const num = `${Math.floor(n / 2) + 1}.${n % 2 ? '..' : ''}`;
        const theory = st.data ? bookMoves(st.data.book, fenAt(n), st.data.names).slice(0, 3) : [];
        // el libro de nombres no tiene todo: si los maestros la jugan seguido, es una jugada conocida
        const before = st.masters.get(fenAt(n));
        if (!before) wantMasters(fenAt(n));
        const mm = before?.state === 'ok' ? before.res.moves.find((x) => x.san === s[n]) : null;
        const games = mm ? mm.white + mm.draws + mm.black : 0;
        const totalBefore = before?.state === 'ok' ? before.res.white + before.res.draws + before.res.black : 0;
        if (games >= 20 || (games >= 5 && totalBefore && games / totalBefore >= 0.1)) {
          html += `<p class="ex-known"><b>${esc(num + ' ' + s[n])}</b> ya no tiene nombre en el libro de aperturas, pero es una jugada conocida: los maestros la jugaron en ${fmt(games)} partidas.</p>`;
        } else {
          html += `<p class="ex-out">Fuera de la teoría desde <b>${esc(num + ' ' + s[n])}</b>.`;
          if (theory.length) html += ` La teoría seguía con ${theory.map((t) => `<button class="link" data-goto-theory="${n}" data-t="${t.uci}">${esc(t.san)}</button>`).join(', ')}.`;
          html += '</p>';
        }
      } else if (bookMoves(st.data.book, fen(), st.data.names).length) {
        html += `<p class="ex-in">📖 Sigues en la teoría. Juegan las ${turn}.</p>`;
      } else {
        html += `<p class="ex-in">📖 Final de la línea conocida. Juegan las ${turn}.</p>`;
      }
    }
    const game = new Chess(fen());
    if (game.isCheckmate()) html += '<p class="pz-msg solved">Jaque mate.</p>';
    else if (game.isDraw()) html += '<p class="pz-msg failed">Tablas.</p>';
    if (cur.opening) html += '<div class="actions subtle"><button data-x="practice">🎯 Practicar esta apertura</button></div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-goto-theory]').forEach((b) => b.addEventListener('click', () => {
      st.ply = +b.dataset.gotoTheory;
      playUci(b.dataset.t);
    }));
  }

  function renderMoves() {
    const s = sans();
    if (!s.length) {
      $r('#ex-moves').innerHTML = '';
      return;
    }
    const book = st.data ? followLine(st.ucis, st.data.names) : null;
    const out = [];
    s.forEach((san, i) => {
      if (i % 2 === 0) out.push(`<span class="ln">${i / 2 + 1}.</span>`);
      const cls = [i + 1 === st.ply ? 'on' : '', book && (book.leftAt == null || i + 1 < book.leftAt) ? 'bk' : ''].join(' ');
      out.push(`<button class="mv ${cls}" data-goto="${i + 1}">${esc(san)}</button>`);
    });
    $r('#ex-moves').innerHTML = `<p class="line">${out.join(' ')}</p>`;
    $r('#ex-moves .on')?.scrollIntoView({ block: 'nearest' });
  }

  function renderEngine() {
    const el = $r('#ex-engine');
    const f = fen();
    const toggle = `<button data-x="engine" class="ghost small-btn">${st.engineOn ? 'Apagar motor' : 'Encender motor'}</button>`;
    if (!st.engineOn) {
      el.innerHTML = `<div class="ex-eval off"><span class="muted small">Motor apagado</span>${toggle}</div>`;
      return;
    }
    const game = new Chess(f);
    if (game.isGameOver()) {
      el.innerHTML = '';
      return;
    }
    const ev = st.eval.get(f);
    if (!ev?.lines?.length) {
      el.innerHTML = `<div class="ex-eval"><span class="muted small">Stockfish está pensando…</span>${toggle}</div>`;
      return;
    }
    const top = ev.lines[0];
    const w = toWhite(top.score, f);
    const pctWhite = top.score.mate != null || top.score.cp != null
      ? (f.split(' ')[1] === 'w' ? winPct(top.score) : 100 - winPct(top.score)) : 50;
    const pv = pvToSan(f, top.pv, 6);
    const side = (w.mate ?? w.cp) >= 0 ? 'w' : 'b';
    el.innerHTML = `<div class="ex-eval">
        <span class="eval-chip ${side}">${formatScore(w)}</span>
        <div class="ex-eval-main"><b>${esc(evalWords(w))}</b>
          <div class="ex-bar" title="Probabilidad de ganar de las blancas"><i style="width:${pctWhite.toFixed(1)}%"></i></div>
          <div class="line small">Mejor: ${pv.map((x) => esc(x)).join(' ')} <span class="muted">· prof. ${ev.depth}</span></div>
        </div>${toggle}</div>`;
  }

  function wdl(white, draws, black) {
    const t = white + draws + black || 1;
    const p = (x) => (x / t) * 100;
    const lbl = (x) => (p(x) >= 12 ? `${Math.round(p(x))}%` : '');
    return `<div class="wdl" title="Blancas ${Math.round(p(white))}% · tablas ${Math.round(p(draws))}% · negras ${Math.round(p(black))}%">`
      + `<i class="w" style="width:${p(white)}%">${lbl(white)}</i><i class="d" style="width:${p(draws)}%">${lbl(draws)}</i><i class="b" style="width:${p(black)}%">${lbl(black)}</i></div>`;
  }

  function renderTable() {
    const el = $r('#ex-table');
    if (!st.data) {
      el.innerHTML = '';
      return;
    }
    const f = fen();
    const theory = bookMoves(st.data.book, f, st.data.names);
    const ms = st.masters.get(f);
    const rows = new Map();
    if (ms?.state === 'ok') {
      for (const m of ms.res.moves) {
        // lichess anota el enroque como "rey come torre" (e1h1): se pasa a e1g1 desde el SAN
        let uci = m.uci;
        try {
          uci = new Chess(f).move(m.san).lan;
        } catch { /* se deja como viene */ }
        rows.set(uci, { uci, san: m.san, games: m.white + m.draws + m.black, m, name: m.opening?.name ?? null });
      }
    }
    for (const t of theory) {
      const r = rows.get(t.uci);
      if (r) {
        r.book = true;
        r.name ??= t.name;
      } else rows.set(t.uci, { uci: t.uci, san: t.san, games: 0, book: true, name: t.name });
    }
    const list = [...rows.values()];
    if (!list.length) {
      let msg = 'Nadie la jugó en la base de maestros y no hay teoría desde aquí. Desde aquí juegas por tu cuenta: el motor te dice qué conviene.';
      if (ms?.state === 'loading' || !ms) msg = 'Buscando qué jugaron los maestros…';
      if (ms?.state === 'error') msg = `No pude consultar la base de maestros (${esc(ms.msg)}). <button class="link" data-x="retry-masters">Reintentar</button>`;
      el.innerHTML = `<p class="muted small">${msg}</p>`;
      return;
    }
    // en cada fila se muestra solo lo que agrega el nombre respecto de la apertura actual
    const curName = current().opening?.name ?? '';
    const shortName = (n) => {
      if (!n) return '';
      if (n === curName) return '';
      if (curName && n.startsWith(`${curName}, `)) return nameEs(n).slice(nameEs(curName).length + 2);
      if (curName && n.startsWith(`${curName.split(':')[0]}:`)) return nameEs(n).split(': ').slice(1).join(': ');
      return nameEs(n);
    };
    const total = ms?.state === 'ok' ? ms.res.white + ms.res.draws + ms.res.black : 0;
    const head = ms?.state === 'ok'
      ? `<div class="ex-table-head"><span>Qué se juega aquí</span><span class="muted small">${fmt(total)} partidas de maestros</span></div>`
      : `<div class="ex-table-head"><span>Qué se juega aquí</span><span class="muted small">${ms?.state === 'error' ? `sin datos de maestros · <button class="link" data-x="retry-masters">reintentar</button>` : 'buscando partidas de maestros…'}</span></div>`;
    const body = list.map((r) => {
      const share = total && r.games ? `${Math.round((r.games / total) * 100)}%` : '';
      return `<button class="ex-row" data-play="${r.uci}">
        <b class="san">${esc(r.san)}</b>
        <span class="ex-row-mid">${shortName(r.name) ? `<span class="ex-op" title="${esc(nameEs(r.name))}">${esc(shortName(r.name))}</span>` : ''}${r.book ? '<span class="tag-book">teoría</span>' : ''}</span>
        <span class="ex-games">${r.games ? `${fmt(r.games)} <span class="muted">${share}</span>` : ''}</span>
        ${r.m ? wdl(r.m.white, r.m.draws, r.m.black) : '<div class="wdl empty"></div>'}
      </button>`;
    }).join('');
    el.innerHTML = head + `<div class="ex-rows">${body}</div>`;
  }

  function renderExtra() {
    const el = $r('#ex-extra');
    if (!st.data) {
      el.innerHTML = '';
      return;
    }
    let html = '';
    // trampas en el camino
    const played = sans(st.ply);
    const traps = trapsFor(played).slice(0, 2);
    for (const { trap, ahead } of traps) {
      const mine = trap.kind === 'set' ? 'una trampa para tender' : 'una trampa de la que defenderse';
      const rest = trapSans(trap).slice(played.length)
        .map((san, k) => {
          const i = played.length + k;
          const num = i % 2 === 0 ? `${i / 2 + 1}.` : k === 0 ? `${Math.floor(i / 2) + 1}...` : '';
          return `${num}${san}`;
        }).join(' ');
      html += `<div class="trap-note">🎣 <b>${esc(trap.name)}</b> <span class="muted small">· ${mine}</span>`
        + (ahead === 0
          ? '<p class="small">Llegaste al final de la trampa.</p>'
          : `<p class="small">Esta línea puede seguir así: <b class="line">${esc(rest)}</b></p>`)
        + `<p class="small muted">${esc(trap.explain)}</p>`
        + `<button class="link small" data-trap="${esc(trap.id)}">Practicar esta trampa →</button></div>`;
    }
    // de qué se trata la apertura (si es una de las 19 explicadas)
    const op = current().opening;
    const fam = familyOf(op?.name);
    const a = fam && ABOUT[fam.id];
    if (a) {
      html += `<details class="op-about"><summary>¿De qué se trata la ${esc(fam.name)}?</summary>`
        + `<p>${esc(fam.desc)}</p>`
        + `<p><b>La idea:</b> ${esc(a.idea)}</p>`
        + `<p><b>Planes típicos:</b></p><ul>${a.plans.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
        + `<p><b>Ojo con:</b> ${esc(a.watch)}</p></details>`;
    }
    // partidas de maestros famosas en esta posición
    const ms = st.masters.get(fen());
    const games = ms?.state === 'ok' ? ms.res.topGames ?? [] : [];
    if (games.length) {
      html += `<details class="op-about"><summary>Partidas de maestros desde aquí</summary><ul class="ex-games-list">${games.map((g) => {
        const res = g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½';
        return `<li><a href="https://lichess.org/${esc(g.id)}" target="_blank" rel="noopener">${esc(g.white.name)} (${g.white.rating}) – ${esc(g.black.name)} (${g.black.rating})</a> <b>${res}</b> <span class="muted">${esc(g.year ?? '')} · ${esc(g.uci ? sanFromUci(g.uci) : '')}</span></li>`;
      }).join('')}</ul></details>`;
    }
    el.innerHTML = html;
  }

  function sanFromUci(u) {
    try {
      return new Chess(fen()).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
    } catch {
      return '';
    }
  }

  return {
    async show() {
      if (!st.data) {
        refresh();
        try {
          st.data = await loadOpeningData();
        } catch {
          $r('#ex-card').innerHTML = '<p class="pz-msg wrong">No pude cargar las aperturas. Recarga la página.</p>';
          return;
        }
      }
      refresh();
    },
    hide() {
      stopEngine();
    },
    onMove(orig, dest) {
      playUci(orig + dest);
    },
    /** Abre el explorador con una línea (ucis) parado en `ply`. */
    load(ucis, ply = ucis.length, orientation = null) {
      st.ucis = [...ucis];
      st.ply = Math.max(0, Math.min(ply, ucis.length));
      if (orientation) st.orientation = orientation;
      save();
    },
  };
}
