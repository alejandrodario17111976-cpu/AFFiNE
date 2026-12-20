"use client";

/*
 * Mandar el pedido por WhatsApp: lo comparten el ticket y el acceso directo del botón flotante, así
 * los dos hacen exactamente lo mismo. Lo que el cliente eligió (cómo paga y dónde retira) queda
 * guardado en el teléfono; acá se lee igual que en el ticket.
 */

import { useMiCliente } from "@/lib/mis-datos";
import { sonar } from "@/lib/sonidos";
import type { EleccionEntrega, Entrega, MetodoPago, Negocio } from "@/lib/tipos";
import { textoPedido, useCarrito } from "./carrito";

export const CLAVE_PAGO = "san-benito-pago";
export const CLAVE_ENTREGA = "san-benito-entrega";
export const dos = (n: number) => String(n).padStart(2, "0");

/** Cómo va a recibir el pedido, guardado en el teléfono como "retiro:Las Catitas" o "domicilio". */
export function leerEntregaGuardada(sucursales: string[]): EleccionEntrega | undefined {
  try {
    const g = window.localStorage.getItem(CLAVE_ENTREGA) ?? "";
    if (g === "domicilio") return { tipo: "domicilio" };
    const s = g.startsWith("retiro:") ? g.slice(7) : "";
    return s && sucursales.includes(s) ? { tipo: "retiro", sucursal: s } : undefined;
  } catch {
    return undefined;
  }
}

/** El número del pedido que arma el ticket (año, mes, día, hora y minutos). */
export const numeroDelMomento = (d: Date) =>
  `${String(d.getFullYear()).slice(2)}${dos(d.getMonth() + 1)}${dos(d.getDate())}-${dos(d.getHours())}${dos(d.getMinutes())}`;

/** Dónde retira (o el envío, si está prendido en AGL), como lo arma el ticket. */
export function entregaDelTelefono(negocio: Negocio): Entrega | undefined {
  const sucursales = negocio.sucursales.filter((s) => s.nombre).map((s) => s.nombre);
  const e = leerEntregaGuardada(sucursales);
  if (e?.tipo === "domicilio") return negocio.envioDomicilio ? { tipo: "domicilio", costo: Math.max(0, negocio.costoEnvio || 0) } : undefined;
  return e;
}

export function pagoDelTelefono(negocio: Negocio): MetodoPago | undefined {
  try {
    const g = window.localStorage.getItem(CLAVE_PAGO) as MetodoPago | null;
    return g && (negocio.pagos ?? []).includes(g) ? g : undefined;
  } catch {
    return undefined;
  }
}

export type Renglon = { id: string; color?: string; cantidad: number };

/**
 * El acceso directo de WhatsApp (botón flotante): hace lo mismo que el botón WhatsApp del ticket.
 * - Con el ticket vacío, abre el chat con el negocio.
 * - Si faltan los datos del cliente o dónde retira, abre el ticket para completarlos.
 * - Si está todo, manda el pedido por WhatsApp y el ticket queda vacío (devuelve lo que había, para
 *   poder deshacerlo).
 */
export function usePedidoWhatsapp() {
  const { lineas, total, negocio, vaciar, abrir } = useCarrito();
  const cliente = useMiCliente();
  const wa = String(negocio.whatsapp ?? "").replace(/\D/g, "");
  const hayAlgo = lineas.length > 0;
  const mandar = (): { resultado: "chat" | "ticket" | "enviado" | "sin-whatsapp"; renglones?: Renglon[] } => {
    if (!wa) return { resultado: "sin-whatsapp" };
    if (!hayAlgo) {
      window.open(`https://wa.me/${wa}`, "_blank", "noopener");
      return { resultado: "chat" };
    }
    const pideEntrega = negocio.sucursales.some((s) => s.nombre);
    const entrega = entregaDelTelefono(negocio);
    if (!cliente || (pideEntrega && !entrega)) {
      abrir();
      return { resultado: "ticket" };
    }
    const envio = entrega?.tipo === "domicilio" ? entrega.costo : 0;
    const texto = textoPedido(lineas, total + envio, negocio, numeroDelMomento(new Date()), cliente, pagoDelTelefono(negocio), negocio.cotizacionUsd, entrega);
    window.open(`https://wa.me/${negocio.whatsapp}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    sonar("pedido");
    const renglones = lineas.map((l) => ({ id: l.producto.id, cantidad: l.cantidad, ...(l.color ? { color: l.color } : {}) }));
    vaciar(false);
    return { resultado: "enviado", renglones };
  };
  /** Solo abrir el chat con el negocio (para consultar). */
  const chat = () => {
    if (wa) window.open(`https://wa.me/${wa}`, "_blank", "noopener");
  };
  return { hayAlgo, mandar, chat, hayWhatsapp: Boolean(wa) };
}
