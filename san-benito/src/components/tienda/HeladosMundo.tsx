"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import type { Producto, Tienda } from "@/lib/tipos";
import { urlMedio } from "@/lib/formato";
import { sonar } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";

/**
 * Helados Mundo Helado: un anillo de mármol visto desde arriba (una bandeja giratoria) con un bowl
 * por balde. Cada 1,9 s el anillo gira un paso de 72°: el bowl del centro sale hacia arriba a la
 * izquierda y se achica, el de arriba a la derecha baja al centro y crece, y en el mismo movimiento
 * el fondo y las letras toman el color del sabor nuevo. Abajo, en grande, los tres sabores del balde
 * y el precio.
 *
 * Se puede girar a mano: con el mouse o el dedo se agarra el anillo y se lo hace girar; al soltar
 * se acomoda solo en el balde más cercano (con el envión del gesto). Tocar un bowl de los costados
 * lo trae al centro. Las flechas hacen lo mismo de a un paso.
 *
 * El botón «AGREGAR» suma el balde de adelante; si ya hay de ese balde en el ticket, en su lugar
 * aparecen − y + con la cantidad (como en los demás productos), así no hay que tocar uno por uno.
 *
 * Sigue el prompt «Gelato Lab: Marble Lazy-Susan Flavour Carousel Hero» (tiempos, curva, geometría,
 * colores y utilería), con los 4 baldes de la heladería.
 */

export const SABORES_HELADO = [
  { id: "balde-helado-chocolate-vainilla-granizado", sabores: ["CHOCOLATE", "VAINILLA", "GRANIZADO"], bg: "#F5D4BA", ink: "#5A3216" },
  { id: "balde-helado-dulce-de-leche-frutilla-postre", sabores: ["DULCE DE LECHE", "FRUTILLA", "POSTRE HELADO"], bg: "#9C8FD0", ink: "#34284A" },
  { id: "balde-helado-limon-crema-chocolate", sabores: ["LIMÓN", "CREMA", "CHOCOLATE"], bg: "#EBD98A", ink: "#2D2F63" },
  { id: "balde-helado-frutilla-vainilla-dulce-de-leche", sabores: ["FRUTILLA", "VAINILLA", "DULCE DE LECHE"], bg: "#E8A0B4", ink: "#4A1F33" },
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

/** Formas de cortar los tres sabores en renglones (la barra va al final de cada renglón). */
function cortes([a, b, c]: readonly string[]): string[][] {
  return [[`${a} / ${b} / ${c}`], [`${a} / ${b} /`, c], [`${a} /`, `${b} / ${c}`], [`${a} /`, `${b} /`, c]];
}

export default function HeladosMundo({ tienda }: { tienda: Tienda }) {
  const { agregar, quitar, cantidadDe, precio } = useCarrito();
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
  const medida = useRef<HTMLSpanElement>(null);
  const bowls = useRef<(HTMLImageElement | null)[]>([]);
  const sombras = useRef<(HTMLDivElement | null)[]>([]);
  const props = useRef<(HTMLDivElement | null)[]>([]);
  const ceja = useRef<HTMLDivElement>(null);
  const bajada = useRef<HTMLParagraphElement>(null);
  const precioEl = useRef<HTMLParagraphElement>(null);
  /** La caja del botón (agregar, o − cantidad +), que el bucle ubica. */
  const boton = useRef<HTMLDivElement>(null);
  const nota = useRef<HTMLParagraphElement>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const fondoSig = useRef<HTMLDivElement>(null);
  /** El balde que se ve al frente (el que agrega el botón). */
  const actual = useRef(0);
  /** El mismo, para dibujar el botón y la cantidad (cambia cuando los sabores no se ven). */
  const [frente, setFrente] = useState(0);
  /** Pedido de las flechas: −1 o +1 (lo toma el bucle). */
  const pedido = useRef(0);
  /** Al agregar o quitar, el giro solo espera un rato (así se ve la cantidad y se puede sumar otro). */
  const esperar = useRef(false);

  useEffect(() => {
    const sec = seccion.current;
    const esc = escena.current;
    if (!sec || !esc || N < 2) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // En el celu (pantalla táctil) el giro solo es más lento y con más pausa: en una pantalla chica
    // el mismo giro recorre mucho más en proporción y se siente brusco
    const tactil = window.matchMedia("(pointer: coarse)").matches;
    const HOLD = quieto ? 3000 : tactil ? 2200 : 1400;
    const TURN = quieto ? 1 : tactil ? 950 : 500;
    /** Después de mover a mano, espera un poco más antes de seguir solo. */
    const PAUSA = 3500;

    // Geometría (unidades de diseño)
    let u = 1, sw = 1440, sh = 900, R = 430, big = 470, small = 292, cx = 720, cy = -12, D = 974;
    let retrato = false;
    /** Sabores en grande: renglones, tamaño de letra (u) y alto de cada balde, según el lugar. */
    let tipo: { lineas: string[]; f: number }[] = [];
    let tituloX = 184, tituloY = 664, tituloW = 1072;
    /** Separación sabores → precio (unidades; todo el espaciado va en múltiplos de 8). */
    const PRECIO_GAP = 8;

    const posicionar = (el: HTMLElement | null, x: number, y: number) => {
      if (!el) return;
      el.style.left = `${x * u}px`;
      el.style.top = `${y * u}px`;
    };

    /**
     * Elige cómo cortar los sabores para que entren lo más grande posible en el lugar (ancho × alto,
     * en unidades). Para que no salte de tamaño entre un balde y otro, ninguno pasa de 1,2 veces el
     * más chico; con ese tamaño, se queda con la forma de menos renglones que entre.
     */
    const medirSabores = (ancho: number, alto: number, maximo: number) => {
      const m = medida.current;
      if (!m) return baldes.map((b) => ({ lineas: [b.sabores.join(" / ")], f: 32 }));
      m.style.fontSize = "100px";
      const ancho100 = (t: string) => {
        m.textContent = t;
        return m.getBoundingClientRect().width || 1;
      };
      // Con la letra a f·u px, un renglón que mide w px a 100 px ocupa w·f/100 px: entra si f ≤ 100·ancho/w
      const formas = baldes.map((b) =>
        cortes(b.sabores).map((lineas) => {
          const w = Math.max(...lineas.map(ancho100));
          return { lineas, f: Math.min((100 * ancho) / w, alto / lineas.length, maximo) };
        }),
      );
      const mejores = formas.map((fs) => Math.max(...fs.map((x) => x.f)));
      const tope = Math.min(...mejores) * 1.2;
      return formas.map((fs, i) => {
        const f = Math.min(mejores[i], tope);
        const entran = fs.filter((x) => x.f >= f - 0.5).sort((a, b) => a.lineas.length - b.lineas.length || b.f - a.f);
        return { lineas: entran[0]?.lineas ?? fs[0].lineas, f };
      });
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
      retrato = W / H < 0.9;
      if (!retrato) {
        u = H < 560 ? Math.min(W / 1440, H / 770) : Math.min(W / 1440, H / 900);
        sw = 1440;
        sh = 900;
        R = 430;
        big = 470;
        small = 292;
      } else {
        u = Math.min(W / 390, H / 650);
        sw = 390;
        sh = H / u;
      }
      sec.style.setProperty("--u", `${u}px`);
      sec.classList.toggle("hl-retrato", retrato);
      esc.style.width = `${sw * u}px`;
      esc.style.height = `${sh * u}px`;

      // Todo el espaciado en múltiplos de 8 (en unidades de diseño)
      let bowlY: number;
      let notaY: number;
      if (!retrato) {
        bowlY = 418;
        // Columna de la izquierda: marca (16 de alto), 24, «balde de 3 sabores» (2 × 24), 24, botón (64)
        posicionar(ceja.current, 160, 440);
        posicionar(bajada.current, 192, 480);
        posicionar(boton.current, 192, 552);
        // Abajo, centrados: 16 debajo del bowl los sabores en grande (hasta 112), 8 y el precio
        tituloX = 184;
        tituloW = 1072;
        tituloY = bowlY + big / 2 + 16;
        tipo = medirSabores(tituloW, 112, 100);
        notaY = 864;
      } else {
        // Bowl, marca, botón, sabores y precio apilados debajo de las flechas (16 + 48 + 16)
        const arriba = 80;
        // Debajo del bowl: 24 aire, marca 16, 8, bajada 16, 16, botón 56, 24, sabores hasta 104,
        // 8, precio 40, 16, nota 16 y 16 de margen
        const debajo = 24 + 16 + 8 + 16 + 16 + 56 + 24 + 104 + 8 + 40 + 16 + 16 + 16;
        const avail = sh - arriba;
        big = Math.max(184, Math.min(264, avail - debajo));
        R = (222 * big) / 262;
        small = (158 * big) / 262;
        bowlY = arriba + Math.max(0, (avail - big - debajo) * 0.45) + big / 2;
        const abajo = bowlY + big / 2;
        posicionar(ceja.current, 0, abajo + 24);
        posicionar(bajada.current, 0, abajo + 48);
        posicionar(boton.current, 0, abajo + 80);
        tituloX = 16;
        tituloW = 358;
        tituloY = abajo + 160;
        tipo = medirSabores(tituloW, 104, 44);
        notaY = abajo + 328;
      }
      posicionar(nota.current, sw / 2, notaY);
      if (titulo.current) {
        titulo.current.style.left = `${tituloX * u}px`;
        titulo.current.style.top = `${tituloY * u}px`;
        titulo.current.style.width = `${tituloW * u}px`;
      }
      if (precioEl.current) {
        precioEl.current.style.left = `${tituloX * u}px`;
        precioEl.current.style.width = `${tituloW * u}px`;
      }
      mostrado = -1; // vuelve a escribir los sabores con el tamaño nuevo
      fondoDe = -1;
      sucio = true;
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
        ponerProp(cucharaI, "cucharaI", 40, 784, 210, 0);
        ponerProp(cucharaD, "cucharaD", 1192, 784, 210, 0);
      } else {
        const c = bowlY;
        // Frutillas al costado del bowl (abajo taparían los sabores) y cucharas asomando por abajo,
        // siempre debajo de la nota (8 de aire)
        const cucharas = Math.max(sh - 72, notaY + 24);
        ponerProp(cono, "cono", -48, c + 152, 104, -14);
        ponerProp(frutillas, "frutillas", -24, c + 40, 64, 0);
        ponerProp(limon, "limon", 312, c + 168, 96, 0);
        ponerProp(cucharaI, "cucharaI", -64, cucharas, 120, 0);
        ponerProp(cucharaD, "cucharaD", 328, cucharas, 120, 0);
      }
      // Si no asoman al menos 40 de las cucharas (celus bajitos), mejor no ponerlas
      const sinCucharas = retrato && Math.max(sh - 72, notaY + 24) > sh - 40;
      for (const el of [cucharaI, cucharaD]) if (el) el.style.display = sinCucharas ? "none" : "";
    };

    // Posición continua P: la parte entera cuenta los pasos (sin volver a cero, así el mármol no salta)
    let P = 0;
    /** Velocidad en pasos por segundo (para que soltar o tocar siga el movimiento sin saltos). */
    let V = 0;
    /** A dónde va el anillo cuando se lo arrastra o se acomoda. */
    let obj = 0;
    let mostrado = -1;
    // Lo último que se dibujó: si nada cambió, no se toca el DOM (en el celu cada escritura cuesta)
    let pintadoEn = NaN;
    let sucio = true;
    let fondoDe = -1;
    let fondoOpacidad = "";
    const zs: number[] = [];

    const pintar = () => {
      pintadoEn = P;
      sucio = false;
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
        const s = sombras.current[i];
        if (b) b.style.transform = `translate(${(x - lado / 2) * u}px, ${(y - lado / 2) * u}px) scale(${escala}) rotate(${giro}deg)`;
        if (s) {
          const ls = 1.12 * big;
          s.style.transform = `translate(${(x - ls / 2) * u}px, ${(y - ls / 2 + 0.05 * big * escala) * u}px) scale(${escala})`;
        }
        if (zs[i] !== z) {
          zs[i] = z;
          if (b) b.style.zIndex = String(z);
          if (s) s.style.zIndex = String(z - 1);
        }
      }
      if (anillo.current) anillo.current.style.transform = `translate(${(cx - D / 2) * u}px, ${(cy - D / 2) * u}px) rotate(${P * PASO}deg)`;

      // Fondo: dos capas con el color de este balde y el del siguiente; la de arriba se funde por
      // opacidad (eso lo hace la placa de video sin volver a pintar la pantalla en cada cuadro)
      if (fondoDe !== idx) {
        fondoDe = idx;
        if (fondo.current) fondo.current.style.backgroundColor = baldes[idx].bg;
        if (fondoSig.current) fondoSig.current.style.backgroundColor = baldes[sig].bg;
      }
      const op = t.toFixed(3);
      if (op !== fondoOpacidad && fondoSig.current) {
        fondoOpacidad = op;
        fondoSig.current.style.opacity = op;
      }

      // Sabores y precio: el viejo sube y se va, el nuevo entra desde abajo
      const nuevo = t >= 0.5;
      const frente = nuevo ? sig : idx;
      actual.current = frente;
      if (frente !== mostrado) {
        mostrado = frente;
        const b = baldes[frente];
        const forma = tipo[frente];
        // Letras y botón toman el color del balde de adelante (cambian cuando los sabores no se ven)
        sec.style.setProperty("--bg", b.bg);
        sec.style.setProperty("--ink", b.ink);
        if (titulo.current && forma) {
          const t = titulo.current;
          t.innerHTML = forma.lineas.map((l) => l.replace(/&/g, "&amp;").replace(/</g, "&lt;")).join("<br>");
          let f = forma.f;
          t.style.fontSize = `${f * u}px`;
          // Por las dudas (una letra que terminó de cargar después de medir): nunca más ancho que el lugar
          const rango = document.createRange();
          rango.selectNodeContents(t);
          const ancho = rango.getBoundingClientRect().width;
          if (ancho > tituloW * u) {
            f *= ((tituloW * u) / ancho) * 0.98;
            t.style.fontSize = `${f * u}px`;
          }
          if (precioEl.current) precioEl.current.style.top = `${(tituloY + forma.lineas.length * f + PRECIO_GAP) * u}px`;
        }
        if (precioEl.current) precioEl.current.textContent = precioRef.current(b.producto.precio);
        setFrente(frente);
      }
      const fase = nuevo ? 1 - t : t;
      for (const el of [titulo.current, precioEl.current]) {
        if (!el) continue;
        el.style.opacity = String(Math.max(0, 1 - 2 * fase));
        el.style.transform = `translateY(${(nuevo ? 1 : -1) * 2 * fase * 10 * u}px)`;
      }
    };

    // ---- Movimiento: solo (pausa + giro), a mano (arrastre) o acomodándose (al soltar / flechas) ----
    // A mano y al acomodarse, el anillo sigue un resorte: arranca con la velocidad que traía (la del
    // dedo al soltar) y frena de a poco, sin saltos ni arranques bruscos.
    type Modo = { tipo: "solo"; base: number; inicio: number } | { tipo: "mano" } | { tipo: "va" };
    let modo: Modo = { tipo: "solo", base: 0, inicio: 0 };
    const resorte = (dt: number, k: number, c: number) => {
      let resto = Math.min(dt, 0.05);
      while (resto > 1e-6) {
        const h = Math.min(resto, 0.004);
        V += (k * (obj - P) - c * V) * h;
        P += V * h;
        resto -= h;
      }
    };
    const ir = (hasta: number) => {
      obj = hasta;
      if (quieto) {
        P = hasta;
        V = 0;
        modo = { tipo: "solo", base: hasta, inicio: performance.now() + PAUSA };
      } else modo = { tipo: "va" };
    };

    let raf = 0;
    let visible = false;
    let previo = 0;
    const cuadro = (ahora: number) => {
      raf = requestAnimationFrame(cuadro);
      const dt = previo ? (ahora - previo) / 1000 : 0;
      // Pestaña en segundo plano: se retoma desde una pausa, sin saltar
      if (previo && ahora - previo > 250 && modo.tipo === "solo") modo.inicio += ahora - previo;
      previo = ahora;
      if (esperar.current) {
        esperar.current = false;
        if (modo.tipo === "solo" && ahora - modo.inicio < HOLD) modo.inicio = ahora + PAUSA;
      }
      if (pedido.current && modo.tipo !== "mano") {
        ir(Math.round(modo.tipo === "va" ? obj : P) + pedido.current);
        pedido.current = 0;
      }
      if (modo.tipo === "solo") {
        const e = ahora - modo.inicio;
        let nuevo: number;
        if (e < HOLD) nuevo = modo.base;
        else if (e < HOLD + TURN) nuevo = modo.base + suave((e - HOLD) / TURN);
        else {
          modo.base += 1;
          modo.inicio += HOLD + TURN;
          nuevo = modo.base;
        }
        V = dt > 0 && dt < 0.25 ? (nuevo - P) / dt : 0;
        P = nuevo;
      } else if (modo.tipo === "mano") {
        // Sigue al dedo casi al instante, pero filtra los saltitos del táctil
        resorte(dt, 1600, 80);
      } else {
        resorte(dt, 90, 19);
        if (Math.abs(obj - P) < 0.0015 && Math.abs(V) < 0.03) {
          P = obj;
          V = 0;
          modo = { tipo: "solo", base: obj, inicio: ahora + PAUSA };
        }
      }
      if (sucio || P !== pintadoEn) pintar();
    };
    const arrancar = () => {
      if (raf || !visible) return;
      previo = 0;
      if (modo.tipo === "solo") modo.inicio = performance.now();
      raf = requestAnimationFrame(cuadro);
    };
    const parar = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    // ---- Arrastre con el mouse o el dedo: el anillo gira alrededor de su centro ----
    // Lejos del centro del anillo se lo agarra y se lo gira (ángulo); cerca del centro el ángulo
    // salta mucho con poco movimiento, así que ahí el gesto se toma de costado (arrastrar a la derecha
    // mueve los baldes a la derecha, un paso cada tramo de anillo).
    let arrastre: {
      id: number;
      a0: number;
      p0: number;
      x0: number;
      y0: number;
      giro: boolean;
      movio: boolean;
    } | null = null;
    const centro = () => {
      const r = esc.getBoundingClientRect();
      return { x: r.left + cx * u, y: r.top + cy * u };
    };
    const angulo = (x: number, y: number) => {
      const c = centro();
      return (Math.atan2(y - c.y, x - c.x) * 180) / Math.PI;
    };
    const lejosDelCentro = (x: number, y: number) => {
      const c = centro();
      return Math.hypot(x - c.x, y - c.y) >= 0.55 * R * u;
    };
    const posicionDelGesto = (a: NonNullable<typeof arrastre>, x: number, y: number) => {
      if (!a.giro) return a.p0 - (x - a.x0) / ((R * PASO * Math.PI) / 180) / u;
      let da = angulo(x, y) - a.a0;
      if (da > 180) da -= 360;
      if (da < -180) da += 360;
      return a.p0 + da / PASO;
    };
    /** El bowl debajo del puntero (por geometría: los bowls no reciben eventos). */
    const bowlEn = (x: number, y: number) => {
      const r = esc.getBoundingClientRect();
      const px = (x - r.left) / u;
      const py = (y - r.top) / u;
      let mejor: number | null = null;
      for (let i = 0; i < N; i++) {
        let diff = (((i - P) % N) + N) % N;
        if (diff >= N / 2) diff -= N;
        const ang = ((90 - diff * PASO) * Math.PI) / 180;
        const ad = Math.abs(diff);
        const escala = ad <= 1 ? 1 + (small / big - 1) * ad : small / big - (ad - 1) * 0.08;
        if (Math.hypot(px - (cx + R * Math.cos(ang)), py - (cy + R * Math.sin(ang))) <= (big / 2) * escala) {
          if (mejor === null || Math.abs(diff) < Math.abs(mejor)) mejor = diff;
        }
      }
      return mejor;
    };
    const alBajar = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest("button, a")) return;
      arrastre = {
        id: e.pointerId,
        a0: 0,
        p0: P,
        x0: e.clientX,
        y0: e.clientY,
        // Con el dedo siempre de costado (es lo natural en el celu); con el mouse, girando el anillo
        giro: e.pointerType !== "touch" && lejosDelCentro(e.clientX, e.clientY),
        movio: false,
      };
    };
    const alMover = (e: PointerEvent) => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      if (!arrastre.movio) {
        if (Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) < 6) return;
        arrastre.movio = true;
        // Desde acá el gesto es del anillo (en el celu, el desplazamiento vertical sigue siendo de la página)
        try {
          sec.setPointerCapture(e.pointerId);
        } catch {
          /* sin captura igual funciona */
        }
        sec.classList.add("hl-arrastrando");
        // Se agarra desde donde está ahora (aunque estuviera girando solo): sin saltos
        arrastre.p0 = P;
        arrastre.x0 = e.clientX;
        arrastre.y0 = e.clientY;
        arrastre.a0 = angulo(e.clientX, e.clientY);
        // Agarrarlo lo frena (como una bandeja de verdad)
        V = 0;
        modo = { tipo: "mano" };
      }
      obj = posicionDelGesto(arrastre, e.clientX, e.clientY);
      if (!raf) {
        P = obj;
        pintar();
      }
    };
    const alSoltar = (e: PointerEvent) => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const a = arrastre;
      arrastre = null;
      sec.classList.remove("hl-arrastrando");
      if (!a.movio) {
        // Un toque: si fue sobre un bowl de los costados, viene al centro
        const diff = bowlEn(e.clientX, e.clientY);
        if (diff !== null && Math.round(diff) !== 0) {
          sonar("pestana");
          ir(Math.round(P) + Math.round(diff));
        }
        return;
      }
      // Soltó: sigue con el envión que traía y se acomoda en el balde más cercano a donde llegaría
      let hasta = Math.round(P + V * 0.25);
      // Un golpecito rápido de costado siempre pasa al balde siguiente (como en cualquier carrusel)
      if (hasta === Math.round(a.p0) && Math.abs(V) > 1) hasta += Math.sign(V);
      hasta = Math.max(Math.round(P) - 2, Math.min(Math.round(P) + 2, hasta));
      if (hasta !== Math.round(a.p0)) sonar("pestana");
      ir(hasta);
      if (!raf) {
        P = hasta;
        pintar();
      }
    };
    const alCancelar = (e: PointerEvent) => {
      if (!arrastre || e.pointerId !== arrastre.id) return;
      const movio = arrastre.movio;
      arrastre = null;
      sec.classList.remove("hl-arrastrando");
      if (movio) ir(Math.round(P));
    };
    sec.addEventListener("pointerdown", alBajar);
    sec.addEventListener("pointermove", alMover);
    sec.addEventListener("pointerup", alSoltar);
    sec.addEventListener("pointercancel", alCancelar);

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
    const rehacer = () => {
      maquetar();
      pintar();
    };
    const ro = new ResizeObserver(rehacer);
    // Si una letra termina de cargar más tarde, se vuelve a medir con la letra de verdad
    document.fonts?.addEventListener?.("loadingdone", rehacer);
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
      document.fonts?.removeEventListener?.("loadingdone", rehacer);
      sec.removeEventListener("pointerdown", alBajar);
      sec.removeEventListener("pointermove", alMover);
      sec.removeEventListener("pointerup", alSoltar);
      sec.removeEventListener("pointercancel", alCancelar);
    };
  }, [baldes, N]);

  if (N < 2) return null;
  const primero = baldes[0];
  const alFrente = (baldes[frente] ?? primero).producto;
  const cantidad = cantidadDe(alFrente.id);

  const agregarActual = () => {
    const b = baldes[actual.current];
    if (!b || b.producto.disponible === false) return;
    if (boton.current) lanzarVuelo(boton.current.getBoundingClientRect(), urlMedio("imagenes", b.producto.imagen));
    agregar(b.producto.id);
    esperar.current = true;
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
      aria-roledescription="carrusel"
      className="hl sin-cortina tono-fijo"
      style={{ "--bg": primero.bg, "--ink": primero.ink, backgroundColor: primero.bg } as React.CSSProperties}
    >
      <div className="hl-fondo" ref={fondo} aria-hidden style={{ backgroundColor: primero.bg }} />
      <div className="hl-fondo hl-fondo-sig" ref={fondoSig} aria-hidden />
      <div className="hl-escena" ref={escena}>
        <div className="hl-anillo-sombra" ref={anilloSombra} aria-hidden />
        <div className="hl-anillo" ref={anillo} aria-hidden style={{ backgroundImage: `url(${rutaAdorno("helado-anillo.webp")})` }} />
        <h2 className="hl-titulo" ref={titulo}>
          {primero.sabores.join(" / ")}
        </h2>
        <span className="hl-titulo hl-medida" ref={medida} aria-hidden />
        {baldes.map((b, i) => (
          <Fragment key={b.id}>
            <div className="hl-bowl-sombra" ref={(el) => void (sombras.current[i] = el)} aria-hidden />
            {/* eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios */}
            <img className="hl-bowl" ref={(el) => void (bowls.current[i] = el)} src={urlMedio("imagenes", b.producto.imagen)} alt="" decoding="async" draggable={false} />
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
          MUNDO HELADO
        </div>
        <p className="hl-bajada" ref={bajada}>
          BALDE DE <br />3 SABORES
        </p>
        <div className="hl-compra" ref={boton}>
          {cantidad === 0 || alFrente.disponible === false ? (
            <button
              type="button"
              className="hl-comprar"
              onClick={agregarActual}
              disabled={alFrente.disponible === false}
              aria-label={`Agregar al ticket: ${alFrente.nombre}, ${precio(alFrente.precio)}`}
            >
              {alFrente.disponible === false ? "SIN STOCK" : "AGREGAR"}
            </button>
          ) : (
            <div className="hl-cantidad" role="group" aria-label={`${alFrente.nombre} en el ticket`}>
              <button
                type="button"
                onClick={() => {
                  sonar("menu");
                  quitar(alFrente.id);
                  esperar.current = true;
                }}
                aria-label={`Quitar un ${alFrente.nombre}`}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M5 12h14" />
                </svg>
              </button>
              <span aria-live="polite">{cantidad}</span>
              <button type="button" onClick={agregarActual} aria-label={`Agregar otro ${alFrente.nombre}`}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </div>
          )}
        </div>
        <p className="hl-precio" ref={precioEl}>
          {precio(primero.producto.precio)}
        </p>
        <p className="hl-nota" ref={nota}>
          Arrastrá los baldes para girarlos · imágenes ilustrativas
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
