"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ElementType, type ReactNode } from "react";

/**
 * Vidrio líquido. Adaptado de GlassSurface de React Bits (David Haz, MIT + Commons Clause):
 * un mapa de desplazamiento con degradés rojo (horizontal) y azul (vertical) dobla lo que
 * hay detrás del vidrio sobre todo en los bordes, separando apenas los canales de color,
 * como el canto de un vidrio grueso.
 *
 * Solo Chrome/Edge de escritorio aceptan un filtro SVG en backdrop-filter; en el resto
 * (Safari, Firefox, celulares) queda el vidrio esmerilado de .vidrio, que se ve muy parecido
 * y cuesta mucho menos. El brillo del borde sigue al puntero.
 */
function soportaRefraccion() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent;
  if ((/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) || /Firefox/.test(ua)) return false;
  if (!window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 768px)").matches) return false;
  if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return false;
  const d = document.createElement("div");
  d.style.backdropFilter = "url(#x)";
  return d.style.backdropFilter !== "";
}

let cache: boolean | null = null;
const soportaRefraccionCache = () => (cache ??= soportaRefraccion());

function mapaDesplazamiento(ancho: number, alto: number, radio: number, borde: number, id: string) {
  const w = Math.max(1, Math.round(ancho));
  const h = Math.max(1, Math.round(alto));
  const e = Math.min(w, h) * borde;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<linearGradient id="r${id}" x1="100%" y1="0%" x2="0%" y2="0%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="red"/></linearGradient>
<linearGradient id="b${id}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0000"/><stop offset="100%" stop-color="blue"/></linearGradient>
<filter id="s${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}"><feGaussianBlur stdDeviation="${Math.max(4, e * 0.6)}"/></filter>
</defs>
<rect width="${w}" height="${h}" fill="black"/>
<rect width="${w}" height="${h}" rx="${radio}" fill="url(#r${id})"/>
<rect width="${w}" height="${h}" rx="${radio}" fill="url(#b${id})" style="mix-blend-mode:difference"/>
<rect x="${e}" y="${e}" width="${Math.max(0, w - e * 2)}" height="${Math.max(0, h - e * 2)}" rx="${radio}" fill="hsl(0 0% 50% / 0.93)" filter="url(#s${id})"/>
</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export default function Vidrio({
  as: Etiqueta = "div",
  children,
  className = "",
  style,
  radio = 16,
  escala = -110,
  borde = 0.12,
  claro = false,
  ...resto
}: {
  as?: ElementType;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Radio de las esquinas en px (igual al rounded del elemento). */
  radio?: number;
  /** Cuánto se dobla la imagen en el borde (negativo = lupa hacia afuera). */
  escala?: number;
  /** Ancho del canto que refracta, como fracción del lado más corto. */
  borde?: number;
  /** Vidrio claro (para fondos de papel); por defecto, vidrio de noche. */
  claro?: boolean;
} & Record<string, unknown>) {
  const ref = useRef<HTMLElement>(null);
  const crudo = useId();
  const id = crudo.replace(/[^a-zA-Z0-9]/g, "");
  const refracta = useSyncExternalStore(
    () => () => {},
    soportaRefraccionCache,
    () => false,
  );
  const [mapa, setMapa] = useState("");

  useEffect(() => {
    if (!refracta) return;
    const el = ref.current;
    if (!el) return;
    const actualizar = () => {
      const r = el.getBoundingClientRect();
      setMapa(mapaDesplazamiento(r.width, r.height, radio, borde, id));
    };
    actualizar();
    const ro = new ResizeObserver(actualizar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [refracta, radio, borde, id]);

  // Brillo especular que sigue al puntero sobre el vidrio
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia("(hover: hover)").matches) return;
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--brillo-x", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    };
    el.addEventListener("pointermove", mover);
    return () => el.removeEventListener("pointermove", mover);
  }, []);

  const filtro = `filtro-vidrio-${id}`;
  return (
    <Etiqueta
      ref={ref}
      className={`vidrio ${claro ? "vidrio-claro" : ""} ${refracta && mapa ? "refracta" : ""} ${className}`}
      style={{ ...style, ...(refracta && mapa ? ({ "--vidrio-filtro": `url(#${filtro})` } as CSSProperties) : null) }}
      {...resto}
    >
      {refracta && mapa && (
        <svg aria-hidden className="pointer-events-none absolute h-0 w-0" focusable="false">
          <filter id={filtro} colorInterpolationFilters="sRGB" x="0%" y="0%" width="100%" height="100%">
            <feImage href={mapa} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="mapa" />
            <feDisplacementMap in="SourceGraphic" in2="mapa" scale={escala} xChannelSelector="R" yChannelSelector="B" result="dr" />
            <feColorMatrix in="dr" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="rojo" />
            <feDisplacementMap in="SourceGraphic" in2="mapa" scale={escala + 8} xChannelSelector="R" yChannelSelector="B" result="dg" />
            <feColorMatrix in="dg" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="verde" />
            <feDisplacementMap in="SourceGraphic" in2="mapa" scale={escala + 16} xChannelSelector="R" yChannelSelector="B" result="db" />
            <feColorMatrix in="db" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="azul" />
            <feBlend in="rojo" in2="verde" mode="screen" result="rv" />
            <feBlend in="rv" in2="azul" mode="screen" result="salida" />
            <feGaussianBlur in="salida" stdDeviation="0.6" />
          </filter>
        </svg>
      )}
      {children}
    </Etiqueta>
  );
}
