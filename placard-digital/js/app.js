/* Une todo: pantallas, bolso, favoritos y repintado cuando cambian los datos. */
{
const { $, h, ico } = U;
const VISTAS = { inicio: () => Inicio, ropa: () => Perchero, outfits: () => Pasarela, probador: () => Probador, inspiracion: () => Inspiracion };
let actual = '';
const ir = () => {
  const v = VISTAS[location.hash.slice(1)] ? location.hash.slice(1) : 'inicio'; if (v === actual) return; const primera = !actual; if (actual) VISTAS[actual]().prender(false); actual = v; const av = $('#avisos'); if (av._cerrar && Date.now() - av._desde > 700 && !av.querySelector('.mal')) av._cerrar();
  for (const k in VISTAS) $('#v-' + k).hidden = k !== v; document.body.dataset.vista = v; scrollTo(0, 0);
  U.$$('#nav button,nav.abajo [value]').forEach(b => { b.setAttribute('aria-pressed', String(b.value === v)); }); VE.pastilla($('#nav')); VISTAS[v]().prender(true); if (v === 'outfits') Pasarela.pintar(); if (!primera) $('#v-' + v).focus({ preventScroll: true });
};
addEventListener('hashchange', ir); document.addEventListener('click', e => { const b = e.target.closest('#nav button,nav.abajo [value]'); if (b) location.hash = b.value; });

/* ---------- bolso ---------- */
const bolso = $('#bolso'); let vuelve = null;
const pintarBolso = () => {
  const l = Datos.bolso.map(Datos.prenda).filter(Boolean), ul = $('#bolso-lista'), antes = new Set(U.$$('li', ul).map(x => x.dataset.id)), hay = bolso.classList.contains('on'); $('#bolso-cuenta').textContent = l.length;
  U.$$('li', ul).forEach(x => { if (!l.some(p => p.id === x.dataset.id)) x.remove(); });
  l.slice().reverse().forEach((p, i) => { let li = U.$$('li', ul).find(x => x.dataset.id === p.id); if (!li) { li = h('li', { 'data-id': p.id, clase: hay && antes.size + 1 >= l.length ? 'entra' : '' }, h('span.foto-p', U.img(p)), h('div.txt-prenda', h('b', p.nombre), h('span', U.detalle(p))), h('button.crudo.tirar', { 'aria-label': 'Sacar del bolso: ' + p.nombre, 'data-tip': 'Sacar del bolso', onclick: () => U.alBolso(p.id, null, false) }, ico('cruz'))); } if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null); });
  $('#bolso-vacio').hidden = !!l.length; $('#bolso-pie').hidden = !l.length;
};
const verBolso = si => { bolso.classList.toggle('on', si); bolso.inert = !si; document.body.classList.toggle('con-bolso', si); $('#abrir-bolso').setAttribute('aria-expanded', si); if (si) { vuelve = document.activeElement; $('#bolso-cerrar').focus({ preventScroll: true }); } else if (bolso.contains(document.activeElement) || document.activeElement === document.body) vuelve?.focus?.({ preventScroll: true }); };
$('#abrir-bolso').addEventListener('click', () => verBolso(!bolso.classList.contains('on'))); $('#bolso-cerrar').addEventListener('click', () => verBolso(false)); $('#velo').addEventListener('click', () => verBolso(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && bolso.classList.contains('on') && !$('dialog[open]')) verBolso(false); });
$('#bolso-probar').addEventListener('click', () => { verBolso(false); location.hash = 'probador'; ir(); Probador.vestirVarias(Datos.bolso.map(Datos.prenda).filter(Boolean)); });
$('#bolso-ia').addEventListener('click', () => { verBolso(false); Looks.pedir({ obligatorias: [...Datos.bolso] }); });
$('#bolso-vaciar').addEventListener('click', () => { const ids = [...Datos.bolso]; U.alInstante('bolso:varias', () => Datos.ponerBolso(ids, false), { suma: false }); U.aviso('Vaciaste el bolso', { accion: 'Deshacer', al: () => U.alInstante('bolso:varias', () => Datos.ponerBolso(ids, true)) }); });

/* ---------- favoritos ---------- */
const df = $('#d-fav'); let cual = 'looks';
const pintarFav = () => {
  const c = $('#fav-lista'), L = [...Datos.guardados].reverse(), P = Datos.activas().filter(p => p.favorita); $('#fav-tabs').children.length < 2 && VE.pestanas($('#fav-tabs'));
  const l = cual === 'looks' ? L : P; c.className = 'fav-lista ' + cual;
  c.replaceChildren(...(l.length ? l.map(x => { const im = cual === 'looks' ? h('img', { alt: '' }) : U.img(x); if (cual === 'looks') Figura.armar(Datos.vestir(x)).then(r => { im.src = r.nitida; }).catch(() => {}); return h('li', { 'data-k': cual === 'looks' ? Datos.claveLook(x) : x.id }, h('button.crudo.toda', { 'aria-label': 'Probar ' + x.nombre, onclick: () => { U.cerrar(df); location.hash = 'probador'; ir(); cual === 'looks' ? Probador.vestirLook(x) : Probador.poner(x); } }), h('div.f-img', im), h('div.txt-prenda', h('b', x.nombre), h('span', cual === 'looks' ? Datos.vestir(x).length + ' prendas' : U.detalle(x))), U.corazon(x, cual === 'looks' ? 'look' : 'prenda')); }) : [h('li.nada', ico('corazon'), h('p', cual === 'looks' ? 'Cuando un outfit te guste, tocá el corazón y queda acá.' : 'Marcá con el corazón las prendas que más usás.'))]));
};
$('#abrir-fav').addEventListener('click', () => { pintarFav(); U.abrir(df); VE.pestanas($('#fav-tabs')); }); $('#fav-tabs').addEventListener('ve-cambio', e => { cual = e.detail.valor; pintarFav(); });

/* ---------- repintar ---------- */
let pedido = 0, previa = 0;
const repintar = () => { if (pedido) return; pedido = 1; queueMicrotask(() => { pedido = 0; hacer(); }); };
const hacer = () => {
  document.body.dataset.modo = Datos.modo; const ej = Datos.ejemplo, c = $('#cartel'); c.hidden = !ej && Datos.modo !== 'memoria' && !Datos.error;
  $('#cartel-txt').textContent = Datos.error ? 'No pude abrir lo que tenías guardado. Revisá la conexión y recargá la página.' : ej ? 'Este placard es de ejemplo y lo que marques acá no se guarda. Subí tu primera prenda y empieza el tuyo.' : 'En esta vista no se guarda nada: al cerrar la página se pierde lo que cargaste.';
  Perchero.pintar(); if (actual === 'inicio') Inicio.pintar(); if (actual === 'outfits') Pasarela.pintar(); if (actual === 'probador') Probador.pintar(); if (actual === 'inspiracion') Inspiracion.pintar();
  $('#out-sub').textContent = Datos.modo === 'cargando' ? 'Abriendo tus looks…' : ej ? 'Así se ven con el placard de ejemplo. Con tu ropa, la IA arma los tuyos.' : 'Combinaciones hechas solo con tu ropa, inspiradas en Pinterest.'; pintarBolso(); if (df.open) pintarFav(); U.marcas(); clearTimeout(previa); if (Datos.modo !== 'cargando') previa = setTimeout(() => Looks.actuales().slice(0, 10).forEach(l => Figura.armar(Datos.vestir(l)).catch(() => {})), 1600); /* deja listas las figuras antes de que vayas a verlas */
};
/* los corazones y el bolso no esperan al resto: se pintan en el mismo toque */
Datos.alCambiar(q => { if (q === 'bolso') { pintarBolso(); U.marcas(); return; } if (q === 'guardados' || q === 'prendas') U.marcas(); if (q === 'prendas') Perchero.alDia(); repintar(); });
window.App = { repintar, ir };

/* navegadores sin overflow:clip: si al enfocar algo de costado la pantalla se corre, vuelve a su lugar */
for (const q of ['#escaparate', '#tablado', '#estudio']) $(q).addEventListener('scroll', e => { if (e.target === e.currentTarget) e.target.scrollTo(0, 0); });

/* ---------- arranque ---------- */
U.iconos(); VE.pestanas($('#nav')); const est = $('#estilo'); est.append(...[['Estilos', false], ['Tendencias 2027', true]].map(([t, si]) => h('optgroup', { label: t }, Estilos.ESTILOS.filter(e => !!e.tendencia === si).map(e => h('option', { value: e.id }, e.nombre)))));
for (const k of ['ocasion', 'clima', 'estilo']) $('#' + k).addEventListener('change', e => { Looks.op[k] = e.target.value; if (!Datos.ejemplo) Datos.guardarEstado({ opciones: { ...Looks.op } }).catch(() => {}); });
$('#pedido').addEventListener('submit', e => { e.preventDefault(); Looks.pedir(); }); U.$$('[data-agregar]').forEach(b => b.addEventListener('click', () => Agregar.abrir()));
let op = false; Datos.alCambiar(q => { if (!op && q === 'modo') { op = true; setTimeout(Agregar.retomar, 300); Object.assign(Looks.op, Datos.estado.opciones || {}); for (const k of ['ocasion', 'clima', 'estilo']) $('#' + k).value = Looks.op[k]; } });
/* si la página se actualiza mientras escribías, lo escrito vuelve */
{ const c = ['busca', 'q-pin'], hot = window.claude?.hot; document.addEventListener('input', e => { if (c.includes(e.target.id)) try { hot?.snapshot?.(() => Object.fromEntries(c.map(i => [i, $('#' + i).value]))); } catch { /* sin memoria */ } });
  try { hot?.ready?.(d => { for (const i of c) if (typeof d?.[i] === 'string' && d[i] && !$('#' + i).value) { $('#' + i).value = d[i]; if (i === 'busca') $('#busca').dispatchEvent(new Event('input')); } }); } catch { /* sin memoria */ } }
ir(); hacer(); Datos.abrir().catch(e => { console.error(e); Datos.error = true; Datos.modo = 'memoria'; hacer(); });
}
