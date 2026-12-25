/* Completa la tela que tapaba un brazo o una mano: busca pedacitos parecidos en la misma prenda y los copia,
   de lo grueso a lo fino (PatchMatch). Así siguen la trama y los pliegues en vez de quedar una mancha lisa. */
{
const R = 3;
const achicar = (n, k) => { /* cada nivel promedia solo tela conocida, sin mezclar fondo ni piel */
  const w = Math.max(8, Math.round(n.w * k)), h = Math.max(8, Math.round(n.h * k)), c = new Float32Array(w * h * 3), tela = new Uint8Array(w * h), hueco = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const x0 = x * n.w / w | 0, x1 = Math.max(x0 + 1, (x + 1) * n.w / w | 0), y0 = y * n.h / h | 0, y1 = Math.max(y0 + 1, (y + 1) * n.h / h | 0); let t = 0, a = 0, z = 0, r = 0, g = 0, b = 0;
    for (let v = y0; v < y1; v++) for (let u = x0; u < x1; u++) { const i = v * n.w + u; t++; if (n.hueco[i]) z++; else if (n.tela[i]) { a++; r += n.c[i * 3]; g += n.c[i * 3 + 1]; b += n.c[i * 3 + 2]; } }
    const i = y * w + x; if (z * 2 >= t || (z && !a)) hueco[i] = 1; else if (a * 2 >= t) { tela[i] = 1; c[i * 3] = r / a; c[i * 3 + 1] = g / a; c[i * 3 + 2] = b / a; } }
  return { w, h, c, tela, hueco };
};
const crecer = (m, w, h, r, valor) => { /* ¿hay algún píxel con ese valor a r de distancia? */
  const t = new Uint8Array(m.length), o = new Uint8Array(m.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let u = Math.max(0, x - r); u <= Math.min(w - 1, x + r) && !s; u++) if (m[y * w + u] === valor) s = 1; t[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let v = Math.max(0, y - r); v <= Math.min(h - 1, y + r) && !s; v++) s = t[v * w + x]; o[y * w + x] = s; }
  return o;
};
/* d: RGBA que se modifica · hueco: lo que hay que inventar · tela: de dónde se puede copiar */
const rellenar = (d, hueco, tela, w, h) => {
  const base = { w, h, c: new Float32Array(w * h * 3), tela, hueco }; for (let i = 0; i < w * h; i++) for (let q = 0; q < 3; q++) base.c[i * 3 + q] = d[i * 4 + q];
  const mayor = Math.max(w, h), niveles = [base]; for (let t = mayor / 2; t >= 40; t /= 2) niveles.unshift(achicar(base, t / mayor));
  let sem = 7; const azar = () => (sem = (sem * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; let antes = null;
  for (let nv = 0; nv < niveles.length; nv++) {
    const n = niveles[nv], W = n.w, H = n.h, c = n.c, N = W * H, sirve = new Uint8Array(N), nada = new Uint8Array(N), T = []; for (let i = 0; i < N; i++) nada[i] = n.tela[i] ? 0 : 1;
    const cercaNada = crecer(nada, W, H, R, 1), F = []; for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const i = y * W + x; if (!cercaNada[i]) { sirve[i] = 1; F.push(i); } } if (F.length < 30) { if (nv === niveles.length - 1 && !antes) return false; continue; }
    const cercaHueco = crecer(n.hueco, W, H, R, 1); for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const i = y * W + x; if (cercaHueco[i] && (n.hueco[i] || n.tela[i])) T.push(i); }
    const va = new Int32Array(N).fill(-1), dist = new Float32Array(N).fill(1e9), sabe = new Uint8Array(N); for (let i = 0; i < N; i++) sabe[i] = n.tela[i] || n.hueco[i] ? 1 : 0;
    if (antes) { for (const i of T) { const x = i % W, y = i / W | 0, px = Math.min(antes.w - 1, x * antes.w / W | 0), py = Math.min(antes.h - 1, y * antes.h / H | 0), a = antes.va[py * antes.w + px]; if (a >= 0) { const s = Math.round((a % antes.w - px) * W / antes.w), t = Math.round(((a / antes.w | 0) - py) * H / antes.h), j = (y + t) * W + x + s; if (x + s >= 0 && x + s < W && j >= 0 && j < N && sirve[j]) va[i] = j; } } for (let i = 0; i < N; i++) if (n.hueco[i]) { const x = i % W, y = i / W | 0, p = Math.min(antes.h - 1, y * antes.h / H | 0) * antes.w + Math.min(antes.w - 1, x * antes.w / W | 0); for (let q = 0; q < 3; q++) c[i * 3 + q] = antes.c[p * 3 + q]; } }
    else { /* arranque: el color se corre desde los bordes hacia adentro */
      const listo = new Uint8Array(n.tela); let faltan = []; for (let i = 0; i < N; i++) if (n.hueco[i]) faltan.push(i); for (let vez = 0; faltan.length && vez < 400; vez++) { const ya = []; for (const i of faltan) { const x = i % W; let k = 0, r = 0, g = 0, b = 0; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && listo[j]) { k++; r += c[j * 3]; g += c[j * 3 + 1]; b += c[j * 3 + 2]; } if (k) { c[i * 3] = r / k; c[i * 3 + 1] = g / k; c[i * 3 + 2] = b / k; ya.push(i); } } if (!ya.length) break; for (const i of ya) listo[i] = 1; faltan = faltan.filter(i => !listo[i]); }
    }
    for (const i of T) if (va[i] < 0) va[i] = F[azar() * F.length | 0];
    const costo = (i, j, tope) => { let s = 0, k = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) { const a = i + v * W + u; if (!sabe[a]) continue; const b = j + v * W + u, x = c[a * 3] - c[b * 3], y = c[a * 3 + 1] - c[b * 3 + 1], z = c[a * 3 + 2] - c[b * 3 + 2]; s += x * x + y * y + z * z; k++; if (s > tope * 49) return 1e9; } return k ? s / k : 1e9; };
    const ultimo = nv === niveles.length - 1, vueltas = ultimo ? 1 : nv < 2 ? 6 : 3;
    for (let vez = 0; vez < vueltas; vez++) {
      for (const i of T) dist[i] = costo(i, va[i], 1e8);
      for (let pase = 0; pase < (ultimo ? 1 : 3); pase++) { const al = pase % 2, ds = al ? [1, W] : [-1, -W]; for (let z = 0; z < T.length; z++) { const i = T[al ? T.length - 1 - z : z]; let mejor = va[i], b = dist[i];
        for (const e of ds) { const o = va[i + e]; if (o < 0) continue; const j = o - e; if (j < 0 || j >= N || !sirve[j] || j === mejor) continue; const s = costo(i, j, b); if (s < b) { b = s; mejor = j; } }
        const mx = mejor % W, my = mejor / W | 0; for (let r = ultimo ? 4 : Math.max(W, H); r >= 1; r /= 2) { const x = Math.round(mx + (azar() * 2 - 1) * r), y = Math.round(my + (azar() * 2 - 1) * r); if (x < 0 || y < 0 || x >= W || y >= H) continue; const j = y * W + x; if (!sirve[j]) continue; const s = costo(i, j, b); if (s < b) { b = s; mejor = j; } }
        va[i] = mejor; dist[i] = b; } }
      /* cada píxel nuevo es el promedio de los pedacitos que lo cubren; pesan más los que mejor coinciden */
      const suma = new Float32Array(N * 3), peso = new Float32Array(N), orden = T.map(i => dist[i]).sort((a, b) => a - b), sig = Math.max(8, orden[orden.length * .6 | 0] || 8), rv = ultimo ? 1 : R;
      for (const i of T) { const p = Math.exp(-dist[i] / sig) + 1e-4, j = va[i]; for (let v = -rv; v <= rv; v++) for (let u = -rv; u <= rv; u++) { const a = i + v * W + u; if (!n.hueco[a]) continue; const b = j + v * W + u; peso[a] += p; suma[a * 3] += c[b * 3] * p; suma[a * 3 + 1] += c[b * 3 + 1] * p; suma[a * 3 + 2] += c[b * 3 + 2] * p; } }
      for (let i = 0; i < N; i++) if (n.hueco[i] && peso[i]) for (let q = 0; q < 3; q++) c[i * 3 + q] = suma[i * 3 + q] / peso[i];
    }
    antes = { w: W, h: H, va, c };
  }
  if (!antes || antes.w !== w) return false; for (let i = 0; i < w * h; i++) if (hueco[i]) for (let q = 0; q < 3; q++) d[i * 4 + q] = base.c[i * 3 + q]; return true;
};
self.Relleno = { rellenar };
}
