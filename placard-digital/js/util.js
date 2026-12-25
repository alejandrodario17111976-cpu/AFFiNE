/* Piezas chicas que usan todas las pantallas. */
{
const U = window.U = {};
U.$ = (s, r = document) => r.querySelector(s); U.$$ = (s, r = document) => [...r.querySelectorAll(s)];
U.calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
U.mouse = () => matchMedia('(hover:hover) and (pointer:fine)').matches;
U.espera = ms => new Promise(r => setTimeout(r, ms));
U.entre = (v, a, b) => Math.max(a, Math.min(b, v));
U.mod = (a, n) => ((a % n) + n) % n;

/* Crea elementos. El texto entra siempre como texto: nada de lo guardado se interpreta como código. */
U.h = (t, a, ...hijos) => {
  if (a == null || typeof a !== 'object' || a.nodeType || Array.isArray(a)) { hijos.unshift(a); a = {}; }
  const [tag, ...cl] = t.split('.'), e = document.createElement(tag || 'div'); if (cl.length) e.className = cl.join(' '); if (tag === 'button') e.type = 'button';
  for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style') for (const p in v) e.style.setProperty(p, v[p]); else if (k === 'value' || k === 'checked') e[k] = v; else if (k === 'clase') v && e.classList.add(...v.split(' ')); else e.setAttribute(k, v === true ? '' : v); }
  e.append(...hijos.flat(9).filter(x => x != null && x !== false && x !== '')); return e;
};

const I = {
  percha: '<path d="M12 8.6V7.8c0-1 1.7-1.3 1.7-2.9a1.8 1.8 0 0 0-3.5-.5"/><path d="M12 8.6 3 15.2c-1 .8-.5 2.3.8 2.3h16.4c1.3 0 1.8-1.5.8-2.3z"/>',
  corazon: '<path d="M12 20.3 4.6 13C2.6 11 2.6 7.9 4.6 6c1.9-1.9 5-1.8 6.8.2l.6.7.6-.7C14.4 4.2 17.5 4.1 19.4 6c2 1.9 2 5 0 7z"/>',
  bolso: '<path d="M5.2 8.500h13.600l1.2 11.700H4z"/><path d="M8.8 11V7a3.2 3.2 0 0 1 6.4 0v4"/>', mas: '<path d="M12 5v14M5 12h14"/>', listo: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', cruz: '<path d="m6 6 12 12M18 6 6 18"/>',
  izq: '<path d="m14.5 5-7 7 7 7"/>', der: '<path d="m9.5 5 7 7-7 7"/>', pausa: '<path d="M9 5.500v13M15 5.500v13"/>', play: '<path d="M8 5.500v13l10.5-6.500z"/>', tacho: '<path d="M4.5 7h15M9.5 7V4.500h5V7M6.5 7l1 13h9l1-13M10.2 10.500v6M13.8 10.500v6"/>',
  lapiz: '<path d="m4.5 19.5.9-4L16.2 4.700l3.1 3.100L8.5 18.600z"/>', cambiar: '<path d="M4 8.500h14l-3.5-3.500M20 15.500H6l3.5 3.5"/>', vestidor: '<rect x="5" y="3.5" width="14" height="17" rx="7"/><path d="M9 16.5 14.5 9M12.5 17l2.5-3.5"/>', brillo: '<path d="M11 4c.7 4.3 2.7 6.3 7 7-4.3.7-6.3 2.7-7 7-.7-4.3-2.7-6.3-7-7 4.3-.7 6.3-2.7 7-7zM18.5 15.500c.300 1.7 1 2.4 2.5 2.7-1.5.300-2.2 1-2.5 2.7-.300-1.7-1-2.4-2.5-2.7 1.5-.300 2.2-1 2.5-2.700z"/>',
  camara: '<path d="M8.4 6.500 9.700 4.500h4.600l1.300 2h2.900a2.500 2.500 0 0 1 2.500 2.500v8a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17V9a2.500 2.500 0 0 1 2.500-2.500z"/><circle cx="12" cy="12.800" r="3.600"/>',
  fotos: '<rect x="3.5" y="6.5" width="14" height="14" rx="2.5"/><path d="M7 3.500h11a2.5 2.5 0 0 1 2.5 2.500v11M3.8 17l4-4.2 3.2 3 2-1.8 4.2 3.8"/><circle cx="12.8" cy="10.8" r="1.2"/>', pin: '<circle cx="12" cy="12" r="8.5"/><path d="m10 19.5 2.3-9.500M9 12.800c-.9-2.4.6-4.8 3.1-4.8 2.3 0 3.7 1.7 3.2 3.9-.500 2.3-2.7 3.5-4.3 2.3"/>',
  dado: '<path d="M4 7.500h3.500c5 0 4 9 9 9H20M4 16.500h3.500c1.6 0 2.6-.9 3.3-2.100M13.2 9.600c.7-1.2 1.7-2.1 3.3-2.100H20M17.5 5 20 7.5 17.5 10M17.5 14l2.5 2.5-2.5 2.5"/>', deshacer: '<path d="M8.5 5 4 9.5 8.5 14M4.5 9.500H14a5.5 5.5 0 0 1 0 11h-3"/>', rehacer: '<path d="M15.5 5 20 9.5 15.5 14M19.5 9.500H10a5.5 5.5 0 0 0 0 11h3"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>', acercar: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M10.5 8v5M8 10.500h5"/>', luz: '<path d="M9.5 18h5M10.3 21h3.400M8.5 14.800a6 6 0 1 1 7 0c-.6.5-1 1.2-1 2v.2h-5v-.2c0-.8-.4-1.5-1-2z"/>', grilla: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  desnudo: '<path d="m8.5 4-5 3 2 4 2-1v10h9V10l2 1 2-4-5-3c-.5 1.5-1.8 2.5-3.5 2.500S9 5.5 8.5 4z"/><path d="m9.5 12 5 5M14.5 12l-5 5"/>', remera: '<path d="m8.5 4-5 3 2 4 2-1v10h9V10l2 1 2-4-5-3c-.5 1.5-1.8 2.5-3.5 2.500S9 5.5 8.5 4z"/>', abajo: '<path d="m6 9.5 6 6 6-6"/>', afuera: '<path d="M9 5H5v14h14v-4M13 4.500h6.500V11M19 5l-8.5 8.5"/>', volver: '<path d="M4 11.500a8 8 0 1 1 2.3 6M4 6v5.500h5.5"/>',
};
U.ico = (n, tam) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ico', 'i-' + n); if (tam) { s.style.width = s.style.height = tam + 'px'; } s.innerHTML = I[n]; return s; };
/* íconos escritos en el HTML como <i data-ico="…"> */
U.iconos = r => U.$$('[data-ico]', r).forEach(e => e.replaceWith(U.ico(e.dataset.ico)));

/* ---------- avisos ---------- */
let salida;
/* el aviso va por encima de todo, y adentro de la ventana abierta para que su botón se pueda tocar */
const subir = c => { const v = U.$$('dialog[open]').at(-1) || document.body; try { if (c.matches(':popover-open')) c.hidePopover(); } catch { /* sin popover */ } if (c.parentNode !== v) v.append(c); try { c.showPopover(); } catch { /* sin popover */ } };
U.aviso = (texto, { accion, al, mal, clave = '' } = {}) => {
  const c = U.$('#avisos'); clearTimeout(salida);
  const cerrar = () => { a.classList.add('fuera'); setTimeout(() => a.remove(), 280); };
  const a = U.h('div.aviso', { clase: mal ? 'mal' : '' }, U.h('span', texto), accion && U.h('button', { onclick: () => { cerrar(); al(); } }, accion));
  c.dataset.clave = clave; c._cerrar = cerrar; c._desde = Date.now(); c.replaceChildren(a); subir(c);
  salida = setTimeout(cerrar, accion ? 7000 : 3200);
};

/* ---------- respuesta instantánea con vuelta atrás (optimistic UI) ----------
   1. `hacer` cambia la pantalla en el momento y devuelve la promesa del guardado.
   2. Mientras esa promesa está en curso, otro toque sobre lo mismo no hace nada. No hay ruedita de carga.
   3. Si falla, Datos ya volvió al estado anterior: acá va la animación y el aviso con "Reintentar". */
const enCurso = new Set();
const anima = (clave, cl) => U.$$(`[data-clave="${CSS.escape(clave)}"]`).forEach(b => { b.classList.remove('late', 'vuelve'); void b.offsetWidth; b.classList.add(cl); setTimeout(() => b.classList.remove(cl), 700); });
U.ocupado = c => enCurso.has(c);
U.alInstante = (clave, hacer, { suma = true, alFallar } = {}) => {
  if (enCurso.has(clave)) return false;
  enCurso.add(clave);
  let p; try { p = Promise.resolve(hacer()); } catch (e) { p = Promise.reject(e); }
  if (suma) anima(clave, 'late');
  p.then(() => { enCurso.delete(clave); const c = U.$('#avisos'); if (c.dataset.clave === clave) c._cerrar(); /* ya se guardó: el aviso viejo no hace falta */ }, e => {
    enCurso.delete(clave); console.warn('No se guardó:', e?.message || e);
    anima(clave, 'vuelve'); alFallar?.();
    U.aviso('No se pudo guardar', { mal: true, clave, accion: 'Reintentar', al: () => U.alInstante(clave, hacer, { suma, alFallar }) });
  });
  return true;
};

/* ---------- ventanas ---------- */
U.abrir = d => { if (!d.open) d.showModal(); document.documentElement.classList.add('con-ventana'); };
U.cerrar = d => { if (!d.open || d.classList.contains('cierra')) return; if (U.calma()) return d.close(); d.classList.add('cierra'); setTimeout(() => { d.classList.remove('cierra'); d.close(); }, 260); };
addEventListener('DOMContentLoaded', () => U.$$('dialog').forEach(d => {
  d.addEventListener('close', () => { const c = U.$('#avisos'); if (d.contains(c)) { document.body.append(c); if (c.children.length) subir(c); } if (!U.$('dialog[open]')) document.documentElement.classList.remove('con-ventana'); });
  d.addEventListener('cancel', e => { if (e.target === d) { e.preventDefault(); U.cerrar(d); } });
  d.addEventListener('pointerdown', e => { d._afuera = e.target === d; });
  d.addEventListener('click', e => { if ((e.target === d && d._afuera) || e.target.closest('[data-cerrar]')) U.cerrar(d); });
}));

/* ---------- marcas: corazones, bolso y contadores ---------- */
const nombreDe = { fav: ['Agregar a favoritos', 'Sacar de favoritos'], bolso: ['Agregar al bolso', 'Sacar del bolso'] };
const pintarMarca = b => {
  const [k, id] = b.dataset.clave.split(':'), si = k === 'bolso' ? Datos.enBolso(id) : k === 'look' ? Datos.lookFav(id) : Datos.prendaFav(id), n = nombreDe[k === 'bolso' ? 'bolso' : 'fav'][+si];
  b.setAttribute('aria-pressed', si); b.setAttribute('aria-label', n + (b.dataset.nombre ? ': ' + b.dataset.nombre : '')); b.dataset.tip = n;
  const t = U.$('.txt', b); if (t) t.textContent = b.dataset[si ? 'si' : 'no'] || n;
};
const contador = (id, n) => { const e = U.$(id), antes = +e.textContent || 0; e.classList.toggle('cero', !n); e.closest('button').setAttribute('aria-label', e.dataset.nombre + ': ' + n); if (antes === n) return; e.textContent = n; e.classList.remove('salta', 'baja'); void e.offsetWidth; e.classList.add(n > antes ? 'salta' : 'baja'); };
U.marcas = r => { U.$$('[data-clave]', r).forEach(pintarMarca); if (!r) { contador('#n-fav', Datos.guardados.length + Datos.activas().filter(p => p.favorita).length); contador('#n-bolso', Datos.bolso.length); } };

U.corazon = (o, tipo, extra = {}) => {
  const b = U.h('button.crudo.corazon', { 'data-clave': (tipo === 'look' ? 'look:' + Datos.claveLook(o) : 'fav:' + o.id), 'data-nombre': o.nombre, ...extra, onclick: e => { e.stopPropagation(); tipo === 'look' ? U.favLook(o) : U.favPrenda(o); } }, U.h('span.forma', U.ico('corazon')), extra.texto && U.h('span.txt'));
  pintarMarca(b); return b;
};
U.favPrenda = p => { const si = !Datos.prendaFav(p.id); U.alInstante('fav:' + p.id, () => Datos.marcarPrenda(p.id, si), { suma: si }); };
U.favLook = l => { const k = Datos.claveLook(l), si = !Datos.lookFav(k); U.alInstante('look:' + k, () => Datos.marcarLook(l, si), { suma: si }); };
/* `desde`: elemento con la imagen de la prenda, para que vuele hasta el bolso */
U.alBolso = (ids, desde, quiero) => {
  ids = [].concat(ids); const si = quiero ?? !ids.every(Datos.enBolso), clave = 'bolso:' + (ids.length === 1 ? ids[0] : 'varias');
  const ok = U.alInstante(clave, () => Datos.ponerBolso(ids, si), { suma: si });
  if (ok && si && desde) U.volar(desde);
  return ok;
};
U.botonBolso = (p, desde, extra = {}) => { const b = U.h('button.crudo.al-bolso', { 'data-clave': 'bolso:' + p.id, 'data-nombre': p.nombre, ...extra, onclick: e => { e.stopPropagation(); U.alBolso(p.id, desde?.()); } }, U.h('span.forma', U.ico('mas'), U.ico('listo'))); pintarMarca(b); return b; };

/* la prenda se achica en arco hasta el ícono del bolso */
U.volar = (img) => {
  if (U.calma() || !img?.getBoundingClientRect) return; const r = img.getBoundingClientRect(), b = U.$('#abrir-bolso').getBoundingClientRect(); if (!r.width || !b.width) return;
  const c = img.cloneNode(); c.removeAttribute('id'); c.className = 'vuela'; c.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; (U.$('dialog[open]') || document.body).append(c);
  const dx = b.left + b.width / 2 - r.left - r.width / 2, dy = b.top + b.height / 2 - r.top - r.height * .42, fin = Math.max(.04, b.height * .7 / r.height);
  c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .45}px,${dy * .45 - 80}px) scale(${(1 + fin) * .42})`, opacity: 1, offset: .45 }, { transform: `translate(${dx}px,${dy}px) scale(${fin})`, opacity: .35 }], { duration: 820, easing: 'cubic-bezier(.55,.05,.35,1)' }).finished.finally(() => c.remove());
};

/* ---------- globito (tooltip) ----------
   Explica los botones que solo tienen ícono. Con mouse espera un momento; con teclado aparece al llegar con Tab. */
{
  const g = U.h('div', { id: 'globito', class: 'sin-cortina', popover: 'manual', 'aria-hidden': 'true' }); let de = null, reloj = 0, ultimo = 0;
  const sacar = () => { clearTimeout(reloj); if (de && g.classList.contains('on')) ultimo = Date.now(); de = null; g.classList.remove('on'); try { g.hidePopover(); } catch { /* ya estaba cerrado */ } };
  const poner = e => {
    if (!e.isConnected || !e.dataset.tip) return; g.textContent = e.dataset.tip; if (!g.isConnected) document.body.append(g); try { g.showPopover(); } catch { return; }
    const r = e.getBoundingClientRect(), w = g.offsetWidth, a = g.offsetHeight, riel = e.closest('.ve-riel'), costado = riel && riel.offsetHeight > riel.offsetWidth, arriba = r.top - a - 8 > 80;
    const x = costado ? r.right + 16 : r.left + (r.width - w) / 2, y = costado ? r.top + (r.height - a) / 2 : arriba ? r.top - a - 8 : r.bottom + 8;
    g.style.left = U.entre(x, 8, innerWidth - w - 8) + 'px'; g.style.top = U.entre(y, 8, innerHeight - a - 8) + 'px'; g.classList.add('on');
  };
  document.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const t = e.target.closest?.('[data-tip]'); if (t === de) return; sacar(); if (t) { de = t; reloj = setTimeout(() => poner(t), Date.now() - ultimo < 400 ? 0 : 450); } });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t?.matches(':focus-visible')) { sacar(); de = t; poner(t); } });
  document.addEventListener('focusout', sacar); document.addEventListener('pointerdown', sacar, true); document.addEventListener('scroll', sacar, true); document.documentElement.addEventListener('pointerleave', sacar);
  addEventListener('keydown', e => { if (e.key === 'Escape') sacar(); });
}

/* imagen de una prenda (foto o dibujo) */
U.img = (p, cl = '') => { const i = U.h('img', { alt: '', clase: cl, draggable: 'false', decoding: 'async' }); if (p.foto || p._url) Datos.urlFoto(p).then(u => { i.src = u; }); else i.src = Figura.mini(p); return i; };
U.detalle = p => Prendas.TIPOS[p.tipo].nombre + ' · ' + Estilos.nombreColor(Prendas.colorDe(p)) + (p.talle ? ' · talle ' + p.talle : '');
}
