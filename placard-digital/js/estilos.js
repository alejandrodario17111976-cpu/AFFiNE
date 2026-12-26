/* Colores, estilos de Pinterest, placard de ejemplo y el armador por reglas (cuando no hay IA). */
{
const COLORES = [['blanco', '#f4f1ea'], ['crudo', '#e4d9c0'], ['beige', '#c8b08a'], ['camel', '#b08a5c'], ['marrón', '#6b4a32'], ['gris claro', '#b9bec0'], ['gris', '#8a9092'], ['gris oscuro', '#4b5256'], ['negro', '#1c2022'], ['azul marino', '#22344a'], ['azul', '#2f5f9e'], ['celeste', '#a9cbe0'], ['jean claro', '#86a7c4'], ['jean oscuro', '#3a5676'], ['verde', '#2f5d50'], ['oliva', '#6b7050'], ['bordó', '#7a2f38'], ['rojo', '#b5322f'], ['rosa', '#dba3ad'], ['violeta', '#6a4a86'], ['lila', '#b9a6d0'], ['mostaza', '#c9962f'], ['naranja', '#c9602f'], ['amarillo', '#e3c14d']];
const NEUTROS = new Set(['blanco', 'crudo', 'beige', 'camel', 'marrón', 'gris claro', 'gris', 'gris oscuro', 'negro', 'azul marino', 'jean claro', 'jean oscuro']);
const lab = h => { const [r, g, b] = Prendas.rgb(h).map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; }); const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const dist = (a, b) => { const x = lab(a), y = lab(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const nombreColor = h => COLORES.reduce((m, c) => { const d = dist(h, c[1]); return d < m[1] ? [c[0], d] : m; }, ['', 1e9])[0];

const q = (tipo, color, estampa) => ({ id: 'e' + tipo + color, tipo, color, estampa });
/* Cada estilo respeta las reglas de js/reglas.js.
   ps: el conjunto que muestra el maniquí. tipos, colores y estampas: qué ropa va con el estilo (sin colores, va cualquiera).
   Los que ya existían conservan su id aunque cambie el nombre: puede haber quedado guardado. */
const TIERRA = 'crudo beige camel marrón', GRISES = 'gris claro,gris,gris oscuro,negro';
const cols = t => new Set(t.split(',').flatMap(x => x === 'TIERRA' ? TIERRA.split(' ') : x === 'GRISES' ? GRISES.split(',') : [x]));
const ESTILOS = [
  { id: 'colegial', nombre: 'Colegial', formula: 'Saco azul, camisa clara y corbata. Una sola prenda a cuadros y zapatos bajos de cuero.', busca: 'preppy academia outfit blazer tie', ps: [q('camisa', '#f4f1ea'), q('corbata', '#7a2f38'), q('blazer', '#22344a'), q('vestir', '#8a9092', 'cuadros'), q('mocasines', '#3a2418')],
    tipos: 'camisa chomba sweater cardigan polera blazer chaleco tapado pollera chino vestir bermuda mocasines zapatos medias corbata mochila', colores: 'blanco,TIERRA,GRISES,azul marino,celeste,bordó,verde', estampas: 'rayas cuadros' },
  { id: 'elegante', nombre: 'Elegante', formula: 'Un color de arriba abajo, corte limpio y un solo detalle que brille. Vale con vestido o con traje.', busca: 'elegant evening outfit', ps: [q('vestido', '#1c2022'), q('tapado', '#e4d9c0'), q('tacos', '#1c2022'), q('collar', '#c9962f')],
    tipos: 'camisa polera blazer tapado vestir pollera vestido vestido_corto enterito zapatos tacos mocasines corbata cinturon collar reloj bolso', colores: 'blanco,TIERRA,GRISES,azul marino,bordó', estampas: '' },
  { id: 'streetwear', nombre: 'Urbano', formula: 'Jean ancho, remera ajustada y zapatillas con presencia. Una sola pieza con estampa.', busca: 'streetwear outfit baggy jeans', ps: [q('remera', '#1c2022', 'grafica'), q('jean_ancho', '#86a7c4'), q('zapatillas', '#f4f1ea'), q('gorra', '#22344a')],
    tipos: 'remera remera_amplia buzo canguro campera puffer campera_jean camisaco jean_ancho cargo jogger bermuda zapatillas zapatillas_altas gorra gorro piluso bandolera mochila', estampas: 'grafica rayas cuadros' },
  { id: 'casual', nombre: 'Casual', formula: 'Remera lisa, jean recto y zapatillas. Una campera corta encima y ya está.', busca: 'casual everyday outfit jeans', ps: [q('remera', '#f4f1ea'), q('campera', '#6b7050'), q('jean', '#3a5676'), q('zapatillas', '#f4f1ea')],
    tipos: 'remera remera_amplia musculosa chomba camisa camisa_corta buzo sweater campera campera_jean camisaco cardigan jean jean_ancho chino short bermuda zapatillas zapatillas_altas gorra mochila bandolera cinturon', estampas: 'rayas grafica cuadros' },
  { id: 'romantico', nombre: 'Romántico', formula: 'Tonos suaves y telas con caída. Un detalle delicado cerca de la cara y nada más.', busca: 'romantic soft outfit pastel dress', ps: [q('vestido_corto', '#dba3ad'), q('cardigan', '#f4f1ea'), q('sandalias', '#b08a5c'), q('collar', '#c9962f')],
    tipos: 'camisa polera crop cardigan sweater pollera minifalda vestido vestido_corto tacos sandalias mocasines collar bolso', colores: 'blanco,crudo,beige,camel,rosa,lila,celeste,bordó', estampas: '' },
  { id: 'rockero', nombre: 'Rockero', formula: 'Mucho negro, una remera con dibujo y botas. El cinturón a la vista.', busca: 'rock outfit black jacket boots band tee', ps: [q('remera', '#b9bec0', 'grafica'), q('campera', '#1c2022'), q('jean', '#2a2e31'), q('botas', '#1c2022'), q('cinturon', '#5b3a28')],
    tipos: 'remera remera_amplia musculosa campera campera_jean jean minifalda botas zapatillas_altas cinturon lentes', colores: 'blanco,GRISES,jean oscuro,jean claro,bordó,rojo,marrón', estampas: 'grafica' },
  { id: 'bohemio', nombre: 'Bohemio', formula: 'Colores de tierra y capas sueltas. Algo largo abajo, botas y un collar.', busca: 'boho outfit earth tones maxi skirt', ps: [q('camisa', '#f4f1ea'), q('chaleco', '#6b4a32'), q('pollera', '#b5593a'), q('botas', '#6b4a32'), q('collar', '#c9962f'), q('bolso', '#b08a5c')],
    tipos: 'camisa camisa_corta polera cardigan chaleco camisaco pollera vestido vestido_corto jean_ancho botas sandalias collar bolso bandolera bufanda cinturon', colores: 'blanco,TIERRA,oliva,mostaza,naranja,rojo,bordó,jean claro', estampas: 'rayas' },
  { id: 'deportivo', nombre: 'Deportivo', formula: 'Buzo con jogger del mismo tono, abrigo corto encima y zapatillas limpias.', busca: 'athleisure outfit', ps: [q('canguro', '#8a9092'), q('jogger', '#8a9092'), q('puffer', '#1c2022'), q('zapatillas', '#f4f1ea')],
    tipos: 'remera musculosa crop buzo canguro campera puffer jogger calzas short zapatillas zapatillas_altas gorra medias mochila', estampas: 'grafica' },
  { id: 'trabajo', nombre: 'Oficina', formula: 'Saco sin corbata, camisa clara y jean oscuro o pantalón de vestir.', busca: 'smart casual outfit blazer jeans', ps: [q('blazer', '#4b5256'), q('camisa', '#dbe7ee'), q('jean', '#3a5676'), q('zapatos', '#6b4a32')],
    tipos: 'camisa polera sweater chomba blazer cardigan tapado piloto vestir chino jean pollera vestido zapatos mocasines botas tacos cinturon reloj bolso', colores: 'blanco,TIERRA,GRISES,azul marino,celeste,jean oscuro,bordó', estampas: 'rayas' },
  { id: 'minimal', nombre: 'Minimalista', formula: 'Tres prendas lisas en la misma familia de neutros. La gracia está en el corte.', busca: 'minimalist neutral outfit', ps: [q('polera', '#e4d9c0'), q('vestir', '#4b5256'), q('zapatos', '#2a2320')],
    tipos: 'remera camisa polera sweater blazer tapado cardigan vestir chino jean pollera vestido zapatillas zapatos mocasines botas bolso', colores: 'blanco,TIERRA,GRISES,azul marino', estampas: '' },
  { id: 'vintage', nombre: 'Vintage', formula: 'Jean con jean en distinto lavado, o campera gastada con remera blanca.', busca: 'vintage 90s outfit denim jacket', ps: [q('campera_jean', '#86a7c4'), q('remera', '#f4f1ea'), q('jean', '#3a5676'), q('botas', '#6b4a32')],
    tipos: 'remera chomba camisa sweater campera_jean camisaco chaleco jean jean_ancho pollera chino botas mocasines zapatillas_altas cinturon bandolera lentes', estampas: 'rayas cuadros grafica' },
  { id: 'dosmil', nombre: 'Dosmilero', formula: 'Top corto con jean ancho, como en los dos mil. Un color pastel y lentes de sol.', busca: 'y2k outfit crop top baggy jeans', ps: [q('crop', '#dba3ad'), q('jean_ancho', '#5d83a6'), q('zapatillas', '#f4f1ea'), q('lentes', '#141a1c'), q('bolso', '#b9a6d0')],
    tipos: 'crop musculosa remera cardigan campera_jean jean_ancho cargo minifalda zapatillas zapatillas_altas lentes bolso bandolera gorra cinturon', estampas: 'grafica' },
  { id: 'playero', nombre: 'Playero', formula: 'Camisa de manga corta suelta, bermuda clara y sandalias. Un solo color vivo.', busca: 'beach summer outfit linen shirt shorts', ps: [q('camisa_corta', '#c9602f'), q('bermuda', '#f4f1ea'), q('sandalias', '#6b4a32'), q('piluso', '#e4d9c0'), q('lentes', '#141a1c')],
    tipos: 'remera musculosa crop camisa_corta short bermuda vestido vestido_corto malla sandalias ojotas piluso lentes bolso', estampas: 'rayas' },
  { id: 'oldmoney', nombre: 'Old money', formula: 'Sweater fino o camisa, pantalón de vestir claro y calzado de cuero.', busca: 'old money outfit', ps: [q('sweater', '#22344a'), q('chino', '#e4d9c0'), q('zapatos', '#6b4a32'), q('lentes', '#141a1c')],
    tipos: 'camisa chomba sweater polera cardigan blazer tapado chino vestir pollera vestido zapatos mocasines cinturon reloj lentes bufanda bolso', colores: 'blanco,TIERRA,azul marino,celeste,verde,bordó,gris claro,gris', estampas: 'rayas' },
  { id: 'preppytrekker', nombre: 'Preppy Trekker', tendencia: true, formula: 'Capas de montaña con aire de colegio inglés: rayas, tejidos y botas.', busca: 'preppy trekker outfit rugby shirt', ps: [q('chomba', '#22344a', 'rayas'), q('camisaco', '#6b7050'), q('chino', '#c8b08a'), q('botas', '#6b4a32')],
    tipos: 'chomba camisa sweater polera camisaco chaleco puffer piloto chino cargo bermuda botas medias gorro gorra mochila bufanda', estampas: 'rayas cuadros' },
  { id: 'extradressed', nombre: 'Extradressed', tendencia: true, formula: 'Vuelve el street style de 2010: capas, accesorios de más y una prenda que llama la atención.', busca: '2010s fashionista outfit', ps: [q('blazer', '#7a2f38'), q('remera', '#f4f1ea', 'grafica'), q('pollera', '#22344a'), q('botas', '#1c2022'), q('bufanda', '#c9962f'), q('bolso', '#b08a5c')],
    tipos: 'remera camisa blazer tapado pollera minifalda jean vestido_corto botas tacos bufanda bolso collar lentes cinturon gorro', estampas: 'grafica rayas' },
  { id: 'plaidstruck', nombre: 'Plaidstruck', tendencia: true, formula: 'Cuadros como protagonista. El resto, liso y en un color que ya esté en los cuadros.', busca: 'plaid outfit', ps: [q('camisaco', '#b5322f', 'cuadros'), q('remera', '#1c2022'), q('jean', '#3a5676'), q('zapatillas_altas', '#1c2022')],
    tipos: 'camisa camisaco tapado blazer pollera vestir remera polera jean botas zapatillas_altas bufanda', estampas: 'cuadros' },
  { id: 'royalberry', nombre: 'Royalberry', tendencia: true, formula: 'Violeta con rojo. Uno manda y el otro aparece en una bufanda o en las zapatillas.', busca: 'purple and red outfit', ps: [q('buzo', '#6a4a86'), q('jean', '#3a5676'), q('zapatillas_altas', '#b5322f'), q('bufanda', '#b5322f')],
    tipos: 'remera buzo sweater polera camisa blazer tapado jean vestir pollera zapatillas_altas zapatillas botas bufanda bolso gorro', colores: 'violeta,lila,rojo,bordó,jean oscuro,negro', estampas: '' },
].map(x => ({ ...x, tipos: new Set(x.tipos.split(' ')), colores: x.colores ? cols(x.colores) : null, estampas: new Set(x.estampas.split(' ')) }));
const estilo = id => ESTILOS.find(x => x.id === id);
/* cuánto va una prenda con un estilo: 1 si va, .3 si el tipo va pero el color o el dibujo no, -.7 si no va */
const encaja = (x, p) => !x.tipos.has(p.tipo) ? -.7 : (x.colores && !x.colores.has(nombreColor(Prendas.colorDe(p)))) || (p.estampa && !x.estampas.has(p.estampa)) ? .3 : 1;
const deEstilo = (id, ropa) => { const x = estilo(id); return x ? ropa.filter(p => encaja(x, p) === 1) : []; };

/* ---------- placard de ejemplo ---------- */
const e = (id, tipo, nombre, color, estampa) => ({ id: 'ej-' + id, tipo, nombre, color, estampa: estampa || '', estado: 'activa', abrigo: Prendas.TIPOS[tipo].abrigo, talle: TALLES[tipo] || '' });
/* los talles son de muestra */
const TALLES = { remera: 'M', camisa: 'M', sweater: 'L', jean: '42', vestir: '42', zapatillas: '41', botas: '41', blazer: '50', campera_jean: 'M' };
const EJEMPLO = [
  e(1, 'remera', 'Remera blanca', '#f4f1ea'), e(2, 'remera_amplia', 'Remera negra estampada', '#1c2022', 'grafica'), e(3, 'camisa', 'Camisa celeste', '#c5d9e4'), e(4, 'canguro', 'Buzo verde con capucha', '#2f5d50'), e(5, 'sweater', 'Sweater bordó', '#7a2f38'), e(6, 'chomba', 'Chomba rayada', '#22344a', 'rayas'),
  e(7, 'campera_jean', 'Campera de jean', '#5d83a6'), e(8, 'blazer', 'Saco gris', '#4b5256'), e(9, 'camisaco', 'Sobrecamisa oliva', '#6b7050'), e(10, 'tapado', 'Tapado camel', '#b08a5c'),
  e(11, 'jean_ancho', 'Jean ancho claro', '#86a7c4'), e(12, 'jean', 'Jean oscuro', '#3a5676'), e(13, 'cargo', 'Cargo beige', '#c8b08a'), e(14, 'vestir', 'Pantalón negro', '#262b2e'), e(15, 'short', 'Short azul', '#22344a'),
  e(16, 'zapatillas', 'Zapatillas blancas', '#f4f1ea'), e(17, 'zapatillas_altas', 'Zapatillas altas negras', '#1c2022'), e(18, 'botas', 'Botas marrones', '#6b4a32'),
  e(19, 'gorra', 'Gorra azul', '#22344a'), e(20, 'bandolera', 'Bandolera marrón', '#5b3a28'), e(21, 'bufanda', 'Bufanda cruda', '#e4d9c0'),
  e(22, 'polera', 'Polera cruda', '#e4d9c0'), e(23, 'pollera', 'Pollera azul marino', '#22344a'), e(24, 'vestido_corto', 'Vestido corto terracota', '#b5593a'), e(25, 'mocasines', 'Mocasines negros', '#1c2022'), e(26, 'cinturon', 'Cinturón marrón', '#5b3a28'), e(27, 'mochila', 'Mochila oliva', '#6b7050'),
  { ...e(28, 'chino', 'Pantalón de corderoy', '#8a5a34'), textura: true }, e(29, 'vestir', 'Pantalón a rayas finas', '#262b2e', 'rayas'),
];
const l = (nombre, ids, porque, consejo) => ({ id: 'lej' + ids.join(''), nombre, prendas: ids.map(i => 'ej-' + i), porque, consejo, origen: 'ejemplo' });
const LOOKS_EJEMPLO = [
  l('Falda y polera', [22, 23, 25, 8], 'Crudo arriba y azul marino abajo: el contraste marca la cintura. El saco gris acompaña sin pelear.', 'La polera va por dentro de la pollera.'),
  l('Bosque y corderoy', [4, 28, 17, 19], 'El verde es el único color fuerte. El buzo es ancho y liso, así que el pantalón va recto y pone la textura.', 'Dejá el buzo por fuera del pantalón.'),
  l('Saco sin corbata', [3, 8, 29, 18], 'La raya fina del pantalón es lo único con dibujo. La camisa celeste da luz cerca de la cara y las botas marrones sacan el aire de oficina.', 'Primer botón abierto y puños doblados una vez.'),
  l('Jean con jean', [1, 7, 11, 16], 'Dos lavados distintos de denim con blanco en el medio. El blanco se repite en las zapatillas y cierra el look.', 'Campera abierta para que se vea la remera.'),
  l('Bordó de invierno', [5, 10, 12, 18, 21], 'Camel, marrón y bordó son vecinos en la rueda de color, por eso se sienten abrigados. El jean oscuro los separa.', 'La bufanda va suelta, con una punta más larga.'),
  l('Tarde de calor', [2, 15, 16, 20], 'La remera es amplia y con dibujo; el short, recto y liso, la equilibra. La bandolera marrón corta tanto oscuro.', 'Medias bajas para alargar la pierna.'),
  l('Rayas de fin de semana', [6, 9, 12, 16], 'La raya es la única estampa y la sobrecamisa lisa la enmarca. Azul y oliva se llevan sin competir.', 'Sobrecamisa abierta, mangas apenas arremangadas.'),
];

/* ---------- armador por reglas ---------- */
const FORMAL = { diario: [1, 2], trabajo: [2, 3], salida: [1, 3], deporte: [1, 1], evento: [3, 3] };
const claveCombo = ids => [...ids].sort().join('+');
function combinar(prendas, { ocasion = 'diario', clima = 'templado', rechazados = [], cantidad = 6, obligatorias = [], regla = '', estilo: idEst = '' } = {}) {
  const est = estilo(idEst);
  const T = Prendas.TIPOS, de = c => prendas.filter(p => T[p.tipo]?.capa === c), no = new Set(rechazados);
  const arr = de('arriba'), ab = de('abajo'), ent = de('entero'), cal = de('calzado'), abr = de('abrigo'), acc = de('accesorio');
  /* si elegiste prendas en el bolso, esas van sí o sí (una por lugar) */
  const oblig = new Set(obligatorias), az = l => { const o = l.filter(p => oblig.has(p.id)), m = o.length ? o : l; return m[Math.random() * m.length | 0]; };
  const hayOb = c => prendas.some(p => oblig.has(p.id) && T[p.tipo]?.capa === c);
  const [fa, fb] = FORMAL[ocasion] || [1, 3], cand = new Map();
  if (!(arr.length && ab.length) && !ent.length) return [];
  for (let i = 0; i < 1600; i++) {
    const ps = ent.length && (!arr.length || !ab.length || hayOb('entero') || (!hayOb('arriba') && !hayOb('abajo') && Math.random() < .2)) ? [az(ent)] : [az(arr), az(ab)]; const eq = Reglas.medir(ps); if (regla && !eq.cumple.some(r => r.id === regla)) continue;
    if (cal.length) ps.push(az(cal));
    if (abr.length && (hayOb('abrigo') || (clima !== 'calor' && (clima !== 'templado' || Math.random() < .5)))) ps.push(az(abr));
    if (acc.length && (hayOb('accesorio') || Math.random() < .45)) ps.push(az(acc));
    const k = claveCombo(ps.map(p => p.id)); if (no.has(k) || cand.has(k)) continue;
    let s = Math.random() * 1.2;
    const cols = ps.map(p => nombreColor(Prendas.colorDe(p))), fuertes = [...new Set(cols.filter(c => !NEUTROS.has(c)))];
    s += [2, 3.4, .4, -4, -7][Math.min(4, fuertes.length)];
    const f = ps.filter(p => T[p.tipo].capa !== 'accesorio').map(p => T[p.tipo].formal); s -= (Math.max(...f) - Math.min(...f)) * 1.5;
    for (const x of f) if (x < fa || x > fb) s -= est ? .5 : 1.1; /* si elegiste un estilo, manda el estilo */
    const en = est ? ps.reduce((a, p) => a + encaja(est, p), 0) / ps.length : 0; s += en * 9;
    const ca = Math.max(...ps.map(p => p.abrigo || T[p.tipo].abrigo)); s -= clima === 'calor' ? ca * 1.3 : clima === 'frio' || clima === 'lluvia' ? (3 - ca) * 1.6 : ca > 2 ? 1 : 0;
    if (ps.some(p => p.tipo === 'short' || p.tipo === 'sandalias')) s += clima === 'calor' ? 1.6 : clima === 'templado' ? -.6 : -6;
    s -= Math.max(0, ps.filter(p => p.estampa).length - 1) * 3; s += eq.puntos;
    const l0 = Prendas.luz(Prendas.colorDe(ps[0])), l1 = ps[1] ? Prendas.luz(Prendas.colorDe(ps[1])) : 0; if (Math.abs(l0 - l1) > .22) s += 1;
    cand.set(k, { ps, s, en, cols, fuertes, l0, l1, choca: eq.rompe.length > 0 });
  }
  let mejorEn = null; const res = [], uso = {}, hayBien = [...cand.values()].some(c => !c.choca);
  while (res.length < cantidad && cand.size) {
    let m = null, mk; for (const [k, c] of cand) { const v = c.s - c.ps.reduce((a, p) => a + (uso[p.id] || 0) * 1.5, 0); if (!m || (m.choca && !c.choca) || (m.choca === c.choca && v > m.v)) { m = { ...c, v }; mk = k; } }
    if (m.choca && hayBien) break; /* lo que rompe las reglas sale solo si no hay otra cosa */
    if (est && mejorEn == null) mejorEn = m.en; if (est && m.en < Math.min(.5, mejorEn * .6)) { cand.delete(mk); continue; } /* mejor pocos looks que uno de otro estilo */
    cand.delete(mk); m.ps.forEach(p => uso[p.id] = (uso[p.id] || 0) + 1);
    const fu = m.fuertes, pf = m.ps[m.cols.indexOf(fu[0])];
    const porque = fu.length === 1 ? `${mayus(fu[0])} es el único color fuerte (${pf.nombre.toLowerCase()}). Lo demás es neutro y lo deja lucir.` : fu.length === 0 ? (Math.abs(m.l0 - m.l1) > .22 ? `Todo en neutros, con ${m.l0 > m.l1 ? 'lo claro arriba y lo oscuro abajo' : 'lo oscuro arriba y lo claro abajo'} para marcar la silueta.` : 'Neutros de la misma intensidad: un look parejo, de una sola línea.') : `${mayus(fu[0])} y ${fu[1]} se reparten el protagonismo. Lo neutro los separa.`;
    const dos = [...new Set(m.cols)].slice(0, 2);
    res.push({ id: Datos.nuevoId(), nombre: mayus(dos.join(' y ')), prendas: m.ps.map(p => p.id), porque, consejo: '', origen: 'reglas' });
  }
  return res;
}
const mayus = s => s.charAt(0).toUpperCase() + s.slice(1);
/* qué prendas de tu placard van bien con una (para la ficha de cada prenda) */
const afines = (p, q) => {
  const T = Prendas.TIPOS, c = nombreColor(Prendas.colorDe(p)), d = nombreColor(Prendas.colorDe(q));
  return (NEUTROS.has(d) ? 2 : NEUTROS.has(c) ? 1.6 : d === c ? .8 : -1) - Math.abs(T[q.tipo].formal - T[p.tipo].formal) * 1.2 - (p.estampa && q.estampa ? 3 : 0) + Math.min(1, Math.abs(Prendas.luz(Prendas.colorDe(q)) - Prendas.luz(Prendas.colorDe(p))) * 2);
};
const combinaCon = (p, prendas, n = 4) => {
  const T = Prendas.TIPOS, k = T[p.tipo].capa, no = k === 'entero' ? ['arriba', 'abajo', 'entero'] : k === 'arriba' || k === 'abajo' ? [k, 'entero'] : [k];
  const l = prendas.filter(q => q.id !== p.id && !no.includes(T[q.tipo].capa) && !Reglas.choca([p, q])).map(q => ({ q, s: afines(p, q) + Reglas.puntos([p, q]) })).sort((a, b) => b.s - a.s);
  const r = [], capas = {}; for (const { q } of l) { const x = T[q.tipo].capa; if ((capas[x] || 0) >= 2) continue; capas[x] = (capas[x] || 0) + 1; r.push(q); if (r.length === n) break; } return r;
};
window.Estilos = { estilo, deEstilo, combinaCon, afines, COLORES, ESTILOS, EJEMPLO, LOOKS_EJEMPLO, nombreColor, combinar, claveCombo, mayus };
}
