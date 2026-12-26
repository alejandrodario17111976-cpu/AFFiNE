/* Outfits: los looks giran en un anillo con profundidad. El de adelante se ve nítido; los de atrás, desenfocados. */
{
const { $, h, ico, entre, mod } = U;
const vista = $('#v-outfits'), tab = $('#tablado'), capa = $('#cuerpos'), panel = $('#panel-look'), ticks = $('#ticks'), chin = $('#chinches');
let looks = [], cs = [], M = 0, pos = 0, meta = 0, An = 0, Al = 0, activo = false, vivo = 0, ultimo = 0, drag = null, pausa = false, quieto = 0, ver = false, firma = '', elegido = '', cambiando = '', listas = 0;
const TURNO = 5000; let corre = 0;
const look = () => looks[mod(Math.round(meta), Math.max(1, looks.length))];

const pintar = () => {
  looks = Looks.actuales(); const f = JSON.stringify(looks.map(l => [l.id, l.prendas, Datos.vestir(l).map(p => [p.color, p.foto, p.ajuste, p.tipo, p.estampa, p.textura, p.calce])])) + Figura.tono;
  $('#nota-ia').textContent = Looks.nota; $('#nota-ia').hidden = !Looks.nota; vista.classList.toggle('sin-looks', !looks.length); estadoVacio();
  if (f !== firma) {
    firma = f; const L = looks.length; M = L < 2 ? L : L * Math.ceil(8 / L); meta = pos = M ? mod(Math.round(meta), M) : 0;
    const urls = [], a = mod(meta, L || 1), lejos = i => Math.min(mod(i - a, L), mod(a - i, L)); listas = 0;
    looks.map((_, i) => i).sort((x, y) => lejos(x) - lejos(y)).forEach(i => { urls[i] = Figura.armar(Datos.vestir(looks[i]), i === a); urls[i].catch(() => {}).then(() => { if (firma === f) listas++; }); });
    cs = Array.from({ length: M }, (_, i) => { const n = h('img.nit', { alt: '', draggable: 'false' }), b = h('img.bor', { alt: '', draggable: 'false' }), e = h('div.cuerpo', b, n); urls[i % L].then(r => { n.src = r.nitida; b.src = r.borrosa; }).catch(() => {}); return { e, n, b, p: pos, v: 0, t: pos, cuando: 0, look: i % L }; });
    capa.replaceChildren(...cs.map(c => c.e)); ticks.replaceChildren(...looks.map((l, i) => h('button.crudo', { 'aria-label': `Look ${i + 1}: ${l.nombre}`, onclick: () => ir(meta + cerca(i)) }, h('span', String(i + 1).padStart(2, '0')), h('i', h('b')))));
    cambiando = ''; elegido = ''; medir();
  }
  marcar(); arrancar();
};
const cerca = i => { const L = looks.length, d = mod(i - Math.round(meta), L); return d > L / 2 ? d - L : d; };
const estadoVacio = () => {
  const v = $('#vacio-looks'); v.hidden = !!looks.length || Datos.modo === 'cargando'; if (v.hidden) return; const f = Looks.falta();
  v.replaceChildren(h('h2', f.length ? 'Falta ' + f.join(' y ') : 'No quedan looks'), h('p', f.length ? 'Con una prenda de arriba y una de abajo ya puedo vestir al maniquí.' : 'Descartaste todos. Pedí otros con tu misma ropa.'), f.length ? h('button.pri.grande', { onclick: () => Agregar.abrir() }, ico('mas'), 'Agregar prenda') : h('button.pri.grande', { onclick: () => Looks.pedir() }, ico('brillo'), 'Armar otros'));
};
const medir = () => { An = tab.clientWidth; Al = tab.clientHeight; const alto = Al * .93; tab.style.setProperty('--h', alto + 'px'); tab.style.setProperty('--w', alto * Figura.proporcion + 'px'); arrancar(); };

const ir = n => { if (!looks.length) return; const de = meta; meta = Math.round(n); const t = performance.now(); cs.forEach((c, i) => { const d = Math.abs(((i - meta) % M + M * 1.5) % M - M / 2); c.t = meta; c.cuando = t + (U.calma() ? 0 : d * 40); }); corre = 0; if (de !== meta) marcar(true); arrancar(); };
const paso = d => { ir(meta + d); };

/* ---------- un cuadro ---------- */
const arrancar = () => { if (activo && !vivo && !document.hidden) { ultimo = performance.now(); vivo = requestAnimationFrame(cuadro); } };
const suave = (x, a, b) => { const t = entre((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cuadro = t => {
  vivo = 0; const dt = Math.min(.05, (t - ultimo) / 1000); ultimo = t; const calma = U.calma(), alto = Al * .93, ancho = alto * Figura.proporcion, Rx = Math.min(An * .43, ancho * 1.75); let mueve = false;
  cs.forEach((c, i) => {
    if (drag?.movio) { c.p = pos; c.v = 0; } else if (calma) c.p = c.t; else if (t >= c.cuando) { const pasos = 3; for (let k = 0; k < pasos; k++) { const a = 95 * (c.t - c.p) - 17.5 * c.v; c.v += a * dt / pasos; c.p += c.v * dt / pasos; } }
    if (Math.abs(c.t - c.p) > .0008 || Math.abs(c.v) > .002) mueve = true; else c.p = c.t;
    const th = (i - c.p) * 2 * Math.PI / M, co = M === 1 ? 1 : Math.cos(th), x = M === 1 ? 0 : Rx * Math.sin(th), k = 1 / (1 + 2.1 * (1 - co)), sube = (1 - k) * Al * .2, nit = suave(co, .86, .985);
    c.co = co; c.k = k; c.x = x; c.e.style.transform = `translate3d(${x.toFixed(1)}px,${(-sube).toFixed(1)}px,0) scale(${k.toFixed(4)})`; c.e.style.zIndex = Math.round((co + 1) * 100); c.e.style.opacity = (co < -.55 ? 0 : suave(co, -.55, .35)).toFixed(3);
    c.n.style.opacity = nit.toFixed(3); c.b.style.opacity = nit > .985 ? 0 : 1;
  });
  chin.classList.toggle('on', ver && !mueve && !drag?.movio);
  const auto = looks.length > 1 && listas >= looks.length && !pausa && !calma && !drag && !ver && !Looks.trabajando && t > quieto && !cambiando && !$('dialog[open]') && !document.body.classList.contains('con-bolso');
  if (auto) { corre += dt * 1000; if (corre >= TURNO) { corre = 0; ir(meta + 1); } } const b = ticks.children[mod(meta, looks.length || 1)]?.querySelector('b'); if (b) b.style.transform = `scaleX(${pausa || calma || ver ? 1 : corre / TURNO})`;
  if (mueve || drag || auto || t < quieto || listas < looks.length) vivo = requestAnimationFrame(cuadro);
};
const quieta = (ms = 9000) => { quieto = performance.now() + ms; corre = 0; arrancar(); };

/* ---------- panel: en este look ---------- */
const marcar = anuncia => {
  const l = look(); if (!l) { panel.replaceChildren(); chin.replaceChildren(); return; } const i = looks.indexOf(l);
  [...ticks.children].forEach((b, j) => { b.setAttribute('aria-current', j === i); if (j !== i) b.querySelector('b').style.transform = 'scaleX(0)'; });
  if (anuncia) $('#voz').textContent = `Look ${i + 1} de ${looks.length}: ${l.nombre}`;
  const k = l.id + l.prendas.join() + cambiando + l.nombre; if (k !== elegido) { elegido = k; pintarPanel(l, i); pintarChinches(l); } else U.marcas(panel);
};
const pintarChinches = l => Figura.armar(Datos.vestir(l)).then(r => {
  if (look() !== l) return; chin.replaceChildren(...Datos.vestir(l).map((p, i) => { const q = r.puntos[p.id] || [.5, .5]; return h('button.crudo.chinche', { style: { left: q[0] * 100 + '%', top: q[1] * 100 + '%' }, 'aria-label': p.nombre, onclick: e => { e.stopPropagation(); const f = $(`[data-prenda="${p.id}"]`, panel); f?.scrollIntoView({ block: 'center', behavior: U.calma() ? 'auto' : 'smooth' }); f?.classList.remove('titila'); void f?.offsetWidth; f?.classList.add('titila'); } }, h('span', String(i + 1)), h('em', p.nombre)); }));
}).catch(() => {});
const pintarPanel = (l, i) => {
  const ps = Datos.vestir(l);
  panel.replaceChildren(...[
    h('div.p-cab', h('div', h('p.cuenta', `Look ${i + 1} de ${looks.length}` + (Estilos.estilo(l.estilo) ? ' · ' + Estilos.estilo(l.estilo).nombre + ({ ia: ' · con IA', reglas: ' · con reglas' }[l.origen] || '') : l.origen === 'ia' ? ' · armado por la IA' : l.origen === 'reglas' ? ' · armado con reglas' : l.origen === 'ejemplo' ? ' · de ejemplo' : '')), h('h2', l.nombre)), U.corazon(l, 'look', { clase: 'gran' })),
    l.porque && h('p.porque', l.porque), l.consejo && h('p.consejo', h('b', 'Cómo llevarlo. '), l.consejo),
    h('div.p-reglas', Reglas.aviso(ps, { ropa: Datos.activas(), alCambiar: a => { cambiando = ''; quieta(); Looks.cambiar(l, { ...l, id: Datos.nuevoId(), prendas: a.prendas, porque: '', consejo: '' }); U.aviso(`Cambié ${a.sale.nombre} por ${a.entra.nombre}`); } }), h('a.link', { href: '#inspiracion', onclick: e => { e.preventDefault(); Inspiracion.verReglas(Reglas.medir(ps).cumple[0]?.id); } }, 'Ver las seis reglas para combinar')),
    l.ref?.titulo && h('p.ref', ico('pin'), l.ref.url ? h('a', { href: l.ref.url, target: '_blank', rel: 'noopener noreferrer' }, 'Inspirado en “' + l.ref.titulo + '”') : 'Inspirado en “' + l.ref.titulo + '”'),
    h('h3', 'En este look'),
    h('ul.piezas', ps.map((p, j) => { const im = U.img(p); return h('li', { 'data-prenda': p.id }, h('div.pieza', h('span.num-p', String(j + 1)), h('span.foto-p', im), h('div.txt-prenda', h('b', p.nombre), h('span', U.detalle(p))), h('button.crudo.cambiar', { 'aria-expanded': String(cambiando === p.id), 'aria-label': 'Cambiar ' + p.nombre, 'data-tip': 'Cambiar esta prenda', onclick: () => { cambiando = cambiando === p.id ? '' : p.id; marcar(); } }, ico('cambiar')), U.botonBolso(p, () => im)), cambiando === p.id && opciones(l, p)); })),
    h('div.completa', h('h3', 'Completá el look'), h('span.ve-glow', { style: { '--r': '16px' } }, h('button.pri.grande', { 'data-clave': 'look:' + Datos.claveLook(l), 'data-nombre': l.nombre, 'data-no': 'Guardar este look', 'data-si': 'Guardado en favoritos', onclick: () => U.favLook(l) }, ico('corazon'), h('span.txt'))),
      h('div.fila', h('button', { onclick: () => { location.hash = 'probador'; Probador.vestirLook(l); } }, ico('vestidor'), 'Probármelo'), h('button', { onclick: () => U.alBolso(l.prendas, $('.foto-p img', panel), true) || U.aviso('Esperá un segundo') }, ico('bolso'), 'Todo al bolso'), h('button', { onclick: () => Looks.descartar(l) }, ico('tacho'), 'Descartar'))),
  ].filter(Boolean)); U.marcas(panel);
};
const opciones = (l, p) => {
  const T = Prendas.TIPOS, c = T[p.tipo].capa, o = Datos.activas().filter(q => q.id !== p.id && T[q.tipo].capa === c && !l.prendas.includes(q.id)), otras = Datos.vestir(l).filter(x => x.id !== p.id); /* primero las que respetan las reglas */
  const pt = new Map(o.map(q => [q.id, Reglas.puntos([...otras, q])])); o.sort((a, b) => pt.get(b.id) - pt.get(a.id));
  return h('div.opciones', o.length ? o.map(q => h('button.crudo.mini', { 'aria-label': 'Usar ' + q.nombre, onclick: () => { cambiando = ''; quieta(); Looks.cambiar(l, { ...l, id: Datos.nuevoId(), prendas: l.prendas.map(x => x === p.id ? q.id : x), porque: l.porque, origen: l.origen }); } }, U.img(q), h('span', q.nombre))) : h('p', 'No tenés otra prenda de este tipo.'), ['accesorio', 'abrigo'].includes(c) && h('button.crudo.mini', { onclick: () => { cambiando = ''; Looks.cambiar(l, { ...l, id: Datos.nuevoId(), prendas: l.prendas.filter(x => x !== p.id) }); } }, h('i.sin', ico('cruz')), h('span', 'Sin esto')));
};

/* ---------- manejo ---------- */
tab.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button') || !M) return; drag = { x: e.clientX, y: e.clientY, p: pos = meta, movio: false, v: 0, ux: e.clientX, t: performance.now(), id: e.pointerId }; arrancar(); });
addEventListener('pointermove', e => { const d = drag; if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x, t = performance.now(); if (!d.movio && Math.abs(dx) > 7) { d.movio = true; tab.classList.add('arrastra'); try { tab.setPointerCapture(d.id); } catch { /* ya se soltó */ } } if (d.movio && M > 1) { pos = d.p - dx / (An * .24); d.v = d.v * .5 + (e.clientX - d.ux) / Math.max(1, t - d.t) * .5; d.ux = e.clientX; d.t = t; const r = Math.round(pos); if (r !== meta) { meta = r; cs.forEach(c => { c.t = r; }); marcar(); } } });
const soltar = e => {
  const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; tab.classList.remove('arrastra');
  if (d.movio) { const n = Math.round(pos - (performance.now() - d.t < 90 ? d.v * .6 : 0)); cs.forEach(c => { c.p = pos; c.v = 0; }); ir(n); quieta(); return; }
  if (e.type === 'pointercancel') return; const r = tab.getBoundingClientRect(), x = e.clientX - r.left - An / 2, w = Al * .93 * Figura.proporcion; const c = cs.map((c, i) => ({ c, i })).filter(({ c }) => c.co > -.2 && Math.abs(x - c.x) < w * c.k * .32).sort((a, b) => b.c.co - a.c.co)[0];
  if (!c) return; const dif = ((c.i - meta) % M + M * 1.5) % M - M / 2; if (dif) { ir(meta + dif); quieta(); } else mostrarPrendas(!ver);
};
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
tab.addEventListener('pointermove', e => { if (!U.mouse()) return; const x = e.clientX - tab.getBoundingClientRect().left - An / 2, enCentro = Math.abs(x) < Al * .93 * Figura.proporcion * .28; tab.dataset.cursor = enCentro ? 'Ver' : 'Arrastrar'; tab.dataset.cursorTipo = enCentro ? '' : 'arrastra'; });
tab.addEventListener('keydown', e => { if (e.target !== tab) return; if (e.key === 'ArrowRight') paso(1); else if (e.key === 'ArrowLeft') paso(-1); else if (e.key === 'Enter' || e.key === ' ') mostrarPrendas(!ver); else return; e.preventDefault(); quieta(); });
const mostrarPrendas = si => { ver = si; const b = $('#ver-prendas'); b.setAttribute('aria-pressed', si); b.lastChild.textContent = si ? 'Ocultar prendas' : 'Ver prendas'; quieta(si ? 0 : 6000); };
$('#ver-prendas').addEventListener('click', () => mostrarPrendas(!ver)); $('#ant').addEventListener('click', () => { paso(-1); quieta(); }); $('#sig').addEventListener('click', () => { paso(1); quieta(); });
$('#pausa').addEventListener('click', () => { pausa = !pausa; const b = $('#pausa'); b.setAttribute('aria-label', pausa ? 'Seguir pasando los looks' : 'Pausar'); b.replaceChildren(ico(pausa ? 'play' : 'pausa')); quieto = 0; arrancar(); });
new ResizeObserver(() => activo && medir()).observe(tab); document.addEventListener('visibilitychange', arrancar);

window.Pasarela = { pintar, alInicio() { meta = pos = 0; firma = ''; }, ira(l) { const i = looks.findIndex(x => Datos.claveLook(x) === Datos.claveLook(l)); if (i >= 0) ir(meta + cerca(i)); }, marcar, prender(si) { activo = si; if (si) { medir(); marcar(); } } };
}
