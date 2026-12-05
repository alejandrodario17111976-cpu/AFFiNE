import { enCola, escribirJson, leerJson } from "./almacen";
import { armarLineas, armarPedido, entregaDelPedido, fechaCorta, limpiarPedido, pagoDelPedido, type Respuesta } from "./armar-pedido";
import { validarCliente } from "./clientes";
import { getTienda } from "./tienda";
import type { ClienteRegistrado, EstadoPedido, Pedido } from "./tipos";

const PEDIDOS = "pedidos.json";
const CLIENTES = "clientes.json";
const MAXIMO_GUARDADO = 2000;

export type Entrada = { cliente: unknown; items: unknown; pago?: unknown; entrega?: unknown };
export type { Respuesta };

export async function crearPedido(entrada: Entrada): Promise<Respuesta<Pedido>> {
  const c = validarCliente(entrada.cliente as never);
  if (!c.ok) return { ok: false, error: c.error };
  const tienda = await getTienda();
  // Los precios salen siempre de la tienda, nunca de lo que manda el navegador
  const armadas = armarLineas(tienda.productos, entrada.items);
  if (!armadas.ok) return armadas;
  const lineas = armadas.valor;

  return enCola(async () => {
    const pedidos = await leerJson<Pedido[]>(PEDIDOS, []);
    const ahora = new Date();
    // Un mismo cliente no puede mandar más de 5 pedidos en 10 minutos
    const recientes = pedidos.filter(
      (p) => p.cliente.dni === c.cliente.dni && ahora.getTime() - new Date(p.creado).getTime() < 10 * 60 * 1000,
    );
    if (recientes.length >= 5) return { ok: false as const, error: "Ya mandaste varios pedidos seguidos. Esperá unos minutos" };

    const dia = fechaCorta(ahora);
    const delDia = pedidos.filter((p) => p.numero.startsWith(`${dia}-`)).length;
    const pedido = armarPedido(`${dia}-${String(delDia + 1).padStart(3, "0")}`, c.cliente, lineas, ahora, pagoDelPedido(entrada.pago, tienda.negocio), entregaDelPedido(entrada.entrega, tienda.negocio));
    await escribirJson(PEDIDOS, [...pedidos, pedido].slice(-MAXIMO_GUARDADO));

    const clientes = await leerJson<Record<string, ClienteRegistrado>>(CLIENTES, {});
    const previo = clientes[c.cliente.dni];
    clientes[c.cliente.dni] = {
      ...c.cliente,
      creado: previo?.creado ?? pedido.creado,
      actualizado: pedido.creado,
      pedidos: (previo?.pedidos ?? 0) + 1,
    };
    await escribirJson(CLIENTES, clientes);
    return { ok: true as const, valor: pedido };
  });
}

/** El cliente consulta su pedido: solo con el número y su propio DNI. */
export async function estadoPedido(numero: string, dni: string) {
  const pedidos = await leerJson<Pedido[]>(PEDIDOS, []);
  const p = pedidos.find((x) => x.numero === numero && x.cliente.dni === String(dni).replace(/\D/g, ""));
  return p ? { estado: p.estado, listoEn: p.listoEn } : null;
}

export async function listarPedidos() {
  const pedidos = await leerJson<Pedido[]>(PEDIDOS, []);
  return pedidos.slice(-400).reverse();
}

export async function cambiarEstado(numero: string, estado: EstadoPedido) {
  return enCola(async () => {
    const pedidos = await leerJson<Pedido[]>(PEDIDOS, []);
    const p = pedidos.find((x) => x.numero === numero);
    if (!p) return null;
    const ahora = new Date().toISOString();
    p.estado = estado;
    if (estado === "listo") p.listoEn = ahora;
    if (estado === "entregado") p.entregadoEn = ahora;
    if (estado === "pendiente") {
      p.listoEn = null;
      p.entregadoEn = null;
    }
    await escribirJson(PEDIDOS, pedidos);
    return p;
  });
}

export async function listarClientes() {
  const clientes = await leerJson<Record<string, ClienteRegistrado>>(CLIENTES, {});
  return Object.values(clientes).sort((a, b) => b.actualizado.localeCompare(a.actualizado));
}

/**
 * Un pedido que llegó por otro lado (por ejemplo, el mensaje de WhatsApp que el negocio pega en AGL).
 * Se guarda igual que los que manda la página, con su cliente en la lista de clientes.
 */
export async function cargarPedidoExterno(entrada: unknown): Promise<Respuesta<Pedido>> {
  const pedido = limpiarPedido(entrada);
  if (!pedido || pedido.lineas.length === 0) return { ok: false, error: "El pedido no tiene productos." };
  if (!pedido.cliente.nombre) return { ok: false, error: "Falta el nombre del cliente." };
  return enCola(async () => {
    const pedidos = await leerJson<Pedido[]>(PEDIDOS, []);
    if (pedidos.some((p) => p.numero === pedido.numero)) {
      return { ok: false as const, error: `El pedido N.º ${pedido.numero} ya está cargado.` };
    }
    await escribirJson(PEDIDOS, [...pedidos, pedido].slice(-MAXIMO_GUARDADO));
    const clave = pedido.cliente.dni || pedido.cliente.telefono.replace(/\D/g, "");
    if (clave) {
      const clientes = await leerJson<Record<string, ClienteRegistrado>>(CLIENTES, {});
      const previo = clientes[clave];
      clientes[clave] = {
        ...pedido.cliente,
        creado: previo?.creado ?? pedido.creado,
        actualizado: pedido.creado,
        pedidos: (previo?.pedidos ?? 0) + 1,
      };
      await escribirJson(CLIENTES, clientes);
    }
    return { ok: true as const, valor: pedido };
  });
}
