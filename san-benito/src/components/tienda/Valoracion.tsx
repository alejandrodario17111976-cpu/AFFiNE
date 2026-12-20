"use client";

/*
 * "Tu opinión": el cliente califica de 1 a 5 estrellas, elige el local, marca qué fue lo mejor y qué
 * podemos mejorar, y si quiere cuenta qué opina del negocio y qué cambiaría o agregaría.
 *  - En la tienda pública (Netlify) se guarda con la función /api/opiniones (Blobs, almacén
 *    "opiniones", que también arma el gráfico) y llega a Netlify → Formularios → "valoraciones".
 *  - En las otras versiones (y si Netlify falla) se manda por WhatsApp al negocio.
 * No se muestra ningún promedio inventado: solo se juntan opiniones de verdad.
 */

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import type { Negocio } from "@/lib/tipos";
import { A_MEJORAR, EVENTO_OPINION, LO_MEJOR, RUTA_OPINIONES, TEXTOS_ESTRELLAS, type OpinionNueva, type ResumenOpiniones } from "@/lib/opiniones";

export type EnvioValoracion = "netlify" | "whatsapp";
type Tono = "oscuro" | "claro";

const TEXTOS = TEXTOS_ESTRELLAS;
const CLAVE = "san-benito-valoracion";
const FORMULARIO = "valoraciones";
const CURVA = [0.16, 1, 0.3, 1] as const;

/* ---------- Estrella con relieve: diez caras iluminadas desde arriba a la izquierda ---------- */

type Paleta = { luz: string; sombra: string; borde: string };

const GRADOS = Math.PI / 180;
const CENTRO = { x: 50, y: 53 };
const punto = (r: number, a: number) => ({ x: CENTRO.x + r * Math.cos(a * GRADOS), y: CENTRO.y + r * Math.sin(a * GRADOS) });
const PUNTAS = [0, 1, 2, 3, 4].map((i) => punto(47, -90 + 72 * i));
const VALLES = [0, 1, 2, 3, 4].map((i) => punto(19.5, -54 + 72 * i));
const CONTORNO = `M${PUNTAS.map((p, i) => `${p.x.toFixed(2)},${p.y.toFixed(2)} L${VALLES[i].x.toFixed(2)},${VALLES[i].y.toFixed(2)}`).join(" L")}Z`;
const LUZ = -125; // de dónde viene la luz (arriba a la izquierda)
/** Cada punta tiene dos caras; cuánto le da la luz a cada una depende hacia dónde mira su borde. */
const CARAS = [0, 1, 2, 3, 4].flatMap((i) => {
  const cara = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const medio = { x: (a.x + b.x) / 2 - CENTRO.x, y: (a.y + b.y) / 2 - CENTRO.y };
    let n = { x: b.y - a.y, y: -(b.x - a.x) };
    if (n.x * medio.x + n.y * medio.y < 0) n = { x: -n.x, y: -n.y };
    const t = 0.5 + 0.5 * Math.cos(Math.atan2(n.y, n.x) - LUZ * GRADOS);
    return {
      puntos: [CENTRO, a, b].map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" "),
      luz: Math.round(12 + 88 * t),
    };
  };
  return [cara(PUNTAS[i], VALLES[i]), cara(VALLES[(i + 4) % 5], PUNTAS[i])];
});

const ORO: Paleta = { luz: "#FFF3C4", sombra: "#9C6512", borde: "#6A440B" };
const VACIA: Record<Tono, Paleta> = {
  oscuro: { luz: "rgba(255,255,255,0.24)", sombra: "rgba(255,255,255,0.05)", borde: "rgba(255,255,255,0.3)" },
  claro: { luz: "#F4F4F4", sombra: "#CDCDCD", borde: "#BDBDBD" },
};

function Facetas({ paleta, brillo, id }: { paleta: Paleta; brillo: boolean; id: string }) {
  return (
    <>
      {CARAS.map((c, i) => (
        <polygon key={i} points={c.puntos} fill={paleta.luz} style={{ fill: `color-mix(in srgb, ${paleta.luz} ${c.luz}%, ${paleta.sombra})` }} />
      ))}
      <path d={CONTORNO} fill="none" stroke={paleta.borde} strokeWidth="1.6" strokeLinejoin="round" />
      {brillo && (
        <>
          <ellipse cx="38" cy="34" rx="15" ry="8" transform="rotate(-28 38 34)" fill={`url(#${id})`} />
          <circle cx="50" cy="53" r="2.2" fill="white" opacity="0.55" />
        </>
      )}
    </>
  );
}

export function Estrella3D({ llena, tono, className = "" }: { llena: boolean; tono: Tono; className?: string }) {
  const id = useId().replace(/:/g, "");
  const reducir = useShouldReduceMotion();
  return (
    <svg viewBox="0 0 100 100" aria-hidden className={`overflow-visible ${className}`}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0%" stopColor="white" stopOpacity="0.9" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Facetas paleta={VACIA[tono]} brillo={false} id={id} />
      <motion.g
        initial={false}
        animate={llena ? { scale: 1, opacity: 1, rotate: 0 } : { scale: 0.35, opacity: 0, rotate: -25 }}
        transition={reducir ? { duration: 0.15 } : { type: "spring", stiffness: 520, damping: 22, mass: 0.7 }}
        style={{ transformOrigin: "50px 53px", filter: "drop-shadow(0 3px 2.5px rgba(40,25,0,0.35))" }}
      >
        <Facetas paleta={ORO} brillo id={id} />
      </motion.g>
    </svg>
  );
}

/** Chispitas que salen de la estrella que se tocó. */
function Destello({ tono }: { tono: Tono }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (-90 + i * 60) * GRADOS;
        return (
          <motion.span
            key={i}
            className={`absolute top-1/2 left-1/2 size-1.5 rounded-full ${tono === "claro" ? "bg-[#E7B94A]" : "bg-oro-claro"}`}
            initial={{ x: "-50%", y: "-50%", opacity: 1, scale: 1 }}
            animate={{ x: `calc(-50% + ${Math.cos(a) * 30}px)`, y: `calc(-50% + ${Math.sin(a) * 30}px)`, opacity: 0, scale: 0.4 }}
            transition={{ duration: 0.55, ease: CURVA }}
          />
        );
      })}
    </span>
  );
}

/* ---------- Estilos de cada tono ---------- */

const TONOS = {
  oscuro: {
    tarjeta:
      "relative overflow-hidden rounded-[22px] border border-oro/30 bg-lapis-noche/90 bg-[radial-gradient(110%_80%_at_0%_0%,rgba(201,164,76,0.18),transparent_55%)] text-marfil shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_30px_70px_-30px_rgba(0,0,0,0.75)] backdrop-blur-md",
    titulo: "font-titulo text-[clamp(2.25rem,3.4vw,3.25rem)] leading-[1.02] font-semibold",
    suave: "text-marfil/70",
    pregunta: "font-titulo text-[22px] leading-tight font-semibold",
    estrella: "hover:bg-white/[0.06] focus-visible:outline-oro",
    etiqueta: "font-titulo text-[26px] font-semibold text-oro-claro",
    campo: "border-marfil/15 bg-lapis-noche/50 text-marfil placeholder:text-marfil/40 focus:border-oro focus:bg-lapis-noche/70",
    chip: "vb vb-noche border-marfil/20 text-marfil/85 hover:border-marfil/40 hover:bg-white/5 active:bg-white/10",
    chipSi: "vb vb-noche border-oro bg-oro/15 text-oro-claro",
    boton: "boton-oro text-tinta",
    enlace: "text-marfil underline decoration-marfil/30 underline-offset-4 hover:decoration-oro",
    linea: "border-marfil/10",
    alerta: "text-[#ffb3bd]",
  },
  claro: {
    tarjeta: "relative rounded-lg border border-sz-linea bg-white text-sz-tinta",
    titulo: "text-[clamp(2rem,3vw,3rem)] leading-[1.02] font-semibold tracking-[-0.03em]",
    suave: "text-sz-gris",
    pregunta: "text-lg font-semibold tracking-[-0.01em]",
    estrella: "hover:bg-sz-superficie focus-visible:outline-sz-acento",
    etiqueta: "text-xl font-semibold text-sz-acento",
    campo: "border-sz-tinta/15 bg-sz-superficie text-sz-tinta placeholder:text-sz-gris focus:border-sz-tinta focus:bg-white",
    chip: "border-sz-tinta/15 text-sz-tinta hover:border-sz-tinta/40 hover:bg-sz-superficie active:bg-sz-linea",
    chipSi: "border-sz-tinta bg-sz-tinta text-white",
    boton: "bg-sz-acento text-white hover:bg-sz-acento-hondo active:bg-sz-acento-hondo",
    enlace: "text-sz-tinta underline decoration-sz-tinta/30 underline-offset-4 hover:decoration-sz-acento",
    linea: "border-sz-linea",
    alerta: "text-sz-acento",
  },
} as const;

/* ---------- Piezas del formulario ---------- */

function Chips({
  titulo,
  opciones,
  elegidas,
  cambiar,
  tono,
}: {
  titulo: string;
  opciones: readonly string[];
  elegidas: string[];
  cambiar: (v: string[]) => void;
  tono: Tono;
}) {
  const t = TONOS[tono];
  const id = useId();
  return (
    <div>
      <p id={id} className={t.pregunta}>
        {titulo}
      </p>
      <p className={`mt-1 text-sm ${t.suave}`}>Podés marcar varias.</p>
      <div role="group" aria-labelledby={id} className="mt-4 flex flex-wrap gap-2">
        {opciones.map((o) => {
          const si = elegidas.includes(o);
          return (
            <button
              key={o}
              type="button"
              aria-pressed={si}
              onClick={() => cambiar(si ? elegidas.filter((x) => x !== o) : [...elegidas, o])}
              className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-[15px] transition-[background-color,border-color,color,transform] duration-150 ease-sb active:scale-[0.97] ${si ? t.chipSi : t.chip}`}
            >
              {si && (
                <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0">
                  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
              {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Texto({ titulo, ayuda, valor, cambiar, tono, filas = 3 }: { titulo: string; ayuda: string; valor: string; cambiar: (v: string) => void; tono: Tono; filas?: number }) {
  const t = TONOS[tono];
  return (
    <label className="flex flex-col">
      <span className={t.pregunta}>{titulo}</span>
      <textarea
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        rows={filas}
        maxLength={800}
        placeholder={ayuda}
        className={`mt-4 w-full resize-y rounded-xl border px-4 py-4 text-base leading-relaxed outline-none transition-colors duration-150 ${t.campo}`}
      />
    </label>
  );
}

type Previa = { estrellas: number; fecha: string };

/* ---------- La sección ---------- */

export default function Valoracion({ negocio, envio, tono }: { negocio: Negocio; envio: EnvioValoracion; tono: Tono }) {
  const t = TONOS[tono];
  const reducir = useShouldReduceMotion();
  const [estrellas, setEstrellas] = useState(0);
  const [encima, setEncima] = useState(0);
  const [destello, setDestello] = useState({ i: 0, n: 0 });
  const [sucursal, setSucursal] = useState("");
  const [mejor, setMejor] = useState<string[]>([]);
  const [mejorar, setMejorar] = useState<string[]>([]);
  const [opinion, setOpinion] = useState("");
  const [cambios, setCambios] = useState("");
  const [nombre, setNombre] = useState("");
  const trampa = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<"eligiendo" | "enviando" | "listo" | "error">("eligiendo");
  const [aviso, setAviso] = useState(false);
  const [previa, setPrevia] = useState<Previa | null>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const sucursales = negocio.sucursales.map((s) => s.nombre || s.direccion).filter(Boolean);

  // Si ya opinó desde este celular, se lo mostramos (sin volver a pedírselo)
  useEffect(() => {
    const id = window.setTimeout(() => {
      try {
        const p = JSON.parse(window.localStorage.getItem(CLAVE) ?? "null") as Previa | null;
        if (p && p.estrellas >= 1 && p.estrellas <= 5) setPrevia(p);
      } catch {
        // sin almacenamiento: no pasa nada
      }
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const texto = [
    `Opinión sobre ${negocio.nombre}${sucursal ? ` (${sucursal})` : ""}: ${"★".repeat(estrellas)}${"☆".repeat(5 - estrellas)} (${estrellas} de 5)`,
    mejor.length > 0 && `Lo mejor: ${mejor.join(", ")}`,
    mejorar.length > 0 && `Para mejorar: ${mejorar.join(", ")}`,
    opinion.trim() && `Qué opina: ${opinion.trim()}`,
    cambios.trim() && `Qué cambiaría o agregaría: ${cambios.trim()}`,
    nombre.trim() && `— ${nombre.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");
  const enlaceWhatsapp = negocio.whatsapp ? `https://wa.me/${negocio.whatsapp}?text=${encodeURIComponent(texto)}` : null;

  const recordar = () => {
    const p = { estrellas, fecha: new Date().toISOString() };
    setPrevia(p);
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(p));
    } catch {
      // idem
    }
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (estado === "enviando") return;
    if (!estrellas) {
      setAviso(true);
      botones.current[0]?.focus();
      return;
    }
    if (envio === "whatsapp") {
      if (enlaceWhatsapp) window.open(enlaceWhatsapp, "_blank", "noopener");
      recordar();
      setEstado("listo");
      return;
    }
    setEstado("enviando");
    const datos: OpinionNueva = {
      estrellas,
      sucursal: sucursal || "Sin especificar",
      lo_mejor: mejor,
      a_mejorar: mejorar,
      opinion: opinion.trim(),
      cambios: cambios.trim(),
      nombre: nombre.trim(),
    };
    // Va a la función que la guarda y la cuenta para el gráfico (en Hostinger, api/opiniones.php). En
    // Netlify va también a Formularios, y con que llegue a uno ya está. En otro hosting, un POST a «/»
    // devuelve la página y parecería enviada sin haberse guardado: ahí solo cuenta la función.
    const enNetlify = /\.netlify\.app$/i.test(window.location.hostname);
    const funcion = fetch(RUTA_OPINIONES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...datos, "bot-field": trampa.current?.value ?? "" }),
    }).then(async (r) => {
      const res = (await r.json().catch(() => null)) as { resumen?: ResumenOpiniones } | null;
      if (r.status === 429) return "tope";
      if (!r.ok) throw new Error(String(r.status));
      if (res?.resumen) window.dispatchEvent(new CustomEvent(EVENTO_OPINION, { detail: res.resumen }));
      return "ok";
    });
    const formulario = !enNetlify ? Promise.reject(new Error("sin Formularios de Netlify")) : fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        "form-name": FORMULARIO,
        "bot-field": trampa.current?.value ?? "",
        estrellas: String(estrellas),
        sucursal: datos.sucursal,
        lo_mejor: mejor.join(", "),
        a_mejorar: mejorar.join(", "),
        opinion: datos.opinion,
        cambios: datos.cambios,
        nombre: datos.nombre,
      }).toString(),
    }).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return "ok";
    });
    const [f, n] = await Promise.allSettled([funcion, formulario]);
    if (f.status === "fulfilled" || n.status === "fulfilled") {
      recordar();
      setEstado("listo");
    } else {
      setEstado("error");
    }
  };

  const elegir = (n: number) => {
    setEstrellas(n);
    setAviso(false);
    if (!reducir) setDestello((d) => ({ i: n, n: d.n + 1 }));
    if (estado === "error") setEstado("eligiendo");
  };

  // Flechas del teclado: se mueven entre las estrellas como en un grupo de opciones
  const tecla = (e: React.KeyboardEvent) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const n = Math.min(5, Math.max(1, (estrellas || 0) + paso));
    elegir(n);
    botones.current[n - 1]?.focus();
  };

  const reiniciar = () => {
    setPrevia(null);
    setEstrellas(0);
    setMejor([]);
    setMejorar([]);
    setOpinion("");
    setCambios("");
    setEstado("eligiendo");
  };

  const listo = estado === "listo" || (previa !== null && estrellas === 0);
  const mostrar = encima || estrellas;
  // Con 3 estrellas o menos, primero preguntamos qué mejorar
  const primeroMejorar = estrellas > 0 && estrellas <= 3;

  const fila = (n: number, clase: string, interactiva: boolean) => (
    <div
      role={interactiva ? "radiogroup" : undefined}
      aria-label={interactiva ? "Tu calificación, de 1 a 5 estrellas" : `${n} de 5 estrellas`}
      className="-ml-2 flex items-center"
      onPointerLeave={interactiva ? () => setEncima(0) : undefined}
    >
      {[1, 2, 3, 4, 5].map((i) =>
        interactiva ? (
          <button
            key={i}
            ref={(el) => {
              botones.current[i - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={estrellas === i}
            aria-label={`${i} ${i === 1 ? "estrella" : "estrellas"}: ${TEXTOS[i].replace(/[¡!]/g, "")}`}
            tabIndex={(estrellas || 1) === i ? 0 : -1}
            onClick={() => elegir(i)}
            onKeyDown={tecla}
            onPointerEnter={(e) => e.pointerType === "mouse" && setEncima(i)}
            className={`relative flex shrink-0 cursor-pointer items-center justify-center rounded-xl transition-[transform,background-color] duration-150 ease-sb focus-visible:outline-2 active:scale-90 ${clase} ${t.estrella}`}
          >
            <Estrella3D llena={i <= mostrar} tono={tono} className="size-[78%] transition-transform duration-200 ease-sb" />
            {destello.i === i && destello.n > 0 && <Destello key={destello.n} tono={tono} />}
          </button>
        ) : (
          <span key={i} className={`flex shrink-0 items-center justify-center ${clase}`}>
            <Estrella3D llena={i <= n} tono={tono} className="size-[78%]" />
          </span>
        ),
      )}
    </div>
  );

  return (
    <div className={t.tarjeta}>
      <AnimatePresence mode="wait" initial={false}>
        {listo ? (
          <motion.div
            key="gracias"
            initial={{ opacity: 0, transform: "translateY(12px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)", transition: { duration: 0.45, ease: CURVA } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="relative flex flex-col items-center px-6 py-14 text-center md:py-20"
            aria-live="polite"
          >
            {fila(estado === "listo" ? estrellas : (previa?.estrellas ?? 0), "size-14 md:size-16", false)}
            <p className={`mt-6 ${t.titulo}`}>¡Gracias{estado === "listo" && nombre.trim() ? `, ${nombre.trim().split(/\s+/)[0]}` : ""}!</p>
            <p className={`mt-4 max-w-[40ch] text-lg leading-relaxed ${t.suave}`}>Leemos todas las opiniones. Nos ayudan a atenderte cada vez mejor.</p>
            <button type="button" onClick={reiniciar} className={`mt-6 cursor-pointer text-[15px] ${t.enlace}`}>
              Dejar otra opinión
            </button>
          </motion.div>
        ) : (
          <motion.form
            key="formulario"
            onSubmit={enviar}
            name={FORMULARIO}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3 } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            className="relative grid gap-10 p-6 md:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 xl:p-14"
          >
            {/* Columna 1: la calificación */}
            <div className="flex flex-col">
              <h3 className={t.titulo}>Tu opinión nos hace mejores</h3>
              <p className={`mt-4 max-w-[38ch] text-lg leading-relaxed ${t.suave}`}>
                Contanos cómo te atendimos, qué te gustó y qué cambiarías. Lo lee el dueño, sin vueltas.
              </p>

              <div className="mt-8">
                {fila(estrellas, "size-14 sm:size-16", true)}
                <p className={`mt-2 min-h-8 ${mostrar ? t.etiqueta : `text-[15px] ${t.suave}`}`} aria-live="polite">
                  {TEXTOS[mostrar]}
                </p>
                {aviso && (
                  <p role="alert" className={`mt-1 text-sm font-medium ${t.alerta}`}>
                    Elegí de 1 a 5 estrellas para enviar tu opinión.
                  </p>
                )}
              </div>

              {sucursales.length > 1 && (
                <div className="mt-8">
                  <p id="opinion-local" className={t.pregunta}>
                    ¿En qué local?
                  </p>
                  <div role="radiogroup" aria-labelledby="opinion-local" className="mt-4 flex flex-wrap gap-2">
                    {sucursales.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={sucursal === s}
                        onClick={() => setSucursal(sucursal === s ? "" : s)}
                        className={`h-11 cursor-pointer rounded-full border px-6 text-[15px] transition-[background-color,border-color,color,transform] duration-150 ease-sb active:scale-[0.97] ${
                          sucursal === s ? t.chipSi : t.chip
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Columna 2: las preguntas */}
            <div className={`flex flex-col gap-8 border-t pt-8 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-14 ${t.linea}`}>
              {primeroMejorar ? (
                <>
                  <Chips titulo="¿Qué podemos mejorar?" opciones={A_MEJORAR} elegidas={mejorar} cambiar={setMejorar} tono={tono} />
                  <Chips titulo="¿Qué fue lo mejor?" opciones={LO_MEJOR} elegidas={mejor} cambiar={setMejor} tono={tono} />
                </>
              ) : (
                <>
                  <Chips titulo="¿Qué fue lo mejor?" opciones={LO_MEJOR} elegidas={mejor} cambiar={setMejor} tono={tono} />
                  <Chips titulo="¿Qué podemos mejorar?" opciones={A_MEJORAR} elegidas={mejorar} cambiar={setMejorar} tono={tono} />
                </>
              )}
              <Texto
                titulo={`¿Qué opinás de ${negocio.nombre}?`}
                ayuda="Contanos tu experiencia: la atención, los precios, el pedido…"
                valor={opinion}
                cambiar={setOpinion}
                tono={tono}
              />
              <Texto
                titulo="¿Qué cambiarías o agregarías?"
                ayuda="Un producto que falta, un horario, algo de la atención o de la página…"
                valor={cambios}
                cambiar={setCambios}
                tono={tono}
                filas={2}
              />
              <label className="flex flex-col">
                <span className={t.pregunta}>
                  Tu nombre <span className={`font-texto text-sm font-normal ${t.suave}`}>(si querés)</span>
                </span>
                <input
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  maxLength={60}
                  autoComplete="given-name"
                  className={`mt-4 h-12 w-full rounded-xl border px-4 text-base outline-none transition-colors duration-150 ${t.campo}`}
                />
              </label>
              {/* Trampa para robots: las personas no la ven */}
              <input ref={trampa} name="bot-field" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />

              <div className="flex flex-col gap-4">
                <button
                  type="submit"
                  disabled={estado === "enviando"}
                  className={`flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-[17px] font-medium transition-[background-color,transform] duration-150 ease-sb active:scale-[0.98] disabled:cursor-default disabled:opacity-70 sm:self-start ${t.boton}`}
                >
                  {estado === "enviando" ? "Enviando…" : envio === "whatsapp" ? "Enviar mi opinión por WhatsApp" : "Enviar mi opinión"}
                </button>
                {estado === "error" && (
                  <p role="alert" className={`text-[15px] ${t.suave}`}>
                    No se pudo enviar.{" "}
                    {enlaceWhatsapp ? (
                      <a
                        href={enlaceWhatsapp}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          recordar();
                          setEstado("listo");
                        }}
                        className={t.enlace}
                      >
                        Mandala por WhatsApp
                      </a>
                    ) : (
                      "Probá de nuevo en un rato."
                    )}
                  </p>
                )}
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Enlace chico junto a la dirección que lleva a "Tu opinión". */
export function EnlaceOpinion({ tono }: { tono: Tono }) {
  const t = TONOS[tono];
  return (
    <a href="#opinion" className={`group mt-4 inline-flex items-center gap-2 text-[15px] ${t.enlace}`}>
      <span className="flex" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <Estrella3D key={i} llena tono={tono} className="size-4" />
        ))}
      </span>
      Dejanos tu opinión
    </a>
  );
}
