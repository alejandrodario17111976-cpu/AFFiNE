/* Recorta el fondo de la foto en el propio equipo (U²-Net-p + ONNX Runtime, sin mandar la foto a ningún lado). */
{
const L = 320; let ses = null;
const guion = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('guion')); document.head.append(s); });
const sesion = alAvanzar => ses ||= (async () => {
  await guion('modelo/ort.wasm.min.js');
  ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = new URL('modelo/', document.baseURI).href;
  const r = await fetch('modelo/u2netp.onnx'); if (!r.ok) throw new Error('modelo');
  const total = 4574861, lec = r.body.getReader(), partes = []; let n = 0;
  for (;;) { const { done, value } = await lec.read(); if (done) break; partes.push(value); n += value.length; alAvanzar?.(Math.min(1, n / total)); }
  const b = new Uint8Array(n); let o = 0; for (const p of partes) { b.set(p, o); o += p.length; }
  return ort.InferenceSession.create(b.buffer, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
})().catch(e => { ses = null; throw e; });

const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const media = (a, w, h, r) => { /* promedio por ventana, con sumas acumuladas */
  const s = new Float64Array((w + 1) * (h + 1)), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let f = 0; for (let x = 0; x < w; x++) { f += a[y * w + x]; s[(y + 1) * (w + 1) + x + 1] = s[y * (w + 1) + x + 1] + f; } }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1); o[y * w + x] = (s[y1 * (w + 1) + x1] - s[y0 * (w + 1) + x1] - s[y1 * (w + 1) + x0] + s[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); }
  return o;
};
/* filtro guiado: pega el borde de la máscara al borde real de la tela */
const guiar = (I, p, w, h, r, eps) => {
  const mul = (a, b) => a.map((v, i) => v * b[i]), mI = media(I, w, h, r), mp = media(p, w, h, r), cIp = media(mul(I, p), w, h, r), cII = media(mul(I, I), w, h, r);
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) { a[i] = (cIp[i] - mI[i] * mp[i]) / (cII[i] - mI[i] * mI[i] + eps); b[i] = mp[i] - a[i] * mI[i]; }
  const ma = media(a, w, h, r), mb = media(b, w, h, r); return I.map((v, i) => ma[i] * v + mb[i]);
};
/* plan B sin modelo: borra lo que se parece al color de los bordes, entrando desde afuera */
const porColor = (d, w, h) => {
  const m = new Float32Array(w * h).fill(1), pila = [], v = new Uint8Array(w * h), R = []; for (let x = 0; x < w; x += 6) R.push(x, (h - 1) * w + x); for (let y = 0; y < h; y += 6) R.push(y * w, y * w + w - 1);
  const med = k => { const a = R.map(i => d[i * 4 + k]).sort((p, q) => p - q); return a[a.length >> 1]; }, c = [med(0), med(1), med(2)];
  const cerca = i => Math.hypot(d[i * 4] - c[0], d[i * 4 + 1] - c[1], d[i * 4 + 2] - c[2]) < 46; for (const i of R) if (!v[i] && cerca(i)) { v[i] = 1; pila.push(i); }
  while (pila.length) { const i = pila.pop(), x = i % w; m[i] = 0; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !v[j] && cerca(j)) { v[j] = 1; pila.push(j); } }
  return m;
};

/* Entre las piernas o las mangas a veces queda fondo. Se borra solo si la prenda es de un color bien distinto
   al fondo que tiene alrededor, y entrando desde afuera: así nunca se come una prenda clara sobre algo claro. */
const huecos = (d, m, w, h) => {
  const n = w * h, r = Math.round(Math.max(w, h) / 6), f = new Float32Array(n), t = [[], [], []]; for (let i = 0; i < n; i++) f[i] = m[i] < .12 ? 1 : 0;
  for (let i = 0; i < n; i += 37) if (m[i] > .95) for (let q = 0; q < 3; q++) t[q].push(d[i * 4 + q]); if (t[0].length < 50) return; const tela = t.map(a => a.sort((x, y) => x - y)[a.length >> 1]);
  const peso = media(f, w, h, r), fondo = [0, 1, 2].map(q => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = f[i] * d[i * 4 + q]; return media(a, w, h, r); });
  const es = i => { if (peso[i] < .04) return false; let a = 0, b = 0; for (let q = 0; q < 3; q++) { const c = fondo[q][i] / peso[i]; a += (d[i * 4 + q] - c) ** 2; b += (tela[q] - c) ** 2; } return b > 6400 && a < 1300 && a < b * .16; };
  const pila = [], v = new Uint8Array(n); for (let i = 0; i < n; i++) if (m[i] < .2) { v[i] = 1; pila.push(i); }
  while (pila.length) { const i = pila.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !v[j] && es(j)) { v[j] = 2; pila.push(j); } }
  const s = media(m.map((a, i) => v[i] === 2 ? 0 : a), w, h, 1); for (let i = 0; i < n; i++) if (v[i] === 2 || s[i] < m[i] - .1) m[i] = Math.min(m[i], s[i]);
};

async function recortar(img, { quitarFondo = true, alAvanzar } = {}) {
  const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
  const [c, g] = lienzo(w, h); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data; let transp = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) transp++;
  let metodo = 'original';
  if (transp > w * h * .03) metodo = 'transparente';
  else if (quitarFondo) {
    let m;
    try {
      const s = await sesion(alAvanzar), [, g2] = lienzo(L, L); g2.fillStyle = '#fff'; g2.drawImage(c, 0, 0, L, L);
      const e = g2.getImageData(0, 0, L, L).data, t = new Float32Array(3 * L * L); let max = 1; for (let i = 0; i < e.length; i++) if (i % 4 < 3 && e[i] > max) max = e[i];
      const mu = [.485, .456, .406], de = [.229, .224, .225]; for (let i = 0; i < L * L; i++) for (let q = 0; q < 3; q++) t[q * L * L + i] = (e[i * 4 + q] / max - mu[q]) / de[q];
      const sal = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, L, L]) }), o = sal[s.outputNames[0]].data;
      let mi = 1e9, ma = -1e9; for (const v of o) { if (v < mi) mi = v; if (v > ma) ma = v; }
      const [cm, gm] = lienzo(L, L), id = gm.createImageData(L, L); for (let i = 0; i < L * L; i++) { const v = (o[i] - mi) / (ma - mi || 1) * 255; id.data.set([v, v, v, 255], i * 4); } gm.putImageData(id, 0, 0);
      const [, gg] = lienzo(w, h); gg.imageSmoothingQuality = 'high'; gg.drawImage(cm, 0, 0, w, h); const z = gg.getImageData(0, 0, w, h).data;
      const p = new Float32Array(w * h), I = new Float32Array(w * h); for (let i = 0; i < p.length; i++) { p[i] = z[i * 4] / 255; I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; }
      m = guiar(I, p, w, h, Math.max(4, Math.round(Math.max(w, h) / 130)), 4e-4); metodo = 'modelo'; huecos(d, m, w, h);
    } catch (err) { console.warn('Recorte sin modelo:', err); m = porColor(d, w, h); metodo = 'color'; }
    for (let i = 0; i < m.length; i++) { const a = Math.max(0, Math.min(1, (m[i] - .38) / .3)); d[i * 4 + 3] = Math.round(a * a * (3 - 2 * a) * 255); }
    g.putImageData(im, 0, 0);
  }
  /* recorte al borde de la prenda y color promedio del centro */
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 - x0 < 20 || y1 - y0 < 20) { if (quitarFondo && metodo !== 'transparente') return recortar(img, { quitarFondo: false }).then(r => ({ ...r, metodo: 'fallo' })); x0 = y0 = 0; x1 = w - 1; y1 = h - 1; }
  const [f, gf] = lienzo(x1 - x0 + 1, y1 - y0 + 1); gf.drawImage(c, -x0, -y0);
  const cx = [[], [], []]; for (let y = y0 + (y1 - y0) * .25 | 0; y < y0 + (y1 - y0) * .8; y += 5) for (let x = x0 + (x1 - x0) * .25 | 0; x < x0 + (x1 - x0) * .75; x += 5) { const i = (y * w + x) * 4; if (d[i + 3] > 200) for (let q = 0; q < 3; q++) cx[q].push(d[i + q]); }
  const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1] ?? 128; }, color = '#' + cx.map(a => med(a).toString(16).padStart(2, '0')).join('');
  const blob = await new Promise((ok, no) => f.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png'));
  return { blob, color, metodo };
}
window.Recorte = { recortar };
}
