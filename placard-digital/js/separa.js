/* Decide dónde termina cada prenda. Un modelo (SlimSAM) propone contornos a partir de puntos marcados sobre la ropa;
   acá se elige cuáles son prendas enteras, cuáles son partes de una misma y cuáles están encimadas.
   Son cuentas puras, sin pantalla: trabajan en una grilla de 256×256 donde la foto ocupa ancho×alto desde la esquina. */
{
const L = 256, M = L * L;
/* manchas separadas de una máscara, de mayor a menor */
const manchas = (es, w, h) => {
  const v = new Int32Array(w * h), l = []; for (let k = 0; k < v.length; k++) { if (v[k] || !es(k)) continue; const id = l.length + 1, o = { id, n: 0, x0: w, y0: h, x1: 0, y1: 0 }, pila = [k]; v[k] = id;
    while (pila.length) { const i = pila.pop(), x = i % w, y = i / w | 0; o.n++; if (x < o.x0) o.x0 = x; if (x > o.x1) o.x1 = x; if (y < o.y0) o.y0 = y; if (y > o.y1) o.y1 = y; if (x && !v[i - 1] && es(i - 1)) { v[i - 1] = id; pila.push(i - 1); } if (x < w - 1 && !v[i + 1] && es(i + 1)) { v[i + 1] = id; pila.push(i + 1); } if (y && !v[i - w] && es(i - w)) { v[i - w] = id; pila.push(i - w); } if (y < h - 1 && !v[i + w] && es(i + w)) { v[i + w] = id; pila.push(i + w); } } l.push(o); }
  return { v, l: l.sort((a, b) => b.n - a.n) };
};
/* agranda un mapa de n×n (que cubre un cuadrado de `lado`) a w×h, suavizando */
const ampliar = (a, n, lado, w, h) => {
  const o = new Float32Array(w * h), k = n / lado, X = new Int32Array(w), F = new Float32Array(w); for (let x = 0; x < w; x++) { const u = Math.max(0, Math.min(n - 1.001, (x + .5) * k - .5)); X[x] = u; F[x] = u - X[x]; }
  for (let y = 0; y < h; y++) { const u = Math.max(0, Math.min(n - 1.001, (y + .5) * k - .5)), j = u | 0, f = u - j, p = j * n, q = p + n; for (let x = 0; x < w; x++) { const i = X[x], g = F[x]; o[y * w + x] = (a[p + i] * (1 - g) + a[p + i + 1] * g) * (1 - f) + (a[q + i] * (1 - g) + a[q + i + 1] * g) * f; } }
  return o;
};
/* agranda (r > 0) o achica (r < 0) una máscara */
const mover = (m, r, w = L, h = L) => {
  const hasta = r < 0 ? 0 : 1, R = Math.abs(r), t = new Uint8Array(m.length), o = new Uint8Array(m.length);
  const pasa = (a, b, filas, largo, salto, paso) => { for (let f = 0; f < filas; f++) { let u = -1e9; for (let z = 0; z < largo; z++) { const i = f * salto + z * paso; if (a[i] === hasta) u = z; if (z - u <= R) b[i] = 1; } u = 1e9; for (let z = largo - 1; z >= 0; z--) { const i = f * salto + z * paso; if (a[i] === hasta) u = z; if (u - z <= R) b[i] = 1; } } };
  pasa(m, t, h, w, w, 1); if (r < 0) for (let i = 0; i < t.length; i++) t[i] = 1 - t[i]; pasa(t, o, w, h, 1, w); if (r < 0) for (let i = 0; i < o.length; i++) o[i] = 1 - o[i]; return o;
};
const cuantos = m => { let n = 0; for (let i = 0; i < m.length; i++) n += m[i]; return n; };
const medio = (rgb, m) => { const a = [[], [], []]; for (let i = 0; i < M; i++) if (m[i]) for (let q = 0; q < 3; q++) a[q].push(rgb[i * 4 + q]); return a.map(l => l.sort((x, y) => x - y)[l.length >> 1] ?? 0); };
/* promedio de varios contornos parecidos: se van las motitas que cada uno trae por su lado */
const promedio = l => { const o = new Float32Array(M); let t = 0; for (const { g, s } of l) { t += s; for (let i = 0; i < M; i++) o[i] += Math.max(-8, Math.min(8, g[i])) * s; } for (let i = 0; i < M; i++) o[i] /= t; return o; };
const parecido = (a, b) => { let y = 0, u = 0; for (let i = 0; i < M; i++) { y += a[i] & b[i]; u += a[i] | b[i]; } return u ? y / u : 0; };
const lejos = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/* puntos repartidos adentro de cada mancha de ropa */
const puntos = (ropa, tope = 22) => {
  const { v, l } = manchas(i => ropa[i], L, L), gs = l.filter(o => o.n > Math.max(240, l[0].n * .16)).slice(0, 6), P = []; if (!gs.length) return { v, gs, P };
  const cada = Math.max(4, Math.floor(tope / gs.length));
  for (const o of gs) { const m = new Uint8Array(M); for (let i = 0; i < M; i++) m[i] = v[i] === o.id ? 1 : 0; const adentro = mover(m, -3); let mios = [], paso = Math.max(9, Math.sqrt(o.n / Math.min(cada, 16)));
    for (let vez = 0; vez < 6; vez++) { mios = []; for (let y = o.y0 + paso / 2; y <= o.y1; y += paso) for (let x = o.x0 + paso / 2; x <= o.x1; x += paso) if (adentro[(y | 0) * L + (x | 0)]) mios.push([x | 0, y | 0, o.id]); if (mios.length > cada) paso *= 1.12; else if (mios.length < 3) paso *= .7; else break; }
    P.push(...mios.slice(0, cada + 4)); }
  return { v, gs, P };
};

/* ¿Dos partes vecinas son prendas distintas? Encimadas, el borde de una sigue de largo y deja una muesca en el contorno.
   Una prenda de dos colores tiene el contorno liso donde cambia el color. */
const muesca = (a, b, fondo, n) => {
  const r = Math.max(5, Math.round(Math.sqrt(n) * .06)), A = mover(a, 3), B = mover(b, 3), F = mover(fondo, 2); let mejor = 9;
  for (let y = r; y < L - r; y++) for (let x = r; x < L - r; x++) { const i = y * L + x; if (!A[i] || !B[i] || !F[i]) continue; let k = 0, t = 0; for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) if (u * u + v * v <= r * r) { t++; k += fondo[i + v * L + u]; } if (k / t < mejor) mejor = k / t; }
  return mejor;
};

/* Reparte lo que ningún contorno cubrió: cada pedazo va con la prenda más cercana, y cruzar un cambio de color cuesta caro. */
const repartir = (zona, partes, rgb) => {
  const de = new Int8Array(M).fill(-1), costo = new Float32Array(M).fill(1e9), cubos = []; const meter = (i, c) => { (cubos[c | 0] ||= []).push(i); };
  partes.forEach((p, j) => { for (let i = 0; i < M; i++) if (p[i] && zona[i] && de[i] < 0) { de[i] = j; costo[i] = 0; } }); for (let i = 0; i < M; i++) if (de[i] >= 0) meter(i, 0);
  for (let c = 0; c < cubos.length; c++) for (let q = 0; q < (cubos[c]?.length || 0); q++) { const i = cubos[c][q]; if ((costo[i] | 0) !== c) continue; const x = i % L; for (const j of [x ? i - 1 : -1, x < L - 1 ? i + 1 : -1, i - L, i + L]) { if (j < 0 || j >= M || !zona[j]) continue; const s = costo[i] + 1 + (Math.abs(rgb[i * 4] - rgb[j * 4]) + Math.abs(rgb[i * 4 + 1] - rgb[j * 4 + 1]) + Math.abs(rgb[i * 4 + 2] - rgb[j * 4 + 2])) / 6; if (s < costo[j]) { costo[j] = s; de[j] = de[i]; meter(j, s); } } }
  return de;
};

/* → [{ juntas: [contorno], sueltas: [contorno…] | null, seguro }], uno por mancha de ropa.
   `contorno` es un mapa de 256×256 con más de 0 adentro. `sueltas` son las prendas encimadas que podría haber. */
const armar = ({ P, v, gs }, puntajes, mapas, rgb) => {
  const n = mapas.length / puntajes.length, lado = Math.round(Math.sqrt(n)), todos = puntajes.length / 3 === P.length ? P : []; const G = [];
  for (let i = 0; i < todos.length * 3; i++) G.push(ampliar(mapas.subarray(i * n, i * n + n), lado, L, L, L));
  return gs.map(o => {
    const zona = new Uint8Array(M); for (let i = 0; i < M; i++) zona[i] = v[i] === o.id ? 1 : 0; const nz = o.n, mios = todos.map((p, j) => [p, j]).filter(([p]) => p[2] === o.id), C = [], E = []; const eligen = new Set();
    for (const [, j] of mios) for (let k = 0; k < 3; k++) {
      const q = j * 3 + k, g = G[q], s = puntajes[q], m = new Uint8Array(M); let t = 0, c = 0; for (let i = 0; i < M; i++) if (g[i] > 0) { t++; if (zona[i]) { m[i] = 1; c++; } }
      if (c > nz * .9) { if (t < nz * 1.25) { eligen.add(j); E.push({ g, s, p: c / (nz + t - c) }); } continue; }
      if (c < nz * .07 || s < .86 || t > c * 1.35) continue; const firme = cuantos(mover(mover(m, -1), 1)) / c; if (firme < .85) continue; C.push({ g, m, n: c, s, firme, j, den: mios.filter(([p]) => m[p[1] * L + p[0]]).length });
    }
    /* un contorno vale más si varios puntos de adentro lo eligen */
    for (const c of C) { const van = new Set(), igual = []; for (const e of C) if (parecido(c.m, e.m) > .8) { van.add(e.j); igual.push(e); } c.igual = igual; c.apoyo = van.size / Math.max(1, c.den); c.vale = c.s * c.firme * Math.min(1, c.apoyo) * (c.n / nz) ** .35; }
    C.sort((a, b) => b.vale - a.vale); const T = new Uint8Array(M), S = []; for (const c of C) { if (c.apoyo < .3) continue; let y = 0; for (let i = 0; i < M; i++) y += c.m[i] & T[i]; if (y > c.n * .12) continue; S.push(c); for (let i = 0; i < M; i++) T[i] |= c.m[i]; } for (const c of S) c.g = promedio(c.igual);
    const top = Math.max(0, ...E.map(e => e.p)), entera = E.length ? promedio(E.filter(e => e.p > top - .05)) : S.length === 1 && S[0].n > nz * .7 ? S[0].g : null;
    const cubre = cuantos(T) / nz, apoyoEntera = eligen.size / Math.max(1, mios.length), todoBlanco = new Uint8Array(M); for (let i = 0; i < M; i++) todoBlanco[i] = zona[i] || T[i] ? 1 : 0; const lleno = mover(mover(todoBlanco, -1), 1), fondo = lleno.map(a => 1 - a);
    /* se vuelven a unir las partes que son de una misma prenda */
    const color = S.map(c => medio(rgb, c.m)), grupo = S.map((_, j) => j), raiz = j => grupo[j] === j ? j : raiz(grupo[j]), hay = S.filter(c => c.n > nz * .12).length > 1 && cubre > .82; let firmes = 0;
    if (hay) for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) {
      const A = mover(S[a].m, 3); let toca = 0; for (let i = 0; i < M; i++) toca += A[i] & S[b].m[i]; if (!toca) continue;
      const otra = (apoyoEntera < .25 || lejos(color[a], color[b]) > 40) && muesca(S[a].m, S[b].m, fondo, nz) < .17; if (otra) firmes++; else if (Math.min(S[a].n, S[b].n) < nz * .12) grupo[raiz(b)] = raiz(a);
    }
    const ids = [...new Set(S.map((_, j) => raiz(j)))].filter(r => S.reduce((t, c, j) => t + (raiz(j) === r ? c.n : 0), 0) > nz * .1);
    let sueltas = null; if (hay && ids.length > 1) {
      const mapa = ids.map(r => { const g = new Float32Array(M).fill(-9); S.forEach((c, j) => { if (raiz(j) === r) for (let i = 0; i < M; i++) if (c.g[i] > g[i]) g[i] = c.g[i]; }); return g; });
      const de = repartir(zona, mapa.map(g => g.map(x => x > 0 ? 1 : 0)), rgb);
      sueltas = mapa.map((g, j) => { const s = new Float32Array(M); for (let i = 0; i < M; i++) { let r = 0; for (let k = 0; k < mapa.length; k++) if (k !== j && mapa[k][i] > r) r = mapa[k][i]; s[i] = g[i] - r; if (zona[i] && s[i] < 1.5 && de[i] === j && g[i] <= 0 && r <= 0) s[i] = 1.5; } return s; });
    }
    /* la prenda entera: el mejor contorno que la cubre; si no hay, la suma de sus partes y la mancha de ropa */
    let junta = entera; if (!junta) { junta = new Float32Array(M); for (let i = 0; i < M; i++) junta[i] = zona[i] ? 2 : -4; for (const c of S) for (let i = 0; i < M; i++) if (c.g[i] > junta[i]) junta[i] = c.g[i]; }
    else { const falta = new Uint8Array(M); for (let i = 0; i < M; i++) falta[i] = zona[i] && junta[i] <= 0 ? 1 : 0; const f = mover(mover(falta, -3), 3); if (cuantos(f) > nz * .03) { junta = junta.slice(); for (let i = 0; i < M; i++) if (f[i]) junta[i] = Math.max(junta[i], 1.5); } }
    const cerca = mover(zona, 6), J = new Uint8Array(M); for (let i = 0; i < M; i++) { if (!cerca[i]) junta[i] = Math.min(junta[i], -6); J[i] = junta[i] > 0 ? 1 : 0; }
    return { id: o.id, n: nz, zona, junta, sueltas, seguro: !!sueltas && firmes > 0, clara: !!entera, acuerdo: parecido(J, zona) };
  });
};
self.Separa = { L, manchas, ampliar, mover, cuantos, medio, lejos, puntos, armar };
}
