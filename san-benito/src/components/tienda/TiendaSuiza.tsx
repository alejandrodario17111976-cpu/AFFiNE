"use client";

/*
 * Tienda en estilo suizo (minimal): fondo blanco, tinta casi negra, grises neutros y un solo color
 * de acento (el "destacado" de AGL). Grilla de 12 columnas, espacios de 8 en 8 px, una sola letra
 * (Instrument Sans) más la del ticket. Se elige en AGL → Colores y fuentes → Estilo de la página.
 * Usa los mismos datos, ticket, registro y pedidos que el estilo clásico.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Categoria, Producto, Tienda as DatosTienda } from "@/lib/tipos";
import { NOMBRES_PAGO } from "@/lib/tipos";
import { descuento, enlaceMapa, estaEnOferta, formatearPrecio, urlMedio } from "@/lib/formato";
import { coincide, plano } from "@/lib/sugerencias";
import { compararVentas, ordenarPorVentas } from "@/lib/ventas";
import { irA } from "@/lib/desplazamiento";
import { useCarrito } from "./carrito";
import { listaAvisos } from "./Avisos";
import { useTemporada } from "./Temporada";
import { useFicha } from "./ficha";
import Valoracion, { EnlaceOpinion, type EnvioValoracion } from "./Valoracion";
import InfografiaOpiniones from "./InfografiaOpiniones";
import EspecialDelDia from "./EspecialDelDia";
import { IconoBuscar, IconoCampana, IconoCerrar, IconoFlecha, IconoMas, IconoMenos, IconoTicket } from "./Iconos";
import { productosDeVitrina } from "@/lib/vitrinas";

/** El titular de la portada: el beneficio, en menos de 8 palabras. */
const TITULAR = "Armá tu pedido y retiralo listo.";
const POR_PAGINA = 24;
const CONTENEDOR = "mx-auto w-full max-w-[1920px] px-4 md:px-10 2xl:px-20";
const GRILLA = "grid grid-cols-4 gap-x-4 md:grid-cols-12 md:gap-x-6";

/* ---------- Botones (todos con estado al pasar el mouse y al apretar) ---------- */

const BOTON_BASE =
  "inline-flex cursor-pointer items-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,transform] duration-150 ease-sb select-none active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sz-acento disabled:cursor-default disabled:opacity-40";
const BOTON_PRINCIPAL = `${BOTON_BASE} justify-center h-14 px-8 text-[17px] bg-sz-acento text-white hover:bg-sz-acento-hondo active:bg-sz-acento-hondo`;
const BOTON_NEGRO = `${BOTON_BASE} justify-center h-10 px-4 text-sm bg-sz-tinta text-white hover:bg-[#2b2b2b] active:bg-black`;
const BOTON_LINEA = `${BOTON_BASE} justify-center h-12 px-6 text-[15px] border border-sz-tinta/20 bg-white text-sz-tinta hover:border-sz-tinta hover:bg-sz-superficie active:bg-sz-linea`;
const BOTON_LINEA_OSCURO = `${BOTON_BASE} justify-center h-12 px-6 text-[15px] border border-white/30 text-white hover:border-white hover:bg-white/10 active:bg-white/20`;

/* ---------- Aparición al hacer scroll ---------- */

function Revelar({ children, demora = 0, className = "" }: { children: ReactNode; demora?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visto, setVisto] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisto(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`revelar-sz ${visto ? "visto" : ""} ${className}`} style={{ transitionDelay: `${demora}ms` }}>
      {children}
    </div>
  );
}

/* ---------- Piezas chicas ---------- */

function Foto({ producto, className = "" }: { producto: Producto; className?: string }) {
  return producto.imagen ? (
    // eslint-disable-next-line @next/next/no-img-element -- fotos recortadas servidas desde /medios
    <img src={urlMedio("imagenes", producto.imagen)} alt="" loading="lazy" decoding="async" className={`object-contain ${className}`} />
  ) : (
    <span aria-hidden className="text-4xl font-semibold text-sz-gris/60">
      {producto.nombre.slice(0, 1)}
    </span>
  );
}

function Contador({ producto, oscuro = false }: { producto: Producto; oscuro?: boolean }) {
  const { agregar, quitar, cantidadDe } = useCarrito();
  const { abrir } = useFicha();
  const cantidad = cantidadDe(producto.id);
  const nombre = `${producto.nombre}${producto.presentacion ? ` ${producto.presentacion}` : ""}`;
  if ((producto.colores?.length ?? 0) > 0) {
    // Con colores para elegir, el color se elige en la ficha
    return (
      <button type="button" onClick={() => abrir(producto.id)} className={`${BOTON_NEGRO} w-full`} aria-label={`Elegir el color de ${nombre}`}>
        {cantidad > 0 ? `${cantidad} en el ticket · Más` : "Elegir color"}
      </button>
    );
  }
  if (cantidad === 0) {
    return (
      <button type="button" onClick={() => agregar(producto.id)} className={`${BOTON_NEGRO} w-full`} aria-label={`Agregar ${nombre} al ticket`}>
        <IconoMas className="text-base" /> Agregar
      </button>
    );
  }
  const paso = `${BOTON_BASE} justify-center size-10 rounded-lg ${oscuro ? "text-white hover:bg-white/10 active:bg-white/20" : "hover:bg-sz-superficie active:bg-sz-linea"}`;
  return (
    <div className={`flex h-10 w-full items-center justify-between rounded-lg border ${oscuro ? "border-white/30" : "border-sz-tinta"}`}>
      <button type="button" onClick={() => quitar(producto.id)} className={paso} aria-label={`Quitar una unidad de ${nombre}`}>
        <IconoMenos />
      </button>
      <span className="text-[15px] font-semibold tabular-nums" aria-live="polite">
        {cantidad}
      </span>
      <button type="button" onClick={() => agregar(producto.id)} className={paso} aria-label={`Sumar una unidad de ${nombre}`}>
        <IconoMas />
      </button>
    </div>
  );
}

/* ---------- Entrada a AGL (el panel del negocio) ---------- */

type Agl = { hrefAgl?: string; onAgl?: () => void };

function EnlaceAgl({ hrefAgl, onAgl, className }: Agl & { className: string }) {
  // En la tienda pública, AGL lleva a claude.ai (el único lugar donde guarda); si no, se abre acá
  if (hrefAgl)
    return (
      <a href={hrefAgl} className={className}>
        AGL
      </a>
    );
  if (onAgl)
    return (
      <button type="button" onClick={onAgl} className={`cursor-pointer ${className}`}>
        AGL
      </button>
    );
  return null;
}

/* ---------- Encabezado ---------- */

function Encabezado({ nombre, agl }: { nombre: string; agl: Agl }) {
  const { unidades, abrir } = useCarrito();
  const enlaces = [
    ["#productos", "Productos"],
    ["#almacen", "El almacén"],
    ["#contacto", "Contacto"],
  ];
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-sz-linea bg-white/90 pt-[env(safe-area-inset-top,0px)] backdrop-blur-md">
      <div className={`${CONTENEDOR} flex h-16 items-center justify-between gap-6`}>
        <a href="#inicio" className="min-w-0 truncate text-[20px] font-semibold tracking-[-0.02em]">
          {nombre}
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-8 md:flex">
          {enlaces.map(([href, texto]) => (
            <a key={href} href={href} className="text-[15px] text-sz-gris transition-colors duration-150 hover:text-sz-tinta active:text-sz-acento">
              {texto}
            </a>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
        <EnlaceAgl
          {...agl}
          className="inline-flex h-10 items-center rounded-lg px-2 text-xs font-medium tracking-[0.16em] text-sz-gris transition-colors duration-150 hover:bg-sz-superficie hover:text-sz-tinta active:bg-sz-linea"
        />
        <button type="button" onClick={abrir} className={`${BOTON_BASE} justify-center h-10 gap-2 border border-sz-tinta px-4 text-sm hover:bg-sz-tinta hover:text-white active:bg-black active:text-white`}>
          <IconoTicket className="text-base" />
          Ticket
          <span className="min-w-6 rounded-full bg-sz-acento px-2 py-0.5 text-xs font-semibold text-white tabular-nums">{unidades}</span>
        </button>
        </div>
      </div>
    </header>
  );
}

/* ---------- Portada: titular, un botón y la maqueta del pedido ---------- */

function Portada({ tienda, irAProductos }: { tienda: DatosTienda; irAProductos: () => void }) {
  const { negocio, textos, productos } = tienda;
  const temporada = useTemporada();
  const conFoto = productos.filter((p) => p.visible && p.disponible && p.imagen);
  const estrella = conFoto.find((p) => p.destacado) ?? conFoto[0];
  const lineas = [estrella, ...conFoto.filter((p) => p.destacado && p !== estrella)].filter(Boolean).slice(0, 3) as Producto[];
  const f = (v: number) => formatearPrecio(v, negocio);
  const sucursales = negocio.sucursales.map((s) => s.nombre || s.direccion).filter(Boolean);

  return (
    <section id="inicio" className="pt-[calc(64px+env(safe-area-inset-top,0px))]">
      <div className={`${CONTENEDOR} ${GRILLA} gap-y-10 pt-10 pb-16 md:pt-16 md:pb-24 2xl:pt-24 2xl:pb-32`}>
        <div className="col-span-4 flex flex-col justify-center md:col-span-6 2xl:col-span-5">
          <Revelar>
            <h1 className="text-[44px] leading-[0.98] font-semibold tracking-[-0.035em] text-balance md:text-[clamp(3.5rem,5.4vw,7rem)]">
              {TITULAR}
            </h1>
          </Revelar>
          <Revelar demora={80}>
            <p className="mt-6 max-w-[36ch] text-lg leading-relaxed text-sz-gris md:mt-8 md:text-xl">{textos.portadaTexto}</p>
          </Revelar>
          <Revelar demora={160}>
            <button type="button" onClick={irAProductos} className={`${BOTON_PRINCIPAL} mt-8 md:mt-10`}>
              Armar mi pedido <IconoFlecha />
            </button>
          </Revelar>
          <Revelar demora={240}>
            <dl className="mt-10 grid max-w-[40rem] grid-cols-2 gap-6 border-t border-sz-linea pt-6 text-sm md:mt-16">
              {sucursales.length > 0 && (
                <div>
                  <dt className="text-sz-gris">Retirás en</dt>
                  <dd className="mt-2 font-medium">{sucursales.join(" · ")}</dd>
                </div>
              )}
              {negocio.horarios && (
                <div>
                  <dt className="text-sz-gris">Horario</dt>
                  <dd className="mt-2 font-medium whitespace-pre-line">{negocio.horarios}</dd>
                </div>
              )}
              {temporada && (
                <div className="col-span-2 text-sz-gris">
                  <span className="mr-2 inline-block size-2 rounded-full bg-sz-acento align-middle" aria-hidden />
                  {temporada.saludo}
                </div>
              )}
            </dl>
          </Revelar>
        </div>

        {estrella && (
          <Revelar demora={120} className="col-span-4 md:col-span-6 2xl:col-span-6 2xl:col-start-7">
            <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-sz-superficie md:aspect-[5/6] 2xl:aspect-[16/15]">
              {/* El producto, como en una vidriera */}
              <div className="absolute inset-x-0 top-0 bottom-[30%] flex items-center justify-center p-10 md:bottom-[24%]">
                <Foto producto={estrella} className="h-full w-full drop-shadow-[0_24px_32px_rgba(0,0,0,0.16)]" />
              </div>
              <div className="absolute top-6 right-6 rounded-lg bg-white px-4 py-2 text-right">
                <p className="max-w-[18ch] truncate text-sm text-sz-gris">{estrella.nombre}</p>
                <p className="text-2xl font-semibold tabular-nums">{f(estrella.precio)}</p>
              </div>
              {/* El ticket del pedido, listo para retirar */}
              <div
                className="absolute bottom-6 left-6 w-[min(320px,calc(100%-48px))] rounded-lg bg-white p-6 text-[12px] leading-relaxed uppercase shadow-[0_16px_40px_-16px_rgba(0,0,0,0.3)]"
                style={{ fontFamily: '"Courier Prime", "Courier New", monospace' }}
                aria-hidden
              >
                <p className="text-center text-[14px] font-bold tracking-[0.16em]">{negocio.nombre}</p>
                <div className="my-2 border-t border-dashed border-sz-tinta/40" />
                {lineas.map((p) => (
                  <div key={p.id} className="flex items-baseline gap-2">
                    <span className="min-w-0 truncate">1 x {p.nombre}</span>
                    <span className="flex-1 border-b border-dotted border-sz-tinta/30" />
                    <span className="tabular-nums">{f(p.precio)}</span>
                  </div>
                ))}
                <div className="my-2 border-t border-dashed border-sz-tinta/40" />
                <div className="flex items-baseline justify-between text-[14px] font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">{f(lineas.reduce((s, p) => s + p.precio, 0))}</span>
                </div>
                <p className="mt-2 flex items-center gap-2 font-bold text-sz-acento">
                  <span className="size-2 rounded-full bg-sz-acento" /> Listo para retirar
                </p>
              </div>
            </div>
          </Revelar>
        )}
      </div>
    </section>
  );
}

/* ---------- Bento: el almacén de un vistazo ---------- */

function Bento({
  tienda,
  conteo,
  verPasillo,
  envioValoraciones,
}: {
  tienda: DatosTienda;
  conteo: Map<string, number>;
  verPasillo: (id: string) => void;
  envioValoraciones: EnvioValoracion;
}) {
  const { negocio, productos, categorias, textos } = tienda;
  const f = (v: number) => formatearPrecio(v, negocio);
  const visibles = productos.filter((p) => p.visible && p.disponible);
  const ofertas = productosDeVitrina("ofertas", visibles);
  const conPromo = visibles.find((p) => p.promos.some((x) => x.precio < x.cantidad * p.precio));
  const avisos = listaAvisos(negocio.avisos);
  const pagos = negocio.pagos ?? [];
  const { abrir } = useFicha();
  const tile = "rounded-lg p-6 md:p-8";

  return (
    <section id="almacen" className="border-t border-sz-linea py-16 md:py-24 2xl:py-32">
      <div className={CONTENEDOR}>
        <Revelar>
          <h2 className="max-w-[18ch] text-[32px] leading-[1.05] font-semibold tracking-[-0.03em] md:text-[clamp(2.5rem,3.6vw,4.5rem)]">
            Todo el almacén, a mano.
          </h2>
        </Revelar>
        <div className={`${GRILLA} mt-10 gap-y-4 md:mt-16 md:gap-y-6`}>
          {/* Ofertas: el cuadro grande */}
          {ofertas.length > 0 && (
            <Revelar className="col-span-4 md:col-span-7 md:row-span-2">
              <article className={`${tile} flex h-full flex-col bg-sz-tinta text-white`}>
                <div className="flex items-center justify-between gap-4">
                  <h3 className="text-2xl font-semibold tracking-[-0.02em] md:text-3xl">{textos.ofertasTitulo}</h3>
                  <span className="rounded-full bg-sz-acento px-4 py-1 text-sm font-medium">{ofertas.length} en oferta</span>
                </div>
                <div className="mt-6 grid flex-1 grid-cols-2 gap-4 md:mt-8 md:grid-cols-3 md:gap-6">
                  {ofertas.slice(0, 3).map((p, i) => (
                    <div key={p.id} className={`flex flex-col ${i === 2 ? "hidden md:flex" : ""}`}>
                      <button
                        type="button"
                        onClick={() => abrir(p.id)}
                        aria-label={`Ver ${p.nombre}`}
                        className="flex aspect-square cursor-pointer items-center justify-center rounded-lg bg-white p-4 transition-[background-color,scale] duration-150 hover:bg-[#f2f2f0] active:scale-[0.98]"
                      >
                        <Foto producto={p} className="h-full w-full" />
                      </button>
                      <p className="mt-4 line-clamp-2 text-[15px] leading-snug">{p.nombre}</p>
                      <p className="mt-2 text-xl font-semibold tabular-nums">
                        {f(p.precio)}
                        {descuento(p) > 0 && <span className="ml-2 text-sm font-medium text-[#ff8a9a]">−{descuento(p)}%</span>}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-8">
                  <button type="button" onClick={() => verPasillo("ofertas")} className={BOTON_LINEA_OSCURO}>
                    Ver todas las ofertas <IconoFlecha />
                  </button>
                </div>
              </article>
            </Revelar>
          )}

          {/* Precios por cantidad, con un ejemplo real */}
          {conPromo && (
            <Revelar demora={80} className="col-span-4 md:col-span-5">
              <article className={`${tile} h-full bg-sz-superficie`}>
                <h3 className="text-xl font-semibold tracking-[-0.02em]">Precios por cantidad</h3>
                <p className="mt-2 text-sz-gris">El ticket los aplica solo.</p>
                <div className="mt-6 flex items-center gap-6">
                  <div className="flex size-24 shrink-0 items-center justify-center rounded-lg bg-white p-2">
                    <Foto producto={conPromo} className="h-full w-full" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium">{conPromo.nombre}</p>
                    <ul className="mt-2 flex flex-col gap-2 text-sm">
                      <li className="tabular-nums">1 por {f(conPromo.precio)}</li>
                      {conPromo.promos
                        .filter((x) => x.precio < x.cantidad * conPromo.precio)
                        .slice(0, 2)
                        .map((x) => (
                          <li key={x.cantidad} className="font-semibold text-sz-acento tabular-nums">
                            Llevando {x.cantidad}: {f(x.precio)}
                          </li>
                        ))}
                    </ul>
                  </div>
                </div>
              </article>
            </Revelar>
          )}

          {/* Avisos del negocio (o el horario, si no hay avisos) */}
          <Revelar demora={160} className="col-span-4 md:col-span-5">
            <article className={`${tile} h-full border border-sz-linea`}>
              <h3 className="flex items-center gap-2 text-xl font-semibold tracking-[-0.02em]">
                <IconoCampana className="text-sz-acento" /> {avisos.length ? "Avisos" : "Horario"}
              </h3>
              {avisos.length ? (
                <ul className="mt-4 flex flex-col gap-2 leading-relaxed">
                  {avisos.map((a, i) => (
                    <li key={`${i}${a}`} className="[overflow-wrap:anywhere]">
                      {a}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 leading-relaxed whitespace-pre-line">{negocio.horarios}</p>
              )}
            </article>
          </Revelar>

          {/* Pasillos */}
          <Revelar className="col-span-4 md:col-span-7">
            <article className={`${tile} h-full bg-sz-superficie`}>
              <h3 className="text-xl font-semibold tracking-[-0.02em]">{textos.pasillosTitulo}</h3>
              <ul className="mt-6 grid grid-cols-2 gap-2 xl:grid-cols-3">
                {categorias
                  .filter((c) => (conteo.get(c.id) ?? 0) > 0)
                  .map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => verPasillo(c.id)}
                        className={`${BOTON_BASE} h-auto min-h-12 w-full justify-between rounded-lg bg-white px-4 py-2 text-left text-[15px] hover:bg-sz-tinta hover:text-white active:bg-black active:text-white`}
                      >
                        <span className="min-w-0">{c.nombre}</span>
                        <span className="shrink-0 text-sm opacity-60 tabular-nums">{conteo.get(c.id)}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </article>
          </Revelar>

          {/* Cómo comprar: la secuencia sí importa */}
          {textos.pasos.length > 0 && (
            <Revelar demora={80} className="col-span-4 md:col-span-5">
              <article className={`${tile} h-full border border-sz-linea`}>
                <h3 className="text-xl font-semibold tracking-[-0.02em]">{textos.comoComprarTitulo}</h3>
                <ol className="mt-6 flex flex-col gap-6">
                  {textos.pasos.map((p, i) => (
                    <li key={p.titulo} className="grid grid-cols-[40px_1fr] gap-4">
                      <span className="grid size-10 place-items-center rounded-full bg-sz-tinta text-sm font-semibold text-white tabular-nums">{i + 1}</span>
                      <div>
                        <p className="font-medium">{p.titulo}</p>
                        <p className="mt-1 text-sm leading-relaxed text-sz-gris">{p.texto}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </article>
            </Revelar>
          )}

          {/* Sucursales */}
          {negocio.sucursales.length > 0 && (
            <Revelar className="col-span-4 md:col-span-6">
              <article className={`${tile} h-full border border-sz-linea`}>
                <h3 className="text-xl font-semibold tracking-[-0.02em]">Dónde retirás</h3>
                <ul className="mt-6 grid gap-6 sm:grid-cols-2">
                  {negocio.sucursales.map((s) => (
                    <li key={`${s.nombre}${s.direccion}`}>
                      <a
                        href={enlaceMapa(s.direccion, s.nombre, negocio.provincia)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block rounded-lg transition-colors duration-150"
                      >
                        <span className="block text-lg font-medium whitespace-pre-line underline decoration-sz-tinta/20 underline-offset-4 transition-colors group-hover:decoration-sz-acento group-active:text-sz-acento">
                          {s.direccion}
                        </span>
                        {s.nombre && <span className="mt-1 block text-sm text-sz-gris">{s.nombre}</span>}
                      </a>
                    </li>
                  ))}
                </ul>
                {negocio.horarios && <p className="mt-6 border-t border-sz-linea pt-4 text-sm whitespace-pre-line text-sz-gris">{negocio.horarios}</p>}
                <EnlaceOpinion tono="claro" />
              </article>
            </Revelar>
          )}

          {/* Medios de pago */}
          {pagos.length > 0 && (
            <Revelar demora={80} className="col-span-4 md:col-span-6">
              <article className={`${tile} h-full bg-sz-superficie`}>
                <h3 className="text-xl font-semibold tracking-[-0.02em]">Medios de pago</h3>
                <ul className="mt-6 flex flex-wrap gap-2">
                  {pagos.map((m) => (
                    <li key={m} className="rounded-full bg-white px-4 py-2 text-[15px]">
                      {NOMBRES_PAGO[m]}
                    </li>
                  ))}
                </ul>
                {pagos.includes("usd") && negocio.cotizacionUsd > 0 && (
                  <p className="mt-4 text-sm text-sz-gris tabular-nums">1 US$ = {f(negocio.cotizacionUsd)}</p>
                )}
                {negocio.aliasPago && (pagos.includes("transferencia") || pagos.includes("mercadopago")) && (
                  <p className="mt-2 text-sm text-sz-gris [overflow-wrap:anywhere]">
                    Alias: <span className="font-medium text-sz-tinta select-all">{negocio.aliasPago}</span>
                  </p>
                )}
              </article>
            </Revelar>
          )}

          {/* Tu opinión: a lo ancho */}
          <Revelar className="col-span-4 md:col-span-12">
            <section id="opinion" aria-label="Tu opinión" className="scroll-mt-24">
              <Valoracion negocio={negocio} envio={envioValoraciones} tono="claro" />
            </section>
          </Revelar>
          {envioValoraciones === "netlify" && (
            <div className="col-span-4 md:col-span-12">
              <InfografiaOpiniones tono="claro" con3D={false} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- Catálogo ---------- */

function TarjetaSuiza({ producto }: { producto: Producto }) {
  const { negocio } = useCarrito();
  const { abrir } = useFicha();
  const f = (v: number) => formatearPrecio(v, negocio);
  const off = descuento(producto);
  const promo = producto.promos.find((x) => x.precio < x.cantidad * producto.precio);
  return (
    <article className="flex h-full flex-col">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={() => abrir(producto.id)}
        className="relative flex aspect-square cursor-pointer items-center justify-center rounded-lg bg-sz-superficie p-6 transition-colors duration-150 hover:bg-sz-linea active:bg-[#d6d6d6]"
      >
        <Foto producto={producto} className="h-full w-full" />
        {(off > 0 || estaEnOferta(producto)) && (
          <span className="absolute top-2 left-2 rounded-full bg-sz-acento px-2 py-0.5 text-xs font-semibold text-white">
            {off > 0 ? `−${off}%` : "Oferta"}
          </span>
        )}
        {producto.fotoIlustrativa && <span className="absolute right-2 bottom-2 text-[11px] text-sz-gris">Imagen ilustrativa</span>}
      </button>
      <h3 className="mt-4 line-clamp-2 text-[15px] leading-snug font-medium [overflow-wrap:anywhere]">
        <button type="button" onClick={() => abrir(producto.id)} className="cursor-pointer text-left decoration-sz-tinta/30 underline-offset-4 hover:underline active:text-sz-acento">
          {producto.nombre}
        </button>
      </h3>
      {producto.presentacion && <p className="mt-1 text-sm text-sz-gris">{producto.presentacion}</p>}
      <div className="mt-2 flex flex-wrap items-baseline gap-x-2">
        <span className="text-lg font-semibold tabular-nums">{f(producto.precio)}</span>
        {off > 0 && producto.precioAnterior && <span className="text-sm text-sz-gris line-through tabular-nums">{f(producto.precioAnterior)}</span>}
      </div>
      {promo && (
        <p className="mt-1 text-sm font-medium text-sz-acento tabular-nums">
          {promo.cantidad} por {f(promo.precio)}
        </p>
      )}
      <div className="mt-auto pt-4">
        <Contador producto={producto} />
      </div>
    </article>
  );
}

function Catalogo({
  tienda,
  filtro,
  setFiltro,
  conteo,
}: {
  tienda: DatosTienda;
  filtro: string;
  setFiltro: (f: string) => void;
  conteo: Map<string, number>;
}) {
  const { productos, categorias, textos } = tienda;
  const [busqueda, setBusqueda] = useState("");
  const [cantidad, setCantidad] = useState(POR_PAGINA);
  const visibles = useMemo(() => productos.filter((p) => p.visible), [productos]);
  const hayOfertas = visibles.some((p) => p.disponible && estaEnOferta(p));

  const lista = useMemo(() => {
    const q = plano(busqueda);
    let base = visibles.filter((p) => (filtro === "todas" ? true : filtro === "ofertas" ? estaEnOferta(p) : p.categoria === filtro));
    if (q) {
      base = base
        .map((p) => ({ p, c: coincide(`${p.nombre} ${p.presentacion}`, q) }))
        .filter((x) => x.c)
        .sort((a, b) => (b.c?.puntaje ?? 0) - (a.c?.puntaje ?? 0) || compararVentas(a.p, b.p))
        .map((x) => x.p);
    } else {
      // Sin buscar: lo más vendido primero (lista de AGL y pedidos)
      base = ordenarPorVentas(base, (p) => p);
    }
    // Primero lo que hay; lo agotado al final
    return [...base.filter((p) => p.disponible), ...base.filter((p) => !p.disponible)];
  }, [visibles, filtro, busqueda]);

  const opciones: { id: string; nombre: string; n: number }[] = [
    { id: "todas", nombre: "Todo", n: visibles.length },
    ...(hayOfertas ? [{ id: "ofertas", nombre: textos.ofertasTitulo, n: visibles.filter(estaEnOferta).length }] : []),
    ...categorias.filter((c: Categoria) => (conteo.get(c.id) ?? 0) > 0).map((c) => ({ id: c.id, nombre: c.nombre, n: conteo.get(c.id) ?? 0 })),
  ];

  return (
    <section id="productos" className="border-t border-sz-linea py-16 md:py-24 2xl:py-32">
      <div className={CONTENEDOR}>
        <div className={`${GRILLA} items-end gap-y-6`}>
          <Revelar className="col-span-4 md:col-span-6">
            <h2 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.03em] md:text-[clamp(2.5rem,3.6vw,4.5rem)]">
              {textos.productosTitulo}
            </h2>
            <p className="mt-2 text-sz-gris tabular-nums">{lista.length} productos</p>
          </Revelar>
          <Revelar demora={80} className="col-span-4 md:col-span-5 md:col-start-8 2xl:col-span-4 2xl:col-start-9">
            <label className="flex h-12 items-center gap-2 rounded-lg border border-sz-tinta/20 bg-white px-4 transition-colors focus-within:border-sz-tinta hover:border-sz-tinta/40">
              <IconoBuscar className="shrink-0 text-sz-gris" />
              <input
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setCantidad(POR_PAGINA);
                }}
                placeholder="Buscar, por ejemplo yerba o jabón"
                aria-label="Buscar productos"
                enterKeyHint="search"
                className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-sz-gris md:text-[15px]"
              />
              {busqueda && (
                <button type="button" onClick={() => setBusqueda("")} aria-label="Borrar la búsqueda" className={`${BOTON_BASE} justify-center size-8 rounded-full hover:bg-sz-superficie active:bg-sz-linea`}>
                  <IconoCerrar />
                </button>
              )}
            </label>
          </Revelar>
        </div>

        {/* Filtros: Todo, Ofertas y cada pasillo */}
        <div className="-mx-4 mt-8 overflow-x-auto px-4 md:mx-0 md:px-0" role="toolbar" aria-label="Pasillos">
          <div className="flex w-max gap-2 md:w-auto md:flex-wrap">
            {opciones.map((o) => (
              <button
                key={o.id}
                type="button"
                aria-pressed={filtro === o.id}
                onClick={() => {
                  setFiltro(o.id);
                  setCantidad(POR_PAGINA);
                }}
                className={`${BOTON_BASE} justify-center h-10 shrink-0 rounded-full px-4 text-sm ${
                  filtro === o.id ? "bg-sz-tinta text-white hover:bg-[#2b2b2b] active:bg-black" : "bg-sz-superficie text-sz-tinta hover:bg-sz-linea active:bg-[#d6d6d6]"
                }`}
              >
                {o.nombre} <span className="tabular-nums opacity-60">{o.n}</span>
              </button>
            ))}
          </div>
        </div>

        {lista.length === 0 ? (
          <div className="mt-10 rounded-lg border border-dashed border-sz-tinta/20 p-10 text-center">
            <p className="text-lg">No encontramos “{busqueda}”.</p>
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setFiltro("todas");
              }}
              className={`${BOTON_LINEA} mt-6`}
            >
              Ver todos los productos
            </button>
          </div>
        ) : (
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-12 md:gap-x-6 md:gap-y-12">
            {lista.slice(0, cantidad).map((p) => (
              <li key={p.id} className="md:col-span-4 lg:col-span-3 2xl:col-span-2">
                <TarjetaSuiza producto={p} />
              </li>
            ))}
          </ul>
        )}
        {lista.length > cantidad && (
          <div className="mt-12 flex justify-center">
            <button type="button" onClick={() => setCantidad((c) => c + POR_PAGINA)} className={BOTON_LINEA}>
              Mostrar más <span className="text-sz-gris tabular-nums">({lista.length - cantidad})</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- Pie ---------- */

function Pie({ tienda, agl }: { tienda: DatosTienda; agl: Agl }) {
  const { negocio } = tienda;
  const enlace = "underline decoration-sz-tinta/20 underline-offset-4 transition-colors hover:decoration-sz-acento active:text-sz-acento";
  const claseAgl = "tracking-[0.16em] text-sz-gris transition-colors hover:text-sz-tinta active:text-sz-acento";
  return (
    <footer id="contacto" className="border-t border-sz-linea py-16 md:py-24">
      <div className={`${CONTENEDOR} ${GRILLA} gap-y-10`}>
        <div className="col-span-4 md:col-span-5">
          <p className="text-[40px] leading-none font-semibold tracking-[-0.035em] md:text-[clamp(3rem,4.4vw,5.5rem)]">{negocio.nombre}</p>
          <p className="mt-4 text-lg whitespace-pre-line text-sz-gris">{negocio.eslogan}</p>
        </div>
        <div className="col-span-4 md:col-span-3 md:col-start-7">
          <h3 className="text-sm text-sz-gris">Sucursales</h3>
          <ul className="mt-4 flex flex-col gap-4">
            {negocio.sucursales.map((s) => (
              <li key={`${s.nombre}${s.direccion}`}>
                <a href={enlaceMapa(s.direccion, s.nombre, negocio.provincia)} target="_blank" rel="noopener noreferrer" className={`whitespace-pre-line ${enlace}`}>
                  {s.direccion}
                </a>
                {s.nombre && <span className="block text-sm text-sz-gris">{s.nombre}</span>}
              </li>
            ))}
          </ul>
        </div>
        <div className="col-span-4 md:col-span-3">
          <h3 className="text-sm text-sz-gris">Contacto</h3>
          <ul className="mt-4 flex flex-col gap-2">
            {negocio.telefono && (
              <li>
                <a href={`tel:${negocio.telefono.replace(/[^\d+]/g, "")}`} className={`tabular-nums ${enlace}`}>
                  {negocio.telefono}
                </a>
              </li>
            )}
            {negocio.whatsapp && (
              <li>
                <a href={`https://wa.me/${negocio.whatsapp}`} target="_blank" rel="noopener noreferrer" className={`tabular-nums ${enlace}`}>
                  WhatsApp +{negocio.whatsapp}
                </a>
              </li>
            )}
            {negocio.email && (
              <li>
                <a href={`mailto:${negocio.email}`} className={`[overflow-wrap:anywhere] ${enlace}`}>
                  {negocio.email}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className={`${CONTENEDOR} mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-sz-linea pt-6 text-sm text-sz-gris`}>
        <span>© {negocio.nombre}</span>
        <EnlaceAgl {...agl} className={claseAgl} />
      </div>
    </footer>
  );
}

/* ---------- La tienda ---------- */

export default function TiendaSuiza({
  tienda,
  especiales = [],
  hrefAgl,
  onAgl,
  envioValoraciones = "whatsapp",
}: { tienda: DatosTienda; especiales?: Categoria[]; envioValoraciones?: EnvioValoracion } & Agl) {
  const [filtro, setFiltro] = useState("todas");
  const conteo = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of tienda.productos) if (p.visible) m.set(p.categoria, (m.get(p.categoria) ?? 0) + 1);
    return m;
  }, [tienda.productos]);
  const irAProductos = () => irA(document.getElementById("productos"));
  const verPasillo = (id: string) => {
    setFiltro(id);
    irAProductos();
  };
  return (
    <>
      <a
        href="#productos"
        className="sr-only z-[70] rounded-lg bg-sz-acento p-4 font-medium text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Ir a los productos
      </a>
      <Encabezado nombre={tienda.negocio.nombre} agl={{ hrefAgl, onAgl }} />
      <main>
        <Portada tienda={tienda} irAProductos={irAProductos} />
        {especiales.length > 0 && <EspecialDelDia tienda={tienda} categorias={especiales} />}
        <Bento tienda={tienda} conteo={conteo} verPasillo={verPasillo} envioValoraciones={envioValoraciones} />
        <Catalogo tienda={tienda} filtro={filtro} setFiltro={setFiltro} conteo={conteo} />
      </main>
      <Pie tienda={tienda} agl={{ hrefAgl, onAgl }} />
    </>
  );
}
