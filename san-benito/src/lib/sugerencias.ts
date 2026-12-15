/**
 * Sugerencias del buscador: mientras se escribe, qué productos (y pasillos) mostrar y qué letras
 * resaltar. Orden: los que empiezan con lo escrito, después los que tienen una palabra que empieza
 * así, después los que lo contienen y al final los parecidos (una letra cambiada, de más o de menos:
 * "yeba" encuentra "yerba"). Con una sola letra se muestran solo los que empiezan con esa inicial.
 */

/** Minúsculas y sin acentos, con el mismo largo que el texto original (para resaltar en el original). */
export function plano(s: string) {
  return Array.from(s.normalize("NFC"))
    .map((c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().charAt(0) || c)
    .join("");
}

/** Tramos [desde, hasta) del nombre que coinciden con lo buscado. */
export type Tramo = [number, number];

export type Coincidencia = { puntaje: number; tramos: Tramo[] };

const CORTAS = new Set(["con", "las", "los", "del", "para", "por", "una", "uno", "sin"]);

/** Inicio de cada palabra del texto. */
function palabras(t: string) {
  const r: { i: number; w: string }[] = [];
  const re = /[a-z0-9ñ]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) r.push({ i: m.index, w: m[0] });
  return r;
}

/** Distancia de edición (con transposición de dos letras vecinas) cortada en `tope`. */
function distancia(a: string, b: string, tope: number) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let minFila = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      minFila = Math.min(minFila, d[i][j]);
    }
    if (minFila > tope) return tope + 1;
  }
  return d[a.length][b.length];
}

/** Cuánto se parece `nombre` a lo buscado (`q` ya pasado por `plano`), o null si no va. */
export function coincide(nombre: string, q: string): Coincidencia | null {
  const n = plano(nombre);
  const consulta = q.trim().replace(/\s+/g, " ");
  if (!consulta) return null;
  if (n.startsWith(consulta)) return { puntaje: 100, tramos: [[0, consulta.length]] };
  const ps = palabras(n);
  const partes = consulta.split(" ");
  if (partes.length === 1) {
    // Con una sola letra no cuentan las palabritas ("y", "de", "x 12"): solo palabras de verdad
    const w = ps.find((p) => p.w.startsWith(consulta) && (consulta.length > 1 || (p.w.length >= 3 && !CORTAS.has(p.w))));
    if (w) return { puntaje: 80 - Math.min(10, w.i / 4), tramos: [[w.i, w.i + consulta.length]] };
    // Con una sola letra, solo la inicial
    if (consulta.length < 2) return null;
    const i = n.indexOf(consulta);
    if (consulta.length >= 3 && i >= 0) return { puntaje: 60, tramos: [[i, i + consulta.length]] };
    // Parecidos: una letra de diferencia (dos en palabras largas) contra el comienzo de alguna palabra.
    // Con menos de 4 letras no: "yer" se parecería a "aer" o "cer", que no tienen nada que ver
    if (consulta.length >= 4) {
      const tope = consulta.length >= 6 ? 2 : 1;
      let mejor: { d: number; p: { i: number; w: string }; largo: number } | null = null;
      for (const p of ps) {
        for (const largo of [consulta.length - 1, consulta.length, consulta.length + 1]) {
          if (largo < 2 || largo > p.w.length) continue;
          const d = distancia(p.w.slice(0, largo), consulta, tope);
          if (d <= tope && (!mejor || d < mejor.d)) mejor = { d, p, largo };
        }
      }
      if (mejor) return { puntaje: 40 - mejor.d * 8, tramos: [[mejor.p.i, mejor.p.i + mejor.largo]] };
    }
    return null;
  }
  // Varias palabras: cada una tiene que ser el comienzo de alguna palabra del nombre
  const tramos: Tramo[] = [];
  for (const parte of partes) {
    const w = ps.find((p) => p.w.startsWith(parte) && !tramos.some(([d]) => d === p.i));
    if (!w) return null;
    tramos.push([w.i, w.i + parte.length]);
  }
  return { puntaje: 70, tramos: tramos.sort((a, b) => a[0] - b[0]) };
}

/** Parte el nombre en trozos, marcando los que coinciden (para pintarlos en rojo). */
export function trozos(nombre: string, tramos: Tramo[]) {
  const texto = nombre.normalize("NFC");
  const letras = Array.from(texto);
  const r: { t: string; marca: boolean }[] = [];
  let i = 0;
  for (const [d, h] of tramos) {
    if (d > i) r.push({ t: letras.slice(i, d).join(""), marca: false });
    r.push({ t: letras.slice(Math.max(d, i), h).join(""), marca: true });
    i = Math.max(i, h);
  }
  if (i < letras.length) r.push({ t: letras.slice(i).join(""), marca: false });
  return r.filter((x) => x.t);
}

export type Sugerencia<P> = { producto: P; puntaje: number; tramos: Tramo[] };

/** Las mejores sugerencias para lo escrito (máximo `cuantas`). */
export function sugerir<P extends { nombre: string; disponible: boolean; presentacion?: string; masVendido?: number; vendidos?: number }>(
  productos: P[],
  texto: string,
  cuantas = 8,
): Sugerencia<P>[] {
  const q = plano(texto).trim();
  if (!q) return [];
  const r: Sugerencia<P>[] = [];
  for (const p of productos) {
    const c = coincide(p.nombre, q);
    if (c) r.push({ producto: p, ...c });
  }
  // Si hay coincidencias de verdad, los parecidos sobran
  const directas = r.filter((x) => x.puntaje >= 50);
  if (directas.length) r.splice(0, r.length, ...directas);
  r.sort(
    (a, b) =>
      b.puntaje - a.puntaje ||
      Number(b.producto.disponible) - Number(a.producto.disponible) ||
      // A igual coincidencia, lo más vendido primero (lista de AGL y pedidos)
      (a.producto.masVendido ?? Infinity) - (b.producto.masVendido ?? Infinity) ||
      (b.producto.vendidos ?? 0) - (a.producto.vendidos ?? 0) ||
      a.producto.nombre.localeCompare(b.producto.nombre, "es"),
  );
  return r.slice(0, cuantas);
}
