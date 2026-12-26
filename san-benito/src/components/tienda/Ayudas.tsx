"use client";

/*
 * Tooltips y toast (pedido del dueño, 24/12, con una lista de componentes: toast, modal, tooltip,
 * skeleton y badge; modal, skeleton y badge ya estaban).
 *
 *  - Ayudas (tooltip): al pasar el mouse unos instantes sobre un botón que es solo un ícono (tiene
 *    aria-label y no tiene texto a la vista), o al llegar con el teclado, aparece un cartelito con
 *    lo que hace. Sirve para todos los botones así sin tocarlos uno por uno; `data-ayuda="…"` pone
 *    otro texto. En el celu no aparece (no hay mouse). El cartel es aria-hidden porque repite el
 *    nombre que el lector de pantalla ya lee.
 *  - Notificaciones (toast): un aviso breve que se va solo, con una acción opcional. Lo usa el
 *    carrito: «Agregaste … · Ver ticket» cuando el ticket está cerrado.
 */

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";

/* ---------- Tooltip ---------- */

const ESPERA = 450;
const SELECTOR = "button[aria-label], a[aria-label], [role=button][aria-label], [data-ayuda]";

function textoDe(el: HTMLElement) {
  if (el.dataset.ayuda) return el.dataset.ayuda;
  if (el.dataset.ayuda === "") return "";
  const nombre = el.getAttribute("aria-label") ?? "";
  // Solo si el botón es un ícono: si tiene texto visible, ya se entiende solo
  const visible = (el.innerText || "").replace(/[\s\d+×✕·-]/g, "");
  return visible ? "" : nombre;
}

export function Ayudas() {
  const [ayuda, setAyuda] = useState<{ texto: string; x: number; y: number; abajo: boolean } | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const reducir = useShouldReduceMotion();

  useEffect(() => {
    let espera: number | undefined;
    let actual: HTMLElement | null = null;
    const objetivo = (t: EventTarget | null) => (t instanceof Element ? (t.closest(SELECTOR) as HTMLElement | null) : null);
    const mostrar = (el: HTMLElement) => {
      const texto = textoDe(el);
      if (!texto || !el.isConnected) return;
      const r = el.getBoundingClientRect();
      const abajo = r.top < 64; // pegado arriba (el encabezado): el cartel va debajo
      setAyuda({ texto, x: r.left + r.width / 2, y: abajo ? r.bottom + 8 : r.top - 8, abajo });
    };
    const esconder = () => {
      window.clearTimeout(espera);
      actual = null;
      setAyuda(null);
    };
    const entra = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const el = objetivo(e.target);
      if (!el || el === actual) return;
      esconder();
      actual = el;
      espera = window.setTimeout(() => mostrar(el), ESPERA);
    };
    const sale = (e: PointerEvent) => {
      if (actual && !(e.relatedTarget instanceof Node && actual.contains(e.relatedTarget))) esconder();
    };
    const foco = (e: FocusEvent) => {
      const el = objetivo(e.target);
      if (!el || !el.matches(":focus-visible")) return;
      esconder();
      actual = el;
      mostrar(el);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && esconder();
    document.addEventListener("pointerover", entra);
    document.addEventListener("pointerout", sale);
    document.addEventListener("pointerdown", esconder, true);
    document.addEventListener("focusin", foco);
    document.addEventListener("focusout", esconder);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", esconder, { capture: true, passive: true });
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener("pointerover", entra);
      document.removeEventListener("pointerout", sale);
      document.removeEventListener("pointerdown", esconder, true);
      document.removeEventListener("focusin", foco);
      document.removeEventListener("focusout", esconder);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", esconder, { capture: true });
    };
  }, []);

  // Que no se salga de la pantalla por los costados (la puntita sigue apuntando al botón)
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el || !ayuda) return;
    el.style.setProperty("--corrimiento", "0px");
    const r = el.getBoundingClientRect();
    const margen = 8;
    let d = 0;
    if (r.left < margen) d = margen - r.left;
    else if (r.right > window.innerWidth - margen) d = window.innerWidth - margen - r.right;
    el.style.setProperty("--corrimiento", `${d}px`);
  }, [ayuda]);

  return (
    <AnimatePresence>
      {ayuda && (
        <motion.div
          key={`${ayuda.texto}${ayuda.x}`}
          ref={caja}
          aria-hidden
          className="tono-fijo pointer-events-none fixed z-[100] w-max max-w-60 rounded-lg bg-lapis-noche/95 px-2.5 py-1.5 text-[13px] leading-snug text-marfil shadow-flotante"
          style={{
            left: `calc(${ayuda.x}px + var(--corrimiento, 0px))`,
            top: ayuda.y,
            translate: ayuda.abajo ? "-50% 0" : "-50% -100%",
          }}
          initial={{ opacity: 0, y: reducir ? 0 : ayuda.abajo ? -4 : 4 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] } }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
        >
          {ayuda.texto}
          {/* La puntita apunta al botón */}
          <span
            className={`absolute size-2 rotate-45 bg-lapis-noche/95 ${ayuda.abajo ? "-top-1" : "-bottom-1"}`}
            style={{ left: "calc(50% - 4px - var(--corrimiento, 0px))" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Toast ---------- */

interface Aviso {
  id: number;
  texto: string;
  accion?: { texto: string; alTocar: () => void };
  /** Cuánto queda a la vista, en milisegundos (2,6 s si no se dice) */
  duracion: number;
  /** "cafe": la tacita con vapor de la bienvenida (cuando el cliente vuelve a la pestaña) */
  icono?: "cafe";
}

let aviso: Aviso | null = null;
const oyentes = new Set<() => void>();
const avisarCambio = () => oyentes.forEach((f) => f());

/** Muestra un aviso breve; si ya había uno, lo reemplaza (así, agregar varias cosas seguidas no apila avisos). */
export function avisar(
  texto: string,
  accion?: Aviso["accion"],
  extra?: { duracion?: number; icono?: Aviso["icono"] },
) {
  aviso = { id: Date.now(), texto, accion, duracion: extra?.duracion ?? 2600, icono: extra?.icono };
  avisarCambio();
}

function cerrar(id: number) {
  if (aviso?.id !== id) return;
  aviso = null;
  avisarCambio();
}

const suscribir = (f: () => void) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};

export function Notificaciones() {
  const actual = useSyncExternalStore(
    suscribir,
    () => aviso,
    () => null,
  );
  const reducir = useShouldReduceMotion();

  // Se va solo a los 2,6 s del último cambio, o lo que diga el aviso (si el mouse está encima, espera)
  const [encima, setEncima] = useState(false);
  useEffect(() => {
    if (!actual || encima) return;
    const id = window.setTimeout(() => cerrar(actual.id), actual.duracion);
    return () => window.clearTimeout(id);
  }, [actual, encima]);
  const cafe = actual?.icono === "cafe";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-[calc(73px+env(safe-area-inset-top,0px))] z-[95] flex justify-center md:top-auto md:bottom-[max(24px,env(safe-area-inset-bottom,0px))]"
    >
      <AnimatePresence>
        {actual && (
          <motion.div
            key="aviso"
            onPointerEnter={() => setEncima(true)}
            onPointerLeave={() => setEncima(false)}
            className={`tono-fijo pointer-events-auto flex max-w-sm min-w-0 items-center gap-2 rounded-2xl bg-lapis-noche/95 py-2 pr-2 text-marfil shadow-flotante backdrop-blur ${cafe ? "pl-2" : "pl-4"}`}
            initial={{ opacity: 0, y: reducir ? 0 : cafe ? -24 : -12, scale: reducir ? 1 : cafe ? 0.86 : 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              // La bienvenida entra con un resorte más vivo (rebota un poquito al llegar)
              transition: cafe ? { type: "spring", stiffness: 420, damping: 15 } : { type: "spring", stiffness: 300, damping: 22 },
            }}
            exit={{ opacity: 0, y: reducir ? 0 : -8, transition: { duration: 0.16 } }}
          >
            {cafe && <TacitaConVapor quieta={reducir} />}
            <p className="min-w-0 truncate text-sm">{actual.texto}</p>
            {actual.accion ? (
              <button
                type="button"
                onClick={() => {
                  actual.accion?.alTocar();
                  cerrar(actual.id);
                }}
                className="h-10 shrink-0 cursor-pointer rounded-xl px-3 text-sm font-semibold text-oro-claro transition-colors duration-150 hover:bg-white/10"
              >
                {actual.accion.texto}
              </button>
            ) : (
              <span className="w-2" />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* La tacita de la bienvenida: aparece con un resorte y le sale vapor (el café sigue calentito) */
function TacitaConVapor({ quieta }: { quieta: boolean }) {
  return (
    <motion.span
      aria-hidden
      className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/10 text-oro-claro"
      initial={quieta ? false : { scale: 0.4, rotate: -14 }}
      animate={{ scale: 1, rotate: 0, transition: { type: "spring", stiffness: 380, damping: 12, delay: 0.08 } }}
    >
      <svg viewBox="0 0 28 28" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {[9, 13.5, 18].map((x, i) => (
          <motion.path
            key={x}
            d={`M${x} 10.5c-1.4-1.6 1.4-2.9 0-4.5`}
            className="text-marfil/70"
            stroke="currentColor"
            initial={quieta ? false : { opacity: 0, y: 2 }}
            animate={quieta ? { opacity: 0.8 } : { opacity: [0, 0.9, 0], y: [2, -1, -4] }}
            transition={quieta ? undefined : { duration: 1.6, repeat: Infinity, delay: 0.3 + i * 0.35, ease: "easeOut" }}
          />
        ))}
        <path d="M5.5 13.5h16v4.2a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6z" fill="currentColor" stroke="none" />
        <path d="M21.5 15h1.3a2.6 2.6 0 0 1 0 5.2h-1.8" />
        <path d="M4 25.5h20" />
      </svg>
    </motion.span>
  );
}
