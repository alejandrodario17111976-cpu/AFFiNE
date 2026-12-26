"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ColorOpcion, Producto } from "@/lib/tipos";
import { useSinDesplazamiento } from "@/lib/desplazamiento";
import { sonar } from "@/lib/sonidos";
import { IconoCerrar } from "./Iconos";
import { CURVA_ENTRADA } from "@/lib/movimiento";

/*
 * Productos con colores para elegir (los tonos de una tintura): un botón del mismo tamaño que el
 * cartel del precio abre la paleta; el color elegido queda en el ticket y en el pedido.
 */

/** "4.0 Castaño" → número "4.0" y nombre "Castaño" (si el nombre empieza con un número de tono). */
export function partesColor(nombre: string) {
  const m = /^(\d+(?:[.,]\d+)?)\s+(.+)$/.exec(nombre.trim());
  return m ? { numero: m[1], texto: m[2] } : { numero: "", texto: nombre };
}

const ARCO_IRIS = "conic-gradient(from 200deg, #2b1d16, #6b4a31, #c9a46e, #e6d2aa, #b4708a, #a3201f, #c0602a, #2b1d16)";

function Muestra({ hex, className = "" }: { hex?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`block shrink-0 rounded-full shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.55),0_0_0_1px_rgba(31,27,22,0.22)] ${className}`}
      style={{ background: hex ? `radial-gradient(circle at 34% 30%, color-mix(in oklab, ${hex} 70%, white) 0%, ${hex} 46%, color-mix(in oklab, ${hex} 78%, black) 100%)` : ARCO_IRIS }}
    />
  );
}

/** El botón que va al lado del precio, con su mismo marco y tamaño. */
export function BotonColor({
  producto,
  elegido,
  alAbrir,
  grande = false,
  className = "",
}: {
  producto: Producto;
  elegido?: string;
  alAbrir: () => void;
  grande?: boolean;
  className?: string;
}) {
  const color = producto.colores?.find((c) => c.nombre === elegido);
  const partes = color ? partesColor(color.nombre) : null;
  return (
    <button
      type="button"
      onClick={alAbrir}
      aria-haspopup="dialog"
      aria-label={color ? `Color elegido: ${color.nombre}. Cambiar color de ${producto.nombre}` : `Elegir el color de ${producto.nombre}`}
      className={`etiqueta-precio group/color flex min-w-0 cursor-pointer items-center gap-2 rounded-md px-4 py-2 text-left transition-[transform,filter] duration-150 ease-sb hover:brightness-[1.03] active:scale-[0.96] ${className}`}
    >
      <Muestra hex={color?.hex} className={grande ? "size-10" : "size-7"} />
      {/* Elegido: el número grande y el nombre abajo (en una tarjeta angosta, "7.1" y "Rubio ceniza") */}
      <span className="flex min-w-0 flex-col leading-tight">
        {partes ? (
          <>
            <span className={`font-titulo leading-none font-semibold text-tinta tabular-nums ${grande ? "text-[28px]" : "text-[22px]"}`}>
              {partes.numero || partes.texto}
            </span>
            {partes.numero && <span className={`truncate text-tinta-2 ${grande ? "text-sm" : "text-xs"}`}>{partes.texto}</span>}
          </>
        ) : (
          <>
            <span className={`font-medium text-tinta ${grande ? "text-lg" : "text-[15px]"}`}>Elegir</span>
            <span className={`text-tinta-2 ${grande ? "text-sm" : "text-xs"}`}>color</span>
          </>
        )}
      </span>
    </button>
  );
}

/** La paleta: una muestra por color, con su número y nombre. */
export function PanelColores({
  abierto,
  producto,
  elegido,
  alElegir,
  alCerrar,
  bloquearPagina = true,
}: {
  abierto: boolean;
  producto: Producto;
  elegido?: string;
  alElegir: (color: ColorOpcion) => void;
  alCerrar: () => void;
  /** Dentro de la ficha (que ya frena la página de atrás) va en falso. */
  bloquearPagina?: boolean;
}) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {abierto && (
        <Paleta key="paleta" producto={producto} elegido={elegido} alElegir={alElegir} alCerrar={alCerrar} bloquearPagina={bloquearPagina} />
      )}
    </AnimatePresence>,
    // Dentro de la raíz de la tienda (lleva los colores de la marca y el modo oscuro), fuera de la
    // ficha, que se mueve al abrirse y descolocaría lo que está fijo en la pantalla
    document.querySelector<HTMLElement>(".tienda.marca") ?? document.body,
  );
}

function Paleta({
  producto,
  elegido,
  alElegir,
  alCerrar,
  bloquearPagina,
}: {
  producto: Producto;
  elegido?: string;
  alElegir: (color: ColorOpcion) => void;
  alCerrar: () => void;
  bloquearPagina: boolean;
}) {
  const reducir = useReducedMotion();
  const primero = useRef<HTMLButtonElement>(null);
  useSinDesplazamiento(bloquearPagina);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    primero.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        alCerrar();
      }
    };
    // En la fase de captura, así Escape cierra la paleta y no la ficha que está debajo
    window.addEventListener("keydown", tecla, true);
    return () => {
      window.removeEventListener("keydown", tecla, true);
      antes?.focus?.({ preventScroll: true });
    };
  }, [alCerrar]);

  const colores = producto.colores ?? [];
  const entrada = reducir ? { opacity: 0 } : { opacity: 0, transform: "translateY(28px)" };
  return (
    <div className="fixed inset-0 z-[80]">
      <motion.div
        className="absolute inset-0 bg-lapis-noche/55 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.2 } }}
        exit={{ opacity: 0, transition: { duration: 0.18 } }}
        onClick={alCerrar}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="paleta-titulo"
        className="absolute inset-x-0 bottom-0 flex max-h-[min(82dvh,720px)] flex-col overflow-hidden rounded-t-2xl bg-papel text-tinta shadow-flotante md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-[min(760px,calc(100vw-64px))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl"
        initial={entrada}
        animate={{ opacity: 1, transform: "translateY(0px)", transition: { duration: reducir ? 0.15 : 0.32, ease: CURVA_ENTRADA } }}
        exit={{ ...entrada, transition: { duration: 0.16 } }}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-tinta/10 py-4 pr-2 pl-6">
          <div className="min-w-0">
            <h2 id="paleta-titulo" className="font-titulo text-[26px] leading-tight font-semibold">
              Elegí el color
            </h2>
            <p className="truncate text-sm text-tinta-3">
              {producto.nombre} · {colores.length} colores
            </p>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar sin elegir"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xl text-tinta-2 transition-colors hover:bg-crema hover:text-tinta active:bg-tinta/10"
          >
            <IconoCerrar />
          </button>
        </div>
        <ul data-lenis-prevent className="grid min-h-0 flex-1 grid-cols-3 gap-x-2 gap-y-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-[max(16px,env(safe-area-inset-bottom,0px))] min-[420px]:grid-cols-4 md:grid-cols-6">
          {colores.map((c, i) => {
            const { numero, texto } = partesColor(c.nombre);
            const activo = c.nombre === elegido;
            return (
              <li key={c.nombre}>
                <button
                  ref={i === 0 ? primero : undefined}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    sonar("menu");
                    alElegir(c);
                  }}
                  className={`flex w-full cursor-pointer flex-col items-center gap-2 rounded-xl px-1 pt-2 pb-2 text-center transition-colors duration-150 hover:bg-crema active:bg-tinta/10 ${activo ? "bg-crema ring-2 ring-oro" : ""}`}
                >
                  <Muestra hex={c.hex} className="size-12" />
                  {numero && <span className="text-[15px] leading-none font-semibold tabular-nums">{numero}</span>}
                  <span className="text-xs leading-snug text-tinta-2 text-balance">{texto}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </div>
  );
}
