"use client";

/*
 * Efectos de Navidad (solo en la temporada de Navidad, del 20/11 al 26/12, o con ?temporada=navidad):
 *
 *  - NieveHero: 120 copos de distinto tamaño y velocidad detrás del texto de la portada (nunca lo
 *    tapan); el viento sigue un poco al mouse. Se frena con la pestaña oculta o la portada fuera de
 *    la pantalla, y con «reducir movimiento» queda una nevada quieta.
 *  - CuentaRegresiva: barra arriba de la portada con los días, horas, minutos y segundos que faltan
 *    para el 25 de diciembre, con números que se dan vuelta como un cartel de aeropuerto.
 *  - PapelitosNavidad: cada «Agregar» tira un puñadito de papelitos rojos y dorados desde el botón
 *    (el ticket ya da su saltito).
 */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { papelitosAlAgregar } from "./Efectos";
import { useTemporada } from "./Temporada";

const CURVA = [0.22, 1, 0.36, 1] as const;
const ROJO = "#C8102E";
const ORO = "#C9A44C";
const ORO_CLARO = "#F1D78A";

const useEsNavidad = () => useTemporada()?.id === "navidad";

/** La fecha de quien mira (se lee en el navegador, una vez por minuto). */
function useHoy(cada = 60_000) {
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => {
    const leer = () => setHoy(new Date());
    leer();
    const id = window.setInterval(leer, cada);
    return () => window.clearInterval(id);
  }, [cada]);
  return hoy;
}

/* ---------- Nieve detrás del texto de la portada ---------- */

type Copo = { x: number; y: number; r: number; vy: number; fase: number; alfa: number };

export function NieveHero() {
  const navidad = useEsNavidad();
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = lienzo.current;
    if (!navidad || !c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    const nuevo = (alAzar: boolean): Copo => {
      // Muchos chiquitos y lejanos, pocos grandes y cerca: los grandes caen más rápido y se ven más
      const r = 0.7 + Math.random() ** 2.2 * 2.9;
      return { x: Math.random() * w, y: alAzar ? Math.random() * h : -6, r, vy: 10 + r * 13 + Math.random() * 8, fase: Math.random() * Math.PI * 2, alfa: 0.35 + (r / 3.6) * 0.55 };
    };
    let copos: Copo[] = [];
    const medir = () => {
      const caja = c.getBoundingClientRect();
      w = caja.width;
      h = caja.height;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!copos.length) copos = Array.from({ length: 120 }, () => nuevo(true));
    };
    medir();

    const dibujar = () => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#FFFFFF";
      for (const p of copos) {
        ctx.globalAlpha = p.alfa;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    // Viento: sigue la posición del mouse (de −1 a 1) con suavidad; los copos grandes (cerca) se
    // mueven más que los chicos (lejos), así se nota la profundidad
    let mouse = 0;
    let viento = 0;
    const alMover = (e: PointerEvent) => {
      if (e.pointerType === "mouse") mouse = (e.clientX / window.innerWidth) * 2 - 1;
    };
    window.addEventListener("pointermove", alMover, { passive: true });

    let raf = 0;
    let previo = 0;
    let aLaVista = false;
    const cuadro = (ahora: number) => {
      raf = requestAnimationFrame(cuadro);
      const dt = previo ? Math.min(0.05, (ahora - previo) / 1000) : 0;
      previo = ahora;
      viento += (mouse * 26 - viento) * Math.min(1, dt * 2.5);
      const tiempo = ahora / 1000;
      for (let i = 0; i < copos.length; i++) {
        const p = copos[i];
        p.y += p.vy * dt;
        p.x += (Math.sin(tiempo * 0.8 + p.fase) * 9 + viento * (p.r / 2.4)) * dt;
        if (p.y > h + 6) copos[i] = nuevo(false);
        else if (p.x < -8) p.x = w + 6;
        else if (p.x > w + 8) p.x = -6;
      }
      dibujar();
    };
    const arrancar = () => {
      if (raf || quieto || document.hidden || !aLaVista) return;
      previo = 0;
      raf = requestAnimationFrame(cuadro);
    };
    const parar = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const alCambiarPestana = () => (document.hidden ? parar() : arrancar());
    document.addEventListener("visibilitychange", alCambiarPestana);
    const io = new IntersectionObserver(([e]) => {
      aLaVista = e.isIntersecting;
      if (aLaVista) arrancar();
      else parar();
    });
    io.observe(c);
    const ro = new ResizeObserver(() => {
      medir();
      if (quieto) dibujar();
    });
    ro.observe(c);
    // Con «reducir movimiento»: una nevada quieta
    if (quieto) dibujar();

    return () => {
      parar();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", alMover);
      document.removeEventListener("visibilitychange", alCambiarPestana);
    };
  }, [navidad]);

  if (!navidad) return null;
  // z-[5]: por debajo del texto de la portada (z-20), así la nieve nunca lo tapa
  return <canvas ref={lienzo} aria-hidden className="pointer-events-none absolute inset-0 z-[5] h-full w-full" />;
}

/* ---------- Cuenta regresiva al 25 de diciembre ---------- */

/** Un número que se da vuelta (como los carteles de aeropuerto) cuando cambia. */
function Digito({ valor }: { valor: string }) {
  return (
    <span className="cuenta-digito relative inline-grid h-8 w-6 place-items-center overflow-hidden rounded-md [perspective:200px]">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={valor}
          className="col-start-1 row-start-1 block [backface-visibility:hidden]"
          initial={{ rotateX: 90, opacity: 0 }}
          animate={{ rotateX: 0, opacity: 1, transition: { duration: 0.32, ease: CURVA } }}
          exit={{ rotateX: -90, opacity: 0, transition: { duration: 0.2, ease: "easeIn" } }}
        >
          {valor}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Bloque({ valor, unidad, digitos = 2 }: { valor: number; unidad: string; digitos?: number }) {
  const texto = String(valor).padStart(digitos, "0");
  return (
    <span className="flex items-center gap-1">
      <span className="flex gap-[2px]" aria-hidden>
        {texto.split("").map((d, i) => (
          <Digito key={i} valor={d} />
        ))}
      </span>
      <span className="text-[11px] tracking-[0.12em] text-marfil/60 uppercase" aria-hidden>
        {unidad}
      </span>
    </span>
  );
}

export function CuentaRegresiva({ alVerPromos }: { alVerPromos?: () => void }) {
  const navidad = useEsNavidad();
  const ahora = useHoy(1000);
  if (!navidad || !ahora) return null;
  const meta = new Date(ahora.getFullYear(), 11, 25);
  const esNavidad = ahora.getMonth() === 11 && ahora.getDate() === 25;
  if (!esNavidad && ahora >= meta) return null;
  const resto = Math.max(0, meta.getTime() - ahora.getTime());
  const dias = Math.floor(resto / 86_400_000);
  const horas = Math.floor(resto / 3_600_000) % 24;
  const minutos = Math.floor(resto / 60_000) % 60;
  const segundos = Math.floor(resto / 1000) % 60;
  const leido = `Faltan ${dias} ${dias === 1 ? "día" : "días"}, ${horas} ${horas === 1 ? "hora" : "horas"} y ${minutos} ${minutos === 1 ? "minuto" : "minutos"} para Navidad`;

  return (
    <div className="cuenta-regresiva relative z-20 border-b border-marfil/10">
      {/* arriba queda lugar para la guirnalda de luces que cuelga del encabezado */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 pt-8 pb-2 md:justify-between md:px-8">
        {esNavidad ? (
          <p className="py-1 font-titulo text-xl text-marfil">¡Feliz Navidad! Gracias por elegirnos.</p>
        ) : (
          <>
            <p className="text-sm text-marfil/80">
              <span className="sr-only">{leido}</span>
              <span aria-hidden>Faltan para Navidad</span>
            </p>
            <div className="flex items-center gap-2 font-semibold tabular-nums text-marfil md:gap-4" role="timer" aria-hidden>
              <Bloque valor={dias} unidad="días" />
              <Bloque valor={horas} unidad="h" />
              <Bloque valor={minutos} unidad="min" />
              <Bloque valor={segundos} unidad="s" />
            </div>
          </>
        )}
        {alVerPromos && (
          <button
            type="button"
            onClick={alVerPromos}
            className="hidden h-8 cursor-pointer items-center rounded-full border border-oro/50 px-4 text-sm text-oro-claro transition-colors duration-200 hover:bg-oro/15 md:inline-flex"
          >
            Ver las promos de Navidad
          </button>
        )}
      </div>
    </div>
  );
}

/* ---------- Papelitos al agregar ---------- */

/** Mientras es Navidad, cada «Agregar» tira papelitos rojos y dorados (lo hace lanzarVuelo). */
export function PapelitosNavidad() {
  const navidad = useEsNavidad();
  useEffect(() => {
    if (!navidad) return;
    papelitosAlAgregar([ROJO, ORO, ORO_CLARO, ROJO]);
    return () => papelitosAlAgregar(null);
  }, [navidad]);
  return null;
}
