/* Inspiración: estilos de Pinterest puestos en el maniquí, búsqueda en la web y pines subidos desde la galería. */
{
const { $, h, ico } = U;
const enlace = q => 'https://www.pinterest.com/search/pins/?q=' + encodeURIComponent(q);
let elegido = 'colegial', listo = false, corte = null;
const desfile = $('#desfile'), det = $('#estilo-det');
/* cada maniquí se dibuja recién cuando está por verse */
const cerca = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; cerca.unobserve(e.target); Figura.armar(e.target._ps).then(r => { e.target.src = r.nitida; }).catch(() => {}); }), { rootMargin: '200px 400px' });
const flechas = U.$$('[data-pasar]'), alBorde = () => flechas.forEach(b => { b.disabled = b.dataset.pasar < 0 ? desfile.scrollLeft < 8 : desfile.scrollLeft > desfile.scrollWidth - desfile.clientWidth - 8; });
flechas.forEach(b => b.addEventListener('click', () => desfile.scrollBy({ left: b.dataset.pasar * desfile.clientWidth * .8, behavior: U.calma() ? 'auto' : 'smooth' }))); desfile.addEventListener('scroll', alBorde, { passive: true });
const centrar = () => { const m = U.$('.modelo[aria-pressed=true]', desfile); if (m) desfile.scrollLeft = m.offsetLeft - (desfile.clientWidth - m.offsetWidth) / 2; alBorde(); };
const pintarEstilos = () => {
  if (!listo) { listo = true; desfile.replaceChildren(...Estilos.ESTILOS.map(e => { const im = h('img', { alt: '', draggable: 'false' }); im._ps = e.ps; cerca.observe(im); return h('button.crudo.modelo', { value: e.id, onclick: () => { elegido = e.id; pintarEstilos(); } }, im, h('b', e.nombre), e.tendencia && h('span', 'Tendencia 2027')); })); }
  U.$$('.modelo', desfile).forEach(m => m.setAttribute('aria-pressed', String(m.value === elegido))); const e = Estilos.estilo(elegido);
  det.replaceChildren(h('div', h('h3', e.nombre), h('p', e.formula)), h('div.fila', h('button.pri', { onclick: () => Looks.conEstilo(e.id) }, ico('brillo'), 'Armarlo con mi ropa'), h('a.btn', { href: enlace(e.busca), target: '_blank', rel: 'noopener noreferrer' }, 'Ver en Pinterest', ico('afuera'))));
};
/* las seis reglas, cada una mostrada con un par de tu ropa (si no te alcanza, con uno del ejemplo) */
let regla = 'ancho-abajo', firmaR = '';
const TEMA = { calce: 'Calce', textura: 'Textura', estampado: 'Estampado' }, NOMBRE = { ajustado: 'Ajustado', recto: 'Recto', ancho: 'Ancho', liso: 'Liso', textura: 'Con textura', estampado: 'Estampado' };
const pintarReglas = () => {
  const lista = $('#reglas-lista'), esc = $('#reglas-escena'), ropa = Datos.activas(), f = regla + Figura.tono + JSON.stringify(ropa.map(p => [p.id, p.nombre, p.tipo, p.color, p.estampa, p.textura, p.calce, p.foto])); if (f === firmaR) return; firmaR = f;
  if (!lista.children.length) lista.replaceChildren(...Object.entries(TEMA).map(([k, n]) => h('div.regla-g', { role: 'group', 'aria-label': n }, h('h3', n), Reglas.LISTA.filter(r => r.tema === k).map(r => h('button.crudo.regla', { value: r.id, onclick: () => { regla = r.id; pintarReglas(); } }, r.titulo)))));
  U.$$('.regla', lista).forEach(b => b.setAttribute('aria-pressed', String(b.value === regla)));
  const mio = Reglas.pares(ropa).find(x => x.r.id === regla), x = mio.a ? mio : { ...Reglas.pares(Estilos.EJEMPLO).find(y => y.r.id === regla), falta: mio.falta }, { r, a, b, falta } = x;
  const cal = (mio.a ? ropa : Estilos.EJEMPLO).filter(p => Prendas.TIPOS[p.tipo].capa === 'calzado').sort((p, q) => Estilos.afines(b, q) + Estilos.afines(a, q) - Estilos.afines(b, p) - Estilos.afines(a, p))[0], ps = [a, b, cal].filter(Boolean);
  const im = h('img', { alt: `${a.nombre} con ${b.nombre}`, draggable: 'false' }), marca = (p, v, cl) => h('span.regla-m.' + cl, h('b', NOMBRE[v]), h('span', p.nombre)), ma = marca(a, r.arriba, 'arr'), mb = marca(b, r.abajo, 'aba');
  esc.replaceChildren(h('div.regla-foto', im, ma, mb), falta && h('p.ojo', `Este par es de ejemplo: en tu placard falta ${falta}.`) || '', h('div.fila', falta ? h('button.pri', { onclick: () => Agregar.abrir() }, ico('mas'), 'Agregar prenda') : [h('button.pri', { onclick: () => Looks.pedir({ regla }) }, ico('brillo'), 'Armar looks así'), h('button', { onclick: () => { location.hash = 'probador'; App.ir(); Probador.vestirVarias(ps); } }, ico('vestidor'), 'Probármelo')]));
  Figura.armar(ps).then(z => { im.src = z.nitida; ma.style.top = (z.puntos[a.id]?.[1] ?? .3) * 100 + '%'; mb.style.top = (z.puntos[b.id]?.[1] ?? .62) * 100 + '%'; }).catch(() => {});
};
const pintarPines = () => {
  const l = [...Datos.pines].reverse(); $('#pines').replaceChildren(...l.map(p => { const im = h('img', { alt: '', loading: 'lazy' }); if (p.foto) Datos.urlFoto(p).then(u => { im.src = u; }); return h('li', h('div.pin-foto', im), h('div', h('h3', p.titulo), h('p', p.formula), p.clave && h('p.chica', p.clave), p.paleta?.length ? h('div.paleta', { 'aria-label': 'Paleta: ' + p.paleta.map(Estilos.nombreColor).join(', '), role: 'img' }, p.paleta.map(c => h('i', { style: { background: c } }))) : null, h('div.fila', h('button.chico', { onclick: () => Looks.pedir({ pedido: `Recreá este look con mi ropa: ${p.titulo}. ${p.formula}`, estilo: '' }) }, ico('brillo'), 'Armarlo con mi ropa'), h('button.chico', { onclick: () => { U.alInstante('pin:' + p.id, () => Datos.borrar('pines', p.id).then(() => Datos.borrarFoto(p.foto)), { suma: false }); U.aviso('Pin borrado'); } }, ico('tacho'), 'Borrar')))); }));
  $('#sin-pines').hidden = !!l.length;
};
const cargar = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
const nota = (t, mal) => { const e = $('#pin-nota'); e.textContent = t; e.classList.toggle('mal', !!mal); };
$('#subir-pin').addEventListener('click', () => $('#pin-galeria').click());
$('#pin-galeria').addEventListener('change', async e => {
  const fs = [...e.target.files].slice(0, 8); e.target.value = ''; if (!fs.length) return; await IA.lista; if (!IA.ve) return nota('Para leer un pin hace falta la IA y en esta vista no está disponible.', true); let n = 0;
  for (const f of fs) { nota(fs.length > 1 ? `Leyendo el pin ${++n} de ${fs.length}…` : 'Leyendo el pin…');
    try { const i = await cargar(f), k = Math.min(1, 1000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)), r = await IA.mirarPin(blob);
      if (!r.titulo) { nota('No vi ropa en esa imagen. Probá con otra captura.', true); continue; } nota(''); const pin = { id: 'n' + Datos.nuevoId(), ...r, creado: Date.now() }; U.alInstante('pin:' + pin.id, () => Datos.guardarConFoto('pines', pin, Datos.puedeFotos ? blob : null), { suma: false });
    } catch (x) { nota(x?.code ? IA.error(x) : 'No pude abrir esa imagen. Probá con otra.', true); if (x?.code) break; } }
});
$('#buscar-pin').addEventListener('submit', async e => {
  e.preventDefault(); const q = $('#q-pin').value.trim(), s = $('#res-pin'), b = $('#buscar-pin button'); if (!q) return $('#q-pin').focus(); const link = h('a.btn', { href: enlace(q), target: '_blank', rel: 'noopener noreferrer' }, 'Abrir la búsqueda en Pinterest', ico('afuera'));
  if (corte) { corte.abort(); return; } await IA.lista; if (!IA.busca) return s.replaceChildren(h('p', 'En esta vista no puedo buscar por vos.'), link);
  corte = new AbortController(); b.lastChild.textContent = 'Detener'; s.replaceChildren(h('p.espera', 'Buscando en Pinterest. Puede tardar hasta un minuto.'));
  try { const r = await IA.buscarPinterest({ estilo: q, pedido: q }, corte.signal);
    s.replaceChildren(...(r.referencias.length ? [h('ul.refs', r.referencias.map(x => h('li', h('div', h('b', x.titulo), h('p', x.formula)), h('div.fila', h('button.chico', { onclick: () => Looks.pedir({ pedido: `Recreá este look con mi ropa: ${x.titulo}. ${x.formula}`, estilo: '' }) }, ico('brillo'), 'Armarlo con mi ropa'), x.url && h('a.btn.chico', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ver pin', ico('afuera'))))))] : [h('p', 'No encontré pines claros con esas palabras. Probá con otras o mirá la búsqueda directa.')]), link);
  } catch (x) { s.replaceChildren(h('p', IA.error(x) || 'Búsqueda detenida.'), link); } finally { corte = null; b.lastChild.textContent = 'Buscar'; }
});
window.Inspiracion = { verTendencias() { elegido = Estilos.ESTILOS.find(e => e.tendencia).id; location.hash = 'inspiracion'; App.ir(); pintarEstilos(); centrar(); },
  verReglas(id) { if (id) regla = id; location.hash = 'inspiracion'; App.ir(); pintarReglas(); $('#reglas').scrollIntoView(); $(`.regla[value="${regla}"]`).focus({ preventScroll: true }); }, pintar() { pintarEstilos(); pintarReglas(); pintarPines(); }, prender(si) { if (!si) return; pintarEstilos(); pintarReglas(); pintarPines(); centrar(); /* el elegido, a la vista */ } };
}
