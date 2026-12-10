"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { sonar } from "@/lib/sonidos";
import { BordeDibujo, TextoRueda } from "./Rueda";

export interface PasilloMenu {
  id: string;
  nombre: string;
}

/**
 * "Pasillos" de la barra de arriba (computadora): al pasar el mouse se despliega la lista de
 * pasillos. Tiene triángulo seguro (safe triangle): mientras el mouse va en diagonal desde el
 * enlace hasta la lista, un triángulo invisible entre el cursor y las dos esquinas de arriba de la
 * lista mantiene el menú abierto y tapa los enlaces vecinos, así no se cierra ni se activa otro
 * enlace en el camino. Con el teclado se abre al enfocarlo y se cierra con Escape.
 */
export default function MenuPasillos({
  href,
  texto,
  pasillos,
  alElegir,
}: {
  href: string;
  texto: string;
  pasillos: PasilloMenu[];
  alElegir: (id: string) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [triangulo, setTriangulo] = useState<{ caja: React.CSSProperties; forma: string } | null>(null);
  const zona = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const enlace = useRef<HTMLAnchorElement>(null);
  const espera = useRef<number | undefined>(undefined);
  const reducir = useShouldReduceMotion();

  const abrir = () => {
    window.clearTimeout(espera.current);
    setAbierto(true);
  };
  const cerrar = (demora = 0) => {
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      setAbierto(false);
      setTriangulo(null);
    }, demora);
  };
  useEffect(() => () => window.clearTimeout(espera.current), []);

  // El triángulo va del cursor a las esquinas de arriba de la lista (en coordenadas de la zona)
  const mover = (e: React.PointerEvent) => {
    const z = zona.current?.getBoundingClientRect();
    const l = lista.current?.getBoundingClientRect();
    if (!z || !l) return;
    const izq = Math.min(e.clientX, l.left) - z.left;
    const der = Math.max(e.clientX, l.right) - z.left;
    const arriba = e.clientY - z.top - 2;
    const abajo = l.top - z.top + 2;
    if (abajo <= arriba) return;
    const x = e.clientX - z.left - izq;
    setTriangulo({
      caja: { left: izq, top: arriba, width: der - izq, height: abajo - arriba },
      forma: `polygon(${x}px 0, ${l.left - z.left - izq}px 100%, ${l.right - z.left - izq}px 100%)`,
    });
  };

  return (
    <div
      ref={zona}
      className="relative z-10"
      onPointerEnter={(e) => e.pointerType === "mouse" && abrir()}
      onPointerLeave={(e) => e.pointerType === "mouse" && cerrar(120)}
      onFocus={abrir}
      onBlur={(e) => {
        if (!zona.current?.contains(e.relatedTarget as Node)) cerrar();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && abierto) {
          cerrar();
          enlace.current?.focus();
        }
      }}
    >
      <a
        ref={enlace}
        href={href}
        aria-haspopup="true"
        aria-expanded={abierto}
        onPointerMove={mover}
        className="rueda con-borde relative flex items-center gap-1 rounded-lg px-4 py-2 text-[15px] text-marfil/70 transition-colors duration-150 ease-sb [--borde-dibujo:var(--color-oro)] hover:bg-marfil/5 hover:text-marfil"
      >
        <TextoRueda>{texto}</TextoRueda>
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden className={`transition-transform duration-200 ${abierto ? "rotate-180" : ""}`}>
          <path d="M2 4.5 6 8l4-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <BordeDibujo radio={8} />
      </a>

      {abierto && triangulo && (
        <div aria-hidden className="absolute z-20" style={{ ...triangulo.caja, clipPath: triangulo.forma }} />
      )}

      <AnimatePresence>
        {abierto && (
          <motion.div
            ref={lista}
            role="menu"
            aria-label="Pasillos"
            initial={{ opacity: 0, y: reducir ? 0 : -8, filter: reducir ? "none" : "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } }}
            exit={{ opacity: 0, y: reducir ? 0 : -6, transition: { duration: 0.15 } }}
            style={{ transformOrigin: "top center" }}
            className="grano grano-suave absolute top-[calc(100%+16px)] left-1/2 grid w-[min(92vw,560px)] -translate-x-1/2 grid-cols-3 gap-2 rounded-[20px] border border-oro/25 bg-lapis-hondo p-2 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.6)]"
          >
            {pasillos.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  sonar("menu");
                  cerrar();
                  alElegir(p.id);
                }}
                className="vb vb-noche rueda con-borde flex min-h-12 cursor-pointer items-center rounded-xl px-4 py-2 text-left text-[15px] leading-tight text-marfil/90 [--borde-dibujo:var(--color-oro)]"
              >
                <TextoRueda>{p.nombre}</TextoRueda>
                <BordeDibujo radio={12} />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
