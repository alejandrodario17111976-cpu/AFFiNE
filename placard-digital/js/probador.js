/* Probador: el maniquí en el centro y tarjetas de vidrio en arco. Al frenar en una, una línea de luz lo viste con eso. */
{
const { $, h, ico, entre, mod } = U;
const vista = $('#v-probador'), esc = $('#estudio'), arco = $('#arco'), tabs = $('#tabs-prob'), mod1 = $('#maniqui'), act = $('#m-act'), nva = $('#m-nva'), scan = $('#scan'), rejilla = $('#rejilla'), marcas = $('#marcas-p'), ficha = $('#ficha-prob'), panel = $('#panel-prob');
const T = () => Prendas.TIPOS, capaDe = p => T()[p.tipo].capa;
const CAPAS = [['outfits', 'Outfits'], ['arriba', 'Arriba'], ['abrigo', 'Abrigos'], ['abajo', 'Abajo'], ['entero', 'Vestidos'], ['calzado', 'Calzado'], ['accesorio', 'Accesorios']];
const LUCES = [['estudio', 'Luz de estudio'], ['manana', 'Luz de mañana'], ['tarde', 'Luz de tarde'], ['noche', 'Luz de noche']];
let puesto = null, hist = [], hi = -1, tabA = 'outfits', items = [], cs = [], N = 0, vueltas = true, pos = 0, meta = 0, intro = 0, An = 0, Al = 0, CW = 200, activo = false, vivo = 0, drag = null, tocado = false, sx = 0, sy = 0, px = 0, py = 0, firma = '', zoom = false, luz = 0, filtro = 'todos', abierta = '', ficha1 = 0, grillaF = '';

const lista = () => (puesto || []).map(Datos.prenda).filter(p => p && p.estado !== 'descartada');
const lookPuesto = () => { const ids = lista().map(p => p.id), k = Datos.claveLook({ prendas: ids }), l = Looks.todos().find(x => Datos.claveLook(x) === k); return l || { nombre: nombrar(), prendas: ids, porque: '', origen: 'mio' }; };
const nombrar = () => { const c = [...new Set(lista().filter(p => capaDe(p) !== 'accesorio').map(p => Estilos.nombreColor(Prendas.colorDe(p))))].slice(0, 2); return c.length ? Estilos.mayus(c.join(' y ')) : 'Mi look'; };

/* ---------- vestir ---------- */
const vestir = (ids, { guarda = true, scan: s = true } = {}) => {
  ids = [...new Set(ids)]; const igual = puesto && [...ids].sort().join() === [...puesto].sort().join(); puesto = ids;
  if (guarda && !igual) { hist = hist.slice(0, hi + 1); hist.push(ids); if (hist.length > 60) hist.shift(); hi = hist.length - 1; }
  $('#deshacer').disabled = hi <= 0; $('#rehacer').disabled = hi >= hist.length - 1; pintarFicha(); pintarPanel(); if (activo) mostrar(s && !igual);
};
const con = p => {
  const c = capaDe(p); let l = lista(); if (l.some(q => q.id === p.id)) return l.map(q => q.id);
  if (c === 'accesorio') { l = l.filter(q => q.tipo !== p.tipo); const a = l.filter(q => capaDe(q) === c); if (a.length >= 4) l = l.filter(q => q !== a[0]); }
  else l = l.filter(q => { const k = capaDe(q); return k !== c && !(c === 'entero' && (k === 'arriba' || k === 'abajo')) && !((c === 'arriba' || c === 'abajo') && k === 'entero'); });
  return [...l, p].map(q => q.id);
};
let turno = 0, animes = [];
const mostrar = async conScan => {
  const t = ++turno, ps = lista(), r = await Figura.armar(ps, true).catch(() => null); if (!r || t !== turno) return; pintarMarcas(ps, r.puntos);
  const cero = !act.getAttribute('src'); if (!conScan || U.calma()) { if (!cero || !conScan || U.calma()) { act.src = r.nitida; act.style.opacity = 1; nva.style.clipPath = 'inset(0 0 100% 0)'; return; } }
  animes.forEach(a => a.cancel()); nva.src = r.nitida; await nva.decode?.().catch(() => {}); if (t !== turno) return; const o = { duration: 950, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' };
  if (cero) act.style.opacity = 0;
  /* lo viejo se va por arriba al mismo ritmo, así dos siluetas distintas no se superponen */
  const a = nva.animate([{ clipPath: 'inset(0 -20% 100% -20%)' }, { clipPath: 'inset(0 -20% 0% -20%)' }], o);
  animes = [a, act.animate([{ clipPath: 'inset(0% -20% 0 -20%)' }, { clipPath: 'inset(100% -20% 0 -20%)' }], o),
    rejilla.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)', offset: .5 }, { clipPath: 'inset(100% 0 0 0)' }], { ...o, duration: 1092, fill: 'none' }),
    scan.animate([{ top: '0%', transform: 'scaleX(.2)', opacity: 0 }, { top: '6%', transform: 'scaleX(1)', opacity: 1, offset: .08 }, { top: '94%', transform: 'scaleX(1)', opacity: 1, offset: .92 }, { top: '100%', transform: 'scaleX(.2)', opacity: 0 }], { ...o, fill: 'none' })];
  a.finished.then(async () => { act.src = r.nitida; act.style.opacity = 1; await act.decode?.().catch(() => {}); animes.forEach(x => x.cancel()); }).catch(() => {});
};
const pintarMarcas = (ps, pts) => marcas.replaceChildren(...ps.filter(p => pts[p.id]).map(p => h('button.crudo.marca-p', { style: { left: pts[p.id][0] * 100 + '%', top: pts[p.id][1] * 100 + '%' }, 'aria-label': 'Cambiar ' + p.nombre, onclick: () => abrirTab(capaDe(p)) }, h('em', h('b', p.nombre), ' ' + U.detalle(p)))));

/* ---------- arco de tarjetas ---------- */
const armarArco = () => {
  const act1 = Datos.activas(); items = tabA === 'outfits' ? Looks.todos() : act1.filter(p => capaDe(p) === tabA);
  const f = tabA + JSON.stringify(items.map(x => [x.id, x.nombre, x.prendas, x.color, x.foto, x.estampa])) + Figura.tono; if (f === firma) { U.marcas(arco); return; } firma = f;
  const n = items.length; vueltas = n >= 4; N = vueltas ? n * Math.max(1, Math.ceil(10 / n)) : n;
  const i0 = tabA === 'outfits' ? items.findIndex(l => puesto && Datos.claveLook(l) === Datos.claveLook({ prendas: puesto })) : items.findIndex(p => puesto?.includes(p.id)); pos = meta = Math.max(0, i0); tocado = false;
  cs = Array.from({ length: N }, (_, i) => {
    const x = items[i % n], look = tabA === 'outfits', im = look ? h('img', { alt: '', draggable: 'false' }) : U.img(x); if (look) Figura.armar(Datos.vestir(x)).then(r => { im.src = r.nitida; }).catch(() => {});
    const e = h('div.carta.ve-vidrio.ve-tarjeta', { clase: look ? 'de-look' : '', 'data-cursor': 'Probar' }, h('button.crudo.toda', { 'aria-label': 'Probar ' + x.nombre, tabindex: i < n ? 0 : -1, onclick: () => { if (drag?.movio) return; const c = cs[i]; irA(meta + Math.round(c.u + (pos - meta))); } }), h('div.g', im), h('b.nom', x.nombre), h('span.sub', look ? x.prendas.length + ' prendas' : Estilos.nombreColor(Prendas.colorDe(x)) + (x.talle ? ' · ' + x.talle : '')), U.corazon(x, look ? 'look' : 'prenda'), h('span.ve-destello'));
    return { e, u: 0, s: i * 1.7 };
  });
  arco.replaceChildren(...cs.map(c => c.e)); const v = $('#vacio-prob'); v.hidden = !!n || Datos.modo === 'cargando'; if (!n) v.replaceChildren(h('p', tabA === 'outfits' ? 'Todavía no hay outfits armados.' : 'No tenés nada en esta sección.'), h('button', { onclick: () => Agregar.abrir() }, ico('mas'), 'Agregar prenda'));
  $('#p-ant').hidden = $('#p-sig').hidden = n < 2; medir();
};
const irA = n => { tocado = true; meta = vueltas ? n : entre(n, 0, N - 1); arrancar(); if (U.calma()) pos = meta; };
const medir = () => { An = esc.clientWidth; Al = esc.clientHeight; if (!An) return; const cel = innerWidth < 768; CW = cel ? Math.min(An * .32, 150) : Math.min(An * .165, Al * .3, 230); esc.style.setProperty('--CW', CW + 'px'); arrancar(); };
const XP = [0, .235, .365, .44, .49, .52], XC = [0, .37, .52, .58, .62, .64];
const xAt = a => { const X = innerWidth < 768 ? XC : XP, i = Math.min(4, a | 0); return (a >= 5 ? X[5] : X[i] + (X[i + 1] - X[i]) * (a - i)) * An; };
const arrancar = () => { if (activo && !vivo) vivo = requestAnimationFrame(cuadro); };
const cuadro = t => {
  vivo = 0; const calma = U.calma(); if (!drag?.movio) pos += (meta - pos) * (calma ? 1 : .11); if (Math.abs(meta - pos) < .0005) pos = meta;
  intro = calma ? 1 : Math.min(1, intro + .014); const ie = 1 - (1 - intro) ** 3; sx += (px - sx) * .06; sy += (py - sy) * .06; const cel = innerWidth < 768;
  cs.forEach((c, i) => {
    const u = vueltas ? mod(i - pos + N / 2, N) - N / 2 : i - pos, a = Math.abs(u), sg = Math.sign(u); c.u = u; let s, z, op = 1, ry, bl = 0;
    if (a < 1) { s = .55 + .45 * a; z = -260 * (1 - a); op = a; ry = -sg * 16 * a; } else { s = 1 / (1 + .3 * (a - 1) ** 1.15); z = -110 * (a - 1); ry = -sg * (16 + 9 * Math.min(2, a - 1)); bl = Math.max(0, a - 1.6) * 2.4; }
    const lej = cel ? 1.6 : 3.4; if (a > lej) op = 1 - (a - lej) / .8; op *= ie; const e = c.e; if (op < .01) { if (e.style.visibility !== 'hidden') e.style.visibility = 'hidden'; return; }
    const bob = calma ? 0 : Math.sin(t / 1000 * 1.1 + c.s) * Al * .006 * Math.min(1, a), y = bob - (1 - s) * Al * .04;
    e.style.visibility = ''; e.style.opacity = op.toFixed(3); e.style.filter = bl > .3 && !cel ? `blur(${bl.toFixed(1)}px)` : ''; e.style.zIndex = a < 1 ? 1 : Math.round(100 - 10 * a);
    e.style.transform = `translate(${(sg * xAt(a) * ie).toFixed(1)}px,${y.toFixed(1)}px) perspective(1300px) translateZ(${z.toFixed(0)}px) rotateY(${(ry + sx * 10).toFixed(2)}deg) rotateX(${(-sy * 6).toFixed(2)}deg) scale(${(s * (.6 + .4 * ie)).toFixed(4)})`;
    e.style.pointerEvents = a < .55 ? 'none' : '';
  });
  if (!calma) { $('#pared').style.transform = `translate3d(${(-sx * 22).toFixed(1)}px,${(-sy * 14).toFixed(1)}px,0) scale(${(1.08 - .03 * ie).toFixed(4)})`; $('#fantasma').style.transform = `translate(calc(-50% - ${(sx * 40).toFixed(1)}px),${(-sy * 16).toFixed(1)}px)`; [...$('#fantasma').children].forEach((l, i) => { l.style.transform = `translateY(${((1 - ie) * (60 + 30 * i)).toFixed(1)}px)`; }); }
  /* al frenar en una tarjeta, se la prueba */
  if (tocado && !drag && Math.abs(meta - pos) < .02 && items.length) { tocado = false; const x = items[mod(Math.round(meta), items.length)]; if (tabA === 'outfits') vestir(x.prendas); else { ficha1 = x.id; vestir(con(x)); } }
  /* en compu las tarjetas flotan; en el celu, cuando todo está quieto, se deja de dibujar para cuidar la batería */
  const quieto = pos === meta && intro === 1 && !drag && Math.abs(px - sx) + Math.abs(py - sy) < .002; if (!(quieto && (calma || cel))) vivo = requestAnimationFrame(cuadro);
};
const abrirTab = (k, deDedo) => { tabA = k; const b = U.$$('button', tabs).find(x => x.value === k); if (b && !deDedo) VE.elegir(tabs, b); firma = ''; ficha1 = 0; if (!U.calma()) intro = .25; armarArco(); pintarFicha(); mod1.dataset.zona = zoom ? k : ''; arrancar(); };

/* ---------- ficha de abajo ---------- */
const enFoco = () => { if (tabA === 'outfits') return null; const l = lista(); return l.find(p => p.id === ficha1) || l.filter(p => capaDe(p) === tabA).at(-1) || null; };
let fotoF = '';
const pintarFicha = () => {
  const p = enFoco(), l = lookPuesto(), vacio = !puesto?.length; VE.rodar($('#f-nom'), p ? p.nombre : vacio ? 'Maniquí sin ropa' : l.nombre); VE.rodar($('#f-det'), p ? U.detalle(p) : vacio ? 'Elegí una prenda del arco' : tabA === 'outfits' ? lista().length + ' prendas puestas' : 'Nada puesto en esta sección');
  const im = $('#f-foto img'), poner = u => { if (fotoF === u) return; fotoF = u; im.src = u; if (!U.calma()) im.animate([{ transform: 'translateY(70%) scale(.8)' }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
  if (p) p.foto ? Datos.urlFoto(p).then(poner) : poner(Figura.mini(p)); else Figura.armar(lista()).then(r => { if (!enFoco()) poner(r.nitida); }).catch(() => {});
  $('#f-regla').replaceChildren(...[Reglas.aviso(lista(), { ropa: Datos.activas(), queda: ficha1, alCambiar: a => { vestir(a.prendas); U.aviso(`Cambié ${a.sale.nombre} por ${a.entra.nombre}`); } })].filter(Boolean));
  $('#f-paleta').replaceChildren(...[...new Set(lista().map(q => Prendas.colorDe(q)))].slice(0, 5).map(c => h('i', { style: { background: c }, 'data-tip': Estilos.nombreColor(c) })));
  const acc = $('#f-acc'); acc.replaceChildren(...(p ? [U.corazon(p, 'prenda'), U.botonBolso(p, () => im), h('button.crudo.sacar', { 'aria-label': 'Sacar ' + p.nombre, 'data-tip': 'Sacársela', onclick: () => vestir(puesto.filter(x => x !== p.id)) }, ico('cruz'))] : []));
  const g = $('#f-guardar'); g.dataset.clave = 'look:' + Datos.claveLook({ prendas: lista().map(q => q.id) }); g.disabled = vacio; U.marcas(ficha);
};
$('#f-guardar').addEventListener('click', () => { const ps = lista(); if (ps.length < 2) return U.aviso('Poné al menos dos prendas para guardar el look'); U.favLook(lookPuesto()); });

/* ---------- panel del estudio ---------- */
const categorias = ls => [['todos', 'Todos', 'grilla'], ['fav', 'Favoritos', 'corazon'], ...Object.entries({ diario: 'Diario', trabajo: 'Trabajo', salida: 'Salida', deporte: 'Deporte', evento: 'Evento' }).filter(([k]) => ls.some(l => l.ocasion === k)).map(([k, n]) => [k, n, 'percha'])];
const pintarPanel = () => {
  const ls = Looks.todos(), cats = categorias(ls); if (!cats.some(c => c[0] === filtro)) filtro = 'todos'; const pasan = ls.filter(l => filtro === 'todos' || (filtro === 'fav' ? Datos.lookFav(Datos.claveLook(l)) : l.ocasion === filtro)), k = puesto ? Datos.claveLook({ prendas: puesto }) : '';
  $('#pp-cuantos').textContent = pasan.length === 1 ? '1 look' : pasan.length + ' looks';
  const f = JSON.stringify([filtro, cats, pasan.map(l => [Datos.claveLook(l), l.nombre])]) + Figura.tono;
  if (f !== grillaF) {
    grillaF = f; $('#pp-chips').replaceChildren(...cats.map(([v, n, i]) => h('button.crudo.chip-p', { 'aria-pressed': String(v === filtro), onclick: () => { filtro = v; pintarPanel(); } }, h('span', ico(i)), h('em', n))));
    $('#pp-grilla').replaceChildren(...(pasan.length ? pasan.map((l, i) => { const im = h('img', { alt: '', draggable: 'false' }); Figura.armar(Datos.vestir(l)).then(r => { im.src = r.nitida; }).catch(() => {}); return h('div.celda', { 'data-k': Datos.claveLook(l), style: { '--i': i } }, h('button.crudo.toda', { 'aria-label': 'Probar ' + l.nombre, onclick: () => { vestirLook(l); cerrarPanel(); }, ondblclick: () => U.favLook(l) }), im, h('em', l.nombre), U.corazon(l, 'look')); }) : [h('p.nada', filtro === 'fav' ? 'Todavía no guardaste ninguno. Tocá el corazón de un look y aparece acá.' : 'No hay looks en esta categoría.')]));
  }
  U.$$('.celda', panel).forEach(c => c.classList.toggle('puesta', c.dataset.k === k));
  const ps = lista(); $('#pp-puesto').replaceChildren(...CAPAS.slice(1).map(([c, n]) => { const l = ps.filter(p => capaDe(p) === c), ab = abierta === c; return h('div.fila-a', { clase: ab ? 'abierta' : '' }, h('button.crudo.titulo-a', { 'aria-expanded': String(ab), onclick: () => { abierta = ab ? '' : c; U.$$('.fila-a', panel).forEach((e, i) => { const si = CAPAS[i + 1][0] === abierta; e.classList.toggle('abierta', si); e.firstChild.setAttribute('aria-expanded', si); }); } }, n, h('span', '· ' + l.length), ico('abajo')), h('div.cuerpo-a', h('div', l.length ? l.map(p => { const im = U.img(p); return h('div.pieza', h('span.foto-p', im), h('div.txt-prenda', h('b', p.nombre), h('span', U.detalle(p))), U.botonBolso(p, () => im)); }) : h('p.nada', 'Nada en este look')))); }));
  U.marcas(panel);
};
const abrirPanel = () => { panel.classList.add('on'); $('#grilla-b').setAttribute('aria-expanded', 'true'); }, cerrarPanel = () => { panel.classList.remove('on'); $('#grilla-b').setAttribute('aria-expanded', 'false'); };
$('#grilla-b').addEventListener('click', () => panel.classList.contains('on') ? cerrarPanel() : abrirPanel()); $('#pp-cerrar').addEventListener('click', () => { cerrarPanel(); $('#grilla-b').focus(); });

/* ---------- maniquí ---------- */
const TONOS = [['#e9e1d2', 'Maniquí'], ['#f0cfb4', 'Claro'], ['#d9a47c', 'Medio'], ['#a8714b', 'Tostado'], ['#6b4530', 'Oscuro']];
const cuerpoM = () => ({ alto: 100, ancho: 100, tono: TONOS[0][0], ...(Datos.estado.maniqui || {}) });
const aplicarM = m => { Figura.tono = m.tono; document.documentElement.style.setProperty('--m-ancho', m.ancho / 100); document.documentElement.style.setProperty('--m-alto', m.alto / 100); };
const cambiarM = parte => { const m = { ...cuerpoM(), ...parte }; aplicarM(m); clearTimeout(cambiarM.t); cambiarM.t = setTimeout(() => Datos.guardarEstado({ maniqui: m }).catch(() => U.aviso('No se pudo guardar', { mal: true, accion: 'Reintentar', al: () => Datos.guardarEstado({ maniqui: m }) })), 500); Datos.estado = { ...Datos.estado, maniqui: m }; };
const pintarM = () => { const m = cuerpoM(); aplicarM(m); $('#m-alto').value = m.alto; $('#m-ancho').value = m.ancho; $('#m-tonos').replaceChildren(...TONOS.map(([c, n]) => h('button.crudo.tono', { 'aria-pressed': String(c === m.tono), 'aria-label': n, 'data-tip': n, style: { background: c }, onclick: () => { cambiarM({ tono: c }); pintarM(); firma = ''; armarArco(); pintarPanel(); mostrar(true); } }))); };
$('#m-alto').addEventListener('input', e => cambiarM({ alto: +e.target.value })); $('#m-ancho').addEventListener('input', e => cambiarM({ ancho: +e.target.value }));

/* ---------- herramientas ---------- */
$('#sorpresa').addEventListener('click', () => { const r = Estilos.combinar(Datos.activas(), { ...Looks.op, cantidad: 6 }), l = r[Math.random() * r.length | 0]; if (!l) return U.aviso('Falta ' + (Looks.falta().join(' y ') || 'ropa') + ' para armar un look'); vestir(l.prendas); firma = ''; armarArco(); });
$('#deshacer').addEventListener('click', () => { if (hi > 0) vestir(hist[--hi], { guarda: false }); }); $('#rehacer').addEventListener('click', () => { if (hi < hist.length - 1) vestir(hist[++hi], { guarda: false }); });
$('#acercar').addEventListener('click', e => { zoom = !zoom; e.currentTarget.setAttribute('aria-pressed', zoom); mod1.dataset.zona = zoom ? tabA : ''; });
$('#luz').addEventListener('click', () => { luz = (luz + 1) % LUCES.length; esc.dataset.luz = LUCES[luz][0]; U.aviso(LUCES[luz][1]); });
$('#vaciar').addEventListener('click', () => vestir([]));
$('#p-ant').addEventListener('click', () => irA(meta - 1)); $('#p-sig').addEventListener('click', () => irA(meta + 1));
tabs.addEventListener('ve-cambio', e => abrirTab(e.detail.valor, true));

/* ---------- arrastrar, rueda y teclado ---------- */
const escena = $('#escena-prob');
escena.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.marca-p,.corazon') || !N) return; drag = { x: e.clientX, p: pos, movio: false, v: 0, ux: e.clientX, t: performance.now(), id: e.pointerId }; });
addEventListener('pointermove', e => { if (activo && e.pointerType === 'mouse') { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; } const d = drag; if (!d || e.pointerId !== d.id || d.suelto) return; const dx = e.clientX - d.x, t = performance.now(); if (!d.movio && Math.abs(dx) > 6) { d.movio = true; escena.classList.add('arrastra'); } if (d.movio) { pos = d.p - dx / xAt(1); if (!vueltas) pos = entre(pos, -.35, N - .65); d.v = d.v * .5 + (e.clientX - d.ux) / Math.max(1, t - d.t) * .5; d.ux = e.clientX; d.t = t; } });
const soltar = e => { const d = drag; if (!d || e.pointerId !== d.id) return; d.suelto = true; escena.classList.remove('arrastra'); if (d.movio) irA(Math.round(pos - (performance.now() - d.t < 90 ? d.v * .9 : 0))); setTimeout(() => { drag = null; arrancar(); }, 0); };
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
let rueda = 0, hora = 0; esc.addEventListener('wheel', e => { if (e.ctrlKey || e.target.closest('.panel-prob')) return; e.preventDefault(); rueda += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (Math.abs(rueda) > 60 && performance.now() - hora > 260) { irA(meta + Math.sign(rueda)); rueda = 0; hora = performance.now(); } }, { passive: false });
addEventListener('keydown', e => { if (!activo || e.target.closest('input,select,textarea,dialog,.ve-pestanas')) return; if (e.key === 'ArrowRight') irA(meta + 1); else if (e.key === 'ArrowLeft') irA(meta - 1); else if (e.key === 'Escape') cerrarPanel(); });
new ResizeObserver(() => activo && medir()).observe(esc);

const vestirLook = l => { vestir(l.prendas); if (tabA !== 'outfits') abrirTab('outfits'); else { const i = items.findIndex(x => Datos.claveLook(x) === Datos.claveLook(l)); if (i >= 0) { const n = items.length, d = mod(i - Math.round(meta), n); meta += vueltas ? (d > n / 2 ? d - n : d) : i - meta; tocado = false; arrancar(); } } };
const pintar = () => {
  if (Datos.modo === 'cargando') return; if (puesto) { const v = lista().map(p => p.id); if (v.length !== puesto.length) { puesto = v; hist = [v]; hi = 0; } }
  if (!puesto || (!puesto.length && hi < 0)) { const l = Looks.actuales()[0]; vestir(l ? l.prendas : [], { scan: false }); }
  const hay = new Set(Datos.activas().map(capaDe)), cap = CAPAS.filter(([k]) => k === 'outfits' || hay.has(k)); if (!cap.some(c => c[0] === tabA)) tabA = 'outfits';
  if (tabs.dataset.f !== cap.join()) { tabs.dataset.f = cap.join(); tabs.replaceChildren(...cap.map(([v, n]) => h('button', { value: v, 'aria-pressed': String(v === tabA) }, n))); VE.pestanas(tabs); }
  pintarM(); armarArco(); pintarFicha(); pintarPanel(); if (activo) mostrar(false);
};
window.Probador = {
  pintar, vestirLook, poner(p) { pintar(); ficha1 = p.id; vestir(con(p)); abrirTab(capaDe(p)); ficha1 = p.id; pintarFicha(); }, vestirVarias(ps) { pintar(); let ids = []; const antes = puesto; puesto = []; for (const p of ps) puesto = con(p); ids = puesto; puesto = antes; vestir(ids); abrirTab('outfits'); },
  prender(si) { activo = si; if (si) { if (!U.calma()) intro = 0; if (Datos.modo !== 'cargando') pintar(); medir(); VE.pastilla(tabs); if (puesto) { act.removeAttribute('src'); mostrar(true); } } else { cancelAnimationFrame(vivo); vivo = 0; } },
};
}
