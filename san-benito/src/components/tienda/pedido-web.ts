"use client";

/*
 * En la tienda pública (sanbenitomza.com, Hostinger) cada pedido que sale por WhatsApp también se
 * guarda en el hosting (api/pedidos.php), con el mismo número que va en el mensaje, para que el
 * negocio lo vea en AGL. Se manda en segundo plano: si falla, el pedido igual salió por WhatsApp.
 * En la página de claude.ai y en el sitio con servidor no hace nada (allá los pedidos se guardan
 * de otra forma).
 */

import type { Cliente, EleccionEntrega, Entrega, MetodoPago } from "@/lib/tipos";

const ACTIVO = process.env.PEDIDOS_WEB === "1";
const RUTA = "/api/pedidos";

const dos = (n: number) => String(n).padStart(2, "0");

/**
 * El número del pedido: año, mes, día, hora y minutos, más dos cifras al azar para que dos clientes
 * que piden en el mismo minuto no tengan el mismo número (por ejemplo 261220-153847).
 */
export function numeroNuevo(d = new Date()) {
  const azar = String(10 + Math.floor(Math.random() * 90));
  return `${String(d.getFullYear()).slice(2)}${dos(d.getMonth() + 1)}${dos(d.getDate())}-${dos(d.getHours())}${dos(d.getMinutes())}${azar}`;
}

export function registrarPedidoWeb(pedido: {
  numero: string;
  cliente: Cliente;
  items: { id: string; cantidad: number; color?: string }[];
  pago?: MetodoPago;
  entrega?: EleccionEntrega | Entrega;
}) {
  if (!ACTIVO || typeof fetch !== "function" || pedido.items.length === 0) return;
  const entrega = pedido.entrega?.tipo === "retiro" ? { tipo: "retiro", sucursal: pedido.entrega.sucursal } : pedido.entrega ? { tipo: "domicilio" } : undefined;
  try {
    // keepalive: sigue aunque el navegador pase a WhatsApp enseguida
    void fetch(RUTA, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...pedido, entrega }),
    }).catch(() => undefined);
  } catch {
    /* sin conexión: el pedido igual salió por WhatsApp */
  }
}
