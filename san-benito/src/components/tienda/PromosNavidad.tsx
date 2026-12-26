"use client";

/**
 * Apartado «Promos de Navidad»: cada combo ocupa la pantalla entera y se arma solo la primera vez
 * que llega (caen el pan de miga, el fiambre y el queso sobre la tabla y lo termina un estallido de
 * chispas doradas). Todo lo que se mueve en la escena es un video ya hecho (remotion/scripts/
 * navidad.sh); el código solo mueve la interfaz. La página no se desplaza libre: la rueda, el dedo,
 * las flechas del teclado, las pestañas o la flecha de abajo pasan de a un combo.
 * Se abre desde la sección «Navidad» de la tienda o con un enlace (#promos-navidad o
 * #promos-navidad=3), y «atrás» la cierra.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { Producto, Tienda } from "@/lib/tipos";
import { urlMedio } from "@/lib/formato";
import { pausarDesplazamiento } from "@/lib/desplazamiento";
import { cambiarTema, useTema, type Tema } from "@/lib/tema";
import { useCarrito } from "./carrito";

export const PASILLO_NAVIDAD = "navidad";
const MARCA = "#promos-navidad";
const EVENTO = "sb:abrir-promos-navidad";
/** Segundo del video en que aparece el texto (en pleno estallido de chispas). */
const REVELAR = 2.0;
const PASO_MS = 800;
const ENTRE_PASOS_MS = 1100;

const ruta = (archivo: string) => `${process.env.NEXT_PUBLIC_BASE_NAVIDAD ?? "/navidad"}/${archivo}`;

/** Combos que tienen su video armado. Uno nuevo sin video se muestra con su foto. */
const CLIPS: Record<string, string> = {
  "promo-navidad-1": "n1",
  "promo-navidad-2": "n2",
  "promo-navidad-3": "n3",
  "promo-navidad-4": "n4",
  "promo-navidad-5": "n5",
};

export function promosNavidad(tienda: Tienda) {
  return tienda.productos.filter((p) => p.categoria === PASILLO_NAVIDAD && p.visible !== false);
}

export function abrirPromosNavidad(indice = 0) {
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: indice }));
}

/** «Promo Navidad N.º 1» → ["Promo Navidad", "N.º 1"]; otro nombre se parte por la mitad. */
function partesTitulo(nombre: string): [string, string] {
  const m = nombre.match(/^(.*?\S)\s+(N\.?\s?[º°o]\s*\d+|\d+)$/i);
  if (m) return [m[1], m[2]];
  const w = nombre.split(/\s+/);
  const mitad = Math.ceil(w.length / 2);
  return [w.slice(0, mitad).join(" "), w.slice(mitad).join(" ")];
}

export function etiquetaCombo(p: Producto, i: number) {
  const [, b] = partesTitulo(p.nombre);
  return /\d/.test(b) ? b : `N.º ${i + 1}`;
}

/** «Pan de miga x 100 + 500 g de queso» → «Pan de miga x 100. 500 g de queso.» */
function frases(descripcion: string) {
  return descripcion
    .split("+")
    .map((s) => s.trim().replace(/[.\s]+$/, ""))
    .filter(Boolean)
    .map((s) => `${s[0].toUpperCase()}${s.slice(1)}.`)
    .join(" ");
}

function indiceDelEnlace(n: number) {
  try {
    const h = window.location.hash;
    if (!h.startsWith(MARCA)) return null;
    const k = Number(h.slice(MARCA.length + 1));
    return Number.isInteger(k) && k >= 1 && k <= n ? k - 1 : 0;
  } catch {
    return null;
  }
}

const sinMarca = () => `${window.location.pathname}${window.location.search}`;

/* Celular (o pantalla angosta y parada): videos verticales y otra disposición */
const CONSULTA_CELU = "(max-width: 820px), (max-aspect-ratio: 3/4)";
function suscribirCelu(avisar: () => void) {
  const m = window.matchMedia(CONSULTA_CELU);
  m.addEventListener("change", avisar);
  return () => m.removeEventListener("change", avisar);
}
const useCelu = () => useSyncExternalStore(suscribirCelu, () => window.matchMedia(CONSULTA_CELU).matches, () => false);
const reducido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Sección dentro de la tienda: cada promo se ve ahí mismo ---------- */

type Fase = "quieto" | "armando" | "listo";

/** Archivos de un combo según el formato (compu o celu) y el modo de la página. */
const archivo = (clip: string, f: "h" | "v", tema: Tema, final: string) => ruta(`${clip}-${f}${tema === "oscuro" ? "" : "-claro"}${final}`);

export function NavidadDestacada({ tienda }: { tienda: Tienda }) {
  const { precio, sumar, cantidadDe } = useCarrito();
  const productos = useMemo(() => promosNavidad(tienda), [tienda]);
  const tema = useTema();
  const celu = useCelu();
  const f = celu ? "v" : "h";
  const [sel, setSel] = useState(0);
  const [fase, setFase] = useState<Fase>("quieto");
  // El modo y el formato con que se armó: si cambian a mitad del armado, queda el combo armado
  const [armadoCon, setArmadoCon] = useState("");
  const [visto, setVisto] = useState(false);
  const [cantidad, setCantidad] = useState(1);
  const [agregado, setAgregado] = useState(false);
  const seccion = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const hay = tienda.secciones.navidad && productos.length > 0;

  // La primera vez que la franja aparece en pantalla, el combo elegido se arma solo
  useEffect(() => {
    const el = seccion.current;
    if (!el || visto) return;
    const ob = new IntersectionObserver(
      (e) => {
        if (e.some((x) => x.isIntersecting)) {
          setVisto(true);
          ob.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    ob.observe(el);
    return () => ob.disconnect();
  }, [visto, hay]);

  // Armar el combo elegido: video desde el principio y, al terminar, la foto del combo armado
  useEffect(() => {
    const v = video.current;
    if (!visto || !v) return;
    let vivo = true;
    const clave = `${tema}|${f}`;
    const terminar = () => vivo && setFase("listo");
    if (reducido()) {
      terminar();
      return;
    }
    const falla = window.setTimeout(terminar, 9000);
    v.onplaying = () => {
      if (!vivo) return;
      window.clearTimeout(falla);
      setArmadoCon(clave);
      setFase("armando");
    };
    v.onended = terminar;
    try {
      v.currentTime = 0;
    } catch {
      // sin datos todavía
    }
    v.play()?.catch(terminar);
    return () => {
      vivo = false;
      window.clearTimeout(falla);
      v.onplaying = null;
      v.onended = null;
    };
    // Solo al elegir otro combo o al aparecer la franja (el modo y el formato no lo vuelven a armar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, visto]);

  if (!hay) return null;
  const p = productos[Math.min(sel, productos.length - 1)];
  const clip = CLIPS[p.id];
  const desde = Math.min(...productos.map((x) => x.precio));
  const { navidadTitulo, navidadTexto } = tienda.textos;
  const faseVista: Fase = fase === "armando" && armadoCon !== `${tema}|${f}` ? "listo" : fase;
  const enTicket = cantidadDe(p.id);

  const elegir = (i: number) => {
    if (i === sel) return;
    setSel(i);
    setFase("quieto");
    setCantidad(1);
    setAgregado(false);
    setVisto(true);
  };
  const agregar = () => {
    sumar(p.id, cantidad);
    setAgregado(true);
    window.setTimeout(() => setAgregado(false), 1600);
  };

  return (
    <section ref={seccion} id="navidad" aria-labelledby="titulo-navidad" className="pn-destacada scroll-mt-16">
      <div className={`pn-destacada-escena pn-${faseVista}`}>
        {clip ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- primer cuadro del video */}
            <img className="pn-inicio" src={archivo(clip, f, tema, "-inicio.webp")} alt="" decoding="async" />
            <video
              ref={video}
              key={`${clip}-${f}-${tema}`}
              className="pn-video"
              src={archivo(clip, f, tema, ".mp4")}
              muted
              playsInline
              preload={visto ? "auto" : "none"}
              aria-hidden="true"
            />
            {/* eslint-disable-next-line @next/next/no-img-element -- último cuadro del video */}
            <img className="pn-fin" src={archivo(clip, f, tema, "-fin.webp")} alt={`${p.nombre}: ${p.descripcion}`} decoding="async" />
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios
          <img className="pn-fin pn-solo" src={urlMedio("imagenes", p.imagen)} alt={p.nombre} decoding="async" />
        )}
        {p.fotoIlustrativa && <span className="pn-destacada-ilustrativa">Imagen ilustrativa</span>}
      </div>

      <div className="pn-destacada-cabeza">
        <p className="pn-destacada-antetitulo">Navidad</p>
        <h2 id="titulo-navidad" className="titulo-seccion pn-destacada-titulo">
          {navidadTitulo}
        </h2>
        {navidadTexto && <p className="pn-destacada-texto">{navidadTexto}</p>}
        <p className="pn-destacada-dato">
          {productos.length === 1 ? "1 combo" : `${productos.length} combos`} · desde {precio(desde)}
        </p>
      </div>

      {productos.length > 1 && (
        <ul className="pn-destacada-combos" aria-label="Elegí una promo">
          {productos.map((x, i) => (
            <li key={x.id}>
              <button type="button" aria-pressed={i === sel} aria-label={x.nombre} onClick={() => elegir(i)}>
                {etiquetaCombo(x, i)}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="pn-destacada-combo" aria-live="polite">
        <h3 className="pn-destacada-nombre">{p.nombre}</h3>
        {p.descripcion && <p className="pn-destacada-lleva">{frases(p.descripcion)}</p>}
        <p className="pn-destacada-precio">{precio(p.precio)}</p>
        {p.disponible ? (
          <div className="pn-destacada-fila">
            <div className="pn-paso">
              <button type="button" aria-label="Uno menos" disabled={cantidad <= 1} onClick={() => setCantidad((c) => Math.max(1, c - 1))}>
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M3 9h12" />
                </svg>
              </button>
              <span aria-label={`Cantidad: ${cantidad}`}>{cantidad}</span>
              <button type="button" aria-label="Uno más" disabled={cantidad >= 9} onClick={() => setCantidad((c) => Math.min(9, c + 1))}>
                <svg viewBox="0 0 18 18" aria-hidden="true">
                  <path d="M3 9h12M9 3v12" />
                </svg>
              </button>
            </div>
            <button type="button" className="boton-oro pn-agregar" onClick={agregar}>
              {agregado ? "Agregado al ticket" : "Agregar al ticket"}
            </button>
          </div>
        ) : (
          <p className="pn-agotado">Sin stock por ahora</p>
        )}
        <p className="pn-nota">{enTicket > 0 ? `En tu ticket: ${enTicket}` : " "}</p>
        <button type="button" className="pn-destacada-grande" onClick={() => abrirPromosNavidad(sel)}>
          Verlas en pantalla completa
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </section>
  );
}

/* ---------- El apartado a pantalla completa ---------- */

export default function PromosNavidad({ tienda }: { tienda: Tienda }) {
  const productos = useMemo(() => promosNavidad(tienda), [tienda]);
  const [abierto, setAbierto] = useState<number | null>(null);
  const empujado = useRef(false);
  const n = productos.length;

  // Enlace directo y botón «atrás»
  useEffect(() => {
    const leer = () => {
      const i = indiceDelEnlace(n);
      if (i === null) empujado.current = false;
      setAbierto(n > 0 ? i : null);
    };
    const t = window.setTimeout(leer, 0);
    window.addEventListener("popstate", leer);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", leer);
    };
  }, [n]);

  // Pedidos de abrir desde la tienda
  useEffect(() => {
    const alPedir = (e: Event) => {
      if (n === 0) return;
      const i = Math.max(0, Math.min(n - 1, Number((e as CustomEvent).detail) || 0));
      setAbierto(i);
      try {
        window.history.pushState({ navidad: i }, "", `${sinMarca()}${MARCA}${i ? `=${i + 1}` : ""}`);
        empujado.current = true;
      } catch {
        // Sin historial (vista embebida): se abre igual
      }
    };
    window.addEventListener(EVENTO, alPedir);
    return () => window.removeEventListener(EVENTO, alPedir);
  }, [n]);

  const cerrar = useCallback(() => {
    setAbierto(null);
    try {
      if (empujado.current) {
        empujado.current = false;
        window.history.back();
      } else if (window.location.hash.startsWith(MARCA)) window.history.replaceState(null, "", sinMarca());
    } catch {
      // idem
    }
  }, []);

  const alCambiar = useCallback((i: number) => {
    try {
      window.history.replaceState(window.history.state, "", `${sinMarca()}${MARCA}${i ? `=${i + 1}` : ""}`);
    } catch {
      // idem
    }
  }, []);

  if (abierto === null || n === 0) return null;
  return <Escenario productos={productos} inicial={abierto} nombreNegocio={tienda.negocio.nombre} alCerrar={cerrar} alCambiar={alCambiar} />;
}

function Escenario({
  productos,
  inicial,
  nombreNegocio,
  alCerrar,
  alCambiar,
}: {
  productos: Producto[];
  inicial: number;
  nombreNegocio: string;
  alCerrar: () => void;
  alCambiar: (i: number) => void;
}) {
  const { sumar, unidades, abrir: abrirTicket, abierto: ticketAbierto, precio, cantidadDe } = useCarrito();
  const celu = useCelu();
  const f = celu ? "v" : "h";
  const tema = useTema();
  const n = productos.length;

  const [idx, setIdx] = useState(inicial);
  const [fases, setFases] = useState<Fase[]>(() => productos.map(() => "quieto"));
  const [mostrados, setMostrados] = useState<boolean[]>(() => productos.map(() => false));
  const [cantidades, setCantidades] = useState<number[]>(() => productos.map(() => 1));
  const [agregado, setAgregado] = useState<number | null>(null);

  const raiz = useRef<HTMLDivElement>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const construidas = useRef(new Set<number>());
  const idxRef = useRef(inicial);
  const ocupado = useRef(false);
  const ultimoPaso = useRef(0);
  const pendiente = useRef<{ dir: number; t: number } | null>(null);
  const relojes = useRef(new Set<number>());
  const cuadros = useRef(new Set<number>());

  const fijar = <T,>(lista: T[], i: number, v: T) => lista.map((x, k) => (k === i ? v : x));
  const esperar = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      relojes.current.delete(id);
      fn();
    }, ms);
    relojes.current.add(id);
    return id;
  }, []);

  /* Se arma una sola vez: video encima de la tabla vacía, el texto aparece a mitad del armado y al
     terminar queda la foto del combo armado (es el mismo cuadro). */
  const armar = useCallback(
    (i: number) => {
      if (construidas.current.has(i)) return;
      construidas.current.add(i);
      const v = videos.current[i];
      const terminar = () => {
        setFases((x) => fijar(x, i, "listo"));
        setMostrados((x) => fijar(x, i, true));
      };
      if (!v || reducido()) {
        terminar();
        return;
      }
      let empezo = false;
      const falla = esperar(() => {
        if (!empezo) terminar();
      }, 9000);
      v.onplaying = () => {
        empezo = true;
        setFases((x) => (x[i] === "quieto" ? fijar(x, i, "armando") : x));
      };
      v.onended = () => {
        window.clearTimeout(falla);
        terminar();
      };
      const fuente = v.getAttribute("src");
      const mirar = () => {
        if (v.getAttribute("src") !== fuente) return;
        if (v.currentTime >= REVELAR || v.ended) {
          setMostrados((x) => fijar(x, i, true));
          return;
        }
        const id = requestAnimationFrame(mirar);
        cuadros.current.add(id);
      };
      try {
        v.currentTime = 0;
      } catch {
        // todavía sin datos: arranca desde el principio igual
      }
      v.playbackRate = 1;
      const p = v.play();
      cuadros.current.add(requestAnimationFrame(mirar));
      p?.catch(() => {
        window.clearTimeout(falla);
        terminar();
      });
    },
    [esperar],
  );

  // El primer combo se arma apenas el video puede reproducirse entero (o a los 4 s, lo que pase antes)
  useEffect(() => {
    const v = videos.current[inicial];
    const ya = () => armar(inicial);
    if (!v || v.readyState >= 4) ya();
    else v.addEventListener("canplaythrough", ya, { once: true });
    const t = esperar(ya, 4000);
    return () => {
      v?.removeEventListener("canplaythrough", ya);
      window.clearTimeout(t);
    };
  }, [armar, esperar, inicial]);

  // Si cambia el modo (claro u oscuro) o el formato mientras se arma un combo, queda armado:
  // el video nuevo no arranca solo y se ve el combo terminado
  const vistaActual = useRef(`${tema}|${f}`);
  useEffect(() => {
    if (vistaActual.current === `${tema}|${f}`) return;
    vistaActual.current = `${tema}|${f}`;
    const hechas = construidas.current;
    setFases((x) => x.map((v, k) => (v === "armando" || (hechas.has(k) && v === "quieto") ? "listo" : v)));
    setMostrados((x) => x.map((m, k) => m || hechas.has(k)));
  }, [tema, f]);

  // Al salir: soltar relojes y cuadros pendientes
  useEffect(() => {
    const r = relojes.current;
    const c = cuadros.current;
    return () => {
      r.forEach((id) => window.clearTimeout(id));
      c.forEach((id) => cancelAnimationFrame(id));
    };
  }, []);

  const irA = useCallback(
    (destino: number) => {
      const i = Math.max(0, Math.min(n - 1, destino));
      if (i === idxRef.current || ocupado.current) return;
      ocupado.current = true;
      idxRef.current = i;
      ultimoPaso.current = performance.now();
      setIdx(i);
      alCambiar(i);
      esperar(
        () => {
          ocupado.current = false;
          armar(i);
        },
        reducido() ? 0 : PASO_MS,
      );
    },
    [alCambiar, armar, esperar, n],
  );

  // Un paso por vez y con al menos 1,1 s entre pasos; si piden otro antes, queda uno en espera
  const pasoRef = useRef<(dir: number) => void>(() => {});
  const paso = useCallback(
    (dir: number) => {
      const destino = idxRef.current + dir;
      if (destino < 0 || destino >= n) return;
      const falta = ENTRE_PASOS_MS - (performance.now() - ultimoPaso.current);
      if (falta > 0 || ocupado.current) {
        if (pendiente.current) window.clearTimeout(pendiente.current.t);
        const t = esperar(
          () => {
            pendiente.current = null;
            pasoRef.current(dir);
          },
          Math.max(falta, 60),
        );
        pendiente.current = { dir, t };
        return;
      }
      irA(destino);
    },
    [esperar, irA, n],
  );
  useEffect(() => {
    pasoRef.current = paso;
  }, [paso]);

  // Rueda del mouse o del panel táctil: un paso por impulso, sin esperar a que la rueda pare
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const ultimos: number[] = [];
    let ultimoT = 0;
    let armado = true;
    const alRodar = (e: WheelEvent) => {
      e.preventDefault();
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (e.deltaMode === 1) d *= 33;
      else if (e.deltaMode === 2) d *= window.innerHeight;
      const a = Math.abs(d);
      if (a === 0) return;
      const t = performance.now();
      if (t - ultimoT > 180) {
        ultimos.length = 0;
        armado = true;
      }
      const previo = ultimos[ultimos.length - 1];
      if (previo !== undefined && a < previo * 0.97) armado = true;
      const cuatro = ultimos.slice(-4);
      const promedio = cuatro.length ? cuatro.reduce((s, x) => s + x, 0) / cuatro.length : 0;
      const impulso = armado && (ultimos.length === 0 || a > 1.35 * promedio + 2);
      const sostenido = ultimos.length >= 2 && a >= 0.98 * promedio && a >= 8 && t - ultimoPaso.current >= ENTRE_PASOS_MS;
      if (impulso) {
        pasoRef.current(Math.sign(d));
        armado = false;
      } else if (sostenido) pasoRef.current(Math.sign(d));
      ultimos.push(a);
      if (ultimos.length > 8) ultimos.shift();
      ultimoT = t;
    };
    // Dedo: un paso por toque si se mueve más de 40 px en vertical
    let y0 = 0;
    let x0 = 0;
    let usado = false;
    const alTocar = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
      x0 = e.touches[0].clientX;
      usado = false;
    };
    const alMover = (e: TouchEvent) => {
      if (usado) return;
      const dy = e.touches[0].clientY - y0;
      const dx = e.touches[0].clientX - x0;
      if (Math.abs(dy) > 40 && Math.abs(dy) > Math.abs(dx)) {
        usado = true;
        pasoRef.current(dy < 0 ? 1 : -1);
      }
    };
    el.addEventListener("wheel", alRodar, { passive: false });
    el.addEventListener("touchstart", alTocar, { passive: true });
    el.addEventListener("touchmove", alMover, { passive: true });
    return () => {
      el.removeEventListener("wheel", alRodar);
      el.removeEventListener("touchstart", alTocar);
      el.removeEventListener("touchmove", alMover);
    };
  }, []);

  // Teclado (mientras el ticket no esté abierto encima)
  useEffect(() => {
    if (ticketAbierto) return;
    const alPresionar = (e: KeyboardEvent) => {
      const enBoton = (e.target as HTMLElement | null)?.closest?.("button, a, input, textarea, select");
      if (e.key === "Escape") alCerrar();
      else if (e.key === "ArrowDown" || e.key === "PageDown" || (e.key === " " && !enBoton)) {
        e.preventDefault();
        pasoRef.current(1);
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        pasoRef.current(-1);
      }
    };
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, [alCerrar, ticketAbierto]);

  // La página de atrás queda quieta; el foco entra al apartado y vuelve adonde estaba al cerrar
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const html = document.documentElement.style.overflow;
    const body = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    pausarDesplazamiento(true);
    // El foco entra al apartado (sin marcar un botón: el lector de pantalla anuncia el diálogo)
    raiz.current?.focus({ preventScroll: true });
    return () => {
      document.documentElement.style.overflow = html;
      document.body.style.overflow = body;
      pausarDesplazamiento(false);
      previo?.focus?.({ preventScroll: true });
    };
  }, []);

  // Subrayado dorado de la pestaña elegida
  const pestanas = useRef<HTMLDivElement>(null);
  const [linea, setLinea] = useState({ x: 0, w: 0 });
  useLayoutEffect(() => {
    const medir = () => {
      const caja = pestanas.current;
      const b = caja?.querySelector<HTMLElement>(`[data-pestana="${idx}"]`);
      if (!caja || !b) return;
      setLinea({ x: b.offsetLeft, w: b.offsetWidth });
    };
    medir();
    window.addEventListener("resize", medir);
    document.fonts?.ready.then(medir).catch(() => {});
    return () => window.removeEventListener("resize", medir);
  }, [idx, celu]);

  const agregar = (i: number) => {
    const p = productos[i];
    sumar(p.id, cantidades[i]);
    setAgregado(i);
    esperar(() => setAgregado((a) => (a === i ? null : a)), 1600);
  };

  return (
    <div ref={raiz} className="pn" role="dialog" aria-modal="true" aria-label="Promos de Navidad" tabIndex={-1} data-lenis-prevent>
      <header className="pn-nav">
        <div className="pn-barra">
          <span className="pn-marca">{nombreNegocio}</span>
          <nav className="pn-enlaces" aria-label="Secciones">
            <span className="pn-enlace" aria-current="page">
              Promos de Navidad
            </span>
            <button type="button" className="pn-enlace" onClick={alCerrar}>
              Volver a la tienda
            </button>
          </nav>
          <div className="pn-acciones">
            <button
              type="button"
              className="pn-icono"
              onClick={(e) => cambiarTema(tema === "oscuro" ? "claro" : "oscuro", { x: e.clientX, y: e.clientY })}
              aria-label={tema === "oscuro" ? "Pasar a modo claro" : "Pasar a modo oscuro"}
            >
              {tema === "oscuro" ? (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" strokeLinejoin="round" />
                </svg>
              )}
            </button>
            <button type="button" className="pn-icono" onClick={abrirTicket} aria-label={`Abrir ticket (${unidades} ${unidades === 1 ? "producto" : "productos"})`}>
              <svg viewBox="0 0 36 38" aria-hidden="true">
                <path d="M4 12h28l-2 23H6z" strokeLinejoin="round" />
                <path d="M12 15V9a6 6 0 0 1 12 0v6" strokeLinecap="round" />
              </svg>
              {unidades > 0 && <span className="pn-cuenta">{unidades}</span>}
            </button>
            <button type="button" className="pn-icono" onClick={alCerrar} aria-label="Cerrar y volver a la tienda">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>
        {n > 1 && (
          <div ref={pestanas} className="pn-pestanas" role="tablist" aria-label="Combos">
            {productos.map((p, i) => (
              <span key={p.id} className="contents">
                {i > 0 && <i className="pn-separador" aria-hidden="true" />}
                <button
                  type="button"
                  role="tab"
                  data-pestana={i}
                  aria-selected={i === idx}
                  aria-label={p.nombre}
                  className="pn-pestana"
                  onClick={() => irA(i)}
                >
                  {etiquetaCombo(p, i)}
                </button>
              </span>
            ))}
            <span className="pn-linea" aria-hidden="true" style={{ width: linea.w, transform: `translateX(${linea.x}px)` }} />
          </div>
        )}
      </header>

      <div className="pn-pista" style={{ transform: `translateY(${-idx * 100}%)` }}>
        {productos.map((p, i) => {
          const clip = CLIPS[p.id];
          const [l1, l2] = partesTitulo(p.nombre);
          const cerca = Math.abs(i - idx) <= 1 || fases[i] !== "quieto";
          const enTicket = cantidadDe(p.id);
          return (
            <section
              key={p.id}
              className={`pn-sec${mostrados[i] ? " pn-mostrado" : ""}`}
              style={{ top: `${i * 100}%` }}
              aria-label={p.nombre}
              inert={i !== idx}
            >
              <div className={`pn-media pn-${fases[i]}`}>
                {clip ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- primer cuadro del video */}
                    <img className="pn-inicio" src={archivo(clip, f, tema, "-inicio.webp")} alt="" decoding="async" />
                    <video
                      ref={(v) => {
                        videos.current[i] = v;
                      }}
                      className="pn-video"
                      src={archivo(clip, f, tema, ".mp4")}
                      muted
                      playsInline
                      preload={cerca ? "auto" : "none"}
                      aria-hidden="true"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element -- último cuadro del video */}
                    <img className="pn-fin" src={archivo(clip, f, tema, "-fin.webp")} alt={`${p.nombre}: ${p.descripcion}`} decoding="async" />
                  </>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- foto recortada servida desde /medios
                  <img className="pn-fin pn-solo" src={urlMedio("imagenes", p.imagen)} alt={p.nombre} decoding="async" />
                )}
              </div>
              <div className="pn-copia">
                <h2 className="pn-titulo">
                  {l1}{" "}
                  <br />
                  {l2}
                </h2>
                {p.descripcion && <p className="pn-desc">{frases(p.descripcion)}</p>}
                <p className="pn-precio">{precio(p.precio)}</p>
                <div className="pn-fila">
                  {p.disponible ? (
                    <>
                      <div className="pn-paso">
                        <button
                          type="button"
                          aria-label="Uno menos"
                          disabled={cantidades[i] <= 1}
                          onClick={() => setCantidades((c) => fijar(c, i, Math.max(1, c[i] - 1)))}
                        >
                          <svg viewBox="0 0 18 18" aria-hidden="true">
                            <path d="M3 9h12" />
                          </svg>
                        </button>
                        <span aria-live="polite" aria-label={`Cantidad: ${cantidades[i]}`}>
                          {cantidades[i]}
                        </span>
                        <button
                          type="button"
                          aria-label="Uno más"
                          disabled={cantidades[i] >= 9}
                          onClick={() => setCantidades((c) => fijar(c, i, Math.min(9, c[i] + 1)))}
                        >
                          <svg viewBox="0 0 18 18" aria-hidden="true">
                            <path d="M3 9h12M9 3v12" />
                          </svg>
                        </button>
                      </div>
                      <button type="button" className="boton-oro pn-agregar" onClick={() => agregar(i)}>
                        {agregado === i ? "Agregado al ticket" : "Agregar al ticket"}
                      </button>
                    </>
                  ) : (
                    <p className="pn-agotado">Sin stock por ahora</p>
                  )}
                </div>
                <p className="pn-nota" aria-live="polite">
                  {enTicket > 0 ? `En tu ticket: ${enTicket}` : " "}
                </p>
              </div>
              {p.fotoIlustrativa && <p className="pn-ilustrativa">Imagen ilustrativa</p>}
              <button
                type="button"
                className="pn-chev"
                aria-label={i < n - 1 ? "Próximo combo" : "Volver al primero"}
                onClick={() => (i < n - 1 ? pasoRef.current(1) : irA(0))}
                data-ultimo={i === n - 1 ? "" : undefined}
              >
                <svg viewBox="0 0 34 20" aria-hidden="true">
                  <path d="M2 2l15 15L32 2" />
                </svg>
              </button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
