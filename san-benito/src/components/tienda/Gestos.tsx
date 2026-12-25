"use client";

/*
 * Gestos del celular (pedido del dueño, 20/12):
 *
 *  - LineaDeslizable: un renglón (del ticket) que se arrastra a la izquierda y deja ver «Quitar» en
 *    rojo; pasada la mitad del ancho se cierra y avisa para deshacer.
 *  - AvisoDeshacer: el aviso con «Deshacer» que queda unos segundos después de quitar algo.
 *  - TirarParaActualizar: arrastrar hacia abajo arriba de una lista muestra una ruedita que gira con
 *    el tirón; soltando después de 70 px, la lista se vuelve a cargar.
 *  - BotonFlotante: el + redondo de vidrio (celu y compu) que se transforma en un menú y se cierra
 *    tocando afuera: «Enviar mi pedido por WhatsApp» (manda lo que dice el ticket, igual que el
 *    WhatsApp del ticket, con usePedidoWhatsapp), «Escribinos por WhatsApp» (el chat), «Buscar un
 *    producto» y «Ver mi ticket». Así lo pidió el dueño el 20/12.
 *
 * La hoja de la ficha (que se arrastra a la mitad, entera o para cerrar) y el visor de afiches (que
 * se cierra bajándolo) están en FichaProducto.tsx y Secciones.tsx.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { CURVA_ENTRADA, entradaConRebote } from "@/lib/movimiento";
import { irA } from "@/lib/desplazamiento";
import { sonar } from "@/lib/sonidos";
import { useUltimoPedido } from "@/lib/mis-datos";
import { useCarrito } from "./carrito";
import { IconoBuscar, IconoMensaje, IconoTicket } from "./Iconos";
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

/* ---------- Botón flotante con menú ---------- */

export function BotonFlotante() {
  const { abrir, unidades, servicio, reponer } = useCarrito();
  const whatsapp = usePedidoWhatsapp();
  // Lo que se mandó por WhatsApp desde acá, para poder deshacerlo
  const [mandado, setMandado] = useState<Renglon[] | null>(null);
  const ultimo = useUltimoPedido();
  const reducir = useShouldReduceMotion();
  const [abierto, setAbierto] = useState(false);
  const [visible, setVisible] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  // El aviso del pedido ocupa el borde de abajo: si está, el botón va más arriba
  const conAviso = Boolean(servicio && ultimo && ultimo.estado !== "entregado");

  // Aparece cuando ya se bajó de la portada
  useEffect(() => {
    const mirar = () => setVisible(window.scrollY > window.innerHeight * 0.7);
    mirar();
    window.addEventListener("scroll", mirar, { passive: true });
    return () => window.removeEventListener("scroll", mirar);
  }, []);

  // Se cierra tocando afuera o con Escape
  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    document.addEventListener("pointerdown", afuera);
    window.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("pointerdown", afuera);
      window.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  const buscar = () => {
    setAbierto(false);
    irA(document.getElementById("productos"));
    window.setTimeout(() => document.querySelector<HTMLInputElement>('#productos input[type="search"]')?.focus({ preventScroll: true }), 700);
  };
  // Manda el pedido con lo que dice el ticket, igual que el WhatsApp del ticket (y el ticket queda
  // vacío); si faltan tus datos o dónde retirás, abre el ticket para completarlos
  const enviarPedido = () => {
    setAbierto(false);
    const r = whatsapp.mandar();
    if (r.resultado === "enviado" && r.renglones) setMandado(r.renglones);
  };
  const acciones: { texto: string; ayuda?: string; icono: ReactNode; alTocar: () => void; destacada?: boolean; apagada?: boolean }[] = [
    ...(whatsapp.hayWhatsapp
      ? [
          {
            texto: "Enviar mi pedido por WhatsApp",
            ayuda: whatsapp.hayAlgo ? "Con lo que tenés en el ticket" : "Primero agregá productos al ticket",
            icono: <IconoEnviar />,
            alTocar: enviarPedido,
            destacada: true,
            apagada: !whatsapp.hayAlgo,
          },
          {
            texto: "Escribinos por WhatsApp",
            icono: <IconoMensaje />,
            alTocar: () => {
              setAbierto(false);
              whatsapp.chat();
            },
          },
        ]
      : []),
    { texto: "Buscar un producto", icono: <IconoBuscar />, alTocar: buscar },
    {
      texto: unidades ? `Ver mi ticket (${unidades})` : "Ver mi ticket",
      icono: <IconoTicket />,
      alTocar: () => (setAbierto(false), abrir()),
    },
  ];
  const resorte = reducir ? { duration: 0 } : { type: "spring" as const, stiffness: 300, damping: 26 };

  return (
    <>
      <AnimatePresence>
        {(visible || abierto) && (
          <motion.div
            ref={caja}
            key="flotante"
            className="fixed right-4 z-[42] md:right-8"
            style={{
              bottom: conAviso ? "calc(max(12px, env(safe-area-inset-bottom, 0px)) + 104px)" : "max(16px, env(safe-area-inset-bottom, 0px))",
            }}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1, transition: resorte }}
            exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.15 } }}
          >
            {/* Vidrio líquido como los botones del encabezado (vb vb-noche): desenfoca lo de atrás, el
              reflejo sigue al dedo y el borde tiene destellos. Cerrado es un botón redondo; abierto,
              el mismo vidrio se agranda y se vuelve el menú. */}
            <motion.div
              layout
              transition={resorte}
              className={`vb vb-noche boton-flotante tono-fijo overflow-hidden border border-marfil/20 text-marfil ${abierto ? "flotante-abierto" : ""}`}
              style={{ borderRadius: abierto ? 20 : 28 }}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {abierto ? (
                  <motion.ul
                    key="menu"
                    className="flex w-72 flex-col p-2"
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: 1,
                      transition: { delay: 0.08, duration: 0.2 },
                    }}
                    exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    aria-label="Accesos rápidos"
                  >
                    {acciones.map((a, i) => {
                      const contenido = (
                        <>
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-lg ${
                              a.destacada ? "bg-oro text-tinta" : "bg-white/8 text-oro-claro"
                            }`}
                          >
                            {a.icono}
                          </span>
                          <span className="flex min-w-0 flex-col">
                            <span className="text-[15px] font-medium">{a.texto}</span>
                            {a.ayuda && <span className="text-[12px] text-marfil/65">{a.ayuda}</span>}
                          </span>
                        </>
                      );
                      const clase =
                        "flex min-h-12 w-full cursor-pointer items-center gap-4 rounded-xl px-2 py-1 text-left transition-colors duration-150 hover:bg-white/8";
                      return (
                        <motion.li
                          key={a.texto}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{
                            opacity: 1,
                            y: 0,
                            transition: {
                              delay: 0.06 + i * 0.06,
                              duration: 0.22,
                              ease: CURVA_ENTRADA,
                            },
                          }}
                        >
                          <button
                            type="button"
                            className={`${clase} disabled:cursor-not-allowed disabled:opacity-55`}
                            onClick={a.alTocar}
                            disabled={a.apagada}
                          >
                            {contenido}
                          </button>
                        </motion.li>
                      );
                    })}
                    <li>
                      <button
                        type="button"
                        onClick={() => setAbierto(false)}
                        className="mt-1 h-10 w-full cursor-pointer rounded-xl text-sm text-marfil/70 hover:bg-white/8"
                      >
                        Cerrar
                      </button>
                    </li>
                  </motion.ul>
                ) : (
                  <motion.button
                    key="boton"
                    type="button"
                    onClick={() => {
                      sonar("menu");
                      setAbierto(true);
                    }}
                    aria-label="Accesos rápidos: enviar mi pedido, WhatsApp, buscar y ticket"
                    aria-expanded={false}
                    className="flex size-14 cursor-pointer items-center justify-center"
                    initial={{ opacity: 0 }}
                    animate={{
                      opacity: 1,
                      transition: { delay: 0.06, duration: 0.15 },
                    }}
                    exit={{ opacity: 0, transition: { duration: 0.08 } }}
                  >
                    <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    {unidades > 0 && (
                      <span className="absolute top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-oro px-1 text-[11px] font-bold text-tinta tabular-nums">
                        {unidades}
                      </span>
                    )}
                  </motion.button>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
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

/** Avión de papel: mandar el pedido. */
function IconoEnviar() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 3 10 14" />
      <path d="m21 3-7 18-4-7-7-4 18-7Z" />
    </svg>
  );
}
