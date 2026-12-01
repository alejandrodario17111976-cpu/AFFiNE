"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { IconoCampana } from "./Iconos";
import Vidrio from "./Vidrio";

/** Los avisos que escribe el negocio en AGL (uno por renglón), listos para mostrar. */
export const listaAvisos = (texto: string | undefined) =>
  (texto ?? "")
    .split("\n")
    .map((a) => a.trim())
    .filter(Boolean);

/**
 * Avisos del negocio en la portada: una cápsula de vidrio con la campanita que pasa de un aviso al
 * siguiente cada pocos segundos (o los muestra todos juntos si la persona prefiere menos movimiento).
 */
export function AvisosPortada({ texto }: { texto: string }) {
  const avisos = listaAvisos(texto);
  const [i, setI] = useState(0);
  const [quieto, setQuieto] = useState(false);

  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const ver = () => setQuieto(m.matches);
    ver();
    m.addEventListener("change", ver);
    return () => m.removeEventListener("change", ver);
  }, []);

  useEffect(() => {
    if (avisos.length < 2 || quieto) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % avisos.length), 5200);
    return () => window.clearInterval(id);
  }, [avisos.length, quieto]);

  if (!avisos.length) return null;
  const actual = avisos[i % avisos.length];

  return (
    <Vidrio radio={18} className="portada-avisos relative mb-5 flex max-w-[34rem] items-start gap-3 rounded-[18px] border border-oro/30 bg-lapis-noche/45 py-3 pr-4 pl-3 text-marfil">
      <span className="relative mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-oro/20 text-oro-claro">
        <IconoCampana className="text-lg" />
        <span aria-hidden className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-carmesi ring-2 ring-lapis-hondo" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium tracking-[0.12em] text-oro-claro uppercase">
          Avisos{avisos.length > 1 && !quieto ? ` · ${(i % avisos.length) + 1} de ${avisos.length}` : ""}
        </p>
        {quieto ? (
          <ul className="mt-1 flex flex-col gap-1 text-[15px] leading-snug">
            {avisos.map((a) => (
              <li key={a} className="whitespace-pre-line [overflow-wrap:anywhere]">
                {a}
              </li>
            ))}
          </ul>
        ) : (
          <div className="relative mt-1 min-h-[1.4em] text-[15px] leading-snug" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={actual}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="[overflow-wrap:anywhere]"
              >
                {actual}
              </motion.p>
            </AnimatePresence>
          </div>
        )}
      </div>
    </Vidrio>
  );
}
