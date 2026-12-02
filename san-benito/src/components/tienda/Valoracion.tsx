"use client";

/*
 * Valoración con estrellas, al lado de la ubicación: el cliente toca de 1 a 5 estrellas, elige el
 * local y, si quiere, deja un comentario y su nombre.
 *  - En la tienda pública (Netlify) llega a Netlify → Formularios → "valoraciones".
 *  - En las otras versiones (y si Netlify falla) se manda por WhatsApp al negocio.
 * No se muestra ningún promedio inventado: solo se juntan las valoraciones de verdad.
 */

import { useEffect, useRef, useState } from "react";
import type { Negocio } from "@/lib/tipos";

export type EnvioValoracion = "netlify" | "whatsapp";

const TEXTOS = ["Tocá una estrella", "Muy mala", "Mala", "Buena", "Muy buena", "Excelente"];
const CLAVE = "san-benito-valoracion";
const FORMULARIO = "valoraciones";

const TONOS = {
  oscuro: {
    titulo: "font-titulo text-2xl text-marfil",
    suave: "text-marfil/70",
    llena: "text-oro",
    vacia: "text-marfil/25",
    estrella: "hover:bg-white/5 focus-visible:outline-oro",
    campo: "border-marfil/20 bg-white/5 text-marfil placeholder:text-marfil/45 focus:border-oro",
    chip: "border-marfil/25 text-marfil/85 hover:bg-white/5 active:bg-white/10",
    chipSi: "border-oro bg-oro text-tinta",
    boton: "boton-oro text-tinta",
    enlace: "text-marfil underline decoration-marfil/30 underline-offset-4 hover:decoration-oro",
  },
  claro: {
    titulo: "text-xl font-semibold tracking-[-0.02em] text-sz-tinta",
    suave: "text-sz-gris",
    llena: "text-sz-acento",
    vacia: "text-sz-tinta/20",
    estrella: "hover:bg-sz-superficie focus-visible:outline-sz-acento",
    campo: "border-sz-tinta/20 bg-white text-sz-tinta placeholder:text-sz-gris focus:border-sz-tinta",
    chip: "border-sz-tinta/20 text-sz-tinta hover:bg-sz-superficie active:bg-sz-linea",
    chipSi: "border-sz-tinta bg-sz-tinta text-white",
    boton: "bg-sz-acento text-white hover:bg-sz-acento-hondo active:bg-sz-acento-hondo",
    enlace: "text-sz-tinta underline decoration-sz-tinta/30 underline-offset-4 hover:decoration-sz-acento",
  },
} as const;

function Estrella({ llena, className = "" }: { llena: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path
        d="M12 2.8l2.75 5.57 6.15.9-4.45 4.33 1.05 6.12L12 16.83l-5.5 2.89 1.05-6.12L3.1 9.27l6.15-.9z"
        fill={llena ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

type Previa = { estrellas: number; fecha: string };

export default function Valoracion({ negocio, envio, tono }: { negocio: Negocio; envio: EnvioValoracion; tono: keyof typeof TONOS }) {
  const t = TONOS[tono];
  const [estrellas, setEstrellas] = useState(0);
  const [encima, setEncima] = useState(0);
  const [sucursal, setSucursal] = useState("");
  const [comentario, setComentario] = useState("");
  const [nombre, setNombre] = useState("");
  const [estado, setEstado] = useState<"eligiendo" | "enviando" | "listo" | "error">("eligiendo");
  const [previa, setPrevia] = useState<Previa | null>(null);
  const botones = useRef<(HTMLButtonElement | null)[]>([]);
  const sucursales = negocio.sucursales.map((s) => s.nombre || s.direccion).filter(Boolean);

  // Si ya nos valoró desde este celular, lo mostramos (sin volver a pedirle)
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
    `Valoración para ${negocio.nombre}${sucursal ? ` (${sucursal})` : ""}: ${"★".repeat(estrellas)}${"☆".repeat(5 - estrellas)} (${estrellas} de 5)`,
    comentario.trim() && `"${comentario.trim()}"`,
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
    if (!estrellas || estado === "enviando") return;
    if (envio === "whatsapp") {
      if (enlaceWhatsapp) window.open(enlaceWhatsapp, "_blank", "noopener");
      recordar();
      setEstado("listo");
      return;
    }
    setEstado("enviando");
    try {
      const r = await fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          "form-name": FORMULARIO,
          "bot-field": "",
          estrellas: String(estrellas),
          sucursal: sucursal || "Sin especificar",
          comentario: comentario.trim(),
          nombre: nombre.trim(),
        }).toString(),
      });
      if (!r.ok) throw new Error(String(r.status));
      recordar();
      setEstado("listo");
    } catch {
      setEstado("error");
    }
  };

  const elegir = (n: number) => {
    setEstrellas(n);
    if (estado === "error") setEstado("eligiendo");
  };

  // Flechas del teclado: se mueven entre las estrellas como en un grupo de opciones
  const tecla = (e: React.KeyboardEvent, i: number) => {
    const paso = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const n = Math.min(5, Math.max(1, (estrellas || i + 1) + (estrellas ? paso : 0)));
    elegir(n);
    botones.current[n - 1]?.focus();
  };

  if (estado === "listo" || (previa && estrellas === 0)) {
    const n = estado === "listo" ? estrellas : (previa?.estrellas ?? 0);
    return (
      <div aria-live="polite">
        <p className={t.titulo}>¡Gracias por tu valoración!</p>
        <p className="mt-2 flex items-center gap-1" aria-label={`${n} de 5 estrellas`}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Estrella key={i} llena={i <= n} className={`size-6 ${i <= n ? t.llena : t.vacia}`} />
          ))}
        </p>
        <p className={`mt-2 text-sm ${t.suave}`}>Nos ayuda a atenderte cada vez mejor.</p>
        <button
          type="button"
          onClick={() => {
            setPrevia(null);
            setEstrellas(0);
            setComentario("");
            setEstado("eligiendo");
          }}
          className={`mt-3 cursor-pointer text-sm ${t.enlace}`}
        >
          Dejar otra valoración
        </button>
      </div>
    );
  }

  const mostrar = encima || estrellas;
  return (
    <form onSubmit={enviar} name={FORMULARIO} className="flex flex-col gap-4">
      <div>
        <p className={t.titulo}>¿Cómo te atendimos?</p>
        <p className={`mt-1 text-sm ${t.suave}`}>Tocá las estrellas y dejanos tu valoración.</p>
      </div>

      <div>
        <div role="radiogroup" aria-label="Tu valoración, de 1 a 5 estrellas" className="-ml-1.5 flex items-center" onPointerLeave={() => setEncima(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              ref={(el) => {
                botones.current[i - 1] = el;
              }}
              type="button"
              role="radio"
              aria-checked={estrellas === i}
              aria-label={`${i} ${i === 1 ? "estrella" : "estrellas"}: ${TEXTOS[i]}`}
              tabIndex={(estrellas || 1) === i ? 0 : -1}
              onClick={() => elegir(i)}
              onKeyDown={(e) => tecla(e, i - 1)}
              onPointerEnter={(e) => e.pointerType === "mouse" && setEncima(i)}
              className={`flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-[transform,background-color] duration-150 ease-sb focus-visible:outline-2 active:scale-90 2xl:size-10 ${t.estrella}`}
            >
              <Estrella llena={i <= mostrar} className={`size-8 transition-colors duration-150 2xl:size-7 ${i <= mostrar ? t.llena : t.vacia}`} />
            </button>
          ))}
        </div>
        <p className={`mt-1 min-h-5 text-sm ${mostrar ? "font-medium" : t.suave}`} aria-live="polite">
          {TEXTOS[mostrar]}
        </p>
      </div>

      {estrellas > 0 && (
        <>
          {sucursales.length > 1 && (
            <div>
              <p id="valoracion-local" className={`mb-2 text-sm ${t.suave}`}>
                ¿En qué local?
              </p>
              <div role="radiogroup" aria-labelledby="valoracion-local" className="flex flex-wrap gap-2">
                {sucursales.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={sucursal === s}
                    onClick={() => setSucursal(sucursal === s ? "" : s)}
                    className={`h-10 cursor-pointer rounded-full border px-4 text-sm transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] ${
                      sucursal === s ? t.chipSi : t.chip
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}
          <label className="flex flex-col gap-1.5">
            <span className={`text-sm ${t.suave}`}>Contanos algo más (si querés)</span>
            <textarea
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="Por ejemplo: la atención, los precios, el pedido…"
              className={`w-full resize-y rounded-[10px] border px-3 py-2 text-base outline-none transition-colors ${t.campo}`}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className={`text-sm ${t.suave}`}>Tu nombre (si querés)</span>
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={60}
              autoComplete="given-name"
              className={`h-11 w-full rounded-[10px] border px-3 text-base outline-none transition-colors ${t.campo}`}
            />
          </label>
          {/* Trampa para robots: las personas no la ven */}
          <input name="bot-field" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
          <button
            type="submit"
            disabled={estado === "enviando"}
            className={`flex h-12 cursor-pointer items-center justify-center rounded-[10px] px-5 font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:cursor-default disabled:opacity-70 ${t.boton}`}
          >
            {estado === "enviando" ? "Enviando…" : envio === "whatsapp" ? "Enviar por WhatsApp" : "Enviar valoración"}
          </button>
          {estado === "error" && (
            <p role="alert" className={`text-sm ${t.suave}`}>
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
        </>
      )}
    </form>
  );
}
