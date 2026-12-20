"use client";

/*
 * Ficha de un producto: se abre al tocar la foto o el nombre. Foto grande, precio, precios por
 * cantidad, cuántas unidades llevar, dónde se retira y cómo se paga, los detalles y otros
 * productos del mismo pasillo. Usa los mismos colores que el resto de la tienda (y del estilo suizo);
 * la foto va sobre el color de su propio paquete, como en la vitrina de ofertas.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { animate, AnimatePresence, motion, useDragControls, useMotionValue, type PanInfo } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import type { Producto, Tienda as DatosTienda } from "@/lib/tipos";
import { NOMBRES_PAGO } from "@/lib/tipos";
import { descuento, estaEnOferta, urlMedio } from "@/lib/formato";
import { useSinDesplazamiento } from "@/lib/desplazamiento";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";
import { useFicha } from "./ficha";
import { EtiquetaPrecio, Promos } from "./TarjetaProducto";
import { BotonColor, PanelColores } from "./SelectorColor";
import FotoConCarga from "./FotoConCarga";
import { palabraDe } from "./VitrinaOfertas";
import { useColorFoto } from "@/lib/color-foto";
import { IconoCerrar, IconoCheck, IconoMas, IconoMenos, IconoPago, IconoReloj, IconoTicket, IconoUbicacion } from "./Iconos";
import { CURVA_ENTRADA, PRESION } from "@/lib/movimiento";

const CURVA = [0.16, 1, 0.3, 1] as const;

function Foto({ producto, className = "" }: { producto: Producto; className?: string }) {
  return producto.imagen ? (
    <FotoConCarga src={urlMedio("imagenes", producto.imagen)} decoding="async" claseEsqueleto="absolute inset-[16%] rounded-2xl" className={`object-contain ${className}`} />
  ) : (
    <span aria-hidden className="font-titulo text-6xl text-tinta-3">
      {producto.nombre.slice(0, 1)}
    </span>
  );
}

/**
 * La foto grande, presentada como en una vitrina: el fondo toma el color del paquete, detrás va la
 * primera palabra del nombre en grande, un arco más oscuro, un brillo y el producto flotando.
 */
function Escenario({ producto, off, oferta }: { producto: Producto; off: number; oferta: boolean }) {
  const reducir = useShouldReduceMotion();
  const color = useColorFoto(producto.imagen ? urlMedio("imagenes", producto.imagen) : undefined, "#C9A44C");
  const palabra = palabraDe(producto);
  const mezcla = (n: number) => `color-mix(in oklab, ${color} ${n}%, var(--color-papel))`;
  return (
    <div
      className="tono-fijo @container relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl transition-[background-color] duration-700 ease-sb"
      style={{ backgroundColor: mezcla(30) }}
    >
      {palabra.length > 2 && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[4%] text-center font-titulo leading-[0.85] font-bold tracking-[-0.02em] whitespace-nowrap select-none"
          style={{ fontSize: `${Math.min(26, 150 / palabra.length)}cqw`, color: mezcla(72), opacity: 0.55 }}
        >
          {palabra}
        </span>
      )}
      <span aria-hidden className="absolute inset-x-[17%] top-[24%] bottom-[9%] rounded-t-full rounded-b-[22px] transition-[background-color] duration-700 ease-sb" style={{ backgroundColor: mezcla(60) }} />
      <span aria-hidden className="absolute inset-x-[22%] bottom-[8%] h-[16%] rounded-[50%] blur-2xl" style={{ backgroundColor: color, opacity: 0.5 }} />
      <span aria-hidden className="absolute bottom-[12%] left-1/2 h-[4%] w-[42%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-md" />
      <div className={`relative mt-[8%] h-[70%] w-[70%] ${reducir ? "" : "animate-[flotar_5s_ease-in-out_infinite]"}`}>
        <Foto producto={producto} className="h-full w-full drop-shadow-[0_18px_22px_rgba(31,27,22,0.28)]" />
      </div>
      {(off > 0 || oferta) && (
        <span className="terciopelo absolute top-4 left-4 rounded-md px-2 py-1 text-sm font-medium text-marfil tabular-nums">{off > 0 ? `−${off}%` : "Oferta"}</span>
      )}
      {producto.imagen && producto.fotoIlustrativa && <span className="absolute bottom-4 left-4 text-xs text-tinta-2">Imagen ilustrativa</span>}
    </div>
  );
}

/** Foto chica de "Más del pasillo", también sobre el color de su paquete. */
function Miniatura({ producto }: { producto: Producto }) {
  const color = useColorFoto(producto.imagen ? urlMedio("imagenes", producto.imagen) : undefined, "#C9A44C");
  return (
    <span
      className="tono-fijo relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl p-4 transition-[box-shadow,background-color] duration-300 group-hover:shadow-flotante"
      style={{ backgroundColor: `color-mix(in oklab, ${color} 24%, var(--color-papel))` }}
    >
      <span aria-hidden className="absolute inset-x-[20%] bottom-[10%] h-[14%] rounded-[50%] blur-xl" style={{ backgroundColor: color, opacity: 0.45 }} />
      <Foto producto={producto} className="relative h-full w-full transition-transform duration-300 ease-sb group-hover:-translate-y-1" />
    </span>
  );
}

/** Cuántas unidades llevar y el botón para sumarlas al ticket. */
function Comprar({
  producto,
  alVerTicket,
  color,
  alPedirColor,
}: {
  producto: Producto;
  alVerTicket: () => void;
  /** Color elegido, para productos con colores para elegir. */
  color?: string;
  /** Sin color elegido: abre la paleta (y al elegir, suma lo que se había pedido). */
  alPedirColor: (cantidad: number) => void;
}) {
  const { sumar, cantidadDe } = useCarrito();
  const conColores = (producto.colores?.length ?? 0) > 0;
  const [cantidad, setCantidad] = useState(1);
  const [sumado, setSumado] = useState(false);
  const enTicket = cantidadDe(producto.id);
  const foto = producto.imagen ? urlMedio("imagenes", producto.imagen) : undefined;

  if (!producto.disponible) {
    return <p className="rounded-xl bg-tinta/8 px-4 py-4 text-center font-medium text-tinta-2">Sin stock por ahora</p>;
  }

  const sumarAlTicket = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (conColores && !color) {
      alPedirColor(cantidad);
      setCantidad(1);
      return;
    }
    lanzarVuelo(e.currentTarget.getBoundingClientRect(), foto);
    sumar(producto.id, cantidad, color);
    setSumado(true);
    setCantidad(1);
  };

  const paso =
    "flex w-11 cursor-pointer items-center justify-center text-tinta-2 transition-colors duration-150 hover:bg-crema active:bg-tinta/10 disabled:cursor-default disabled:opacity-35";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <div className="vb vb-claro flex h-12 shrink-0 items-stretch overflow-hidden rounded-[10px] border border-tinta/20 bg-papel">
          <button type="button" onClick={() => setCantidad((n) => Math.max(1, n - 1))} disabled={cantidad <= 1} aria-label="Una unidad menos" className={paso}>
            <IconoMenos />
          </button>
          <span className="flex min-w-9 items-center justify-center text-base font-semibold tabular-nums" aria-live="polite" aria-label={`${cantidad} unidades`}>
            {cantidad}
          </span>
          <button type="button" onClick={() => setCantidad((n) => Math.min(99, n + 1))} aria-label="Una unidad más" className={paso}>
            <IconoMas />
          </button>
        </div>
        <motion.button
          type="button"
          onClick={sumarAlTicket}
          whileTap={PRESION}
          data-presion
          className="boton-oro flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 font-medium text-tinta"
        >
          <IconoTicket className="shrink-0 text-lg" />
          <span className="truncate">{conColores && !color ? "Elegir color y agregar" : "Agregar al ticket"}</span>
        </motion.button>
      </div>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        {enTicket > 0 ? (
          <span className={`flex items-center gap-2 text-tinta-2 ${sumado ? "font-medium" : ""}`}>
            <IconoCheck className="text-[#1d6b3a]" /> Tenés {enTicket} en el ticket
          </span>
        ) : (
          <span />
        )}
        <button type="button" onClick={alVerTicket} className="cursor-pointer font-medium text-tinta underline decoration-tinta/25 underline-offset-4 transition-colors hover:decoration-tinta active:text-tinta-2">
          Ver mi ticket
        </button>
      </div>
    </div>
  );
}

/** true en celulares (la ficha es una hoja que sube desde abajo y se arrastra). */
function useCelu() {
  return useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia("(max-width: 767px)");
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false,
  );
}

function Panel({ producto, tienda }: { producto: Producto; tienda: DatosTienda }) {
  const { cerrar, abrir } = useFicha();
  const carrito = useCarrito();
  const reducir = useShouldReduceMotion();
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  useSinDesplazamiento();

  const { negocio, categorias, productos, textos } = tienda;
  const pasillo = categorias.find((c) => c.id === producto.categoria);
  const off = descuento(producto);
  const oferta = estaEnOferta(producto);
  const relacionados = productos.filter((p) => p.visible && p.disponible && p.categoria === producto.categoria && p.id !== producto.id).slice(0, 6);
  const sucursales = negocio.sucursales.map((s) => s.nombre || s.direccion).filter(Boolean);
  const pagos = (negocio.pagos ?? []).map((m) => NOMBRES_PAGO[m]);
  const porUnidad = producto.promos.filter((x) => x.precio < x.cantidad * producto.precio);
  // Color elegido en esta ficha (vuelve a cero al pasar a otro producto)
  const conColores = (producto.colores?.length ?? 0) > 0;
  const [eleccion, setEleccion] = useState<{ id: string; color: string } | null>(null);
  const color = eleccion?.id === producto.id ? eleccion.color : undefined;
  const [paleta, setPaleta] = useState<{ abierta: boolean; sumar: number }>({ abierta: false, sumar: 0 });

  // Al abrir, el foco va a "Cerrar"; al cerrar, vuelve a lo que se tocó para abrir
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    botonCerrar.current?.focus({ preventScroll: true });
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => {
      window.removeEventListener("keydown", tecla);
      antes?.focus?.({ preventScroll: true });
    };
  }, [cerrar]);

  // Al pasar a otro producto del mismo pasillo, la ficha vuelve arriba
  useEffect(() => {
    contenido.current?.scrollTo({ top: 0 });
  }, [producto.id]);

  const verTicket = () => {
    cerrar();
    carrito.abrir();
  };

  // En el celu la ficha es una hoja: se arrastra de la manija (o de la barra de arriba), queda a la
  // mitad o entera, y bajándola se cierra
  const celu = useCelu();
  const hoja = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const controles = useDragControls();
  const resorte = reducir ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 30 };
  const alSoltarHoja = (_: PointerEvent, info: PanInfo) => {
    const alto = hoja.current?.offsetHeight ?? window.innerHeight;
    const destino = y.get() + info.velocity.y * 0.2;
    if (destino > alto * 0.72) cerrar();
    else void animate(y, destino > alto * 0.22 ? Math.round(alto * 0.45) : 0, resorte);
  };
  const agarrar = (e: React.PointerEvent) => {
    if (celu) controles.start(e);
  };

  const entrada = reducir ? { opacity: 0 } : { opacity: 0, y: 32 };

  return (
    <>
      <motion.div
        className="fixed inset-0 z-50 bg-lapis-noche/55 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.25 } }}
        exit={{ opacity: 0, transition: { duration: 0.2 } }}
        onClick={cerrar}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ficha-nombre"
        ref={hoja}
        className="fixed inset-x-0 bottom-0 z-[55] flex h-[calc(100dvh-max(16px,env(safe-area-inset-top,0px)))] flex-col overflow-hidden rounded-t-2xl bg-papel text-tinta shadow-flotante md:inset-0 md:m-auto md:h-[min(820px,calc(100dvh-64px))] md:w-[min(1120px,calc(100vw-64px))] md:rounded-2xl"
        style={{ y }}
        drag={celu ? "y" : false}
        dragListener={false}
        dragControls={controles}
        dragConstraints={{ top: 0, bottom: 2000 }}
        dragElastic={{ top: 0.04, bottom: 0 }}
        dragMomentum={false}
        onDragEnd={alSoltarHoja}
        initial={entrada}
        animate={{ opacity: 1, y: 0, transition: { duration: reducir ? 0.2 : 0.45, ease: CURVA } }}
        exit={celu && !reducir ? { y: typeof window === "undefined" ? 800 : window.innerHeight, transition: { duration: 0.24, ease: CURVA } } : { ...entrada, transition: { duration: 0.2 } }}
      >
        {/* Manija para arrastrar la hoja (celu) */}
        <div onPointerDown={agarrar} className="flex shrink-0 touch-none justify-center pt-2 pb-1 md:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-tinta/25" />
        </div>
        {/* Barra de arriba: de qué pasillo es y el botón para cerrar (en el celu también arrastra la hoja) */}
        <div onPointerDown={agarrar} className="flex shrink-0 touch-none items-center justify-between gap-4 border-b border-tinta/10 py-2 pr-2 pl-6 md:touch-auto md:pl-8">
          <p className="min-w-0 truncate text-sm text-tinta-3">
            {textos.productosTitulo}
            {pasillo && <span> / {pasillo.nombre}</span>}
          </p>
          <button
            ref={botonCerrar}
            type="button"
            onClick={cerrar}
            aria-label="Cerrar la ficha del producto"
            className="vb vb-claro flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xl text-tinta-2 transition-colors hover:bg-crema hover:text-tinta active:bg-tinta/10"
          >
            <IconoCerrar />
          </button>
        </div>

        <div ref={contenido} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={producto.id}
              initial={{ opacity: 0, y: 0 }}
              animate={{
                opacity: 1,
                ...(reducir ? {} : { y: [0, -8, 0] }),
                transition: { opacity: { duration: 0.2 }, y: { delay: 0.41, duration: 0.2, times: [0, 0.4, 1], ease: CURVA_ENTRADA } },
              }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <div className="grid gap-6 px-6 pt-6 pb-8 md:grid-cols-2 md:gap-10 md:px-8 md:pt-8">
                {/* La foto, grande */}
                <div className="md:sticky md:top-0 md:self-start">
                  <Escenario producto={producto} off={off} oferta={oferta} />
                </div>

                {/* Los datos */}
                <div className="flex min-w-0 flex-col gap-6">
                  <div>
                    <h2 id="ficha-nombre" className="font-titulo text-[34px] leading-[1.05] font-semibold text-balance [overflow-wrap:anywhere] md:text-[44px]">
                      {producto.nombre}
                    </h2>
                    {producto.presentacion && <p className="mt-2 text-lg text-tinta-3">{producto.presentacion}</p>}
                  </div>

                  <div className="flex flex-col gap-4">
                    {conColores ? (
                      // El botón del color, al lado del precio y del mismo tamaño
                      <div className="grid max-w-md grid-cols-2 gap-2">
                        <EtiquetaPrecio producto={producto} grande className="h-full w-full justify-center" />
                        <BotonColor producto={producto} elegido={color} grande alAbrir={() => setPaleta({ abierta: true, sumar: 0 })} className="h-full w-full" />
                      </div>
                    ) : (
                      <div>
                        <EtiquetaPrecio producto={producto} grande />
                      </div>
                    )}
                    {porUnidad.length > 0 && (
                      <div>
                        <p className="mb-2 text-sm text-tinta-3">Precios por cantidad (el ticket los aplica solo)</p>
                        <Promos producto={producto} />
                      </div>
                    )}
                  </div>

                  <div className="border-t border-tinta/10 pt-6">
                    <Comprar
                      key={producto.id}
                      producto={producto}
                      alVerTicket={verTicket}
                      color={color}
                      alPedirColor={(cantidad) => setPaleta({ abierta: true, sumar: cantidad })}
                    />
                  </div>

                  {/* Retiro, horario y pago */}
                  <ul className="flex flex-col gap-4 border-t border-tinta/10 pt-6 text-[15px] text-tinta-2">
                    {sucursales.length > 0 && (
                      <li className="flex gap-4">
                        <IconoUbicacion className="mt-1 shrink-0 text-lg text-tinta-3" />
                        <span>
                          Retirás en el local: <span className="font-medium text-tinta">{sucursales.join(" o ")}</span>
                        </span>
                      </li>
                    )}
                    {negocio.horarios && (
                      <li className="flex gap-4">
                        <IconoReloj className="mt-1 shrink-0 text-lg text-tinta-3" />
                        <span className="whitespace-pre-line">{negocio.horarios}</span>
                      </li>
                    )}
                    {pagos.length > 0 && (
                      <li className="flex gap-4">
                        <IconoPago className="mt-1 shrink-0 text-lg text-tinta-3" />
                        <span>Pagás con {pagos.join(", ")}</span>
                      </li>
                    )}
                  </ul>

                  {/* Detalles */}
                  <div className="border-t border-tinta/10 pt-6">
                    <h3 className="mb-4 font-medium">Detalles del producto</h3>
                    {producto.descripcion && <p className="mb-4 leading-relaxed whitespace-pre-line text-tinta-2">{producto.descripcion}</p>}
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-[15px]">
                      {pasillo && (
                        <>
                          <dt className="text-tinta-3">Pasillo</dt>
                          <dd className="font-medium">{pasillo.nombre}</dd>
                        </>
                      )}
                      {producto.presentacion && (
                        <>
                          <dt className="text-tinta-3">Presentación</dt>
                          <dd className="font-medium">{producto.presentacion}</dd>
                        </>
                      )}
                      {porUnidad.map((x) => (
                        <div key={x.cantidad} className="contents">
                          <dt className="text-tinta-3">Llevando {x.cantidad}</dt>
                          <dd className="font-medium tabular-nums">{carrito.precio(Math.round(x.precio / x.cantidad))} c/u</dd>
                        </div>
                      ))}
                      <dt className="text-tinta-3">Disponibilidad</dt>
                      <dd className="font-medium">{producto.disponible ? "Hay en el local" : "Sin stock por ahora"}</dd>
                    </dl>
                  </div>
                </div>
              </div>

              {/* Más del mismo pasillo */}
              {relacionados.length > 0 && pasillo && (
                <section className="border-t border-tinta/10 px-6 pt-6 pb-[max(32px,env(safe-area-inset-bottom,0px))] md:px-8">
                  <h3 className="mb-4 font-titulo text-2xl font-semibold">Más de {pasillo.nombre}</h3>
                  <ul className="-mx-6 flex snap-x scroll-px-6 gap-4 overflow-x-auto overflow-y-hidden px-6 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
                    {relacionados.map((p) => (
                      <li key={p.id} className="w-36 shrink-0 snap-start md:w-auto">
                        <button
                          type="button"
                          onClick={() => abrir(p.id)}
                          className="group flex w-full cursor-pointer flex-col rounded-xl text-left transition-transform duration-150 active:scale-[0.96]"
                        >
                          <Miniatura producto={p} />
                          <span className="mt-2 line-clamp-2 text-sm leading-snug">{p.nombre}</span>
                          <span className="mt-1 text-[15px] font-semibold tabular-nums">{carrito.precio(p.precio)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
      {conColores && (
        <PanelColores
          abierto={paleta.abierta}
          producto={producto}
          elegido={color}
          bloquearPagina={false}
          alCerrar={() => setPaleta({ abierta: false, sumar: 0 })}
          alElegir={(c) => {
            setEleccion({ id: producto.id, color: c.nombre });
            if (paleta.sumar > 0) carrito.sumar(producto.id, paleta.sumar, c.nombre);
            setPaleta({ abierta: false, sumar: 0 });
          }}
        />
      )}
    </>
  );
}

/** La ficha del producto que se tocó (o ninguna). */
export default function FichaProducto({ tienda }: { tienda: DatosTienda }) {
  const { abierto } = useFicha();
  const producto = abierto ? tienda.productos.find((p) => p.id === abierto && p.visible) : undefined;
  return <AnimatePresence>{producto && <Panel key="ficha" producto={producto} tienda={tienda} />}</AnimatePresence>;
}
