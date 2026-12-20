"use client";

/*
 * Efectos de Navidad (solo en la temporada de Navidad, del 20/11 al 26/12, o con ?temporada=navidad):
 *
 *  - NieveHero: 120 copos de distinto tamaño y velocidad detrás del texto de la portada (nunca lo
 *    tapan); el viento sigue un poco al mouse. Se frena con la pestaña oculta o la portada fuera de
 *    la pantalla, y con «reducir movimiento» queda una nevada quieta.
 *  - CuentaRegresiva: barra arriba de la portada con los días, horas, minutos y segundos que faltan
 *    para el 25 de diciembre, con números que se dan vuelta como un cartel de aeropuerto.
 *  - CalendarioAdviento: 24 puertas (del 1 al 24 de diciembre). La de hoy y las anteriores se abren
 *    con un giro en 3D y muestran lo que hay detrás; las que vienen tienen candado. Detrás hay lo que
 *    el dueño cargó en AGL (texto y código) o, si no cargó nada, una oferta de la tienda: nunca un
 *    descuento inventado. Al lado, una caja de regalo que se abre con el scroll y deja ver el
 *    producto de la puerta elegida.
 *  - PapelitosNavidad: cada «Agregar» tira un puñadito de papelitos rojos y dorados desde el botón
 *    (el ticket ya da su saltito).
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useScroll, useSpring, useTransform } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import type { Producto, Tienda } from "@/lib/tipos";
import { descuento, urlMedio } from "@/lib/formato";
import { sonar } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { lanzarVuelo, papelitosAlAgregar } from "./Efectos";
import { useTemporada } from "./Temporada";
import { IconoCandado, IconoTicket } from "./Iconos";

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

/* ---------- Calendario de Adviento ---------- */

type Contenido = { tipo: "texto"; texto: string; codigo: string } | { tipo: "oferta"; producto: Producto };

/** Lo que hay detrás de cada puerta: lo cargado en AGL o, si no, una oferta real de la tienda. */
function contenidosDelCalendario(tienda: Tienda): Contenido[] {
  const visibles = tienda.productos.filter((p) => p.visible !== false && p.disponible && p.imagen);
  let ofertas = visibles.filter((p) => descuento(p) > 0 || p.enOferta || p.categoria === "navidad");
  if (!ofertas.length) ofertas = visibles.filter((p) => p.destacado);
  if (!ofertas.length) ofertas = visibles;
  ofertas = [...ofertas].sort((a, b) => a.id.localeCompare(b.id));
  return Array.from({ length: 24 }, (_, i) => {
    const puerta = tienda.textos.adviento?.[i];
    if (puerta && (puerta.texto || puerta.codigo)) return { tipo: "texto", texto: puerta.texto, codigo: puerta.codigo };
    // Repartidas para que días seguidos no muestren lo mismo
    return ofertas.length ? { tipo: "oferta", producto: ofertas[(i * 7 + 3) % ofertas.length] } : { tipo: "texto", texto: "¡Feliz Navidad!", codigo: "" };
  });
}

const CLAVE_ABIERTAS = "san-benito-adviento";

/** La caja de regalo: la tapa se levanta y gira con el scroll y el producto sale de adentro. */
function CajaRegalo({ contenido, dia }: { contenido: Contenido; dia: number }) {
  const escena = useRef<HTMLDivElement>(null);
  const reducir = useShouldReduceMotion();
  const { scrollYProgress } = useScroll({ target: escena, offset: ["start end", "center center"] });
  const avance = useSpring(scrollYProgress, { stiffness: 300, damping: 40, mass: 0.6 });
  const tapaY = useTransform(avance, [0.25, 0.9], ["0%", "-190%"]);
  const tapaX = useTransform(avance, [0.25, 0.9], ["0%", "-22%"]);
  const tapaGiro = useTransform(avance, [0.25, 0.9], [0, -26]);
  // Cuando el producto ya salió, la tapa queda atrás (apoyada de costado)
  const tapaZ = useTransform(avance, (v) => (v > 0.62 ? 5 : 30));
  const productoY = useTransform(avance, [0.35, 1], ["55%", "-4%"]);
  const productoEscala = useTransform(avance, [0.35, 1], [0.8, 1]);
  const abierta = reducir;

  return (
    <div ref={escena} className="regalo relative mx-auto aspect-square w-[min(100%,280px)] md:w-[min(100%,360px)]" aria-hidden>
      <div className="regalo-luz absolute inset-[10%] rounded-full" />
      {/* lo que hay adentro */}
      <motion.div className="absolute inset-x-[20%] top-[8%] bottom-[30%] z-10 flex items-end justify-center" style={abierta ? undefined : { y: productoY, scale: productoEscala }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={dia}
            className="flex h-full w-full items-end justify-center"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: CURVA } }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.16 } }}
          >
            {contenido.tipo === "oferta" ? (
              // eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios
              <img src={urlMedio("imagenes", contenido.producto.imagen)} alt="" className="max-h-full max-w-full object-contain drop-shadow-[0_16px_18px_rgba(0,0,0,0.35)]" draggable={false} />
            ) : (
              <span className="regalo-tarjeta grid max-w-full place-items-center rounded-xl px-4 py-4 text-center font-titulo text-3xl leading-none">
                {contenido.codigo || "🎁"}
              </span>
            )}
          </motion.div>
        </AnimatePresence>
      </motion.div>
      {/* frente de la caja (tapa lo de adentro hasta que sube) */}
      <div className="regalo-caja absolute inset-x-[14%] bottom-[6%] z-20 h-[40%] rounded-b-[12px]">
        <span className="regalo-cinta absolute inset-y-0 left-1/2 w-[16%] -translate-x-1/2" />
      </div>
      {/* tapa con moño */}
      <motion.div
        className="absolute inset-x-[10%] bottom-[44%] h-[13%]"
        style={abierta ? { y: "-190%", x: "-22%", rotate: -26, zIndex: 5 } : { y: tapaY, x: tapaX, rotate: tapaGiro, zIndex: tapaZ }}
      >
        <div className="regalo-tapa absolute inset-0 rounded-[8px]">
          <span className="regalo-cinta absolute inset-y-0 left-1/2 w-[14%] -translate-x-1/2" />
        </div>
        <svg viewBox="0 0 120 60" className="absolute bottom-[82%] left-1/2 w-[44%] -translate-x-1/2" aria-hidden>
          <defs>
            <linearGradient id="mono-oro" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={ORO_CLARO} />
              <stop offset="1" stopColor="#A9822F" />
            </linearGradient>
          </defs>
          <path d="M60 52 C34 54 8 40 12 22 C16 6 44 16 60 46 Z" fill="url(#mono-oro)" />
          <path d="M60 52 C86 54 112 40 108 22 C104 6 76 16 60 46 Z" fill="url(#mono-oro)" />
          <ellipse cx="60" cy="50" rx="10" ry="8" fill="#B8913A" />
        </svg>
      </motion.div>
    </div>
  );
}

export function CalendarioAdviento({ tienda }: { tienda: Tienda }) {
  const navidad = useEsNavidad();
  const hoy = useHoy();
  const { agregar, precio } = useCarrito();
  const reducir = useShouldReduceMotion();
  const contenidos = useMemo(() => contenidosDelCalendario(tienda), [tienda]);
  // Día de diciembre (1 a 25); fuera de diciembre no se muestra
  const dia = hoy && hoy.getMonth() === 11 ? hoy.getDate() : 0;
  const ultimaAbierta = Math.min(24, dia);
  const [abiertas, setAbiertas] = useState<number[]>([]);
  const [elegido, setElegido] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    try {
      const guardadas = JSON.parse(window.localStorage.getItem(CLAVE_ABIERTAS) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lo guardado en el teléfono se lee al montar
      if (Array.isArray(guardadas)) setAbiertas(guardadas.filter((n) => Number.isInteger(n)));
    } catch {
      /* sin almacenamiento: empiezan cerradas */
    }
  }, []);

  if (!navidad || !tienda.secciones.adviento || dia < 1 || dia > 25) return null;
  const seleccion = elegido ?? ultimaAbierta;
  const actual = contenidos[seleccion - 1];

  const abrir = (n: number) => {
    if (n > ultimaAbierta) return;
    sonar("pestana");
    setElegido(n);
    setCopiado(false);
    if (!abiertas.includes(n)) {
      const nuevas = [...abiertas, n];
      setAbiertas(nuevas);
      try {
        window.localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify(nuevas));
      } catch {
        /* sin almacenamiento: se vuelve a cerrar al recargar */
      }
    }
  };

  const copiar = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <section id="adviento" aria-labelledby="adviento-titulo" className="adviento relative overflow-hidden">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-16 md:grid-cols-12 md:gap-x-8 md:px-8 md:py-24">
        <div className="md:col-span-5">
          <p className="text-xs tracking-[0.24em] uppercase opacity-70">Del 1 al 24 de diciembre</p>
          <h2 id="adviento-titulo" className="titulo-seccion mt-2 font-titulo text-[clamp(2.5rem,5.5vw,4.5rem)] leading-[0.95] tracking-[-0.02em] text-balance">
            Calendario de Adviento
          </h2>
          <p className="mt-4 max-w-[32rem] opacity-80">Cada día se abre una puerta nueva. Tocá la de hoy para ver qué te toca.</p>

          <div className="mt-8">
            <CajaRegalo contenido={actual} dia={seleccion} />
            <div className="mt-4 min-h-[148px] text-center" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={seleccion}
                  initial={{ opacity: 0, y: reducir ? 0 : 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: CURVA } }}
                  exit={{ opacity: 0, transition: { duration: 0.12 } }}
                >
                  <p className="text-xs tracking-[0.2em] uppercase opacity-70">
                    Puerta {seleccion}
                    {seleccion === dia ? " · hoy" : ""}
                  </p>
                  {actual.tipo === "oferta" ? (
                    <>
                      <p className="mt-2 text-lg leading-snug font-semibold text-balance">{actual.producto.nombre}</p>
                      <p className="mt-1 flex items-baseline justify-center gap-2">
                        <span className="font-titulo text-2xl font-semibold tabular-nums">{precio(actual.producto.precio)}</span>
                        {descuento(actual.producto) > 0 && actual.producto.precioAnterior && (
                          <span className="text-sm tabular-nums line-through opacity-60">{precio(actual.producto.precioAnterior)}</span>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          lanzarVuelo(e.currentTarget.getBoundingClientRect(), urlMedio("imagenes", actual.producto.imagen));
                          agregar(actual.producto.id);
                        }}
                        className="boton-oro mt-4 inline-flex h-12 cursor-pointer items-center gap-2 rounded-[12px] px-6 font-medium text-[#1f1b16]"
                      >
                        <IconoTicket /> Agregar al ticket
                      </button>
                    </>
                  ) : (
                    <>
                      {actual.texto && <p className="mt-2 text-lg leading-snug font-semibold text-balance">{actual.texto}</p>}
                      {actual.codigo && (
                        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                          <span className="adviento-codigo rounded-lg px-4 py-2 font-mono text-xl tracking-[0.18em]">{actual.codigo}</span>
                          <button
                            type="button"
                            onClick={() => void copiar(actual.codigo)}
                            className="h-11 cursor-pointer rounded-lg border border-current/30 px-4 text-sm transition-colors duration-200 hover:bg-current/10"
                          >
                            {copiado ? "¡Copiado!" : "Copiar"}
                          </button>
                          <p className="w-full text-sm opacity-70">Mencionalo cuando hagas tu pedido.</p>
                        </div>
                      )}
                    </>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        <ol className="grid grid-cols-4 gap-2 self-center sm:grid-cols-6 md:col-span-7 md:gap-4" aria-label="Puertas del calendario">
          {contenidos.map((c, i) => {
            const n = i + 1;
            const futura = n > ultimaAbierta;
            const abierta = !futura && abiertas.includes(n);
            const esHoy = n === dia;
            return (
              <li key={n} className="aspect-square [perspective:600px]">
                <button
                  type="button"
                  disabled={futura}
                  aria-pressed={seleccion === n}
                  onClick={() => abrir(n)}
                  aria-label={futura ? `Puerta ${n}: se abre el ${n} de diciembre` : `Puerta ${n}${esHoy ? ", la de hoy" : ""}${abierta ? ", abierta" : ""}`}
                  className={`adviento-puerta relative block h-full w-full cursor-pointer rounded-xl disabled:cursor-not-allowed ${esHoy ? "es-hoy" : ""} ${seleccion === n ? "elegida" : ""}`}
                >
                  {/* detrás de la puerta */}
                  <span className="adviento-detras absolute inset-0 grid place-items-center overflow-hidden rounded-xl p-2">
                    {!futura &&
                      (c.tipo === "oferta" ? (
                        // eslint-disable-next-line @next/next/no-img-element -- miniatura recortada
                        <img src={urlMedio("imagenes", c.producto.imagen)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" draggable={false} />
                      ) : (
                        <span className="text-center text-[11px] leading-tight font-semibold break-all">{c.codigo || "🎁"}</span>
                      ))}
                  </span>
                  {/* la puerta: gira sobre su bisagra izquierda */}
                  <motion.span
                    className="adviento-hoja absolute inset-0 grid place-items-center rounded-xl [backface-visibility:hidden] [transform-origin:left_center]"
                    initial={false}
                    animate={{ rotateY: abierta ? -112 : 0 }}
                    transition={reducir ? { duration: 0 } : { type: "spring", stiffness: 300, damping: 20 }}
                  >
                    {futura ? (
                      <span className="flex flex-col items-center gap-1 opacity-70">
                        <IconoCandado className="size-5" />
                        <span className="text-xs tabular-nums">{n}</span>
                      </span>
                    ) : (
                      <span className="font-titulo text-[clamp(1.5rem,3vw,2.25rem)] leading-none font-semibold tabular-nums">{n}</span>
                    )}
                  </motion.span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
