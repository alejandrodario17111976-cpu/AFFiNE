/* Datos del placard. Cada persona guarda lo suyo en su espacio privado (data/users/<id>/…).
   Todo cambio se ve en el momento y después viaja; si el guardado falla, vuelve atrás solo.
   Si la página se abre en un lugar sin guardado, funciona igual pero en memoria. */
{
const oyentes = new Set(), urls = new Map(), colas = new Map(), locales = new Set(), pend = new Map();
const COL = { prendas: 'prendas', guardados: 'guardados', pines: 'pines' };
const D = window.Datos = {
  prendas: [], guardados: [], pines: [], estado: {}, bolso: [], modo: 'cargando', puedeFotos: false, ESPERA: 12000,
  alCambiar: f => oyentes.add(f),
  nuevoId: () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, '').slice(0, 14),
};
const avisar = q => oyentes.forEach(f => f(q));
let raiz = null, assets = null;
const limpio = o => JSON.parse(JSON.stringify(o, (k, v) => k.startsWith('_') ? undefined : v));
const demo = o => o._demo || /^(ej-|lej)/.test(o.id);

/* Una escritura por vez en cada documento, con límite de espera. Si falla, `volver` deja todo como estaba. */
const enviar = async (k, f, volver, limite = D.ESPERA) => {
  if (!raiz) return;
  pend.set(k, (pend.get(k) || 0) + 1);
  const p = (colas.get(k) || Promise.resolve()).catch(() => {}).then(() => { if (navigator.onLine === false) throw new Error('sin conexión'); return f(); }); colas.set(k, p); p.catch(() => {});
  let t; try { await Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('tardó demasiado')), limite); })]); }
  catch (e) { volver(); throw e; }
  finally { clearTimeout(t); const n = pend.get(k) - 1; n ? pend.set(k, n) : pend.delete(k); }
};
const poner = (col, obj) => { const l = D[col].filter(x => x.id !== obj.id), i = D[col].findIndex(x => x.id === obj.id); i < 0 ? l.push(obj) : l.splice(i, 0, obj); D[col] = l; };

D.guardar = async (col, obj) => {
  if (demo(obj)) { if (col === 'prendas') Object.assign(Estilos.EJEMPLO.find(x => x.id === obj.id), obj); else poner(col, obj); avisar(col); return; }
  const previo = D[col].find(x => x.id === obj.id); poner(col, obj); avisar(col);
  const { id, ...resto } = limpio(obj);
  await enviar(col + id, () => raiz.collection(COL[col]).doc(id).set(resto), () => { if (previo) poner(col, previo); else D[col] = D[col].filter(x => x.id !== id); avisar(col); });
};
/* Prenda o pin con foto: se ve en el momento y la foto sube en segundo plano. */
D.guardarConFoto = async (col, p, blob) => {
  let o = p; const previo = D[col].find(x => x.id === p.id), vieja = previo?.foto;
  if (blob) { const loc = 'local-' + D.nuevoId(); locales.add(loc); urls.set(loc, Promise.resolve(URL.createObjectURL(blob))); o = { ...p, foto: loc }; }
  if (col === 'prendas' && D.ejemplo) D.salirDelEjemplo();
  poner(col, o); avisar(col); avisar('bolso');
  await enviar(col + o.id, async () => {
    if (blob) { const r = await assets.upload(blob); urls.set(r.id, urls.get(o.foto)); o = { ...(D[col].find(x => x.id === o.id) || o), foto: r.id }; poner(col, o); }
    const { id, ...resto } = limpio(o); await raiz.collection(COL[col]).doc(id).set(resto); if (blob && vieja) D.borrarFoto(vieja); avisar(col);
  }, () => { if (previo) poner(col, previo); else D[col] = D[col].filter(x => x.id !== o.id); avisar(col); }, blob ? 90000 : D.ESPERA);
};
D.borrar = async (col, id) => {
  const lista = D[col], o = lista.find(x => x.id === id); D[col] = lista.filter(x => x.id !== id); avisar(col); if (!o || demo(o)) return;
  await enviar(col + id, () => raiz.collection(COL[col]).doc(id).delete(), () => { const i = lista.indexOf(o), l = [...D[col]]; l.splice(i, 0, o); D[col] = l; avisar(col); });
};
D.guardarEstado = async parte => {
  const previo = {}; for (const k in parte) previo[k] = D.estado[k];
  D.estado = { ...D.estado, ...parte }; if (D.ejemplo) return;
  await enviar('estado', () => raiz.collection('estado').doc('actual').set(limpio(D.estado)), () => { D.estado = { ...D.estado, ...previo }; for (const k in previo) if (previo[k] === undefined) delete D.estado[k]; });
};

/* ---------- prendas visibles ---------- */
Object.defineProperty(D, 'ejemplo', { get: () => D.modo !== 'cargando' && !D.prendas.length });
D.todas = () => D.modo === 'cargando' ? [] : D.prendas.length ? D.prendas : Estilos.EJEMPLO;
D.activas = () => D.todas().filter(p => p.estado !== 'descartada' && Prendas.TIPOS[p.tipo]);
D.descartadas = () => D.todas().filter(p => p.estado === 'descartada' && Prendas.TIPOS[p.tipo]);
D.prenda = id => D.todas().find(p => p.id === id);
D.vestir = look => look.prendas.map(D.prenda).filter(Boolean);

/* ---------- favoritos y bolso ---------- */
D.claveLook = l => [...l.prendas].sort().join('+');
D.prendaFav = id => !!D.prenda(id)?.favorita;
D.lookFav = k => D.guardados.some(g => D.claveLook(g) === k);
D.marcarPrenda = (id, si) => D.guardar('prendas', { ...D.prenda(id), favorita: si });
D.marcarLook = (l, si) => {
  const k = D.claveLook(l), ya = D.guardados.find(g => D.claveLook(g) === k);
  if (!si) return ya ? D.borrar('guardados', ya.id) : Promise.resolve();
  if (ya) return Promise.resolve();
  const { nombre, prendas, porque, consejo, origen, ref, ocasion } = l;
  return D.guardar('guardados', { id: (D.ejemplo ? 'lej-f' : 'l') + D.nuevoId(), nombre, prendas, porque: porque || '', consejo: consejo || '', origen: origen || 'mio', ref: ref || null, ocasion: ocasion || '', creado: Date.now() });
};
const leerBolso = () => { D.bolso = (D.estado.bolso || []).filter(D.prenda); };
D.enBolso = id => D.bolso.includes(id);
D.ponerBolso = async (ids, si) => {
  const previo = D.bolso; D.bolso = si ? [...previo, ...ids.filter(i => !previo.includes(i))] : previo.filter(i => !ids.includes(i)); avisar('bolso');
  try { await D.guardarEstado({ bolso: D.bolso }); } catch (e) { leerBolso(); avisar('bolso'); throw e; }
};

/* ---------- fotos ---------- */
D.borrarFoto = id => { if (id && assets && !locales.has(id)) assets.delete(id).catch(() => {}); };
/* La foto se baja como archivo propio para poder dibujarla sin restricciones del navegador. */
D.urlFoto = o => {
  if (o._url) return Promise.resolve(o._url);
  if (!urls.has(o.foto)) urls.set(o.foto, fetch('/_blob/' + o.foto).then(r => { if (!r.ok) throw new Error('foto'); return r.blob(); }).then(URL.createObjectURL).catch(() => '/_blob/' + o.foto));
  return urls.get(o.foto);
};

D.abrir = async () => {
  const usar = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  const [db, user, a] = await Promise.all([usar('db'), usar('user'), usar('assets')]);
  assets = a; const uid = db && user ? await user.id().catch(() => null) : null;
  if (!uid) { D.modo = 'memoria'; D.puedeFotos = true; avisar('modo'); return; }
  D.puedeFotos = !!assets; raiz = db.doc('data/users/' + uid + '/placard');
  const faltan = new Set([...Object.keys(COL), 'estado']);
  const llego = (q, firme) => { if (firme) faltan.delete(q); if (!faltan.size && D.modo !== 'nube') { D.modo = 'nube'; leerBolso(); avisar('modo'); } else if (D.modo === 'nube') { leerBolso(); avisar(q); } };
  const fallo = q => e => { console.warn('No pude leer', q, e?.message || e); D.error = true; faltan.delete(q); if (!faltan.size && D.modo !== 'nube') { D.modo = 'nube'; avisar('modo'); } };
  for (const q in COL) raiz.collection(COL[q]).onSnapshot(s => {
    /* lo que todavía está viajando manda sobre lo que diga el servidor, así nada parpadea */
    const l = s.docs.filter(d => !pend.has(q + d.id)).map(d => ({ ...structuredClone(d.data()), id: d.id })); for (const x of D[q]) if (pend.has(q + x.id) || demo(x)) l.push(x);
    D[q] = l.sort((x, y) => (x.creado || 0) - (y.creado || 0)); llego(q, !s.metadata.fromCache);
  }, fallo(q));
  raiz.collection('estado').doc('actual').onSnapshot(s => { if (s.exists && !pend.has('estado')) D.estado = structuredClone(s.data()); llego('estado', !s.metadata.fromCache); }, fallo('estado'));
  setTimeout(() => { if (D.modo === 'cargando') { D.error = true; D.modo = 'nube'; avisar('modo'); } }, 10000);
};
/* al entrar la primera prenda propia, lo marcado sobre el ejemplo se va */
D.salirDelEjemplo = () => { D.guardados = D.guardados.filter(g => !demo(g)); D.bolso = []; D.estado = { ...D.estado, bolso: [], looks: [] }; };
}
