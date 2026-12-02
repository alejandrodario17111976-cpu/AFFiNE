/*
 * Lo que comparten el formulario «Tu opinión», la función de Netlify que guarda las opiniones y el
 * gráfico que las resume. El orden de las listas importa: la función guarda qué se marcó por número
 * de opción, así que las opciones nuevas van siempre al final.
 */

export const TEXTOS_ESTRELLAS = ["Tocá una estrella", "Muy mala", "Mala", "Buena", "Muy buena", "¡Excelente!"];

export const LO_MEJOR = [
  "La atención",
  "Los precios",
  "Las ofertas",
  "La variedad",
  "La rapidez",
  "La calidad",
  "El orden y la limpieza",
  "La página web",
] as const;

export const A_MEJORAR = [
  "La atención",
  "Los precios",
  "La variedad",
  "Los tiempos del pedido",
  "Los horarios",
  "El orden y la limpieza",
  "La página web",
  "Envío a domicilio",
] as const;

/** Dirección de la función que guarda y resume las opiniones (solo en la tienda pública de Netlify). */
export const RUTA_OPINIONES = "/api/opiniones";

export type Mencion = { nombre: string; cantidad: number };

/** Lo que la tienda muestra en público: solo cuentas, nunca los textos ni los nombres. */
export type ResumenOpiniones = {
  total: number;
  promedio: number;
  /** estrellas[0] = opiniones de 1 estrella … estrellas[4] = de 5 */
  estrellas: [number, number, number, number, number];
  mejor: Mencion[];
  mejorar: Mencion[];
};

export type OpinionNueva = {
  estrellas: number;
  sucursal: string;
  lo_mejor: string[];
  a_mejorar: string[];
  opinion: string;
  cambios: string;
  nombre: string;
  "bot-field"?: string;
};

/** Evento que avisa al gráfico que llegó una opinión nueva (con el resumen ya actualizado). */
export const EVENTO_OPINION = "san-benito:opinion";
