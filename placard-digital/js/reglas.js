/* Las seis reglas para combinar. Miran la prenda de arriba y la de abajo: el calce (ajustado, recto, ancho)
   y la tela (lisa, con textura, estampada). Si una llama la atención, la otra la acompaña.
   Las usan el armador, la IA, el probador, la ficha de cada prenda y la sección de Inspiración. */
{
const T = () => Prendas.TIPOS;
const LISTA = [
  { id: 'ancho-abajo', tema: 'calce', titulo: 'Ancho abajo, ajustado arriba', arriba: 'ajustado', abajo: 'ancho' },
  { id: 'ancho-arriba', tema: 'calce', titulo: 'Ancho arriba, recto abajo', arriba: 'ancho', abajo: 'recto' },
  { id: 'textura-arriba', tema: 'textura', titulo: 'Textura arriba, liso abajo', arriba: 'textura', abajo: 'liso' },
  { id: 'textura-abajo', tema: 'textura', titulo: 'Liso arriba, textura abajo', arriba: 'liso', abajo: 'textura' },
  { id: 'estampa-abajo', tema: 'estampado', titulo: 'Estampado abajo, liso arriba', arriba: 'liso', abajo: 'estampado' },
  { id: 'estampa-arriba', tema: 'estampado', titulo: 'Liso abajo, estampado arriba', arriba: 'estampado', abajo: 'liso' },
];
const CALCES = { ajustado: 'Ajustado', recto: 'Recto', ancho: 'Ancho' };
/* el calce de siempre de cada prenda; se puede cambiar al agregarla o editarla */
const DE_FABRICA = {
  remera: 'ajustado', remera_amplia: 'ancho', musculosa: 'ajustado', crop: 'ajustado', camisa: 'recto', camisa_corta: 'recto', chomba: 'ajustado', buzo: 'ancho', canguro: 'ancho', sweater: 'recto', polera: 'ajustado',
  jean: 'recto', jean_ancho: 'ancho', cargo: 'ancho', chino: 'recto', vestir: 'recto', jogger: 'recto', calzas: 'ajustado', short: 'recto', bermuda: 'recto', pollera: 'ancho', minifalda: 'recto',
};
const calce = p => DE_FABRICA[p.tipo] ? (CALCES[p.calce] ? p.calce : DE_FABRICA[p.tipo]) : '';
const tela = p => p.estampa ? 'estampado' : Prendas.conTextura(p) ? 'textura' : 'liso';
const cumple = (p, q) => q in CALCES ? calce(p) === q : tela(p) === q;
/* la misma prenda dibujada en otro ancho: si cambia el calce, cambia el tipo, y al revés */
const GEMELA = { jean: { ancho: 'jean_ancho' }, jean_ancho: { recto: 'jean', ajustado: 'jean' }, remera: { ancho: 'remera_amplia' }, remera_amplia: { recto: 'remera', ajustado: 'remera' } };

const par = ps => { const de = c => ps.find(p => T()[p.tipo]?.capa === c), a = de('arriba'), b = de('abajo'); return a && b ? [a, b] : null; };
/* → { par, cumple: [reglas], rompe: [{ texto, falta }] } */
const medir = ps => {
  const x = par(ps); if (!x) return { par: null, cumple: [], rompe: [], puntos: 0 }; const [a, b] = x, ta = tela(a), tb = tela(b), rompe = [];
  if (calce(a) === 'ancho' && calce(b) === 'ancho') rompe.push({ texto: 'Arriba y abajo van anchos', falta: 'algo ajustado arriba o algo recto abajo' });
  if (ta !== 'liso' && tb !== 'liso') rompe.push({ texto: ta !== tb ? 'Una tiene textura y la otra, estampado' : ta === 'textura' ? 'Hay textura arriba y abajo' : 'Hay estampado arriba y abajo', falta: 'algo liso para una de las dos partes' });
  const si = LISTA.filter(r => cumple(a, r.arriba) && cumple(b, r.abajo)); return { par: x, cumple: si, rompe, puntos: si.length * 2.2 - rompe.length * 20 };
};
const choca = ps => medir(ps).rompe.length > 0;
const puntos = ps => medir(ps).puntos;

/* Cambia una sola prenda para que el look vuelva a estar en equilibrio. `queda` es la que no se toca, si se puede. */
const arreglar = (ps, ropa, queda) => {
  const x = par(ps); if (!x || !choca(ps)) return null; let m = null;
  for (const sale of x) for (const q of ropa) {
    if (T()[q.tipo]?.capa !== T()[sale.tipo].capa || ps.some(p => p.id === q.id)) continue; const otra = x.find(p => p !== sale), n = ps.map(p => p === sale ? q : p); if (choca(n)) continue;
    const v = puntos(n) + Estilos.afines(otra, q) - (sale.id === queda ? 50 : 0); if (!m || v > m.v) m = { v, sale, entra: q, prendas: n.map(p => p.id) };
  }
  return m;
};
/* lo mismo para mostrar: qué regla cumple el look, o qué falla y con qué cambio se arregla */
const TELAS = { liso: '', textura: 'con textura', estampado: '' };
const detalle = p => [calce(p) && 'calce ' + calce(p), tela(p) !== 'liso' && (TELAS[tela(p)] || { rayas: 'a rayas', cuadros: 'a cuadros', grafica: 'con dibujo' }[p.estampa])].filter(Boolean).join(' · ');
const aviso = (ps, { ropa, queda, alCambiar }) => {
  const { h, ico } = U, m = medir(ps); if (!m.par) return null;
  if (!m.rompe.length) return m.cumple.length ? h('ul.reglas-si', { 'aria-label': 'Reglas que cumple' }, m.cumple.map(r => h('li', ico('listo'), r.titulo))) : null;
  const a = arreglar(ps, ropa, queda), t = m.rompe.map(x => x.texto).join('. ') + '.';
  return h('div.reglas-no', h('p', t, a ? '' : ` Sumá ${m.rompe[0].falta} y queda equilibrado.`), a && h('button.chico', { onclick: () => alCambiar(a) }, ico('cambiar'), 'Equilibrar'));
};
/* para cada regla, el par de tu ropa que mejor la muestra; si no hay, qué falta */
const FALTA = { ajustado: 'algo ajustado', recto: 'algo recto', ancho: 'algo ancho', liso: 'algo liso', textura: 'algo con textura', estampado: 'algo estampado' };
const pares = ropa => {
  const de = c => ropa.filter(p => T()[p.tipo]?.capa === c), A = de('arriba'), B = de('abajo'), uso = {};
  return LISTA.map(r => {
    const a1 = A.filter(p => cumple(p, r.arriba)), b1 = B.filter(p => cumple(p, r.abajo)); let m = null;
    for (const a of a1) for (const b of b1) { if (choca([a, b])) continue; const v = Estilos.afines(a, b) - ((uso[a.id] || 0) + (uso[b.id] || 0)) * 2; if (!m || v > m.v) m = { v, a, b }; }
    if (m) for (const p of [m.a, m.b]) uso[p.id] = (uso[p.id] || 0) + 1;
    return { r, a: m?.a, b: m?.b, falta: m ? '' : [!a1.length && FALTA[r.arriba] + ' arriba', !b1.length && FALTA[r.abajo] + ' abajo'].filter(Boolean).join(' y ') || 'otra prenda lisa' };
  });
};
/* qué le va a una prenda, para su ficha */
const consejo = p => {
  const c = T()[p.tipo].capa; if (c !== 'arriba' && c !== 'abajo') return ''; const k = calce(p), va = c === 'arriba' ? { ajustado: 'ancho', ancho: 'recto' }[k] : { ancho: 'ajustado', recto: 'ancho' }[k], donde = c === 'arriba' ? 'Abajo' : 'Arriba';
  return tela(p) !== 'liso' ? `${donde} le va algo ${va ? va + ' y ' : ''}liso.` : va ? `${donde} le va algo ${va}. Puede tener textura o estampado.` : `${donde} puede llevar textura o estampado.`;
};
const paraIA = {
  prenda: p => calce(p) ? ` | calce ${calce(p)} | ${{ liso: 'tela lisa', textura: 'con textura', estampado: 'con estampado' }[tela(p)]}` : '',
  reglas: () => `REGLAS DE EQUILIBRIO, entre la prenda de arriba y la de abajo (son mías y mandan siempre)
${LISTA.map((r, i) => `${i + 1}. ${r.titulo}.`).join('\n')}
- Nunca dos prendas anchas juntas. Nunca textura o estampado arriba y abajo a la vez: una de las dos va lisa.
- Dos prendas lisas están bien, pero buscá que cada look cumpla al menos una de las seis.
- Si el estilo, el pedido o una referencia piden lo contrario, adaptalos a estas reglas.`,
};
window.Reglas = { detalle, aviso, LISTA, CALCES, GEMELA, calce, tela, medir, choca, puntos, arreglar, pares, consejo, paraIA };
}
