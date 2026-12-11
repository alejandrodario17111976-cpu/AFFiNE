"use client";

/*
 * La sección del pasillo que abre hoy (frutas y verduras, los jueves): el fondo y una gran V difuminada
 * toman el color del producto del centro (como la vitrina de ofertas), con los vecinos más chicos a los costados, el nombre, el precio en una
 * etiqueta amarilla como la del folleto y flechas redondas. Se muestra toda la semana: la mercadería llega
 * un día fijo (frutas y verduras, los jueves) y se vende hasta que llega la nueva; ese día el cartel de
 * arriba anuncia que llegó (con la hora de Mendoza).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { scale, spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import type { Categoria, Producto, Tienda } from "@/lib/tipos";
import { urlMedio } from "@/lib/formato";
import { llegaHoy, textoDias, textoProxima, useDiaHoy } from "@/lib/dias";
import { useColorFoto } from "@/lib/color-foto";
import { sonar } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";
import { useFicha } from "./ficha";
import { IconoFlecha, IconoMas, IconoMenos, IconoTicket } from "./Iconos";

const CADA = 5200;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const unidad = (p: Producto) => (/\bkg\b/i.test(p.presentacion) ? "x kg" : p.presentacion);

function Foto({ p, className = "" }: { p: Producto; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- fotos recortadas servidas desde /medios
  return <img src={urlMedio("imagenes", p.imagen)} alt="" draggable={false} decoding="async" className={`object-contain select-none ${className}`} />;
}

function Comprar({ p }: { p: Producto }) {
  const { agregar, quitar, cantidadDe } = useCarrito();
  const { abrir } = useFicha();
  const presion = useTempoTransition(spring.press);
  const cantidad = cantidadDe(p.id);
  const paso = "flex w-12 cursor-pointer items-center justify-center text-tinta hover:bg-black/5 active:bg-black/10";
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      {cantidad === 0 ? (
        <motion.button
          type="button"
          onClick={(e) => {
            lanzarVuelo(e.currentTarget.getBoundingClientRect(), urlMedio("imagenes", p.imagen));
            agregar(p.id);
          }}
          whileTap={{ scale: scale.press, transition: presion }}
          className="boton-oro flex h-13 cursor-pointer items-center gap-2 rounded-full px-8 text-[16px] font-semibold text-tinta shadow-[0_14px_28px_-14px_rgba(0,0,0,0.55)]"
        >
          <IconoTicket className="text-lg" /> Agregar al ticket
        </motion.button>
      ) : (
        <div className="boton-oro flex h-13 items-stretch overflow-hidden rounded-full shadow-[0_14px_28px_-14px_rgba(0,0,0,0.55)]">
          <button type="button" onClick={() => quitar(p.id)} aria-label={`Quitar un kilo de ${p.nombre}`} className={paso}>
            <IconoMenos />
          </button>
          <span className="flex min-w-16 items-center justify-center font-semibold text-tinta tabular-nums" aria-live="polite">
            {cantidad} {/\bkg\b/i.test(p.presentacion) ? "kg" : ""}
          </span>
          <button type="button" onClick={() => agregar(p.id)} aria-label={`Agregar un kilo de ${p.nombre}`} className={paso}>
            <IconoMas />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => abrir(p.id)}
        className="vb vb-claro flex h-13 cursor-pointer items-center gap-2 rounded-full border border-tinta/25 px-6 text-[16px] font-medium text-tinta transition-colors hover:border-tinta/50 hover:bg-white/40 active:bg-tinta/10"
      >
        Ver ficha <IconoFlecha />
      </button>
    </div>
  );
}

export default function EspecialDelDia({ tienda, categorias }: { tienda: Tienda; categorias: Categoria[] }) {
  const pasillo = categorias[0];
  const items = useMemo(
    () => (pasillo ? tienda.productos.filter((p) => p.categoria === pasillo.id && p.visible !== false && p.disponible && p.imagen) : []),
    [tienda.productos, pasillo],
  );
  const n = items.length;
  const [paso, setPaso] = useState(0);
  const [dir, setDir] = useState(1);
  const [quieta, setQuieta] = useState(false);
  const [aLaVista, setALaVista] = useState(false);
  const reducir = useShouldReduceMotion();
  const seccion = useRef<HTMLElement>(null);
  const toqueX = useRef<number | null>(null);
  const { precio } = useCarrito();
  // El día que llega la mercadería, el cartel lo anuncia
  const dia = useDiaHoy();
  const llegaron = pasillo ? llegaHoy(pasillo, dia) : false;

  const idx = n ? ((paso % n) + n) % n : 0;
  const actual = items[idx];
  // El color de la V sale de la foto del producto que se ve (su color dominante)
  const color = useColorFoto(actual?.imagen ? urlMedio("imagenes", actual.imagen) : undefined, "#55B653", "dominante");
  const antes = n > 1 ? items[(idx - 1 + n) % n] : undefined;
  const despues = n > 1 ? items[(idx + 1) % n] : undefined;

  const ir = useCallback((d: number) => {
    setDir(d);
    setPaso((v) => v + d);
  }, []);
  const tocar = (d: number) => {
    sonar("pestana");
    setQuieta(true);
    ir(d);
  };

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

  if (!pasillo || !actual) return null;
  const desde = Math.min(...items.map((p) => p.precio));
  const salir = { opacity: 0, x: reducir ? 0 : `${-dir * 30}%`, scale: reducir ? 1 : 0.8, rotate: reducir ? 0 : -dir * 6 };
  const entrar = { opacity: 0, x: reducir ? 0 : `${dir * 30}%`, scale: reducir ? 1 : 0.8, rotate: reducir ? 0 : dir * 6 };
  const flecha =
    "vb flex size-14 cursor-pointer items-center justify-center rounded-full bg-[#1F1B16] text-white shadow-[0_14px_28px_-12px_rgba(0,0,0,0.6)] transition-[transform,background-color] duration-150 ease-sb hover:bg-black active:scale-95 md:size-16";
  // Como la vitrina de ofertas: todo el fondo toma el color del producto que se ve, más claro, y la V
  // ese mismo color más intenso
  const fondo = `color-mix(in oklab, ${color} 34%, #FBF7EE)`;
  const intenso = `color-mix(in oklab, ${color} 62%, black)`;

  return (
    <section
      ref={seccion}
      id="especial-del-dia"
      aria-roledescription="carrusel"
      aria-label={`${pasillo.nombre}: llegan ${textoDias(pasillo.dias)}`}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") tocar(1);
        if (e.key === "ArrowLeft") tocar(-1);
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setQuieta(true)}
      className="tono-fijo relative scroll-mt-16 overflow-hidden text-tinta transition-[background-color] duration-700 ease-sb"
      style={{ backgroundColor: fondo }}
    >
      {/* Luz suave de arriba */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_45%_at_50%_0%,rgba(255,255,255,0.5),transparent_70%)] mix-blend-soft-light" />

      <div className="relative mx-auto max-w-[1440px] px-4 pt-16 pb-14 md:px-8 md:pt-24 md:pb-20">
        {/* Encabezado */}
        <div className="mx-auto flex max-w-[46rem] flex-col items-center text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#1B6E36] px-4 py-2 text-[13px] font-bold tracking-[0.14em] text-white uppercase shadow-[0_8px_20px_-10px_rgba(0,0,0,0.5)]">
            <span aria-hidden className="size-2 animate-pulse rounded-full bg-[#FFE14D]" />
            {llegaron ? "¡Llegaron hoy, frescas!" : `Llegan ${textoDias(pasillo.dias)}`}
          </p>
          <h2 className="mt-6 font-titulo text-[clamp(3rem,7.5vw,6rem)] leading-[0.95] font-semibold tracking-[-0.02em] text-balance text-tinta">
            {pasillo.nombre}
          </h2>
          <p className="mt-4 max-w-[38ch] text-[clamp(1.05rem,1.6vw,1.3rem)] leading-relaxed text-tinta-2">
            <strong className="font-semibold transition-colors duration-700" style={{ color: intenso }}>
              {mayuscula(textoDias(pasillo.dias))}
            </strong>{" "}
            nos llegan frutas y verduras frescas, de la mejor calidad. <strong className="font-semibold text-tinta">Aprovechalas toda la semana</strong>,
            hasta que {textoProxima(pasillo.dias)} llegue la mercadería nueva.
          </p>
          <p className="mt-2 text-sm text-tinta-3">
            {n} productos · desde {precio(desde)}
            {items.every((p) => unidad(p) === "x kg") ? " el kilo" : ""}
          </p>
        </div>

        {/* La V, el producto del centro y los vecinos */}
        <div
          className="relative mx-auto mt-8 max-w-[1040px] touch-pan-y select-none md:mt-12"
          onPointerDown={(e) => (toqueX.current = e.clientX)}
          onPointerUp={(e) => {
            if (toqueX.current === null) return;
            const dx = e.clientX - toqueX.current;
            toqueX.current = null;
            if (Math.abs(dx) > 45) tocar(dx < 0 ? 1 : -1);
          }}
        >
          {/* La V difuminada en todos sus bordes (el desenfoque va en el contenedor, así no lo corta el
              recorte) y del color del producto que se ve: cambia con él, como la vitrina de ofertas */}
          <div aria-hidden className="pointer-events-none absolute top-0 left-1/2 h-full w-[min(118%,860px)] -translate-x-1/2 blur-[26px] md:blur-[34px]">
            <div
              className="h-full w-full transition-[background-color] duration-700 ease-sb [clip-path:polygon(4%_2%,96%_2%,50%_97%)]"
              style={{ backgroundColor: `color-mix(in oklab, ${color} 78%, #FBF7EE)` }}
            >
              <div className="h-full w-full bg-[linear-gradient(180deg,rgba(255,255,255,0.25)_0%,transparent_45%,rgba(0,0,0,0.12)_100%)]" />
            </div>
          </div>

          <div className="relative h-[clamp(260px,46vw,470px)]">
            {/* Vecinos: más chicos, a los costados */}
            {antes && (
              <button
                type="button"
                onClick={() => tocar(-1)}
                aria-label={`Anterior: ${antes.nombre}`}
                className="absolute bottom-[8%] left-0 h-[46%] w-[28%] cursor-pointer opacity-80 transition-opacity hover:opacity-100 md:left-[2%] md:w-[22%]"
              >
                <Foto p={antes} className="h-full w-full drop-shadow-[0_14px_14px_rgba(0,0,0,0.35)]" />
              </button>
            )}
            {despues && (
              <button
                type="button"
                onClick={() => tocar(1)}
                aria-label={`Siguiente: ${despues.nombre}`}
                className="absolute right-0 bottom-[8%] h-[46%] w-[28%] cursor-pointer opacity-80 transition-opacity hover:opacity-100 md:right-[2%] md:w-[22%]"
              >
                <Foto p={despues} className="h-full w-full drop-shadow-[0_14px_14px_rgba(0,0,0,0.35)]" />
              </button>
            )}
            {/* Sombra en el piso */}
            <div aria-hidden className="absolute bottom-[3%] left-1/2 h-[7%] w-[38%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-xl" />
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={actual.id}
                initial={entrar}
                animate={{ opacity: 1, x: 0, scale: 1, rotate: 0, transition: { type: "spring", stiffness: 170, damping: 22 } }}
                exit={{ ...salir, transition: { duration: 0.25 } }}
                className="absolute inset-x-[24%] top-[2%] bottom-[6%] md:inset-x-[27%]"
              >
                <div className={`h-full w-full ${reducir ? "" : "animate-[flotar_5s_ease-in-out_infinite]"}`}>
                  <Foto p={actual} className="h-full w-full drop-shadow-[0_26px_26px_rgba(0,0,0,0.4)]" />
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Nombre y precio */}
          <div aria-live="polite" className="relative pt-2 pb-[clamp(56px,9vw,96px)] text-center">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={actual.id}
                initial={{ opacity: 0, y: reducir ? 0 : 10 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.35 } }}
                exit={{ opacity: 0, y: reducir ? 0 : -6, transition: { duration: 0.15 } }}
              >
                <h3 className="text-[clamp(1.9rem,4vw,3rem)] leading-tight font-bold tracking-[-0.01em] text-tinta">{actual.nombre}</h3>
                <p className="mt-4 inline-flex items-baseline gap-2 rounded-2xl bg-[#FFE14D] px-6 py-2 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55)] -rotate-2">
                  <span className="text-[clamp(2rem,4.4vw,3.1rem)] leading-none font-extrabold tracking-[-0.02em] text-[#C8102E] tabular-nums">{precio(actual.precio)}</span>
                  <span className="text-lg font-bold text-[#124A25]">{unidad(actual)}</span>
                </p>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Comprar y flechas */}
        <div className="relative -mt-[clamp(40px,6vw,72px)] flex items-center justify-center gap-4 md:gap-6">
          <button type="button" onClick={() => tocar(-1)} aria-label="Producto anterior" className={flecha}>
            <IconoFlecha className="rotate-180 text-xl" />
          </button>
          <span className="min-w-14 text-center text-sm tracking-[0.16em] text-tinta-2 tabular-nums">
            {String(idx + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}
          </span>
          <button type="button" onClick={() => tocar(1)} aria-label="Producto siguiente" className={flecha}>
            <IconoFlecha className="text-xl" />
          </button>
        </div>
        <div className="mt-6">
          <Comprar p={actual} />
        </div>

        {/* Todos, para ir directo */}
        <div className="mt-8 overflow-x-auto overflow-y-hidden pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="mx-auto flex w-max gap-2 p-1">
            {items.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    sonar("pestana");
                    setQuieta(true);
                    setDir(i > idx ? 1 : -1);
                    setPaso(i);
                  }}
                  aria-label={`${p.nombre}, ${precio(p.precio)} ${unidad(p)}`}
                  aria-current={i === idx}
                  className={`vb vb-claro flex size-14 cursor-pointer items-center justify-center rounded-2xl p-2 transition-[background-color,box-shadow] duration-200 md:size-16 ${
                    i === idx ? "bg-white shadow-[0_0_0_3px_#1F1B16]" : "bg-white/45 hover:bg-white/75"
                  }`}
                >
                  <Foto p={p} className="h-full w-full" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
