// Traduce al castellano los nombres de apertura de lichess-org/chess-openings
// ("Sicilian Defense: Najdorf Variation" -> "Defensa Siciliana: Variante Najdorf").
// Las familias conocidas van con su nombre habitual en castellano; el resto se
// arma con reglas simples, y los apellidos quedan como están.

const FAMILY = {
  'Sicilian Defense': 'Defensa Siciliana',
  'Ruy Lopez': 'Apertura Española (Ruy López)',
  'French Defense': 'Defensa Francesa',
  "Queen's Gambit Declined": 'Gambito de dama rehusado',
  "Queen's Gambit Accepted": 'Gambito de dama aceptado',
  "Queen's Gambit": 'Gambito de dama',
  'Italian Game': 'Apertura Italiana',
  'English Opening': 'Apertura Inglesa',
  "King's Gambit Accepted": 'Gambito de rey aceptado',
  "King's Gambit Declined": 'Gambito de rey rehusado',
  "King's Gambit": 'Gambito de rey',
  "King's Indian Defense": 'Defensa India de rey',
  "King's Indian Attack": 'Ataque Indio de rey',
  'Caro-Kann Defense': 'Defensa Caro-Kann',
  'Nimzo-Indian Defense': 'Defensa Nimzo-india',
  "Queen's Pawn Game": 'Apertura de peón de dama',
  'Semi-Slav Defense': 'Defensa Semieslava',
  'Semi-Slav Defense Accepted': 'Defensa Semieslava aceptada',
  'Dutch Defense': 'Defensa Holandesa',
  'Benoni Defense': 'Defensa Benoni',
  'Grünfeld Defense': 'Defensa Grünfeld',
  'Neo-Grünfeld Defense': 'Defensa Neo-Grünfeld',
  "Queen's Indian Defense": 'Defensa India de dama',
  'Pseudo Queen\'s Indian Defense': 'Defensa Pseudo India de dama',
  "Queen's Indian Accelerated": 'India de dama acelerada',
  'Alekhine Defense': 'Defensa Alekhine',
  'Indian Defense': 'Defensa India',
  'Old Indian Defense': 'Defensa India antigua',
  'East Indian Defense': 'Defensa India del este',
  'Bogo-Indian Defense': 'Defensa Bogo-india',
  'Scotch Game': 'Apertura Escocesa',
  'Slav Defense': 'Defensa Eslava',
  'Slav Indian': 'India eslava',
  "Petrov's Defense": 'Defensa Petrov',
  'Four Knights Game': 'Partida de los cuatro caballos',
  'Three Knights Opening': 'Apertura de los tres caballos',
  'Zukertort Opening': 'Apertura Zukertort',
  'Scandinavian Defense': 'Defensa Escandinava',
  'Philidor Defense': 'Defensa Philidor',
  'Réti Opening': 'Apertura Réti',
  'Nimzowitsch Defense': 'Defensa Nimzowitsch',
  "Bishop's Opening": 'Apertura de alfil',
  'Vienna Game': 'Partida Vienesa',
  'Vienna Gambit': 'Gambito Vienés',
  'Modern Defense': 'Defensa Moderna',
  "King's Pawn Game": 'Apertura de peón de rey',
  "King's Pawn Opening": 'Apertura de peón de rey',
  "King's Knight Opening": 'Apertura del caballo de rey',
  'Catalan Opening': 'Apertura Catalana',
  'Bird Opening': 'Apertura Bird',
  'Pirc Defense': 'Defensa Pirc',
  'Tarrasch Defense': 'Defensa Tarrasch',
  'Polish Opening': 'Apertura Polaca',
  'Polish Defense': 'Defensa Polaca',
  'Center Game': 'Partida del centro',
  'Center Game Accepted': 'Partida del centro aceptada',
  'Latvian Gambit': 'Gambito Letón',
  'Latvian Gambit Accepted': 'Gambito Letón aceptado',
  'Ponziani Opening': 'Apertura Ponziani',
  'Danish Gambit': 'Gambito Danés',
  'Danish Gambit Accepted': 'Gambito Danés aceptado',
  'Danish Gambit Declined': 'Gambito Danés rehusado',
  'Englund Gambit': 'Gambito Englund',
  'Englund Gambit Declined': 'Gambito Englund rehusado',
  'Elephant Gambit': 'Gambito Elefante',
  'Hungarian Opening': 'Apertura Húngara',
  'Portuguese Opening': 'Apertura Portuguesa',
  'English Defense': 'Defensa Inglesa',
  'Mexican Defense': 'Defensa Mexicana',
  'Australian Defense': 'Defensa Australiana',
  'Czech Defense': 'Defensa Checa',
  'Basque Opening': 'Apertura Vasca',
  'Montevideo Defense': 'Defensa Montevideo',
  'Valencia Opening': 'Apertura Valencia',
  'Saragossa Opening': 'Apertura Zaragoza',
  'Hippopotamus Defense': 'Defensa Hipopótamo',
  'Kangaroo Defense': 'Defensa Canguro',
  'Lion Defense': 'Defensa León',
  'Rat Defense': 'Defensa Rata',
  'Vulture Defense': 'Defensa Buitre',
  'Lemming Defense': 'Defensa Lemming',
  'Pterodactyl Defense': 'Defensa Pterodáctilo',
  'Owen Defense': 'Defensa Owen',
  'London System': 'Sistema Londres',
  'Colle System': 'Sistema Colle',
  'Torre Attack': 'Ataque Torre',
  'Trompowsky Attack': 'Ataque Trompowsky',
  'Richter-Veresov Attack': 'Ataque Richter-Veresov',
  'Nimzo-Larsen Attack': 'Ataque Nimzo-Larsen',
  'Benko Gambit': 'Gambito Benko',
  'Benko Gambit Accepted': 'Gambito Benko aceptado',
  'Benko Gambit Declined': 'Gambito Benko rehusado',
  'Blackmar-Diemer Gambit': 'Gambito Blackmar-Diemer',
  'Blackmar-Diemer Gambit Accepted': 'Gambito Blackmar-Diemer aceptado',
  'Blackmar-Diemer Gambit Declined': 'Gambito Blackmar-Diemer rehusado',
  'Blumenfeld Countergambit': 'Contragambito Blumenfeld',
  'Blumenfeld Countergambit Accepted': 'Contragambito Blumenfeld aceptado',
  'English Orangutan': 'Orangután inglés',
  'Grob Opening': 'Apertura Grob',
  'Bongcloud Attack': 'Ataque Bongcloud',
  'Creepy Crawly Formation': 'Formación Creepy Crawly',
  'Global Opening': 'Apertura Global',
};

// Partes de las variantes. Se aplican en orden (las frases largas primero).
const PHRASES = [
  ['Main Line', 'línea principal'],
  ['Exchange Variation', 'Variante del cambio'],
  ['Advance Variation', 'Variante del avance'],
  ['Classical Variation', 'Variante clásica'],
  ['Modern Variation', 'Variante moderna'],
  ['Closed Variation', 'Variante cerrada'],
  ['Open Variation', 'Variante abierta'],
  ['Fianchetto Variation', 'Variante del fianchetto'],
  ['Normal Variation', 'Variante normal'],
  ['Symmetrical Variation', 'Variante simétrica'],
  ['Accelerated Dragon', 'Dragón acelerado'],
  ['Dragon Variation', 'Variante del Dragón'],
  ['Two Knights Defense', 'Defensa de los dos caballos'],
  ['Two Knights Variation', 'Variante de los dos caballos'],
  ['Two Knights Attack', 'Ataque de los dos caballos'],
  ['Four Knights Variation', 'Variante de los cuatro caballos'],
  ['Three Knights Variation', 'Variante de los tres caballos'],
  ['Four Pawns Attack', 'Ataque de los cuatro peones'],
  ['Three Pawns Attack', 'Ataque de los tres peones'],
  ['Two Pawns Attack', 'Ataque de los dos peones'],
  ['Berlin Defense', 'Defensa Berlinesa'],
  ['Marshall Attack', 'Ataque Marshall'],
  ['Evans Gambit', 'Gambito Evans'],
  ['Giuoco Piano', 'Giuoco Piano'],
  ['Giuoco Pianissimo', 'Giuoco Pianissimo'],
  ['Smith-Morra Gambit', 'Gambito Smith-Morra'],
  ['Fried Liver Attack', 'Ataque Fegatello (hígado frito)'],
  ['Panov Attack', 'Ataque Panov'],
  ['Orthodox Defense', 'Defensa ortodoxa'],
  ['English Attack', 'Ataque inglés'],
  ['Yugoslav Attack', 'Ataque yugoslavo'],
  ['Scheveningen Variation', 'Variante Scheveningen'],
  ['Poisoned Pawn', 'del peón envenenado'],
  ['Rare Defenses', 'defensas raras'],
  ['Defensive System', 'sistema defensivo'],
  ["King's English", 'inglesa de rey'],
  ['Reversed', 'invertida'],
  ['Accepted', 'aceptado'],
  ['Declined', 'rehusado'],
];

// sufijos: se traduce lo de adelante y se agrega el adjetivo
const SUFFIXES = [
  [/^(.+) Accepted$/, ' aceptado'],
  [/^(.+) Declined$/, ' rehusado'],
  [/^(.+) Deferred$/, ' diferida'],
  [/^(.+) Refused$/, ' rehusado'],
];

const PATTERNS = [
  [/^(.+) Counterattack$/, 'Contraataque $1'],
  [/^(.+) Countergambit$/, 'Contragambito $1'],
  [/^(.+) Gambit$/, 'Gambito $1'],
  [/^(.+) Defense$/, 'Defensa $1'],
  [/^(.+) Defence$/, 'Defensa $1'],
  [/^(.+) Opening$/, 'Apertura $1'],
  [/^(.+) Attack$/, 'Ataque $1'],
  [/^(.+) Variation$/, 'Variante $1'],
  [/^(.+) Game$/, 'Partida $1'],
  [/^(.+) System$/, 'Sistema $1'],
  [/^(.+) Formation$/, 'Formación $1'],
  [/^(.+) Line$/, 'Línea $1'],
  [/^(.+) Trap$/, 'Trampa $1'],
];

const WORDS = {
  "Queen's": 'de dama', "King's": 'de rey', "Bishop's": 'de alfil', Knights: 'caballos', Knight: 'caballo',
  Classical: 'clásica', Modern: 'moderna', Closed: 'cerrada', Open: 'abierta', Normal: 'normal',
  Symmetrical: 'simétrica', Accelerated: 'acelerado', Dragon: 'Dragón', Spanish: 'española', English: 'inglesa',
  Scotch: 'escocesa', Italian: 'italiana', French: 'francesa', Dutch: 'holandesa', Indian: 'india',
  Hungarian: 'húngara', Polish: 'polaca', Russian: 'rusa', Swiss: 'suiza', Austrian: 'austríaca', Czech: 'checa',
  Two: 'dos', Three: 'tres', Four: 'cuatro', Five: 'cinco', Pawn: 'peón', Pawns: 'peones', Exchange: 'del cambio',
  Advance: 'del avance', Main: 'principal', with: 'con', Old: 'antigua', New: 'nueva', Countergambit: 'contragambito',
  Gambit: 'gambito', Defense: 'defensa', Attack: 'ataque', Variation: 'variante', Line: 'línea', System: 'sistema',
  and: 'y', Scandinavian: 'escandinava', Bavarian: 'bávaro', Endgame: 'del final', Central: 'central', Center: 'del centro',
  Wing: 'del flanco', Hedgehog: 'erizo', Hyperaccelerated: 'hiperacelerado', Mainline: 'línea principal', Improved: 'mejorada',
  Positional: 'posicional', Quiet: 'tranquila', Sharp: 'aguda', Long: 'larga', Short: 'corta', Little: 'pequeña',
};

const cache = new Map();
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function part(s) {
  s = s.trim();
  if (FAMILY[s]) return FAMILY[s];
  if (s.startsWith('with ')) return `con ${part(s.slice(5))}`;
  for (const [re, adj] of SUFFIXES) {
    const m = s.match(re);
    if (m) return part(m[1]) + adj;
  }
  for (const [en, es] of PHRASES) {
    if (s === en) return es[0].toUpperCase() + es.slice(1);
  }
  for (const [re, to] of PATTERNS) {
    const m = s.match(re);
    if (m) {
      const inner = phrases(m[1]);
      return to.replace('$1', inner);
    }
  }
  return phrases(s);
}

function phrases(s) {
  for (const [en, es] of PHRASES) s = s.split(en).join(es);
  return s.split(' ').map((w) => WORDS[w] ?? w).join(' ');
}

/** Nombre de apertura en castellano. */
export function nameEs(name) {
  if (!name) return '';
  if (cache.has(name)) return cache.get(name);
  const [fam, rest] = splitOnce(name, ':');
  let famEs = FAMILY[fam] ?? null;
  if (!famEs) {
    // "Vienna Gambit, with Max Lange Defense", "London System, with Be2"
    const [base, tail] = splitOnce(fam, ',');
    famEs = part(base) + (tail ? `, ${tail.split(',').map(part).join(', ')}` : '');
  }
  const out = rest ? `${famEs}: ${rest.split(',').map((x) => (/^[A-Z]/.test(x.trim()) ? cap(part(x)) : part(x))).join(', ')}` : famEs;
  cache.set(name, out);
  return out;
}


function splitOnce(s, sep) {
  const i = s.indexOf(sep);
  return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + 1).trim()];
}

/** Texto para buscar: castellano + inglés, sin tildes y en minúsculas. */
export function searchKey(name) {
  return fold(`${nameEs(name)} ${name}`);
}

export function fold(s) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
