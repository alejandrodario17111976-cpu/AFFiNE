"use client";

import { useSyncExternalStore } from "react";
import { CLAVE_TEMA as CLAVE } from "./tema-script";

/**
 * Modo claro u oscuro de la tienda, a elección de quien mira la página. Se recuerda en su
 * navegador y se aplica antes de pintar (ver SCRIPT_TEMA), así no hay un destello claro al entrar.
 */
export type Tema = "claro" | "oscuro";

const oyentes = new Set<() => void>();
const leer = (): Tema => (typeof document !== "undefined" && document.documentElement.dataset.tema === "oscuro" ? "oscuro" : "claro");

export function useTema() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    leer,
    () => "claro" as Tema,
  );
}

function aplicar(tema: Tema) {
  document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem(CLAVE, tema);
  } catch {
    /* sin almacenamiento: dura mientras la página esté abierta */
  }
  oyentes.forEach((f) => f());
}

/**
 * Cambia el tema con una transición circular que nace del botón (View Transitions),
 * o de golpe si el navegador no la tiene o la persona prefiere menos movimiento.
 */
export function cambiarTema(tema: Tema, origen?: { x: number; y: number }) {
  const doc = document as Document & { startViewTransition?: (f: () => void) => { ready: Promise<void> } };
  const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reducir || !origen) {
    aplicar(tema);
    return;
  }
  const radio = Math.hypot(Math.max(origen.x, innerWidth - origen.x), Math.max(origen.y, innerHeight - origen.y));
  document.documentElement.classList.add("cambiando-tema");
  const t = doc.startViewTransition(() => aplicar(tema));
  t.ready
    .then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${origen.x}px ${origen.y}px)`, `circle(${radio}px at ${origen.x}px ${origen.y}px)`] },
        { duration: 620, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    })
    .catch(() => {})
    .finally(() => setTimeout(() => document.documentElement.classList.remove("cambiando-tema"), 700));
}
