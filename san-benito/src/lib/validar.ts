import { whatsappDe } from "./clientes";
import { FUENTES_TEXTO, FUENTES_TITULOS } from "./fuentes";
import {
  COLORES_CATEGORIA,
  ENVASES,
  ESTILOS_TIENDA,
  METODOS_PAGO,
  type Afiche,
  type Apariencia,
  type Categoria,
  type ColorCategoria,
  type Envase,
  type EstiloTienda,
  type Negocio,
  type Producto,
  type ColorOpcion,
  type Promo,
  type Secciones,
  type Sucursal,
  type Textos,
  type Tienda,
} from "./tipos";
import { TEMPORADAS } from "./temporadas";

export const APARIENCIA_INICIAL: Apariencia = {
  colorPrincipal: "#26619C",
  colorAcento: "#C9A44C",
  colorDestacado: "#A11D33",
  colorFondo: "#F7F3EA",
  fuenteTitulos: "cormorant",
  fuenteTexto: "jost",
  temporada: "auto",
  estilo: "clasico",
};

export const TEXTOS_INICIALES: Textos = {
  portadaTexto: "Elegí tus productos, armá el ticket y envialo al negocio.",
  botonProductos: "Ver productos",
  botonOfertas: "Ver ofertas",
  productosTitulo: "Productos",
  productosTexto: "",
  pasillosTitulo: "Pasillos",
  pasillosTexto: "Recorré el negocio por pasillo y entrá directo a lo que buscás.",
  ofertasTitulo: "Ofertas",
  ofertasTexto: "",
  afichesTitulo: "Promociones de la semana",
  afichesTexto: "",
  comoComprarTitulo: "Cómo comprar",
  navidadTitulo: "Promos de Navidad",
  navidadTexto: "Mirá cómo se arma cada combo y sumalo al ticket desde ahí.",
  compartirTitulo: "",
  compartirTexto: "",
  adviento: Array.from({ length: 24 }, () => ({ texto: "", codigo: "" })),
  pasos: [
    { titulo: "Elegí tus productos", texto: "Sumalos al ticket con el botón Agregar." },
    { titulo: "Revisá tu ticket", texto: "Ajustá las cantidades y mirá el total antes de enviarlo." },
    { titulo: "Envialo al negocio", texto: "Mandalo por WhatsApp o copialo para que te lo confirmen." },
  ],
  pieTexto: "",
};

export const SECCIONES_INICIALES: Secciones = { pasillos: true, ofertas: true, afiches: true, comoComprar: true, navidad: true, adviento: true };

/** Nombre de archivo de una imagen guardada en el servidor (data/imagenes o data/afiches). */
export const ARCHIVO_IMAGEN = /^[a-z0-9][a-z0-9-]{0,80}\.(webp|png|jpg|jpeg)$/;

/** Foto de un producto o afiche: un archivo del servidor, o una foto subida desde AGL en la página de claude.ai. */
const IMAGEN_GUARDADA = /^(?:[a-z0-9][a-z0-9-]{0,80}\.(?:webp|png|jpg|jpeg)|\/_blob\/[A-Za-z0-9_-]{8,64})$/;

/** Colores de versiones anteriores del sitio. */
const COLORES_VIEJOS: Record<string, ColorCategoria> = { azul: "principal", amarillo: "acento", rojo: "destacado" };

/** Error con un mensaje pensado para mostrarse tal cual en el panel de administración. */
export class ErrorDatos extends Error {}

const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function obj(v: unknown, donde: string): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ErrorDatos(`${donde}: formato inválido.`);
  return v as Record<string, unknown>;
}

/** Cotización del dólar en pesos: "1.250,50", "1250.5" o un número. 0 si no hay. */
export function cotizacion(v: unknown) {
  let n = typeof v === "number" ? v : NaN;
  if (typeof v === "string" && v.trim()) {
    const limpio = v.replace(/[^\d.,]/g, "");
    // con coma decimal (1.250,50) o con punto decimal (1250.50)
    n = Number(
      /,\d{1,2}$/.test(limpio) || /^\d{1,3}(\.\d{3})+$/.test(limpio)
        ? limpio.replace(/\./g, "").replace(",", ".") // 1.250,50 o 1.250
        : limpio.replace(/,/g, ""), // 1250.50 o 1,250
    );
  }
  if (v == null || v === "" || (typeof v === "number" && v === 0) || (typeof v === "string" && !v.trim())) return 0;
  if (typeof v === "string" && !/\d/.test(v)) n = NaN;
  if (!Number.isFinite(n) || n < 0 || n > 100_000_000) {
    throw new ErrorDatos("La cotización del dólar no es válida. Escribí cuántos pesos vale 1 dólar, por ejemplo 1250.");
  }
  return Math.round(n * 100) / 100;
}

/** Lo que cuesta el envío a domicilio, en pesos enteros ("5.000", "$ 5000" o 5000). 0: sin cargo. */
export function costoEnvio(v: unknown) {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d]/g, "") || NaN);
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
    throw new ErrorDatos("El costo del envío a domicilio no es válido. Escribí cuántos pesos cuesta, por ejemplo 5000.");
  }
  return Math.round(n);
}

function texto(v: unknown, donde: string, { max = 120, requerido = true } = {}) {
  // Los renglones (Enter) se conservan; se limpian los espacios de más al final de cada uno
  const s = (typeof v === "string" ? v : v == null ? "" : String(v)).replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").trim();
  if (requerido && !s) throw new ErrorDatos(`${donde} no puede quedar vacío.`);
  if (s.length > max) throw new ErrorDatos(`${donde} es demasiado largo (máximo ${max} caracteres).`);
  return s;
}

function precio(v: unknown, donde: string, permitirVacio = false): number | null {
  if (permitirVacio && (v === null || v === undefined || v === "")) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < 0) throw new ErrorDatos(`${donde} tiene que ser un número mayor o igual a 0.`);
  if (n > 1e10) throw new ErrorDatos(`${donde} es demasiado grande.`);
  return Math.round(n * 100) / 100;
}

function color(v: unknown, donde: string, permitirVacio = false) {
  const s = typeof v === "string" ? v.trim() : "";
  if (permitirVacio && !s) return "";
  if (!HEX.test(s)) throw new ErrorDatos(`${donde} tiene que ser un color como #FF0000.`);
  return s.toUpperCase();
}

export function crearId(nombre: string) {
  return (
    nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "producto"
  );
}

/** Sin límite de largo: los datos del negocio se escriben como el negocio quiera. */
const LIBRE = { max: Infinity };

function normalizarNegocio(v: unknown): Negocio {
  const n = obj(v, "Datos del negocio");
  const email = texto(n.email, "Correo electrónico", { ...LIBRE, requerido: false }).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ErrorDatos("El correo electrónico no es válido. Escribilo completo, por ejemplo sanbenito@gmail.com.");
  }
  const digitosWhatsapp = texto(n.whatsapp, "WhatsApp", { ...LIBRE, requerido: false }).replace(/\D/g, "");
  if (digitosWhatsapp.length > 13) {
    throw new ErrorDatos(
      "En WhatsApp va un solo número, con código de país (por ejemplo 5492616054584). Si tenés otro número, ponelo en Teléfono.",
    );
  }
  if (digitosWhatsapp && digitosWhatsapp.replace(/^0/, "").length < 10) {
    throw new ErrorDatos("El WhatsApp tiene que llevar la característica: por ejemplo 261 6054584 o 5492616054584.");
  }
  // "261 6054584" o "0261 6054584" se completan con el código de país para que el enlace de WhatsApp funcione
  const whatsapp = digitosWhatsapp ? whatsappDe(digitosWhatsapp) : "";
  const instagram = texto(n.instagram, "Instagram", { ...LIBRE, requerido: false }).replace(/^@/, "");
  if (instagram && !/^[A-Za-z0-9._]+$/.test(instagram)) {
    throw new ErrorDatos("Instagram solo puede tener letras, números, puntos y guiones bajos.");
  }
  const tiktok = texto(n.tiktok, "TikTok", { ...LIBRE, requerido: false }).replace(/^@/, "");
  if (tiktok && !/^[A-Za-z0-9._]+$/.test(tiktok)) {
    throw new ErrorDatos("TikTok solo puede tener letras, números, puntos y guiones bajos.");
  }
  const facebook = texto(n.facebook, "Facebook", { ...LIBRE, requerido: false });
  if (facebook && !/^https:\/\/(www\.|m\.)?facebook\.com\/\S+$/.test(facebook)) {
    throw new ErrorDatos("Facebook tiene que ser la dirección de la página, como https://facebook.com/sanbenito.");
  }
  const moneda = texto(n.moneda, "Moneda", { max: 3 }).toUpperCase();
  if (!/^[A-Z]{3}$/.test(moneda)) throw new ErrorDatos("La moneda tiene que ser un código de 3 letras, por ejemplo ARS.");
  // Versiones anteriores guardaban una sola dirección
  const entrada: unknown[] = Array.isArray(n.sucursales)
    ? n.sucursales
    : typeof n.direccion === "string" && n.direccion.trim()
      ? [{ nombre: "", direccion: n.direccion }]
      : [];
  if (entrada.length > 10) throw new ErrorDatos("Puede haber hasta 10 sucursales.");
  const sucursales: Sucursal[] = entrada.map((v, i) => {
    const s = obj(v, `Sucursal ${i + 1}`);
    return {
      nombre: texto(s.nombre, `El nombre de la sucursal ${i + 1}`, { ...LIBRE, requerido: false }),
      direccion: texto(s.direccion, `La dirección de la sucursal ${i + 1}`, LIBRE),
    };
  });
  return {
    nombre: texto(n.nombre, "Nombre del negocio", LIBRE),
    eslogan: texto(n.eslogan, "Eslogan", LIBRE),
    sucursales,
    provincia: texto(n.provincia, "Provincia", { ...LIBRE, requerido: false }),
    telefono: texto(n.telefono, "Teléfono", { ...LIBRE, requerido: false }),
    whatsapp,
    horarios: texto(n.horarios, "Horarios", { ...LIBRE, requerido: false }),
    instagram,
    facebook,
    tiktok,
    email,
    avisos: texto(n.avisos, "Avisos", { ...LIBRE, requerido: false }).replace(/\n{3,}/g, "\n\n"),
    // Datos guardados antes de existir los métodos de pago: efectivo
    pagos: Array.isArray(n.pagos) ? METODOS_PAGO.filter((m) => (n.pagos as unknown[]).includes(m)) : ["efectivo"],
    cotizacionUsd: cotizacion(n.cotizacionUsd),
    aliasPago: texto(n.aliasPago, "Alias o CBU", { ...LIBRE, requerido: false }).replace(/\s+/g, " "),
    // Apagado si no se dijo lo contrario: el 20/12 el dueño pidió sacarlo hasta que esté disponible
    envioDomicilio: n.envioDomicilio === true,
    costoEnvio: costoEnvio(n.costoEnvio),
    locale: texto(n.locale, "Formato regional", { max: 12 }),
    moneda,
  };
}

function normalizarCategoria(v: unknown, i: number): Categoria {
  const c = obj(v, `Categoría ${i + 1}`);
  const nombre = texto(c.nombre, `Nombre de la categoría ${i + 1}`, { max: 40 });
  const id = texto(c.id, `Código de la categoría ${i + 1}`, { max: 60, requerido: false }) || crearId(nombre);
  if (!ID.test(id)) throw new ErrorDatos(`El código de la categoría "${nombre}" no es válido.`);
  const col = (COLORES_VIEJOS[c.color as string] ?? c.color) as ColorCategoria;
  if (!COLORES_CATEGORIA.includes(col)) throw new ErrorDatos(`La categoría "${nombre}" tiene un color inválido.`);
  // Días en que se vende (0 = domingo … 6 = sábado); sin días o con los siete, se vende siempre
  const dias = Array.isArray(c.dias)
    ? [...new Set((c.dias as unknown[]).filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort()
    : [];
  return dias.length > 0 && dias.length < 7 ? { id, nombre, color: col, dias } : { id, nombre, color: col };
}

function normalizarProducto(v: unknown, i: number, categorias: Set<string>): Producto {
  const p = obj(v, `Producto ${i + 1}`);
  const nombre = texto(p.nombre, `Nombre del producto ${i + 1}`, { max: 60 });
  const id = texto(p.id, `Código de "${nombre}"`, { max: 60, requerido: false }) || crearId(nombre);
  if (!ID.test(id)) throw new ErrorDatos(`El código de "${nombre}" no es válido.`);
  const categoria = texto(p.categoria, `Categoría de "${nombre}"`, { max: 60 });
  if (!categorias.has(categoria)) throw new ErrorDatos(`"${nombre}" tiene una categoría que no existe.`);
  const envase = p.envase as Envase;
  if (!ENVASES.includes(envase)) throw new ErrorDatos(`"${nombre}" tiene un tipo de envase inválido.`);
  const modelo = texto(p.modelo, `Modelo 3D de "${nombre}"`, { max: 200, requerido: false });
  if (modelo && !/^\/[A-Za-z0-9._\-/]+\.glb$/.test(modelo)) {
    throw new ErrorDatos(`El modelo 3D de "${nombre}" tiene que ser una ruta como /modelos/archivo.glb.`);
  }
  const precioActual = precio(p.precio, `El precio de "${nombre}"`) as number;
  let anterior = precio(p.precioAnterior, `El precio anterior de "${nombre}"`, true);
  if (anterior !== null && anterior <= precioActual) anterior = null;
  const imagen = texto(p.imagen, `La foto de "${nombre}"`, { max: 90, requerido: false });
  if (imagen && !IMAGEN_GUARDADA.test(imagen)) throw new ErrorDatos(`La foto de "${nombre}" no es válida.`);
  const promosEntrada = Array.isArray(p.promos) ? p.promos : [];
  if (promosEntrada.length > 5) throw new ErrorDatos(`"${nombre}" puede tener hasta 5 precios por cantidad.`);
  const promos: Promo[] = promosEntrada
    .map((v, j) => {
      const pr = obj(v, `Precio por cantidad ${j + 1} de "${nombre}"`);
      const cantidad = Math.round(Number(pr.cantidad));
      if (!Number.isFinite(cantidad) || cantidad < 2 || cantidad > 99) {
        throw new ErrorDatos(`En "${nombre}", la cantidad de cada precio por cantidad tiene que ser entre 2 y 99.`);
      }
      return { cantidad, precio: precio(pr.precio, `El precio por ${cantidad} de "${nombre}"`) as number };
    })
    .sort((a, b) => a.cantidad - b.cantidad);
  if (new Set(promos.map((x) => x.cantidad)).size !== promos.length) {
    throw new ErrorDatos(`"${nombre}" tiene dos precios para la misma cantidad.`);
  }
  const coloresEntrada = Array.isArray(p.colores) ? p.colores : [];
  if (coloresEntrada.length > 80) throw new ErrorDatos(`"${nombre}" puede tener hasta 80 colores para elegir.`);
  const colores: ColorOpcion[] = [];
  for (const [j, v] of coloresEntrada.entries()) {
    const c = obj(v, `Color ${j + 1} de "${nombre}"`);
    const nombreColor = texto(c.nombre, `El nombre del color ${j + 1} de "${nombre}"`, { max: 40 });
    if (colores.some((x) => x.nombre === nombreColor)) throw new ErrorDatos(`"${nombre}" tiene dos colores llamados "${nombreColor}".`);
    colores.push({ nombre: nombreColor, hex: color(c.hex, `La muestra del color "${nombreColor}" de "${nombre}"`) });
  }
  return {
    id,
    nombre,
    categoria,
    presentacion: texto(p.presentacion, `Presentación de "${nombre}"`, { max: 30, requerido: false }),
    descripcion: texto(p.descripcion, `La descripción de "${nombre}"`, { max: 160, requerido: false }),
    precio: precioActual,
    promos,
    enOferta: p.enOferta === true,
    imagen,
    precioAnterior: anterior,
    disponible: p.disponible !== false,
    visible: p.visible !== false,
    fotoIlustrativa: p.fotoIlustrativa === true,
    destacado: p.destacado === true,
    envase,
    color: color(p.color, `El color de "${nombre}"`),
    colorSecundario: color(p.colorSecundario, `El color de detalles de "${nombre}"`),
    contenido: color(p.contenido, `El color del contenido de "${nombre}"`, true),
    modelo,
    ...(colores.length > 0 ? { colores } : {}),
    ...vitrinasDe(p.vitrinas),
    ...entero("masVendido", p.masVendido, 9999),
    ...entero("vendidos", p.vendidos, 9_999_999, true),
  };
}

/** Un entero de 0 al tope (o mayor que 0 si `sinCero`); lo que no tenga esa forma no se guarda. */
function entero<K extends string>(campo: K, x: unknown, tope: number, sinCero = false): Partial<Record<K, number>> {
  if (typeof x !== "number" || !Number.isFinite(x)) return {};
  const n = Math.min(tope, Math.max(0, Math.round(x)));
  return sinCero && n === 0 ? {} : ({ [campo]: n } as Record<K, number>);
}

/** Posición (0 a 9999) o false en cada vitrina; lo que no tenga esa forma no se guarda. */
function vitrinasDe(v: unknown): { vitrinas?: { ofertas?: number | false; bebidas?: number | false } } {
  if (!v || typeof v !== "object") return {};
  const salida: { ofertas?: number | false; bebidas?: number | false } = {};
  for (const tipo of ["ofertas", "bebidas"] as const) {
    const x = (v as Record<string, unknown>)[tipo];
    if (x === false) salida[tipo] = false;
    else if (typeof x === "number" && Number.isFinite(x)) salida[tipo] = Math.min(9999, Math.max(0, Math.round(x)));
  }
  return Object.keys(salida).length > 0 ? { vitrinas: salida } : {};
}

function normalizarApariencia(v: unknown): Apariencia {
  const a = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const fuente = (valor: unknown, opciones: { id: string }[], predeterminada: string) =>
    typeof valor === "string" && opciones.some((o) => o.id === valor) ? valor : predeterminada;
  const col = (valor: unknown, nombre: string, predeterminado: string) =>
    valor == null || valor === "" ? predeterminado : color(valor, nombre);
  return {
    colorPrincipal: col(a.colorPrincipal, "El color principal", APARIENCIA_INICIAL.colorPrincipal),
    colorAcento: col(a.colorAcento, "El color de acento", APARIENCIA_INICIAL.colorAcento),
    colorDestacado: col(a.colorDestacado, "El color destacado", APARIENCIA_INICIAL.colorDestacado),
    colorFondo: col(a.colorFondo, "El color de fondo", APARIENCIA_INICIAL.colorFondo),
    fuenteTitulos: fuente(a.fuenteTitulos, FUENTES_TITULOS, APARIENCIA_INICIAL.fuenteTitulos),
    fuenteTexto: fuente(a.fuenteTexto, FUENTES_TEXTO, APARIENCIA_INICIAL.fuenteTexto),
    temporada:
      a.temporada === "ninguna" || (TEMPORADAS as readonly unknown[]).includes(a.temporada)
        ? (a.temporada as Apariencia["temporada"])
        : "auto",
    estilo: ESTILOS_TIENDA.includes(a.estilo as EstiloTienda) ? (a.estilo as EstiloTienda) : "clasico",
  };
}

function normalizarTextos(v: unknown): Textos {
  const t = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  const campo = (clave: Exclude<keyof Textos, "pasos" | "adviento">, nombre: string, max = 160) =>
    t[clave] === undefined ? TEXTOS_INICIALES[clave] : texto(t[clave], nombre, { max, requerido: false });
  const pasosEntrada = Array.isArray(t.pasos) ? t.pasos : TEXTOS_INICIALES.pasos;
  if (pasosEntrada.length > 6) throw new ErrorDatos("Puede haber hasta 6 pasos en Cómo comprar.");
  return {
    portadaTexto: campo("portadaTexto", "El texto de la portada", 240),
    botonProductos: campo("botonProductos", "El botón de productos", 40) || TEXTOS_INICIALES.botonProductos,
    botonOfertas: campo("botonOfertas", "El botón de ofertas", 40) || TEXTOS_INICIALES.botonOfertas,
    productosTitulo: campo("productosTitulo", "El título de productos", 60) || TEXTOS_INICIALES.productosTitulo,
    productosTexto: campo("productosTexto", "El texto de productos", 240),
    pasillosTitulo: campo("pasillosTitulo", "El título de pasillos", 60) || TEXTOS_INICIALES.pasillosTitulo,
    pasillosTexto: campo("pasillosTexto", "El texto de pasillos", 240),
    ofertasTitulo: campo("ofertasTitulo", "El título de ofertas", 60) || TEXTOS_INICIALES.ofertasTitulo,
    ofertasTexto: campo("ofertasTexto", "El texto de ofertas", 240),
    afichesTitulo: campo("afichesTitulo", "El título de los afiches", 60) || TEXTOS_INICIALES.afichesTitulo,
    afichesTexto: campo("afichesTexto", "El texto de los afiches", 240),
    comoComprarTitulo: campo("comoComprarTitulo", "El título de cómo comprar", 60) || TEXTOS_INICIALES.comoComprarTitulo,
    navidadTitulo: campo("navidadTitulo", "El título de las promos de Navidad", 60) || TEXTOS_INICIALES.navidadTitulo,
    navidadTexto: campo("navidadTexto", "El texto de las promos de Navidad", 240),
    compartirTitulo: campo("compartirTitulo", "El título para compartir", 60),
    compartirTexto: campo("compartirTexto", "La descripción para compartir", 150),
    adviento: Array.from({ length: 24 }, (_, i) => {
      const e = Array.isArray(t.adviento) ? t.adviento[i] : undefined;
      const p = e && typeof e === "object" ? (e as Record<string, unknown>) : {};
      return {
        texto: texto(p.texto, `La puerta ${i + 1} del calendario de Adviento`, { max: 140, requerido: false }),
        codigo: texto(p.codigo, `El código de la puerta ${i + 1}`, { max: 24, requerido: false })
          .toUpperCase()
          .replace(/\s+/g, ""),
      };
    }),
    pasos: pasosEntrada.map((paso, i) => {
      const p = obj(paso, `Paso ${i + 1}`);
      return {
        titulo: texto(p.titulo, `El título del paso ${i + 1}`, { max: 60 }),
        texto: texto(p.texto, `El texto del paso ${i + 1}`, { max: 200, requerido: false }),
      };
    }),
    pieTexto: campo("pieTexto", "El texto del pie", 240),
  };
}

function normalizarSecciones(v: unknown): Secciones {
  const s = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return {
    pasillos: s.pasillos !== false,
    ofertas: s.ofertas !== false,
    afiches: s.afiches !== false,
    comoComprar: s.comoComprar !== false,
    navidad: s.navidad !== false,
    adviento: s.adviento !== false,
  };
}

/** Valida y limpia los datos de la tienda. Lanza ErrorDatos con un mensaje legible si algo está mal. */
export function normalizarTienda(v: unknown): Tienda {
  const t = obj(v, "Datos de la tienda");
  if (!Array.isArray(t.categorias) || t.categorias.length === 0) {
    throw new ErrorDatos("Tiene que haber al menos una categoría.");
  }
  if (!Array.isArray(t.productos)) throw new ErrorDatos("La lista de productos no es válida.");
  if (t.categorias.length > 30) throw new ErrorDatos("Hay demasiadas categorías (máximo 30).");
  if (t.productos.length > 500) throw new ErrorDatos("Hay demasiados productos (máximo 500).");

  const categorias = t.categorias.map(normalizarCategoria);
  const idsCategoria = new Set<string>();
  for (const c of categorias) {
    if (idsCategoria.has(c.id)) throw new ErrorDatos(`Hay dos categorías con el código "${c.id}".`);
    idsCategoria.add(c.id);
  }

  const productos = t.productos.map((p, i) => normalizarProducto(p, i, idsCategoria));
  const idsProducto = new Set<string>();
  for (const p of productos) {
    if (idsProducto.has(p.id)) throw new ErrorDatos(`Hay dos productos con el código "${p.id}". Cambiá el nombre de uno.`);
    idsProducto.add(p.id);
  }

  const afichesEntrada = Array.isArray(t.afiches) ? t.afiches : [];
  if (afichesEntrada.length > 40) throw new ErrorDatos("Puede haber hasta 40 afiches.");
  const afiches: Afiche[] = afichesEntrada.map((v, i) => {
    const a = obj(v, `Afiche ${i + 1}`);
    const imagen = texto(a.imagen, `La imagen del afiche ${i + 1}`, { max: 90 });
    if (!IMAGEN_GUARDADA.test(imagen)) throw new ErrorDatos(`La imagen del afiche ${i + 1} no es válida.`);
    return { imagen, titulo: texto(a.titulo, `El título del afiche ${i + 1}`, { max: 80, requerido: false }) };
  });

  return {
    negocio: normalizarNegocio(t.negocio),
    apariencia: normalizarApariencia(t.apariencia),
    textos: normalizarTextos(t.textos),
    secciones: normalizarSecciones(t.secciones),
    categorias,
    productos,
    afiches,
  };
}
