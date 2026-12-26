/* Arma la figura: viste al maniquí con las prendas de un look y devuelve
   la imagen nítida, una versión desenfocada para el fondo y los puntos de cada prenda. */
{
const { W, H, TIPOS } = Prendas;
/* en el celu alcanza con menos resolución: arma más rápido y usa menos memoria */
const CHICO = matchMedia('(max-width: 820px)').matches, AN = CHICO ? 576 : 720, AL = Math.round(AN * H / W), K = AN / W;
const imgs = new Map();

const cargar = src => { const i = new Image(); i.decoding = 'async'; i.src = src; return i.decode ? i.decode().then(() => i, () => new Promise((ok, no) => { if (i.naturalWidth) return ok(i); i.onload = () => ok(i); i.onerror = no; })) : new Promise((ok, no) => { i.onload = () => ok(i); i.onerror = no; }); };
const deSvg = s => cargar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s));
const memo = (k, f) => { if (!imgs.has(k)) imgs.set(k, f().catch(e => { imgs.delete(k); throw e; })); return imgs.get(k); };

/* Los SVG se rasterizan una vez al tamaño final: filtrar en cada cuadro sería lento. */
const raster = async s => { const i = await deSvg(s), c = document.createElement('canvas'); c.width = AN; c.height = AL; c.getContext('2d').drawImage(i, 0, 0, AN, AL); return c; };
const clave = p => [p.tipo, p.color, p.color2 || '', p.estampa || '', Prendas.conTextura(p)].join('|');
const capas = new Map(), TOPE = CHICO ? 16 : 48;
const capa = (p, parte) => {
  const k = parte + clave(p); let r = capas.get(k); if (r) capas.delete(k);
  else { r = (async () => { const s = Prendas.svgCapa(p, parte); return s && raster(s); })(); r.catch(() => capas.delete(k)); }
  capas.set(k, r); if (capas.size > TOPE) capas.delete(capas.keys().next().value); return r;
};
/* Las figuras se arman de a una, en orden: así la primera aparece enseguida. Con prisa, pasa adelante. */
const cola = []; let ocupada = false;
const seguir = async () => { if (ocupada) return; ocupada = true; for (let t; (t = cola.shift());) { try { t.ok(await t.f()); } catch (e) { t.no(e); } await new Promise(r => setTimeout(r)); } ocupada = false; };
const turno = (k, f, prisa) => new Promise((ok, no) => { cola[prisa ? 'unshift' : 'push']({ k, f, ok, no }); seguir(); });
let tono = Prendas.PIEL;
const cuerpo = brazos => memo('cuerpo' + brazos + tono, () => raster(Prendas.svgCuerpo(brazos, tono)));

/* Fotos: dónde y de qué tamaño va cada tipo de prenda en el cuerpo. */
const LUGAR = {
  arriba: { y: 346, alto: 700, maxAncho: 860 }, abrigo: { y: 330, alto: 760, maxAncho: 900 }, entero: { y: 350, alto: 1140, maxAncho: 720 },
  abajo: { y: 894, alto: 980, maxAncho: 520 }, calzado: { abajo: 1916, ancho: 330 },
  gorra: { y: 34, ancho: 236 }, gorro: { y: 30, ancho: 230 }, lentes: { y: 150, ancho: 176 }, bufanda: { y: 296, ancho: 250 }, bandolera: { y: 372, alto: 660, maxAncho: 420 }, bolso: { y: 860, ancho: 230, x: 836 },
  piluso: { y: 40, ancho: 260 }, mochila: { y: 372, alto: 540, maxAncho: 420 }, corbata: { y: 440, alto: 490, maxAncho: 120 }, cinturon: { y: 896, ancho: 300 }, collar: { y: 376, ancho: 140 }, reloj: { y: 946, ancho: 90, x: 813 }, guantes: { y: 976, ancho: 620 }, medias: { abajo: 1908, ancho: 230 },
};
const CORTO = { short: 460, bermuda: 560, pollera: 620, minifalda: 320, crop: 430, chaleco: 720, tapado: 1140, piloto: 1070, vestido_corto: 910, enterito: 1500, malla: 740, vestido: 1140 };
const caja = (p, img) => {
  const l = LUGAR[p.tipo] || LUGAR[TIPOS[p.tipo].capa] || LUGAR.arriba, r = (img.naturalWidth || img.width) / (img.naturalHeight || img.height), a = p.ajuste || {};
  let w, h;
  if (l.ancho) { w = l.ancho; h = w / r; } else { h = CORTO[p.tipo] || l.alto; w = h * r; if (w > l.maxAncho) { w = l.maxAncho; h = w / r; } }
  const t = (a.tam || 100) / 100, w2 = w * t, h2 = h * t, cx = (l.x || 550) + (a.x || 0);
  return [cx - w2 / 2, (l.abajo ? l.abajo - h2 : l.y) + (a.y || 0), w2, h2];
};
const centro = (p, r) => {
  const [x, y, w, h] = r, k = TIPOS[p.tipo].capa;
  if (k === 'abrigo') return [x + w * .24, y + h * .42];
  if (k === 'arriba') return [x + w * .54, y + h * .36];
  if (k === 'abajo') return [x + w * .7, y + h * .38];
  if (k === 'entero') return [x + w * .52, y + h * .3];
  if (k === 'calzado') return [x + w * .22, y + h * .55];
  if (p.tipo === 'bandolera') return [718, 960];
  return [x + w / 2, y + h * .5];
};

const ORDEN = { calzado: 0, abajo: 1, entero: 2, arriba: 3, abrigo: 4, accesorio: 5 };
const foto = p => memo('foto' + p.foto, () => Datos.urlFoto(p).then(cargar));

/* busca las capas de cada prenda y las deja en el orden en que van puestas */
async function preparar(prendas) {
  const lista = prendas.filter(p => TIPOS[p.tipo]).filter(Boolean);
  /* con pollera o cinturón, lo de arriba va por dentro */
  const mete = lista.some(p => ['pollera', 'minifalda', 'cinturon'].includes(p.tipo)), orden = p => TIPOS[p.tipo].orden ?? (mete && TIPOS[p.tipo].capa === 'arriba' ? .5 : ORDEN[TIPOS[p.tipo].capa]);
  lista.sort((a, b) => orden(a) - orden(b));
  const torsoFoto = lista.some(p => p.foto && ['arriba', 'abrigo', 'entero'].includes(TIPOS[p.tipo].capa));
  const tareas = await Promise.all(lista.map(async p => {
    if (p.foto) { try { const i = await foto(p); return { p, foto: i }; } catch { /* si la foto no está, va el dibujo */ } }
    return { p, a: await capa(p, 'a'), f: await capa(p, 'f') };
  }));
  const calzadoFoto = tareas.filter(t => t.foto && TIPOS[t.p.tipo].capa === 'calzado');
  return { tareas: [...tareas.filter(t => !calzadoFoto.includes(t)), ...calzadoFoto], base: await cuerpo(!torsoFoto) };
}
async function pintar(prendas) {
  const c = document.createElement('canvas'); c.width = AN; c.height = AL;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  const { tareas, base } = await preparar(prendas), puntos = {};
  /* sombra de contacto */
  const s = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  s.addColorStop(0, 'rgba(6,28,33,.5)'); s.addColorStop(.5, 'rgba(6,28,33,.2)'); s.addColorStop(1, 'rgba(6,28,33,0)');
  g.save(); g.translate(AN / 2, 1908 * K); g.scale(330 * K, 34 * K); g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore();
  for (const t of tareas) if (t.a) g.drawImage(t.a, 0, 0);
  g.drawImage(base, 0, 0);
  for (const t of tareas) {
    if (t.foto) { const r = caja(t.p, t.foto); g.drawImage(t.foto, ...r.map(v => v * K)); puntos[t.p.id] = centro(t.p, r).map((v, i) => v / (i ? H : W)); }
    else if (t.f) { g.drawImage(t.f, 0, 0); puntos[t.p.id] = centro(t.p, TIPOS[t.p.tipo].caja).map((v, i) => v / (i ? H : W)); }
  }
  return { c, puntos };
}

/* El mismo look, pero suelto: el cuerpo y cada prenda en su propio lienzo, recortado a su caja.
   Sirve para vestirlo o separarlo pieza por pieza. Las cajas van de 0 a 1 sobre el lienzo entero. */
async function separar(prendas) {
  const { tareas, base } = await preparar(prendas), recorte = (im, [x, y, w, h], entera) => {
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * K)); c.height = Math.max(1, Math.round(h * K)); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    if (entera) g.drawImage(im, 0, 0, c.width, c.height); else g.drawImage(im, -x * K, -y * K, AN, AL); return c;
  };
  const cuerpoSolo = document.createElement('canvas'); cuerpoSolo.width = AN; cuerpoSolo.height = AL; cuerpoSolo.getContext('2d').drawImage(base, 0, 0);
  return { cuerpo: cuerpoSolo, piezas: tareas.map(t => {
    const m = 24, [x, y, w, h] = t.foto ? caja(t.p, t.foto) : TIPOS[t.p.tipo].caja, r = t.foto ? [x, y, w, h] : [x - m, y - m, w + 2 * m, h + 2 * m];
    return { p: t.p, caja: [r[0] / W, r[1] / H, r[2] / W, r[3] / H], atras: t.a ? recorte(t.a, r) : null, frente: t.foto ? recorte(t.foto, r, true) : t.f ? recorte(t.f, r) : null };
  }) };
}

/* Desenfoque barato: achicar y volver a agrandar. Anda igual en Safari, que no tiene ctx.filter. */
const borrosa = (c, f) => {
  let a = c;
  for (const w of [AN / 2, AN / 4, AN / f]) { const b = document.createElement('canvas'); b.width = Math.round(w); b.height = Math.round(w * AL / AN); const g = b.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, b.width, b.height); a = b; }
  return a;
};
const aUrl = c => new Promise(ok => { try { c.toBlob(b => ok(b ? URL.createObjectURL(b) : c.toDataURL()), 'image/png'); } catch { ok(''); } });

const hechas = new Map();
const claveLook = ps => ps.map(p => p.id + clave(p) + (p.foto || '') + JSON.stringify(p.ajuste || 0)).sort().join('~');

window.Figura = {
  proporcion: AN / AL,
  get tono() { return tono; }, set tono(c) { tono = c; },
  armar(prendas, prisa) {
    const k = claveLook(prendas) + tono;
    if (!hechas.has(k)) {
      const r = turno(k, async () => { const { c, puntos } = await pintar(prendas); return { nitida: await aUrl(c), borrosa: await aUrl(borrosa(c, 9)), puntos }; }, prisa); r.catch(() => hechas.delete(k)); hechas.set(k, r);
      if (hechas.size > 60) hechas.delete(hechas.keys().next().value);
    } else if (prisa) { const i = cola.findIndex(t => t.k === k); if (i > 0) cola.unshift(...cola.splice(i, 1)); }
    return hechas.get(k);
  },
  separar: prendas => turno('sep' + claveLook(prendas) + tono, () => separar(prendas), true),
  /* prenda en su percha, lista para colgar: { url, w, h } en unidades del lienzo */
  colgada: p => memo('colg' + (p.foto || clave(p)) + p.tipo, async () => {
    if (p.foto) try {
      const im = await foto(p), abajo = TIPOS[p.tipo].capa === 'abajo', [, , w0, h0] = caja({ ...p, ajuste: null }, im), pe = { ...Prendas.perchaSola(p.tipo) }, ip = await deSvg(pe.svg), q = abajo ? 1 : Math.min(1, w0 * .56 / pe.w);
      pe.w *= q; pe.h *= q; pe.baja *= q; const w = Math.max(w0, pe.w), h = h0 + pe.baja, k = Math.min(1, 700 / h);
      const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.scale(k, k);
      if (!abajo) { /* solo el gancho: en una foto no se sabe dónde terminan los hombros */ g.save(); g.beginPath(); g.rect((w - w0 * .24) / 2, 0, w0 * .24, h); g.clip(); g.drawImage(ip, (w - pe.w) / 2, 0, pe.w, pe.h); g.restore(); } g.drawImage(im, (w - w0) / 2, pe.baja, w0, h0); if (abajo) g.drawImage(ip, (w - pe.w) / 2, 0, pe.w, pe.h);
      return { url: await aUrl(c), w, h };
    } catch { /* sin foto, va el dibujo */ }
    const d = Prendas.colgada(p); return { url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.svg), w: d.w, h: d.h };
  }),
  mini: p => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(Prendas.svgMini(p)),
  /* hoja de contacto numerada: así la IA ve la ropa de verdad en una sola imagen */
  async hoja(prendas) {
    const col = 6, lado = 220, filas = Math.ceil(prendas.length / col), c = document.createElement('canvas');
    c.width = col * lado; c.height = filas * lado; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await Promise.all(prendas.map(async (p, i) => {
      const x = i % col * lado, y = (i / col | 0) * lado;
      try { const im = p.foto ? await foto(p) : await deSvg(Prendas.svgMini(p, 300)); const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min((lado - 24) / w, (lado - 24) / h); g.drawImage(im, x + (lado - w * k) / 2, y + (lado - h * k) / 2, w * k, h * k); } catch { /* sigue sin esa miniatura */ }
      g.fillStyle = '#0F2A30'; g.fillRect(x, y, 44, 32); g.fillStyle = '#fff'; g.font = '700 22px Arial'; g.fillText(p.num, x + 7, y + 24);
    }));
    return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('hoja')), 'image/jpeg', .85));
  },
  cargar, olvidarFoto: id => imgs.delete('foto' + id),
};
}
