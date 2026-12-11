"use client";

import { useEffect, useRef } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";
import { useTemporada } from "./Temporada";

const reducido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Chispas al tocar (ClickSpark de React Bits, adaptado): ocho rayitas doradas salen del punto
 * donde se toca un botón o un enlace. En una fecha especial toman sus colores.
 */
export function Chispas() {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const t = useTemporada();
  const colores = useRef<string[]>([]);
  useEffect(() => {
    colores.current = t && !t.solemne ? [...t.colores, "#E9C46A"] : [];
  }, [t]);

  useEffect(() => {
    const c = lienzo.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || reducido()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const medir = () => {
      c.width = Math.round(innerWidth * dpr);
      c.height = Math.round(innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    medir();
    window.addEventListener("resize", medir);
    type Chispa = { x: number; y: number; a: number; inicio: number; color: string };
    let chispas: Chispa[] = [];
    const oro = getComputedStyle(document.documentElement).getPropertyValue("--sb-acento").trim() || "#C9A44C";
    const tocar = (e: PointerEvent) => {
      if (!(e.target as Element)?.closest?.("button, a, [role=button], label")) return;
      const ahora = performance.now();
      const n = 8;
      for (let i = 0; i < n; i++) {
        const paleta = colores.current;
        chispas.push({
          x: e.clientX,
          y: e.clientY,
          a: (i / n) * Math.PI * 2,
          inicio: ahora,
          color: paleta.length ? paleta[i % paleta.length] : oro,
        });
      }
    };
    window.addEventListener("pointerdown", tocar, { passive: true });
    const dur = 420;
    const tic = () => {
      if (!chispas.length) return;
      const ahora = performance.now();
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      chispas = chispas.filter((s) => {
        const p = (ahora - s.inicio) / dur;
        if (p >= 1) return false;
        const e = p * (2 - p);
        const d = e * 26;
        const largo = 9 * (1 - e);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(s.x + d * Math.cos(s.a), s.y + d * Math.sin(s.a));
        ctx.lineTo(s.x + (d + largo) * Math.cos(s.a), s.y + (d + largo) * Math.sin(s.a));
        ctx.stroke();
        return true;
      });
      if (!chispas.length) ctx.clearRect(0, 0, innerWidth, innerHeight);
    };
    gsap.ticker.add(tic);
    return () => {
      gsap.ticker.remove(tic);
      window.removeEventListener("pointerdown", tocar);
      window.removeEventListener("resize", medir);
    };
  }, []);

  return <canvas ref={lienzo} aria-hidden className="pointer-events-none fixed inset-0 z-[90] h-full w-full" />;
}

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
