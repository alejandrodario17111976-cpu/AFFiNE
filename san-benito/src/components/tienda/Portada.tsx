"use client";

import { useRef, useSyncExternalStore } from "react";
import { View } from "@react-three/drei";
import type { Tienda } from "@/lib/tipos";
import { descuento } from "@/lib/formato";
import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import EscenaPortada from "@/components/escena/EscenaPortada";
import { scrollPortada } from "@/components/escena/compartido";
import { IconoFlecha } from "./Iconos";
import { ColgantesPortada, FormaColgante, useTemporada } from "./Temporada";
import { Contador } from "./Detalles";
import { AvisosPortada } from "./Avisos";
import Vidrio from "./Vidrio";
import { BordeDibujo, TextoRueda } from "./Rueda";
import TiraConFlechas from "./TiraConFlechas";
import { CuentaRegresiva, NieveHero } from "./Navidad";
import { abrirPromosNavidad, promosNavidad } from "./PromosNavidad";

/** true en celulares (menos de 768 px de ancho). En el servidor arranca en false. */
function useAngosto() {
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

/* Borde inferior de la portada: arranca como el canto curvo del mostrador (con su filete de oro)
   y termina recto, ya convertido en el borde de la sección de productos. */
const CURVA_INICIO = "M0 120 L0 92 C300 22 1140 22 1440 92 L1440 120 Z";
const CURVA_FIN = "M0 120 L0 112 C300 112 1140 112 1440 112 L1440 120 Z";
const FILETE_INICIO = "M0 92 C300 22 1140 22 1440 92";
const FILETE_FIN = "M0 112 C300 112 1140 112 1440 112";

export default function Portada({
  tienda,
  irAPasillo,
}: {
  tienda: Tienda;
  irAPasillo: (id: string) => void;
}) {
  const seccion = useRef<HTMLElement>(null);
  const t = useTemporada();
  const { negocio, productos, categorias, textos, secciones } = tienda;

  const disponibles = productos.filter((p) => p.disponible);
  const marcados = disponibles.filter((p) => p.destacado);
  const angosto = useAngosto();
  const destacados = (marcados.length ? marcados : disponibles).slice(0, angosto ? 4 : 6);
  const ofertas = disponibles.filter((p) => descuento(p) > 0).length;
  const conProductos = categorias.filter((c) => productos.some((p) => p.categoria === c.id));
  const hayPromosNavidad = secciones.navidad && promosNavidad(tienda).length > 0;

  useGSAP(
    () => {
      const st = ScrollTrigger.create({
        trigger: seccion.current,
        start: "top top",
        end: "bottom top",
        onUpdate: (s) => {
          scrollPortada.valor = s.progress;
        },
      });
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // "San Benito" entra letra por letra, cada una saliendo de su propia máscara
        const titulo = SplitText.create(".portada-titulo", { type: "words,chars", mask: "chars" });
        // Entrada encadenada: cada pieza llega desde abajo y, al llegar, empuja un poco hacia
        // arriba a la que ya estaba (como fichas que se acomodan), hasta que todo se asienta.
        const tl = gsap.timeline({ defaults: { ease: "expo.out" }, delay: 0.1 });
        tl.from(".portada-saludo", { yPercent: 120, opacity: 0, duration: 0.8 })
          .from(".portada-dato", { y: 24, opacity: 0, duration: 0.7 }, "-=0.55")
          .from(titulo.chars, { yPercent: 110, rotate: 6, duration: 1, stagger: 0.04 }, "-=0.5")
          .to(".portada-saludo, .portada-dato", { y: -6, duration: 0.35, ease: "power2.out" }, "<0.15")
          .to(".portada-saludo, .portada-dato", { y: 0, duration: 0.9, ease: "elastic.out(1, 0.5)" })
          .from(".portada-eslogan", { y: 30, opacity: 0, filter: "blur(8px)", duration: 0.9, ease: "power3.out" }, "-=1.25")
          .to(".portada-titulo", { y: -8, duration: 0.3, ease: "power2.out" }, "<")
          .to(".portada-titulo", { y: 0, duration: 0.9, ease: "elastic.out(1, 0.55)" })
          .from(".portada-entra", { y: 22, opacity: 0, duration: 0.6, ease: "power3.out", stagger: 0.07 }, "-=1.1")
          .to(".portada-eslogan", { y: -5, duration: 0.25, ease: "power2.out" }, "<")
          .to(".portada-eslogan", { y: 0, duration: 0.8, ease: "elastic.out(1, 0.6)" });

        // La curva del mostrador se aplana con el scroll y se convierte en el papel de la góndola
        gsap.fromTo(
          ".portal-curva",
          { attr: { d: CURVA_INICIO } },
          {
            attr: { d: CURVA_FIN },
            ease: "none",
            scrollTrigger: { trigger: seccion.current, start: "top top", end: "60% top", scrub: 0.6 },
          },
        );
        gsap.fromTo(
          ".portal-filete",
          { attr: { d: FILETE_INICIO }, opacity: 1 },
          {
            attr: { d: FILETE_FIN },
            opacity: 0.35,
            ease: "none",
            scrollTrigger: { trigger: seccion.current, start: "top top", end: "60% top", scrub: 0.6 },
          },
        );
      });
      return () => {
        st.kill();
        mm.revert();
      };
    },
    { scope: seccion, dependencies: [t?.id ?? ""], revertOnUpdate: true },
  );

  return (
    <section
      id="inicio"
      ref={seccion}
      className="grano relative flex min-h-[100svh] flex-col overflow-hidden bg-[linear-gradient(180deg,var(--color-lapis-medio)_0%,var(--color-lapis-hondo)_55%,var(--color-lapis-noche)_100%)] pt-[var(--alto-encabezado)] text-marfil"
    >
      {/* En Navidad: nieve detrás del texto y la cuenta regresiva arriba */}
      <NieveHero />
      <CuentaRegresiva alVerPromos={hayPromosNavidad ? () => abrirPromosNavidad(0) : undefined} />
      <div className="mx-auto grid w-full max-w-[1440px] flex-1 items-center gap-y-4 px-4 md:grid-cols-12 md:gap-x-8 md:px-8">
        <div className="relative z-20 pt-12 md:col-span-5 md:pt-0">
          {t && (
            <div className="mb-4 overflow-hidden pb-1">
              <Vidrio radio={999} className="portada-saludo relative inline-flex items-center gap-2 rounded-full border border-marfil/15 py-2 pr-4 pl-2 text-sm font-medium text-marfil">
                <span className="flex size-7 items-center justify-center [&>svg]:h-6 [&>svg]:w-auto">
                  {t.colgantes ? <FormaColgante tipo={t.colgantes} colores={t.colores} tam={24} /> : <span className="filete-temporada block h-3 w-5 rounded-sm" />}
                </span>
                {t.saludo}
              </Vidrio>
            </div>
          )}
          {negocio.avisos?.trim() && (
            <div className="portada-entra">
              <AvisosPortada texto={negocio.avisos} />
            </div>
          )}
          <p className="portada-dato text-sm text-marfil/60 tabular-nums">
            <Contador valor={productos.length} /> productos · <Contador valor={conProductos.length} />{" "}
            {conProductos.length === 1 ? "pasillo" : "pasillos"}
          </p>
          <h1 className="portada-titulo mt-4 font-titulo text-[clamp(4rem,10vw,9.5rem)] leading-[0.9] font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]">
            {negocio.nombre}
          </h1>
          <p className="portada-eslogan mt-4 font-titulo texto-oro text-[clamp(1.9rem,3.4vw,3rem)] leading-tight font-semibold whitespace-pre-line [overflow-wrap:anywhere]">
            {negocio.eslogan}
          </p>
          {textos.portadaTexto && (
            <p className="portada-entra mt-6 max-w-[36rem] text-lg leading-relaxed text-marfil/75">{textos.portadaTexto}</p>
          )}
          <div className="portada-entra mt-8 flex flex-wrap gap-4">
            <a
              href="#productos"
              className="boton-oro flex h-12 items-center gap-2 rounded-[10px] px-6 font-medium text-tinta"
            >
              {textos.botonProductos} <IconoFlecha />
            </a>
            {secciones.ofertas && ofertas > 0 && (
              <a
                href="#ofertas"
                className="vb vb-noche flex h-12 items-center gap-4 rounded-[10px] border border-marfil/20 px-6 text-marfil transition-colors duration-150 ease-sb hover:bg-marfil/5"
              >
                {textos.botonOfertas}
                <span className="text-sm text-marfil/60 tabular-nums">{ofertas}</span>
              </a>
            )}
          </div>
        </div>

        <div className="relative -mx-4 h-[52svh] min-h-[320px] md:col-span-7 md:mx-0 md:h-[min(78svh,760px)]">
          <View className="absolute inset-0">
            <EscenaPortada productos={destacados} />
          </View>
        </div>
      </div>

      <ColgantesPortada />

      {conProductos.length > 0 && (
        <nav aria-label="Pasillos" className="relative z-20 mb-[clamp(28px,5vw,64px)] border-t border-marfil/10">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 px-4 py-4 md:px-8">
            <span className="mr-2 shrink-0 text-sm text-marfil/50">Pasillos</span>
            <TiraConFlechas className="flex-1" claseTira="flex items-center gap-1" tono="noche">
            {conProductos.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => irAPasillo(c.id)}
                className="rueda con-borde relative shrink-0 cursor-pointer rounded-lg px-4 py-2 text-sm text-marfil/80 transition-colors duration-150 ease-sb [--borde-dibujo:var(--color-oro)] hover:bg-marfil/5 hover:text-marfil"
              >
                <TextoRueda>{c.nombre}</TextoRueda>
                <BordeDibujo radio={8} />
              </button>
            ))}
            </TiraConFlechas>
          </div>
        </nav>
      )}

      {/* El mostrador se transforma en el papel de la góndola (y en Navidad, en nieve) */}
      <svg aria-hidden className="pointer-events-none absolute inset-x-0 -bottom-px z-20 h-[clamp(36px,7vw,110px)] w-full" viewBox="0 0 1440 120" preserveAspectRatio="none">
        {(t?.id === "navidad" || t?.id === "anio-nuevo") && (
          <path d={CURVA_INICIO} className="portal-curva" fill="#FBFDFF" transform="translate(0 -6)" />
        )}
        <path d={CURVA_INICIO} className="portal-curva relleno-marfil-tienda" />
        <path d={FILETE_INICIO} className="portal-filete" fill="none" stroke="var(--sb-acento)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
    </section>
  );
}
