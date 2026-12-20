"use client";

/*
 * Gestos del celular (pedido del dueño, 20/12):
 *
 *  - LineaDeslizable: un renglón (del ticket) que se arrastra a la izquierda y deja ver «Quitar» en
 *    rojo; pasada la mitad del ancho se cierra y avisa para deshacer.
 *  - AvisoDeshacer: el aviso con «Deshacer» que queda unos segundos después de quitar algo.
 *  - TirarParaActualizar: arrastrar hacia abajo arriba de una lista muestra una ruedita que gira con
 *    el tirón; soltando después de 70 px, la lista se vuelve a cargar.
 *  - BotonFlotante: un botón redondo de vidrio (celu y compu) que con un toque manda el pedido por
 *    WhatsApp: hace lo mismo que el WhatsApp del ticket (usePedidoWhatsapp). Lo eligió el dueño en
 *    lugar del menú de 3 acciones (20/12).
 *
 * La hoja de la ficha (que se arrastra a la mitad, entera o para cerrar) y el visor de afiches (que
 * se cierra bajándolo) están en FichaProducto.tsx y Secciones.tsx.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { CURVA_ENTRADA, entradaConRebote } from "@/lib/movimiento";
import { sonar } from "@/lib/sonidos";
import { useUltimoPedido } from "@/lib/mis-datos";
import { useCarrito } from "./carrito";
import { IconoMensaje } from "./Iconos";
import { usePedidoWhatsapp, type Renglon } from "./pedido-whatsapp";

/* ---------- Deslizar para quitar ---------- */

export function LineaDeslizable({ children, alQuitar, fondo = "#f7f5ef" }: { children: ReactNode; alQuitar: () => void; fondo?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const reducir = useShouldReduceMotion();
  const [quitando, setQuitando] = useState(false);
  // El rojo de atrás aparece a medida que se corre el renglón
  const rojo = useTransform(x, [-96, -12, 0], [1, 0.35, 0]);

  const quitar = () => {
    if (quitando) return;
    const ancho = caja.current?.offsetWidth ?? 320;
    setQuitando(true);
    if (reducir) {
      alQuitar();
      return;
    }
    void animate(x, -ancho, { duration: 0.2, ease: CURVA_ENTRADA });
  };

  const alSoltar = (_: PointerEvent, info: PanInfo) => {
    const ancho = caja.current?.offsetWidth ?? 320;
    if (-x.get() > ancho * 0.5 || (info.velocity.x < -900 && -x.get() > 40)) quitar();
    else void animate(x, 0, { type: "spring", stiffness: 500, damping: 40 });
  };

  return (
    <motion.div
      ref={caja}
      className="relative overflow-hidden"
      animate={quitando && !reducir ? { height: 0, opacity: 0 } : undefined}
      transition={{ duration: 0.22, ease: CURVA_ENTRADA, delay: 0.16 }}
      onAnimationComplete={() => quitando && alQuitar()}
    >
      <motion.button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={quitar}
        style={{ opacity: rojo }}
        className="absolute inset-0 flex cursor-pointer items-center justify-end bg-[#c8102e] pr-4 text-[12px] font-bold tracking-[0.12em] text-white uppercase"
      >
        Quitar
      </motion.button>
      <motion.div
        drag={reducir ? false : "x"}
        dragDirectionLock
        dragConstraints={{ left: -2000, right: 0 }}
        dragElastic={{ left: 0.08, right: 0.04 }}
        dragMomentum={false}
        onDragEnd={alSoltar}
        style={{ x, backgroundColor: fondo }}
        className="relative touch-pan-y"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** El aviso de «Deshacer» (con el rebote de los avisos). */
export function AvisoDeshacer({ texto, alDeshacer, alCerrar }: { texto: string | null; alDeshacer: () => void; alCerrar: () => void }) {
  const reducir = useShouldReduceMotion();
  useEffect(() => {
    if (!texto) return;
    const id = window.setTimeout(alCerrar, 5000);
    return () => window.clearTimeout(id);
  }, [texto, alCerrar]);
  return (
    <AnimatePresence>
      {texto && (
        <motion.div
          key={texto}
          role="status"
          aria-live="polite"
          className="tono-fijo fixed inset-x-4 bottom-[max(16px,env(safe-area-inset-bottom,0px))] z-[90] mx-auto flex max-w-sm items-center justify-between gap-4 rounded-2xl bg-lapis-noche/95 py-2 pr-2 pl-4 text-marfil shadow-flotante backdrop-blur"
          {...entradaConRebote(reducir)}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          <p className="min-w-0 truncate text-sm">{texto}</p>
          <button
            type="button"
            onClick={alDeshacer}
            className="h-10 shrink-0 cursor-pointer rounded-xl px-4 text-sm font-semibold text-oro-claro transition-colors duration-150 hover:bg-white/10"
          >
            Deshacer
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------- Tirar para actualizar ---------- */

/** El primer contenedor con scroll propio (o la página). */
function contenedorConScroll(el: HTMLElement | null): HTMLElement | null {
  for (let n = el?.parentElement ?? null; n; n = n.parentElement) {
    const o = getComputedStyle(n).overflowY;
    if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight) return n;
  }
  return null;
}

const UMBRAL = 70;

export function TirarParaActualizar({ alActualizar, children }: { alActualizar: () => Promise<unknown> | unknown; children: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null);
  const tiron = useMotionValue(0);
  const [actualizando, setActualizando] = useState(false);
  const giro = useTransform(tiron, [0, UMBRAL], [0, 300]);
  const opacidad = useTransform(tiron, [0, 24, UMBRAL], [0, 0.6, 1]);
  const contenidoY = useTransform(tiron, (v) => v * 0.6);
  const actualizarRef = useRef(alActualizar);
  useEffect(() => {
    actualizarRef.current = alActualizar;
  }, [alActualizar]);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    let inicio: number | null = null;
    let ocupado = false;
    const arriba = () => {
      const c = contenedorConScroll(el);
      return c ? c.scrollTop <= 0 : window.scrollY <= 0;
    };
    const alEmpezar = (e: TouchEvent) => {
      inicio = !ocupado && e.touches.length === 1 && arriba() ? e.touches[0].clientY : null;
    };
    const alMover = (e: TouchEvent) => {
      if (inicio === null) return;
      const dy = e.touches[0].clientY - inicio;
      if (dy <= 0) {
        tiron.set(0);
        return;
      }
      // Tirón con resistencia (cuesta un poco más a medida que se estira)
      tiron.set(Math.min(140, dy * 0.55));
      if (e.cancelable) e.preventDefault();
    };
    const alSoltar = async () => {
      if (inicio === null) return;
      inicio = null;
      if (tiron.get() >= UMBRAL) {
        ocupado = true;
        setActualizando(true);
        sonar("menu");
        void animate(tiron, UMBRAL, { duration: 0.2, ease: CURVA_ENTRADA });
        try {
          await actualizarRef.current();
        } finally {
          ocupado = false;
          setActualizando(false);
          void animate(tiron, 0, { duration: 0.3, ease: CURVA_ENTRADA });
        }
      } else void animate(tiron, 0, { type: "spring", stiffness: 400, damping: 32 });
    };
    el.addEventListener("touchstart", alEmpezar, { passive: true });
    el.addEventListener("touchmove", alMover, { passive: false });
    el.addEventListener("touchend", alSoltar);
    el.addEventListener("touchcancel", alSoltar);
    return () => {
      el.removeEventListener("touchstart", alEmpezar);
      el.removeEventListener("touchmove", alMover);
      el.removeEventListener("touchend", alSoltar);
      el.removeEventListener("touchcancel", alSoltar);
    };
  }, [tiron]);

  return (
    <div ref={raiz} className="relative" style={{ overscrollBehaviorY: "contain" }}>
      <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 flex justify-center" style={{ opacity: opacidad }}>
        <motion.span
          className={`mt-2 block size-8 rounded-full border-[3px] border-oro/30 border-t-oro ${actualizando ? "animate-spin" : ""}`}
          style={actualizando ? undefined : { rotate: giro }}
        />
      </motion.div>
      {actualizando && (
        <span className="sr-only" role="status">
          Actualizando…
        </span>
      )}
      <motion.div style={{ y: contenidoY }}>{children}</motion.div>
    </div>
  );
}

/* ---------- Botón flotante: el pedido por WhatsApp con un toque ---------- */

export function BotonFlotante() {
  const { unidades, servicio, reponer } = useCarrito();
  const whatsapp = usePedidoWhatsapp();
  const ultimo = useUltimoPedido();
  const reducir = useShouldReduceMotion();
  const [visible, setVisible] = useState(false);
  // Lo que se mandó por WhatsApp desde acá, para poder deshacerlo
  const [mandado, setMandado] = useState<Renglon[] | null>(null);
  // El aviso del pedido ocupa el borde de abajo: si está, el botón va más arriba
  const conAviso = Boolean(servicio && ultimo && ultimo.estado !== "entregado");

  // Aparece cuando ya se bajó de la portada
  useEffect(() => {
    const mirar = () => setVisible(window.scrollY > window.innerHeight * 0.7);
    mirar();
    window.addEventListener("scroll", mirar, { passive: true });
    return () => window.removeEventListener("scroll", mirar);
  }, []);

  if (!whatsapp.hayWhatsapp) return null;
  // Hace lo mismo que el WhatsApp del ticket: con productos manda el pedido (y el ticket queda vacío);
  // si faltan tus datos o dónde retirás, abre el ticket; sin productos, abre el chat con el negocio
  const mandar = () => {
    const r = whatsapp.mandar();
    if (r.resultado === "enviado" && r.renglones) setMandado(r.renglones);
  };
  const etiqueta = whatsapp.hayAlgo ? "Enviar mi pedido por WhatsApp" : "Escribinos por WhatsApp";
  const resorte = reducir ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 26 };

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.button
            key="flotante"
            type="button"
            onClick={mandar}
            aria-label={etiqueta}
            title={etiqueta}
            // Vidrio líquido como los botones del encabezado: desenfoca lo de atrás, el reflejo sigue
            // al dedo y el borde tiene destellos
            className="vb vb-noche tono-fijo fixed right-4 z-[42] flex size-14 cursor-pointer items-center justify-center rounded-full border border-marfil/20 text-marfil md:right-8"
            style={{ bottom: conAviso ? "calc(max(12px, env(safe-area-inset-bottom, 0px)) + 104px)" : "max(16px, env(safe-area-inset-bottom, 0px))" }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: resorte }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
          >
            <IconoMensaje className="text-[24px]" />
            {unidades > 0 && (
              <span className="absolute -top-1 -right-1 flex min-w-6 items-center justify-center rounded-full bg-oro px-1 py-0.5 text-[12px] font-bold text-tinta tabular-nums">
                {unidades}
              </span>
            )}
          </motion.button>
        )}
      </AnimatePresence>
      <AvisoDeshacer
        texto={mandado ? "Pedido enviado por WhatsApp: el ticket quedó vacío" : null}
        alCerrar={() => setMandado(null)}
        alDeshacer={() => {
          if (mandado) reponer(mandado);
          setMandado(null);
        }}
      />
    </>
  );
}
