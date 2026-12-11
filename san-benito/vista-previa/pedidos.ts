import type { AccionesPedidos } from "@/components/admin/Pedidos";
import type { ServicioPedidos } from "@/components/tienda/carrito";
import { armarLineas, armarPedido, entregaDelPedido, fechaCorta, horaCorta, limpiarPedido, pagoDelPedido } from "@/lib/armar-pedido";
import { validarCliente } from "@/lib/clientes";
import type { ClienteRegistrado, EstadoPedido, Negocio, Pedido, Producto } from "@/lib/tipos";
import { codigo, usarCapacidad } from "./capacidades";

/*
 * Pedidos en la página publicada en claude.ai, guardados en la base de datos de la página
 * (capacidad `db`). Reglas declaradas al publicar:
 *   pedidos           → solo la dueña y los editores leen y escriben (AGL)
 *   pedidos/<persona> → cada persona con permiso de Colaborador o más escribe y lee solo lo suyo
 * Cada documento guarda un mapa { lista: { <número>: pedido } }. Los pedidos de los clientes van
 * en el documento de cada uno; los que se cargan en AGL desde WhatsApp, cada uno en el suyo.
 * Quien abre la página sin cuenta o solo para mirar no puede guardar: manda el pedido por WhatsApp
 * y el negocio lo carga en AGL.
 */

const RAIZ = "pedidos";

interface Instantanea {
  id: string;
  exists: boolean;
  data(): Record<string, unknown> | undefined;
}
interface RefDocumento {
  get(): Promise<Instantanea>;
  set(datos: Record<string, unknown>): Promise<void>;
  update(datos: Record<string, unknown>): Promise<void>;
}
interface RefColeccion {
  doc(id: string): RefDocumento;
  onSnapshot(
    siguiente: (s: { docs: Instantanea[]; metadata: { fromCache: boolean } }) => void,
    error?: (e: { code: string }) => void,
  ): () => void;
}
interface BaseDeDatos {
  doc(ruta: string): RefDocumento;
  collection(ruta: string): RefColeccion;
}
interface Usuario {
  id(): Promise<string | null>;
  canEdit(): Promise<boolean>;
  can(nombre: string): Promise<boolean | null>;
}

const SOLO_DUENA = "Los pedidos los ve solo la cuenta de claude.ai dueña de la página. Abrila en claude.ai con esa cuenta.";

/* ---------- Lado del negocio (AGL) ---------- */

/** Una sola suscripción a todos los pedidos; AGL la consulta cada 10 segundos sin volver a suscribirse. */
interface EstadoVivo {
  lista: Pedido[] | null;
  donde: Map<string, string>;
  error: string | null;
  listos: (() => void)[];
}
let vivo: EstadoVivo | null = null;

function aplanar(docs: Instantanea[]) {
  const donde = new Map<string, string>();
  const lista: Pedido[] = [];
  for (const d of docs) {
    const mapa = d.data()?.lista;
    if (!mapa || typeof mapa !== "object") continue;
    for (const v of Object.values(mapa as Record<string, unknown>)) {
      const p = limpiarPedido(v);
      if (!p || donde.has(p.numero)) continue;
      donde.set(p.numero, d.id);
      lista.push(p);
    }
  }
  lista.sort((a, b) => b.creado.localeCompare(a.creado));
  return { lista: lista.slice(0, 600), donde };
}

async function abrirPedidos(): Promise<EstadoVivo> {
  if (vivo) return vivo;
  const estado: EstadoVivo = { lista: null, donde: new Map(), error: null, listos: [] };
  vivo = estado;
  const db = await usarCapacidad<BaseDeDatos>("db");
  const usuario = await usarCapacidad<Usuario>("user");
  if (!db || (usuario && !(await usuario.canEdit()))) {
    estado.error = SOLO_DUENA;
    vivo = null; // si después entra con otra cuenta, se vuelve a intentar
    return estado;
  }
  db.collection(RAIZ).onSnapshot(
    (s) => {
      const { lista, donde } = aplanar(s.docs);
      estado.lista = lista;
      estado.donde = donde;
      estado.error = null;
      if (!s.metadata.fromCache) estado.listos.splice(0).forEach((f) => f());
    },
    (e) => {
      estado.error =
        e.code === "revoked" ? SOLO_DUENA : "Se cortó la conexión con los pedidos. Salí de AGL y volvé a entrar para reconectar.";
      estado.listos.splice(0).forEach((f) => f());
      vivo = null;
    },
  );
  // Espera la primera respuesta, hasta 10 segundos
  await new Promise<void>((listo) => {
    const t = window.setTimeout(listo, 10000);
    estado.listos.push(() => {
      window.clearTimeout(t);
      listo();
    });
  });
  return estado;
}

async function pedidosAlDia() {
  const estado = await abrirPedidos();
  if (estado.lista) return estado;
  throw new Error(estado.error ?? "Todavía no se pudo conectar con los pedidos. Revisá la conexión; se vuelve a intentar sola.");
}

export function crearAccionesPedidos(): AccionesPedidos {
  return {
    verPedidos: async () => (await pedidosAlDia()).lista,

    cambiarEstadoPedido: async (_clave, numero, estado: EstadoPedido) => {
      const vivoAhora = await pedidosAlDia();
      const docId = vivoAhora.donde.get(numero);
      const db = await usarCapacidad<BaseDeDatos>("db");
      if (!docId || !db) return null;
      const ahora = new Date().toISOString();
      const cambios: Partial<Pedido> = { estado };
      if (estado === "listo") cambios.listoEn = ahora;
      if (estado === "entregado") cambios.entregadoEn = ahora;
      if (estado === "pendiente") Object.assign(cambios, { listoEn: null, entregadoEn: null });
      await db.doc(`${RAIZ}/${docId}`).update({ lista: { [numero]: cambios } });
      const previo = vivoAhora.lista?.find((p) => p.numero === numero);
      return previo ? { ...previo, ...cambios } : null;
    },

    verClientes: async () => {
      const lista = (await pedidosAlDia()).lista ?? [];
      const porPersona = new Map<string, ClienteRegistrado>();
      for (const p of [...lista].reverse()) {
        const clave = p.cliente.dni || p.cliente.telefono.replace(/\D/g, "") || `${p.cliente.nombre} ${p.cliente.apellido}`.trim();
        if (!clave) continue;
        const previo = porPersona.get(clave);
        porPersona.set(clave, {
          ...p.cliente,
          creado: previo?.creado ?? p.creado,
          actualizado: p.creado,
          pedidos: (previo?.pedidos ?? 0) + 1,
        });
      }
      return [...porPersona.values()].sort((a, b) => b.actualizado.localeCompare(a.actualizado));
    },

    cargarPedido: async (_clave, pedido) => {
      const db = await usarCapacidad<BaseDeDatos>("db");
      if (!db) return { ok: false, error: SOLO_DUENA };
      const vivoAhora = await pedidosAlDia().catch(() => null);
      if (vivoAhora?.donde.has(pedido.numero)) return { ok: false, error: `El pedido N.º ${pedido.numero} ya está cargado.` };
      const id = `whatsapp-${pedido.numero.replace(/[^\w.~:@+-]/g, "-")}`.slice(0, 120);
      try {
        await db.doc(`${RAIZ}/${id}`).set({ origen: "whatsapp", lista: { [pedido.numero]: pedido } });
        return { ok: true, valor: pedido };
      } catch (e) {
        const c = codigo(e);
        if (c === "quota_exceeded") return { ok: false, error: "Se llenó el espacio para pedidos de la página." };
        if (c === "invalid_argument" || c === "not_granted") return { ok: false, error: SOLO_DUENA };
        return { ok: false, error: "No se pudo guardar el pedido. Probá de nuevo." };
      }
    },
  };
}

/* ---------- Lado del cliente (el ticket de la tienda) ---------- */

/**
 * El servicio para "Enviar pedido al negocio", solo si quien mira la página puede guardar
 * (la dueña o alguien invitado como Colaborador). Si no, null: el ticket ofrece WhatsApp.
 */
export async function crearServicioPedidos(productos: () => Producto[], negocio: () => Negocio): Promise<ServicioPedidos | null> {
  const db = await usarCapacidad<BaseDeDatos>("db");
  const usuario = await usarCapacidad<Usuario>("user");
  if (!db || !usuario) return null;
  const [id, puede] = await Promise.all([usuario.id(), usuario.can("data.write")]);
  if (!id || puede !== true) return null;
  const miDoc = () => db.doc(`${RAIZ}/${id}`);

  const misPedidos = async () => {
    const s = await miDoc().get();
    const mapa = s.exists ? s.data()?.lista : null;
    const lista = mapa && typeof mapa === "object" ? Object.values(mapa as Record<string, unknown>).map(limpiarPedido) : [];
    return { existe: s.exists, lista: lista.filter((p): p is Pedido => p !== null) };
  };

  return {
    enviar: async ({ cliente, items, pago, entrega }) => {
      const c = validarCliente(cliente);
      if (!c.ok) return { ok: false, error: c.error };
      const armadas = armarLineas(productos(), items);
      if (!armadas.ok) return armadas;
      try {
        const mios = await misPedidos();
        const ahora = new Date();
        const recientes = mios.lista.filter((p) => ahora.getTime() - new Date(p.creado).getTime() < 10 * 60 * 1000);
        if (recientes.length >= 5) return { ok: false, error: "Ya mandaste varios pedidos seguidos. Esperá unos minutos" };
        const numero = `${fechaCorta(ahora)}-${horaCorta(ahora)}${String(Math.floor(Math.random() * 90) + 10)}`;
        const pedido = armarPedido(numero, c.cliente, armadas.valor, ahora, pagoDelPedido(pago, negocio()), entregaDelPedido(entrega, negocio()));
        const cambio = { lista: { [numero]: pedido } };
        if (mios.existe) await miDoc().update(cambio);
        else await miDoc().set(cambio);
        return { ok: true, valor: pedido };
      } catch (e) {
        const cod = codigo(e);
        if (cod === "quota_exceeded") return { ok: false, error: "No hay más lugar para pedidos en la página. Mandalo por WhatsApp" };
        return { ok: false, error: "No se pudo enviar desde acá. Mandalo por WhatsApp con el botón de abajo" };
      }
    },
    consultar: async (numero, dni) => {
      const mios = await misPedidos().catch(() => null);
      const p = mios?.lista.find((x) => x.numero === numero && x.cliente.dni === String(dni).replace(/\D/g, ""));
      return p ? { estado: p.estado, listoEn: p.listoEn } : null;
    },
  };
}
