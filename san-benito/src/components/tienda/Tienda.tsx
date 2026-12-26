"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ReducedMotionConfig } from "@animate-ui/react/utils/motion";
import type { Tienda as DatosTienda } from "@/lib/tipos";
import { estiloMarca, marca3D, ProveedorMarca } from "@/lib/marca";
import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import { iniciarDesplazamiento, irA } from "@/lib/desplazamiento";
import { iniciarVidrioBotones } from "@/lib/vidrio-botones";
import { iniciarCortina } from "@/lib/cortina";
import { precargarSonidos } from "@/lib/sonidos";
import Escena3D from "@/components/escena/Escena3D";
import EspecialDelDia from "./EspecialDelDia";
import VitrinaBebidas from "./VitrinaBebidas";
import HeladosMundo, { baldesDeHelado } from "./HeladosMundo";
import { pasillosConLlegada } from "@/lib/dias";
import { CarritoProvider, type ServicioPedidos } from "./carrito";
import { CapaEfectos } from "./Efectos";
import EstadoMiPedido from "./EstadoMiPedido";
import Encabezado, { type Enlace } from "./Encabezado";
import Portada from "./Portada";
import Gondola from "./Gondola";
import Pasillos from "./Pasillos";
import { Afiches, Ofertas, Pie } from "./Secciones";
import ComoComprar from "./ComoComprar";
import Ticket from "./Ticket";
import { estiloTemporada, ParticulasTemporada, ProveedorTemporada, useTemporada } from "./Temporada";
import { Chispas, Marquesina } from "./Detalles";
import TiendaSuiza from "./TiendaSuiza";
import SinConexion from "./SinConexion";
import PromosNavidad, { NavidadDestacada, promosNavidad } from "./PromosNavidad";
import { PapelitosNavidad } from "./Navidad";
import { BotonFlotante } from "./Gestos";
import { Ayudas, Notificaciones } from "./Ayudas";
import { Visibilidad } from "./Visibilidad";
import type { EnvioValoracion } from "./Valoracion";
import FichaProducto from "./FichaProducto";
import { ProveedorFicha } from "./ficha";
import { productosDeVitrina } from "@/lib/vitrinas";

/** La raíz de la tienda: lleva la marca, la fecha especial (data-temporada y sus colores) y el tema. */
function Raiz({ estilo, children, refRaiz }: { estilo: React.CSSProperties; children: React.ReactNode; refRaiz: React.RefObject<HTMLDivElement | null> }) {
  const t = useTemporada();
  return (
    <div
      ref={refRaiz}
      data-temporada={t?.id}
      className="tienda marca relative bg-marfil font-texto text-tinta"
      style={{ ...estilo, ...estiloTemporada(t) }}
    >
      {children}
    </div>
  );
}

/**
 * La raíz del estilo suizo: sin la clase "tienda" (así no le llegan el modo oscuro ni los adornos
 * de temporada) y con un solo color de acento, el destacado que se elige en AGL.
 */
function RaizSuiza({ destacado, children }: { destacado: string; children: React.ReactNode }) {
  return (
    <div className="tienda-suiza marca relative min-h-dvh" style={{ "--sb-destacado": destacado } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** Espera a que estén las fuentes elegidas, porque las etiquetas 3D se dibujan con ellas. */
function useFuentesListas(titulos: string, texto: string) {
  const [listas, setListas] = useState<string | null>(null);
  const clave = `${titulos}|${texto}`;
  useEffect(() => {
    let vigente = true;
    const cargar = (familia: string, peso: number) => document.fonts.load(`${peso} 64px ${familia}`).catch(() => []);
    Promise.race([
      Promise.all([cargar(titulos, 500), cargar(texto, 500)]),
      new Promise((r) => setTimeout(r, 2500)),
    ]).then(() => {
      if (vigente) setListas(clave);
    });
    return () => {
      vigente = false;
    };
  }, [titulos, texto, clave]);
  return listas === clave;
}

export default function Tienda({
  tienda: datos,
  vistaPrevia = false,
  enlaceAgl,
  onAgl,
  servicio = null,
  envioValoraciones = "whatsapp",
}: {
  tienda: DatosTienda;
  vistaPrevia?: boolean;
  /** Dirección de AGL cuando vive en otro lado (la tienda pública lleva al AGL de claude.ai). */
  enlaceAgl?: string;
  /** Registro de pedidos en el servidor (no existe en la vista previa). */
  servicio?: ServicioPedidos | null;
  /** En la vista previa, AGL abre el panel dentro de la misma página. */
  onAgl?: () => void;
  /** Adónde llegan las valoraciones con estrellas: Netlify (tienda pública) o WhatsApp. */
  envioValoraciones?: EnvioValoracion;
}) {
  const raiz = useRef<HTMLDivElement>(null);
  const tienda = datos;
  // Pasillos con día de llegada (frutas y verduras, los jueves): su sección destacada va toda la semana
  const especiales = useMemo(() => pasillosConLlegada(tienda), [tienda]);
  const [filtro, setFiltro] = useState("todas");
  const { negocio, productos, apariencia, secciones, textos, afiches } = tienda;
  const marca = useMemo(() => marca3D(apariencia), [apariencia]);
  const suizo = apariencia.estilo === "suizo";
  const existeProducto = useCallback((id: string) => productos.some((p) => p.id === id && p.visible), [productos]);
  const fuentesListas = useFuentesListas(marca.titulos, marca.texto);

  // Scroll suave con inercia en computadoras (en el celular queda el nativo).
  useEffect(() => iniciarDesplazamiento(), []);
  useEffect(() => iniciarVidrioBotones(), []);
  // Cortina en los textos (solo en la tienda clásica: la suiza no tiene esta raíz)
  useEffect(() => (raiz.current ? iniciarCortina(raiz.current) : undefined), []);

  // Los sonidos se decodifican en el primer toque, para que después suenen sin demora.
  useEffect(() => {
    const preparar = () => precargarSonidos();
    window.addEventListener("pointerdown", preparar, { once: true });
    return () => window.removeEventListener("pointerdown", preparar);
  }, []);

  const hayOfertas = secciones.ofertas && productosDeVitrina("ofertas", productos).length > 0;
  const hayAfiches = secciones.afiches && afiches.length > 0;
  const hayBebidas = productosDeVitrina("bebidas", productos).length >= 3;
  const hayHelados = baldesDeHelado(productos).length >= 2;
  const hayContacto = negocio.sucursales.length > 0 || Boolean(negocio.telefono || negocio.whatsapp || negocio.instagram || negocio.facebook || negocio.tiktok || negocio.email);
  const hayNavidad = secciones.navidad && promosNavidad(tienda).length > 0;
  const enlaces: Enlace[] = [
    ...(hayNavidad ? [{ href: "#navidad", texto: "Navidad" }] : []),
    ...especiales.slice(0, 1).map((c) => ({ href: "#especial-del-dia", texto: c.nombre })),
    { href: "#productos", texto: textos.productosTitulo },
    ...(hayOfertas ? [{ href: "#ofertas", texto: textos.ofertasTitulo }] : []),
    ...(hayBebidas ? [{ href: "#bebidas", texto: "Bebidas" }] : []),
    ...(hayHelados ? [{ href: "#helados", texto: "Helados" }] : []),
    ...(hayAfiches ? [{ href: "#afiches", texto: "Afiches" }] : []),
    ...(secciones.pasillos ? [{ href: "#pasillos", texto: textos.pasillosTitulo }] : []),
    ...(secciones.comoComprar && textos.pasos.length ? [{ href: "#como-comprar", texto: textos.comoComprarTitulo }] : []),
    ...(hayContacto ? [{ href: "#contacto", texto: "Contacto" }] : []),
  ];

  const pasillosMenu = useMemo(
    () => tienda.categorias.filter((c) => productos.some((p) => p.categoria === c.id && p.visible !== false)).map((c) => ({ id: c.id, nombre: c.nombre })),
    [tienda.categorias, productos],
  );
  const pasillosConProductos = useMemo(() => pasillosMenu.map((c) => c.nombre), [pasillosMenu]);

  const irAPasillo = useCallback((id: string) => {
    setFiltro(id);
    irA(document.getElementById("productos"));
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Títulos de sección: cada línea sube desde su propia máscara y las letras llegan en cadena
        const partidos: SplitText[] = [];
        gsap.utils.toArray<HTMLElement>(".titulo-seccion").forEach((el) => {
          const sp = SplitText.create(el, { type: "lines,words", mask: "lines", linesClass: "revelar-linea" });
          partidos.push(sp);
          gsap.from(sp.words, {
            yPercent: 115,
            rotate: 4,
            duration: 0.9,
            ease: "expo.out",
            stagger: 0.07,
            scrollTrigger: { trigger: el, start: "top 88%" },
          });
        });
        return () => partidos.forEach((sp) => sp.revert());
      });
      // Recalcular posiciones cuando cambia el alto de la góndola (filtros y búsqueda).
      const observador = new ResizeObserver(() => ScrollTrigger.refresh());
      const gondola = document.getElementById("productos");
      if (gondola) observador.observe(gondola);
      return () => {
        observador.disconnect();
        mm.revert();
      };
    },
    { scope: raiz },
  );

  if (suizo) {
    return (
      <ReducedMotionConfig>
        <ProveedorMarca value={marca}>
          <CarritoProvider productos={productos} negocio={negocio} servicio={servicio}>
            <ProveedorTemporada eleccion={apariencia.temporada}>
              <ProveedorFicha existe={existeProducto}>
                <RaizSuiza destacado={apariencia.colorDestacado}>
                  <TiendaSuiza
                    tienda={tienda}
                    especiales={especiales}
                    hrefAgl={enlaceAgl || (vistaPrevia ? undefined : "/admin")}
                    onAgl={onAgl}
                    envioValoraciones={envioValoraciones}
                  />
                  <FichaProducto tienda={tienda} />
                  <Ticket />
                  <EstadoMiPedido />
                  <CapaEfectos />
                  <SinConexion />
                  <PromosNavidad tienda={tienda} />
                  <PapelitosNavidad />
                  <Notificaciones />
                  <Visibilidad />
                  <Ayudas />
                </RaizSuiza>
              </ProveedorFicha>
            </ProveedorTemporada>
          </CarritoProvider>
        </ProveedorMarca>
      </ReducedMotionConfig>
    );
  }

  return (
    <ReducedMotionConfig>
      <ProveedorMarca value={marca}>
        <CarritoProvider productos={productos} negocio={negocio} servicio={servicio}>
          <ProveedorTemporada eleccion={apariencia.temporada}>
          <ProveedorFicha existe={existeProducto}>
          <Raiz refRaiz={raiz} estilo={estiloMarca(apariencia)}>
            <a
              href="#productos"
              className="sr-only z-[70] rounded-lg bg-oro p-4 font-medium text-tinta focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
            >
              Ir a los productos
            </a>
            <Encabezado enlaces={enlaces} hrefAgl={enlaceAgl || (vistaPrevia ? undefined : "/admin")} onAgl={onAgl} pasillos={pasillosMenu} alElegirPasillo={irAPasillo} />
            <main>
              <Portada tienda={tienda} irAPasillo={irAPasillo} />
              {especiales.length > 0 && <EspecialDelDia tienda={tienda} categorias={especiales} />}
              <NavidadDestacada tienda={tienda} />
              <Gondola tienda={tienda} filtro={filtro} setFiltro={setFiltro} />
              {secciones.ofertas && <Ofertas tienda={tienda} />}
              {hayBebidas && <VitrinaBebidas tienda={tienda} />}
              {hayHelados && <HeladosMundo tienda={tienda} />}
              <Marquesina palabras={pasillosConProductos} />
              {secciones.afiches && <Afiches tienda={tienda} />}
              {secciones.pasillos && <Pasillos tienda={tienda} irAPasillo={irAPasillo} />}
              {secciones.comoComprar && <ComoComprar tienda={tienda} />}
            </main>
            <Pie tienda={tienda} vistaPrevia={vistaPrevia} enlaceAgl={enlaceAgl} envioValoraciones={envioValoraciones} />
            <FichaProducto tienda={tienda} />
            <Ticket />
            <EstadoMiPedido />
            <CapaEfectos />
            <SinConexion />
            <PromosNavidad tienda={tienda} />
            <PapelitosNavidad />
            <BotonFlotante />
            <Notificaciones />
            <Visibilidad />
            <Ayudas />
            <ParticulasTemporada />
            <Chispas />
            {fuentesListas && <Escena3D />}
          </Raiz>
          </ProveedorFicha>
          </ProveedorTemporada>
        </CarritoProvider>
      </ProveedorMarca>
    </ReducedMotionConfig>
  );
}
