/* Recorta la prenda en el propio equipo, sin mandar la foto a ningún lado. Trabajan dos modelos (ONNX Runtime):
   - "borde" (U²-Net-p) marca lo que se destaca en la foto, con buen filo.
   - "ropa" (SegFormer b0) distingue qué es tela, qué es piel o pelo y qué es fondo.
   Juntos dejan la prenda sola: sin fondo, sin percha y sin la persona. Si hay varias prendas, salen separadas.
   Los modelos corren en js/motor.js, en un hilo aparte. */
{
const GRUPOS = { arriba: [4], abajo: [6], pollera: [5], entero: [7], calzado: [9, 10], gorra: [1], bufanda: [17], bolso: [16], cinturon: [8] }, G = Object.keys(GRUPOS), PIEL = [2, 3, 11, 12, 13, 14, 15];
const TIPO = { arriba: 'remera', abajo: 'jean', pollera: 'pollera', entero: 'vestido', calzado: 'zapatillas', gorra: 'gorra', bufanda: 'bufanda', bolso: 'bandolera', cinturon: 'cinturon' };
const guion = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('guion')); document.head.append(s); });
/* el hilo aparte; si el navegador no lo deja arrancar, se trabaja en la página */
let hilo = null, avance = null, nro = 0; const esperan = new Map();
const abrirHilo = () => { if (hilo !== null) return hilo; try { hilo = new Worker('js/motor.js'); } catch { return hilo = false; }
  const caer = () => { hilo = false; for (const f of esperan.values()) f.no(new Error('hilo')); esperan.clear(); }; hilo.onerror = caer; hilo.onmessageerror = caer;
  hilo.onmessage = ({ data }) => { if ('avance' in data) return avance?.(data.avance); const f = esperan.get(data.id); esperan.delete(data.id); data.error ? f?.no(new Error(data.error)) : f?.ok(data.y); }; return hilo; };
const enPagina = async () => { if (!window.Motor) await guion('js/motor.js'); Motor.alAvanzar = x => avance?.(x); return Motor; };
const motor = async (k, t, L) => { const w = abrirHilo(); if (w) try { return await new Promise((ok, no) => { const id = ++nro; esperan.set(id, { ok, no }); w.postMessage({ id, k, t, L }); }); } catch (e) { console.warn('El hilo aparte no anduvo:', e.message); hilo = false; w.terminate(); } return (await enPagina()).correr(k, t, L); };
const preparar = k => { const w = abrirHilo(); if (w) w.postMessage({ k }); };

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

/* pasa la foto por un modelo y devuelve sus números */
const correr = async (k, c, L) => {
  const [, g] = lienzo(L, L); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, L, L);
  const e = g.getImageData(0, 0, L, L).data, t = new Float32Array(3 * L * L); let max = 255; if (k === 'borde') { max = 1; for (let i = 0; i < e.length; i++) if (i % 4 < 3 && e[i] > max) max = e[i]; }
  const mu = [.485, .456, .406], de = [.229, .224, .225]; for (let i = 0; i < L * L; i++) for (let q = 0; q < 3; q++) t[q * L * L + i] = (e[i * 4 + q] / max - mu[q]) / de[q];
  return motor(k, t, L);
};
/* agranda un mapa chico de n×n al tamaño de la foto */
const estirar = (a, n, w, h) => {
  const [c, g] = lienzo(n, n), id = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { id.data[i * 4] = a[i] * 255; id.data[i * 4 + 3] = 255; } g.putImageData(id, 0, 0);
  const [, gg] = lienzo(w, h); gg.imageSmoothingQuality = 'high'; gg.drawImage(c, 0, 0, w, h); const z = gg.getImageData(0, 0, w, h).data, o = new Float32Array(w * h); for (let i = 0; i < o.length; i++) o[i] = z[i * 4] / 255; return o;
};
/* el modelo de ropa contesta en una grilla 4 veces más chica que la foto que mira */
const verRopa = async c => {
  const L = 512, y = await correr('ropa', c, L), N = L / 4, /* con la foto más chica se le pasan prendas */ M = N * N, piernas = new Uint8Array(M), carne = new Uint8Array(M), prob = Object.fromEntries(G.map(k => [k, new Float32Array(M)])), algo = new Float32Array(M), gana = new Uint8Array(M), cuenta = Object.fromEntries(G.map(k => [k, 0])); let piel = 0, cara = 0, ropa = 0;
  for (let i = 0; i < M; i++) {
    let mx = -1e9, cl = 0, s = 0; for (let q = 0; q < 18; q++) { const v = y[q * M + i]; if (v > mx) { mx = v; cl = q; } } const e = q => Math.exp(y[q * M + i] - mx); for (let q = 0; q < 18; q++) s += e(q);
    G.forEach((k, j) => { let v = 0; for (const q of GRUPOS[k]) v += e(q); prob[k][i] = v / s; if (GRUPOS[k].includes(cl)) { cuenta[k]++; ropa++; gana[i] = j + 1; } }); if (cl > 11 && cl < 16) piernas[i] = 1; if (cl > 10 && cl < 16) carne[i] = 1; algo[i] = 1 - e(0) / s; if (cl > 11 && cl < 16) piel++; else if (PIEL.includes(cl)) cara++;
  }
  /* ¿Hay una persona? Con mucha piel o una cabeza grande, seguro. Con poca, el modelo a veces confunde el forro de una capucha
     con pelo o cara: ahí se mira el color. El forro se parece a la tela; la piel, no. */
  const [, g] = lienzo(N, N); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, N, N); const e = g.getImageData(0, 0, N, N).data;
  const tono = es => { const a = [[], [], []]; for (let i = 0; i < M; i++) if (es(i)) for (let q = 0; q < 3; q++) a[q].push(e[i * 4 + q]); return a[0].length ? a.map(l => l.sort((x, y) => x - y)[l.length >> 1]) : null; };
  const tp = tono(i => carne[i]), tt = tono(i => gana[i]), esPiel = () => { if (!tp || !tt) return false; const [r, v, a] = tp, x = r - a; return x > 12 && (v - a) / x > .1 && (v - a) / x < .85 && Math.hypot(r - tt[0], v - tt[1], a - tt[2]) > 18; };
  const persona = piel > ropa * .06 || cara > ropa * .25 || ((piel > ropa * .025 || cara > ropa * .08) && esPiel());
  return { N, prob, algo, gana, piel: piernas, cuenta, ropa, persona };
};
/* manchas separadas de una máscara, de mayor a menor */
const manchas = (es, w, h) => {
  const v = new Int32Array(w * h), l = []; for (let k = 0; k < v.length; k++) { if (v[k] || !es(k)) continue; const id = l.length + 1, o = { id, n: 0, x0: w, y0: h, x1: 0, y1: 0 }, pila = [k]; v[k] = id;
    while (pila.length) { const i = pila.pop(), x = i % w, y = i / w | 0; o.n++; if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y; if (x && !v[i - 1] && es(i - 1)) { v[i - 1] = id; pila.push(i - 1); } if (x < w - 1 && !v[i + 1] && es(i + 1)) { v[i + 1] = id; pila.push(i + 1); } if (y && !v[i - w] && es(i - w)) { v[i - w] = id; pila.push(i - w); } if (y < h - 1 && !v[i + w] && es(i + w)) { v[i + w] = id; pila.push(i + w); } } l.push(o); }
  return { v, l: l.sort((a, b) => b.n - a.n) };
};
const junta = l => l.reduce((a, o) => ({ x0: Math.min(a.x0, o.x0), y0: Math.min(a.y0, o.y0), x1: Math.max(a.x1, o.x1), y1: Math.max(a.y1, o.y1) }));

/* La foto entera, o solo la parte donde está la ropa si ocupa poco: así el recorte sale con más detalle. */
const encuadrar = (img, z) => {
  const W = img.naturalWidth, H = img.naturalHeight, r = z || { x: 0, y: 0, w: W, h: H }, k = Math.min(1, 900 / Math.max(r.w, r.h)), w = Math.max(1, Math.round(r.w * k)), h = Math.max(1, Math.round(r.h * k)), [c, g] = lienzo(w, h);
  g.imageSmoothingQuality = 'high'; g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, w, h); return { c, g, w, h };
};
const zonaRopa = (R, img) => {
  const N = R.N, { l } = manchas(i => R.algo[i] > .5, N, N); if (!l.length || l[0].n < N * N * .0025) return null; const b = junta(l.filter(o => o.n > l[0].n * .05)), m = .1 * Math.max(b.x1 - b.x0, b.y1 - b.y0) + 2;
  const x0 = Math.max(0, b.x0 - m) / N, y0 = Math.max(0, b.y0 - m) / N, x1 = Math.min(N, b.x1 + 1 + m) / N, y1 = Math.min(N, b.y1 + 1 + m) / N; if ((x1 - x0) * (y1 - y0) > .6) return null;
  return { x: x0 * img.naturalWidth, y: y0 * img.naturalHeight, w: (x1 - x0) * img.naturalWidth, h: (y1 - y0) * img.naturalHeight };
};

/* Si un brazo o una mano tapa la tela (hay tela a los dos lados), ese hueco se rellena con el color de la tela de alrededor. */
const tapar = (d, m, piel, w, h) => {
  const n = w * h, D = Math.max(w, h) / 4, f = new Uint8Array(n), t = i => m[i] > .6 && piel[i] < .15; const pasada = (a, b, paso, largo, bit) => { for (let q = 0; q < a; q++) { let u = -1e9; for (let z = 0; z < largo; z++) { const i = q * b + z * paso; if (t(i)) u = z; else if (z - u < D) f[i] |= bit; } u = 1e9; for (let z = largo - 1; z >= 0; z--) { const i = q * b + z * paso; if (t(i)) u = z; else if (u - z < D) f[i] |= bit * 2; } } };
  /* los dedos a veces quedan afuera de la mancha de piel: se suman por su color */
  const tono = es => { const a = [[], [], []]; for (let i = 0; i < n; i += 11) if (es(i)) for (let q = 0; q < 3; q++) a[q].push(d[i * 4 + q]); return a[0].length > 12 ? a.map(l => l.sort((x, y) => x - y)[l.length >> 1]) : null; }, cp = tono(i => piel[i] > .9), ct = tono(i => m[i] > .95 && piel[i] < .05), cerca = cp && media(piel, w, h, Math.round(Math.max(w, h) / 24));
  if (cp && ct) { const dif = (i, c) => Math.hypot(d[i * 4] - c[0], d[i * 4 + 1] - c[1], d[i * 4 + 2] - c[2]), P = piel.slice(); for (let i = 0; i < n; i++) if (cerca[i] > .03 && dif(i, cp) < dif(i, ct) * .7) P[i] = 1; piel = P; }
  pasada(h, w, 1, w, 1); pasada(w, 1, w, h, 4); const hueco = new Float32Array(n); let k = 0; for (let i = 0; i < n; i++) if (piel[i] > .12 && !t(i) && ((f[i] & 3) === 3 || (f[i] & 12) === 12)) { hueco[i] = 1; k++; } if (k < 60) return;
  const lisa = media(hueco, w, h, Math.round(Math.max(w, h) / 100)), firme = new Float32Array(n); for (let i = 0; i < n; i++) firme[i] = m[i] > .9 && !hueco[i] && lisa[i] === 0 ? 1 : 0; let falta = new Uint8Array(n); for (let i = 0; i < n; i++) falta[i] = lisa[i] > 0 ? 1 : 0; const canal = [0, 1, 2].map(q => firme.map((v, i) => v * d[i * 4 + q]));
  for (const r of [14, 30, 60, 120]) { const p = media(firme, w, h, r), c = canal.map(a => media(a, w, h, r)); let queda = 0; for (let i = 0; i < n; i++) if (falta[i]) { if (p[i] > .12) { const a = Math.min(1, lisa[i] * 2); for (let q = 0; q < 3; q++) d[i * 4 + q] = d[i * 4 + q] * (1 - a) + c[q][i] / p[i] * a; m[i] = Math.max(m[i], a); falta[i] = 0; } else queda++; } if (!queda) break; }
};

/* Devuelve una máscara por prenda: [{ m, clase }] */
const separar = async (c, d, w, h, R) => {
  const N = R?.N, n = w * h, I = new Float32Array(n); for (let i = 0; i < n; i++) I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const lado = Math.max(w, h), fino = (p, r = 130) => guiar(I, p, w, h, Math.max(4, Math.round(lado / r)), 4e-4);
  if (R?.persona) { /* ropa puesta: cada tipo de prenda por su lado, sin piel ni pelo */
    const l = G.map(k => ({ k, n: R.cuenta[k] })).filter(o => o.n > Math.max(R.ropa * .03, N * N * .003) && (o.k !== 'cinturon')).sort((a, b) => b.n - a.n); const sale = [];
    for (const { k } of l) {
      const p = estirar(R.prob[k], N, w, h), { v, l: ms } = manchas(i => p[i] > .5, w, h); if (!ms.length) continue; const van = ms.filter(o => o.n > ms[0].n * (k === 'calzado' ? .3 : .08)), b = junta(van), si = new Set(van.map(o => o.id));
      /* un pedacito que asoma por el borde de la foto no es una prenda */
      if (sale.length && (b.y1 > h - 4 || b.y0 < 4) && k !== 'calzado' && b.y1 - b.y0 < (b.x1 - b.x0) * (k === 'arriba' ? .6 : 1.1)) continue;
      const cerca = media(p.map((_, i) => si.has(v[i]) ? 1 : 0), w, h, Math.round(lado / 90)), m = fino(p, 110); for (let i = 0; i < n; i++) if (cerca[i] < .02) m[i] = 0; tapar(d, m, estirar(Float32Array.from(R.piel), N, w, h), w, h); sale.push({ m: sinMotas(m, w, h, k === 'calzado' ? .3 : .06), clase: k });
    }
    if (sale.length) return sale;
  }
  const o = await correr('borde', c, 320); let mi = 1e9, ma = -1e9; for (const v of o) { if (v < mi) mi = v; if (v > ma) ma = v; } const m = fino(estirar(Float32Array.from(o.subarray(0, 102400), v => (v - mi) / (ma - mi || 1)), 320, w, h));
  if (R && R.ropa > N * N * .015) {
    const s = estirar(R.algo, N, w, h), cerca = media(s.map(v => v > .5 ? 1 : 0), w, h, Math.round(lado / 70)); let nu = 0, ns = 0, dos = 0; for (let i = 0; i < n; i++) { const u = m[i] > .5, t = s[i] > .5; nu += u; ns += t; dos += u && t; }
    if (dos > nu * .45 || dos > ns * .7) { /* los dos ven lo mismo: afuera lo que no es tela (la percha, la mano, lo de al lado) */
      const { v, l } = manchas(i => m[i] > .5 && cerca[i] < .02, w, h), queda = new Set(l.filter(x => x.n > nu * .3 && dos < ns * .7).map(x => x.id)); for (let i = 0; i < n; i++) if (cerca[i] < .02 && !queda.has(v[i])) m[i] = 0;
      if (ns - dos > ns * .08) { const f = fino(s, 110); for (let i = 0; i < n; i++) if (f[i] > m[i]) m[i] = f[i]; }
    }
  }
  huecos(d, m, w, h);
  /* prendas apoyadas una al lado de la otra */
  const { v, l } = manchas(i => m[i] > .5, w, h); if (!l.length) return []; let g = l.filter(x => x.n > l[0].n * .16);
  const tono = x => { let s = [0, 0, 0], k = 0; for (let i = 0; i < n; i += 7) if (v[i] === x.id) { k++; for (let q = 0; q < 3; q++) s[q] += d[i * 4 + q]; } return s.map(a => a / (k || 1)); };
  const clase = ids => { if (!R) return 'arriba'; const k = Object.fromEntries(G.map(x => [x, 0])); let t = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const j = R.gana[y * N + x]; if (j && ids.has(v[Math.min(h - 1, (y + .5) * h / N | 0) * w + Math.min(w - 1, (x + .5) * w / N | 0)])) { k[G[j - 1]]++; t++; } } const b = junta(l.filter(x => ids.has(x.id))), [q, c] = Object.entries(k).sort((x, y) => y[1] - x[1])[0]; if (!t || c < t * .5) return 'arriba'; return q === 'entero' && b.y1 - b.y0 < (b.x1 - b.x0) * 1.5 ? 'arriba' : q; };
  let grupos = g.map(x => new Set([x.id]));
  if (g.length === 2) { const [a, b] = g.map(tono); if (clase(new Set(g.map(x => x.id))) === 'calzado' || (g[1].n > g[0].n * .6 && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 34)) grupos = [new Set(g.map(x => x.id))]; } /* un par: zapatillas, medias, guantes */
  if (grupos.length === 1) { const acostadas = grupos[0].size === 2 && g.every(x => x.x1 - x.x0 > (x.y1 - x.y0) * 1.15); return [{ m: l.length > 1 ? soloCon(m, v, grupos[0], w, h) : m, clase: acostadas ? 'calzado' : clase(grupos[0]) }]; } /* dos iguales, más anchas que altas: un par de zapatillas */
  return grupos.map(s => ({ m: soloCon(m, v, s, w, h), clase: clase(s) }));
};
const soloCon = (m, v, ids, w, h) => { const c = media(m.map((_, i) => ids.has(v[i]) ? 1 : 0), w, h, 3); return m.map((a, i) => c[i] > 0 && (!v[i] || ids.has(v[i])) ? a : 0); };

const sinMotas = (m, w, h, k) => { const { v, l } = manchas(i => m[i] > .45, w, h); return l.length < 2 ? m : soloCon(m, v, new Set(l.filter(o => o.n > l[0].n * k).map(o => o.id)), w, h); };

/* ajusta el cuadro al borde de la prenda y saca su color del centro */
const terminar = async (d0, w, h, m) => {
  const d = new Uint8ClampedArray(d0); if (m) for (let i = 0; i < m.length; i++) { const a = Math.max(0, Math.min(1, (m[i] - .38) / .3)); d[i * 4 + 3] = Math.round(a * a * (3 - 2 * a) * 255); }
  let x0 = w, y0 = h, x1 = 0, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 < 20 || y1 - y0 < 20) return null;
  const [f, gf] = lienzo(x1 - x0 + 1, y1 - y0 + 1); gf.putImageData(new ImageData(d, w, h), -x0, -y0);
  const cx = [[], [], []]; for (let y = y0 + (y1 - y0) * .25 | 0; y < y0 + (y1 - y0) * .8; y += 5) for (let x = x0 + (x1 - x0) * .25 | 0; x < x0 + (x1 - x0) * .75; x += 5) { const i = (y * w + x) * 4; if (d[i + 3] > 200) for (let q = 0; q < 3; q++) cx[q].push(d[i + q]); }
  const med = a => { a.sort((p, q) => p - q); return a[a.length >> 1] ?? 128; }, color = '#' + cx.map(a => med(a).toString(16).padStart(2, '0')).join('');
  return { color, blob: await new Promise((ok, no) => f.toBlob(b => b ? ok(b) : no(new Error('png')), 'image/png')) };
};

/* → { blob, color, tipo, metodo, mas } : la prenda principal y, en `mas`, las otras que haya en la foto */
async function recortar(img, { quitarFondo = true, alAvanzar } = {}) {
  let { c, g, w, h } = encuadrar(img), d = g.getImageData(0, 0, w, h).data, transp = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) transp++;
  const entera = async metodo => ({ ...(await terminar(d, w, h) || { color: '#808080', blob: await new Promise(ok => c.toBlob(ok, 'image/png')) }), tipo: '', metodo, mas: [] });
  if (transp > w * h * .03) return entera('transparente'); if (!quitarFondo) return entera('original');
  avance = alAvanzar; let ps, metodo = 'modelo';
  try {
    preparar('borde'); let R = null;
    try { const z = zonaRopa((R = await verRopa(c)), img), e = z && encuadrar(img, z); if (e) { const antes = R; R = await verRopa(e.c); if (R.ropa > R.N ** 2 * .05) { ({ c, g, w, h } = e); d = g.getImageData(0, 0, w, h).data; } else R = antes; } } catch (e) { console.warn('Sin el modelo de ropa:', e); }
    ps = await separar(c, d, w, h, R);
  } catch (e) { console.warn('Recorte sin modelos:', e); ps = [{ m: porColor(d, w, h), clase: 'arriba' }]; metodo = 'color'; }
  const l = []; for (const p of ps) { const r = await terminar(d, w, h, p.m); if (r) l.push({ ...r, tipo: metodo === 'modelo' ? TIPO[p.clase] : '' }); }
  return l.length ? { ...l[0], metodo, mas: l.slice(1) } : entera('fallo');
}
window.Recorte = { recortar };
}
