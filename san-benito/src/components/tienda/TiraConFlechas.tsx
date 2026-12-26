"use client";

import { useCallback, useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { IconoFlecha } from "./Iconos";

/**
 * Tira que se desliza de costado (pestañas de pasillos, pasillos de la portada) con flechas ← →
 * a los costados para la compu: aparecen solo si hay más para ver de ese lado, y los bordes se
 * desvanecen. En el celu se desliza con el dedo, como siempre. Con el teclado, las flechas
 * izquierda/derecha pasan de un botón al otro (Inicio/Fin al primero y al último).
 *
 * La tira no se puede correr en vertical (overflow-y hidden): si no, la ruedita del mouse la
 * movía hacia arriba y parecía que los títulos se iban.
 */
export default function TiraConFlechas({
  children,
  className = "",
  claseTira = "",
  tono = "claro",
  alMoverConTeclado,
  ...propsTira
}: {
  children: ReactNode;
  /** Clases del contenedor de afuera (el que lleva las flechas). */
  className?: string;
  /** Clases de la tira que se desliza (flex, gap, padding…). */
  claseTira?: string;
  /** Vidrio de las flechas: claro sobre papel, noche sobre fondos oscuros. */
  tono?: "claro" | "noche";
  /** Si está, al moverse con el teclado también se elige el botón (pestañas). */
  alMoverConTeclado?: (boton: HTMLElement) => void;
} & HTMLAttributes<HTMLDivElement>) {
  const tira = useRef<HTMLDivElement>(null);
  const [lados, setLados] = useState({ izq: false, der: false });
  const reducir = useShouldReduceMotion();

  const medir = useCallback(() => {
    const t = tira.current;
    if (!t) return;
    const izq = t.scrollLeft > 2;
    const der = t.scrollLeft + t.clientWidth < t.scrollWidth - 2;
    setLados((l) => (l.izq === izq && l.der === der ? l : { izq, der }));
  }, []);

  useEffect(() => {
    const t = tira.current;
    if (!t) return;
    medir();
    t.addEventListener("scroll", medir, { passive: true });
    const ro = new ResizeObserver(medir);
    ro.observe(t);
    Array.from(t.children).forEach((h) => ro.observe(h));
    return () => {
      t.removeEventListener("scroll", medir);
      ro.disconnect();
    };
  }, [medir, children]);

  const correr = (dir: 1 | -1) => {
    const t = tira.current;
    if (!t) return;
    t.scrollBy({ left: dir * Math.max(160, t.clientWidth * 0.7), behavior: reducir ? "auto" : "smooth" });
  };

  const teclas = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const botones = Array.from(tira.current?.querySelectorAll<HTMLElement>("button, a[href]") ?? []);
    const i = botones.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const destino =
      e.key === "ArrowRight" ? botones[Math.min(botones.length - 1, i + 1)]
      : e.key === "ArrowLeft" ? botones[Math.max(0, i - 1)]
      : e.key === "Home" ? botones[0]
      : e.key === "End" ? botones[botones.length - 1]
      : null;
    if (!destino) return;
    e.preventDefault();
    destino.focus({ preventScroll: true });
    destino.scrollIntoView({ block: "nearest", inline: "nearest", behavior: reducir ? "auto" : "smooth" });
    alMoverConTeclado?.(destino);
  };

  const desvanecer = `linear-gradient(to right, ${lados.izq ? "transparent, black 56px" : "black"}, ${lados.der ? "black calc(100% - 56px), transparent" : "black"})`;
  const vidrio = tono === "noche" ? "vb vb-noche text-marfil" : "vb vb-claro text-tinta";
  const flecha = `${vidrio} absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-base [@media(hover:hover)_and_(pointer:fine)]:grid`;

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div
        ref={tira}
        {...propsTira}
        onKeyDown={(e) => {
          teclas(e);
          propsTira.onKeyDown?.(e);
        }}
        className={`overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${claseTira}`}
        style={{ maskImage: desvanecer, WebkitMaskImage: desvanecer, ...propsTira.style }}
      >
        {children}
      </div>
      {lados.izq && (
        <button type="button" onClick={() => correr(-1)} aria-label="Ver los anteriores" className={`${flecha} left-0`}>
          <IconoFlecha className="rotate-180" />
        </button>
      )}
      {lados.der && (
        <button type="button" onClick={() => correr(1)} aria-label="Ver más" className={`${flecha} right-0`}>
          <IconoFlecha />
        </button>
      )}
    </div>
  );
}
