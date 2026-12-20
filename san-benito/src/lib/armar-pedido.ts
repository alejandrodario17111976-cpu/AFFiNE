import { precioPara } from "./formato";
import {
  ESTADOS_PEDIDO,
  METODOS_PAGO,
  NOMBRES_PAGO,
  type Cliente,
  type Entrega,
  type EstadoPedido,
  type LineaPedido,
  type MetodoPago,
  type Negocio,
  type Pedido,
  type Producto,
} from "./tipos";

/*
 * Lo que comparten el servidor y la página publicada en claude.ai para armar un pedido:
 * las líneas con los precios de la tienda, el número y la lectura de un pedido que llegó
 * por WhatsApp. Sin nada del servidor (archivos), así se puede usar en el navegador.
 */

export type Respuesta<T> = { ok: true; valor: T } | { ok: false; error: string };

const ZONA = "America/Argentina/Mendoza";

/** "261126" para el 26/11/2026 en la hora de Argentina. */
export function fechaCorta(d: Date) {
  const partes = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, year: "2-digit", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "00";
  return `${v("year")}${v("month")}${v("day")}`;
}

/** "1542" para las 15:42 en la hora de Argentina. */
export function horaCorta(d: Date) {
  const partes = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? "00";
  return `${v("hour")}${v("minute")}`;
}

/** Las líneas del pedido con los precios de la tienda (nunca los que manda el navegador). */
export function armarLineas(productos: Producto[], items: unknown): Respuesta<LineaPedido[]> {
  if (!Array.isArray(items) || items.length === 0) return { ok: false, error: "El ticket está vacío" };
  if (items.length > 80) return { ok: false, error: "El pedido tiene demasiados productos" };
  const porId = new Map(productos.map((p) => [p.id, p]));
  const lineas: LineaPedido[] = [];
  for (const item of items as { id?: unknown; cantidad?: unknown; color?: unknown }[]) {
    const producto = porId.get(String(item?.id ?? ""));
    const cantidad = Math.round(Number(item?.cantidad));
    if (!producto || !producto.disponible || !producto.visible) return { ok: false, error: "Un producto del ticket ya no está disponible. Revisá el ticket" };
    if (!Number.isFinite(cantidad) || cantidad < 1 || cantidad > 99) return { ok: false, error: "Revisá las cantidades del ticket" };
    // Si el producto tiene colores para elegir, el pedido dice cuál (y tiene que ser uno de la tienda)
    let color: string | undefined;
    if ((producto.colores?.length ?? 0) > 0) {
      color = producto.colores!.find((c) => c.nombre === item?.color)?.nombre;
      if (!color) return { ok: false, error: `Elegí el color de ${producto.nombre} en el ticket` };
    }
    const subtotal = precioPara(producto, cantidad);
    lineas.push({
      id: producto.id,
      nombre: producto.nombre,
      presentacion: [producto.presentacion, color ? `color ${color}` : ""].filter(Boolean).join(" · "),
      cantidad,
      precioUnitario: producto.precio,
      subtotal,
      ahorro: producto.precio * cantidad - subtotal,
    });
  }
  return { ok: true, valor: lineas };
}

/**
 * La forma de pago que eligió el cliente, solo si el negocio la acepta. Si es en dólares,
 * queda guardada la cotización del momento (para cobrar lo mismo aunque después cambie).
 */
export function pagoDelPedido(pago: unknown, negocio: Pick<Negocio, "pagos" | "cotizacionUsd">) {
  const metodo = METODOS_PAGO.find((m) => m === pago && (negocio.pagos ?? []).includes(m));
  if (!metodo) return {};
  return metodo === "usd" && negocio.cotizacionUsd > 0 ? { pago: metodo, cotizacionUsd: negocio.cotizacionUsd } : { pago: metodo };
}

/**
 * Cómo recibe el pedido, solo si es una sucursal del negocio o el envío a domicilio. El costo del
 * envío lo pone el negocio (el que está cargado en AGL), nunca el que manda el cliente.
 */
export function entregaDelPedido(eleccion: unknown, negocio: Pick<Negocio, "sucursales" | "costoEnvio" | "envioDomicilio">): Entrega | undefined {
  if (!eleccion || typeof eleccion !== "object") return undefined;
  const e = eleccion as Record<string, unknown>;
  if (e.tipo === "retiro") {
    const s = (negocio.sucursales ?? []).find((x) => x.nombre && x.nombre === e.sucursal);
    return s ? { tipo: "retiro", sucursal: s.nombre } : undefined;
  }
  if (e.tipo === "domicilio" && negocio.envioDomicilio) return { tipo: "domicilio", costo: Math.max(0, Math.round(negocio.costoEnvio || 0)) };
  return undefined;
}

/** Lo que suma la entrega al total (el envío a domicilio; retirar no cuesta nada). */
export const costoDeEntrega = (e?: Entrega) => (e?.tipo === "domicilio" ? e.costo : 0);

export function armarPedido(
  numero: string,
  cliente: Cliente,
  lineas: LineaPedido[],
  creado = new Date(),
  pago: { pago?: MetodoPago; cotizacionUsd?: number } = {},
  entrega?: Entrega,
): Pedido {
  return {
    ...pago,
    ...(entrega ? { entrega } : {}),
    numero,
    creado: creado.toISOString(),
    estado: "pendiente",
    listoEn: null,
    entregadoEn: null,
    cliente,
    lineas,
    total: lineas.reduce((s, l) => s + l.subtotal, 0) + costoDeEntrega(entrega),
    ahorro: lineas.reduce((s, l) => s + l.ahorro, 0),
  };
}

/* ---------- Datos que vienen de afuera (otra persona los pudo escribir) ---------- */

const txt = (v: unknown, max = 200) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const fechaONulo = (v: unknown) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

/** Un pedido leído de la base de datos, revisado campo por campo. null si no tiene forma de pedido. */
export function limpiarPedido(v: unknown): Pedido | null {
  if (!v || typeof v !== "object") return null;
  const p = v as Record<string, unknown>;
  const numero = txt(p.numero, 40);
  const creado = fechaONulo(p.creado);
  if (!numero || !creado || !Array.isArray(p.lineas)) return null;
  const c = (p.cliente && typeof p.cliente === "object" ? p.cliente : {}) as Record<string, unknown>;
  const lineas: LineaPedido[] = p.lineas.slice(0, 120).flatMap((l) => {
    if (!l || typeof l !== "object") return [];
    const x = l as Record<string, unknown>;
    const nombre = txt(x.nombre);
    const cantidad = Math.round(num(x.cantidad));
    if (!nombre || cantidad < 1) return [];
    return [
      {
        id: txt(x.id, 80),
        nombre,
        presentacion: txt(x.presentacion, 80),
        cantidad,
        precioUnitario: num(x.precioUnitario),
        subtotal: num(x.subtotal),
        ahorro: num(x.ahorro),
      },
    ];
  });
  const estado = ESTADOS_PEDIDO.includes(p.estado as EstadoPedido) ? (p.estado as EstadoPedido) : "pendiente";
  const e = (p.entrega && typeof p.entrega === "object" ? p.entrega : {}) as Record<string, unknown>;
  const entrega: Entrega | undefined =
    e.tipo === "retiro" && txt(e.sucursal, 80)
      ? { tipo: "retiro", sucursal: txt(e.sucursal, 80) }
      : e.tipo === "domicilio"
        ? { tipo: "domicilio", costo: Math.max(0, num(e.costo)) }
        : undefined;
  return {
    numero,
    creado,
    estado,
    listoEn: fechaONulo(p.listoEn),
    entregadoEn: fechaONulo(p.entregadoEn),
    cliente: {
      nombre: txt(c.nombre, 60),
      apellido: txt(c.apellido, 60),
      dni: txt(c.dni, 12).replace(/\D/g, ""),
      telefono: txt(c.telefono, 30),
      domicilio: txt(c.domicilio, 120),
      localidad: txt(c.localidad, 80),
    },
    lineas,
    total: num(p.total) || lineas.reduce((s, l) => s + l.subtotal, 0) + costoDeEntrega(entrega),
    ahorro: num(p.ahorro),
    ...(METODOS_PAGO.includes(p.pago as MetodoPago) ? { pago: p.pago as MetodoPago } : {}),
    ...(num(p.cotizacionUsd) > 0 ? { cotizacionUsd: num(p.cotizacionUsd) } : {}),
    ...(entrega ? { entrega } : {}),
    ...(p.origen === "web" ? { origen: "web" as const } : {}),
  };
}

/** "Dólares (USD) — US$ 12,50" → "usd". Acepta también "dólar", "transferencia", "débito", etc. */
export function leerPago(texto: string): MetodoPago | undefined {
  const t = plano(texto);
  if (/usd|dolar|u\$s|us\$/.test(t)) return "usd";
  if (/mercado ?pago/.test(t)) return "mercadopago";
  if (/transfer/.test(t)) return "transferencia";
  if (/debito/.test(t)) return "debito";
  if (/credito/.test(t)) return "credito";
  if (/efectivo|pesos/.test(t)) return "efectivo";
  return METODOS_PAGO.find((m) => t.startsWith(plano(NOMBRES_PAGO[m])));
}

/* ---------- Pedido que llegó por WhatsApp ---------- */

const plano = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** "$ 2.400,50" → 2400.5, según el formato regional de la tienda. */
export function leerPrecio(texto: string, locale: string) {
  const decimal = new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ",";
  const limpio = texto.replace(/[^\d.,-]/g, "");
  const normal = decimal === "," ? limpio.replace(/\./g, "").replace(",", ".") : limpio.replace(/,/g, "");
  const n = Number(normal);
  return Number.isFinite(n) ? n : NaN;
}

/** "Retiro en Las Catitas (Emilio Civit 93)" o "Envío a domicilio ($ 5.000)" → la entrega del pedido. */
export function leerEntrega(texto: string, negocio: Pick<Negocio, "sucursales" | "costoEnvio">): Entrega | undefined {
  const t = plano(texto);
  if (/domicilio|envio|delivery/.test(t)) return { tipo: "domicilio", costo: Math.max(0, Math.round(negocio.costoEnvio || 0)) };
  const s = (negocio.sucursales ?? []).find((x) => x.nombre && t.includes(plano(x.nombre)));
  return s ? { tipo: "retiro", sucursal: s.nombre } : undefined;
}

export interface PedidoLeido {
  numero: string;
  cliente: Cliente;
  pago?: MetodoPago;
  entrega?: Entrega;
  lineas: LineaPedido[];
  /** Renglones que parecían productos pero no se pudieron leer. */
  sinLeer: string[];
  /** Cuántas líneas coinciden con un producto de la tienda. */
  conocidas: number;
}

/**
 * Lee el mensaje de pedido que arma el ticket (el que el cliente manda por WhatsApp) y lo
 * convierte en un pedido. Tolera lo que agrega WhatsApp al copiar ([fecha] Nombre:, asteriscos).
 */
export function leerPedidoDeTexto(texto: string, productos: Producto[], negocio: Negocio): Respuesta<PedidoLeido> {
  const renglones = texto
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((r) => r.replace(/^\s*\[[^\]]{3,40}\]\s*[^:]{1,60}:\s*(?=Hola|-|•|\*)/i, "").replace(/[*_~]/g, "").trim());

  const numero = /\bN(?:\.\s*[º°o]|[º°])\s*(\d[\w-]{2,30})/.exec(texto)?.[1] ?? "";

  const porNombre = new Map<string, Producto>();
  for (const p of productos) {
    porNombre.set(plano(p.presentacion ? `${p.nombre} (${p.presentacion})` : p.nombre), p);
    if (!porNombre.has(plano(p.nombre))) porNombre.set(plano(p.nombre), p);
  }

  const lineas: LineaPedido[] = [];
  const sinLeer: string[] = [];
  let conocidas = 0;
  const FILA = /^[-•·]\s*(\d{1,3})\s*[x×]\s*(.+):\s*([^:()]*\d[^:()]*?)\s*(?:\(\s*ahorro\s*([^)]*)\))?\s*$/i;
  for (const r of renglones) {
    if (!/^[-•·]\s*\d/.test(r)) continue;
    const m = FILA.exec(r);
    if (!m) {
      sinLeer.push(r);
      continue;
    }
    const cantidad = Number(m[1]);
    const nombreTexto = m[2].trim();
    const subtotalTexto = leerPrecio(m[3], negocio.locale);
    const ahorroTexto = m[4] ? leerPrecio(m[4], negocio.locale) : 0;
    let producto = porNombre.get(plano(nombreTexto));
    let presentacion = producto?.presentacion ?? "";
    // "Tintura Nantyr (color 4.0 Castaño)" o "Mantel (1,40 m · color Rojo)": producto con color elegido
    const conColor = producto ? null : /^(.*?)\s*\((.*)\)$/.exec(nombreTexto);
    if (conColor) {
      const partes = conColor[2].split("·").map((x) => x.trim());
      const color = partes.find((x) => /^color\s/i.test(x))?.replace(/^color\s+/i, "");
      const pres = partes.filter((x) => !/^color\s/i.test(x)).join(" · ");
      const base = porNombre.get(plano(pres ? `${conColor[1]} (${pres})` : conColor[1]));
      const elegido = base?.colores?.find((c) => plano(c.nombre) === plano(color ?? ""));
      if (base && elegido) {
        producto = base;
        presentacion = [base.presentacion, `color ${elegido.nombre}`].filter(Boolean).join(" · ");
      }
    }
    if (producto) conocidas++;
    const subtotal = Number.isFinite(subtotalTexto) ? subtotalTexto : producto ? precioPara(producto, cantidad) : NaN;
    if (!cantidad || !Number.isFinite(subtotal)) {
      sinLeer.push(r);
      continue;
    }
    lineas.push({
      id: producto?.id ?? "",
      nombre: producto?.nombre ?? nombreTexto,
      presentacion,
      cantidad,
      precioUnitario: producto?.precio ?? Math.round((subtotal + (Number.isFinite(ahorroTexto) ? ahorroTexto : 0)) / cantidad),
      subtotal,
      ahorro: Number.isFinite(ahorroTexto) ? ahorroTexto : 0,
    });
  }
  if (lineas.length === 0) {
    return { ok: false, error: "No encontré productos en el mensaje. Pegá el mensaje completo del pedido, con los renglones que empiezan con «-»." };
  }

  const campos = new Map<string, string>();
  for (const r of renglones) {
    const m = /^(nombre|apellido|cliente|dni|celular|tel[eé]fono|whatsapp|domicilio|direcci[oó]n|localidad|barrio|pago|forma de pago|entrega)\s*:\s*(.+)$/i.exec(r);
    if (m) campos.set(plano(m[1]).replace("telefono", "celular").replace("whatsapp", "celular").replace("direccion", "domicilio").replace("barrio", "localidad"), m[2].trim());
  }
  let nombre = campos.get("nombre") ?? "";
  let apellido = campos.get("apellido") ?? "";
  const completo = campos.get("cliente");
  if (completo && !nombre && !apellido) {
    // Formato anterior: "Cliente: Ana María Pérez" → el último nombre es el apellido
    const partes = completo.split(/\s+/);
    apellido = partes.length > 1 ? (partes.pop() ?? "") : "";
    nombre = partes.join(" ");
  }
  let domicilio = campos.get("domicilio") ?? "";
  let localidad = campos.get("localidad") ?? "";
  if (domicilio && !localidad && domicilio.includes(",")) {
    // Formato anterior: "Domicilio: Emilio Civit 93, Las Catitas"
    const i = domicilio.lastIndexOf(",");
    localidad = domicilio.slice(i + 1).trim();
    domicilio = domicilio.slice(0, i).trim();
  }
  const pagoTexto = campos.get("pago") ?? campos.get("forma de pago");
  const entrega = campos.get("entrega") ? leerEntrega(campos.get("entrega") ?? "", negocio) : undefined;
  return {
    ok: true,
    valor: {
      numero,
      ...(pagoTexto && leerPago(pagoTexto) ? { pago: leerPago(pagoTexto) } : {}),
      ...(entrega ? { entrega } : {}),
      cliente: {
        nombre,
        apellido,
        dni: (campos.get("dni") ?? "").replace(/\D/g, "").slice(0, 8),
        telefono: campos.get("celular") ?? "",
        domicilio,
        localidad,
      },
      lineas,
      sinLeer,
      conocidas,
    },
  };
}
