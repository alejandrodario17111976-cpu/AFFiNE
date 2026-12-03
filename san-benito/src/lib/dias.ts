"use client";

import { useSyncExternalStore } from "react";
import type { Categoria, Tienda } from "./tipos";

/*
 * Pasillos que se venden solo algunos días (por ejemplo, frutas y verduras los jueves). El día se mira
 * con la hora de Mendoza, así no cambia según dónde esté el teléfono del cliente. Para mostrarlo
 * cualquier día (pruebas, capturas) se puede abrir la tienda con ?dia=jueves.
 */

export const NOMBRES_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"] as const;
/** Orden para mostrar en AGL: de lunes a domingo. */
export const ORDEN_SEMANA = [1, 2, 3, 4, 5, 6, 0] as const;
const CORTOS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const plano = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

function diaHoy(): number {
  try {
    const pedido = new URLSearchParams(window.location.search).get("dia");
    if (pedido) {
      const i = NOMBRES_DIA.findIndex((d) => plano(d) === plano(pedido));
      if (i >= 0) return i;
    }
  } catch {
    // sin dirección para leer: se usa el día real
  }
  const corto = new Intl.DateTimeFormat("en-US", { timeZone: "America/Argentina/Mendoza", weekday: "short" }).format(new Date());
  const i = CORTOS.indexOf(corto);
  return i >= 0 ? i : new Date().getDay();
}

/** Se vuelve a mirar cada minuto, así a la medianoche la tienda cambia sola. */
function suscribir(avisar: () => void) {
  const id = window.setInterval(avisar, 60_000);
  return () => window.clearInterval(id);
}

/** Día de la semana en Mendoza (0 = domingo … 6 = sábado), o null mientras no se sabe (en el servidor). */
export function useDiaHoy(): number | null {
  return useSyncExternalStore(suscribir, diaHoy, () => null);
}

export const tieneDias = (c: Categoria) => Array.isArray(c.dias) && c.dias.length > 0 && c.dias.length < 7;
export const abiertaHoy = (c: Categoria, dia: number | null) => !tieneDias(c) || (dia !== null && c.dias!.includes(dia));

/** "Solo los jueves", "Los martes y jueves"… */
export function textoDias(dias: number[] | undefined) {
  const lista = ORDEN_SEMANA.filter((d) => dias?.includes(d)).map((d) => `${NOMBRES_DIA[d]}${d === 0 || d === 6 ? "s" : ""}`);
  if (lista.length === 0) return "Todos los días";
  if (lista.length === 1) return `Solo los ${lista[0]}`;
  return `Los ${lista.slice(0, -1).join(", ")} y ${lista.at(-1)}`;
}

/** La tienda tal como se ve hoy: sin los productos de los pasillos que no abren hoy (ni en la góndola, ni en la búsqueda, ni en las ofertas). */
export function tiendaDelDia(t: Tienda, dia: number | null): Tienda {
  const cerradas = new Set(t.categorias.filter((c) => !abiertaHoy(c, dia)).map((c) => c.id));
  if (cerradas.size === 0) return t;
  return { ...t, productos: t.productos.filter((p) => !cerradas.has(p.categoria)) };
}

/** Pasillos especiales que abren hoy (los que tienen días y hoy es uno de ellos). */
export const especialesDeHoy = (t: Tienda, dia: number | null) => t.categorias.filter((c) => tieneDias(c) && abiertaHoy(c, dia));
