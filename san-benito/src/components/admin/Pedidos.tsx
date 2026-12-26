"use client";

import { startTransition, useCallback, useEffect, useRef, useState, ViewTransition } from "react";
import { motion } from "motion/react";
import { dniConPuntos, whatsappDe } from "@/lib/clientes";
import { enDolares, formatearPrecio } from "@/lib/formato";
import { sonar } from "@/lib/sonidos";
import { NOMBRES_PAGO, type Cliente, type ClienteRegistrado, type EstadoPedido, type Negocio, type Pedido, type Producto } from "@/lib/tipos";
import { armarPedido, fechaCorta, horaCorta, leerPedidoDeTexto, pagoDelPedido, type PedidoLeido, type Respuesta } from "@/lib/armar-pedido";
import { FUENTE_TICKET } from "@/lib/fuentes";
import { PRESION } from "@/lib/movimiento";
import { TirarParaActualizar } from "@/components/tienda/Gestos";

/** Lo que falta para ver los pedidos de sanbenitomza.com; `copiar`: el enlace del conector (solo lo ve el dueño). */
export interface AvisoWeb {
  texto: string;
  boton?: string;
  copiar?: string;
}

export interface AccionesPedidos {
  verPedidos: (clave: string) => Promise<Pedido[] | null>;
  cambiarEstadoPedido: (clave: string, numero: string, estado: EstadoPedido) => Promise<Pedido | null>;
  verClientes: (clave: string) => Promise<ClienteRegistrado[] | null>;
  /** Guardar un pedido que llegó por otro lado (por ejemplo, un mensaje de WhatsApp). */
  cargarPedido?: (clave: string, pedido: Pedido) => Promise<Respuesta<Pedido>>;
  /**
   * Los pedidos de sanbenitomza.com (los lee el conector «Pedidos San Benito»): qué hace falta para
   * verlos, o null si llegan bien. `reintentar` vuelve a probar el conector (por ejemplo, para permitirlo).
   */
  avisoWeb?: () => AvisoWeb | null;
  reintentarWeb?: () => void;
}

const ETIQUETA: Record<EstadoPedido, string> = { pendiente: "Pendiente", listo: "Listo", entregado: "Entregado" };
const COLOR: Record<EstadoPedido, string> = {
  pendiente: "bg-oro-claro text-oro-tinta border-oro/50",
  listo: "bg-[#e3f3e8] text-[#1d6b3a] border-[#1d6b3a]/30",
  entregado: "bg-crema text-tinta-3 border-tinta/10",
};

function haceCuanto(iso: string, ahora: number) {
  const min = Math.round((ahora - new Date(iso).getTime()) / 60000);
  if (min < 1) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
}

function Fila({ izquierda, derecha, fuerte = false }: { izquierda: string; derecha: string; fuerte?: boolean }) {
  return (
    <div className={`flex items-baseline gap-1 ${fuerte ? "font-bold" : ""}`}>
      <span className="min-w-0 whitespace-pre [overflow-wrap:anywhere]">{izquierda}</span>
      <span className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-current opacity-40" aria-hidden />
      <span className="max-w-[60%] text-right [overflow-wrap:anywhere] tabular-nums">{derecha}</span>
    </div>
  );
}

function Corte() {
  return (
    <div className="my-2.5 overflow-hidden whitespace-nowrap opacity-60 select-none" aria-hidden>
      {"- ".repeat(40)}
    </div>
  );
}

/** Imprime solo este ticket (el resto de la página se oculta al imprimir). */
function imprimir(tarjeta: Element | null) {
  if (!tarjeta) return;
  tarjeta.classList.add("imprimiendo");
  document.body.classList.add("modo-impresion");
  const fin = () => {
    tarjeta.classList.remove("imprimiendo");
    document.body.classList.remove("modo-impresion");
    window.removeEventListener("afterprint", fin);
  };
  window.addEventListener("afterprint", fin);
  window.print();
}

/** Mensaje de WhatsApp para avisarle al cliente. */
function mensajeListo(p: Pedido, negocio: Negocio) {
  const como =
    p.entrega?.tipo === "domicilio"
      ? "Ya sale para tu domicilio."
      : `Podés pasar a retirarlo${p.entrega?.tipo === "retiro" ? ` por ${p.entrega.sucursal}` : ""}.`;
  return `Hola ${p.cliente.nombre}, tu pedido N.º ${p.numero} de ${negocio.nombre} ya está listo. ${como} ¡Gracias por elegirnos!`;
}

function enlaceAviso(p: Pedido, negocio: Negocio) {
  return `https://wa.me/${whatsappDe(p.cliente.telefono)}?text=${encodeURIComponent(mensajeListo(p, negocio))}`;
}

function TarjetaPedido({
  pedido,
  negocio,
  ahora,
  alCambiar,
}: {
  pedido: Pedido;
  negocio: Negocio;
  ahora: number;
  alCambiar: (numero: string, estado: EstadoPedido) => void;
}) {
  const precio = (v: number) => formatearPrecio(v, negocio);
  const p = pedido;
  return (
    <article className="flex h-full flex-col gap-4 rounded-2xl border border-tinta/8 bg-papel p-4 shadow-suave md:p-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="font-titulo text-2xl leading-none font-semibold tabular-nums">N.º {p.numero}</p>
          <p className="mt-1 text-sm text-tinta-3">
            {new Date(p.creado).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })} · {haceCuanto(p.creado, ahora)}
            {p.origen === "web" && " · desde sanbenitomza.com"}
          </p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-medium ${COLOR[p.estado]}`}>{ETIQUETA[p.estado]}</span>
      </header>

      {/* El pedido como ticket impreso, con todos los datos que el cliente cargó al registrarse */}
      <div className="ticket-papel a-imprimir relative rounded-[6px] px-4 pt-4 pb-5 text-[12px] leading-snug uppercase" style={{ fontFamily: FUENTE_TICKET }}>
        <div className="text-center">
          <p className="text-[17px] font-bold tracking-[0.14em]">{negocio.nombre}</p>
          <p className="text-[11px] whitespace-pre-line normal-case">{negocio.eslogan}</p>
        </div>
        <Corte />
        <Fila izquierda="Pedido N.º" derecha={p.numero} fuerte />
        <Fila
          izquierda={`Fecha ${new Date(p.creado).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" })}`}
          derecha={`Hora ${new Date(p.creado).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`}
        />
        <Corte />
        <p className="mb-1 font-bold tracking-[0.08em]">Datos del cliente</p>
        <Fila izquierda="Nombre" derecha={p.cliente.nombre} />
        <Fila izquierda="Apellido" derecha={p.cliente.apellido} />
        <Fila izquierda="DNI" derecha={dniConPuntos(p.cliente.dni)} />
        <div className="flex items-baseline gap-1">
          <span>Celular</span>
          <span className="min-w-4 flex-1 translate-y-[-0.2em] border-b border-dotted border-current opacity-40" aria-hidden />
          <a
            href={`https://wa.me/${whatsappDe(p.cliente.telefono)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 tabular-nums underline underline-offset-2"
            title="Escribirle por WhatsApp"
          >
            {p.cliente.telefono}
          </a>
        </div>
        <Fila izquierda="Domicilio" derecha={p.cliente.domicilio || "—"} />
        <Fila izquierda="Localidad" derecha={p.cliente.localidad || "—"} />
        <Corte />
        <ul className="flex flex-col gap-1.5">
          {p.lineas.map((l) => (
            <li key={l.id}>
              <p className="normal-case">
                <span className="font-bold tabular-nums">{l.cantidad} x</span> {l.nombre}
                {l.presentacion && <span className="opacity-70"> · {l.presentacion}</span>}
              </p>
              <Fila izquierda={`  ${precio(l.precioUnitario)} c/u`} derecha={precio(l.subtotal)} />
              {l.ahorro > 0 && <Fila izquierda="  Promo por cantidad" derecha={`-${precio(l.ahorro)}`} />}
            </li>
          ))}
        </ul>
        <Corte />
        {p.ahorro > 0 && <Fila izquierda="Ahorro" derecha={`-${precio(p.ahorro)}`} />}
        {p.entrega?.tipo === "domicilio" && (
          <Fila izquierda="Envío a domicilio" derecha={p.entrega.costo > 0 ? precio(p.entrega.costo) : "Sin cargo"} />
        )}
        <div className="flex items-baseline justify-between text-[16px] font-bold">
          <span>Total</span>
          <span className="tabular-nums">{precio(p.total)}</span>
        </div>
        {p.pago === "usd" && p.cotizacionUsd ? (
          <Fila izquierda="Total en dólares" derecha={enDolares(p.total, { locale: negocio.locale, pagos: ["usd"], cotizacionUsd: p.cotizacionUsd }) ?? ""} fuerte />
        ) : null}
        {p.pago && <Fila izquierda="Pago" derecha={NOMBRES_PAGO[p.pago].replace(/ \(.*\)$/, "")} />}
        {p.entrega && (
          <p className="mt-2 border-y border-dashed border-current/50 py-1 text-center text-[14px] font-bold">
            {p.entrega.tipo === "retiro" ? `RETIRA EN ${p.entrega.sucursal.toUpperCase()}` : "ENVÍO A DOMICILIO"}
          </p>
        )}
        {p.pago === "usd" && p.cotizacionUsd ? <p className="text-right text-[10px] normal-case opacity-70">1 US$ = {precio(p.cotizacionUsd)}</p> : null}
        <p className="mt-2 text-center text-[11px]">*** {ETIQUETA[p.estado]} ***</p>
      </div>

      <button
        type="button"
        onClick={(e) => imprimir(e.currentTarget.closest("article"))}
        className="no-imprimir -mt-1 flex h-9 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-tinta/12 text-sm text-tinta-2 hover:bg-crema hover:text-tinta"
      >
        Imprimir ticket
      </button>

      {p.estado === "pendiente" && (
        <motion.a
          href={enlaceAviso(p, negocio)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            sonar("listo");
            alCambiar(p.numero, "listo");
          }}
          whileTap={PRESION}
          data-presion
          className="boton-oro flex h-12 items-center justify-center rounded-[10px] text-base font-semibold text-tinta"
        >
          ¡Pedido Listo!
        </motion.a>
      )}
      {p.estado === "listo" && (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={enlaceAviso(p, negocio)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-11 items-center justify-center rounded-[10px] border border-tinta/15 text-sm font-medium hover:bg-crema"
          >
            Avisar de nuevo
          </a>
          <motion.button
            type="button"
            onClick={() => alCambiar(p.numero, "entregado")}
            whileTap={PRESION}
            data-presion
            className="h-11 cursor-pointer rounded-[10px] bg-lapis-hondo text-sm font-medium text-marfil hover:bg-lapis-medio"
          >
            Entregado
          </motion.button>
        </div>
      )}
      {p.estado === "entregado" && (
        <button
          type="button"
          onClick={() => alCambiar(p.numero, "pendiente")}
          className="cursor-pointer text-sm text-tinta-3 underline-offset-4 hover:text-tinta hover:underline"
        >
          Volver a pendiente
        </button>
      )}
    </article>
  );
}

/**
 * Los pasos para agregar el conector «Pedidos San Benito», con su enlace para copiar. El enlace lleva
 * la llave que deja leer los pedidos de la web: está guardado en la base de la página y solo lo ve
 * el dueño (nunca va en el código ni en el repositorio).
 */
function EnlaceConector({ enlace }: { enlace: string }) {
  const [copiado, setCopiado] = useState<"no" | "si" | "error">("no");
  const copiar = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(enlace);
      ok = true;
    } catch {
      // Copia de respaldo (dentro de claude.ai a veces no se puede usar el portapapeles)
      const area = document.createElement("textarea");
      area.value = enlace;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      ok = document.execCommand("copy");
      area.remove();
    }
    setCopiado(ok ? "si" : "error");
    window.setTimeout(() => setCopiado("no"), 2400);
  };
  return (
    <div className="flex w-full flex-col gap-2 border-t border-oro/30 pt-3">
      <ol className="list-decimal space-y-1 pl-5">
        <li>Tocá «Copiar enlace».</li>
        <li>
          Abrí{" "}
          <a href="https://claude.ai/customize/connectors" target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-2">
            claude.ai → Conectores
          </a>{" "}
          y elegí «Agregar conector personalizado».
        </li>
        <li>En nombre poné «Pedidos San Benito» y en la dirección pegá el enlace. Tocá «Agregar».</li>
        <li>Volvé acá, tocá «Ya lo agregué» y después «Permitir».</li>
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <input
          readOnly
          value={enlace}
          aria-label="Enlace del conector"
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 min-w-0 flex-1 rounded-lg border border-tinta/15 bg-papel px-3 text-xs text-tinta"
        />
        <button
          type="button"
          onClick={copiar}
          className="h-10 cursor-pointer rounded-lg border border-tinta/20 bg-papel px-4 font-medium text-tinta hover:bg-crema"
        >
          {copiado === "si" ? "Copiado" : copiado === "error" ? "Copialo a mano" : "Copiar enlace"}
        </button>
      </div>
      <p className="text-xs text-tinta-3">Este enlace deja ver los pedidos con los datos de los clientes: no lo compartas.</p>
    </div>
  );
}

type Filtro = EstadoPedido | "todos";

/** Registro de pedidos: llegan solos (se revisa cada 10 segundos) y suena una campanita con cada uno nuevo. */
export function PanelPedidos({
  clave,
  acciones,
  negocio,
  productos = [],
}: {
  clave: string;
  acciones: AccionesPedidos;
  negocio: Negocio;
  productos?: Producto[];
}) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [problema, setProblema] = useState("");
  const [avisoWeb, setAvisoWeb] = useState<AvisoWeb | null>(null);
  const [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState<Filtro>("pendiente");
  const [ahora, setAhora] = useState(() => Date.now());
  const conocidos = useRef<Set<string> | null>(null);

  const cargar = useCallback(async () => {
    let lista: Pedido[] | null = null;
    try {
      lista = await acciones.verPedidos(clave);
      setProblema("");
    } catch (e) {
      setProblema(e instanceof Error ? e.message : "No se pudieron leer los pedidos.");
    }
    setAvisoWeb(acciones.avisoWeb?.() ?? null);
    if (!lista) return;
    const previos = conocidos.current;
    const nuevos = previos ? lista.filter((p) => !previos.has(p.numero) && p.estado === "pendiente") : [];
    conocidos.current = new Set(lista.map((p) => p.numero));
    if (nuevos.length > 0) sonar("nuevo");
    // Con startTransition, los pedidos que llegan entran con su animación (ViewTransition)
    startTransition(() => {
      setPedidos(lista);
      setAhora(Date.now());
    });
  }, [acciones, clave]);

  useEffect(() => {
    const primera = window.setTimeout(() => void cargar(), 0);
    const intervalo = window.setInterval(() => void cargar(), 10000);
    return () => {
      window.clearTimeout(primera);
      window.clearInterval(intervalo);
    };
  }, [cargar]);

  const pendientes = pedidos?.filter((p) => p.estado === "pendiente").length ?? 0;
  useEffect(() => {
    const original = "AGL";
    document.title = pendientes > 0 ? `(${pendientes}) ${original}` : original;
    return () => {
      document.title = original;
    };
  }, [pendientes]);

  const cambiar = async (numero: string, estado: EstadoPedido) => {
    // Se ve el cambio al instante y después se confirma con el servidor
    startTransition(() => {
      setPedidos((ps) => ps?.map((p) => (p.numero === numero ? { ...p, estado } : p)) ?? ps);
    });
    await acciones.cambiarEstadoPedido(clave, numero, estado).catch(() => null);
    void cargar();
  };

  const visibles = (pedidos ?? []).filter((p) => filtro === "todos" || p.estado === filtro);
  const cuenta = (e: Filtro) => (pedidos ?? []).filter((p) => e === "todos" || p.estado === e).length;

  return (
    <section>
      <TirarParaActualizar alActualizar={cargar}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-titulo text-3xl tracking-[-0.02em] md:text-4xl">Pedidos</h2>
          <p className="mt-1 text-sm text-tinta-3">Se actualiza solo cada 10 segundos (en el celu, tirá hacia abajo para actualizar ya)</p>
          {acciones.cargarPedido && !cargando && (
            <button
              type="button"
              onClick={() => setCargando(true)}
              className="mt-3 inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#1d6b3a]/30 bg-[#e3f3e8] px-4 text-sm font-medium text-[#1d6b3a] transition-colors hover:bg-[#d3ecdb]"
            >
              <span aria-hidden className="text-base leading-none">+</span> Cargar pedido de WhatsApp
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl border border-tinta/10 bg-papel p-1">
          {(["pendiente", "listo", "entregado", "todos"] as Filtro[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => startTransition(() => setFiltro(f))}
              className={`cursor-pointer rounded-lg px-3 py-2 text-sm transition-colors ${
                filtro === f ? "bg-lapis-hondo text-marfil" : "text-tinta-2 hover:bg-crema"
              }`}
            >
              {f === "todos" ? "Todos" : `${ETIQUETA[f]}s`} <span className="tabular-nums opacity-70">{cuenta(f)}</span>
            </button>
          ))}
        </div>
      </div>

      {avisoWeb && (
        <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-oro/40 bg-oro-claro/40 px-4 py-3 text-sm text-tinta-2" role="status">
          <p className="max-w-[72ch] flex-1">{avisoWeb.texto}</p>
          {avisoWeb.copiar && <EnlaceConector enlace={avisoWeb.copiar} />}
          {avisoWeb.boton && acciones.reintentarWeb && (
            <button
              type="button"
              onClick={() => {
                acciones.reintentarWeb?.();
                void cargar();
              }}
              className="h-10 cursor-pointer rounded-lg bg-lapis-hondo px-4 font-medium text-marfil hover:bg-lapis-medio"
            >
              {avisoWeb.boton}
            </button>
          )}
        </div>
      )}

      {cargando && acciones.cargarPedido && (
        <CargarDeWhatsApp
          negocio={negocio}
          productos={productos}
          numerosUsados={new Set((pedidos ?? []).map((p) => p.numero))}
          guardar={(p) => acciones.cargarPedido!(clave, p)}
          cerrar={(guardado) => {
            setCargando(false);
            if (guardado) {
              sonar("pedido");
              setFiltro("pendiente");
              void cargar();
            }
          }}
        />
      )}

      {problema && pedidos === null ? (
        <div className="rounded-2xl border border-carmesi/30 bg-carmesi/5 p-6 text-tinta-2" role="alert">
          {problema}
        </div>
      ) : pedidos === null ? (
        // Esqueleto mientras llegan los pedidos: el lugar de tres tarjetas
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Cargando pedidos">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex flex-col gap-3 rounded-2xl border border-tinta/10 bg-papel p-5">
              <span className="esqueleto h-5 w-2/5 rounded-md" />
              <span className="esqueleto h-4 w-3/5 rounded-md" />
              <span className="esqueleto h-24 w-full rounded-xl" />
              <span className="esqueleto h-10 w-1/2 rounded-full" />
            </li>
          ))}
        </ul>
      ) : visibles.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tinta/15 p-10 text-center text-tinta-2">
          <p className="font-titulo text-2xl text-tinta">{filtro === "pendiente" ? "No hay pedidos pendientes" : "No hay pedidos en esta lista"}</p>
          <p className="max-w-[44ch] text-sm">
            Cuando un cliente mande su ticket desde la página, aparece acá con todos sus datos.
            {acciones.cargarPedido ? " Los que llegan por WhatsApp los podés sumar con «Cargar pedido de WhatsApp»." : ""}
          </p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibles.map((p) => (
            <ViewTransition key={p.numero} enter="vt-entra" exit="vt-sale" update="vt-mueve" default="none">
              <li>
                <TarjetaPedido pedido={p} negocio={negocio} ahora={ahora} alCambiar={cambiar} />
              </li>
            </ViewTransition>
          ))}
        </ul>
      )}
      </TirarParaActualizar>
    </section>
  );
}

const claseEntrada =
  "h-10 w-full rounded-lg border border-tinta/15 bg-papel px-3 text-base text-tinta outline-none md:text-sm transition-colors focus:border-oro";

const CAMPOS_CLIENTE: [keyof Cliente, string][] = [
  ["nombre", "Nombre"],
  ["apellido", "Apellido"],
  ["dni", "DNI"],
  ["telefono", "Celular"],
  ["domicilio", "Domicilio"],
  ["localidad", "Localidad"],
];

/**
 * El negocio pega el mensaje de pedido que le llegó por WhatsApp (el que arma el ticket de la
 * página) y queda cargado como un pedido más, con su ticket y sus datos.
 */
function CargarDeWhatsApp({
  negocio,
  productos,
  numerosUsados,
  guardar,
  cerrar,
}: {
  negocio: Negocio;
  productos: Producto[];
  numerosUsados: Set<string>;
  guardar: (p: Pedido) => Promise<Respuesta<Pedido>>;
  cerrar: (guardado: boolean) => void;
}) {
  const [texto, setTexto] = useState("");
  const [leido, setLeido] = useState<PedidoLeido | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [numero, setNumero] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const precio = (v: number) => formatearPrecio(v, negocio);

  const leer = () => {
    const r = leerPedidoDeTexto(texto, productos, negocio);
    if (!r.ok) {
      setError(r.error);
      sonar("error");
      return;
    }
    const ahora = new Date();
    setError("");
    setLeido(r.valor);
    setCliente(r.valor.cliente);
    setNumero(r.valor.numero || `${fechaCorta(ahora)}-${horaCorta(ahora)}`);
  };

  const confirmar = async () => {
    if (!leido || !cliente || guardando) return;
    const limpio = Object.fromEntries(Object.entries(cliente).map(([k, v]) => [k, String(v).trim()])) as unknown as Cliente;
    limpio.dni = limpio.dni.replace(/\D/g, "");
    if (!limpio.nombre) return setError("Falta el nombre del cliente.");
    if (!numero.trim()) return setError("Falta el número del pedido.");
    if (numerosUsados.has(numero.trim())) return setError(`El pedido N.º ${numero.trim()} ya está cargado.`);
    setGuardando(true);
    setError("");
    const r = await guardar(armarPedido(numero.trim(), limpio, leido.lineas, new Date(), pagoDelPedido(leido.pago, negocio), leido.entrega));
    setGuardando(false);
    if (!r.ok) {
      setError(r.error);
      sonar("error");
      return;
    }
    cerrar(true);
  };

  const total = leido?.lineas.reduce((s, l) => s + l.subtotal, 0) ?? 0;

  return (
    <div className="mb-6 rounded-2xl border border-[#1d6b3a]/25 bg-papel p-4 shadow-suave md:p-6">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-medium">Cargar pedido de WhatsApp</h3>
          <p className="mt-1 text-sm text-tinta-2">
            {leido
              ? "Revisá los datos y tocá Guardar pedido. Podés completar lo que falte."
              : "En WhatsApp, mantené apretado el mensaje del pedido, tocá Copiar y pegalo acá."}
          </p>
        </div>
        <button type="button" onClick={() => cerrar(false)} className="cursor-pointer text-sm text-tinta-3 hover:text-tinta">
          Cancelar
        </button>
      </div>

      {!leido ? (
        <>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={8}
            aria-label="Mensaje del pedido"
            placeholder={"Hola San Benito, quiero hacer este pedido (N.º …):\n\n- 2 x …"}
            className="w-full rounded-lg border border-tinta/15 bg-crema/40 p-3 font-mono text-base leading-relaxed md:text-[13px] text-tinta outline-none [field-sizing:content] focus:border-oro"
          />
          <button
            type="button"
            onClick={leer}
            disabled={!texto.trim()}
            className="mt-3 h-10 cursor-pointer rounded-lg bg-lapis-hondo px-5 text-sm font-medium text-marfil disabled:cursor-default disabled:opacity-40"
          >
            Leer pedido
          </button>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="grid content-start gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 sm:col-span-2">
              <span className="text-xs text-tinta-2">Pedido N.º</span>
              <input value={numero} onChange={(e) => setNumero(e.target.value)} className={`${claseEntrada} tabular-nums`} />
            </label>
            {CAMPOS_CLIENTE.map(([campo, etiqueta]) => (
              <label key={campo} className="flex flex-col gap-1.5">
                <span className="text-xs text-tinta-2">{etiqueta}</span>
                <input
                  value={cliente?.[campo] ?? ""}
                  inputMode={campo === "dni" || campo === "telefono" ? "numeric" : undefined}
                  onChange={(e) => setCliente((c) => (c ? { ...c, [campo]: e.target.value } : c))}
                  className={claseEntrada}
                />
              </label>
            ))}
          </div>
          <div className="rounded-xl bg-crema/50 p-4 text-sm">
            <ul className="flex flex-col gap-2">
              {leido.lineas.map((l, i) => (
                <li key={i} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0">
                    <span className="tabular-nums">{l.cantidad} ×</span> {l.nombre}
                    {l.presentacion && <span className="text-tinta-3"> ({l.presentacion})</span>}
                    {!l.id && <span className="ml-1.5 rounded bg-oro/20 px-1.5 py-0.5 text-[11px] text-tinta-2">no está en la tienda</span>}
                  </span>
                  <span className="shrink-0 tabular-nums">{precio(l.subtotal)}</span>
                </li>
              ))}
            </ul>
            {leido.sinLeer.length > 0 && (
              <p className="mt-3 text-[13px] text-carmesi">
                No pude leer {leido.sinLeer.length === 1 ? "este renglón" : "estos renglones"}: {leido.sinLeer.join(" · ")}
              </p>
            )}
            <p className="mt-3 flex justify-between border-t border-tinta/10 pt-3 font-medium">
              <span>Total</span>
              <span className="tabular-nums">{precio(total)}</span>
            </p>
            {leido.pago && (
              <p className="mt-1 flex justify-between text-tinta-2">
                <span>Pago</span>
                <span>
                  {NOMBRES_PAGO[leido.pago]}
                  {leido.pago === "usd" && enDolares(total, negocio) ? ` · ${enDolares(total, negocio)}` : ""}
                </span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2 lg:col-span-2">
            <button
              type="button"
              onClick={confirmar}
              disabled={guardando}
              className="boton-oro h-11 cursor-pointer rounded-lg px-5 text-sm font-medium text-tinta disabled:opacity-60"
            >
              {guardando ? "Guardando…" : "Guardar pedido"}
            </button>
            <button
              type="button"
              onClick={() => {
                setLeido(null);
                setError("");
              }}
              className="h-11 cursor-pointer rounded-lg border border-tinta/15 px-4 text-sm text-tinta-2 hover:bg-crema"
            >
              Pegar otro mensaje
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="mt-3 text-sm text-carmesi" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Clientes registrados (los que mandaron al menos un pedido). */
export function PanelClientes({ clave, acciones }: { clave: string; acciones: AccionesPedidos }) {
  const [clientes, setClientes] = useState<ClienteRegistrado[] | null>(null);
  const [busqueda, setBusqueda] = useState("");
  useEffect(() => {
    let vigente = true;
    void acciones.verClientes(clave).then((c) => {
      if (vigente) setClientes(c ?? []);
    });
    return () => {
      vigente = false;
    };
  }, [acciones, clave]);
  const q = busqueda.trim().toLowerCase();
  const visibles = (clientes ?? []).filter(
    (c) => !q || `${c.nombre} ${c.apellido} ${c.dni} ${c.telefono} ${c.domicilio ?? ""} ${c.localidad ?? ""}`.toLowerCase().includes(q),
  );
  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-titulo text-3xl tracking-[-0.02em] md:text-4xl">Clientes</h2>
          <p className="mt-1 text-sm text-tinta-3">{clientes ? `${clientes.length} registrados` : "Cargando…"}</p>
        </div>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre, DNI, celular o domicilio"
          className="h-10 w-full max-w-xs rounded-lg border border-tinta/15 bg-papel px-3 text-base outline-none md:text-sm focus:border-oro"
        />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-tinta/8 bg-papel">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-tinta/8 text-tinta-3">
            <tr>
              <th className="px-4 py-3 font-normal">Nombre</th>
              <th className="px-4 py-3 font-normal">DNI</th>
              <th className="px-4 py-3 font-normal">Celular</th>
              <th className="px-4 py-3 font-normal">Domicilio</th>
              <th className="px-4 py-3 text-right font-normal">Pedidos</th>
              <th className="px-4 py-3 font-normal">Último</th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((c) => (
              <tr key={c.dni} className="border-b border-tinta/5 last:border-0">
                <td className="px-4 py-3 font-medium">
                  {c.nombre} {c.apellido}
                </td>
                <td className="px-4 py-3 tabular-nums">{dniConPuntos(c.dni)}</td>
                <td className="px-4 py-3 tabular-nums">
                  <a href={`https://wa.me/${whatsappDe(c.telefono)}`} target="_blank" rel="noopener noreferrer" className="text-lapis underline underline-offset-4">
                    {c.telefono}
                  </a>
                </td>
                <td className="px-4 py-3 text-tinta-2">
                  {c.domicilio ? `${c.domicilio}${c.localidad ? `, ${c.localidad}` : ""}` : "—"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{c.pedidos}</td>
                <td className="px-4 py-3 text-tinta-3 tabular-nums">{new Date(c.actualizado).toLocaleDateString("es-AR")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {clientes && visibles.length === 0 && <p className="p-6 text-center text-tinta-2">Todavía no hay clientes con ese dato</p>}
      </div>
    </section>
  );
}
