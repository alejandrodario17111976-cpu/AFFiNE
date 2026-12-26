/* Inicio: la portada. Un look de tu placard se viste solo, se separa en prendas con su nombre
   y termina en la fila de looks. Todo sale de lo que hay en el placard, nada es una foto fija.
   La posición depende del scroll, así que al subir se deshace igual. */
{
const { $, $$, h, ico } = U;
const cuento = $('#cuento'), esc = $('#cuento-escena'), papel = $('.in-papel', esc), tit = $('.in-titular', esc), rot = $('.in-rot', esc), fin = $('.in-fin', esc), fig = $('#in-figura'), fila = $('#in-fila'), notas = $('#in-notas');
const seg = (v, a, b) => U.entre((v - a) / (b - a), 0, 1), mez = (a, b, t) => a + (b - a) * t;
const suave = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2, sale = t => 1 - (1 - t) ** 3, plano = t => t * t * (3 - 2 * t);
let activo = false, firma = '', looks = [], piezas = [], cuerpo = null, M = null, s = 0, meta = 0, vivo = 0, antes = 0, nace = 0, usados = '';

/* ---------- qué se muestra ---------- */
/* si con lo cargado todavía no se arma ningún look, la portada usa el placard de ejemplo */
const deEjemplo = l => ({ ...l, _ps: l.prendas.map(i => Estilos.EJEMPLO.find(p => p.id === i)).filter(Boolean) });
const vestir = l => l._ps || Datos.vestir(l);
const elegir = () => { let l = Looks.actuales(); if (!l.length) l = Estilos.LOOKS_EJEMPLO.map(deEjemplo); const mejor = l.reduce((a, b) => vestir(b).length > vestir(a).length ? b : a), otros = l.filter(x => x !== mejor).slice(0, 6), m = otros.length >> 1; return [...otros.slice(0, m), mejor, ...otros.slice(m)].map(x => ({ l: x, yo: x === mejor })); };
/* al lado del color: el calce si la prenda lo tiene; si no, el talle o el color escrito */
const dato = p => { const c = Reglas.calce(p); return c ? 'Calce ' + c : p.talle ? 'Talle ' + p.talle : Estilos.mayus ? Estilos.mayus(Estilos.nombreColor(Prendas.colorDe(p))) : Estilos.nombreColor(Prendas.colorDe(p)); };
const probar = l => { if (l._ps) { location.hash = 'probador'; return; } location.hash = 'probador'; App.ir(); Probador.vestirLook(l); };

const pintar = () => {
  if (Datos.modo === 'cargando') return; pintarEstilo(); looks = elegir();
  const f = looks.map(x => x.l.id + vestir(x.l).map(p => p.id + p.tipo + p.color + (p.foto || '') + p.nombre).join()).join('|') + Figura.tono; if (f === firma) return; firma = f;
  const mio = looks.find(x => x.yo).l, n = looks.length;
  $('h2', fin).textContent = n > 1 ? n + ' looks con la misma ropa' : 'Un look con tu ropa';
  fila.replaceChildren(...looks.map(({ l, yo }) => { const im = yo ? null : h('img', { alt: '', draggable: 'false' }), b = h('button.crudo.in-look', { clase: yo ? 'yo' : '', 'aria-label': 'Probarte ' + l.nombre, onclick: () => probar(l) }, im, h('span', l.nombre)); return b; }));
  Figura.separar(vestir(mio)).then(async r => {
    if (firma !== f) return; const primera = !cuerpo;
    cuerpo = h('div.in-cuerpo', r.cuerpo); fig.replaceChildren(h('i.in-sombra'), cuerpo); piezas = r.piezas.filter(p => p.frente || p.atras).map(p => ({ ...p, els: [p.atras, p.frente].filter(Boolean) }));
    for (const p of piezas) p.els.forEach(e => { e.className = 'in-pieza'; ['left', 'top', 'width', 'height'].forEach((k, i) => { e.style[k] = p.caja[i] * 100 + '%'; }); e === p.atras ? fig.insertBefore(e, cuerpo) : fig.append(e); });
    notas.replaceChildren(...piezas.map(p => (p.nota = h('div.in-nota', h('i'), h('p', h('b', p.p.nombre), h('span', { style: { '--color': Prendas.colorDe(p.p) } }, dato(p.p)))))));
    nace = U.calma() || !primera || s > .02 ? -1e6 : performance.now() + 250; medir(); esc.classList.add('lista'); mover();
    /* el resto de la fila se arma después, para no demorar la entrada */
    $$('.in-look', fila).forEach((b, i) => { const im = $('img', b); if (im) Figura.armar(vestir(looks[i].l)).then(x => { im.src = x.nitida; }).catch(() => {}); });
    demos();
  }).catch(e => console.warn('Portada:', e?.message || e));
};

/* ---------- medidas ---------- */
const PROP = Figura.proporcion;
const medir = () => {
  const W = esc.clientWidth, H = esc.clientHeight; if (!W || !H) return; const css = getComputedStyle(esc), T = parseFloat(css.getPropertyValue('--in-arriba')) || 72, B = parseFloat(css.getPropertyValue('--in-abajo')) || 0, chico = W <= 820;
  const piso = H - B, yA = tit.offsetTop + tit.offsetHeight + (chico ? 16 : 24), hA = Math.max(chico ? 520 : 600, H * (chico ? .72 : .84)), top2 = rot.offsetTop + rot.offsetHeight + 24;
  const hB = Math.max(320, piso - top2 - 24), base = Math.max(hA, hB), top3 = fin.offsetTop + fin.offsetHeight + 16, n = looks.length, pieNom = chico ? 40 : 64;
  const paso = Math.min(chico ? 72 : 184, (W - (chico ? 24 : 96)) / Math.max(n, 1)), hC = Math.min(piso - top3 - pieNom - 16, paso * (chico ? 7.2 : 3.1), 520);
  fig.style.width = base * PROP + 'px'; fig.style.height = base + 'px'; fig.style.left = (W - base * PROP) / 2 + 'px';
  M = { W, H, T, B, chico, base, A: { y: yA, k: hA / base }, B2: { y: top2, k: hB / base }, C: { y: piso - pieNom - hC, k: hC / base }, papelA: { top: yA + hA * .1, w: Math.min(W, hA * PROP * 1.06) } };
  /* separadas: dos columnas a los costados del maniquí. En el celu el maniquí se va y quedan solo las prendas */
  const ps = piezas.map(p => ({ p, cx: (p.caja[0] + p.caja[2] / 2) * hB * PROP, cy: (p.caja[1] + p.caja[3] / 2) * hB, w: p.caja[2] * hB * PROP, h: p.caja[3] * hB }));
  const lados = [[], []], sumas = [0, 0]; for (const x of [...ps].sort((a, b) => b.h - a.h)) { const i = +(sumas[1] < sumas[0]); lados[i].push(x); sumas[i] += x.h; }
  const nota = chico ? 48 : 0, sep = chico ? 8 : 24, ancho = chico ? W / 2 - 24 : Math.min(320, W / 2 - hB * .17 - 208);
  lados.forEach((l, i) => {
    l.sort((a, b) => a.cy - b.cy); const alto = hB - l.length * nota - (l.length - 1) * sep, k = Math.min(chico ? 1.1 : 1, alto / Math.max(1, l.reduce((a, x) => a + x.h, 0))), usado = l.reduce((a, x) => a + x.h * k + nota, 0) + (l.length - 1) * sep; let y = (hB - usado) / 2;
    for (const x of l) {
      const q = Math.min(k, ancho / x.w), hh = x.h * k, X = chico ? W * (i ? .74 : .26) : W / 2 + (i ? 1 : -1) * (hB * .17 + ancho / 2), Y = top2 + y + hh / 2; y += hh + nota + sep;
      const figX = W / 2 - hB * PROP / 2; x.p.va = { x: (X - figX - x.cx) / (hB / base), y: (Y - top2 - x.cy) / (hB / base), k: q, g: (i ? 1 : -1) * (chico ? 1 : 2) };
      const no = x.p.nota; no.className = 'in-nota ' + (chico ? 'abajo' : i ? 'der' : 'izq'); const med = x.w * q / 2;
      no.style.left = (chico ? X : X + (i ? 1 : -1) * (med + 8)) + 'px'; no.style.top = (chico ? Y + x.h * q / 2 + 4 : Y) + 'px';
    }
  });
  /* la fila: los de atrás van un poco más arriba y más chicos */
  $$('.in-look', fila).forEach((b, i) => { const d = i - looks.findIndex(x => x.yo), atras = Math.abs(d) % 2; b._d = d; b.style.setProperty('--h', hC + 'px'); b.style.width = paso + 'px'; b.style.left = W / 2 + d * paso - paso / 2 + 'px'; b.style.bottom = B + pieNom - (chico ? 0 : 56) + 'px'; b.style.setProperty('--at', atras); b.style.zIndex = d ? 3 - atras : 6; });
  /* si la fila no es pareja, se corre para que quede centrada */
  const y = looks.findIndex(x => x.yo), corre = (y - (n - 1) / 2) * paso; $$('.in-look', fila).forEach(b => { b.style.left = parseFloat(b.style.left) + corre + 'px'; }); M.corre = corre;
};

/* ---------- movimiento ---------- */
const ver = (e, o, y = 0) => { e.style.opacity = o; e.style.visibility = o > .01 ? 'visible' : 'hidden'; e.style.transform = y ? `translate3d(0,${y}px,0)` : 'none'; };
const cae = t => t < .7 ? (t / .7) ** 2 : 1 - .03 * Math.sin(Math.PI * (t - .7) / .3);
const mover = () => {
  if (!M) return; const { W, H } = M, ahora = performance.now(), a = suave(seg(s, .02, .24)), abre = v => plano(seg(s, .26 + v, .4 + v)) * (1 - suave(seg(s, .56, .68))), c = suave(seg(s, .7, .88));
  ver(tit, 1 - plano(seg(s, .01, .13)), -a * 120); ver(rot, plano(seg(s, .2, .28)) * (1 - plano(seg(s, .6, .68))), (1 - sale(seg(s, .2, .3))) * 24); ver(fin, plano(seg(s, .76, .86)), (1 - sale(seg(s, .76, .9))) * 24);
  /* el papel de fondo se abre hasta cubrir la pantalla */
  const l = (W - mez(M.papelA.w, W, a)) / 2; papel.style.clipPath = `inset(${mez(M.papelA.top, 0, a)}px ${l}px 0 ${l}px round ${mez(40, 0, a)}px ${mez(40, 0, a)}px 0 0)`;
  const y = mez(mez(M.A.y, M.B2.y, a), M.C.y, c), k = mez(mez(M.A.k, M.B2.k, a), M.C.k, c); fig.style.transform = `translate3d(${M.corre * c}px,${y}px,0) scale(${k})`;
  let quieta = true; const sep = abre(.03);
  if (cuerpo) { cuerpo.style.opacity = M.chico ? 1 - Math.min(1, sep * 1.6) : 1; cuerpo.previousElementSibling.style.opacity = M.chico ? 1 - sep : 1; }
  piezas.forEach((p, i) => {
    const e = abre(i * .012), t = seg(ahora - nace, i * 190, i * 190 + 640), q = cae(t); if (t < 1) quieta = false;
    const tr = `translate3d(${p.va.x * e}px,${p.va.y * e - (1 - q) * M.base * .42}px,0) rotate(${p.va.g * e + (1 - q) * (i % 2 ? 7 : -7)}deg) scale(${mez(1, p.va.k, e)})`; for (const x of p.els) { x.style.transform = tr; x.style.opacity = Math.min(1, t * 5); }
    const o = plano(seg(s, .37 + i * .012, .43 + i * .012)) * (1 - plano(seg(s, .55, .59))); p.nota.style.opacity = o; p.nota.style.visibility = o > .01 ? 'visible' : 'hidden'; p.nota.style.setProperty('--l', o);
  });
  const on = c > .6; fila.inert = !on; $$('.in-look', fila).forEach(b => { const o = plano(seg(s, .74 + Math.abs(b._d) * .015, .84 + Math.abs(b._d) * .015)); b.style.opacity = o; b.style.visibility = o > .01 ? 'visible' : 'hidden'; b.style.setProperty('--sube', (1 - o) * 40 + 'px'); });
  return quieta;
};
const leer = () => { const largo = cuento.offsetHeight - esc.offsetHeight; meta = largo > 40 ? U.entre((scrollY - cuento.offsetTop) / largo, 0, 1) : 0; };
const cuadro = t => {
  const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t; leer(); s += (meta - s) * (1 - Math.exp(-dt / .09)); if (Math.abs(meta - s) < .0004) s = meta;
  const quieta = mover(); vivo = activo && (s !== meta || !quieta) ? requestAnimationFrame(cuadro) : 0;
};
const despertar = () => { if (activo && !vivo) { antes = performance.now(); vivo = requestAnimationFrame(cuadro); } };
addEventListener('scroll', despertar, { passive: true });
/* sobre la franja oscura, las barras de arriba y de abajo pasan a vidrio oscuro */
for (const [q, m] of [['.tapa', '-4% 0px -95% 0px'], ['nav.abajo', '20000px 0px -6% 0px'] /* la franja es lo último de la página: alcanza con que haya empezado */]) new IntersectionObserver(e => $(q).classList.toggle('en-tinta', e.at(-1).isIntersecting), { rootMargin: m }).observe($('.in-banda'));
let ultW = 0; new ResizeObserver(() => { if (!activo) return; medir(); if (esc.clientWidth !== ultW) { ultW = esc.clientWidth; leer(); s = meta; } mover(); despertar(); }).observe(esc);
document.fonts?.ready.then(() => { if (activo) { medir(); mover(); } });

/* ---------- las dos tarjetas: colgar una foto y probarse looks ---------- */
let rielA = 0, turnoB = 0, reloj = 0;
const riel = $('#demo-riel'), vestidor = $('#demo-vestidor');
const demos = () => {
  const ps = Datos.activas().filter(p => ['arriba', 'abrigo', 'entero'].includes(Prendas.TIPOS[p.tipo].capa)), u = ps.length >= 4 ? ps : Estilos.EJEMPLO.filter(p => ['arriba', 'abrigo'].includes(Prendas.TIPOS[p.tipo].capa)), pick = [4, 2, 6, 0, 9, 3, 5, 7].map(i => u[i]).filter(Boolean), f = pick.map(p => p.id + p.color + (p.foto || '')).join() + firma; if (f === usados) return; usados = f;
  const lista = pick.length >= 4 ? pick : u.slice(0, 8);
  riel.replaceChildren(...lista.map((p, i) => { const im = h('img', { alt: '' }); Figura.colgada(p).then(r => { im.src = r.url; }).catch(() => {}); const d = h('div.d-prenda', h('i.d-foto'), im); d._p = p; d._i = i; return d; }));
  vestidor.replaceChildren(...looks.slice(0, 5).map(x => { const im = h('img', { alt: '' }); Figura.armar(vestir(x.l)).then(r => { im.src = r.nitida; }).catch(() => {}); return im; })); rielA = 0; turnoB = 0; pasoA(true); pasoB(true);
};
const pasoA = quieto => {
  const l = [...riel.children], n = l.length; if (!n) return; if (!quieto) rielA++;
  l.forEach(d => { const k = U.mod(d._i - rielA + 3, n) - 3 + (n < 4 ? 1 : 0), era = d._k; d._k = k; d.classList.toggle('salta', era != null && Math.abs(era - k) > 1); d.style.setProperty('--k', k); d.classList.toggle('centro', k === 0); d.classList.toggle('foto', k > 0); });
  const c = l.find(d => d._k === 0); $('#demo-nombre').textContent = ''; clearTimeout(reloj); reloj = setTimeout(() => { if (c) $('#demo-nombre').replaceChildren(h('span', c._p.nombre)); }, quieto && U.calma() ? 0 : 1500);
};
const pasoB = quieto => { const l = [...vestidor.children]; if (!l.length) return; if (!quieto) turnoB++; const i = turnoB % l.length, j = U.mod(i - 1, l.length); l.forEach((im, x) => { im.className = x === i ? (quieto ? 'va fijo' : 'va') : x === j && !quieto ? 'viene' : ''; }); };
let marcha = 0; const correr = si => { clearInterval(marcha); marcha = 0; if (!si || U.calma()) return; let v = 0; marcha = setInterval(() => { v++ % 2 ? pasoB() : pasoA(); }, 1900); };
const mira = new IntersectionObserver(es => es.forEach(e => { e.target.classList.toggle('se-ve', e.isIntersecting); if (e.target.id === 'in-como') correr(activo && e.isIntersecting); }), { rootMargin: '80px' });
mira.observe($('#in-como')); mira.observe($('#in-mas'));

/* ---------- elegí tu estilo: el maniquí se cambia y abajo aparece lo tuyo que va ---------- */
let suEstilo = 'colegial', turnoE = 0, firmaE = '';
const panel = $('.es-panel'), vistos = new Map();
$('#es-lista').append(...Estilos.ESTILOS.filter(e => !e.tendencia).map(e => h('button', { type: 'button', value: e.id }, e.nombre)));
const maniqui = async e => { const k = e.id + Figura.tono; if (!vistos.has(k)) { const im = h('img', { alt: '' }); im.src = (await Figura.armar(e.ps, true)).nitida; await im.decode().catch(() => {}); vistos.set(k, im); } return vistos.get(k); };
const pintarEstilo = cambia => {
  const e = Estilos.estilo(suEstilo), ropa = Datos.activas(), f = suEstilo + Figura.tono + Datos.ejemplo + ropa.map(p => [p.id, p.tipo, p.color, p.estampa, p.foto].join()).join('|'); if (f === firmaE) return; firmaE = f;
  U.$$('#es-lista button').forEach(b => { const si = b.value === suEstilo; b.classList.toggle('crudo', !si); b.setAttribute('aria-pressed', String(si)); });
  $('#es-formula').textContent = e.formula;
  const van = Estilos.deEstilo(e.id, ropa), n = van.length, orden = ['arriba', 'abajo', 'calzado', 'abrigo', 'entero', 'accesorio'], T = Prendas.TIPOS;
  /* una de cada parte del cuerpo primero, para que las miniaturas ya cuenten un look */
  const muestra = van.map(p => [van.filter(q => T[q.tipo].capa === T[p.tipo].capa).indexOf(p) * 10 + orden.indexOf(T[p.tipo].capa), p]).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1]);
  $('#es-minis').replaceChildren(...muestra.map(p => { const im = h('img', { alt: '', loading: 'lazy' }); if (p.foto) Figura.colgada(p).then(r => { im.src = r.url; }).catch(() => {}); else im.src = Figura.mini(p); return h('i', im); }));
  $('#es-cuantas').textContent = !n ? 'Todavía no hay ropa de este estilo en tu placard. Te arma lo más parecido.' : (Datos.ejemplo ? 'En el placard de ejemplo ' : 'En tu placard ') + (n === 1 ? 'hay una prenda que va.' : `hay ${n} prendas que van.`);
  const yo = ++turnoE; maniqui(e).then(im => { if (yo !== turnoE) return; const era = panel.querySelector('.va'); if (era === im) return; const quieto = !cambia || !era || U.calma(); panel.replaceChildren(...[era, im].filter(Boolean)); if (era) era.className = quieto ? '' : 'viene'; im.className = quieto ? 'va fijo' : 'va'; }).catch(() => {});
};
$('#es-lista').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.value === suEstilo) return; suEstilo = b.value; pintarEstilo(true); });
$('#es-armar').addEventListener('click', () => Looks.conEstilo(suEstilo));

/* ---------- dibujos de "más formas de usarlo" ---------- */
{
  const di = (tipo, color, mas) => h('img', { alt: '', src: Figura.mini({ tipo, color, ...mas }) });
  $('#m-clima').append(...[['Calor', 'remera', '#f4f1ea'], ['Frío', 'tapado', '#b08a5c'], ['Lluvia', 'piloto', '#d9b23c']].map(([t, a, c], i) => h('div', { style: { '--i': i } }, di(a, c), h('span', t))));
  $('#m-reglas').append(di('polera', '#e4d9c0'), di('jean_ancho', '#86a7c4'), h('i', ico('listo')));
  $('#m-fav').append(di('campera_jean', '#5d83a6'), h('i', ico('corazon')));
  const l = deEjemplo(Estilos.LOOKS_EJEMPLO[1]), im = h('img', { alt: '' }); $('#m-pin').append(h('i'), h('i'), h('b', im)); const pide = () => Figura.armar(l._ps).then(r => { im.src = r.nitida; }).catch(() => {}); new IntersectionObserver((e, o) => { if (e.some(x => x.isIntersecting)) { o.disconnect(); pide(); } }, { rootMargin: '400px' }).observe($('#m-pin'));
}

/* ---------- botones ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (!b) return; const v = b.dataset.ir; if (v === 'favoritos') return $('#abrir-fav').click(); if (v === 'reglas') return Inspiracion.verReglas(); if (v === 'tendencias') return Inspiracion.verTendencias(); location.hash = v; });
$('#in-ocasiones').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const o = $('#ocasion'); o.value = b.value; o.dispatchEvent(new Event('change', { bubbles: true })); Looks.pedir(); });

window.Inicio = { pintar, prender(si) { activo = si; if (si) { pintar(); medir(); leer(); s = meta; mover(); despertar(); mira.unobserve($('#in-como')); mira.observe($('#in-como')); } else { cancelAnimationFrame(vivo); vivo = 0; correr(false); } } };
}
