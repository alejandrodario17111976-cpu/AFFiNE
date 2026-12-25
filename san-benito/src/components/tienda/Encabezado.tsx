"use client";

import { useEffect, useRef, useState, type SVGProps } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  blur,
  scale,
  spring,
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { cambiarSonido, sonar, useSonidoActivado } from "@/lib/sonidos";
import { useCarrito } from "./carrito";
import { useGolpeTicket } from "./Efectos";
import { VentanaMisDatos } from "./MisDatos";
import { useMiCliente } from "@/lib/mis-datos";
import {
  IconoAfiche,
  IconoBebida,
  IconoBolsa,
  IconoCandado,
  IconoCerrar,
  IconoEtiqueta,
  IconoFlecha,
  IconoHelado,
  IconoHoja,
  IconoMenu,
  IconoPasillos,
  IconoPasos,
  IconoPersona,
  IconoSilencio,
  IconoSonido,
  IconoTelefono,
  IconoTicket,
} from "./Iconos";
import { cambiarTema, useTema } from "@/lib/tema";
import Vidrio from "./Vidrio";
import { BordeDibujo, TextoRueda } from "./Rueda";
import MenuPasillos, { type PasilloMenu } from "./MenuPasillos";
import { GuirnaldaEncabezado } from "./Temporada";
import { PRESION } from "@/lib/movimiento";

/** Sol y luna: el sol se esconde girando y la luna aparece (y al revés). */
function IconoTema({ oscuro }: { oscuro: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
      <motion.g animate={{ rotate: oscuro ? 90 : 0, scale: oscuro ? 0 : 1, opacity: oscuro ? 0 : 1 }} transition={{ type: "spring", stiffness: 260, damping: 20 }} style={{ originX: "12px", originY: "12px" }}>
        <circle cx="12" cy="12" r="4.2" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="12" y1="2.6" x2="12" y2="4.6" transform={`rotate(${a} 12 12)`} />
        ))}
      </motion.g>
      <motion.path
        d="M20 14.5A8 8 0 1 1 9.5 4a6.3 6.3 0 0 0 10.5 10.5Z"
        animate={{ rotate: oscuro ? 0 : -70, scale: oscuro ? 1 : 0, opacity: oscuro ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        style={{ originX: "12px", originY: "12px" }}
      />
    </svg>
  );
}

export interface Enlace {
  href: string;
  texto: string;
}

const ICONO_SECCION: Record<string, (p: SVGProps<SVGSVGElement>) => React.ReactElement> = {
  "#especial-del-dia": IconoHoja,
  "#productos": IconoBolsa,
  "#ofertas": IconoEtiqueta,
  "#bebidas": IconoBebida,
  "#helados": IconoHelado,
  "#afiches": IconoAfiche,
  "#pasillos": IconoPasillos,
  "#como-comprar": IconoPasos,
  "#contacto": IconoTelefono,
};

/** La última sección cuyo comienzo ya pasó por debajo del encabezado. */
function seccionALaVista(enlaces: Enlace[]): string | null {
  let mejor: string | null = null;
  let alto = -Infinity;
  for (const e of enlaces) {
    const top = document.querySelector(e.href)?.getBoundingClientRect().top;
    if (top !== undefined && top <= 160 && top > alto) {
      alto = top;
      mejor = e.href;
    }
  }
  return mejor;
}

/**
 * Encabezado con el menú de las tres rayitas: secciones, sonido y AGL (el panel para
 * cambiar precios y fotos, protegido con contraseña).
 */
export default function Encabezado({
  enlaces,
  hrefAgl,
  onAgl,
  pasillos,
  alElegirPasillo,
}: {
  enlaces: Enlace[];
  hrefAgl?: string;
  onAgl?: () => void;
  /** Si vienen, "Pasillos" despliega la lista al pasar el mouse (con triángulo seguro). */
  pasillos?: PasilloMenu[];
  alElegirPasillo?: (id: string) => void;
}) {
  const { unidades, abrir, negocio } = useCarrito();
  const [menu, setMenu] = useState(false);
  const [misDatos, setMisDatos] = useState(false);
  const golpe = useGolpeTicket();
  const cliente = useMiCliente();
  const sonido = useSonidoActivado();
  const reducir = useShouldReduceMotion();
  const enMenu = useTempoTransition(motionTransition.menu);
  const pop = useTempoTransition(spring.pop);
  const panel = useRef<HTMLDivElement>(null);
  const tema = useTema();
  const oscuro = tema === "oscuro";
  const alternarTema = (e: React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    sonar("vista");
    cambiarTema(oscuro ? "claro" : "oscuro", { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  useEffect(() => {
    if (!menu) return;
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    const fuera = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setMenu(false);
    };
    window.addEventListener("keydown", cerrar);
    window.addEventListener("pointerdown", fuera);
    return () => {
      window.removeEventListener("keydown", cerrar);
      window.removeEventListener("pointerdown", fuera);
    };
  }, [menu]);

  // La sección que se está viendo al abrir el menú queda marcada en dorado
  const [actual, setActual] = useState<string | null>(null);
  const alternarMenu = () => {
    sonar("menu");
    if (!menu) setActual(seccionALaVista(enlaces));
    setMenu((v) => !v);
  };

  return (
    <>
    <Vidrio
      as="header"
      radio={0}
      escala={-60}
      borde={0.35}
      className="tono-fijo fixed inset-x-0 top-0 z-40 border-b border-oro/25 pt-[env(safe-area-inset-top,0px)] text-marfil [--vidrio-opacidad:86%]"
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 md:px-8">
        <a href="#inicio" className="min-w-0 truncate font-titulo text-[26px] leading-none tracking-[0.01em] whitespace-nowrap">
          {negocio.nombre}
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-1 whitespace-nowrap xl:flex">
          {enlaces.map((e) =>
            e.href === "#pasillos" && pasillos?.length && alElegirPasillo ? (
              <MenuPasillos key={e.href} href={e.href} texto={e.texto} pasillos={pasillos} alElegir={alElegirPasillo} />
            ) : (
              <a
                key={e.href}
                href={e.href}
                className="rueda con-borde relative rounded-lg px-4 py-2 text-[15px] text-marfil/70 transition-colors duration-150 ease-sb [--borde-dibujo:var(--color-oro)] hover:bg-marfil/5 hover:text-marfil"
              >
                <TextoRueda>{e.texto}</TextoRueda>
                <BordeDibujo radio={8} />
              </a>
            ),
          )}
        </nav>
        <div ref={panel} className="relative ml-auto flex shrink-0 items-center gap-2">
          <motion.button
            key={`ticket-${golpe}`}
            type="button"
            onClick={abrir}
            data-destino-ticket
            initial={golpe > 0 && !reducir ? { scale: 1.12 } : false}
            animate={{ scale: 1, transition: pop }}
            whileTap={PRESION}
            data-presion
            className="boton-oro flex h-10 cursor-pointer items-center gap-2 rounded-[10px] px-4 text-sm font-medium text-tinta"
            aria-label={`Abrir ticket, ${unidades} ${unidades === 1 ? "producto" : "productos"}`}
          >
            <IconoTicket className="text-lg" />
            <span className="hidden min-[360px]:inline">Ticket</span>
            <motion.span
              key={unidades}
              initial={reducir ? { opacity: 0 } : { opacity: 0, transform: "translateY(-6px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)", transition: pop }}
              className="min-w-5 text-center tabular-nums"
            >
              {unidades}
            </motion.span>
          </motion.button>
          <Vidrio
            as="button"
            type="button"
            radio={10}
            onClick={alternarTema}
            aria-label={oscuro ? "Pasar al modo claro" : "Pasar al modo oscuro"}
            title={oscuro ? "Modo claro" : "Modo oscuro"}
            className="vb relative flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-marfil/15 text-xl text-oro"
          >
            <IconoTema oscuro={oscuro} />
          </Vidrio>
          <motion.button
            type="button"
            onClick={alternarMenu}
            whileTap={PRESION}
            data-presion
            aria-expanded={menu}
            aria-haspopup="menu"
            aria-label={menu ? "Cerrar menú" : "Abrir menú"}
            className="vb vb-noche flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-marfil/15 text-xl text-marfil/85 transition-colors hover:bg-marfil/5"
          >
            {menu ? <IconoCerrar /> : <IconoMenu />}
          </motion.button>

          <AnimatePresence>
            {menu && (
              <motion.div
                role="menu"
                // Crece desde el botón que lo abre (arriba a la derecha)
                style={{ transformOrigin: "top right" }}
                initial={{ opacity: 0, scale: reducir ? 1 : scale.menu, filter: reducir ? "none" : blur.surface }}
                // Al terminar de entrar, sin filter: si no, el panel no puede desenfocar lo de atrás
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transitionEnd: { filter: "none" }, transition: enMenu }}
                exit={{ opacity: 0, scale: reducir ? 1 : scale.menu, filter: reducir ? "none" : blur.surface, transition: enMenu }}
                className="panel-vidrio absolute top-[calc(100%+10px)] right-0 max-h-[calc(100dvh-env(safe-area-inset-top,0px)-84px)] w-[min(92vw,330px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[24px] p-2"
              >
                {/* Accesos directos a cada sección de la página (también en computadora) */}
                <p className="px-2 pt-6 pb-2 text-[11px] font-medium tracking-[0.22em] text-oro/80 uppercase">Ir a</p>
                <div className="grid grid-cols-2 gap-2">
                  {enlaces.map((e, i) => {
                    const Icono = ICONO_SECCION[e.href] ?? IconoFlecha;
                    const aqui = e.href === actual;
                    const sola = enlaces.length % 2 === 1 && i === enlaces.length - 1;
                    return (
                      <a
                        key={e.href}
                        role="menuitem"
                        href={e.href}
                        aria-current={aqui ? "location" : undefined}
                        onClick={() => {
                          sonar("menu");
                          setMenu(false);
                        }}
                        className={`vb vb-noche rueda con-borde flex min-h-16 flex-col [--borde-dibujo:var(--color-oro)] items-center justify-center gap-2 rounded-xl border px-2 py-2 text-center text-[14px] leading-tight transition-colors duration-150 ease-sb ${
                          sola ? "col-span-2" : ""
                        } ${
                          aqui
                            ? "border-transparent bg-marfil text-tinta [&_svg]:text-tinta"
                            : "border-marfil/10 bg-marfil/[0.03] text-marfil/85 hover:border-marfil/25 hover:bg-marfil/[0.08] hover:text-marfil"
                        }`}
                      >
                        <Icono className="text-xl text-oro" />
                        <TextoRueda>{e.texto}</TextoRueda>
                        <BordeDibujo radio={12} />
                      </a>
                    );
                  })}
                </div>
                <div className="my-2 h-px bg-marfil/10" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenu(false);
                    setMisDatos(true);
                  }}
                  className="vb vb-noche flex h-11 w-full cursor-pointer items-center gap-4 rounded-xl px-4 text-left text-[15px] text-marfil/85 hover:bg-marfil/5"
                >
                  <IconoPersona className="text-lg text-oro" />
                  {cliente ? `Mis datos · ${cliente.nombre}` : "Mis datos"}
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={sonido}
                  onClick={() => cambiarSonido(!sonido)}
                  className="vb vb-noche mt-2 flex h-11 w-full cursor-pointer items-center gap-4 rounded-xl px-4 text-left text-[15px] text-marfil/85 hover:bg-marfil/5"
                >
                  {sonido ? <IconoSonido className="text-lg text-oro" /> : <IconoSilencio className="text-lg text-marfil/50" />}
                  {sonido ? "Sonidos activados" : "Sonidos desactivados"}
                </button>
                <div className="my-2 h-px bg-marfil/10" />
                {hrefAgl ? (
                  <a
                    role="menuitem"
                    href={hrefAgl}
                    className="vb vb-noche flex h-12 items-center gap-4 rounded-xl px-4 font-titulo text-2xl tracking-[0.18em] text-oro hover:bg-marfil/5"
                  >
                    <IconoCandado className="text-lg" />
                    AGL
                  </a>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenu(false);
                      onAgl?.();
                    }}
                    className="vb vb-noche flex h-12 w-full cursor-pointer items-center gap-4 rounded-xl px-4 text-left font-titulo text-2xl tracking-[0.18em] text-oro hover:bg-marfil/5"
                  >
                    <IconoCandado className="text-lg" />
                    AGL
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <GuirnaldaEncabezado />
    </Vidrio>
    {/* Fuera del encabezado: el vidrio (backdrop-filter) encerraría a la ventana fija */}
    <VentanaMisDatos abierta={misDatos} cerrar={() => setMisDatos(false)} />
    </>
  );
}
