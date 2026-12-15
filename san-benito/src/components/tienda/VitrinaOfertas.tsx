"use client";

/*
 * Vitrina de ofertas: una oferta a la vez, en grande. El producto flota en el centro, bajo un arco
 * del color de su paquete, con su nombre gigante detrás y un brillo debajo; las ofertas vecinas
 * esperan a los costados, más chicas. Se pasa con las flechas, deslizando con el dedo, tocando una
 * miniatura o sola cada pocos segundos (si nadie la está usando y no se pidió menos movimiento).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { scale, spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import type { Producto, Tienda } from "@/lib/tipos";
import { descuento, urlMedio } from "@/lib/formato";
import { productosDeVitrina } from "@/lib/vitrinas";
import { useColorFoto } from "@/lib/color-foto";
import { sonar } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";
import { useFicha } from "./ficha";
import { EtiquetaPrecio } from "./TarjetaProducto";
import { AdornoTitulo } from "./Temporada";
import { IconoFlecha, IconoMas, IconoMenos, IconoTicket } from "./Iconos";

const CURVA = [0.16, 1, 0.3, 1] as const;
const CADA = 6500;

/** La palabra grande de fondo: la primera del nombre ("Yerba", "Fideos", "Pollo"…). */
export const palabraDe = (p: Producto) => (p.nombre.split(/\s+/)[0] ?? "").replace(/[^\p{L}]/gu, "").toUpperCase();

function Foto({ p, className = "" }: { p: Producto; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- fotos recortadas servidas desde /medios
  return <img src={urlMedio("imagenes", p.imagen)} alt="" draggable={false} decoding="async" className={`object-contain select-none ${className}`} />;
}

function Comprar({ p }: { p: Producto }) {
  const { agregar, quitar, cantidadDe } = useCarrito();
  const { abrir } = useFicha();
  const presion = useTempoTransition(spring.press);
  const cantidad = cantidadDe(p.id);
  // Con colores para elegir, el color se elige en la ficha
  const conColores = (p.colores?.length ?? 0) > 0;
  return (
    <div className="flex flex-wrap items-center gap-4">
      {conColores ? (
        <motion.button
          type="button"
          onClick={() => abrir(p.id)}
          whileTap={{ scale: scale.press, transition: presion }}
          className="boton-oro flex h-13 cursor-pointer items-center gap-2 rounded-[12px] px-6 text-[16px] font-medium text-tinta"
        >
          <IconoTicket className="text-lg" /> {cantidad > 0 ? `${cantidad} en el ticket · Elegir otro color` : "Elegir color"}
        </motion.button>
      ) : cantidad === 0 ? (
        <motion.button
          type="button"
          onClick={(e) => {
            lanzarVuelo(e.currentTarget.getBoundingClientRect(), urlMedio("imagenes", p.imagen));
            agregar(p.id);
          }}
          whileTap={{ scale: scale.press, transition: presion }}
          className="boton-oro flex h-13 cursor-pointer items-center gap-2 rounded-[12px] px-6 text-[16px] font-medium text-tinta"
        >
          <IconoTicket className="text-lg" /> Agregar al ticket
        </motion.button>
      ) : (
        <div className="vb vb-claro flex h-13 items-stretch overflow-hidden rounded-[12px] border border-tinta/25 bg-papel">
          <button type="button" onClick={() => quitar(p.id)} aria-label={`Quitar una unidad de ${p.nombre}`} className="flex w-12 cursor-pointer items-center justify-center hover:bg-crema active:bg-tinta/10">
            <IconoMenos />
          </button>
          <span className="flex min-w-12 items-center justify-center font-semibold tabular-nums" aria-live="polite">
            {cantidad}
          </span>
          <button type="button" onClick={() => agregar(p.id)} aria-label={`Agregar una unidad de ${p.nombre}`} className="flex w-12 cursor-pointer items-center justify-center hover:bg-crema active:bg-tinta/10">
            <IconoMas />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => abrir(p.id)}
        className="vb vb-claro flex h-13 cursor-pointer items-center gap-2 rounded-[12px] border border-tinta/25 px-6 text-[16px] font-medium text-tinta transition-colors duration-150 hover:border-tinta/50 hover:bg-papel/60 active:bg-tinta/10"
      >
        Ver ficha <IconoFlecha />
      </button>
    </div>
  );
}

/**
 * Los precios por cantidad, en carteles rojos grandes (del tamaño del precio), con cuánto sale cada
 * uno y cuánto se ahorra: es lo primero que tiene que ver el que mira la oferta.
 */
export function PromosGrandes({ p }: { p: Producto }) {
  const { precio } = useCarrito();
  const reducir = useShouldReduceMotion();
  const validas = p.promos.filter((x) => x.precio < x.cantidad * p.precio);
  if (validas.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-4">
      {validas.map((x, i) => {
        const ahorro = x.cantidad * p.precio - x.precio;
        return (
          <motion.li
            key={x.cantidad}
            initial={reducir ? false : { opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 20, delay: 0.12 + i * 0.08 } }}
            className="terciopelo relative min-w-[min(100%,13.5rem)] flex-1 overflow-hidden rounded-2xl px-6 pt-4 pb-4 text-marfil shadow-[0_18px_34px_-18px_rgba(90,10,25,0.75),inset_0_1px_0_rgba(255,255,255,0.18)] sm:flex-none"
          >
            {/* brillo de terciopelo arriba a la izquierda */}
            <span aria-hidden className="pointer-events-none absolute -top-10 -left-8 size-32 rounded-full bg-white/15 blur-2xl" />
            <p className="relative text-[13px] font-semibold tracking-[0.16em] uppercase opacity-90">Llevando {x.cantidad}</p>
            <p className="relative mt-1 font-titulo text-[clamp(2.1rem,3.4vw,2.75rem)] leading-none font-semibold tabular-nums">{precio(x.precio)}</p>
            <p className="relative mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] tabular-nums">
              <span className="opacity-85">{precio(Math.round(x.precio / x.cantidad))} c/u</span>
              <span className="rounded-full bg-marfil px-2 py-1 text-[13px] font-semibold text-[#8E1730]">Ahorrás {precio(ahorro)}</span>
            </p>
          </motion.li>
        );
      })}
    </ul>
  );
}

export default function VitrinaOfertas({ tienda }: { tienda: Tienda }) {
  const ofertas = useMemo(() => productosDeVitrina("ofertas", tienda.productos), [tienda.productos]);
  const n = ofertas.length;
  const [paso, setPaso] = useState(0);
  const [dir, setDir] = useState(1);
  const [quieta, setQuieta] = useState(false);
  const [aLaVista, setALaVista] = useState(false);
  const reducir = useShouldReduceMotion();
  const seccion = useRef<HTMLElement>(null);
  const toqueX = useRef<number | null>(null);
  const { precio } = useCarrito();

  const idx = n ? ((paso % n) + n) % n : 0;
  const actual = ofertas[idx];
  const antes = n > 1 ? ofertas[(idx - 1 + n) % n] : undefined;
  const despues = n > 1 ? ofertas[(idx + 1) % n] : undefined;
  const color = useColorFoto(actual ? urlMedio("imagenes", actual.imagen) : undefined, actual?.color ?? "#C9A44C");

  const ir = useCallback((d: number) => {
    setDir(d);
    setPaso((v) => v + d);
  }, []);
  const tocar = (d: number) => {
    sonar("pestana");
    setQuieta(true);
    ir(d);
  };

  // Pasa sola solo cuando se ve, nadie la tocó y no se pidió menos movimiento
  useEffect(() => {
    const el = seccion.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (n < 2 || quieta || reducir || !aLaVista) return;
    const id = window.setInterval(() => ir(1), CADA);
    return () => window.clearInterval(id);
  }, [n, quieta, reducir, aLaVista, ir]);

  if (!actual) return null;
  const off = descuento(actual);
  const promo = actual.promos.find((x) => x.precio < x.cantidad * actual.precio);
  const palabra = palabraDe(actual);
  const fondo = `color-mix(in oklab, ${color} 34%, var(--color-marfil))`;
  const tono = `color-mix(in oklab, ${color} 78%, var(--color-marfil))`;
  const salir = { opacity: 0, x: reducir ? 0 : `${-dir * 18}%`, scale: reducir ? 1 : 0.86, filter: reducir ? "none" : "blur(6px)" };
  const entrar = { opacity: 0, x: reducir ? 0 : `${dir * 18}%`, scale: reducir ? 1 : 0.86, filter: reducir ? "none" : "blur(6px)" };

  return (
    <section
      ref={seccion}
      id="ofertas"
      aria-roledescription="carrusel"
      aria-label={tienda.textos.ofertasTitulo}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") tocar(1);
        if (e.key === "ArrowLeft") tocar(-1);
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setQuieta(true)}
      // tono-fijo: también en modo oscuro es una franja del color del paquete, como en una vitrina
      className="tono-fijo relative overflow-hidden border-t border-tinta/8 text-tinta transition-[background-color] duration-700 ease-sb"
      style={{ backgroundColor: fondo }}
    >
      {/* luz suave de arriba y grano de papel */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_70%_30%,rgba(255,255,255,0.45),transparent_70%)] mix-blend-soft-light" />

      <div className="relative mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] gap-8 px-4 pt-20 pb-16 md:px-8 md:pt-28 md:pb-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-6">
        {/* La información de la oferta */}
        <div className="order-2 lg:order-1">
          <div className="hidden items-start gap-4 lg:flex">
            <h2 className="titulo-seccion font-titulo text-[clamp(2.75rem,5vw,4.5rem)] leading-[1] tracking-[-0.02em] text-tinta">{tienda.textos.ofertasTitulo}</h2>
            <AdornoTitulo />
          </div>
          <div aria-live="polite" className="lg:mt-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={actual.id}
                initial={{ opacity: 0, y: reducir ? 0 : 16 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: CURVA } }}
                exit={{ opacity: 0, y: reducir ? 0 : -10, transition: { duration: 0.18 } }}
              >
                <p className="flex items-center gap-4 text-sm tracking-[0.18em] text-tinta-2 uppercase tabular-nums">
                  <span>
                    {String(idx + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
                  </span>
                  <span aria-hidden className="h-px w-8 bg-tinta/25" />
                  <span className="terciopelo rounded-md px-2 py-1 text-xs tracking-[0.08em] text-marfil normal-case">{off > 0 ? `−${off}%` : "Oferta"}</span>
                </p>
                <h3 className="mt-4 font-titulo text-[clamp(2.4rem,4.6vw,4.25rem)] leading-[1.02] font-semibold tracking-[-0.015em] text-balance text-tinta [overflow-wrap:anywhere]">
                  {actual.nombre}
                </h3>
                {actual.presentacion && <p className="mt-2 text-lg text-tinta-2">{actual.presentacion}</p>}
                {actual.descripcion && <p className="mt-4 max-w-[34rem] text-[17px] leading-relaxed text-tinta-2">{actual.descripcion}</p>}
                <div className="mt-6 flex flex-col gap-4">
                  <div>
                    <EtiquetaPrecio producto={actual} grande />
                  </div>
                  <PromosGrandes p={actual} />
                </div>
                <div className="mt-8">
                  <Comprar p={actual} />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* El escenario: arco, palabra gigante, el producto y las vecinas */}
        <div className="order-1 lg:order-2">
          <div className="flex items-start gap-4 lg:hidden">
            <h2 className="titulo-seccion font-titulo text-[clamp(2.75rem,10vw,4rem)] leading-[1] tracking-[-0.02em] text-tinta">{tienda.textos.ofertasTitulo}</h2>
            <AdornoTitulo />
          </div>
          <div
            className="relative mx-auto mt-6 aspect-[4/5] w-full max-w-[640px] touch-pan-y select-none sm:aspect-square lg:mt-0"
            onPointerDown={(e) => (toqueX.current = e.clientX)}
            onPointerUp={(e) => {
              if (toqueX.current === null) return;
              const dx = e.clientX - toqueX.current;
              toqueX.current = null;
              if (Math.abs(dx) > 45) tocar(dx < 0 ? 1 : -1);
            }}
          >
            {/* el nombre gigante, detrás de todo */}
            <AnimatePresence initial={false}>
              <motion.p
                key={palabra}
                aria-hidden
                className="pointer-events-none absolute inset-x-[-30%] top-[-2%] text-center font-titulo leading-none font-semibold tracking-[-0.03em] whitespace-nowrap"
                style={{ fontSize: "clamp(5rem, 21vw, 14rem)", color: tono, opacity: 0.5 }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.5, transition: { duration: 0.6 } }}
                exit={{ opacity: 0, transition: { duration: 0.3 } }}
              >
                {palabra}
              </motion.p>
            </AnimatePresence>
            {/* el arco de la vitrina, del color del paquete */}
            <div
              aria-hidden
              className="absolute inset-x-[14%] top-[16%] bottom-[16%] rounded-t-full rounded-b-[28px] transition-[background-color] duration-700 ease-sb"
              style={{
                backgroundColor: `color-mix(in oklab, ${color} 70%, var(--color-marfil))`,
                boxShadow: "inset 0 2px 0 rgba(255,255,255,0.35), inset 0 -40px 80px -40px rgba(0,0,0,0.18)",
              }}
            />
            {/* brillo y sombra bajo el producto */}
            <div aria-hidden className="absolute inset-x-[18%] bottom-[9%] h-[14%] rounded-[50%] blur-2xl" style={{ backgroundColor: color, opacity: 0.55 }} />
            <div aria-hidden className="absolute inset-x-[30%] bottom-[13%] h-[4%] rounded-[50%] bg-[rgba(20,14,4,0.28)] blur-md" />

            {/* vecinas */}
            {antes && (
              <button
                type="button"
                onClick={() => tocar(-1)}
                aria-label={`Oferta anterior: ${antes.nombre}`}
                className="absolute top-[34%] left-0 flex h-[26%] w-[24%] cursor-pointer items-center justify-center opacity-70 blur-[1.5px] transition-[opacity,filter,transform] duration-200 hover:opacity-100 hover:blur-none active:scale-95"
              >
                <Foto p={antes} className="h-full w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.25)]" />
              </button>
            )}
            {despues && (
              <button
                type="button"
                onClick={() => tocar(1)}
                aria-label={`Oferta siguiente: ${despues.nombre}`}
                className="absolute top-[34%] right-0 flex h-[26%] w-[24%] cursor-pointer items-center justify-center opacity-70 blur-[1.5px] transition-[opacity,filter,transform] duration-200 hover:opacity-100 hover:blur-none active:scale-95"
              >
                <Foto p={despues} className="h-full w-full drop-shadow-[0_10px_14px_rgba(0,0,0,0.25)]" />
              </button>
            )}

            {/* el producto, flotando */}
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={actual.id}
                className="absolute inset-x-[22%] top-[12%] bottom-[16%] flex items-center justify-center"
                initial={entrar}
                animate={{ opacity: 1, x: 0, scale: 1, filter: "blur(0px)", transition: { duration: 0.7, ease: CURVA } }}
                exit={{ ...salir, transition: { duration: 0.35, ease: CURVA } }}
              >
                <div className={`h-full w-full ${reducir ? "" : "animate-[flotar_5s_ease-in-out_infinite]"}`}>
                  <Foto p={actual} className="h-full w-full drop-shadow-[0_28px_30px_rgba(25,16,2,0.35)]" />
                </div>
              </motion.div>
            </AnimatePresence>

            {/* etiquetas que flotan alrededor */}
            <AnimatePresence initial={false}>
              <motion.div key={`chips-${actual.id}`} className="pointer-events-none absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.35, duration: 0.4 } }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
                {off > 0 && (
                  <span className={`terciopelo absolute top-[14%] right-[12%] rounded-full px-4 py-2 font-titulo text-[clamp(1.4rem,3vw,2rem)] font-semibold text-marfil shadow-[0_12px_24px_-10px_rgba(0,0,0,0.5)] ${reducir ? "" : "animate-[flotar_6s_ease-in-out_infinite_0.8s]"}`}>
                    −{off}%
                  </span>
                )}
                {promo && (
                  <span className={`absolute bottom-[22%] left-[6%] rounded-2xl border border-white/50 bg-white/70 px-4 py-2 text-sm font-medium text-tinta shadow-[0_12px_24px_-12px_rgba(0,0,0,0.45)] backdrop-blur ${reducir ? "" : "animate-[flotar_7s_ease-in-out_infinite_1.6s]"}`}>
                    Llevando {promo.cantidad}: <span className="font-semibold tabular-nums">{precio(promo.precio)}</span>
                  </span>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* controles: flechas y miniaturas */}
          {n > 1 && (
            <div className="mx-auto mt-4 flex max-w-[640px] items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => tocar(-1)}
                aria-label="Oferta anterior"
                className="vb flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-tinta text-xl text-marfil shadow-[0_12px_24px_-12px_rgba(0,0,0,0.6)] transition-[background-color,scale] duration-150 hover:bg-tinta/85 active:scale-95"
              >
                <IconoFlecha className="rotate-180" />
              </button>
              <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <div className="mx-auto flex w-max gap-2 px-1">
                {ofertas.map((p, k) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      sonar("pestana");
                      setQuieta(true);
                      setDir(k > idx ? 1 : -1);
                      setPaso((v) => v + (k - idx));
                    }}
                    aria-label={`Ver ${p.nombre}`}
                    aria-current={k === idx}
                    className={`vb vb-claro flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border p-1 transition-[background-color,border-color,transform] duration-200 active:scale-95 ${
                      k === idx ? "border-tinta/60 bg-papel/90" : "border-transparent bg-papel/40 hover:bg-papel/70"
                    }`}
                  >
                    <Foto p={p} className="h-full w-full" />
                  </button>
                ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => tocar(1)}
                aria-label="Oferta siguiente"
                className="vb flex size-14 shrink-0 cursor-pointer items-center justify-center rounded-full bg-tinta text-xl text-marfil shadow-[0_12px_24px_-12px_rgba(0,0,0,0.6)] transition-[background-color,scale] duration-150 hover:bg-tinta/85 active:scale-95"
              >
                <IconoFlecha />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
