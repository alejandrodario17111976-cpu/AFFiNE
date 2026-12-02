"use client";

/*
 * Ficha de un producto: se abre al tocar la foto o el nombre. Foto grande, precio, precios por
 * cantidad, cuántas unidades llevar, dónde se retira y cómo se paga, los detalles y otros
 * productos del mismo pasillo. Usa los mismos colores que el resto de la tienda (y del estilo suizo).
 */

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { scale, spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import type { Producto, Tienda as DatosTienda } from "@/lib/tipos";
import { NOMBRES_PAGO } from "@/lib/tipos";
import { descuento, estaEnOferta, urlMedio } from "@/lib/formato";
import { useSinDesplazamiento } from "@/lib/desplazamiento";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";
import { useFicha } from "./ficha";
import { EtiquetaPrecio, Promos } from "./TarjetaProducto";
import { IconoCerrar, IconoCheck, IconoMas, IconoMenos, IconoPago, IconoReloj, IconoTicket, IconoUbicacion } from "./Iconos";

const CURVA = [0.16, 1, 0.3, 1] as const;

function Foto({ producto, className = "" }: { producto: Producto; className?: string }) {
  return producto.imagen ? (
    // eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios
    <img src={urlMedio("imagenes", producto.imagen)} alt="" decoding="async" className={`object-contain ${className}`} />
  ) : (
    <span aria-hidden className="font-titulo text-6xl text-tinta-3">
      {producto.nombre.slice(0, 1)}
    </span>
  );
}

/** Cuántas unidades llevar y el botón para sumarlas al ticket. */
function Comprar({ producto, alVerTicket }: { producto: Producto; alVerTicket: () => void }) {
  const { sumar, cantidadDe } = useCarrito();
  const presion = useTempoTransition(spring.press);
  const [cantidad, setCantidad] = useState(1);
  const [sumado, setSumado] = useState(false);
  const enTicket = cantidadDe(producto.id);
  const foto = producto.imagen ? urlMedio("imagenes", producto.imagen) : undefined;

  if (!producto.disponible) {
    return <p className="rounded-xl bg-tinta/8 px-4 py-3 text-center font-medium text-tinta-2">Sin stock por ahora</p>;
  }

  const sumarAlTicket = (e: React.MouseEvent<HTMLButtonElement>) => {
    lanzarVuelo(e.currentTarget.getBoundingClientRect(), foto);
    sumar(producto.id, cantidad);
    setSumado(true);
    setCantidad(1);
  };

  const paso =
    "flex w-11 cursor-pointer items-center justify-center text-tinta-2 transition-colors duration-150 hover:bg-crema active:bg-tinta/10 disabled:cursor-default disabled:opacity-35";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <div className="flex h-12 shrink-0 items-stretch overflow-hidden rounded-[10px] border border-tinta/20 bg-papel">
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
          whileTap={{ scale: scale.press, transition: presion }}
          className="boton-oro flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 font-medium text-tinta"
        >
          <IconoTicket className="shrink-0 text-lg" />
          <span className="truncate">Agregar al ticket</span>
        </motion.button>
      </div>
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        {enTicket > 0 ? (
          <span className={`flex items-center gap-1.5 text-tinta-2 ${sumado ? "font-medium" : ""}`}>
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

  const entrada = reducir ? { opacity: 0 } : { opacity: 0, transform: "translateY(32px)" };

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
        className="fixed inset-x-0 bottom-0 z-[55] flex h-[calc(100dvh-max(16px,env(safe-area-inset-top,0px)))] flex-col overflow-hidden rounded-t-2xl bg-papel text-tinta shadow-flotante md:inset-0 md:m-auto md:h-[min(820px,calc(100dvh-64px))] md:w-[min(1120px,calc(100vw-64px))] md:rounded-2xl"
        initial={entrada}
        animate={{ opacity: 1, transform: "translateY(0px)", transition: { duration: reducir ? 0.2 : 0.45, ease: CURVA } }}
        exit={{ ...entrada, transition: { duration: 0.2 } }}
      >
        {/* Barra de arriba: de qué pasillo es y el botón para cerrar */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-tinta/10 py-2 pr-2 pl-5 md:pl-8">
          <p className="min-w-0 truncate text-sm text-tinta-3">
            {textos.productosTitulo}
            {pasillo && <span> / {pasillo.nombre}</span>}
          </p>
          <button
            ref={botonCerrar}
            type="button"
            onClick={cerrar}
            aria-label="Cerrar la ficha del producto"
            className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xl text-tinta-2 transition-colors hover:bg-crema hover:text-tinta active:bg-tinta/10"
          >
            <IconoCerrar />
          </button>
        </div>

        <div ref={contenido} data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={producto.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.2 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <div className="grid gap-6 px-5 pt-5 pb-8 md:grid-cols-2 md:gap-10 md:px-8 md:pt-8">
                {/* La foto, grande */}
                <div className="md:sticky md:top-0 md:self-start">
                  <div className="escenario-producto relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl bg-[radial-gradient(120%_90%_at_50%_20%,var(--color-papel),var(--color-crema))] p-8 md:p-12">
                    <Foto producto={producto} className="h-full w-full drop-shadow-[0_16px_20px_rgba(31,27,22,0.2)]" />
                    {(off > 0 || oferta) && (
                      <span className="terciopelo absolute top-4 left-4 rounded-md px-2.5 py-1 text-sm font-medium text-marfil tabular-nums">
                        {off > 0 ? `−${off}%` : "Oferta"}
                      </span>
                    )}
                    {producto.imagen && producto.fotoIlustrativa && <span className="absolute bottom-3 left-4 text-xs text-tinta-3">Imagen ilustrativa</span>}
                  </div>
                </div>

                {/* Los datos */}
                <div className="flex min-w-0 flex-col gap-5">
                  <div>
                    <h2 id="ficha-nombre" className="font-titulo text-[34px] leading-[1.05] font-semibold text-balance [overflow-wrap:anywhere] md:text-[44px]">
                      {producto.nombre}
                    </h2>
                    {producto.presentacion && <p className="mt-2 text-lg text-tinta-3">{producto.presentacion}</p>}
                  </div>

                  <div className="flex flex-col gap-3">
                    <div>
                      <EtiquetaPrecio producto={producto} grande />
                    </div>
                    {porUnidad.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-sm text-tinta-3">Precios por cantidad (el ticket los aplica solo)</p>
                        <Promos producto={producto} />
                      </div>
                    )}
                  </div>

                  <div className="border-t border-tinta/10 pt-5">
                    <Comprar key={producto.id} producto={producto} alVerTicket={verTicket} />
                  </div>

                  {/* Retiro, horario y pago */}
                  <ul className="flex flex-col gap-3 border-t border-tinta/10 pt-5 text-[15px] text-tinta-2">
                    {sucursales.length > 0 && (
                      <li className="flex gap-3">
                        <IconoUbicacion className="mt-0.5 shrink-0 text-lg text-tinta-3" />
                        <span>
                          Retirás en el local: <span className="font-medium text-tinta">{sucursales.join(" o ")}</span>
                        </span>
                      </li>
                    )}
                    {negocio.horarios && (
                      <li className="flex gap-3">
                        <IconoReloj className="mt-0.5 shrink-0 text-lg text-tinta-3" />
                        <span className="whitespace-pre-line">{negocio.horarios}</span>
                      </li>
                    )}
                    {pagos.length > 0 && (
                      <li className="flex gap-3">
                        <IconoPago className="mt-0.5 shrink-0 text-lg text-tinta-3" />
                        <span>Pagás con {pagos.join(", ")}</span>
                      </li>
                    )}
                  </ul>

                  {/* Detalles */}
                  <div className="border-t border-tinta/10 pt-5">
                    <h3 className="mb-3 font-medium">Detalles del producto</h3>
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
                <section className="border-t border-tinta/10 px-5 pt-6 pb-[max(32px,env(safe-area-inset-bottom,0px))] md:px-8">
                  <h3 className="mb-4 font-titulo text-2xl font-semibold">Más de {pasillo.nombre}</h3>
                  <ul className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
                    {relacionados.map((p) => (
                      <li key={p.id} className="w-36 shrink-0 snap-start md:w-auto">
                        <button
                          type="button"
                          onClick={() => abrir(p.id)}
                          className="group flex w-full cursor-pointer flex-col rounded-xl text-left transition-transform duration-150 active:scale-[0.98]"
                        >
                          <span className="flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-[radial-gradient(120%_90%_at_50%_20%,var(--color-papel),var(--color-crema))] p-3 transition-shadow duration-200 group-hover:shadow-flotante">
                            <Foto producto={p} className="h-full w-full" />
                          </span>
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
    </>
  );
}

/** La ficha del producto que se tocó (o ninguna). */
export default function FichaProducto({ tienda }: { tienda: DatosTienda }) {
  const { abierto } = useFicha();
  const producto = abierto ? tienda.productos.find((p) => p.id === abierto && p.visible) : undefined;
  return <AnimatePresence>{producto && <Panel key="ficha" producto={producto} tienda={tienda} />}</AnimatePresence>;
}
