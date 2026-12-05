"use client";

import { useRef, type CSSProperties } from "react";
import type { Tienda } from "@/lib/tipos";
import { numeroPasillo } from "@/lib/formato";
import { gsap, ScrollTrigger, SplitText, useGSAP } from "@/lib/gsap";
import { AdornoTitulo } from "./Temporada";

/**
 * "Cómo comprar" con un celular de verdad (el mismo del video de presentación).
 *
 * La sección queda fija mientras se hace scroll y avanza paso a paso:
 * - el texto de cada paso se revela desde una máscara,
 * - en el mismo momento la pantalla del celular muestra eso mismo (lo que se nombra, aparece),
 * - la "cámara" se acerca a la parte de la pantalla que importa (el botón, el total, el aviso),
 * - y un toque dorado marca dónde se aprieta.
 * Cada pantalla nueva entra empujando a la anterior hacia arriba.
 */

const PANTALLAS = [
  { src: "tel-gondola.webp", foco: { x: 0.5, y: 0.62 }, zoom: 1.32, toque: { x: 0.28, y: 0.62 } },
  { src: "tel-ticket.webp", foco: { x: 0.5, y: 0.8 }, zoom: 1.42, toque: { x: 0.5, y: 0.795 } },
  { src: "tel-enviado.webp", foco: { x: 0.5, y: 0.81 }, zoom: 1.36, toque: { x: 0.5, y: 0.81 } },
  { src: "tel-listo.webp", foco: { x: 0.5, y: 0.93 }, zoom: 1.34, toque: { x: 0.5, y: 0.93 } },
];

/** Ruta de las capturas (en la vista previa publicada es relativa a la página). */
const ruta = (archivo: string) => `${process.env.NEXT_PUBLIC_BASE_CAPTURAS ?? "/capturas"}/${archivo}`;

export function Celular({ pantallas, className = "", style }: { pantallas: typeof PANTALLAS; className?: string; style?: CSSProperties }) {
  return (
    <div className={`celular relative ${className}`} style={style}>
      {/* Botones laterales del marco de titanio */}
      <span className="celular-boton left-[-3px] top-[18%] h-[5%]" />
      <span className="celular-boton left-[-3px] top-[27%] h-[9%]" />
      <span className="celular-boton left-[-3px] top-[38%] h-[9%]" />
      <span className="celular-boton right-[-3px] top-[30%] h-[14%]" />
      <div className="celular-marco absolute inset-0 rounded-[13.5%/6.4%]">
        <div className="celular-pantalla absolute inset-[2.6%] overflow-hidden rounded-[11.5%/5.4%] bg-black">
          <div className="celular-camara absolute inset-0 will-change-transform">
            {pantallas.map((p, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- capturas fijas dentro del marco del celular
              <img
                key={p.src}
                src={ruta(p.src)}
                alt=""
                loading="lazy"
                decoding="async"
                className="celular-captura absolute inset-0 h-full w-full object-cover object-top"
                style={{ zIndex: i, clipPath: i === 0 ? "inset(0 0 0 0)" : "inset(100% 0 0 0)" }}
              />
            ))}
          </div>
          {pantallas.map((p, i) => (
            <span
              key={`t${i}`}
              className="celular-toque pointer-events-none absolute z-20 size-[16%] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
              style={{ left: `${p.toque.x * 100}%`, top: `${p.toque.y * 100}%` }}
            />
          ))}
          {/* Isla de la cámara frontal */}
          <span className="absolute top-[1.6%] left-1/2 z-30 h-[3.6%] w-[30%] -translate-x-1/2 rounded-full bg-black" />
          {/* Reflejo del vidrio */}
          <span className="celular-reflejo pointer-events-none absolute inset-0 z-30" />
        </div>
      </div>
    </div>
  );
}

export default function ComoComprar({ tienda }: { tienda: Tienda }) {
  const { textos } = tienda;
  const seccion = useRef<HTMLElement>(null);
  const pasos = textos.pasos;
  const pantallas = pasos.map((_, i) => PANTALLAS[i % PANTALLAS.length]);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const raiz = seccion.current;
        if (!raiz || pasos.length === 0) return;
        const textosPasos = gsap.utils.toArray<HTMLElement>(".paso-texto", raiz);
        const partidos = textosPasos.map((el) => SplitText.create(el, { type: "lines,words", mask: "lines", aria: "none" }));
        const capturas = gsap.utils.toArray<HTMLElement>(".celular-captura", raiz);
        const toques = gsap.utils.toArray<HTMLElement>(".celular-toque", raiz);
        const camara = raiz.querySelector<HTMLElement>(".celular-camara");
        const celular = raiz.querySelector<HTMLElement>(".celular");
        const items = gsap.utils.toArray<HTMLElement>(".paso", raiz);

        gsap.set(items, { opacity: 0.28 });
        gsap.set(items[0], { opacity: 1 });
        partidos.slice(1).forEach((sp) => gsap.set(sp.words, { yPercent: 110 }));

        const tl = gsap.timeline({
          defaults: { ease: "power3.inOut" },
          // Sin pin: la sección es alta y su contenido queda pegado arriba con CSS sticky
          // (no se puede encimar con "Pasillos" ni con ninguna otra sección)
          scrollTrigger: {
            trigger: raiz,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.8,
            snap: pasos.length > 1 ? { snapTo: "labelsDirectional", duration: { min: 0.25, max: 0.7 }, ease: "power2.inOut" } : undefined,
            invalidateOnRefresh: true,
          },
        });
        tl.addLabel("paso0");
        // Paso 1: la cámara se acerca a los productos y aparece el toque en "Agregar"
        tl.to(camara, { scale: pantallas[0].zoom, xPercent: (0.5 - pantallas[0].foco.x) * 60, yPercent: (0.5 - pantallas[0].foco.y) * 60, duration: 0.6 }, 0)
          .fromTo(toques[0], { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.25, ease: "back.out(2)" }, 0.35)
          .to(toques[0], { opacity: 0, scale: 1.6, duration: 0.2 }, 0.62)
          .to(celular, { rotateY: -10, rotateX: 4, duration: 0.8 }, 0);

        for (let i = 1; i < pasos.length; i++) {
          const inicio = i * 1;
          tl.addLabel(`paso${i}`, inicio + 0.6);
          const p = pantallas[i];
          // La cámara se aleja, la pantalla nueva entra empujando a la anterior hacia arriba...
          tl.to(camara, { scale: 1, xPercent: 0, yPercent: 0, duration: 0.3 }, inicio)
            .to(capturas[i - 1], { yPercent: -14, duration: 0.45, ease: "power2.in" }, inicio + 0.1)
            .to(capturas[i], { clipPath: "inset(0% 0 0 0)", duration: 0.45, ease: "power3.out" }, inicio + 0.1)
            .fromTo(capturas[i], { yPercent: 10 }, { yPercent: 0, duration: 0.45, ease: "power3.out" }, inicio + 0.1)
            // ...y vuelve a acercarse a lo importante de este paso
            .to(camara, { scale: p.zoom, xPercent: (0.5 - p.foco.x) * 60, yPercent: (0.5 - p.foco.y) * 60, duration: 0.5 }, inicio + 0.45)
            .fromTo(toques[i], { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.2, ease: "back.out(2)" }, inicio + 0.7)
            .to(toques[i], { opacity: 0, scale: 1.6, duration: 0.2 }, inicio + 0.92)
            .to(celular, { rotateY: i % 2 ? 9 : -9, rotateX: 3, duration: 0.8 }, inicio)
            // El texto del paso se revela en el mismo momento en que su pantalla aparece
            .to(items[i - 1], { opacity: 0.28, duration: 0.3 }, inicio + 0.1)
            .to(items[i], { opacity: 1, duration: 0.3 }, inicio + 0.1)
            .to(partidos[i].words, { yPercent: 0, duration: 0.5, stagger: 0.025, ease: "expo.out" }, inicio + 0.15);
        }
        tl.to({}, { duration: 0.4 });
        return () => {
          partidos.forEach((sp) => sp.revert());
          tl.scrollTrigger?.kill();
          tl.kill();
        };
      });
      return () => mm.revert();
    },
    { scope: seccion, dependencies: [pasos.length] },
  );

  // El scroll fijo se recalcula si cambia el alto de lo que está arriba (filtros de la góndola)
  useGSAP(() => {
    const t = setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => clearTimeout(t);
  }, []);

  if (pasos.length === 0) return null;

  return (
    <section
      ref={seccion}
      id="como-comprar"
      className="papel relative bg-marfil text-tinta motion-safe:h-[var(--alto-pasos)]"
      style={{ "--alto-pasos": `calc(100svh * ${(1.3 + 0.7 * pasos.length).toFixed(2)})` } as React.CSSProperties}
    >
      <div className="sticky top-0 mx-auto grid min-h-[100svh] overflow-hidden max-w-[1440px] items-center gap-4 px-4 pt-[calc(var(--alto-encabezado)+20px)] pb-6 md:gap-6 md:grid-cols-[1.05fr_0.95fr] md:gap-12 md:px-8">
        <div className="order-2 md:order-1">
          <div className="flex items-start gap-3">
            <h2 className="titulo-seccion font-titulo text-[clamp(2rem,5.5vw,5rem)] leading-[1] tracking-[-0.02em]">
              {textos.comoComprarTitulo}
            </h2>
            <AdornoTitulo />
          </div>
          <ol className="mt-4 flex flex-col gap-2 md:mt-10 md:gap-6">
            {pasos.map((p, i) => (
              <li key={i} className="paso flex gap-4 md:gap-6">
                <span className="font-titulo texto-oro text-4xl leading-none font-semibold tabular-nums md:text-6xl">{numeroPasillo(i)}</span>
                <div className="paso-texto min-w-0 pt-1">
                  <h3 className="text-base font-medium md:text-xl">{p.titulo}</h3>
                  {p.texto && <p className="mt-0.5 max-w-sm text-sm leading-snug text-tinta-2 md:mt-1 md:text-base md:leading-relaxed">{p.texto}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="order-1 flex justify-center [perspective:1400px] md:order-2">
          <div className="relative">
            <Celular pantallas={pantallas} className="h-[min(38svh,340px)] md:h-[min(74svh,680px)]" />
            {/* Sombra de contacto sobre la mesa */}
            <span className="pointer-events-none absolute -bottom-6 left-1/2 h-8 w-[80%] -translate-x-1/2 rounded-[50%] bg-black/35 blur-xl" />
          </div>
        </div>
      </div>
    </section>
  );
}
