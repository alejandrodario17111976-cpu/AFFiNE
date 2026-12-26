"use client";

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { NOMBRES_PAGO, type Cliente, type EleccionEntrega, type Entrega, type EstadoPedido, type MetodoPago, type Negocio, type Pedido, type Producto } from "@/lib/tipos";
import { dniConPuntos } from "@/lib/clientes";
import { enDolares, formatearPrecio, precioPara } from "@/lib/formato";
import { sonar } from "@/lib/sonidos";
import { avisar } from "./Ayudas";

const CLAVE = "san-benito-ticket";

export interface LineaTicket {
  /** Producto y color elegido, tal como se guarda en el ticket ("tintura-nantyr|4.0 Castaño"). */
  clave: string;
  producto: Producto;
  /** El color que eligió, si el producto tiene colores para elegir. */
  color?: string;
  cantidad: number;
  subtotal: number;
  /** Lo que se ahorra por los precios por cantidad. */
  ahorro: number;
}

/** Cómo se registran los pedidos en el negocio (solo cuando el sitio corre en su servidor). */
export interface ServicioPedidos {
  enviar: (entrada: {
    cliente: Cliente;
    items: { id: string; cantidad: number; color?: string }[];
    pago?: MetodoPago;
    entrega?: EleccionEntrega;
  }) => Promise<{ ok: true; valor: Pedido } | { ok: false; error: string }>;
  consultar: (numero: string, dni: string) => Promise<{ estado: EstadoPedido; listoEn: string | null } | null>;
}

interface ValorCarrito {
  lineas: LineaTicket[];
  total: number;
  ahorro: number;
  unidades: number;
  /** Unidades en el ticket: de ese color, o de todos los colores si no se dice cuál. */
  cantidadDe: (id: string, color?: string) => number;
  agregar: (id: string, color?: string) => void;
  /** Suma varias unidades de una vez (la ficha del producto). */
  sumar: (id: string, cantidad: number, color?: string) => void;
  quitar: (id: string, color?: string) => void;
  /** Saca el renglón entero (deslizar para quitar en el ticket). */
  eliminar: (id: string, color?: string) => void;
  /** Vuelve a poner renglones (deshacer después de vaciar o mandar el pedido). */
  reponer: (renglones: { id: string; color?: string; cantidad: number }[]) => void;
  vaciar: (conSonido?: boolean) => void;
  abierto: boolean;
  abrir: () => void;
  cerrar: () => void;
  precio: (valor: number) => string;
  negocio: Negocio;
  servicio: ServicioPedidos | null;
}

const Contexto = createContext<ValorCarrito | null>(null);

/** Cada línea del ticket es un producto, o un producto en un color ("tintura-nantyr|4.0 Castaño"). */
export const claveLinea = (id: string, color?: string) => (color ? `${id}|${color}` : id);
function partesClave(clave: string): { id: string; color?: string } {
  const i = clave.indexOf("|");
  return i < 0 ? { id: clave } : { id: clave.slice(0, i), color: clave.slice(i + 1) };
}

/*
 * El ticket se guarda en este navegador (localStorage) para no perderlo al recargar.
 * Se lee como una fuente externa: en el servidor siempre arranca vacío.
 */
type Cantidades = Record<string, number>;
const VACIO: Cantidades = {};
let actual: Cantidades | null = null;
const oyentes = new Set<() => void>();

function leer(): Cantidades {
  if (actual) return actual;
  try {
    const datos: unknown = JSON.parse(window.localStorage.getItem(CLAVE) ?? "null");
    actual =
      datos && typeof datos === "object" && !Array.isArray(datos)
        ? (Object.fromEntries(
            Object.entries(datos as Record<string, unknown>).filter(
              ([, v]) => typeof v === "number" && Number.isInteger(v) && v > 0 && v < 100,
            ),
          ) as Cantidades)
        : VACIO;
  } catch {
    actual = VACIO;
  }
  return actual;
}

function escribir(siguiente: Cantidades) {
  actual = siguiente;
  try {
    window.localStorage.setItem(CLAVE, JSON.stringify(siguiente));
  } catch {
    /* sin almacenamiento disponible: el ticket dura mientras la página esté abierta */
  }
  oyentes.forEach((avisar) => avisar());
}

function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  // Si el ticket cambia en otra pestaña, se actualiza acá también.
  const alCambiar = (e: StorageEvent) => {
    if (e.key === CLAVE) {
      actual = null;
      avisar();
    }
  };
  window.addEventListener("storage", alCambiar);
  return () => {
    oyentes.delete(avisar);
    window.removeEventListener("storage", alCambiar);
  };
}

export function useCarrito() {
  const v = useContext(Contexto);
  if (!v) throw new Error("useCarrito tiene que usarse dentro de CarritoProvider");
  return v;
}

export function CarritoProvider({
  productos,
  negocio,
  servicio = null,
  children,
}: {
  productos: Producto[];
  negocio: Negocio;
  servicio?: ServicioPedidos | null;
  children: ReactNode;
}) {
  const cantidades = useSyncExternalStore(suscribir, leer, () => VACIO);
  const [abierto, setAbierto] = useState(false);

  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  const lineas = useMemo(
    () =>
      Object.entries(cantidades).flatMap(([clave, cantidad]) => {
        const { id, color } = partesClave(clave);
        const producto = porId.get(id);
        if (!producto || !producto.disponible || cantidad <= 0) return [];
        // Con colores para elegir, la línea tiene que tener uno que siga existiendo; sin colores, ninguno
        const conColores = (producto.colores?.length ?? 0) > 0;
        if (conColores ? !producto.colores!.some((c) => c.nombre === color) : color) return [];
        const subtotal = precioPara(producto, cantidad);
        return [{ clave, producto, ...(color ? { color } : {}), cantidad, subtotal, ahorro: producto.precio * cantidad - subtotal }];
      }),
    [cantidades, porId],
  );

  const cambiar = useCallback((id: string, delta: number) => {
    const previo = leer();
    const siguiente = { ...previo };
    const n = Math.max(0, Math.min(99, (previo[id] ?? 0) + delta));
    if (n === 0) delete siguiente[id];
    else siguiente[id] = n;
    escribir(siguiente);
  }, []);

  const precio = useCallback((valor: number) => formatearPrecio(valor, negocio), [negocio]);

  // Toast «Agregaste … · Ver ticket»: solo con el ticket cerrado (adentro ya se ve el cambio)
  const avisarAgregado = (id: string, cantidad: number) => {
    const nombre = porId.get(id)?.nombre;
    if (abierto || !nombre) return;
    avisar(`Agregaste ${cantidad > 1 ? `${cantidad} × ` : ""}${nombre}`, {
      texto: "Ver ticket",
      alTocar: () => {
        sonar("ticket-abrir");
        setAbierto(true);
      },
    });
  };

  const valor: ValorCarrito = {
    lineas,
    total: lineas.reduce((s, l) => s + l.subtotal, 0),
    ahorro: lineas.reduce((s, l) => s + l.ahorro, 0),
    unidades: lineas.reduce((s, l) => s + l.cantidad, 0),
    cantidadDe: (id, color) => {
      if (!porId.get(id)?.disponible) return 0;
      if (color) return cantidades[claveLinea(id, color)] ?? 0;
      return Object.entries(cantidades).reduce((s, [clave, n]) => s + (partesClave(clave).id === id ? n : 0), 0);
    },
    agregar: (id, color) => {
      sonar("agregar");
      cambiar(claveLinea(id, color), 1);
      avisarAgregado(id, 1);
    },
    sumar: (id, cantidad, color) => {
      sonar("agregar");
      cambiar(claveLinea(id, color), cantidad);
      avisarAgregado(id, cantidad);
    },
    quitar: (id, color) => {
      sonar("quitar");
      cambiar(claveLinea(id, color), -1);
    },
    eliminar: (id, color) => {
      sonar("quitar");
      cambiar(claveLinea(id, color), -999);
    },
    reponer: (renglones) => {
      sonar("agregar");
      for (const r of renglones) cambiar(claveLinea(r.id, r.color), r.cantidad);
    },
    vaciar: (conSonido = true) => {
      if (conSonido) sonar("quitar");
      escribir(VACIO);
    },
    abierto,
    abrir: () => {
      sonar("ticket-abrir");
      setAbierto(true);
    },
    cerrar: () => {
      sonar("ticket-cerrar");
      setAbierto(false);
    },
    precio,
    negocio,
    servicio,
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Lo que va entre paréntesis en el pedido: "500 g", "color 4.0 Castaño" o "500 g · color Rojo". */
export function detalleLinea(presentacion: string, color?: string) {
  return [presentacion, color ? `color ${color}` : ""].filter(Boolean).join(" · ");
}

export function textoPedido(
  lineas: LineaTicket[],
  total: number,
  negocio: Negocio,
  numero: string,
  cliente: Cliente | null,
  pago?: MetodoPago,
  cotizacionUsd = negocio.cotizacionUsd,
  entrega?: Entrega,
) {
  const f = (v: number) => formatearPrecio(v, negocio);
  // total: lo que paga, con el envío incluido
  const envio = entrega?.tipo === "domicilio" ? entrega.costo : 0;
  const sucursal = entrega?.tipo === "retiro" ? negocio.sucursales.find((s) => s.nombre === entrega.sucursal) : undefined;
  const usd = pago === "usd" ? enDolares(total, negocio, cotizacionUsd) : null;
  const filas = lineas.map(
    (l) =>
      `- ${l.cantidad} x ${l.producto.nombre}${detalleLinea(l.producto.presentacion, l.color) ? ` (${detalleLinea(l.producto.presentacion, l.color)})` : ""}: ${f(l.subtotal)}` +
      (l.ahorro > 0 ? ` (ahorro ${f(l.ahorro)})` : ""),
  );
  return [
    `Hola ${negocio.nombre}, quiero hacer este pedido (N.º ${numero}):`,
    "",
    ...filas,
    "",
    ...(entrega?.tipo === "domicilio" ? [`Subtotal: ${f(total - envio)}`, `Envío a domicilio: ${envio > 0 ? f(envio) : "sin cargo"}`] : []),
    `Total: ${f(total)}`,
    ...(entrega?.tipo === "retiro"
      ? [`Entrega: Retiro en ${entrega.sucursal}${sucursal?.direccion ? ` (${sucursal.direccion})` : ""}`]
      : entrega?.tipo === "domicilio"
        ? ["Entrega: Envío a domicilio"]
        : []),
    ...(pago ? [`Pago: ${NOMBRES_PAGO[pago]}${usd ? ` — ${usd}` : ""}`] : []),
    ...(cliente
      ? [
          "",
          `Nombre: ${cliente.nombre}`,
          `Apellido: ${cliente.apellido}`,
          `DNI: ${dniConPuntos(cliente.dni)}`,
          `Celular: ${cliente.telefono}`,
          `Domicilio: ${cliente.domicilio}`,
          ...(cliente.localidad ? [`Localidad: ${cliente.localidad}`] : []),
        ]
      : []),
  ].join("\n");
}
