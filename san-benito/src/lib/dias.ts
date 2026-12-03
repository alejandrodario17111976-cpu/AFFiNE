"use client";

import { useSyncExternalStore } from "react";
import type { Categoria, Tienda } from "./tipos";

/*
 * Pasillos con día de llegada (por ejemplo, frutas y verduras: llegan los jueves). Se venden todos los
 * días, hasta que llega la mercadería nueva; el pasillo tiene su sección destacada toda la semana y el
 * día que llega lo anuncia ("¡Llegaron hoy!"). El día se mira con la hora de Mendoza, así no cambia
 * según dónde esté el teléfono del cliente. Para probar otro día: ?dia=jueves.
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
/** Hoy llega mercadería nueva a este pasillo. */
export const llegaHoy = (c: Categoria, dia: number | null) => tieneDias(c) && dia !== null && c.dias!.includes(dia);

const nombresDe = (dias: number[] | undefined) =>
  ORDEN_SEMANA.filter((d) => dias?.includes(d)).map((d) => `${NOMBRES_DIA[d]}${d === 0 || d === 6 ? "s" : ""}`);
const enLista = (l: string[]) => (l.length === 1 ? l[0] : `${l.slice(0, -1).join(", ")} y ${l.at(-1)}`);

/** "todos los jueves", "los martes y jueves"… (vacío si no tiene día de llegada). */
export function textoDias(dias: number[] | undefined) {
  const l = nombresDe(dias);
  if (l.length === 0) return "";
  return l.length === 1 ? `todos los ${l[0]}` : `los ${enLista(l)}`;
}

/** "el próximo jueves", "el próximo martes o el próximo jueves". */
export function textoProxima(dias: number[] | undefined) {
  const l = ORDEN_SEMANA.filter((d) => dias?.includes(d)).map((d) => `el próximo ${NOMBRES_DIA[d]}`);
  return l.length ? l.join(" o ") : "la próxima entrega";
}

/** Pasillos con día de llegada: tienen su sección destacada toda la semana. */
export const pasillosConLlegada = (t: Tienda) => t.categorias.filter((c) => tieneDias(c) && t.productos.some((p) => p.categoria === c.id));
