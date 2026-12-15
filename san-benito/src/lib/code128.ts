/**
 * Código de barras Code 128 (juego B: letras, números y signos comunes), sin librerías.
 * Devuelve las barras como rectángulos [x, ancho] en módulos, listos para dibujar en un SVG.
 * Se puede escanear con cualquier lector de códigos de barras o con la cámara del celular.
 */

// Anchos de barra/espacio de cada símbolo (0 a 106), alternando barra, espacio, barra…
const PATRONES =
  "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(
    " ",
  );
const INICIO_B = 104;
const FIN = 106;

/** Barras del código (x y ancho en módulos) y el ancho total, o null si hay caracteres que no entran. */
export function code128(texto: string): { barras: [number, number][]; ancho: number } | null {
  const valores: number[] = [INICIO_B];
  for (const c of texto) {
    const v = c.charCodeAt(0) - 32;
    if (v < 0 || v > 95) return null;
    valores.push(v);
  }
  // Dígito de control: inicio + suma de (posición × valor), módulo 103
  let suma = INICIO_B;
  for (let i = 1; i < valores.length; i++) suma += i * valores[i];
  valores.push(suma % 103, FIN);

  const barras: [number, number][] = [];
  let x = 10; // zona en blanco a la izquierda (10 módulos)
  for (const v of valores) {
    const p = PATRONES[v];
    for (let i = 0; i < p.length; i++) {
      const ancho = Number(p[i]);
      if (i % 2 === 0) barras.push([x, ancho]);
      x += ancho;
    }
  }
  return { barras, ancho: x + 10 };
}
