"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import type { Tienda } from "@/lib/tipos";
import { sonar } from "@/lib/sonidos";
import TarjetaProducto, { FilaProducto } from "./TarjetaProducto";
import Buscador from "./Buscador";
import { coincide, plano } from "@/lib/sugerencias";
import { compararVentas } from "@/lib/ventas";
import Vidrio from "./Vidrio";
import { BordeDibujo, TextoRueda } from "./Rueda";
import TiraConFlechas from "./TiraConFlechas";
import { irA } from "@/lib/desplazamiento";
import { AdornoTitulo } from "./Temporada";
import { CURVA_ENTRADA, ESCALONADO, PRESION } from "@/lib/movimiento";

const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** De a cuántos productos se muestran: el resto aparece con "Ver más". */
const POR_TANDA = 16;

type Vista = "tarjetas" | "lista";

export default function Gondola({
  tienda,
  filtro,
  setFiltro,
}: {
  tienda: Tienda;
  filtro: string;
  setFiltro: (id: string) => void;
}) {
  const { productos, categorias, textos } = tienda;
  const [busqueda, setBusqueda] = useState("");
  const [vista, setVista] = useState<Vista>("tarjetas");
  const reducir = useShouldReduceMotion();
  const resorte = useTempoTransition(spring.pop);
  const porCategoria = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);
  const cuenta = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of productos) m.set(p.categoria, (m.get(p.categoria) ?? 0) + 1);
    return m;
  }, [productos]);
  const conProductos = categorias.filter((c) => cuenta.has(c.id));

  // La grilla usa el mismo criterio que las sugerencias: palabras que empiezan con lo escrito (con una
  // letra, la inicial del producto), parecidos con un error de tipeo, y lo que mejor coincide primero
  const filtrados = useMemo(() => {
    const q = plano(busqueda).trim();
    const palabras = q.split(/\s+/).filter(Boolean);
    const puntaje = new Map<string, number>();
    const lista = productos
      .filter((p) => filtro === "todas" || p.categoria === filtro)
      .filter((p) => {
        if (!palabras.length) return true;
        const c = coincide(p.nombre, q);
        if (c) {
          puntaje.set(p.id, c.puntaje);
          return true;
        }
        if (q.length < 2) return false;
        // También por presentación, descripción o pasillo (comienzo de palabra)
        const resto = sinAcentos(`${p.presentacion} ${p.descripcion} ${porCategoria.get(p.categoria)?.nombre ?? ""}`).split(/[^a-z0-9]+/);
        const ok = palabras.every((w) => resto.some((t) => t.startsWith(w)) || sinAcentos(p.nombre).includes(w));
        if (ok) puntaje.set(p.id, 10);
        return ok;
      });
    // Si hay coincidencias directas, no se muestran los parecidos (un error de tipeo solo se perdona si no hay otra cosa)
    const hayDirectas = lista.some((p) => (puntaje.get(p.id) ?? 0) >= 50);
    const final = hayDirectas ? lista.filter((p) => (puntaje.get(p.id) ?? 0) >= 50 || (puntaje.get(p.id) ?? 0) === 10) : lista;
    // Después: con stock antes que sin stock, y lo más vendido primero (lista de AGL y pedidos)
    return final.sort(
      (a, b) =>
        (puntaje.get(b.id) ?? 0) - (puntaje.get(a.id) ?? 0) || Number(b.disponible) - Number(a.disponible) || compararVentas(a, b),
    );
  }, [productos, filtro, busqueda, porCategoria]);

  // Cuántos se ven: vuelve a la primera tanda cuando cambia el pasillo o la búsqueda
  const clave = `${filtro}|${busqueda}`;
  const [tanda, setTanda] = useState({ clave, tope: POR_TANDA });
  const tope = tanda.clave === clave ? tanda.tope : POR_TANDA;
  const visibles = filtrados.slice(0, tope);
  const restantes = filtrados.length - visibles.length;

  const pestañas = [{ id: "todas", nombre: "Todos" }, ...conProductos];

  return (
    <section id="productos" className="papel relative bg-marfil">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 md:px-8 md:pt-28">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <div className="flex items-start gap-4">
              <h2 className="titulo-seccion font-titulo text-[clamp(2.75rem,6vw,5rem)] leading-[1] tracking-[-0.02em] text-tinta">
                {textos.productosTitulo}
              </h2>
              <AdornoTitulo />
            </div>
            {textos.productosTexto && (
              <p className="mt-4 max-w-[36rem] text-lg leading-relaxed text-tinta-2">{textos.productosTexto}</p>
            )}
          </div>
          <div className="flex items-center gap-4">
            <p className="text-sm text-tinta-3 tabular-nums" aria-live="polite">
              {filtrados.length === productos.length
                ? `${productos.length} productos`
                : `${filtrados.length} de ${productos.length} productos`}
            </p>
            <div className="vb vb-claro flex rounded-[12px] border border-tinta/10 bg-papel p-1" role="group" aria-label="Cómo ver los productos">
              {(["tarjetas", "lista"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={vista === v}
                  onClick={() => {
                    if (v !== vista) sonar("vista");
                    setVista(v);
                  }}
                  className={`relative h-8 cursor-pointer rounded-[8px] px-4 text-sm transition-colors duration-150 ease-sb ${
                    vista === v ? "tono-fijo text-marfil" : "text-tinta-2 hover:text-tinta"
                  }`}
                >
                  {vista === v && (
                    <motion.span
                      layoutId="vista-activa"
                      className="boton-lapis absolute inset-0 rounded-[8px] bg-lapis-hondo"
                      transition={reducir ? { duration: 0 } : resorte}
                    />
                  )}
                  <span className="relative">{v === "tarjetas" ? "Tarjetas" : "Lista"}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Vidrio claro radio={0} escala={-50} borde={0.4} className="sticky top-[var(--alto-encabezado)] z-30 mt-8 border-y border-tinta/8 [--vidrio-opacidad:72%]">
        <div className="relative z-[1] mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2 md:flex-row md:items-center md:gap-6 md:px-8">
          <TiraConFlechas
            className="flex-1"
            claseTira="-mx-1 flex"
            role="tablist"
            aria-label="Pasillos"
            alMoverConTeclado={(boton) => boton.click()}
          >
            {pestañas.map((c) => {
              const activo = filtro === c.id;
              const n = c.id === "todas" ? productos.length : (cuenta.get(c.id) ?? 0);
              return (
                <button
                  key={c.id}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  tabIndex={activo ? 0 : -1}
                  onClick={() => {
                    if (!activo) sonar("pestana");
                    setFiltro(c.id);
                  }}
                  className={`rueda con-borde relative shrink-0 cursor-pointer px-4 py-4 text-sm transition-colors duration-150 ease-sb [--borde-dibujo:var(--color-oro)] ${
                    activo ? "text-tinta" : "text-tinta-3 hover:text-tinta"
                  }`}
                >
                  <BordeDibujo radio={8} separacion={4} />
                  <TextoRueda>{c.nombre}</TextoRueda>
                  <span className="ml-2 text-xs text-tinta-3 tabular-nums">{n}</span>
                  {activo && (
                    <motion.span
                      layoutId="pestaña-activa"
                      className="absolute inset-x-4 -bottom-px h-0.5 rounded-full bg-oro"
                      transition={reducir ? { duration: 0 } : resorte}
                    />
                  )}
                </button>
              );
            })}
          </TiraConFlechas>
          <Buscador
            valor={busqueda}
            cambiar={setBusqueda}
            productos={productos}
            categorias={categorias}
            negocio={tienda.negocio}
            elegirPasillo={setFiltro}
            alElegir={() => {
              // Si los resultados quedaron arriba (se estaba más abajo en la lista), se vuelve a ellos
              const grilla = document.getElementById("grilla-productos");
              if (grilla && grilla.getBoundingClientRect().top < 0) requestAnimationFrame(() => irA(grilla));
            }}
          />
        </div>
      </Vidrio>

      <div id="grilla-productos" className="mx-auto max-w-[1440px] scroll-mt-32 px-4 pt-8 pb-24 md:px-8 md:pb-32">
        {vista === "tarjetas" ? (
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {visibles.map((p, i) => (
                <motion.li
                  layout="position"
                  key={p.id}
                  // Cada tarjeta sube al entrar en pantalla, en cascada por columna
                  initial={reducir ? false : { opacity: 0, y: 28, rotateX: 7, transformPerspective: 900 }}
                  whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
                  viewport={{ once: true, margin: "0px 0px -6% 0px" }}
                  exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                  transition={{ duration: 0.5, ease: CURVA_ENTRADA, delay: (i % 4) * ESCALONADO }}
                >
                  <TarjetaProducto producto={p} categoria={porCategoria.get(p.categoria)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <ul className="grid gap-2 lg:grid-cols-2 lg:gap-4">
            {visibles.map((p, i) => (
              <motion.li
                key={p.id}
                initial={reducir ? false : { opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, ease: CURVA_ENTRADA, delay: (i % 8) * ESCALONADO }}
              >
                <FilaProducto producto={p} />
              </motion.li>
            ))}
          </ul>
        )}

        {restantes > 0 && (
          <div className="mt-10 flex flex-col items-center gap-2">
            <motion.button
              type="button"
              onClick={() => {
                sonar("mas");
                setTanda({ clave, tope: tope + POR_TANDA });
              }}
              whileTap={PRESION}
              data-presion
              className="boton-oro h-12 cursor-pointer rounded-[10px] px-6 font-medium text-tinta"
            >
              Ver más productos
            </motion.button>
            <p className="text-sm text-tinta-3 tabular-nums">
              {visibles.length} de {filtrados.length}
            </p>
          </div>
        )}

        {filtrados.length === 0 && (
          <SinResultados
            busqueda={busqueda.trim()}
            pasillo={filtro === "todas" ? null : (porCategoria.get(filtro)?.nombre ?? null)}
            whatsapp={tienda.negocio.whatsapp}
            borrar={() => setBusqueda("")}
            verTodo={() => {
              setBusqueda("");
              setFiltro("todas");
            }}
          />
        )}
      </div>
    </section>
  );
}

/**
 * Estado vacío de la góndola: dice qué se buscó y ofrece por dónde seguir (borrar la búsqueda, buscar
 * en todos los pasillos o preguntarle al negocio, que puede tenerlo aunque no esté cargado).
 */
function SinResultados({
  busqueda,
  pasillo,
  whatsapp,
  borrar,
  verTodo,
}: {
  busqueda: string;
  pasillo: string | null;
  whatsapp: string;
  borrar: () => void;
  verTodo: () => void;
}) {
  const pregunta = `Hola, ¿tienen ${busqueda || "este producto"}?`;
  return (
    <div role="status" className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-tinta/15 bg-papel p-8 md:p-10">
      <h3 className="font-titulo text-[clamp(1.75rem,3vw,2.25rem)] leading-[1.1] text-tinta">
        {busqueda ? <>No encontramos «{busqueda}»{pasillo ? ` en ${pasillo}` : ""}</> : `Todavía no hay productos en ${pasillo ?? "este pasillo"}`}
      </h3>
      <p className="max-w-[40rem] text-tinta-2">
        {busqueda
          ? "Probá con otra palabra o con la primera letra del producto. Si no está en la página, preguntanos: puede que lo tengamos en el local."
          : "Mirá los demás pasillos o preguntanos por lo que buscás."}
      </p>
      <div className="flex flex-wrap gap-2">
        {busqueda && pasillo && (
          <button type="button" onClick={verTodo} className="boton-lapis h-11 cursor-pointer rounded-full px-6 text-[15px] font-medium text-marfil">
            Buscar en todos los pasillos
          </button>
        )}
        {busqueda && (
          <button type="button" onClick={borrar} className="vb vb-claro h-11 cursor-pointer rounded-full px-6 text-[15px] font-medium text-tinta">
            Borrar la búsqueda
          </button>
        )}
        {!busqueda && (
          <button type="button" onClick={verTodo} className="boton-lapis h-11 cursor-pointer rounded-full px-6 text-[15px] font-medium text-marfil">
            Ver todos los productos
          </button>
        )}
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(pregunta)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="vb vb-claro inline-flex h-11 items-center rounded-full px-6 text-[15px] font-medium text-tinta"
          >
            Preguntar por WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
