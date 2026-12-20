"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { code128 } from "@/lib/code128";
import {
  
  
  transition as motionTransition,
  useShouldReduceMotion,
  useTempoTransition,
} from "@animate-ui/react/utils/motion";
import { dniConPuntos } from "@/lib/clientes";
import { FUENTE_TICKET } from "@/lib/fuentes";
import { guardarUltimoPedido, useMiCliente, useUltimoPedido } from "@/lib/mis-datos";
import { sonar } from "@/lib/sonidos";
import { irA, useSinDesplazamiento } from "@/lib/desplazamiento";
import { NOMBRES_PAGO, type EleccionEntrega, type Entrega, type MetodoPago, type Pedido } from "@/lib/tipos";
import { enDolares } from "@/lib/formato";
import { detalleLinea, textoPedido, useCarrito, type LineaTicket } from "./carrito";
import { lanzarConfeti } from "./Efectos";
import { FormularioCliente } from "./MisDatos";
import { useTemporada } from "./Temporada";
import PrecioAnimado from "./PrecioAnimado";
import { IconoCerrar, IconoCopiar, IconoFlecha, IconoMas, IconoMenos, IconoMensaje } from "./Iconos";
import { CURVA_ENTRADA, ESCALONADO, PRESION } from "@/lib/movimiento";
import { AvisoDeshacer, LineaDeslizable } from "./Gestos";
import { CLAVE_ENTREGA, CLAVE_PAGO, leerEntregaGuardada, type Renglon } from "./pedido-whatsapp";
import { numeroNuevo, registrarPedidoWeb } from "./pedido-web";

/** Código de barras Code 128 con el número de pedido (se puede escanear). */
function CodigoBarras({ valor }: { valor: string }) {
  const codigo = code128(valor);
  if (!codigo) return null;
  return (
    <svg
      className="mx-auto h-11 max-w-full"
      viewBox={`0 0 ${codigo.ancho} 44`}
      width={codigo.ancho * 1.6}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Código de barras del pedido ${valor}`}
    >
      {codigo.barras.map(([x, w]) => (
        <rect key={x} x={x} y={0} width={w} height={44} fill="#2a2622" />
      ))}
    </svg>
  );
}


/** Una fila del ticket: texto a la izquierda, importe a la derecha y puntos de relleno al medio. */

function Fila({ izquierda, derecha, fuerte = false }: { izquierda: string; derecha: string; fuerte?: boolean }) {
  return (
    <div className={`flex items-baseline gap-1 ${fuerte ? "font-bold" : ""}`}>
      <span className="min-w-0 [overflow-wrap:anywhere]">{izquierda}</span>
      <span className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-current opacity-40" aria-hidden />
      <span className="shrink-0 tabular-nums">{derecha}</span>
    </div>
  );
}

function Corte() {
  return (
    <div className="my-4 overflow-hidden whitespace-nowrap opacity-60 select-none" aria-hidden>
      {"- ".repeat(40)}
    </div>
  );
}

const ESTADO_TEXTO = { pendiente: "En preparación", listo: "¡Listo para retirar!", entregado: "Entregado" } as const;

const mismaEntrega = (a?: EleccionEntrega, b?: EleccionEntrega) =>
  !!a && !!b && a.tipo === b.tipo && (a.tipo === "domicilio" || (b.tipo === "retiro" && a.sucursal === b.sucursal));

/** Las líneas del ticket, sean del carrito o de un pedido ya enviado. */
type LineaVista = {
  id: string;
  /** Línea del ticket (producto y color): las líneas de un pedido ya mandado no se editan. */
  clave?: string;
  color?: string;
  nombre: string;
  presentacion: string;
  cantidad: number;
  unitario: number;
  ahorro: number;
  editable: boolean;
};

function desdeCarrito(l: LineaTicket): LineaVista {
  return {
    id: l.producto.id,
    clave: l.clave,
    ...(l.color ? { color: l.color } : {}),
    nombre: l.producto.nombre,
    presentacion: detalleLinea(l.producto.presentacion, l.color),
    cantidad: l.cantidad,
    unitario: l.producto.precio,
    ahorro: l.ahorro,
    editable: true,
  };
}

function PanelTicket({ alSeguir }: { alSeguir: () => void }) {
  useSinDesplazamiento();
  const { lineas, total, ahorro, unidades, cerrar, agregar, quitar, eliminar, reponer, vaciar, precio, negocio, servicio } = useCarrito();
  // Lo último que se quitó (deslizando un renglón o mandando el pedido), para poder deshacerlo
  const [deshacer, setDeshacer] = useState<{ texto: string; renglones: Renglon[] } | null>(null);
  const cerrarDeshacer = useCallback(() => setDeshacer(null), []);
  const cliente = useMiCliente();
  const temporada = useTemporada();
  const ultimo = useUltimoPedido();
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const [copiado, setCopiado] = useState<"no" | "si" | "error">("no");
  const [paso, setPaso] = useState<"ticket" | "datos">("ticket");
  const [enviado, setEnviado] = useState<Pedido | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [ahora, setAhora] = useState(() => new Date());
  // El número que va en el mensaje (con dos cifras al azar); uno nuevo después de cada pedido
  const [numeroLocal, setNumeroLocal] = useState(() => numeroNuevo(ahora));
  // Cómo va a pagar (se recuerda en este teléfono para la próxima)
  const metodos = negocio.pagos ?? [];
  const [pago, setPago] = useState<MetodoPago | undefined>(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_PAGO) as MetodoPago | null;
      return guardado && metodos.includes(guardado) ? guardado : undefined;
    } catch {
      return undefined;
    }
  });
  const elegirPago = (m: MetodoPago) => {
    const nuevo = pago === m ? undefined : m;
    setPago(nuevo);
    sonar("menu");
    try {
      if (nuevo) window.localStorage.setItem(CLAVE_PAGO, nuevo);
      else window.localStorage.removeItem(CLAVE_PAGO);
    } catch {
      /* sin almacenamiento: se elige de nuevo la próxima vez */
    }
  };
  // Cómo lo recibe: lo retira en una de las sucursales o se lo llevan (con el costo del envío)
  const sucursales = negocio.sucursales.filter((s) => s.nombre);
  const costoEnvio = Math.max(0, negocio.costoEnvio || 0);
  // El envío a domicilio se ofrece solo si está prendido en AGL (Datos del negocio)
  const hayEnvio = negocio.envioDomicilio === true;
  const pideEntrega = sucursales.length > 0;
  const [entregaGuardada, setEntrega] = useState<EleccionEntrega | undefined>(() => leerEntregaGuardada(sucursales.map((s) => s.nombre)));
  // Si había elegido envío y ahora no hay, tiene que volver a elegir dónde retira
  const entrega = entregaGuardada?.tipo === "domicilio" && !hayEnvio ? undefined : entregaGuardada;
  const elegirEntrega = (e: EleccionEntrega) => {
    setEntrega(e);
    setError("");
    sonar("menu");
    try {
      window.localStorage.setItem(CLAVE_ENTREGA, e.tipo === "domicilio" ? "domicilio" : `retiro:${e.sucursal}`);
    } catch {
      /* sin almacenamiento: se elige de nuevo la próxima vez */
    }
  };
  const entregaElegida: Entrega | undefined =
    entrega?.tipo === "domicilio" ? { tipo: "domicilio", costo: costoEnvio } : entrega;
  const reducir = useShouldReduceMotion();
  const entrar = useTempoTransition(motionTransition.sheet);
  const salir = useTempoTransition(motionTransition.dismiss);
  const cambio = useTempoTransition(motionTransition.menu);

  const numero = enviado?.numero ?? numeroLocal;
  const fechaPedido = enviado ? new Date(enviado.creado) : ahora;
  const fecha = new Intl.DateTimeFormat(negocio.locale, { dateStyle: "short" }).format(fechaPedido);
  const hora = new Intl.DateTimeFormat(negocio.locale, { timeStyle: "short" }).format(fechaPedido);
  const estado = enviado && ultimo?.numero === enviado.numero ? ultimo.estado : enviado ? "pendiente" : null;

  const vista: LineaVista[] = enviado
    ? enviado.lineas.map((l) => ({ ...l, unitario: l.precioUnitario, editable: false }))
    : lineas.map(desdeCarrito);
  // Con el ticket vacío no se cobra el envío ni se imprimen la entrega y el pago (todavía no hay pedido)
  const conProductos = lineas.length > 0;
  const entregaVista = enviado ? enviado.entrega : conProductos ? entregaElegida : undefined;
  const envioVista = entregaVista?.tipo === "domicilio" ? entregaVista.costo : 0;
  const totalVista = enviado ? enviado.total : total + envioVista;
  const pagoVista = enviado ? enviado.pago : conProductos ? pago : undefined;
  const cotizacionVista = enviado ? enviado.cotizacionUsd : negocio.cotizacionUsd;
  // Total en dólares: si eligió pagar en USD, o como referencia si el negocio los acepta
  const usdVista = enviado
    ? enviado.pago === "usd" && enviado.cotizacionUsd
      ? enDolares(enviado.total, { locale: negocio.locale, pagos: ["usd"], cotizacionUsd: enviado.cotizacionUsd })
      : null
    : enDolares(totalVista, negocio);
  const ahorroVista = enviado ? enviado.ahorro : ahorro;
  const unidadesVista = enviado ? enviado.lineas.reduce((s, l) => s + l.cantidad, 0) : unidades;

  useEffect(() => {
    botonCerrar.current?.focus();
    const alPresionar = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", alPresionar);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Mientras sale el papel, suena la impresora
    const impresora = lineas.length > 0 ? window.setTimeout(() => sonar("impresion"), 380) : undefined;
    return () => {
      window.removeEventListener("keydown", alPresionar);
      document.body.style.overflow = overflow;
      window.clearTimeout(impresora);
    };
    // Solo al abrir el ticket
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const texto = enviado
    ? textoPedido(
        enviado.lineas.map((l) => ({
          clave: l.id,
          producto:{ nombre: l.nombre, presentacion: l.presentacion, precio: l.precioUnitario } as LineaTicket["producto"],
          cantidad: l.cantidad,
          subtotal: l.subtotal,
          ahorro: l.ahorro,
        })),
        enviado.total,
        negocio,
        enviado.numero,
        enviado.cliente,
        enviado.pago,
        enviado.cotizacionUsd,
        enviado.entrega,
      )
    : textoPedido(lineas, totalVista, negocio, numero, cliente, pago, negocio.cotizacionUsd, entregaElegida);
  const enlaceWhatsapp = negocio.whatsapp ? `https://wa.me/${negocio.whatsapp}?text=${encodeURIComponent(texto)}` : null;

  const copiar = async () => {
    if (faltaEntrega()) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(texto);
      ok = true;
    } catch {
      // Copia de respaldo para navegadores que no dejan usar el portapapeles
      const area = document.createElement("textarea");
      area.value = texto;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand("copy");
      area.remove();
    }
    sonar(ok ? "pedido" : "error");
    setCopiado(ok ? "si" : "error");
    window.setTimeout(() => setCopiado("no"), 2400);
  };

  // Sin elegir cómo lo recibe no se manda: el negocio tiene que saber dónde prepararlo
  const faltaEntrega = () => {
    if (!pideEntrega || enviado || entrega) return false;
    sonar("error");
    setError("Elegí si lo retirás en el local (Las Catitas o La Dormida) o si te lo llevamos a tu casa");
    document.getElementById("como-recibis")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return true;
  };

  const enviar = async () => {
    if (!servicio || !cliente || enviando) return;
    if (faltaEntrega()) return;
    setEnviando(true);
    setError("");
    const r = await servicio.enviar({ cliente, items: lineas.map((l) => ({ id: l.producto.id, cantidad: l.cantidad, ...(l.color ? { color: l.color } : {}) })), pago, entrega });
    setEnviando(false);
    if (!r.ok) {
      sonar("error");
      setError(r.error);
      return;
    }
    setEnviado(r.valor);
    guardarUltimoPedido({
      numero: r.valor.numero,
      dni: r.valor.cliente.dni,
      total: r.valor.total,
      creado: r.valor.creado,
      estado: "pendiente",
    });
    sonar("pedido");
    const caja = botonCerrar.current?.closest("aside")?.getBoundingClientRect();
    lanzarConfeti(caja ? caja.left + caja.width / 2 : undefined, caja ? caja.top + caja.height * 0.6 : undefined);
    vaciar(false);
  };

  // Mandado por WhatsApp, el pedido terminó: el ticket queda completamente vacío (con «Deshacer» por
  // si WhatsApp no se abrió). Se vacía un instante después, cuando el enlace ya salió con el texto.
  const terminarPorWhatsapp = () => {
    sonar("pedido");
    const renglones: Renglon[] = lineas.map((l) => ({ id: l.producto.id, cantidad: l.cantidad, ...(l.color ? { color: l.color } : {}) }));
    // En sanbenitomza.com el pedido también queda guardado para AGL, con el mismo número del mensaje
    if (!enviado && cliente && renglones.length) {
      registrarPedidoWeb({ numero, cliente, items: renglones, pago, entrega: entregaElegida });
      const nuevo = new Date();
      window.setTimeout(() => {
        setAhora(nuevo);
        setNumeroLocal(numeroNuevo(nuevo));
      }, 300);
    }
    window.setTimeout(() => {
      if (renglones.length) {
        vaciar(false);
        setDeshacer({ texto: "Pedido enviado por WhatsApp: el ticket quedó vacío", renglones });
      }
      setEnviado(null);
    }, 300);
  };

  // Cierra el ticket y vuelve a los productos; lo que ya está en el ticket queda guardado
  const seguirComprando = () => {
    alSeguir();
    cerrar();
  };

  const oculto = { transform: reducir ? "translateY(0%)" : "translateY(-102%)", opacity: reducir ? 0 : 1 };
  const hayAlgo = vista.length > 0;

  return (
    <>
      <motion.div
        key="fondo"
        className="fixed inset-0 z-50 bg-lapis-noche/55 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: entrar }}
        exit={{ opacity: 0, transition: salir }}
        onClick={cerrar}
      />
      <motion.aside
        key="ticket"
        role="dialog"
        aria-modal="true"
        aria-label="Tu ticket"
        data-lenis-prevent
        className="fixed top-0 right-0 z-[60] flex h-full w-full flex-col pt-[env(safe-area-inset-top,0px)] sm:w-[460px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, transition: { delay: 0.25 } }}
      >
        {/* Impresora: carcasa de metal con la ranura de salida del papel */}
        <div className="tono-fijo relative z-10 mx-4 mt-4 rounded-[24px] bg-[linear-gradient(180deg,#2b3340,#11151c)] px-4 pt-4 pb-6 text-marfil shadow-[0_18px_40px_-12px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.12)]">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm text-marfil/70">
              <motion.span
                className="size-2 rounded-full bg-[#5BD17B] shadow-[0_0_6px_#5BD17B]"
                animate={enviando ? { opacity: [1, 0.25, 1] } : { opacity: 1 }}
                transition={enviando ? { duration: 0.8, repeat: Infinity } : undefined}
                aria-hidden
              />
              {paso === "datos" ? "Tus datos" : enviado ? `Pedido ${enviado.numero}` : "Tu ticket"}
            </span>
            <motion.button
              ref={botonCerrar}
              type="button"
              onClick={cerrar}
              whileTap={PRESION}
              data-presion
              aria-label="Cerrar ticket"
              className="vb vb-noche flex size-9 cursor-pointer items-center justify-center rounded-lg text-lg text-marfil/70 transition-colors hover:bg-white/10 hover:text-marfil"
            >
              <IconoCerrar />
            </motion.button>
          </div>
          <div className="absolute inset-x-6 bottom-2 h-2 rounded-full bg-black shadow-[inset_0_2px_3px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.08)]" />
        </div>

        {/* Todo el ticket se desliza junto: el papel entero y, abajo, lo que no es urgente */}
        <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
        <AnimatePresence mode="wait" initial={false}>
          {paso === "datos" ? (
            <motion.div
              key="datos"
              className="grano relative mx-4 mt-4 rounded-[34px] border border-oro/25 bg-lapis-hondo p-6 text-marfil"
              initial={{ opacity: 0, transform: "translateY(12px)" }}
              animate={{ opacity: 1, transform: "translateY(0px)", transition: cambio }}
              exit={{ opacity: 0, transform: "translateY(12px)", transition: cambio }}
            >
              <h2 className="font-titulo text-3xl">Tus datos</h2>
              <p className="mt-1 mb-4 text-sm text-marfil/60">Van impresos en el ticket para que el negocio sepa de quién es el pedido</p>
              <FormularioCliente textoBoton="Listo, volver al ticket" alGuardar={() => setPaso("ticket")} />
              <button
                type="button"
                onClick={() => setPaso("ticket")}
                className="mt-4 w-full cursor-pointer py-2 text-sm text-marfil/60 hover:text-marfil"
              >
                Volver sin guardar
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="ticket"
              className="-mt-4 overflow-hidden px-8"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: cambio }}
            >
              <motion.div
                className="ticket-papel borde-ticket relative px-6 pt-8 pb-12"
                style={{ fontFamily: FUENTE_TICKET }}
                initial={oculto}
                animate={{ transform: "translateY(0%)", opacity: 1, transition: { duration: reducir ? 0.2 : 0.9, ease: [0.25, 1, 0.5, 1] } }}
                exit={{ ...oculto, transition: salir }}
              >
                <div className="text-center">
                  <p className="text-[22px] font-bold tracking-[0.14em] uppercase [overflow-wrap:anywhere]">{negocio.nombre}</p>
                  <p className="mt-1 text-[13px] whitespace-pre-line [overflow-wrap:anywhere]">{negocio.eslogan}</p>
                  {temporada && <p className="mt-1 text-[12px] font-bold uppercase">*** {temporada.saludo} ***</p>}
                  {negocio.sucursales.map((s) => (
                    <p key={`${s.nombre}${s.direccion}`} className="text-[11px] whitespace-pre-line uppercase [overflow-wrap:anywhere]">
                      {s.direccion}
                      {s.nombre ? ` · ${s.nombre}` : ""}
                    </p>
                  ))}
                </div>
                <Corte />
                <div className="text-[12px] uppercase">
                  <Fila izquierda="Pedido N.º" derecha={numero} />
                  <Fila izquierda={`Fecha ${fecha}`} derecha={`Hora ${hora}`} />
                </div>
                {(enviado?.cliente ?? cliente) && (
                  <>
                    <Corte />
                    <div className="text-[12px] uppercase">
                      <Fila
                        izquierda="Cliente"
                        derecha={`${(enviado?.cliente ?? cliente)!.nombre} ${(enviado?.cliente ?? cliente)!.apellido}`}
                      />
                      <Fila izquierda="DNI" derecha={dniConPuntos((enviado?.cliente ?? cliente)!.dni)} />
                      <Fila izquierda="Celular" derecha={(enviado?.cliente ?? cliente)!.telefono} />
                      <Fila
                        izquierda="Domicilio"
                        derecha={[(enviado?.cliente ?? cliente)!.domicilio, (enviado?.cliente ?? cliente)!.localidad].filter(Boolean).join(", ")}
                      />
                    </div>
                  </>
                )}
                <Corte />

                {!hayAlgo ? (
                  <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <p className="text-[13px] uppercase">Tu ticket está vacío</p>
                    <p className="max-w-[26ch] text-[13px] normal-case opacity-75">Tocá «Agregar» en cualquier producto y aparece acá, con el total al instante.</p>
                    <button
                      type="button"
                      onClick={seguirComprando}
                      className="mt-1 h-11 cursor-pointer rounded-full border border-current/30 px-6 text-[13px] font-semibold uppercase transition-colors duration-150 hover:bg-black/5"
                    >
                      Ver productos
                    </button>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-4 text-[13px]">
                    <AnimatePresence initial>
                      {vista.map((l, i) => (
                        <motion.li
                          key={l.clave ?? `${l.id}-${i}`}
                          layout
                          // Cada línea se "imprime" de arriba hacia abajo
                          initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
                          animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
                          exit={{ opacity: 0, transition: salir }}
                          transition={{ delay: 0.55 + Math.min(i, 8) * ESCALONADO, duration: 0.2, ease: CURVA_ENTRADA }}
                        >
                          {/* Deslizar a la izquierda para quitar el renglón (con «Deshacer») */}
                          <LineaDeslizable
                            fondo={l.editable ? "#f7f5ef" : "transparent"}
                            alQuitar={() => {
                              if (!l.editable) return;
                              eliminar(l.id, l.color);
                              setDeshacer({ texto: `Quitaste ${l.nombre}`, renglones: [{ id: l.id, cantidad: l.cantidad, ...(l.color ? { color: l.color } : {}) }] });
                            }}
                          >
                          <p className="text-[12px]">
                            {l.cantidad} x {precio(l.unitario)}
                          </p>
                          <Fila izquierda={l.nombre.toUpperCase()} derecha={precio(l.unitario * l.cantidad)} />
                          {l.ahorro > 0 && <Fila izquierda="  Promo por cantidad" derecha={`-${precio(l.ahorro)}`} />}
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className="opacity-70">{l.presentacion}</span>
                            {l.editable && (
                              <span className="flex items-center border border-current/40">
                                <button
                                  type="button"
                                  onClick={() => quitar(l.id, l.color)}
                                  aria-label={`Quitar una unidad de ${l.nombre}`}
                                  className="relative flex size-7 cursor-pointer items-center justify-center after:absolute after:-inset-2 hover:bg-black/5"
                                >
                                  <IconoMenos />
                                </button>
                                <span className="w-7 text-center font-bold tabular-nums">{l.cantidad}</span>
                                <button
                                  type="button"
                                  onClick={() => agregar(l.id, l.color)}
                                  aria-label={`Agregar una unidad de ${l.nombre}`}
                                  className="relative flex size-7 cursor-pointer items-center justify-center after:absolute after:-inset-2 hover:bg-black/5"
                                >
                                  <IconoMas />
                                </button>
                              </span>
                            )}
                          </div>
                          </LineaDeslizable>
                        </motion.li>
                      ))}
                    </AnimatePresence>
                  </ul>
                )}

                <Corte />
                <div className="text-[13px] uppercase">
                  <Fila izquierda="Artículos" derecha={String(unidadesVista)} />
                  {ahorroVista > 0 && <Fila izquierda="Ahorro" derecha={`-${precio(ahorroVista)}`} />}
                  {entregaVista?.tipo === "domicilio" && (
                    <Fila izquierda="Envío a domicilio" derecha={envioVista > 0 ? precio(envioVista) : "Sin cargo"} />
                  )}
                </div>
                <div className="mt-4 flex items-baseline justify-between text-[13px] uppercase">
                  <span className="font-bold">Total</span>
                  <PrecioAnimado valor={totalVista} className="text-[28px] font-bold" />
                </div>
                {entregaVista && (
                  <p className="mt-2 border-y border-dashed border-current/50 py-2 text-center text-[15px] font-bold uppercase">
                    {entregaVista.tipo === "retiro" ? `Retira en ${entregaVista.sucursal}` : "Envío a domicilio"}
                  </p>
                )}
                {(usdVista || pagoVista) && (
                  <div className="mt-1 text-[13px] uppercase">
                    {usdVista && (pagoVista === "usd" || !pagoVista) && (
                      <Fila izquierda={pagoVista === "usd" ? "Total en dólares" : "En dólares"} derecha={usdVista} fuerte={pagoVista === "usd"} />
                    )}
                    {pagoVista && <Fila izquierda="Pago" derecha={NOMBRES_PAGO[pagoVista].replace(/ \(.*\)$/, "")} />}
                    {usdVista && pagoVista === "usd" && cotizacionVista ? (
                      <p className="text-right text-[11px] normal-case opacity-70">1 US$ = {precio(cotizacionVista)}</p>
                    ) : null}
                  </div>
                )}
                {estado && (
                  <>
                    <Corte />
                    <motion.p
                      key={estado}
                      initial={{ opacity: 0, filter: "blur(3px)" }}
                      animate={{ opacity: 1, filter: "blur(0px)" }}
                      className={`text-center text-[14px] font-bold uppercase ${estado === "listo" ? "text-[#1d6b3a]" : ""}`}
                    >
                      Estado: {estado === "listo" && entregaVista?.tipo === "domicilio" ? "¡Listo, sale para tu casa!" : ESTADO_TEXTO[estado]}
                    </motion.p>
                  </>
                )}
                <Corte />
                <CodigoBarras valor={numero} />
                <p className="mt-1 text-center text-[11px] tracking-[0.3em]">*{numero}*</p>
                <p className="mt-4 text-center text-[12px] uppercase">Gracias por elegirnos</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {paso === "ticket" && (
          <motion.div
            className="tono-fijo mx-4 mt-4 flex flex-col gap-2 rounded-[28px] bg-lapis-noche/90 p-4 text-marfil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { ...entrar, delay: 0.5 } }}
            exit={{ opacity: 0, transition: salir }}
          >
            {servicio && cliente && !enviado && (
              <div className="grid grid-cols-2 gap-2">
                <motion.button
                  type="button"
                  onClick={copiar}
                  whileTap={PRESION}
                  data-presion
                  className={`vb vb-noche flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-marfil/20 text-sm font-medium hover:bg-white/5 ${enlaceWhatsapp ? "" : "col-span-2"}`}
                >
                  <IconoCopiar />
                  {copiado === "si" ? "Copiado" : copiado === "error" ? "No se pudo" : "Copiar ticket"}
                </motion.button>
                {enlaceWhatsapp && (
                  <motion.a
                    href={enlaceWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (faltaEntrega()) e.preventDefault();
                      else terminarPorWhatsapp();
                    }}
                    whileTap={PRESION}
                    data-presion
                    className="vb vb-noche flex h-12 items-center justify-center gap-2 rounded-xl border border-marfil/20 text-sm font-medium hover:bg-white/5"
                  >
                    <IconoMensaje /> WhatsApp
                  </motion.a>
                )}
              </div>
            )}
            {hayAlgo && (
              <div className="flex items-center justify-between gap-4 px-1 py-1 text-sm text-marfil/65">
                {cliente && !enviado ? (
                  <button type="button" onClick={() => setPaso("datos")} className="min-w-0 cursor-pointer truncate text-left hover:text-marfil">
                    {cliente.nombre} {cliente.apellido} · cambiar
                  </button>
                ) : (
                  <span />
                )}
                {!enviado && (
                  <button type="button" onClick={() => vaciar()} className="shrink-0 cursor-pointer hover:text-marfil">
                    Vaciar ticket
                  </button>
                )}
              </div>
            )}
            <BotonSeguir onClick={seguirComprando}>{hayAlgo ? "Seguir comprando" : "Ver los productos"}</BotonSeguir>
          </motion.div>
        )}
        </div>

        {/* Abajo, siempre a mano: cómo pagar y el botón principal */}
        {paso === "ticket" && (hayAlgo || (pideEntrega && !enviado)) && (
          <motion.div
            className="tono-fijo mx-4 mb-4 flex flex-col gap-2 rounded-[28px] bg-lapis-noche/95 p-4 pb-[max(12px,env(safe-area-inset-bottom,0px))] text-marfil shadow-flotante backdrop-blur"
            initial={{ opacity: 0, transform: "translateY(12px)" }}
            animate={{ opacity: 1, transform: "translateY(0px)", transition: { ...entrar, delay: 0.35 } }}
            exit={{ opacity: 0, transition: salir }}
          >
            {error && (
              <p role="alert" className="rounded-lg bg-carmesi/30 px-4 py-2 text-sm">
                {error}
              </p>
            )}

            {!enviado && pideEntrega && (
              <div>
                <p id="como-recibis" className="mb-2 px-1 font-titulo text-[24px] leading-tight text-marfil">
                  ¿Cómo recibís tu pedido?
                </p>
                <div role="radiogroup" aria-labelledby="como-recibis" className={`grid gap-2 ${sucursales.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
                  {sucursales.map((s) => {
                    const eleccion: EleccionEntrega = { tipo: "retiro", sucursal: s.nombre };
                    const activo = mismaEntrega(entrega, eleccion);
                    return (
                      <button
                        key={s.nombre}
                        type="button"
                        role="radio"
                        aria-checked={activo}
                        onClick={() => elegirEntrega(eleccion)}
                        className={`vb vb-noche flex min-h-[68px] cursor-pointer flex-col items-start justify-center rounded-xl border px-4 py-2 text-left transition-[background-color,border-color,color,transform] duration-150 ease-sb active:scale-[0.96] ${
                          activo ? "border-oro bg-oro text-tinta" : "border-marfil/25 text-marfil hover:bg-white/5"
                        }`}
                      >
                        <span className={`text-[11px] tracking-[0.14em] uppercase ${activo ? "text-tinta/70" : "text-marfil/60"}`}>Retiro en el local</span>
                        <span className="text-[19px] leading-tight font-semibold">{s.nombre}</span>
                        {s.direccion && <span className={`w-full truncate text-[12px] ${activo ? "text-tinta/70" : "text-marfil/55"}`}>{s.direccion}</span>}
                      </button>
                    );
                  })}
                  {hayEnvio && (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={entrega?.tipo === "domicilio"}
                    onClick={() => elegirEntrega({ tipo: "domicilio" })}
                    className={`vb vb-noche col-span-full flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 text-left transition-[background-color,border-color,color,transform] duration-150 ease-sb active:scale-[0.96] ${
                      entrega?.tipo === "domicilio" ? "border-oro bg-oro text-tinta" : "border-marfil/25 text-marfil hover:bg-white/5"
                    }`}
                  >
                    <span className="flex flex-col">
                      <span className="text-[19px] leading-tight font-semibold">Envío a domicilio</span>
                      <span className={`text-[12px] ${entrega?.tipo === "domicilio" ? "text-tinta/70" : "text-marfil/55"}`}>Te lo llevamos a tu casa</span>
                    </span>
                    <span className="shrink-0 text-[19px] font-semibold tabular-nums">{costoEnvio > 0 ? `+ ${precio(costoEnvio)}` : "Sin cargo"}</span>
                  </button>
                  )}
                </div>
                {entrega?.tipo === "domicilio" && cliente?.domicilio && (
                  <p className="mt-2 px-1 text-xs text-marfil/70">
                    Lo llevamos a: <span className="text-marfil">{[cliente.domicilio, cliente.localidad].filter(Boolean).join(", ")}</span>
                  </p>
                )}
                {!hayAlgo && (
                  <p className="mt-2 px-1 text-xs text-marfil/70">Tu elección queda guardada. Ahora sumá productos al ticket.</p>
                )}
              </div>
            )}

            {!enviado && hayAlgo && metodos.length > 0 && (
              <div>
                <p id="como-pagas" className="mb-2 px-1 text-xs text-marfil/65">
                  ¿Cómo vas a pagar?
                </p>
                {/* Una sola fila que se desliza de costado, así el ticket queda a la vista */}
                <div
                  role="radiogroup"
                  aria-labelledby="como-pagas"
                  className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto overflow-y-hidden px-4 pb-1 [mask-image:linear-gradient(to_right,black_82%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {metodos.map((m) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={pago === m}
                      onClick={() => elegirPago(m)}
                      className={`vb vb-noche h-10 shrink-0 cursor-pointer snap-start rounded-full border px-4 text-[14px] whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-sb active:scale-[0.96] ${
                        pago === m ? "border-oro bg-oro font-medium text-tinta" : "border-marfil/20 text-marfil/85 hover:bg-white/5"
                      }`}
                    >
                      {NOMBRES_PAGO[m]}
                    </button>
                  ))}
                </div>
                {pago === "usd" && usdVista && (
                  <p className="mt-2 px-1 text-xs text-marfil/70">
                    Total en dólares: <span className="font-medium text-oro-claro tabular-nums">{usdVista}</span>
                    <span className="text-marfil/50"> · 1 US$ = {precio(negocio.cotizacionUsd)}</span>
                  </p>
                )}
                {(pago === "transferencia" || pago === "mercadopago") && negocio.aliasPago && (
                  <p className="mt-2 px-1 text-xs text-marfil/70">
                    Alias: <span className="font-medium text-oro-claro [overflow-wrap:anywhere] select-all">{negocio.aliasPago}</span>
                  </p>
                )}
              </div>
            )}

            {enviado && (
              <p className="px-1 text-sm text-marfil/85">
                {estado === "listo"
                  ? enviado.entrega?.tipo === "domicilio"
                    ? "Tu pedido está listo. ¡Sale para tu casa!"
                    : `Tu pedido está listo. Pasá a retirarlo${enviado.entrega?.tipo === "retiro" ? ` por ${enviado.entrega.sucursal}` : ""}`
                  : `Recibimos tu pedido. Te avisamos por WhatsApp al ${enviado.cliente.telefono} cuando esté listo`}
              </p>
            )}
            {!enviado && hayAlgo && !cliente && (
              <motion.button
                type="button"
                onClick={() => setPaso("datos")}
                whileTap={PRESION}
                data-presion
                className="boton-oro flex h-12 cursor-pointer items-center justify-center rounded-xl font-medium text-tinta"
              >
                Continuar con mis datos
              </motion.button>
            )}
            {!enviado && hayAlgo && cliente && servicio && (
              <motion.button
                type="button"
                onClick={enviar}
                disabled={enviando}
                whileTap={PRESION}
                data-presion
                className="boton-oro flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl font-medium text-tinta disabled:opacity-70"
              >
                {enviando ? "Enviando…" : "Enviar pedido al negocio"}
              </motion.button>
            )}
            {((hayAlgo && cliente && !servicio) || enviado) && (
              <div className="grid grid-cols-2 gap-2">
                <motion.button
                  type="button"
                  onClick={copiar}
                  whileTap={PRESION}
                  data-presion
                  className={`boton-oro flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-medium text-tinta ${enlaceWhatsapp ? "" : "col-span-2"}`}
                >
                  <IconoCopiar />
                  {copiado === "si" ? "Copiado" : copiado === "error" ? "No se pudo" : "Copiar ticket"}
                </motion.button>
                {enlaceWhatsapp && (
                  <motion.a
                    href={enlaceWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      if (faltaEntrega()) e.preventDefault();
                      else terminarPorWhatsapp();
                    }}
                    whileTap={PRESION}
                    data-presion
                    className="vb vb-noche flex h-12 items-center justify-center gap-2 rounded-xl border border-marfil/20 text-sm font-medium hover:bg-white/5"
                  >
                    <IconoMensaje /> WhatsApp
                  </motion.a>
                )}
              </div>
            )}
          </motion.div>
        )}
      </motion.aside>
      <AvisoDeshacer
        texto={deshacer?.texto ?? null}
        alCerrar={cerrarDeshacer}
        alDeshacer={() => {
          if (deshacer) reponer(deshacer.renglones);
          setDeshacer(null);
        }}
      />
    </>
  );
}

/** Botón para volver a la tienda sin perder el ticket. */
function BotonSeguir({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={PRESION}
      data-presion
      className="vb vb-noche flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-marfil/30 text-[15px] font-medium text-marfil transition-colors duration-150 hover:bg-white/10 active:bg-white/15"
    >
      <IconoFlecha className="rotate-180" />
      {children}
    </motion.button>
  );
}

/** El carrito es un ticket de papel térmico que sale de la impresora, línea por línea. */
export default function Ticket() {
  const { abierto } = useCarrito();
  const volver = useRef(false);
  // Con "Seguir comprando", cuando el ticket terminó de cerrarse (y la página se puede mover otra vez)
  // lleva a los productos, salvo que ya se estén viendo: así la persona sigue donde estaba.
  const alCerrar = () => {
    if (!volver.current) return;
    volver.current = false;
    requestAnimationFrame(() => {
      const productos = document.getElementById("productos");
      if (!productos) return;
      const r = productos.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.5 || r.bottom < window.innerHeight * 0.5) irA(productos);
    });
  };
  return (
    <AnimatePresence onExitComplete={alCerrar}>
      {abierto && <PanelTicket key="ticket" alSeguir={() => (volver.current = true)} />}
    </AnimatePresence>
  );
}
