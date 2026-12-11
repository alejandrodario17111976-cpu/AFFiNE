"use client";

import { useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Categoria, Negocio, Producto } from "@/lib/tipos";
import { formatearPrecio, urlMedio } from "@/lib/formato";
import { plano, sugerir, trozos } from "@/lib/sugerencias";
import { sonar } from "@/lib/sonidos";
import { IconoBuscar, IconoCerrar } from "./Iconos";

type Opcion =
  | { tipo: "producto"; producto: Producto; tramos: [number, number][] }
  | { tipo: "pasillo"; categoria: Categoria; tramos: [number, number][]; cuantos: number };

/**
 * Buscador con lista de sugerencias: mientras se escribe aparecen los productos que empiezan con esas
 * letras (o tienen una palabra que empieza así, o se parecen), con lo que coincide pintado en el rojo
 * de la marca. Se elige con el dedo, con el mouse o con las flechas y Enter.
 */
export default function Buscador({
  valor,
  cambiar,
  productos,
  categorias,
  negocio,
  elegirPasillo,
  alElegir,
}: {
  valor: string;
  cambiar: (v: string) => void;
  productos: Producto[];
  categorias: Categoria[];
  negocio: Negocio;
  elegirPasillo: (id: string) => void;
  /** Después de elegir una sugerencia (para llevar la vista a los resultados). */
  alElegir?: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const entrada = useRef<HTMLInputElement>(null);
  const id = useId();
  const porCategoria = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);

  const opciones = useMemo<Opcion[]>(() => {
    if (!valor.trim()) return [];
    const ps = sugerir(productos, valor, 7).map<Opcion>((s) => ({ tipo: "producto", producto: s.producto, tramos: s.tramos }));
    // Pasillos cuyo nombre empieza (o tiene una palabra que empieza) con lo escrito
    const q = plano(valor).trim();
    const pasillos: Opcion[] = [];
    if (q.length >= 2) {
      for (const c of categorias) {
        const n = plano(c.nombre);
        const i = n.startsWith(q) ? 0 : n.search(new RegExp(`\\b${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
        const cuantos = productos.filter((p) => p.categoria === c.id).length;
        if (i >= 0 && cuantos) pasillos.push({ tipo: "pasillo", categoria: c, tramos: [[i, i + q.length]], cuantos });
      }
    }
    return [...ps, ...pasillos.slice(0, 2)];
  }, [valor, productos, categorias]);

  const visible = abierto && valor.trim().length > 0;
  const idOpcion = (i: number) => `${id}-op-${i}`;

  function elegir(o: Opcion) {
    sonar("pestana");
    setAbierto(false);
    setActivo(-1);
    if (o.tipo === "producto") cambiar(o.producto.nombre);
    else {
      cambiar("");
      elegirPasillo(o.categoria.id);
    }
    entrada.current?.blur();
    alElegir?.();
  }

  function tecla(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!opciones.length) return;
      e.preventDefault();
      setAbierto(true);
      const n = opciones.length;
      setActivo((a) => (e.key === "ArrowDown" ? (a >= n - 1 ? 0 : a + 1) : a <= 0 ? n - 1 : a - 1));
    } else if (e.key === "Enter") {
      if (visible && activo >= 0 && activo < opciones.length) {
        e.preventDefault();
        elegir(opciones[activo]);
      } else {
        setAbierto(false);
      }
    } else if (e.key === "Escape") {
      if (visible) {
        e.preventDefault();
        setAbierto(false);
        setActivo(-1);
      } else if (valor) cambiar("");
    }
  }

  const unaLetra = plano(valor).trim().length === 1;

  return (
    <div className="relative md:w-80">
      <label className="flex h-10 items-center gap-2 rounded-[10px] border border-tinta/10 bg-papel px-4 focus-within:border-carmesi/45 focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--sb-destacado)_14%,transparent)]">
        <IconoBuscar className="shrink-0 text-base text-tinta-3" />
        <span className="sr-only">Buscar producto</span>
        <input
          ref={entrada}
          type="search"
          role="combobox"
          aria-expanded={visible}
          aria-controls={`${id}-lista`}
          aria-autocomplete="list"
          aria-activedescendant={visible && activo >= 0 && activo < opciones.length ? idOpcion(activo) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          value={valor}
          onChange={(e) => {
            cambiar(e.target.value);
            setAbierto(true);
            setActivo(-1);
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setAbierto(false)}
          onKeyDown={tecla}
          placeholder="Buscar, por ejemplo yerba o jabón"
          className="h-full w-full bg-transparent text-base outline-none placeholder:text-tinta-3 sm:text-sm"
        />
        {valor && (
          <button
            type="button"
            onClick={() => {
              cambiar("");
              entrada.current?.focus();
            }}
            aria-label="Borrar búsqueda"
            className="cursor-pointer p-1 text-tinta-3 hover:text-tinta"
          >
            <IconoCerrar />
          </button>
        )}
      </label>

      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="lista-sugerencias absolute inset-x-0 top-full z-40 mt-2 origin-top overflow-hidden rounded-[14px] border border-tinta/10 bg-papel md:right-0 md:left-auto md:w-[min(30rem,calc(100vw-4rem))]"
          >
            <p className="flex items-center gap-2 px-4 pt-4 pb-2 text-[11px] font-medium tracking-[0.08em] text-tinta-3 uppercase">
              <span className="size-1.5 rounded-full bg-carmesi" />
              {opciones.length === 0
                ? "Sin coincidencias"
                : unaLetra
                  ? `Productos que empiezan con «${valor.trim().toUpperCase()}»`
                  : "Sugerencias"}
            </p>
            {opciones.length === 0 ? (
              <p className="px-4 pb-4 text-sm text-tinta-2">
                No encontramos «{valor.trim()}». Probá con otra palabra o con la primera letra del producto.
              </p>
            ) : (
              <ul id={`${id}-lista`} role="listbox" aria-label="Sugerencias de búsqueda" data-lenis-prevent className="sin-cortina max-h-[min(60svh,28rem)] overflow-y-auto overscroll-contain px-2 pb-2">
                {opciones.map((o, i) => (
                  <li
                    key={o.tipo === "producto" ? `p-${o.producto.id}` : `c-${o.categoria.id}`}
                    id={idOpcion(i)}
                    role="option"
                    aria-selected={i === activo}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActivo(i)}
                    onClick={() => elegir(o)}
                    className="sugerencia relative flex cursor-pointer items-center gap-4 rounded-[10px] px-2 py-2"
                  >
                    {o.tipo === "producto" ? (
                      <>
                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-crema">
                          {o.producto.imagen ? (
                            // eslint-disable-next-line @next/next/no-img-element -- miniatura chica de la lista
                            <img src={urlMedio("imagenes", o.producto.imagen)} alt="" loading="lazy" decoding="async" className="size-full object-contain p-1" />
                          ) : (
                            <span className="size-4 rounded-full" style={{ background: o.producto.color }} />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] leading-snug text-tinta">
                            {trozos(o.producto.nombre, o.tramos).map((z, k) =>
                              z.marca ? (
                                <mark key={k} className="marca-busqueda">
                                  {z.t}
                                </mark>
                              ) : (
                                <span key={k}>{z.t}</span>
                              ),
                            )}
                          </span>
                          <span className="block truncate text-xs text-tinta-3">
                            {[o.producto.presentacion, porCategoria.get(o.producto.categoria)?.nombre].filter(Boolean).join(" · ")}
                            {!o.producto.disponible && " · Sin stock"}
                          </span>
                        </span>
                        <span className="shrink-0 text-sm text-tinta-2 tabular-nums">{formatearPrecio(o.producto.precio, negocio)}</span>
                      </>
                    ) : (
                      <>
                        <span className="grid size-11 shrink-0 place-items-center rounded-[8px] border border-carmesi/25 text-carmesi">
                          <IconoBuscar />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-tinta">
                            Pasillo{" "}
                            {trozos(o.categoria.nombre, o.tramos).map((z, k) =>
                              z.marca ? (
                                <mark key={k} className="marca-busqueda">
                                  {z.t}
                                </mark>
                              ) : (
                                <span key={k}>{z.t}</span>
                              ),
                            )}
                          </span>
                          <span className="block text-xs text-tinta-3">{o.cuantos} productos</span>
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
