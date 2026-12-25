/* Recorta la prenda en el propio equipo, sin mandar la foto a ningún lado. Trabajan tres modelos (ONNX Runtime):
   - "ropa" (SegFormer b0) distingue qué es tela, qué es piel o pelo y qué es fondo.
   - "mira" y "marca" (SlimSAM) dibujan el contorno de lo que hay bajo cada punto: así se separan prendas encimadas.
   - "borde" (U²-Net-p) queda de respaldo, para lo que el de ropa no reconoce.
   Las cuentas están en js/separa.js y js/relleno.js. Los modelos corren en js/motor.js, en un hilo aparte. */
{
const { manchas, ampliar, mover, cuantos, lejos } = Separa;
const GRUPOS = { arriba: [4], abajo: [6], pollera: [5], entero: [7], calzado: [9, 10], gorra: [1], bufanda: [17], bolso: [16], cinturon: [8] }, G = Object.keys(GRUPOS), PIEL = [2, 3, 11, 12, 13, 14, 15];
const TIPO = { arriba: 'remera', abajo: 'jean', pollera: 'pollera', entero: 'vestido', calzado: 'zapatillas', gorra: 'gorra', bufanda: 'bufanda', bolso: 'bandolera', cinturon: 'cinturon' };
const guion = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('guion')); document.head.append(s); });
/* el hilo aparte; si el navegador no lo deja arrancar, se trabaja en la página */
let hilo = null, avance = null, nro = 0; const esperan = new Map();
const abrirHilo = () => { if (hilo !== null) return hilo; try { hilo = new Worker('js/motor.js'); } catch { return hilo = false; }
  const caer = () => { hilo = false; for (const f of esperan.values()) f.no(new Error('hilo')); esperan.clear(); }; hilo.onerror = caer; hilo.onmessageerror = caer;
  hilo.onmessage = ({ data }) => { if ('avance' in data) return avance?.(data.avance); const f = esperan.get(data.id); esperan.delete(data.id); data.error ? f?.no(new Error(data.error)) : f?.ok(data.y); }; return hilo; };
const enPagina = async () => { if (!window.Motor) await guion('js/motor.js'); Motor.alAvanzar = x => avance?.(x); return Motor; };
const llamar = async (que, ...con) => { const w = abrirHilo(); if (w) try { return await new Promise((ok, no) => { const id = ++nro; esperan.set(id, { ok, no }); w.postMessage({ id, que, con }); }); } catch (e) { if (que === 'rellenar' && hilo === w) throw e; console.warn('El hilo aparte no anduvo:', e.message); hilo = false; w.terminate(); } return (await enPagina()).hacer[que](...con); };
const preparar = (...ks) => { const w = abrirHilo(); if (w) w.postMessage({ que: 'preparar', con: ks }); };

/* deja respirar a la página entre un cálculo y otro */
const respiro = () => new Promise(ok => setTimeout(ok));
const cada = async (l, f) => { const o = []; for (const x of l) { await respiro(); o.push(await f(x)); } return o; };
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
  let hay = 0; const gral = [0, 0, 0]; for (let i = 0; i < n; i++) if (f[i]) { hay++; for (let q = 0; q < 3; q++) gral[q] += d[i * 4 + q]; } if (!hay) return;
  const es = i => { let a = 0, b = 0; for (let q = 0; q < 3; q++) { const c = peso[i] < .04 ? gral[q] / hay : fondo[q][i] / peso[i]; a += (d[i * 4 + q] - c) ** 2; b += (tela[q] - c) ** 2; } return b > 6400 && a < 1300 && a < b * .16; };
  const pila = [], v = new Uint8Array(n); for (let i = 0; i < n; i++) if (m[i] < .2) { v[i] = 1; pila.push(i); }
  while (pila.length) { const i = pila.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !v[j] && es(j)) { v[j] = 2; pila.push(j); } }
  const s = media(m.map((a, i) => v[i] === 2 ? 0 : a), w, h, 1); for (let i = 0; i < n; i++) if (v[i] === 2 || s[i] < m[i] - .1) m[i] = Math.min(m[i], s[i]);
};

/* pasa la foto por un modelo y devuelve sus números */
const correr = async (k, c, L) => {
  const [, g] = lienzo(L, L); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, L, L);
  const e = g.getImageData(0, 0, L, L).data, t = new Float32Array(3 * L * L); let max = 255; if (k === 'borde') { max = 1; for (let i = 0; i < e.length; i++) if (i % 4 < 3 && e[i] > max) max = e[i]; }
  const mu = [.485, .456, .406], de = [.229, .224, .225]; for (let i = 0; i < L * L; i++) for (let q = 0; q < 3; q++) t[q * L * L + i] = (e[i * 4 + q] / max - mu[q]) / de[q];
  return llamar('correr', k, t, L);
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
  const igual = tp && tt && lejos(tp, tt) < 12 && piel < ropa * .25, persona = (!igual && (piel > ropa * .06 || cara > ropa * .25)) || ((piel > ropa * .025 || cara > ropa * .08) && esPiel());
  return { N, prob, algo, gana, piel: piernas, carne, cuenta, ropa, persona, tp, tt };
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

/* Contornos bajo cada tanda de puntos. Los puntos van en la grilla de 256×256 de js/separa.js. */
const contornos = (c, w, h, tandas, extra) => {
  const S = 512, k = S / Math.max(w, h), W = Math.round(w * k), H = Math.round(h * k), [, g] = lienzo(S, S); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H); const e = g.getImageData(0, 0, S, S).data, t = new Float32Array(3 * S * S), mu = [.485, .456, .406], de = [.229, .224, .225];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let q = 0; q < 3; q++) t[q * S * S + y * S + x] = (e[(y * S + x) * 4 + q] / 255 - mu[q]) / de[q];
  const por = Math.max(...tandas.map(a => a.length)), xy = [], signos = []; for (const a of tandas) for (let i = 0; i < por; i++) { const p = a[i] || a[0]; xy.push((p[0] + .5) * 4, (p[1] + .5) * 4); signos.push(p[2] ? 1 : 0); }
  return extra ? llamar('armar', t, S, Float32Array.from(xy), signos, ...extra) : llamar('contornos', t, S, Float32Array.from(xy), signos, por);
};
const GR = Separa.L, enGrilla = (a, N, w, h) => { const k = GR / Math.max(w, h), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), z = estirar(a, N, W, H), o = new Float32Array(GR * GR); for (let y = 0; y < H; y++) o.set(z.subarray(y * W, y * W + W), y * GR); return o; };
/* distancia que mira el tono más que la luz: una sombra sobre la tela no es piel */
const tinte = (r, g, b, c) => Math.hypot((r - g) - (c[0] - c[1]), (g - b) - (c[1] - c[2])) + .25 * Math.abs(r + g + b - c[0] - c[1] - c[2]) / 3;
const seguir = x => 1 / (1 + Math.exp(-x));

/* La parte de la foto que tapan los brazos o las manos y hay que completar con tela */
const tapar = async (d, m, piel, viste, cara, w, h) => {
  const n = w * h, lado = Math.max(w, h), D = lado / 4, f = new Uint8Array(n);
  /* los dedos a veces quedan afuera de la mancha de piel: se suman por su color */
  const tono = es => { const a = [[], [], []]; for (let i = 0; i < n; i += 11) if (es(i)) for (let q = 0; q < 3; q++) a[q].push(d[i * 4 + q]); return a[0].length > 12 ? a.map(l => l.sort((x, y) => x - y)[l.length >> 1]) : null; }, cp = tono(i => piel[i] > .9), ct = tono(i => m[i] > .95 && piel[i] < .05), cerca = cp && media(piel, w, h, Math.round(lado / 24));
  if (cp && ct) { const dif = (i, c) => tinte(d[i * 4], d[i * 4 + 1], d[i * 4 + 2], c), P = piel.slice(); if (tinte(...cp, ct) > 14) for (let i = 0; i < n; i++) { const a = dif(i, cp), b = dif(i, ct); if (cerca[i] > .03 && a < b * .6 && lejos([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], cp) < 110) P[i] = 1; else if (P[i] && b < a * .5) P[i] = 0; } piel = P; }
  const tela = new Uint8Array(n), brazo = new Uint8Array(n); for (let i = 0; i < n; i++) { tela[i] = m[i] > .6 && piel[i] < .15 ? 1 : 0; brazo[i] = piel[i] > .12 && !tela[i] ? 1 : 0; }
  { const { v, l } = manchas(i => brazo[i], w, h), no = new Set(); for (const o of l) { let c = 0; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (v[y * w + x] === o.id) c += cara[y * w + x]; if (c > o.n * .25) no.add(o.id); } if (no.size) for (let i = 0; i < n; i++) if (no.has(v[i])) brazo[i] = 0;
    const t = manchas(i => tela[i], w, h), si = new Set(t.l.filter(o => o.n > t.l[0].n * .04).map(o => o.id)); for (let i = 0; i < n; i++) if (tela[i] && !si.has(t.v[i])) tela[i] = 0; }
  const pasada = (a, b, paso, largo, bit, D) => { for (let q = 0; q < a; q++) { let u = -1e9; for (let z = 0; z < largo; z++) { const i = q * b + z * paso; if (tela[i]) u = z; else if (z - u < D) f[i] |= bit; } u = 1e9; for (let z = largo - 1; z >= 0; z--) { const i = q * b + z * paso; if (tela[i]) u = z; else if (u - z < D) f[i] |= bit * 2; } } };
  pasada(h, w, 1, w, 1, D); pasada(w, 1, w, h, 4, D * .56); const hueco = new Uint8Array(n); for (let i = 0; i < n; i++) if (brazo[i] && ((f[i] & 3) === 3 || (f[i] & 12) === 12)) hueco[i] = 1;
  /* un brazo apoyado sobre el costado de la prenda: se completa hasta el borde que tendría la tela */
  const toca = mover(tela, 2, w, h), { v, l } = manchas(i => brazo[i], w, h), borde = (v, o, f) => { let t = 0; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) { const i = y * w + x; if (v[i] === o.id && ((x && v[i - 1] !== o.id) || (x < w - 1 && v[i + 1] !== o.id) || (y && v[i - w] !== o.id) || (y < h - 1 && v[i + w] !== o.id))) { t++; f(i); } } return t; };
  /* un brazo que cuelga al lado de la prenda no la tapa, aunque un pedacito quede entre dos bordes de tela: se rellena si tapa una buena parte o si está bien rodeado */
  { const junto = mover(tela, Math.round(lado / 75), w, h), u = manchas(i => hueco[i], w, h), no = new Set(), brazoDe = new Map(l.map(o => [o.id, o.n])); for (const o of u.l) { let k = 0, de = 0; const t = borde(u.v, o, i => { k += junto[i]; de = v[i]; }), parte = o.n / (brazoDe.get(de) || o.n); if (k < t * .8 && parte < .35) no.add(o.id); } for (let i = 0; i < n; i++) if (no.has(u.v[i])) hueco[i] = 0; }
  for (const o of l) { if (o.n < n * .002) break; let junto = 0; const largo = borde(v, o, i => { junto += toca[i]; }); if (junto < largo * .42) continue; const y0 = Math.max(0, o.y0 - (lado * .04 | 0)), y1 = Math.min(h - 1, o.y1 + (lado * .04 | 0)), izq = [], der = []; for (let y = y0; y <= y1; y++) { let a = -1, b = -1; for (let x = 0; x < w; x++) if (tela[y * w + x]) { if (a < 0) a = x; b = x; } if (a >= 0) { izq.push([a, y]); der.push([b, y]); } } if (izq.length < 3) continue;
    const casco = (ps, s) => { const c = []; for (const p of ps) { while (c.length > 1) { const [a, b] = [c[c.length - 2], c[c.length - 1]]; if (s * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) <= 0) c.pop(); else break; } c.push(p); } const e = new Map(); for (let k = 1; k < c.length; k++) for (let y = c[k - 1][1]; y <= c[k][1]; y++) e.set(y, c[k - 1][0] + (c[k][0] - c[k - 1][0]) * (y - c[k - 1][1]) / (c[k][1] - c[k - 1][1])); return e; }, A = casco(izq, -1), B = casco(der, 1);
    for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) { const i = y * w + x; if (v[i] === o.id && x >= (A.get(y) ?? 1e9) && x <= (B.get(y) ?? -1)) hueco[i] = 1; } }
  { const s = media(hueco, w, h, Math.max(2, Math.round(lado / 90))); for (let i = 0; i < n; i++) hueco[i] = s[i] > .45 && !tela[i] ? 1 : 0; /* sin escalones */
    const lleno = m.map((_, i) => tela[i] || hueco[i] ? 1 : 0), { v: vh, l: lh } = manchas(i => !lleno[i], w, h), sumar = new Set(), vuelve = new Uint8Array(n); /* agujeritos encerrados: se tapan, salvo que se vea el fondo */
    for (const o of lh) { if (o.x0 < 1 || o.y0 < 1 || o.x1 > w - 2 || o.y1 > h - 2 || o.n > n * .02) continue; let f = 0; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (vh[y * w + x] === o.id) f += viste[y * w + x]; if (f > o.n * .5) sumar.add(o.id); }
    for (let i = 0; i < n; i++) if (sumar.has(vh[i])) { const a = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; if (cp && ct && tinte(...a, cp) < tinte(...a, ct)) { hueco[i] = 1; brazo[i] = 1; } else { m[i] = 1; vuelve[i] = 1; } }
    const orilla = mover(vuelve, Math.max(3, Math.round(lado / 180)), w, h); for (let i = 0; i < n; i++) if (orilla[i] && !brazo[i] && !hueco[i] && viste[i] > .6) m[i] = 1; } /* sin una rayita alrededor */
  if (cuantos(hueco) < 60) return;
  const ancho = mover(hueco, Math.max(2, Math.round(lado / 130)), w, h), fuente = new Uint8Array(n), lejosPiel = mover(brazo, Math.max(3, Math.round(lado / 100)), w, h); let nh = 0;
  for (let i = 0; i < n; i++) { hueco[i] = ancho[i] && (hueco[i] || brazo[i] || m[i] > .35) ? 1 : 0; nh += hueco[i]; fuente[i] = m[i] > .92 && !hueco[i] && !lejosPiel[i] ? 1 : 0; }
  { /* se copia solo de tela con los colores que rodean al hueco: una estrella del estampado no va a parar a la manga */
    const aro = mover(hueco, Math.round(lado / 28), w, h), caja = i => (d[i * 4] >> 5) * 64 + (d[i * 4 + 1] >> 5) * 8 + (d[i * 4 + 2] >> 5), c = new Float32Array(512); let t = 0; for (let i = 0; i < n; i++) if (aro[i] && fuente[i]) { c[caja(i)]++; t++; }
    if (t > 200) { const vale = new Uint8Array(512); for (let a = 0; a < 512; a++) if (c[a] > t * .03) for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) { const X = (a >> 6) + x, Y = (a >> 3 & 7) + y, Z = (a & 7) + z; if (X >= 0 && Y >= 0 && Z >= 0 && X < 8 && Y < 8 && Z < 8 && Math.abs(x) + Math.abs(y) + Math.abs(z) < 2) vale[X * 64 + Y * 8 + Z] = 1; }
      for (let i = 0; i < n; i++) if (fuente[i] && !vale[caja(i)]) fuente[i] = 0; } }
  const lisa = media(hueco, w, h, 2); let nuevo = null; try { nuevo = nh < cuantos(fuente) * 1.5 ? await llamar('rellenar', d, hueco, fuente, w, h) : null; } catch (e) { console.warn('Sin relleno fino:', e.message); }
  if (nuevo) { /* la textura sale de lo copiado; la luz, de la tela que rodea al hueco */
    const r1 = Math.round(lado / 26), hf = Float32Array.from(hueco), ff = Float32Array.from(fuente), ph = media(hf, w, h, r1), corr = [0, 1, 2].map(q => { const a = media(hf.map((x, i) => x * nuevo[i * 4 + q]), w, h, r1), o = new Float32Array(n), listo = new Uint8Array(n); for (const r2 of [14, 24, 40, 70]) { const pf = media(ff, w, h, r2), b = media(ff.map((x, i) => x * d[i * 4 + q]), w, h, r2); for (let i = 0; i < n; i++) if (hueco[i] && !listo[i] && pf[i] > .1) { listo[i] = 1; o[i] = Math.max(-45, Math.min(45, b[i] / pf[i] - a[i] / ph[i])); } } const so = media(o, w, h, r1); return so.map((x, i) => ph[i] ? x / ph[i] : 0); });
    for (let i = 0; i < n; i++) if (hueco[i]) for (let q = 0; q < 3; q++) nuevo[i * 4 + q] = nuevo[i * 4 + q] + corr[q][i];
    for (let i = 0; i < n; i++) if (hueco[i]) { const a = m[i] > .6 && !brazo[i] ? lisa[i] : 1; for (let q = 0; q < 3; q++) d[i * 4 + q] = d[i * 4 + q] * (1 - a) + nuevo[i * 4 + q] * a; m[i] = Math.max(m[i], Math.min(1, lisa[i] * 1.6)); } return; }
  const firme = Float32Array.from(fuente), falta = hueco.slice(), canal = [0, 1, 2].map(q => firme.map((a, i) => a * d[i * 4 + q])); /* sin tela de donde copiar: color de alrededor */
  for (const r of [14, 30, 60, 120]) { const p = media(firme, w, h, r), c = canal.map(a => media(a, w, h, r)); let queda = 0; for (let i = 0; i < n; i++) if (falta[i]) { if (p[i] > .12) { for (let q = 0; q < 3; q++) d[i * 4 + q] = c[q][i] / p[i]; m[i] = Math.max(m[i], Math.min(1, lisa[i] * 1.6)); falta[i] = 0; } else queda++; } if (!queda) break; }
};

/* El gancho de la percha: una punta finita que sale para arriba, agarrada de un solo lado y de otro color que la tela.
   Un bretel queda, porque se agarra de los dos lados o es del color de la prenda. */
const sinGancho = (d, m, algo, w, h) => {
  const n = w * h, lado = Math.max(w, h), r = Math.max(3, Math.round(lado / 60)), b = new Uint8Array(n); let y0 = h, y1 = 0, k = 0; for (let i = 0; i < n; i++) if (m[i] > .4) { b[i] = 1; k++; const y = i / w | 0; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (!k) return m;
  const firme = mover(mover(b, -r, w, h), r, w, h), alto = y0 + (y1 - y0) * .3, { v, l } = manchas(i => b[i] && !firme[i] && i / w < alto, w, h), t = [[], [], []]; for (let i = 0; i < n; i += 13) if (firme[i]) for (let q = 0; q < 3; q++) t[q].push(d[i * 4 + q]); if (t[0].length < 20) return m; const tela = t.map(a => a.sort((x, y) => x - y)[a.length >> 1]), fuera = new Uint8Array(n); let hay = 0;
  for (const o of l) { if (o.n < 6) break; if (o.n > k * .02 || o.y1 - o.y0 < 3) continue; let otro = 0, si = 0, apoyos = 0; const s = [0, 0, 0];
    for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) { const i = y * w + x; if (v[i] !== o.id) continue; si += algo[i]; for (let q = 0; q < 3; q++) s[q] += d[i * 4 + q]; }
    const arriba = manchas(i => { const y = i / (o.x1 - o.x0 + 3) | 0, x = i % (o.x1 - o.x0 + 3), X = o.x0 - 1 + x, Y = o.y0 - 1 + y; if (X < 0 || Y < 0 || X >= w || Y >= h) return false; const j = Y * w + X; return firme[j] && ((X && v[j - 1] === o.id) || (X < w - 1 && v[j + 1] === o.id) || (Y && v[j - w] === o.id) || (Y < h - 1 && v[j + w] === o.id)); }, o.x1 - o.x0 + 3, o.y1 - o.y0 + 3); apoyos = arriba.l.filter(a => a.n > 2).length;
    let techo = h; for (let x = Math.max(0, o.x0 - 2 * r); x <= Math.min(w - 1, o.x1 + 2 * r); x++) for (let y = 0; y < techo; y++) if (firme[y * w + x]) { techo = y; break; }
    otro = lejos(s.map(a => a / o.n), tela); if (o.y0 < techo - 2 && apoyos < 2 && (otro > 45 || si < o.n * .6)) { hay = 1; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (v[y * w + x] === o.id) fuera[y * w + x] = 1; } }
  const cuello = manchas(i => b[i] && algo[i] < .4 && i / w < y0 + (y1 - y0) * .22 && lejos([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]], tela) > 60, w, h); for (const o of cuello.l) if (o.n > lado / 20 && o.n < k * .04) { hay = 1; for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) if (cuello.v[y * w + x] === o.id) { fuera[y * w + x] = 1; firme[y * w + x] = 0; } }
  if (!hay) return m; const cerca = media(mover(fuera, 2, w, h), w, h, 1); return m.map((a, i) => firme[i] ? a : a * (1 - Math.min(1, cerca[i] * 1.5)));
};

/* Ropa puesta: cada tipo de prenda por su lado, sin piel ni pelo */
const puesta = async (c, d, w, h, R, fino) => {
  const N = R.N, lado = Math.max(w, h), n = w * h, l = G.map(k => ({ k, n: R.cuenta[k] })).filter(o => o.n > Math.max(R.ropa * .03, N * N * .003) && o.k !== 'cinturon').sort((a, b) => b.n - a.n), van = [];
  for (const { k } of l) {
    const p = enGrilla(R.prob[k], N, w, h), { v, l: ms } = manchas(i => p[i] > .5, GR, GR); if (!ms.length) continue; const si = ms.filter(o => o.n > ms[0].n * (k === 'calzado' ? .3 : .08)), b = junta(si), ids = new Set(si.map(o => o.id)), W = w * GR / lado, H = h * GR / lado;
    /* un pedacito que asoma por el borde de la foto no es una prenda */
    if (van.length && (b.y1 > H - 3 || b.y0 < 2) && k !== 'calzado' && b.y1 - b.y0 < (b.x1 - b.x0) * (k === 'arriba' ? .6 : 1.1)) continue;
    if (k === 'calzado' && b.y1 > H - 3 && si.every(o => o.y1 - o.y0 < (o.x1 - o.x0) * .3)) continue;
    van.push({ k, p, z: p.map((_, i) => ids.has(v[i]) ? 1 : 0) });
  }
  if (!van.length) return [];
  /* puntos bien adentro de una zona, separados entre sí */
  const adentro = (z, cuantosP, r = 24) => { const s = [], u = Uint8Array.from(z); for (let k = 0; k < cuantosP; k++) { let m = u, i = -1; for (;;) { const e = mover(m, -2), j = e.indexOf(1); if (j < 0) { i = m.indexOf(1); const l = []; for (let q = 0; q < m.length; q++) if (m[q]) l.push(q); i = l.length ? l[l.length >> 1] : -1; break; } m = e; } if (i < 0) break; const x = i % GR, y = i / GR | 0; s.push([x, y]); for (let q = 0; q < u.length; q++) if (u[q] && Math.hypot(q % GR - x, (q / GR | 0) - y) < r) u[q] = 0; } return s; };
  const caraG = enGrilla(Float32Array.from(R.carne, (a, i) => a && !R.piel[i] ? 1 : 0), N, w, h), pielG = enGrilla(Float32Array.from(R.piel), N, w, h), zc = caraG.map(a => a > .5 ? 1 : 0), zp = pielG.map(a => a > .5 ? 1 : 0), { v: vp, l: lp } = manchas(i => zp[i], GR, GR), brazos = lp.filter(o => o.n > 60).slice(0, 4).map(o => zp.map((_, i) => vp[i] === o.id ? 1 : 0)), no = [...adentro(zp, 3), ...adentro(zc, 1)], tandas = [];
  for (const o of van) tandas.push([...adentro(o.z, o.k === 'calzado' ? 2 : 5).map(p => [...p, 1]), ...no.map(p => [...p, 0]), ...van.filter(q => q !== o).flatMap(q => adentro(q.z, 1)).map(p => [...p, 0])]);
  for (const z of brazos) tandas.push([...adentro(z, 3, 14).map(p => [...p, 1]), ...van.flatMap(q => adentro(q.z, 2)).map(p => [...p, 0])]);
  const [, gc] = lienzo(GR, GR); gc.imageSmoothingQuality = 'high'; gc.drawImage(c, 0, 0, Math.round(w * GR / lado), Math.round(h * GR / lado)); const dg = gc.getImageData(0, 0, GR, GR).data, dentro = R.algo && enGrilla(R.algo, N, w, h), tonoG = es => { const a = [[], [], []]; for (let i = 0; i < GR * GR; i++) if (es(i)) for (let q = 0; q < 3; q++) a[q].push(dg[i * 4 + q]); return a[0].length > 20 ? a.map(l => l.sort((x, y) => x - y)[l.length >> 1]) : null; }, tf = tonoG(i => dentro[i] < .05 && (i % GR) < w * GR / lado - 1 && (i / GR | 0) < h * GR / lado - 1);
  /* lo que el contorno dejó afuera en pleno medio de la prenda: si es del color de la tela, vuelve */
  const completar = (g, z) => { const t = tonoG(i => z[i] && g[i] > 0); if (!t) return g; const e = mover(Uint8Array.from(z), -2), { v, l } = manchas(i => z[i] && g[i] <= 0, GR, GR), o = g.slice(); for (const m of l) { const c = tonoG(i => v[i] === m.id && e[i]); if (!c || m.n < 12) continue; const a = lejos(c, t), b = tf ? lejos(c, tf) : 255, piel = R.tp && tinte(...c, R.tp) < tinte(...c, t) && lejos(c, R.tp) < 90; if (piel || a > 90 || a > b * .6) continue; for (let i = 0; i < o.length; i++) if (v[i] === m.id) o[i] = 3; } return o; };
  let r = null; try { r = await contornos(c, w, h, tandas); } catch (e) { console.warn('Sin contornos:', e.message); }
  /* de los tres contornos, el que más se parece a lo que vio el modelo de ropa */
  const mejor = (j, z, minimo) => { if (!r) return null; const q = r.mapas.length / r.puntajes.length, s = Math.round(Math.sqrt(q)); let gana = null, top = minimo; for (let k = 0; k < 3; k++) { const g = ampliar(r.mapas.subarray((j * 3 + k) * q, (j * 3 + k + 1) * q), s, GR, GR, GR); let y = 0, u = 0; for (let i = 0; i < g.length; i++) { const a = g[i] > 0, b = z[i] > 0; y += a && b; u += a || b; } if (y / u > top) { top = y / u; gana = g; } } return gana; };
  const piel = estirar(Float32Array.from(R.piel), N, w, h); brazos.forEach((z, j) => { const g = mejor(van.length + j, z, .5); if (!g) return; const a = ampliar(g, GR, lado, w, h); for (let i = 0; i < n; i++) { const s = seguir(a[i]); if (s > piel[i]) piel[i] = s; } });
  /* lo que tiene el tono de la prenda no es piel, aunque el contorno del brazo lo incluya */
  if (R.tp && R.tt && tinte(...R.tp, R.tt) > 14) for (let i = 0; i < n; i++) if (piel[i] > .05) { const a = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; if (tinte(...a, R.tt) < tinte(...a, R.tp) * .6) piel[i] = 0; }
  const cara = ampliar(caraG, GR, lado, w, h);
  const viste = estirar(R.algo.map((_, i) => Math.min(1, G.reduce((a, k) => a + R.prob[k][i], 0))), N, w, h), sale = []; for (let j = 0; j < van.length; j++) {
    const { k, p, z } = van[j], g0 = mejor(j, z, .6), g = g0 && completar(g0, z), cerca = ampliar(mover(Uint8Array.from(z), 5), GR, lado, w, h), base = ampliar(p, GR, lado, w, h), pleno = g && ampliar(g, GR, lado, w, h), m = fino(g ? pleno.map(seguir) : base, 130);
    for (let i = 0; i < n; i++) if (cerca[i] < .02) m[i] = 0; else { if (base[i] < .5 && m[i] > .05 && R.tp && R.tt) { const a = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; if (tinte(...a, R.tp) < tinte(...a, R.tt) * .9) m[i] = 0; } const q = Math.max(piel[i], cara[i]); if (q > .5) m[i] = Math.min(m[i], 1 - q); }
    await tapar(d, m, piel, viste, cara, w, h); sale.push({ m: sinMotas(m, w, h, k === 'calzado' ? .3 : .06), clase: k, tapada: k === 'arriba' && R.piel.reduce((a, x) => a + x, 0) < R.cuenta.arriba * .1 });
  }
  return sale;
};

/* → { piezas: [{ m, clase }], otra } : una máscara por prenda. `otra` es la otra forma de leer la foto
   (todo como una sola prenda, o separado), por si la primera no era la correcta. */
const separar = async (c, d, w, h, R) => {
  const N = R?.N, n = w * h, I = new Float32Array(n); for (let i = 0; i < n; i++) I[i] = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; const lado = Math.max(w, h), fino = (p, r = 130) => guiar(I, p, w, h, Math.max(4, Math.round(lado / r)), 4e-4);
  if (R?.persona) { const piezas = await puesta(c, d, w, h, R, fino); if (piezas.length) return { piezas }; }
  /* de qué tipo es lo que quedó adentro de una máscara */
  const clase = m => { if (!R) return 'arriba'; const k = Object.fromEntries(G.map(x => [x, 0])); let t = 0, x0 = N, x1 = 0, y0 = N, y1 = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const j = R.gana[y * N + x]; if (m[Math.min(h - 1, (y + .5) * h / N | 0) * w + Math.min(w - 1, (x + .5) * w / N | 0)] < .5) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (j) { k[G[j - 1]]++; t++; } } if (k.pollera > t * .3 && k.arriba > t * .15) return 'entero'; /* torso y pollera de una pieza: es un vestido */ const [q, a] = Object.entries(k).sort((x, y) => y[1] - x[1])[0]; if (!t || a < t * .5) return 'arriba'; return q === 'entero' && (y1 - y0) * h < (x1 - x0) * w * 1.5 ? 'arriba' : q; };
  const unir = ms => { const o = ms[0].slice(); for (const m of ms) for (let i = 0; i < n; i++) if (m[i] > o[i]) o[i] = m[i]; return o; };
  const pieza = m => ({ m, clase: clase(m) }), color = m => { let s = [0, 0, 0], k = 0; for (let i = 0; i < n; i += 7) if (m[i] > .6) { k++; for (let q = 0; q < 3; q++) s[q] += d[i * 4 + q]; } return s.map(a => a / (k || 1)); };
  /* dos iguales son un par: zapatillas, medias, guantes. Si están más anchas que altas, son calzado */
  const par = ms => { if (ms.length !== 2) return null; const [a, b] = ms.map(m => { let k = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < n; i++) if (m[i] > .5) { k++; const x = i % w, y = i / w | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { k, an: x1 - x0, al: y1 - y0, c: color(m) }; }), todo = unir(ms), q = clase(todo); return q === 'calzado' || (Math.min(a.k, b.k) > Math.max(a.k, b.k) * .6 && lejos(a.c, b.c) < 34) ? { m: todo, clase: a.an > a.al * 1.15 && b.an > b.al * 1.15 ? 'calzado' : q } : null; };
  const armar = ms => { const p = par(ms); return p ? { piezas: [p], otra: () => ms.map(pieza) } : { piezas: ms.map(pieza), otra: ms.length > 1 ? () => [pieza(unir(ms))] : null }; };
  if (R && R.ropa > N * N * .015) try {
    const z = Separa.puntos(enGrilla(R.algo, N, w, h).map(a => a > .5 ? 1 : 0)); if (z.P.length) {
      const k = GR / lado, [, g] = lienzo(GR, GR); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, Math.round(w * k), Math.round(h * k));
      const A = await contornos(c, w, h, z.P.map(p => [[p[0], p[1], 1]]), [z, g.getImageData(0, 0, GR, GR).data]); if (A.some(o => o.clara || o.seguro)) {
        const algo = ampliar(enGrilla(R.algo, N, w, h), GR, lado, w, h), acabar = m => { huecos(d, m, w, h); return sinGancho(d, sinMotas(m, w, h, .06), algo, w, h); }, plena = g => acabar(fino(ampliar(g, GR, lado, w, h).map(seguir)));
        let bordes = null; if (A.some(o => o.acuerdo < .9 && !o.seguro)) { const b = await correr('borde', c, 320); let mi = 1e9, ma = -1e9; for (let i = 0; i < 102400; i++) { if (b[i] < mi) mi = b[i]; if (b[i] > ma) ma = b[i]; } bordes = estirar(Float32Array.from(b.subarray(0, 102400), v => (v - mi) / (ma - mi || 1)), 320, w, h); }
        const entera = o => { if (o.acuerdo >= .9 || !bordes) return plena(o.junta); const a = ampliar(o.junta, GR, lado, w, h), z = ampliar(mover(o.zona, 5), GR, lado, w, h), t = ampliar(o.zona, GR, lado, w, h); return acabar(fino(a.map((x, i) => z[i] < .1 ? 0 : (seguir(x) * 1.2 + t[i] * .8 + bordes[i]) / 3))); };
        const juntas = () => cada(A, entera), sueltas = async () => (await cada(A, o => o.sueltas ? cada(o.sueltas, plena) : [entera(o)])).flat();
        if (!A.some(o => o.sueltas)) return armar(await juntas());
        if (A.length === 2) { const J = await juntas(), p = par(J); if (p) return { piezas: [p], otra: async () => (await sueltas()).map(pieza) }; } /* un par con suela de otro color */
        let segura = false; for (const o of A) if (!segura && o.seguro) { await respiro(); segura = clase(plena(o.junta)) !== 'calzado'; } await respiro();
        const elegida = segura ? (await cada(A, o => o.seguro ? cada(o.sueltas, plena) : [entera(o)])).flat() : await juntas(); return { piezas: elegida.length > 1 ? elegida.map(pieza) : armar(elegida).piezas, otra: async () => (await (segura ? juntas() : sueltas())).map(pieza) };
      }
    }
  } catch (e) { console.warn('Sin contornos:', e.message); }
  /* respaldo: el modelo de bordes, corregido con el de ropa */
  const o = await correr('borde', c, 320); let mi = 1e9, ma = -1e9; for (const v of o) { if (v < mi) mi = v; if (v > ma) ma = v; } const m = fino(estirar(Float32Array.from(o.subarray(0, 102400), v => (v - mi) / (ma - mi || 1)), 320, w, h));
  if (R && R.ropa > N * N * .015) {
    const s = estirar(R.algo, N, w, h), cerca = media(s.map(v => v > .5 ? 1 : 0), w, h, Math.round(lado / 70)); let nu = 0, ns = 0, dos = 0; for (let i = 0; i < n; i++) { const u = m[i] > .5, t = s[i] > .5; nu += u; ns += t; dos += u && t; }
    if (dos > nu * .45 || dos > ns * .7) { /* los dos ven lo mismo: afuera lo que no es tela (la percha, la mano, lo de al lado) */
      const { v, l } = manchas(i => m[i] > .5 && cerca[i] < .02, w, h), queda = new Set(l.filter(x => x.n > nu * .3 && dos < ns * .7).map(x => x.id)); for (let i = 0; i < n; i++) if (cerca[i] < .02 && !queda.has(v[i])) m[i] = 0;
      if (ns - dos > ns * .08) { const f = fino(s, 110); for (let i = 0; i < n; i++) if (f[i] > m[i]) m[i] = f[i]; }
    }
  }
  huecos(d, m, w, h); const { v, l } = manchas(i => m[i] > .5, w, h); if (!l.length) return { piezas: [] };
  return armar(l.filter(x => x.n > l[0].n * .16).map(x => l.length > 1 ? soloCon(m, v, new Set([x.id]), w, h) : m));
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

/* El tipo de prenda según su forma y su color. Es una primera idea: después la IA, si está, la mejora. */
const tipoDe = ({ m, clase, tapada }, w, h, color) => {
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const an = x1 - x0 + 1, al = y1 - y0 + 1;
  if (clase === 'arriba') { /* manga larga: a media altura se ven manga, cuerpo y manga */
    if (tapada) return 'buzo'; let filas = 0, tres = 0; for (let y = y0 + al * .55 | 0; y < y0 + al * .8; y += 3) { let k = 0, u = 0; for (let x = x0; x <= x1 + 1; x++) if (x <= x1 && m[y * w + x] > .5) u++; else { if (u > an * .04) k++; u = 0; } filas++; if (k > 2) tres++; } return tres > filas * .4 ? 'buzo' : 'remera';
  }
  if (clase === 'abajo') { if (al < an * 1.25) return 'short'; const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)); return b > r + 8 || Math.max(r, g, b) < 70 ? 'jean' : 'chino'; }
  return TIPO[clase] || '';
};

/* → { blob, color, tipo, metodo, mas, otra } : la prenda principal y, en `mas`, las otras que haya en la foto.
   `otra()` devuelve lo mismo leyendo la foto de la otra forma (una sola prenda, o separadas). */
async function recortar(img, { quitarFondo = true, alAvanzar } = {}) {
  let { c, g, w, h } = encuadrar(img), d = g.getImageData(0, 0, w, h).data, transp = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) transp++;
  const entera = async metodo => ({ ...(await terminar(d, w, h) || { color: '#808080', blob: await new Promise(ok => c.toBlob(ok, 'image/png')) }), tipo: '', metodo, mas: [] });
  if (transp > w * h * .03) return entera('transparente'); if (!quitarFondo) return entera('original');
  avance = alAvanzar; let s, metodo = 'modelo';
  try {
    preparar('ropa', 'mira', 'marca'); let R = null;
    try { const z = zonaRopa((R = await verRopa(c)), img), e = z && encuadrar(img, z); if (e) { const antes = R; R = await verRopa(e.c); if (R.ropa > R.N ** 2 * .05) { ({ c, g, w, h } = e); d = g.getImageData(0, 0, w, h).data; } else R = antes; } } catch (e) { console.warn('Sin el modelo de ropa:', e); }
    s = await separar(c, d, w, h, R);
  } catch (e) { console.warn('Recorte sin modelos:', e); s = { piezas: [{ m: porColor(d, w, h), clase: 'arriba' }] }; metodo = 'color'; }
  const cerrar = async (ps, otra) => { const l = []; for (const p of ps) { await respiro(); const r = await terminar(d, w, h, p.m); if (r) l.push({ ...r, tipo: metodo === 'modelo' ? tipoDe(p, w, h, r.color) : '' }); } return l.length ? { ...l[0], metodo, mas: l.slice(1), otra } : null; };
  return await cerrar(s.piezas, s.otra && (async () => cerrar(await s.otra(), null))) || entera('fallo');
}
window.Recorte = { recortar };
}
