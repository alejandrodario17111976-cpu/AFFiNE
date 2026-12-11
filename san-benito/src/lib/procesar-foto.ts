"use client";

import type { Envase } from "./tipos";

/**
 * Procesamiento automático de la foto de un producto nuevo, en el navegador (antes de subirla):
 *
 * 1. Si la foto ya viene recortada (con transparencia), se respeta.
 * 2. Si tiene un fondo liso, se quita. El fondo se modela como una superficie suave (no un solo
 *    color), así también sale un papel con luz de costado, viñeteado o un degradé. Relleno desde los
 *    bordes con tolerancia según lo parejo que sea, huecos encerrados vaciados (asas, agujeros),
 *    borde suave y sin halo del color del fondo.
 * 3. Se recorta al producto, se achica y se guarda en WebP (o PNG en Safari), con transparencia.
 * 4. Se sugiere el envase 3D mirando la silueta: botella (con cuello), lata o frasco (cilindro
 *    parejo), caja (rectángulo lleno), bolsa o foto plana.
 *
 * Si el fondo no es liso (una góndola, una mesa con cosas), la foto queda como está y se avisa.
 */

export interface FotoProcesada {
  blob: Blob;
  /** Se le quitó el fondo (o ya venía sin fondo). */
  sinFondo: boolean;
  /** El fondo lo quitó este proceso (no venía ya recortada). */
  fondoQuitado: boolean;
  /** Envase sugerido por la silueta, o null si no se pudo saber. */
  envase: Envase | null;
  /** Color medio del producto y de su parte de arriba (para el envase dibujado si falta la foto). */
  color: string;
  colorSecundario: string;
  /** Texto corto para mostrar en el panel. */
  detalle: string;
}

/** Forma del sólido 3D de cada envase (la misma agrupación que usa el render de la tienda). */
export const formaEnvase = (e: Envase) =>
  e === "lata" || e === "frasco" || e === "botella" ? "cilindro" : e === "caja" || e === "carton" ? "caja" : e;

const hex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();

/** Distancia de color perceptual aproximada ("redmean"). */
function distancia(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number) {
  const rm = (r1 + r2) / 2;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db) / 3;
}

async function cargar(archivo: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  try {
    return await createImageBitmap(archivo);
  } catch {
    const url = URL.createObjectURL(archivo);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function mediana(valores: number[]) {
  const v = [...valores].sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 0;
}

/**
 * Modelo del fondo: en vez de un solo color, una superficie suave por canal (a + bx + cy + dx² + ey² + fxy)
 * ajustada a los bordes de la foto. Así se reconoce como fondo un papel con la luz de costado, una
 * mesa con viñeteado o una cartulina en degradé. Se ajusta dos veces, la segunda sin los píxeles del
 * borde que no encajan (por ejemplo, una parte del producto que toca el borde).
 */
function modeloFondo(data: Uint8ClampedArray, w: number, h: number, borde: number[]) {
  const base = (x: number, y: number) => {
    const u = x / w - 0.5;
    const v = y / h - 0.5;
    return [1, u, v, u * u, v * v, u * v];
  };
  const ajustar = (muestras: number[]) => {
    const coef: number[][] = [];
    for (let canal = 0; canal < 3; canal++) {
      const ata = Array.from({ length: 6 }, () => new Array(6).fill(0));
      const atb = new Array(6).fill(0);
      for (const k of muestras) {
        const f = base(k % w, (k / w) | 0);
        const val = data[k * 4 + canal];
        for (let i = 0; i < 6; i++) {
          atb[i] += f[i] * val;
          for (let j = 0; j < 6; j++) ata[i][j] += f[i] * f[j];
        }
      }
      for (let i = 0; i < 6; i++) ata[i][i] += 1e-3; // estabilidad
      coef.push(resolver(ata, atb));
    }
    return (x: number, y: number) => {
      const f = base(x, y);
      return coef.map((c) => c.reduce((s, ci, i) => s + ci * f[i], 0)) as [number, number, number];
    };
  };
  let fondoEn = ajustar(borde);
  const residuo = (k: number) => {
    const [r, g, b] = fondoEn(k % w, (k / w) | 0);
    return distancia(data[k * 4], data[k * 4 + 1], data[k * 4 + 2], r, g, b);
  };
  const limite = Math.max(10, mediana(borde.map(residuo)) * 2.5);
  const buenos = borde.filter((k) => residuo(k) < limite);
  if (buenos.length > borde.length * 0.4) fondoEn = ajustar(buenos);
  return fondoEn;
}

/** Sistema lineal chico (eliminación de Gauss con pivoteo). */
function resolver(a: number[][], b: number[]) {
  const n = b.length;
  const m = a.map((fila, i) => [...fila, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let f = c + 1; f < n; f++) if (Math.abs(m[f][c]) > Math.abs(m[p][c])) p = f;
    [m[c], m[p]] = [m[p], m[c]];
    const piv = m[c][c] || 1e-9;
    for (let f = c + 1; f < n; f++) {
      const k = m[f][c] / piv;
      for (let j = c; j <= n; j++) m[f][j] -= k * m[c][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let f = n - 1; f >= 0; f--) {
    let s = m[f][n];
    for (let j = f + 1; j < n; j++) s -= m[f][j] * x[j];
    x[f] = s / (m[f][f] || 1e-9);
  }
  return x;
}

/** Quita el fondo liso o en degradé. Devuelve false si el fondo no es parejo o el resultado no es creíble. */
function quitarFondo(datos: ImageData): { ok: true } | { ok: false; motivo: string } {
  const { width: w, height: h, data } = datos;
  // Píxeles del borde (2 px)
  const borde: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x < 2 || y < 2 || x >= w - 2 || y >= h - 2) borde.push(y * w + x);
    }
  }
  const fondoEn = modeloFondo(data, w, h, borde);
  // Distancia de cada píxel al fondo que "debería" haber en ese lugar
  const dist = new Float32Array(w * h);
  const fondoR = new Float32Array(w * h);
  const fondoG = new Float32Array(w * h);
  const fondoB = new Float32Array(w * h);
  for (let k = 0; k < w * h; k++) {
    const [r, g, b] = fondoEn(k % w, (k / w) | 0);
    fondoR[k] = r;
    fondoG[k] = g;
    fondoB[k] = b;
    dist[k] = distancia(data[k * 4], data[k * 4 + 1], data[k * 4 + 2], r, g, b);
  }
  const dists = borde.map((k) => dist[k]);
  const dispersion = mediana(dists);
  const fueraDelFondo = dists.filter((d) => d > 40).length / dists.length;
  if (dispersion > 16 || fueraDelFondo > 0.35) {
    return { ok: false, motivo: "el fondo no es liso" };
  }
  // Dos umbrales: "estricto" (casi igual al fondo, se cruza siempre) y "amplio" (solo si se llega
  // de a poco, como en una sombra suave o una hoja con luz despareja). Así el relleno no se mete en
  // las partes blancas de un paquete, que siempre tienen un escalón de color contra el fondo.
  const estricto = Math.max(6, Math.min(16, 4 + dispersion * 2.2));
  const amplio = Math.min(52, Math.max(18, 16 + dispersion * 3));
  const paso = 1.6 + dispersion * 0.45;

  const fondo = new Uint8Array(w * h);
  const cola = new Int32Array(w * h);
  let ini = 0;
  let fin = 0;
  for (const k of borde) {
    if (dist[k] < amplio && !fondo[k]) {
      fondo[k] = 1;
      cola[fin++] = k;
    }
  }
  while (ini < fin) {
    const k = cola[ini++];
    const x = k % w;
    const y = (k / w) | 0;
    const vecinos = [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, y > 0 ? k - w : -1, y < h - 1 ? k + w : -1];
    for (const v of vecinos) {
      if (v < 0 || fondo[v]) continue;
      const entra =
        dist[v] < estricto ||
        (dist[v] < amplio &&
          distancia(data[v * 4], data[v * 4 + 1], data[v * 4 + 2], data[k * 4], data[k * 4 + 1], data[k * 4 + 2]) < paso);
      if (entra) {
        fondo[v] = 1;
        cola[fin++] = v;
      }
    }
  }

  // Huecos encerrados (el asa de una pava, el agujero de una cinta): zonas del color del fondo que
  // el relleno no alcanzó porque el producto las rodea. Si son de un tamaño razonable y casi todos sus
  // píxeles son fondo puro, también se vacían.
  {
    const visto = new Uint8Array(w * h);
    const minimo = w * h * 0.0015;
    for (let k = 0; k < w * h; k++) {
      if (fondo[k] || visto[k] || dist[k] >= estricto) continue;
      let a = 0;
      let b = 0;
      let puros = 0;
      cola[b++] = k;
      visto[k] = 1;
      while (a < b) {
        const c = cola[a++];
        if (dist[c] < estricto * 0.75) puros++;
        const x = c % w;
        const y = (c / w) | 0;
        const vecinos = [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1];
        for (const v of vecinos) {
          if (v >= 0 && !fondo[v] && !visto[v] && dist[v] < estricto * 1.3) {
            visto[v] = 1;
            cola[b++] = v;
          }
        }
      }
      if (b >= minimo && puros / b > 0.85) for (let i = 0; i < b; i++) fondo[cola[i]] = 1;
    }
  }

  // Alfa: 0 en el fondo, 255 en el producto. En la franja de 2 px que toca al fondo, la opacidad es
  // cuánto se parece el píxel al producto de al lado (no al fondo): así un borde blanco sobre blanco
  // no se borra y un borde oscuro queda suave, sin escalones.
  const alfa = new Uint8ClampedArray(w * h);
  for (let k = 0; k < w * h; k++) alfa[k] = fondo[k] ? 0 : 255;
  for (let k = 0; k < w * h; k++) {
    if (fondo[k]) continue;
    const x = k % w;
    const y = (k / w) | 0;
    let toca = false;
    for (let dy = -2; dy <= 2 && !toca; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && fondo[yy * w + xx]) {
          toca = true;
          break;
        }
      }
    }
    if (!toca) continue;
    let maximo = 0;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h) {
          const v = yy * w + xx;
          if (!fondo[v] && dist[v] > maximo) maximo = dist[v];
        }
      }
    }
    const base = estricto * 0.5;
    const t = Math.min(1, Math.max(0, (dist[k] - base) / Math.max(estricto * 0.8, maximo - base)));
    alfa[k] = Math.round(t * 255);
  }

  // Solo la pieza más grande (y las que sean al menos 8 % de ella): fuera motas sueltas
  const etiqueta = new Int32Array(w * h);
  const tamanios: number[] = [0];
  let n = 0;
  for (let k = 0; k < w * h; k++) {
    if (alfa[k] < 128 || etiqueta[k]) continue;
    n++;
    let a = 0;
    let b = 0;
    cola[b++] = k;
    etiqueta[k] = n;
    while (a < b) {
      const c = cola[a++];
      const x = c % w;
      const y = (c / w) | 0;
      const vecinos = [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1];
      for (const v of vecinos) {
        if (v >= 0 && alfa[v] >= 128 && !etiqueta[v]) {
          etiqueta[v] = n;
          cola[b++] = v;
        }
      }
    }
    tamanios.push(b);
  }
  const mayor = Math.max(0, ...tamanios);
  let producto = 0;
  for (let k = 0; k < w * h; k++) {
    const e = etiqueta[k];
    if (alfa[k] >= 128 && e && tamanios[e] < mayor * 0.08) alfa[k] = 0;
    if (alfa[k] >= 128) producto++;
  }
  const fraccion = producto / (w * h);
  if (fraccion < 0.03) return { ok: false, motivo: "no se encontró el producto" };
  if (fraccion > 0.97) return { ok: false, motivo: "la foto no tiene fondo para quitar" };

  // Sin halo: color real = (observado - (1 - a) * fondo) / a en los bordes semitransparentes
  for (let k = 0; k < w * h; k++) {
    const a = alfa[k] / 255;
    const i = k * 4;
    if (a > 0 && a < 1) {
      const aa = Math.max(a, 0.25);
      data[i] = (data[i] - (1 - a) * fondoR[k]) / aa;
      data[i + 1] = (data[i + 1] - (1 - a) * fondoG[k]) / aa;
      data[i + 2] = (data[i + 2] - (1 - a) * fondoB[k]) / aa;
    }
    data[i + 3] = Math.min(data[i + 3], alfa[k]);
  }
  return { ok: true };
}

/** Envase sugerido por la forma de la silueta. */
export function sugerirEnvase(datos: ImageData): Envase | null {
  const m = medirSilueta(datos);
  if (!m) return null;
  const { relleno, aspecto, simetria, cuello, huecos } = m;
  // Medido con fotos reales del catálogo: botellas y aerosoles son altos y simétricos; las cajas
  // llenan casi todo su rectángulo; los paquetes y doypacks un poco menos; lo demás va como foto plana.
  if (huecos > 0.12) return "recorte";
  if (aspecto > 2.1 && simetria < 0.04 && relleno > 0.6) return cuello < 0.6 ? "botella" : "lata";
  if (relleno > 0.9 && aspecto > 0.45 && aspecto < 2.4) return "caja";
  if (relleno > 0.82 && aspecto > 0.4 && aspecto < 2.4) return "bolsa";
  return "recorte";
}

export function medirSilueta(datos: ImageData) {
  const { width: w, height: h, data } = datos;
  let x0 = w;
  let x1 = -1;
  let y0 = h;
  let y1 = -1;
  let area = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 128) {
        area++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const bw = x1 - x0 + 1;
  const bh = y1 - y0 + 1;
  const relleno = area / (bw * bh);
  const aspecto = bh / bw;
  const cx = (x0 + x1) / 2;
  let desvio = 0;
  let filas = 0;
  let conHueco = 0;
  const anchos: number[] = [];
  for (let y = y0; y <= y1; y++) {
    let l = -1;
    let r = -1;
    let llenos = 0;
    for (let x = x0; x <= x1; x++) {
      if (data[(y * w + x) * 4 + 3] > 128) {
        if (l < 0) l = x;
        r = x;
        llenos++;
      }
    }
    if (l >= 0) {
      desvio += Math.abs((l + r) / 2 - cx);
      filas++;
      anchos.push(r - l + 1);
      // Fila con un agujero (el asa de una pava, el hueco de una taza)
      if (r - l + 1 - llenos > bw * 0.04) conHueco++;
    } else anchos.push(0);
  }
  const simetria = desvio / Math.max(1, filas) / bw;
  const huecos = conHueco / Math.max(1, filas);
  const arriba = anchos.slice(0, Math.floor(anchos.length * 0.32)).filter((a) => a > 0);
  const cuerpo = anchos.slice(Math.floor(anchos.length * 0.45), Math.floor(anchos.length * 0.9));
  const cuello = arriba.length && cuerpo.length ? Math.min(...arriba) / Math.max(...cuerpo) : 1;
  return { relleno, aspecto, simetria, cuello, huecos };
}

function colores(datos: ImageData) {
  const { width: w, height: h, data } = datos;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  let r2 = 0;
  let g2 = 0;
  let b2 = 0;
  let n2 = 0;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      if (data[i + 3] < 200) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      n++;
      if (y < h * 0.18) {
        r2 += data[i];
        g2 += data[i + 1];
        b2 += data[i + 2];
        n2++;
      }
    }
  }
  const color = n ? hex(r / n, g / n, b / n) : "#26619C";
  const colorSecundario = n2 ? hex(r2 / n2, g2 / n2, b2 / n2) : "#C9A44C";
  return { color, colorSecundario };
}

export async function procesarFoto(archivo: File, { quitarFondoAuto = true, lado = 1200 } = {}): Promise<FotoProcesada> {
  const imagen = await cargar(archivo);
  const factor = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const w = Math.max(1, Math.round(imagen.width * factor));
  const h = Math.max(1, Math.round(imagen.height * factor));
  const lienzo = document.createElement("canvas");
  lienzo.width = w;
  lienzo.height = h;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Este navegador no puede preparar la foto.");
  ctx.drawImage(imagen, 0, 0, w, h);
  const datos = ctx.getImageData(0, 0, w, h);

  let transparentes = 0;
  for (let i = 3; i < datos.data.length; i += 16) if (datos.data[i] < 250) transparentes++;
  const yaRecortada = transparentes / (datos.data.length / 16) > 0.02;

  let sinFondo = yaRecortada;
  let detalle = yaRecortada ? "La foto ya venía sin fondo" : "";
  if (!yaRecortada && quitarFondoAuto) {
    const r = quitarFondo(datos);
    if (r.ok) {
      sinFondo = true;
      detalle = "Fondo quitado y foto recortada";
    } else {
      detalle = `No se quitó el fondo (${r.motivo}). Para que se vea en 3D como las demás, sacá la foto sobre un fondo liso.`;
    }
  }

  // Recorte al producto (con un margen chico) y exportación
  let salida = lienzo;
  let final = datos;
  if (sinFondo) {
    ctx.putImageData(datos, 0, 0);
    let x0 = w;
    let x1 = -1;
    let y0 = h;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (datos.data[(y * w + x) * 4 + 3] > 8) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 >= x0 && y1 >= y0) {
      const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.015);
      const cx0 = Math.max(0, x0 - m);
      const cy0 = Math.max(0, y0 - m);
      const cw = Math.min(w, x1 + m + 1) - cx0;
      const ch = Math.min(h, y1 + m + 1) - cy0;
      const recorte = document.createElement("canvas");
      recorte.width = cw;
      recorte.height = ch;
      const c2 = recorte.getContext("2d");
      if (c2) {
        c2.drawImage(lienzo, cx0, cy0, cw, ch, 0, 0, cw, ch);
        salida = recorte;
        final = c2.getImageData(0, 0, cw, ch);
      }
    }
  }
  const envase = sinFondo ? sugerirEnvase(final) : null;
  const tonos = colores(final);
  const blob = await new Promise<Blob | null>((r) => salida.toBlob(r, "image/webp", 0.9));
  if (!blob) throw new Error("No se pudo preparar la foto.");
  return { blob, sinFondo, fondoQuitado: sinFondo && !yaRecortada, envase, ...tonos, detalle };
}
