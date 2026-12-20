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
 *
 * Los pedidos de la tienda pública (sanbenitomza.com) quedan guardados en el hosting
 * (api/pedidos.php). AGL los suma a la lista con el conector «Pedidos San Benito» (capacidad `mcp`),
 * que el dueño agrega una vez en claude.ai → Configuración → Conectores.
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

/* ---------- Pedidos de sanbenitomza.com (conector «Pedidos San Benito») ---------- */

export const CONECTOR_WEB = "Pedidos San Benito";
/** Cada cuánto se vuelve a leer la página pública (AGL pregunta cada 10 segundos). */
const CADA_WEB = 30000;

interface ResultadoMcp {
  payload?: unknown;
}
interface Mcp {
  callTool(servidor: string, herramienta: string, entrada?: unknown, opciones?: { cache?: false }): Promise<ResultadoMcp>;
}

const web: {
  lista: Pedido[];
  cuando: number;
  aviso: { texto: string; boton?: string; copiar?: string } | null;
  /** Tras una negativa o un conector que falta, no se vuelve a probar solo (hasta tocar el botón). */
  frenado: boolean;
  enCurso: Promise<void> | null;
} = { lista: [], cuando: 0, aviso: null, frenado: false, enCurso: null };

function avisoPorCodigo(c: string): { texto: string; boton?: string; frenar: boolean; borrar: boolean } {
  const nombre = `«${CONECTOR_WEB}»`;
  switch (c) {
    case "server_not_connected":
    case "server_not_found":
      return {
        texto: `Los pedidos de sanbenitomza.com todavía no llegan acá: falta agregar el conector ${nombre} en claude.ai → Configuración → Conectores (una sola vez).`,
        boton: "Ya lo agregué",
        frenar: true,
        borrar: true,
      };
    case "selection_required":
      return { texto: `Hay más de un conector llamado ${nombre}: elegí cuál usar cuando claude.ai lo pregunte.`, boton: "Elegir", frenar: true, borrar: true };
    case "not_in_manifest":
    case "approval_required":
    case "consent_required":
      return { texto: `Para ver acá los pedidos de sanbenitomza.com, permití el conector ${nombre} cuando claude.ai lo pregunte.`, boton: "Permitir", frenar: true, borrar: true };
    case "needs_reauth":
      return { texto: `Volvé a conectar ${nombre} en claude.ai → Configuración → Conectores.`, boton: "Ya lo conecté", frenar: true, borrar: true };
    case "blocked_by_policy":
      return { texto: `La organización no deja usar el conector ${nombre} en esta página.`, frenar: true, borrar: true };
    case "not_granted":
    case "capability_disabled":
    case "capability_removed":
      return { texto: "Los pedidos de sanbenitomza.com se ven en AGL abierto en claude.ai.", frenar: true, borrar: true };
    case "tool_error":
      return { texto: "sanbenitomza.com no pudo leer sus pedidos recién. Se vuelve a intentar sola.", frenar: false, borrar: false };
    default:
      return { texto: "No se pudo conectar con sanbenitomza.com recién. Se vuelve a intentar sola.", frenar: false, borrar: false };
  }
}

/**
 * El enlace del conector (con su llave): está en la base de la página, en pedidos/conector-web, que
 * solo leen la dueña y los editores. No va en el código: el repositorio es público.
 */
async function enlaceDelConector(): Promise<string | undefined> {
  try {
    const db = await usarCapacidad<BaseDeDatos>("db");
    const s = await db?.doc(`${RAIZ}/conector-web`).get();
    const enlace = s?.exists ? s.data()?.enlace : undefined;
    return typeof enlace === "string" && /^https:\/\/[\w.-]+\/api\/mcp\/[\w-]{32,100}$/.test(enlace) ? enlace : undefined;
  } catch {
    return undefined;
  }
}

/** Los pedidos de sanbenitomza.com, leídos como mucho cada 30 segundos. Nunca falla: si no se pueden leer, deja un aviso. */
async function pedidosWeb(): Promise<Pedido[]> {
  if (web.frenado || Date.now() - web.cuando < CADA_WEB) return web.lista;
  if (!web.enCurso) {
    web.enCurso = (async () => {
      const mcp = await usarCapacidad<Mcp>("mcp");
      if (!mcp) {
        // Esta vista no puede usar conectores (por ejemplo, la app de Claude): igual se muestra el enlace
        const enlace = await enlaceDelConector();
        const texto = `Los pedidos de sanbenitomza.com se ven en AGL abierto en claude.ai desde Chrome. Si todavía no agregaste el conector «${CONECTOR_WEB}», seguí estos pasos:`;
        Object.assign(web, { aviso: enlace ? { texto, copiar: enlace } : { texto }, frenado: true, lista: [] });
        return;
      }
      try {
        const r = await mcp.callTool(CONECTOR_WEB, "ver_pedidos", {}, { cache: false });
        const datos = r.payload && typeof r.payload === "object" ? (r.payload as { pedidos?: unknown }) : {};
        const lista = (Array.isArray(datos.pedidos) ? datos.pedidos : [])
          .map((p) => limpiarPedido(p && typeof p === "object" ? { ...(p as object), origen: "web" } : p))
          .filter((p): p is Pedido => p !== null);
        Object.assign(web, { lista, cuando: Date.now(), aviso: null });
      } catch (e) {
        const c = codigo(e);
        const a = avisoPorCodigo(c);
        web.aviso = a.boton ? { texto: a.texto, boton: a.boton } : { texto: a.texto };
        // Sin el conector, el dueño ve el enlace para agregarlo (guardado en la base, solo para AGL)
        if (c === "server_not_connected" || c === "server_not_found") {
          const enlace = await enlaceDelConector();
          if (enlace) web.aviso.copiar = enlace;
        }
        web.frenado = a.frenar;
        web.cuando = Date.now();
        if (a.borrar) web.lista = [];
      }
    })().finally(() => {
      web.enCurso = null;
    });
  }
  await web.enCurso;
  return web.lista;
}

/** Los pedidos de la página y los de sanbenitomza.com juntos, del más nuevo al más viejo (sin repetir números). */
function juntar(propios: Pedido[], deLaWeb: Pedido[]) {
  const vistos = new Set(propios.map((p) => p.numero));
  return [...propios, ...deLaWeb.filter((p) => !vistos.has(p.numero))].sort((a, b) => b.creado.localeCompare(a.creado));
}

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

async function todosLosPedidos() {
  // La lectura de la web no frena la lista: si tarda (por ejemplo, mientras claude.ai pregunta si se
  // permite el conector), se muestran los de la página y los de la web entran en la próxima vuelta
  const web4 = Promise.race([pedidosWeb(), new Promise<void>((r) => window.setTimeout(r, 4000))]);
  const [propios] = await Promise.all([pedidosAlDia(), web4]);
  return juntar(propios.lista ?? [], web.lista);
}

export function crearAccionesPedidos(): AccionesPedidos {
  return {
    verPedidos: todosLosPedidos,
    avisoWeb: () => web.aviso,
    reintentarWeb: () => {
      web.frenado = false;
      web.cuando = 0;
    },

    cambiarEstadoPedido: async (_clave, numero, estado: EstadoPedido) => {
      const vivoAhora = await pedidosAlDia();
      const docId = vivoAhora.donde.get(numero);
      // Un pedido de sanbenitomza.com: el estado se cambia allá, con el conector
      const deLaWeb = web.lista.find((p) => p.numero === numero);
      if (!docId && deLaWeb) {
        const mcp = await usarCapacidad<Mcp>("mcp");
        if (!mcp) return null;
        try {
          const r = await mcp.callTool(CONECTOR_WEB, "cambiar_estado_pedido", { numero, estado });
          const datos = r.payload && typeof r.payload === "object" ? (r.payload as { pedido?: unknown }) : {};
          const nuevo = limpiarPedido(datos.pedido && typeof datos.pedido === "object" ? { ...(datos.pedido as object), origen: "web" } : null);
          if (nuevo) web.lista = web.lista.map((p) => (p.numero === numero ? nuevo : p));
          web.cuando = 0; // la próxima lectura trae el estado de allá
          return nuevo;
        } catch {
          web.cuando = 0;
          return null;
        }
      }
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
      const lista = await todosLosPedidos();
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
      if (vivoAhora?.donde.has(pedido.numero) || web.lista.some((p) => p.numero === pedido.numero)) {
        return { ok: false, error: `El pedido N.º ${pedido.numero} ya está cargado.` };
      }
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
