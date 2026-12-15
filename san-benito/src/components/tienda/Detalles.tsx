"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useTemporada } from "./Temporada";

const reducido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Marquesina de pasillos (ScrollVelocity de React Bits, hecho con GSAP): avanza sola y,
 * cuando se hace scroll, acelera en esa dirección y se inclina un poco, como una cinta.
 */
export function Marquesina({ palabras }: { palabras: string[] }) {
  const pista = useRef<HTMLDivElement>(null);
  const t = useTemporada();
  const separador = t?.id === "navidad" ? "❄" : "✦";

  useEffect(() => {
    const el = pista.current;
    if (!el || reducido() || palabras.length === 0) return;
    let x = 0;
    let ancho = el.scrollWidth / 2;
    const ro = new ResizeObserver(() => (ancho = el.scrollWidth / 2));
    ro.observe(el);
    const inclinar = gsap.quickTo(el, "skewX", { duration: 0.5, ease: "power3.out" });
    const ponerX = gsap.quickSetter(el, "x", "px") as (v: number) => void;
    let velocidad = 0;
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (s) => {
        velocidad = gsap.utils.clamp(-2600, 2600, s.getVelocity());
      },
    });
    const tic = (_: number, deltaMs: number) => {
      const dt = Math.min(0.05, deltaMs / 1000);
      velocidad *= 0.92;
      const sentido = velocidad < -40 ? -1 : 1;
      x -= (40 + Math.abs(velocidad) * 0.12) * sentido * dt;
      if (ancho > 0) x = gsap.utils.wrap(-ancho, 0, x);
      ponerX(x);
      inclinar(gsap.utils.clamp(-8, 8, -velocidad / 300));
    };
    // Solo se mueve mientras se ve: fuera de pantalla no tiene sentido recalcular la página en cada cuadro
    let andando = false;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !andando) gsap.ticker.add(tic);
      else if (!e.isIntersecting && andando) gsap.ticker.remove(tic);
      andando = e.isIntersecting;
    });
    io.observe(el);
    return () => {
      io.disconnect();
      gsap.ticker.remove(tic);
      st.kill();
      ro.disconnect();
    };
  }, [palabras]);

  if (palabras.length === 0) return null;
  const tira = (clave: string) => (
    <span key={clave} className="flex shrink-0 items-center">
      {palabras.map((p) => (
        <span key={p} className="flex items-center">
          <span className="px-6 md:px-10">{p}</span>
          <span className="text-[0.45em] text-oro">{separador}</span>
        </span>
      ))}
    </span>
  );
  return (
    <div aria-hidden className="marquesina relative overflow-hidden border-y border-oro/20 bg-marfil py-6 md:py-8">
      <div
        ref={pista}
        className="flex w-max font-titulo text-[clamp(2.4rem,6vw,5.5rem)] leading-none font-medium tracking-[-0.01em] whitespace-nowrap text-transparent [-webkit-text-stroke:1px_color-mix(in_oklab,var(--sb-acento)_75%,var(--color-tinta))] will-change-transform"
      >
        {tira("a")}
        {tira("b")}
      </div>
    </div>
  );
}

/** Número que cuenta desde cero cuando aparece (CountUp de React Bits, con GSAP). */
export function Contador({ valor, className = "" }: { valor: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducido()) return;
    const obj = { v: 0 };
    const tw = gsap.to(obj, {
      v: valor,
      duration: 1.6,
      ease: "power3.out",
      delay: 0.3,
      onUpdate: () => {
        el.textContent = Math.round(obj.v).toLocaleString("es-AR");
      },
    });
    return () => {
      tw.kill();
      el.textContent = valor.toLocaleString("es-AR");
    };
  }, [valor]);
  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {valor.toLocaleString("es-AR")}
    </span>
  );
}
