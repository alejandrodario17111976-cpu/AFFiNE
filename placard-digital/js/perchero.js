/* Mi ropa: el perchero curvo. Las prendas cuelgan de costado, se balancean al deslizar y giran para mostrarse de frente. */
{
const { $, h, ico, entre } = U;
const seccion = $('#v-ropa'), vista = $('#escaparate'), tabs2 = $('#tar-sec'), zona = $('#perchero'), svg = $('#riel-svg'), capa = $('#colgadas'), tabs = $('#secciones'), pista = $('#pista'), rotulo = $('#rotulo'), qv = $('#ficha');
const PC = { sag: 60, gap: 134, gs: .44, ini: 110 }, CEL = { sag: 24, gap: 98, gs: .41, ini: 70 };
let P = PC, u = 1, An = 0, Al = 0, tope = 0, s = .3, alto = 500, g = [], xs = [], largo = 0, sec = 'todas', busca = '', firma = '';
let meta = 0, cur = 0, vel = 0, hov = -1, arrastra = null, activo = false, ultimo = 0, entro = false;

const rielY = x => { const t = (x - An / 2) / (An / 2); return tope + P.sag * u * (1 - t * t); };

/* ---------- qué se cuelga ---------- */
const filtrar = () => {
  const S = Prendas.SECCIONES, T = Prendas.TIPOS;
  const base = sec === 'descartadas' ? Datos.descartadas() : Datos.activas();
  const pasa = p => (sec === 'todas' || sec === 'descartadas' || (sec === 'favoritas' ? p.favorita : T[p.tipo].sec === sec));
  const orden = Object.keys(S), l = base.filter(pasa).sort((a, b) => orden.indexOf(T[a.tipo].sec) - orden.indexOf(T[b.tipo].sec));
  if (sec !== 'todas') return l;
  const r = []; let k = ''; for (const p of l) { if (T[p.tipo].sec !== k) { k = T[p.tipo].sec; r.push({ sep: k, nombre: S[k][0] }); } r.push(p); } return r;
};

const pintarTabs = () => {
  const S = Prendas.SECCIONES, T = Prendas.TIPOS, a = Datos.activas(), n = {}; a.forEach(p => n[T[p.tipo].sec] = (n[T[p.tipo].sec] || 0) + 1);
  const l = [['todas', 'Todo', a.length], ...Object.keys(S).filter(k => n[k]).map(k => [k, S[k][0], n[k]]), ['favoritas', 'Favoritas', a.filter(p => p.favorita).length], ['descartadas', 'Descartadas', Datos.descartadas().length]].filter(x => x[2] || x[0] === 'todas' || x[0] === sec);
  if (!l.some(x => x[0] === sec)) sec = 'todas';
  const f = JSON.stringify([l, sec]); if (tabs.dataset.f === f) return; tabs.dataset.f = f;
  for (const t of [tabs, tabs2]) { t.replaceChildren(...l.map(([v, n, c]) => h('button', { value: v, 'aria-pressed': String(v === sec) }, n, h('span.cant', String(c))))); t.dataset.veLista ? VE.pastilla(t) : VE.pestanas(t); }
  $('#cuantas').textContent = a.length === 1 ? 'Una prenda' : a.length + ' prendas en ' + Object.keys(n).length + (Object.keys(n).length === 1 ? ' sección' : ' secciones');
};

const vaciar = l => {
  const vacio = $('#vacio-ropa'); vacio.hidden = !!l.length; if (!l.length) vacio.replaceChildren(h('p', Datos.modo === 'cargando' ? 'Abriendo tu placard…' : sec === 'descartadas' ? 'No descartaste ninguna prenda.' : 'Este perchero está vacío.'), Datos.modo !== 'cargando' && h('button.pri', { onclick: () => Agregar.abrir() }, ico('mas'), 'Agregar prenda'));
};

const pintar = fuerza => {
  pintarTabs(); pintarTarjetas(); const l = filtrar(), f = JSON.stringify([sec, l.map(p => p.sep || [p.id, p.tipo, p.color, p.estampa, p.textura, p.foto, p.talle, p.nombre])]);
  if (f === firma && !fuerza) { U.marcas(vista); if (!l.length) vaciar(l); return; } firma = f;
  hov = -1; g = l.map((p, i) => {
    if (p.sep) { const e = h('div.g.sep', h('div.caida', h('div.vaiven', h('button.crudo.disco', { onclick: () => irA(p.sep), 'aria-label': 'Ver solo ' + p.nombre }, h('span', p.nombre))))); return { p, e, sep: true, a: 0, av: 0, off: 0, v: e.querySelector('.vaiven') }; }
    const img = h('img', { alt: '', draggable: 'false', decoding: 'async' }), et = h('span.etq', { style: { '--gira': [-5, 4, -3, 6, -4, 3, -6][i % 7] + 'deg' } }, p.talle ? h('b', p.talle) : null, ico('corazon'));
    const e = h('div.g', h('div.sombra'), h('div.caida', h('div.vaiven', h('div.alza', img, et))), h('button.crudo.toca', { 'aria-label': p.nombre + ', ' + U.detalle(p) }));
    const o = { p, e, img, et, a: 0, av: 0, off: 0, w: 600, h: 800, v: e.querySelector('.vaiven'), b: e.querySelector('.toca') };
    o.b.addEventListener('pointerenter', ev => { if (ev.pointerType === 'mouse') { sobre = o; seguir(ev); } });
    o.b.addEventListener('pointerleave', () => { if (sobre === o) { sobre = null; clearTimeout(espera); } });
    o.b.addEventListener('focus', () => { if (o.b.matches(':focus-visible')) { mirar(g.indexOf(o)); meta = entre(xs[g.indexOf(o)] - An / 2, 0, largo); } });
    o.b.addEventListener('pointerup', ev => { o.tacto = ev.pointerType !== 'mouse'; });
    o.b.addEventListener('click', () => { if (arrastra?.movio) return; const j = g.indexOf(o); if (o.tacto && hov !== j) { o.tacto = false; return mirar(j); } abrir(o); });
    Figura.colgada(p).then(r => { img.src = r.url; o.w = r.w; o.h = r.h; medir(o); }).catch(() => {});
    return o;
  });
  capa.replaceChildren(...g.map(o => o.e)); medidas(); meta = cur = entre(cur, 0, largo);
  vaciar(l);
  U.marcas(vista); sobre = ancla = null; rotular(); if (entro) entrar(); arrancar();
};
const irA = k => { sec = k; cur = meta = 0; for (const t of [tabs, tabs2]) { const b = U.$$('button', t).find(x => x.value === k); if (b) VE.elegir(t, b); } entro = true; pintar(true); };

/* ---------- tarjetas: para mirar qué hay, sin botones adentro ---------- */
const lista = $('#tar-lista'), hechas = new Map(), llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tarjeta = id => { const t = hechas.get(id); return t?.li.isConnected ? { p: Datos.prenda(id) || t.p, img: t.img, e: t.img, b: t.b, tarjeta: true } : null; };
const buscables = p => llano([p.nombre, U.detalle(p), Reglas.detalle(p), { liso: 'liso lisa', textura: 'textura', estampado: 'estampado estampada' }[Reglas.tela(p)], Prendas.SECCIONES[Prendas.TIPOS[p.tipo].sec][0], ['', 'fresca', 'media estacion', 'abrigada'][p.abrigo || 0], p.favorita ? 'favorita' : ''].join(' '));
const hueso = () => h('li.t-ropa.cargando', { 'aria-hidden': 'true' }, h('div.t-foto'), h('div.t-pie', h('i.hueso'), h('i.hueso.corto')));
const pintarTarjetas = () => {
  const n = $('#tar-n'), vacio = $('#tar-vacio'); lista.setAttribute('aria-busy', Datos.modo === 'cargando');
  if (Datos.modo === 'cargando') { if (!lista.children.length) lista.replaceChildren(...Array.from({ length: 10 }, hueso)); n.textContent = 'Abriendo tu placard…'; return; }
  const q = llano(busca).split(/\s+/).filter(Boolean), l = filtrar().filter(p => !p.sep && (!q.length || q.every(x => buscables(p).includes(x)))), cuantas = l.length === 1 ? 'Una prenda' : (l.length || 'Ninguna') + (l.length ? ' prendas' : ' prenda');
  n.textContent = q.length ? `${cuantas} con “${busca.trim()}”` : cuantas;
  const vistas = l.map(p => {
    const f = JSON.stringify([p.tipo, p.color, p.color2, p.estampa, p.textura, p.foto, p.talle, p.nombre, p.favorita]); let t = hechas.get(p.id); if (t?.f === f) return t.li;
    const img = U.img(p), b = h('button.crudo.t-toca', { 'aria-label': 'Ver ' + p.nombre + ', ' + U.detalle(p), onclick: () => abrir(tarjeta(p.id)) }), [tipo, ...resto] = U.detalle({ ...p, talle: '' }).split(' · ');
    const li = h('li.t-ropa', h('div.t-foto', img, p.talle ? h('span.insignia', p.talle) : null, p.favorita ? h('span.insignia.fav', { 'aria-label': 'Favorita', role: 'img' }, ico('corazon')) : null), h('div.t-pie', h('b', p.nombre), h('span', tipo === p.nombre ? resto.join(' · ') : [tipo, ...resto].join(' · '))), b);
    hechas.set(p.id, { f, li, img, b, p }); return li;
  });
  if (vistas.length !== lista.children.length || vistas.some((e, i) => lista.children[i] !== e)) lista.replaceChildren(...vistas);
  vacio.hidden = !!l.length; if (!l.length) vacio.replaceChildren(h('p', q.length ? `No encontré nada con “${busca.trim()}”. Probá con el color, el tipo de prenda o el talle.` : 'Acá todavía no hay ropa.'), q.length ? h('button', { onclick: () => { limpiar(); pintarTarjetas(); $('#busca').focus(); } }, 'Ver todo') : h('button', { onclick: () => Agregar.abrir() }, ico('mas'), 'Agregar prenda'));
};
const limpiar = () => { $('#busca').value = busca = ''; };
const bajar = () => $('#tarjetas').scrollIntoView({ behavior: U.calma() ? 'auto' : 'smooth', block: 'start' });
$('#busca').addEventListener('input', e => { busca = e.target.value; if (busca.trim() && sec !== 'todas') irA('todas'); else pintarTarjetas(); }); /* busca en todo el placard */
$('#buscar-ropa').addEventListener('submit', e => { e.preventDefault(); if (!busca.trim()) return $('#busca').focus(); $('#busca').blur(); bajar(); });
$('#ver-tarjetas').addEventListener('click', bajar); $('#ver-buscar').addEventListener('click', () => { $('#busca').focus({ preventScroll: true }); bajar(); });

/* ---------- medidas ---------- */
const medir = o => {
  if (o.sep) return; const k = Math.min(s, alto / o.h), w = o.w * k, a = o.h * k; o.img.style.width = w + 'px'; o.img.style.height = a + 'px'; o.img.style.left = -w / 2 + 'px'; o.e.style.setProperty('--alto', a + 'px'); o.e.style.setProperty('--ancho', w * .62 + 'px'); o.e.style.setProperty('--crece', Math.min(1.15, Math.max(1, alto * 1.01 / a)).toFixed(3));
  o.b.style.width = P.gap * u + 'px'; o.b.style.left = -P.gap * u / 2 + 'px'; o.b.style.height = a + 'px';
};
const medidas = () => {
  An = vista.clientWidth; Al = vista.clientHeight; if (!An || !Al) return; const cel = An <= 820; P = cel ? CEL : PC; u = cel ? Math.min(An / 390, 1.5) : Math.min(1.25, Math.max(.72, Math.min(An / 1440, Al / 820)));
  const pie = $('#pie-ropa').offsetHeight, cab = $('#cab-ropa').offsetHeight; tope = cab + 26 * u; const suelo = Al - pie;
  alto = Math.max(160, suelo - tope - P.sag * u - 14); s = Math.min(P.gs * u, alto / 960); /* lo muy largo se achica apenas para no tocar el piso */
  zona.style.setProperty('--u', u + 'px'); zona.style.setProperty('--paso', P.gap * u + 'px');
  let x = P.ini * u; xs = g.map((o, i) => { const r = x + (o.sep ? 0 : 0); x += (o.sep ? .74 : 1) * P.gap * u; return r; }); largo = Math.max(0, x - P.gap * u + P.ini * u - An);
  if (x < An) { const c = (An - (x - P.gap * u + P.ini * u)) / 2; xs = xs.map(v => v + c); }
  meta = entre(meta, 0, largo); g.forEach(medir);
  /* el riel y, debajo, el interior del placard */
  const a = rielY(0), m = 2 * rielY(An / 2) - a, d = `M0 ${a}Q${An / 2} ${m} ${An} ${a}`; svg.setAttribute('viewBox', `0 0 ${An} ${Al}`);
  $('#interior').setAttribute('d', d + `V${suelo}Q${An / 2} ${suelo + 18 * u} 0 ${suelo}Z`); $('#r-sombra').setAttribute('d', d); $('#r-tubo').setAttribute('d', d); $('#r-luz').setAttribute('d', d);
  svg.style.setProperty('--g1', 3 * u); svg.style.setProperty('--g2', 5.6 * u); svg.style.setProperty('--g3', 1.2 * u);
  $('#g-tubo').setAttribute('y1', a - 3); $('#g-tubo').setAttribute('y2', rielY(An / 2) + 3); arrancar();
};

/* ---------- un cuadro ---------- */
const arrancar = () => { if (activo && !vista.hidden && !vivo) { ultimo = performance.now(); vivo = requestAnimationFrame(cuadro); } };
let vivo = 0;
const cuadro = t => {
  vivo = 0; const calma = U.calma(), dt = Math.min(3, (t - ultimo) / 16.667 || 1); ultimo = t; const antes = cur;
  cur += (meta - cur) * (calma ? 1 : 1 - (1 - .085) ** dt); if (Math.abs(meta - cur) < .05) cur = meta; vel = (cur - antes) / dt;
  let mueve = Math.abs(vel) > .02; const obj = entre(-vel * .22, -7, 7);
  for (let i = 0; i < g.length; i++) {
    const o = g[i], d = hov < 0 || i === hov ? 0 : i - hov, n = Math.abs(d), q = Math.sign(d) * ([0, 54, 26, 10][n] || 0) * u * (P === CEL ? .62 : 1);
    o.off += (q - o.off) * (calma ? 1 : 1 - .84 ** dt); if (Math.abs(q - o.off) > .2) mueve = true;
    const x = xs[i] - cur + o.off, fuera = x < -260 * u || x > An + 260 * u; if (o.fuera !== fuera) { o.fuera = fuera; o.e.style.visibility = fuera ? 'hidden' : ''; } if (fuera) continue;
    o.e.style.transform = `translate3d(${x.toFixed(2)}px,${(rielY(x) - 3 * u).toFixed(2)}px,0)`;
    if (!calma) { o.av += (obj - o.a) * .05 * dt; o.av *= .88 ** dt; o.a += o.av * dt; if (Math.abs(o.av) + Math.abs(o.a) > .015) mueve = true; o.v.style.transform = `rotate(${o.a.toFixed(3)}deg)`; }
  }
  const pr = largo ? cur / largo : 0; pista.firstElementChild.style.left = pr * 42 + '%'; pista.hidden = !largo;
  if (mueve || arrastra) vivo = requestAnimationFrame(cuadro);
};

/* ---------- triángulo seguro ----------
   De la prenda a sus botones el mouse baja en diagonal y cruza otras prendas. Mientras va hacia los botones
   (adentro del triángulo que forman el mouse y el rótulo), las que cruza no le sacan el lugar. */
let sobre = null, espera = 0, ancla = null;
const enTri = (p, a, b, c) => { const l = (q, r) => (p.x - r.x) * (q.y - r.y) - (q.x - r.x) * (p.y - r.y), s = [l(a, b), l(b, c), l(c, a)]; return !(s.some(v => v < 0) && s.some(v => v > 0)); };
const vaALosBotones = p => { if (hov < 0 || !ancla || !rotulo.classList.contains('hay')) return false; const r = $('#rotulo-prenda').getBoundingClientRect(), i = r.left - 16, d = r.right + 16, a = r.top - 16, b = r.bottom; return p.y > ancla.y && [[{ x: i, y: a }, { x: d, y: a }], [{ x: i, y: a }, { x: d, y: b }], [{ x: d, y: a }, { x: i, y: b }]].some(([m, n]) => enTri(p, ancla, m, n)); };
const seguir = e => {
  if (!sobre || arrastra?.movio) return; const p = { x: e.clientX, y: e.clientY }, i = g.indexOf(sobre); clearTimeout(espera);
  if (i === hov) { ancla = p; return; }
  if (vaALosBotones(p)) espera = setTimeout(() => { if (sobre) { ancla = p; mirar(g.indexOf(sobre)); } }, 280); else { ancla = p; mirar(i); }
};
zona.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') seguir(e); });

/* ---------- mirar de frente ---------- */
const rotular = () => {
  const o = g[hov], c = $('#rotulo-prenda'), a = $('#pista-texto'); rotulo.classList.toggle('hay', !!o);
  if (!o || o.sep) { a.textContent = U.mouse() ? 'Arrastrá para recorrerlo. Pasá el mouse por una prenda para verla de frente' : 'Tocá una prenda para verla de frente. Otra vez para abrirla'; return; }
  const p = o.p, fuera = p.estado === 'descartada';
  c.replaceChildren(h('div.txt-prenda', h('b', p.nombre), h('span', U.detalle(p))), h('div.acc',
    fuera ? h('button.chico', { onclick: () => estado(p, 'activa') }, ico('volver'), 'Devolver') : [U.corazon(p, 'prenda'), U.botonBolso(p, () => o.img), h('button.crudo.tirar', { 'aria-label': 'Descartar ' + p.nombre, 'data-tip': 'Descartar', onclick: () => estado(p, 'descartada', o) }, ico('tacho'))]));
};
const mirar = i => { if (hov === i) return; g[hov]?.e.classList.remove('hov'); hov = i; g[i]?.e.classList.add('hov'); rotular(); arrancar(); };

const estado = (p, e, o) => {
  const hacer = () => U.alInstante('estado:' + p.id, () => Datos.guardar('prendas', { ...Datos.prenda(p.id), estado: e }), { suma: false });
  const caer = o && !U.calma() ? o.e.querySelector('.caida').animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px) rotate(9deg)', opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.55,0,.9,.5)' }).finished : Promise.resolve();
  caer.catch(() => {}).then(() => { entro = false; hacer(); U.aviso(e === 'descartada' ? 'La sacaste del placard. Queda en Descartadas' : 'Volvió a tu placard', { accion: 'Deshacer', al: () => estado(Datos.prenda(p.id), e === 'descartada' ? 'activa' : 'descartada') }); });
};

/* ---------- entrada: las prendas caen en sus ganchos ---------- */
const entrar = () => {
  entro = false; if (U.calma()) return; let k = 0;
  g.forEach((o, i) => { if (xs[i] - cur > An + 60) return; const d = Math.min(k++, 22) * 55; o.e.querySelector('.caida').animate([{ transform: 'translateY(-42px)', opacity: 0, filter: 'blur(6px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 620, delay: d, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' }); setTimeout(() => { o.av += i % 2 ? 1.6 : -1.6; arrancar(); }, d + 420); });
};

/* ---------- ficha de una prenda ---------- */
let ab = null, vuelta = 0;
const lugarFoto = () => { const c = $('#ficha-foto').getBoundingClientRect(), k = Math.min(c.width * .92 / ab.w, (c.height * .98) / ab.h, 1.02); return { k, x: c.left + c.width / 2, y: c.top + Math.min(24, c.height * .03) }; };
const colocar = () => { const f = $('#ficha-img'), l = lugarFoto(); f.style.width = ab.w * l.k + 'px'; f.style.height = ab.h * l.k + 'px'; f.style.left = l.x - ab.w * l.k / 2 + 'px'; f.style.top = l.y + 'px'; $('#vara').style.cssText = `left:${l.x}px;height:${l.y + 4}px`; return l; };
const info = () => {
  const p = Datos.prenda(ab.p.id); if (!p) return cerrar(); const lista = g.filter(o => !o.sep), n = lista.findIndex(o => o.p.id === p.id) + 1, fuera = p.estado === 'descartada', van = fuera ? [] : Estilos.combinaCon(p, Datos.activas());
  $('#ficha-info').replaceChildren(...[
    n ? h('p.cuenta', `${n} de ${lista.length}`) : null, h('h2', p.nombre), h('p.det', U.detalle(p) + ['', ' · fresca', ' · de media estación', ' · abrigada'][p.abrigo || 0] + (Reglas.detalle(p) ? ' · ' + Reglas.detalle(p) : '')),
    fuera ? h('div.fila', h('button.pri.grande', { onclick: () => { cerrar(); estado(p, 'activa'); } }, ico('volver'), 'Devolver al placard'), p.id.startsWith('ej-') ? null : h('button.grande', { onclick: () => borrar(p) }, ico('tacho'), 'Borrar para siempre')) : [
      h('div.fila', h('button.pri.grande.ancho', { 'data-clave': 'bolso:' + p.id, 'data-no': 'Agregar al bolso', 'data-si': 'Está en el bolso', onclick: () => { const suma = !Datos.enBolso(p.id); if (U.alBolso(p.id, $('#ficha-img')) && suma) setTimeout(() => cerrar(true), 60); } }, ico('bolso'), h('span.txt')), U.corazon(p, 'prenda', { clase: 'gran' })),
      h('div.acciones', h('button', { onclick: () => { cerrar(true); location.hash = 'probador'; Probador.poner(p); } }, ico('vestidor'), 'Probármela'), h('button', { onclick: () => Agregar.sacar(p) }, ico('camara'), p.foto ? 'Sacar otra foto' : 'Sacar una foto'), h('button', { onclick: () => Agregar.reemplazar(p) }, ico('fotos'), 'Reemplazar foto'), h('button', { onclick: () => Agregar.editar(Datos.prenda(p.id) || p) }, ico('lapiz'), 'Editar'), h('button', { onclick: () => { cerrar(); setTimeout(() => estado(p, 'descartada', g.find(o => o.p.id === p.id)), 380); } }, ico('tacho'), 'Descartar')),
      van.length ? h('div.van', h('h3', 'Va bien con'), Reglas.consejo(p) ? h('p.ayuda.chica', Reglas.consejo(p)) : null, h('div.minis', van.map(q => h('button.crudo.mini', { 'aria-label': 'Ver ' + q.nombre, onclick: () => { const o = g.find(x => x.p.id === q.id); cambiar(o || { p: q }); } }, U.img(q), h('span', q.nombre))))) : null],
  ].flat().filter(Boolean)); U.marcas(qv);
};
/* lo que se ve de la prenda: su foto o, si es dibujada, con qué está dibujada */
const cara = async p => p.foto ? await Datos.urlFoto(p) : [p.tipo, p.color, p.color2, p.estampa, p.textura].join();
let viene = '';
/* si la foto cambió con la ficha abierta (la reemplazaron, o no se pudo guardar y volvió la anterior), la ficha la cambia también */
const alDia = () => setTimeout(async () => {
  if (!qv.classList.contains('on')) return; const id = ab.p.id, p = Datos.prenda(id); if (!p) return cerrar(true);
  const c = await cara(p); if (ab.p.id !== id || c === ab.cara || c === viene || !qv.classList.contains('on')) return; viene = c; await cambiar({ p });
}, 0);
const cargarFicha = async o => { const c = await cara(o.p); ab = o.w ? { ...o } : { p: o.p, ...(await Figura.colgada(o.p)) }; ab.cara = c; viene = ''; $('#ficha-img').src = ab.url || o.img.src; info(); };
const cambiar = async o => { await cargarFicha(o); colocar(); if (!U.calma()) $('#ficha-img').animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.22,1,.36,1)' }); };
let origen = null;
/* desde dónde sale (o adónde vuelve) la foto grande; la tarjeta deja aire a los costados, así que ahí manda el lado más corto */
const volar = (r, d, o) => { let x = r.width / d.width, y = r.height / d.height; if (o.tarjeta) x = y = Math.min(x, y); return `translate(${r.left + (r.width - d.width * x) / 2 - d.left}px,${r.top + (r.height - d.height * y) / 2 - d.top}px) scale(${x},${y})`; };
const abrir = async o => {
  const v = ++vuelta, r = o.img?.getBoundingClientRect(); origen = o; await cargarFicha(o.tarjeta ? { p: o.p } : o); if (v !== vuelta) return;
  qv.hidden = false; document.body.classList.add('con-ficha'); U.$$('#v-ropa,header,nav.abajo').forEach(e => e.inert = true); colocar(); const f = $('#ficha-img'), d = f.getBoundingClientRect(); f.getAnimations().forEach(a => a.cancel());
  if (r?.width && !U.calma()) { o.e.style.opacity = 0; f.animate([{ transform: volar(r, d, o), opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' }); }
  requestAnimationFrame(() => qv.classList.add('on')); $('#ficha-cerrar').focus({ preventScroll: true });
};
const cerrar = directo => {
  if (qv.hidden) return; const v = ++vuelta, o = origen?.tarjeta ? tarjeta(origen.p.id) : g.find(x => x.p.id === origen?.p.id), f = $('#ficha-img'), r = o?.img?.getBoundingClientRect(), d = f.getBoundingClientRect(); qv.classList.remove('on'); document.body.classList.remove('con-ficha'); U.$$('#v-ropa,header,nav.abajo').forEach(e => e.inert = false);
  const fin = () => { if (v !== vuelta) return; qv.hidden = true; f.getAnimations().forEach(a => a.cancel()); if (origen?.e) origen.e.style.opacity = ''; if (o) { o.e.style.opacity = ''; o.b.focus({ preventScroll: true }); } };
  if (U.calma() || directo || !r?.width || o.fuera) { setTimeout(fin, directo ? 260 : 0); if (directo) f.style.opacity = 0, setTimeout(() => f.style.opacity = '', 300); if (o && !o.tarjeta && !U.calma()) { o.av += 1.4; arrancar(); } return; }
  f.animate([{ transform: 'none', opacity: 1 }, { transform: volar(r, d, o), opacity: .2 }], { duration: 520, easing: 'cubic-bezier(.55,0,.2,1)', fill: 'forwards' }).finished.then(fin, fin);
};
let seguro = 0;
const borrar = p => { const b = U.$$('#ficha-info button').find(x => x.textContent.includes('Borrar') || x.textContent.includes('Tocá')); if (Date.now() - seguro > 5000) { seguro = Date.now(); b.lastChild.textContent = 'Tocá otra vez para borrar'; return; } seguro = 0; cerrar(true); U.alInstante('borra:' + p.id, () => Datos.borrar('prendas', p.id).then(() => Datos.borrarFoto(p.foto)), { suma: false }); U.aviso('Prenda borrada'); };
$('#ficha-cerrar').addEventListener('click', () => cerrar());

/* ---------- entrada de dedo, mouse, rueda y teclado ---------- */
zona.addEventListener('pointerdown', e => { if (e.button) return; arrastra = { x: e.clientX, m: meta, movio: false, t: performance.now(), ux: e.clientX, v: 0, id: e.pointerId }; });
addEventListener('pointermove', e => { const a = arrastra; if (!a || e.pointerId !== a.id || a.suelto) return; const dx = e.clientX - a.x, t = performance.now(); if (!a.movio && Math.abs(dx) > 6) { a.movio = true; zona.classList.add('arrastra'); mirar(-1); } if (a.movio) { meta = entre(a.m - dx * 1.15, 0, largo); a.v = (e.clientX - a.ux) / Math.max(1, t - a.t) * .6 + a.v * .4; a.ux = e.clientX; a.t = t; arrancar(); } });
const soltar = e => { const a = arrastra; if (!a || e.pointerId !== a.id) return; a.suelto = true; if (a.movio && performance.now() - a.t < 90) meta = entre(meta - a.v * 260, 0, largo); zona.classList.remove('arrastra'); setTimeout(() => { arrastra = null; }, 0); arrancar(); };
addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
/* de costado mueve el perchero; hacia abajo baja la página, que ahí están las tarjetas */
vista.addEventListener('wheel', e => { const x = e.shiftKey ? e.deltaX || e.deltaY : e.deltaX; if (e.ctrlKey || e.target.closest('#secciones') || Math.abs(x) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return; e.preventDefault(); meta = entre(meta + x * .9, 0, largo); arrancar(); }, { passive: false });
addEventListener('keydown', e => { if (!activo || e.target.closest('input,textarea,select,dialog')) return; if (!qv.hidden) { if (e.key === 'Escape') cerrar(); return; } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { meta = entre(meta + (e.key === 'ArrowRight' ? 1 : -1) * P.gap * u, 0, largo); arrancar(); } });
qv.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const l = U.$$('button', qv), a = l[0], z = l.at(-1); if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
for (const t of [tabs, tabs2]) t.addEventListener('ve-cambio', e => { limpiar(); irA(e.detail.valor); });
new ResizeObserver(() => { if (activo) { medidas(); if (!qv.hidden && ab) colocar(); } }).observe(vista);

window.Perchero = {
  pintar, alDia, pasarA(id) { if (qv.hidden) return; const p = Datos.prenda(id); if (origen?.e) origen.e.style.opacity = ''; origen = { p, tarjeta: origen?.tarjeta }; ab = { ...ab, p }; alDia(); }, info: () => { if (!qv.hidden) info(); }, mostrar(id) { limpiar(); const i = g.findIndex(o => o.p.id === id); if (i < 0) return; meta = entre(xs[i] - An / 2, 0, largo); mirar(i); arrancar(); }, irA,
  prender(si) { activo = si; if (si) { entro = true; medidas(); if (g.length) entrar(); arrancar(); } else if (!qv.hidden) cerrar(true); },
};
}
