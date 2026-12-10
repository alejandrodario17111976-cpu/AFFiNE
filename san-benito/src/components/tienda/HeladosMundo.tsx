"use client";

import { Fragment, useEffect, useMemo, useRef } from "react";
import type { Producto, Tienda } from "@/lib/tipos";
import { urlMedio } from "@/lib/formato";
import { sonar } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";

/**
 * Helados Mundo Helado: un anillo de mármol visto desde arriba (una bandeja giratoria) con un bowl
 * por balde. Cada 1,9 s el anillo gira un paso de 72°: el bowl del centro sale hacia arriba a la
 * izquierda y se achica, el de arriba a la derecha baja al centro y crece, y en el mismo movimiento
 * el fondo, el título y las etiquetas toman el color del sabor nuevo y cambia el nombre.
 * Sigue el prompt «Gelato Lab: Marble Lazy-Susan Flavour Carousel Hero» con los baldes de la
 * heladería (4 en vez de 5), «AGREGAR» en vez de «BUY NOW», el precio a la vista y flechas para
 * pasar de sabor. Todo se mueve con transform desde un solo requestAnimationFrame.
 */

export const SABORES_HELADO = [
  { id: "balde-helado-chocolate-vainilla-granizado", lineas: ["CHOCOLATE /", "VAINILLA /", "GRANIZADO"], bg: "#F5D4BA", ink: "#5A3216" },
  { id: "balde-helado-dulce-de-leche-frutilla-postre", lineas: ["DULCE DE LECHE /", "FRUTILLA /", "POSTRE HELADO"], bg: "#9C8FD0", ink: "#34284A" },
  { id: "balde-helado-limon-crema-chocolate", lineas: ["LIMÓN /", "CREMA /", "CHOCOLATE"], bg: "#EBD98A", ink: "#2D2F63" },
  { id: "balde-helado-frutilla-vainilla-dulce-de-leche", lineas: ["FRUTILLA /", "VAINILLA /", "DULCE DE LECHE"], bg: "#E8A0B4", ink: "#4A1F33" },
] as const;

/** Los baldes que se pueden mostrar (cargados, visibles). */
export function baldesDeHelado(productos: Producto[]) {
  return SABORES_HELADO.flatMap((s) => {
    const p = productos.find((x) => x.id === s.id && x.visible !== false);
    return p ? [{ ...s, producto: p }] : [];
  });
}

const rutaAdorno = (archivo: string) => `${process.env.NEXT_PUBLIC_BASE_ADORNOS ?? "/adornos"}/${archivo}`;

const COUPE_FILL = 0.985;
/** El anillo de mármol (1024 px): centro (512, 512), radio exterior 462,5 e interior 354. */
const ANILLO = { c: 512, ro: 462.5, ri: 354 };
const BAND = (ANILLO.ro + ANILLO.ri) / 2 / ANILLO.ro;
const PASO = 72;

/** Hoja de utilería (1024 × 683, sin fondo): caja [x, y, ancho, alto] de cada objeto. */
const HOJA = [1024, 683] as const;
const CAJAS = {
  cono: [44, 39, 257, 278],
  frutillas: [383, 58, 238, 208],
  limon: [737, 92, 249, 179],
  cucharaI: [123, 335, 279, 263],
  cucharaD: [647, 340, 251, 264],
} as const;
type Prop = keyof typeof CAJAS;
const PROPS: Prop[] = ["cono", "frutillas", "limon", "cucharaI", "cucharaD"];

/** cubic-bezier(0.42, 0, 0.58, 1) («ease in and out»), resuelta con Newton en x y después y. */
function curva(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const fx = ((ax * t + bx) * t + cx) * t - x;
      const d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(fx) < 1e-6 || Math.abs(d) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - fx / d));
    }
    return ((ay * t + by) * t + cy) * t;
  };
}
const suave = curva(0.42, 0, 0.58, 1);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mezclar = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;

export default function HeladosMundo({ tienda }: { tienda: Tienda }) {
  const { agregar, precio } = useCarrito();
  // El formato de precio va por ref: así el bucle no se reinicia cada vez que cambia el ticket
  const precioRef = useRef(precio);
  useEffect(() => {
    precioRef.current = precio;
  }, [precio]);
  const baldes = useMemo(() => baldesDeHelado(tienda.productos), [tienda.productos]);
  const N = baldes.length;

  const seccion = useRef<HTMLElement>(null);
  const escena = useRef<HTMLDivElement>(null);
  const anillo = useRef<HTMLDivElement>(null);
  const anilloSombra = useRef<HTMLDivElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const bowls = useRef<(HTMLImageElement | null)[]>([]);
  const sombras = useRef<(HTMLDivElement | null)[]>([]);
  const props = useRef<(HTMLDivElement | null)[]>([]);
  const ceja = useRef<HTMLDivElement>(null);
  const sabor = useRef<HTMLParagraphElement>(null);
  const precioEl = useRef<HTMLParagraphElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const nota = useRef<HTMLParagraphElement>(null);
  /** El balde que se ve al frente (el que agrega el botón). */
  const actual = useRef(0);
  /** Pedido de las flechas: −1 o +1 (lo toma el bucle). */
  const pedido = useRef(0);

  useEffect(() => {
    const sec = seccion.current;
    const esc = escena.current;
    if (!sec || !esc || N < 2) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const HOLD = quieto ? 3000 : 1400;
    const TURN = quieto ? 1 : 500;
    const colores = baldes.map((b) => ({ bg: rgb(b.bg), ink: rgb(b.ink) }));

    // Geometría (unidades de diseño)
    let u = 1, sw = 1440, sh = 900, R = 430, big = 470, small = 292, cx = 720, cy = -12, D = 974;
    let retrato = false;

    const posicionar = (el: HTMLElement | null, x: number, y: number) => {
      if (!el) return;
      el.style.left = `${x * u}px`;
      el.style.top = `${y * u}px`;
    };

    const ajustarTitulo = (ancho: number) => {
      const t = titulo.current;
      if (!t) return;
      t.style.fontSize = "100px";
      const medido = t.getBoundingClientRect().width || 1;
      t.style.fontSize = `${(100 * ancho * u) / medido}px`;
    };

    const ponerProp = (el: HTMLDivElement | null, clave: Prop, x: number, y: number, w: number, giro: number) => {
      if (!el) return;
      const [bx, by, bw, bh] = CAJAS[clave];
      const s = w / bw;
      el.style.width = `${w * u}px`;
      el.style.height = `${bh * s * u}px`;
      el.style.backgroundSize = `${HOJA[0] * s * u}px ${HOJA[1] * s * u}px`;
      el.style.backgroundPosition = `${-bx * s * u}px ${-by * s * u}px`;
      el.style.transform = `translate(${x * u}px, ${y * u}px) rotate(${giro}deg)`;
    };

    const maquetar = () => {
      const W = sec.clientWidth;
      const H = sec.clientHeight;
      const encabezado = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--alto-encabezado")) || 64;
      retrato = W / H < 0.9;
      if (!retrato) {
        u = H < 560 ? Math.min(W / 1440, H / 770) : Math.min(W / 1440, H / 900);
        sw = 1440;
        sh = 900;
        R = 430;
        big = 470;
        small = 292;
      } else {
        u = Math.min(W / 390, H / 760);
        sw = 390;
        sh = H / u;
        R = 222;
        big = 262;
        small = 158;
      }
      sec.style.setProperty("--u", `${u}px`);
      sec.style.setProperty("--hs", `${sh}`);
      sec.classList.toggle("hl-retrato", retrato);
      esc.style.width = `${sw * u}px`;
      esc.style.height = `${sh * u}px`;

      let bowlY: number;
      if (!retrato) {
        bowlY = 418;
        posicionar(ceja.current, 158, 392);
        posicionar(sabor.current, 190, 432);
        posicionar(precioEl.current, 190, 522);
        posicionar(boton.current, 190, 566);
        posicionar(titulo.current, 190, 632);
        posicionar(nota.current, 720, 884);
        ajustarTitulo(1062);
      } else {
        // Bowl, etiquetas, precio, botón y título apilados entre la barra de arriba y las cucharas
        const arriba = 82 + encabezado / u;
        const stackH = big + 22 + 196 + 20 + 40;
        const avail = sh - 70 - arriba;
        bowlY = arriba + Math.max(0, (avail - stackH) * 0.45) + big / 2;
        const copyTop = bowlY + big / 2 + 22;
        const titleTop = copyTop + 196;
        posicionar(ceja.current, 0, copyTop);
        posicionar(sabor.current, 0, copyTop + 28);
        posicionar(precioEl.current, 0, copyTop + 102);
        posicionar(boton.current, 0, copyTop + 136);
        posicionar(titulo.current, 0, titleTop);
        // la nota va debajo del título (abajo están las cucharas)
        posicionar(nota.current, 195, titleTop + 54);
        ajustarTitulo(350);
      }
      cx = sw / 2;
      cy = bowlY - R;
      D = (2 * R) / BAND;

      // Anillo de mármol (la máscara deja solo la banda)
      const k = D / (2 * ANILLO.ro);
      const ri = (D / 2) * (ANILLO.ri / ANILLO.ro) * u;
      const ro = (D / 2) * u;
      for (const el of [anillo.current, anilloSombra.current]) {
        if (!el) continue;
        el.style.width = el.style.height = `${D * u}px`;
      }
      if (anillo.current) {
        const a = anillo.current.style;
        a.backgroundSize = `${1024 * k * u}px ${1024 * k * u}px`;
        a.backgroundPosition = `${(D / 2 - ANILLO.c * k) * u}px ${(D / 2 - ANILLO.c * k) * u}px`;
        const m = `radial-gradient(circle closest-side, transparent ${ri - 1}px, #000 ${ri + 0.5}px, #000 ${ro - 1.5}px, transparent ${ro}px)`;
        a.maskImage = m;
        a.webkitMaskImage = m;
      }
      if (anilloSombra.current) {
        const s = anilloSombra.current.style;
        s.background = `radial-gradient(circle closest-side, transparent ${ri - 10 * u}px, rgba(25,12,45,.16) ${ri + 6 * u}px, rgba(25,12,45,.16) ${ro - 4 * u}px, transparent ${ro + 14 * u}px)`;
        s.transform = `translate(${(cx - D / 2) * u}px, ${(cy - D / 2 + 10) * u}px)`;
      }

      // Bowls: el visible mide exactamente «big»
      const lado = big / COUPE_FILL;
      bowls.current.forEach((b) => {
        if (b) b.style.width = b.style.height = `${lado * u}px`;
      });
      sombras.current.forEach((s) => {
        if (s) s.style.width = s.style.height = `${1.12 * big * u}px`;
      });

      // Utilería fija (no gira con el anillo)
      const [cono, frutillas, limon, cucharaI, cucharaD] = props.current;
      if (!retrato) {
        ponerProp(cono, "cono", -34, 168, 190, -14);
        ponerProp(frutillas, "frutillas", 34, 340, 118, 0);
        ponerProp(limon, "limon", 1238, 360, 168, 0);
        ponerProp(cucharaI, "cucharaI", 86, 760, 210, 0);
        ponerProp(cucharaD, "cucharaD", 1146, 760, 210, 0);
      } else {
        const c = bowlY;
        const t = Math.max(bowlY + big / 2 + 22 + 196, sh - 170);
        ponerProp(cono, "cono", -50, c + 150, 104, -14);
        ponerProp(frutillas, "frutillas", -26, c + 250, 70, 0);
        ponerProp(limon, "limon", 312, c + 170, 96, 0);
        ponerProp(cucharaI, "cucharaI", -44, t + 62, 150, 0);
        ponerProp(cucharaD, "cucharaD", 284, t + 62, 150, 0);
      }
    };

    // Posición continua P: la parte entera cuenta los pasos (sin volver a cero, así el mármol no salta)
    let base = 0;
    let dir = 1;
    let inicio = 0;
    let previo = 0;
    let P = 0;
    let mostrado = -1;

    const pintar = () => {
      const pasos = Math.floor(P);
      const t = P - pasos;
      const idx = ((pasos % N) + N) % N;
      const sig = (idx + 1) % N;

      // Bowls sobre el anillo
      for (let i = 0; i < N; i++) {
        let diff = (((i - P) % N) + N) % N;
        if (diff >= N / 2) diff -= N;
        const ang = ((90 - diff * PASO) * Math.PI) / 180;
        const x = cx + R * Math.cos(ang);
        const y = cy + R * Math.sin(ang);
        const ad = Math.abs(diff);
        const escala = ad <= 1 ? 1 + (small / big - 1) * ad : small / big - (ad - 1) * 0.08;
        const giro = (P - i) * PASO;
        const z = 4 + Math.round(100 - ad * 20);
        const lado = big / COUPE_FILL;
        const b = bowls.current[i];
        if (b) {
          b.style.transform = `translate(${(x - lado / 2) * u}px, ${(y - lado / 2) * u}px) scale(${escala}) rotate(${giro}deg)`;
          b.style.zIndex = String(z);
        }
        const s = sombras.current[i];
        if (s) {
          const ls = 1.12 * big;
          s.style.transform = `translate(${(x - ls / 2) * u}px, ${(y - ls / 2 + 0.05 * big * escala) * u}px) scale(${escala})`;
          s.style.zIndex = String(z - 1);
        }
      }
      if (anillo.current) anillo.current.style.transform = `translate(${(cx - D / 2) * u}px, ${(cy - D / 2) * u}px) rotate(${P * PASO}deg)`;

      // Colores: de este sabor al siguiente (o al anterior si se va para atrás)
      const desde = dir > 0 ? colores[idx] : colores[(idx + 1) % N];
      const hacia = dir > 0 ? colores[sig] : colores[idx];
      const tt = dir > 0 ? t : 1 - t;
      const bg = mezclar(desde.bg, hacia.bg, tt);
      const ink = mezclar(desde.ink, hacia.ink, tt);
      sec.style.setProperty("--bg", bg);
      sec.style.setProperty("--ink", ink);
      sec.style.backgroundColor = bg;

      // Nombre: el viejo sube y se va, el nuevo entra desde abajo (avance del giro de 0 a 1)
      const avance = dir > 0 ? t : t === 0 ? 0 : 1 - t;
      const nuevo = avance >= 0.5;
      const frente = nuevo ? (dir > 0 ? sig : idx) : dir > 0 ? idx : (idx + 1) % N;
      actual.current = frente;
      if (frente !== mostrado && sabor.current) {
        mostrado = frente;
        sabor.current.innerHTML = baldes[frente].lineas.join("<br>");
        if (precioEl.current) precioEl.current.textContent = precioRef.current(baldes[frente].producto.precio);
        if (boton.current) {
          const p = baldes[frente].producto;
          boton.current.setAttribute("aria-label", `Agregar al ticket: ${p.nombre}, ${precioRef.current(p.precio)}`);
          boton.current.disabled = p.disponible === false;
          boton.current.textContent = p.disponible === false ? "SIN STOCK" : "AGREGAR";
        }
      }
      const fase = nuevo ? 1 - avance : avance;
      for (const el of [sabor.current, precioEl.current]) {
        if (!el) continue;
        el.style.opacity = String(1 - 2 * fase);
        el.style.transform = `translateY(${(nuevo ? 1 : -1) * 2 * fase * 8 * u}px)`;
      }
    };

    let raf = 0;
    let visible = false;
    const cuadro = (ahora: number) => {
      raf = requestAnimationFrame(cuadro);
      // Pestaña en segundo plano: se retoma desde una pausa, sin saltar
      if (previo && ahora - previo > 250) inicio += ahora - previo;
      previo = ahora;
      // Flechas: arrancan el giro ya, en el sentido pedido
      if (pedido.current && ahora - inicio < HOLD) {
        dir = pedido.current;
        inicio = ahora - HOLD;
        pedido.current = 0;
      }
      const e = ahora - inicio;
      if (e < HOLD) P = base;
      else if (e < HOLD + TURN) P = base + dir * suave((e - HOLD) / TURN);
      else {
        base += dir;
        inicio += HOLD + TURN;
        P = base;
        dir = 1;
      }
      pintar();
    };
    const arrancar = () => {
      if (raf || !visible) return;
      previo = 0;
      inicio = performance.now();
      raf = requestAnimationFrame(cuadro);
    };
    const parar = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    // Carga: bowls, anillo, utilería y letras; recién ahí se muestra y empieza
    let vivo = true;
    const cargar = (src: string) =>
      new Promise<void>((ok) => {
        const im = new Image();
        im.crossOrigin = "anonymous";
        im.onload = im.onerror = () => ok();
        im.src = src;
      });
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) arrancar();
        else parar();
      },
      { threshold: 0.05 },
    );
    const ro = new ResizeObserver(() => {
      maquetar();
      pintar();
    });
    Promise.all([
      ...baldes.map((b) => cargar(urlMedio("imagenes", b.producto.imagen))),
      cargar(rutaAdorno("helado-anillo.webp")),
      cargar(rutaAdorno("helado-utileria.webp")),
      document.fonts?.load ? document.fonts.load('400 100px "Dela Gothic One"').then(() => document.fonts.ready) : Promise.resolve(),
    ]).then(() => {
      if (!vivo) return;
      maquetar();
      pintar();
      sec.classList.add("hl-listo");
      ro.observe(sec);
      io.observe(sec);
    });

    return () => {
      vivo = false;
      parar();
      io.disconnect();
      ro.disconnect();
    };
  }, [baldes, N]);

  if (N < 2) return null;
  const primero = baldes[0];

  const agregarActual = () => {
    const b = baldes[actual.current];
    if (!b || b.producto.disponible === false) return;
    if (boton.current) lanzarVuelo(boton.current.getBoundingClientRect(), urlMedio("imagenes", b.producto.imagen));
    agregar(b.producto.id);
  };
  const mover = (d: 1 | -1) => {
    sonar("pestana");
    pedido.current = d;
  };

  return (
    <section
      id="helados"
      ref={seccion}
      aria-label="Helados Mundo Helado"
      className="hl sin-cortina tono-fijo"
      style={{ "--bg": primero.bg, "--ink": primero.ink, backgroundColor: primero.bg } as React.CSSProperties}
    >
      <div className="hl-ondas" aria-hidden />
      <div className="hl-escena" ref={escena}>
        <div className="hl-anillo-sombra" ref={anilloSombra} aria-hidden />
        <div className="hl-anillo" ref={anillo} aria-hidden style={{ backgroundImage: `url(${rutaAdorno("helado-anillo.webp")})` }} />
        <h2 className="hl-titulo" ref={titulo}>
          MUNDO HELADO
        </h2>
        {baldes.map((b, i) => (
          <Fragment key={b.id}>
            <div className="hl-bowl-sombra" ref={(el) => void (sombras.current[i] = el)} aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios */}
            <img className="hl-bowl" ref={(el) => void (bowls.current[i] = el)} src={urlMedio("imagenes", b.producto.imagen)} alt="" decoding="async" />
          </Fragment>
        ))}
        {PROPS.map((p, i) => (
          <div
            key={p}
            className="hl-prop"
            ref={(el) => void (props.current[i] = el)}
            aria-hidden
            style={{ backgroundImage: `url(${rutaAdorno("helado-utileria.webp")})` }}
          />
        ))}
        <div className="hl-ceja" ref={ceja}>
          ARTESANALES
        </div>
        <p className="hl-sabor" ref={sabor}>
          {primero.lineas.map((l, i) => (
            <Fragment key={l}>
              {i > 0 && <br />}
              {l}
            </Fragment>
          ))}
        </p>
        <p className="hl-precio" ref={precioEl}>
          {precio(primero.producto.precio)}
        </p>
        <button type="button" className="hl-comprar" ref={boton} onClick={agregarActual} aria-label={`Agregar al ticket: ${primero.producto.nombre}`}>
          AGREGAR
        </button>
        <p className="hl-nota" ref={nota}>
          Baldes de 3 sabores · imágenes ilustrativas
        </p>
      </div>
      <div className="hl-vineta" aria-hidden />
      <button type="button" className="hl-nav hl-nav-ant" aria-label="Sabor anterior" onClick={() => mover(-1)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M19 12H5M11 6l-6 6 6 6" />
        </svg>
      </button>
      <button type="button" className="hl-nav hl-nav-sig" aria-label="Sabor siguiente" onClick={() => mover(1)}>
        <svg viewBox="0 0 24 24" aria-hidden>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>
    </section>
  );
}
