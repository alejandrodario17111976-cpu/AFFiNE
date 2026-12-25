/* Agregar o editar una prenda: fotos de la galería (una o varias) o prendas dibujadas de la lista. */
{
const { $, h, ico } = U;
const d = $('#d-agregar'), pasos = $('#ag-pasos'), T = Prendas.TIPOS;
let cola = [], total = 0, b = null, vuelta = 0, corte = null;

const cargar = f => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(f); });
const achicar = (img, lado) => { const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return new Promise(ok => c.toBlob(ok, 'image/jpeg', .85)); };

const inicio = () => {
  b = null; cola = []; total = 0; $('#ag-titulo').textContent = 'Agregar ropa'; const fotos = Datos.puedeFotos;
  pasos.replaceChildren(h('div.ag-inicio', h('button.crudo.soltar', { disabled: !fotos, onclick: () => $('#galeria').click() }, ico('fotos'), h('b', 'Elegir fotos de tu galería'), h('span', fotos ? 'Podés elegir varias juntas. Recorto cada prenda sola: saco el fondo, la percha y a la persona.' : 'En esta vista no se pueden subir fotos. Podés usar las prendas de la lista.')),
    h('div.fila', fotos && h('button.pri', { id: 'ag-camara', onclick: () => sacarFoto(f => recibir([f]), inicio, () => $('#galeria').click(), { varias: true }) }, ico('camara'), 'Sacar una foto'), h('button', { onclick: () => manual() }, ico('percha'), 'Elegir de la lista')),
    h('p.ayuda', 'Le pongo el nombre a cada una por lo que se ve. Si en una foto hay varias, las separo, aunque estén encimadas. Salen mejor de frente y con buena luz.')));
};
const abrir = () => { inicio(); U.abrir(d); };
const nueva = extra => ({ id: 'p' + Datos.nuevoId(), nombre: '', tipo: 'remera', color: '#f4f1ea', estampa: '', abrigo: 0, talle: '', foto: null, ajuste: { tam: 100, x: 0, y: 0 }, estado: 'activa', favorita: false, creado: Date.now(), ...extra });

/* ---------- formulario ---------- */
let form = null;
/* "Remera roja", "Zapatos negros", "Jean recto azul oscuro": el color concuerda con la prenda */
const concuerda = (prenda, c) => {
  if (c.includes(' ')) return c.replace('jean', 'azul'); const s = prenda.split(' ')[0], varias = s.endsWith('s');
  if (['blanco', 'crudo', 'negro', 'rojo', 'amarillo'].includes(c)) return (/as?$/.test(s) ? c.slice(0, -1) + 'a' : c) + (varias ? 's' : '');
  return varias ? { gris: 'grises', marrón: 'marrones', azul: 'azules', celeste: 'celestes', verde: 'verdes' }[c] || c : c;
};
const TELA = { rayas: ' a rayas', cuadros: ' a cuadros', grafica: ' con dibujo' };
const nombreAuto = p => T[p.tipo].nombre + ' ' + concuerda(T[p.tipo].nombre, Estilos.nombreColor(p.color)) + (TELA[p.estampa] || (p.textura && T[p.tipo].tela !== 'punto' ? ' con textura' : ''));
/* El nombre se escribe solo por lo que se ve en la foto. Si la persona escribe el suyo, ese queda. */
const ponerNombre = () => {
  if (!b || b.edita || b.tocado.nombre || (b.img && !b.foto)) return; b.p.nombre = b.visto || nombreAuto(b.p); const i = $('#ag-nombre'); if (i && i.value !== b.p.nombre) i.value = b.p.nombre;
};
const cambio = k => { b.tocado[k] = 1; b.visto = ''; }; /* si corrige la prenda, el color o la tela, el nombre acompaña */
const pintarForm = () => {
  const p = b.p, campo = (t, c, id) => h('div.campo', h('label', { for: id }, t), c);
  const seg = (nombre, ops, val, al) => h('div.lg-seg.sin-cortina', { role: 'group', 'aria-label': nombre }, ops.map(([v, t]) => h('button', { value: v, 'aria-pressed': String(String(v) === String(val)), onclick: () => al(v) }, t)));
  const solo = !b.edita && !b.tocado.nombre, pista = solo && h('p.ayuda.chica', { id: 'ag-nombre-pista' }, b.img || b.foto ? 'Se pone solo por lo que se ve en la foto. Si querés, cambialo.' : 'Se arma solo con lo que elijas. Si querés, cambialo.');
  const nom = h('input', { id: 'ag-nombre', maxlength: 60, value: p.nombre, placeholder: b.img && !b.foto ? 'Mirando la foto…' : nombreAuto(p), autocomplete: 'off', oninput: e => { p.nombre = e.target.value; b.tocado.nombre = 1; pista?.remove(); } }); if (pista) nom.setAttribute('aria-describedby', 'ag-nombre-pista');
  const tipo = h('select', { id: 'ag-tipo', onchange: e => { p.tipo = e.target.value; cambio('tipo'); delete p.calce; b.tocado.calce = 0; b.manual && T[p.tipo].color && !b.tocado.color && (p.color = T[p.tipo].color); sinc(); } }, Object.values(Prendas.SECCIONES).map(([n, l]) => h('optgroup', { label: n }, l.split(' ').map(k => h('option', { value: k }, T[k].nombre))))); tipo.value = p.tipo;
  const cols = h('div.colores', { role: 'group', 'aria-label': 'Color' }, Estilos.COLORES.map(([n, c]) => h('button.crudo.color', { style: { '--col': c }, 'aria-label': n, 'data-tip': n, 'data-c': c, onclick: () => { p.color = c; cambio('color'); sinc(); } })), h('label.otro', { 'data-tip': 'Otro color' }, h('input', { type: 'color', value: p.color, 'aria-label': 'Otro color', oninput: e => { p.color = e.target.value; cambio('color'); sinc(); } }), h('span', 'Otro')));
  const vista = h('div.ag-vista', h('div.ag-foto', h('img', { id: 'ag-img', alt: '' }), h('p', { id: 'ag-estado', 'aria-live': 'polite' })), botonesFoto(), h('div.ag-mani', h('img', { id: 'ag-mani', alt: 'Cómo queda en el maniquí' })));
  const rango = (t, id, min, max, val, al) => h('div.campo.rango', h('label', { for: id }, t), h('input', { id, type: 'range', min, max, value: val, oninput: e => { al(+e.target.value); mani(); } }));
  form = h('form.ag-form', { onsubmit: e => { e.preventDefault(); guardar(); } }, vista, h('div.ag-datos',
    b.nota && h('p.ojo', b.nota), b.aviso && h('p.ojo', b.aviso), b.otra && h('div.ag-otra', h('span', b.varias ? '¿Es una sola prenda?' : '¿Son varias prendas?'), h('button.chico', { id: 'ag-otra', onclick: releer }, b.varias ? 'Dejarla entera' : 'Separarlas')), campo('Nombre', h('div', nom, pista), 'ag-nombre'), campo('Qué prenda es', tipo, 'ag-tipo'), h('div.campo', h('label', 'Color'), cols),
    h('div.campo', h('label', 'Tela'), seg('Tela', [['', 'Lisa'], ['rayas', 'Rayas'], ['cuadros', 'Cuadros'], ['grafica', 'Con dibujo'], ['textura', 'Con textura']], telaDe(p), v => { p.estampa = v === 'textura' ? '' : v; p.textura = v === 'textura'; cambio('estampa'); sinc(); })),
    h('div.campo', { id: 'ag-calce', hidden: !Reglas.calce(p) }, h('label', 'Calce'), seg('Calce', Object.entries(Reglas.CALCES), Reglas.calce(p), v => { ponerCalce(v); cambio('calce'); sinc(); })),
    h('div.dos', h('div.campo', h('label', 'Abrigo'), seg('Cuánto abriga', [[1, 'Fresca'], [2, 'Media'], [3, 'Abrigada']], p.abrigo || T[p.tipo].abrigo, v => { p.abrigo = v; b.tocado.abrigo = 1; })), campo('Talle (si querés)', h('input', { id: 'ag-talle', maxlength: 6, value: p.talle || '', autocomplete: 'off', oninput: e => { p.talle = e.target.value.trim(); } }), 'ag-talle')),
    (b.foto || p.foto) && h('details.ajustes', h('summary', 'Acomodar en el maniquí'), rango('Tamaño', 'ag-tam', 50, 160, p.ajuste?.tam || 100, v => { p.ajuste = { ...p.ajuste, tam: v }; }), rango('Altura', 'ag-y', -260, 260, p.ajuste?.y || 0, v => { p.ajuste = { ...p.ajuste, y: v }; }), rango('Costado', 'ag-x', -200, 200, p.ajuste?.x || 0, v => { p.ajuste = { ...p.ajuste, x: v }; })),
    b.img && h('label.tilde', h('input', { type: 'checkbox', checked: b.sinFondo, onchange: e => { b.sinFondo = e.target.checked; recortar(); } }), 'Recorte automático')),
    h('div.ag-pie', b.edita || b.reemplaza ? h('button', { 'data-cerrar': true }, 'Cancelar') : total > 1 ? h('button', { onclick: siguiente }, 'Saltear esta') : h('button', { onclick: inicio }, 'Volver'), h('button.pri.grande', { type: 'submit', id: 'ag-guardar' }, ico('listo'), b.reemplaza ? 'Guardar foto' : b.edita ? 'Guardar cambios' : cola.length ? 'Guardar y seguir' : 'Guardar prenda')));
  form.querySelectorAll('button:not([type=submit])').forEach(x => { x.type = 'button'; });
  $('#ag-titulo').textContent = b.reemplaza ? 'Reemplazar foto' : b.edita ? 'Editar prenda' : total > 1 ? `Prenda ${total - cola.length} de ${total}` : b.manual ? 'Prenda de la lista' : 'Tu prenda'; pasos.replaceChildren(form); sinc();
};
const telaDe = p => p.estampa || (Prendas.conTextura(p) ? 'textura' : '');
/* un jean que pasa a ser ancho es un jean ancho: si hay una prenda dibujada con ese calce, se usa esa */
const ponerCalce = v => { const g = Reglas.GEMELA[b.p.tipo]?.[v]; if (g) { b.p.tipo = g; b.visto = ''; } b.p.calce = v; };
/* la foto salió mal: sacar otra o elegir otra sin perder lo que ya completaste */
const botonesFoto = () => Datos.puedeFotos && !b.manual && !(b.edita && Datos.ejemplo) && h('div.ag-otrafoto', h('button.chico', { id: 'ag-sacar', onclick: () => sacarFoto(otraFoto, volverAlForm, () => elegirFoto(otraFoto)) }, ico('camara'), b.img || b.foto || b.p.foto ? 'Sacar otra' : 'Sacar una'), h('button.chico', { id: 'ag-elegir', onclick: () => elegirFoto(otraFoto) }, ico('fotos'), 'Elegir otra'));
const borrador = () => ({ ...b.p, id: 'borrador', foto: b.foto ? 'b' + b.foto.n : b.p.foto, _url: b.foto?.url });
let relojM;
const mani = () => { clearTimeout(relojM); relojM = setTimeout(() => { if (!b) return; const v = vuelta; Figura.armar([borrador()], true).then(r => { if (v === vuelta && $('#ag-mani')) $('#ag-mani').src = r.nitida; }).catch(() => {}); }, 60); };
const sinc = () => {
  if (!form || !b) return; const p = b.p; if (b.foto || !b.img) $('#ag-nombre').placeholder = nombreAuto(p); ponerNombre(); if ($('#ag-tipo').value !== p.tipo) $('#ag-tipo').value = p.tipo; const k = Reglas.calce(p); $('#ag-calce').hidden = !k; for (const e of U.$$('#ag-calce button', form)) e.setAttribute('aria-pressed', String(e.value === k)); const n = Estilos.nombreColor(p.color);
  U.$$('.color', form).forEach(e => e.setAttribute('aria-pressed', String(e.dataset.c === p.color || e.dataset.tip === n))); const im = $('#ag-img');
  if (b.foto) im.src = b.foto.url; else if (p.foto) Datos.urlFoto(p).then(u => { im.src = u; }); else if (!b.img) im.src = Figura.mini(p); mani();
};
const estado = t => { const e = $('#ag-estado'); if (e) e.textContent = t || ''; };

/* ---------- fotos ---------- */
let nf = 0;
/* Recorta sola la prenda. Si en la foto hay más de una, las otras quedan en la fila, listas para guardar. */
const recortar = async () => {
  const v = vuelta, mio = b, sigue = () => v === vuelta && b === mio; estado(b.sinFondo ? 'Recortando la prenda…' : 'Preparando la foto…'); $('#ag-guardar').disabled = true;
  b.otra = null; $('.ag-otra')?.remove(); sacarDeFila();
  try { const r = await Recorte.recortar(b.img, { quitarFondo: b.sinFondo, alAvanzar: x => { if (sigue() && x < 1) estado(`Preparando el recorte, solo la primera vez: ${Math.round(x * 100)}%`); else if (sigue()) estado('Recortando la prenda…'); } }); if (!sigue()) return;
    repartir(r);
    estado(r.metodo === 'fallo' ? 'No pude separar la prenda del fondo. Quedó la foto entera.' : '');
  } catch (e) { console.warn(e); if (sigue()) estado('No pude preparar esta foto. Probá con otra.'); return; }
  $('#ag-guardar').disabled = false; sinc();
};
const sacarDeFila = () => { if (!b.img) return; const eran = cola.length; cola = cola.filter(x => x.de !== b.img); total -= eran - cola.length; };
/* pone en pantalla la primera prenda del recorte y deja las demás en la fila */
const repartir = r => {
  const habia = !!(b.nota || b.otra); b.lectura = r; sacarDeFila();
  let todas = [r, ...r.mas]; if (b.reemplaza || b.edita) todas = [todas.find(x => lugar(x.tipo) === lugar(b.p.tipo)) || r]; const [yo, ...mas] = todas;
  b.foto = aFoto(yo.blob); if (!b.tocado.color && !b.vio) b.p.color = yo.color; if (!b.tocado.tipo && !b.vio && yo.tipo) b.p.tipo = yo.tipo; b.varias = r.mas.length > 0; b.otra = r.otra || null;
  if (mas.length) { cola.unshift(...mas.map(x => ({ ...x, de: b.img }))); total += mas.length; }
  if (!b.reemplaza && !b.edita) b.nota = mas.length ? `Encontré ${mas.length + 1} prendas en esta foto. Te las muestro de a una.` : ''; if (b.nota || b.otra || habia) rehacer();
};
/* La foto se puede leer de dos formas: una sola prenda, o varias encimadas. Este botón pasa de una a la otra. */
const releer = async () => {
  const mio = b, leer = b.otra, antes = b.lectura, v = vuelta; if (!leer) return; $('#ag-otra').disabled = $('#ag-guardar').disabled = true; estado(b.varias ? 'Juntando la prenda…' : 'Separando las prendas…'); corte?.abort(); corte = new AbortController();
  let r = null; try { await new Promise(ok => setTimeout(ok, 30)); r = await leer(); } catch (e) { console.warn(e); } if (v !== vuelta || b !== mio) return;
  if (r) { r.otra = async () => antes; antes.otra = async () => r; b.vio = false; b.visto = ''; repartir(r); } else { b.otra = null; rehacer(); U.aviso('No pude leer la foto de otra forma. Podés sacar una foto por prenda'); }
  $('#ag-guardar').disabled = false; estado(''); sinc(); if (r) { arriba(); if (!b.reemplaza || Datos.ejemplo) mirar(Promise.resolve()); }
};
const aFoto = blob => ({ blob, url: URL.createObjectURL(blob), n: ++nf }), lugar = t => { const c = T[t]?.capa; return c === 'abrigo' ? 'arriba' : c; };
/* vuelve a pintar el formulario sin perder el foco ni habilitar Guardar mientras todavía se recorta */
const rehacer = () => { const foco = document.activeElement?.id, espera = $('#ag-guardar').disabled, t = $('#ag-estado').textContent; pintarForm(); $('#ag-guardar').disabled = espera; if (espera) estado(t); if (foco) document.getElementById(foco)?.focus(); };
const arriba = () => { for (let e = pasos; e && e !== document.body; e = e.parentElement) e.scrollTop = 0; for (const e of pasos.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0; }; /* cada prenda nueva se ve desde la foto */
const noAbre = f => U.aviso('No pude abrir “' + f.name.slice(0, 30) + '”. Guardala como JPG o PNG y probá de nuevo', { mal: true });
const siguiente = async () => {
  const f = cola.shift(); if (!f) return U.cerrar(d); const v = ++vuelta; corte?.abort(); corte = new AbortController(); let img;
  if (f.de) { b = { p: nueva({ tipo: f.tipo || 'remera', color: f.color }), foto: aFoto(f.blob), tocado: {}, aviso: '' }; ponerNombre(); pintarForm(); arriba(); return mirar(Promise.resolve()); } /* otra prenda de la misma foto, ya recortada */
  try { img = await cargar(f); } catch { noAbre(f); return cola.length ? siguiente() : inicio(); }
  if (v !== vuelta) return; b = { p: nueva({ tipo: 'remera' }), img, foto: null, sinFondo: true, tocado: {}, aviso: '' }; pintarForm(); arriba(); mirar(recortar());
};
/* la IA completa lo que la persona no tocó. Ve solo la prenda ya recortada, no la foto entera */
const mirar = async listo => {
  const mio = b, v = vuelta, sigue = () => b === mio && v === vuelta; await Promise.all([IA.lista, listo]); if (!IA.ve || !sigue() || !b.foto) return;
  try { estado('Mirando qué prenda es…'); const x = await IA.mirarPrenda(await achicar(await cargar(b.foto.blob), 900), corte.signal); if (!sigue()) return; b.vio = true; const k = b.tocado, p = b.p;
    if (x.tipo && !k.tipo) p.tipo = x.tipo; if (x.color && !k.color) p.color = x.color; if (!k.estampa) { p.estampa = x.estampa; p.textura = x.textura; } if (!k.calce) { delete p.calce; if (x.calce && Reglas.calce(p)) k.tipo ? p.calce = x.calce : ponerCalce(x.calce); } if (x.abrigo && !k.abrigo) p.abrigo = x.abrigo; if (x.nombre && !k.nombre) b.visto = x.nombre; b.aviso = x.aviso; ponerNombre(); rehacer();
  } catch (e) { if (!sigue()) return; if (!$('#ag-guardar').disabled) estado(''); if (e?.code !== 'cancelled') { b.vio = true; U.aviso('No pude reconocer la prenda. Completá los datos a mano'); } }
};
const recibir = fs => { const l = [...fs].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|avif)$/i.test(f.name)); if (!l.length) return U.aviso('Elegí archivos de imagen'); if (!Datos.puedeFotos) return U.aviso('En esta vista no se pueden subir fotos'); cola = l.slice(0, 40); total = cola.length; Camara.apagar(); U.abrir(d); siguiente(); };
$('#galeria').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) recibir(f); });

/* ---------- una foto: de la cámara o de la galería ---------- */
const alLlegar = {}; for (const id of ['camara', 'otra-foto']) $('#' + id).addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) alLlegar[id]?.(f); });
const sinFotos = () => { if (!Datos.puedeFotos) U.aviso('En esta vista no se pueden subir fotos'); return !Datos.puedeFotos; };
const elegirFoto = al => { if (sinFotos()) return; alLlegar['otra-foto'] = al; $('#otra-foto').click(); };
/* En el navegador del celu abre la cámara del teléfono, que enfoca mejor. En la compu, la cámara va dentro de la ventana.
   En la app de Claude no se le pide al teléfono: el pedido queda sin respuesta y después tampoco abre la galería. */
let vigia = null;
const sacarFoto = (al, volver, galeria, extra) => {
  if (sinFotos()) return; vigia?.abort(); if (!Camara.tactil() || Camara.enApp() || extra?.apagada) return camaraAca(al, volver, galeria, extra);
  /* si en un rato no se abrió nada, ofrece otra salida en vez de quedarse callada */
  const v = vigia = new AbortController(), o = { signal: v.signal }, desde = performance.now(), ya = () => v.abort(), nada = () => { v.abort(); camaraAca(al, volver, galeria, { ...extra, noAbrio: true }); };
  const t = setTimeout(nada, 2500), e = $('#camara'); v.signal.addEventListener('abort', () => clearTimeout(t));
  e.addEventListener('change', ya, o); e.addEventListener('cancel', () => performance.now() - desde < 400 ? nada() : ya(), o); window.addEventListener('blur', ya, o); document.addEventListener('visibilitychange', ya, o);
  alLlegar.camara = al; e.click();
};
const camaraAca = (al, volver, galeria, extra) => {
  vuelta++; corte?.abort(); corte = new AbortController(); form = null; $('#ag-titulo').textContent = 'Sacar una foto'; Camara.mostrar(pasos, { alSacar: al, volver, galeria, ...extra }); U.abrir(d);
};
/* vuelve al formulario como estaba; si la foto anterior quedó a medio recortar, la termina */
const volverAlForm = () => { if (!b) return inicio(); pintarForm(); const r = b.img && !b.foto ? recortar() : Promise.resolve(); if (b.foto || b.img) if (!b.edita && !b.vio) mirar(r); };
const otraFoto = async f => {
  const mio = b; if (!mio) return; let img; try { img = await cargar(f); } catch { noAbre(f); if (b === mio && !form) volverAlForm(); return; } if (b !== mio) return;
  Camara.apagar(); vuelta++; corte?.abort(); corte = new AbortController(); sacarDeFila();
  Object.assign(b, { img, foto: null, sinFondo: true, vio: false, visto: '', aviso: '', lectura: null, otra: null, varias: false, nota: b.reemplaza ? b.nota : '' }); b.p = { ...b.p, foto: null, ajuste: { tam: 100, x: 0, y: 0 } };
  pintarForm(); arriba(); const r = recortar(); if (!b.edita) mirar(r);
};

/* Otra foto para una prenda que ya está: cambia la foto y queda todo lo demás (nombre, talle, favorito, bolso, looks).
   Si la prenda es del ejemplo, la foto nueva es la primera propia: se reconoce de cero, como al agregar. */
const reemplazar = p => elegirFoto(f => cambiarFoto(p.id, f));
const sacar = (p, extra) => sacarFoto(f => cambiarFoto(p.id, f), () => U.cerrar(d), () => reemplazar(p), { quien: p.id, ...extra });
const cambiarFoto = async (id, f) => {
  const p = Datos.prenda(id); if (!p) return; Camara.apagar();
  const v = ++vuelta, ej = Datos.ejemplo; corte?.abort(); corte = new AbortController(); cola = []; total = 0; let img;
  try { img = await cargar(f); } catch { return noAbre(f); } if (v !== vuelta) return;
  b = { p: ej ? nueva({ tipo: p.tipo }) : { ...p, foto: null, ajuste: { tam: 100, x: 0, y: 0 } }, img, foto: null, sinFondo: true, reemplaza: true, edita: !ej, aviso: '',
    tocado: ej ? {} : { nombre: 1, tipo: 1, color: 1, estampa: 1, abrigo: 1, calce: 1 }, nota: ej ? 'Es tu primera foto. Al guardarla se va la ropa de ejemplo y arranca tu placard.' : '' };
  pintarForm(); U.abrir(d); const r = recortar(); if (ej) mirar(r);
};
/* la página se recargó para dar el permiso de la cámara: retoma donde estabas */
const retomar = () => { const x = Camara.pendiente(); if (!x || !Datos.puedeFotos || Camara.enApp()) return; const p = x.quien && Datos.prenda(x.quien); if (p) return sacar(p, { apagada: true }); inicio(); sacarFoto(f => recibir([f]), inicio, () => $('#galeria').click(), { apagada: true, varias: true }); };

const manual = () => { vuelta++; b = { p: nueva({ color: '#22344a' }), tocado: {}, manual: true }; total = 0; pintarForm(); };
const editar = p => { vuelta++; cola = []; total = 0; b = { p: { ...p, ajuste: { tam: 100, x: 0, y: 0, ...p.ajuste } }, tocado: { nombre: 1, tipo: 1, color: 1, calce: p.calce ? 1 : 0 }, edita: true }; pintarForm(); U.abrir(d); };

const guardar = () => {
  const p = { ...b.p, nombre: b.p.nombre.trim() || nombreAuto(b.p), abrigo: +b.p.abrigo || T[b.p.tipo].abrigo }, foto = b.foto, { edita, reemplaza } = b, otra = b.manual, primera = Datos.ejemplo && !edita; corte?.abort();
  const va = U.alInstante('guarda:' + p.id, () => edita && !foto ? Datos.guardar('prendas', p) : Datos.guardarConFoto('prendas', p, foto?.blob), { suma: false });
  if (!va) return U.aviso('Todavía se está guardando el cambio anterior. Esperá unos segundos y probá de nuevo');
  if (reemplaza && !edita) { U.aviso('Listo, arrancó tu placard'); U.cerrar(d); Perchero.pasarA(p.id); return; }
  if (edita) { U.cerrar(d); Perchero.info(); return; }
  U.aviso(primera ? 'Listo, arrancó tu placard' : p.nombre + ' ya está en tu placard'); location.hash = 'ropa'; if (cola.length) siguiente(); else if (otra) manual(); else { U.cerrar(d); setTimeout(() => { Perchero.irA('todas'); setTimeout(() => Perchero.mostrar(p.id), 350); }, 280); }
};
d.addEventListener('close', () => { Camara.apagar(); vuelta++; corte?.abort(); b = null; form = null; if (document.body.classList.contains('con-ficha')) $('#ficha-cerrar').focus({ preventScroll: true }); });

/* soltar o pegar fotos en cualquier parte */
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('soltando'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('soltando'); });
addEventListener('drop', e => { document.body.classList.remove('soltando'); if (e.dataTransfer.files.length) { e.preventDefault(); recibir(e.dataTransfer.files); } });
addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length && !e.target.closest('input,textarea') && !$('#d-agregar').open) recibir(f); });
window.Agregar = { abrir, editar, reemplazar, sacar, retomar, recibir };
}
