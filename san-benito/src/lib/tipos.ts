import type { EleccionTemporada } from "./temporadas";

export const ENVASES = ["frasco", "botella", "lata", "caja", "carton", "bolsa", "recorte"] as const;
export type Envase = (typeof ENVASES)[number];

export const NOMBRES_ENVASE: Record<Envase, string> = {
  frasco: "Frasco de vidrio",
  botella: "Botella",
  lata: "Lata",
  caja: "Caja",
  carton: "Cartón (tipo leche)",
  bolsa: "Bolsa o paquete",
  recorte: "Foto recortada (plana)",
};

/** Cada pasillo toma uno de los tres colores de la marca. */
export const COLORES_CATEGORIA = ["principal", "acento", "destacado"] as const;
export type ColorCategoria = (typeof COLORES_CATEGORIA)[number];

export const NOMBRES_COLOR: Record<ColorCategoria, string> = {
  principal: "Color principal",
  acento: "Color de acento",
  destacado: "Color destacado",
};

/** Precio especial llevando cierta cantidad, por ejemplo 2 por $2.690. */
export interface Promo {
  cantidad: number;
  precio: number;
}

export interface Producto {
  id: string;
  nombre: string;
  categoria: string;
  presentacion: string;
  /** Texto corto opcional debajo del nombre (variedades, marcas incluidas, etc.). */
  descripcion: string;
  precio: number;
  /** Precios por cantidad (2x, 3x, 10x...). */
  promos: Promo[];
  /** Aparece en la sección Ofertas aunque no tenga precio anterior ni promos. */
  enOferta: boolean;
  /** Foto del producto (idealmente recortada, sin fondo). Se muestra en 3D. */
  imagen: string;
  /** Precio antes de la oferta. Si es mayor que `precio`, el producto aparece en Ofertas. */
  precioAnterior: number | null;
  disponible: boolean;
  /** Si es falso, el producto queda guardado en AGL pero no aparece en el sitio ni se puede pedir. */
  visible: boolean;
  /** La foto es de una variante o marca parecida: el sitio avisa "Imagen ilustrativa". */
  fotoIlustrativa: boolean;
  destacado: boolean;
  envase: Envase;
  /** Color principal de la etiqueta o del envase (hex). */
  color: string;
  /** Color de tapa, cierre y detalles (hex). */
  colorSecundario: string;
  /** Color del contenido visible en frascos y botellas (hex). Vacío = automático. */
  contenido: string;
  /** Ruta opcional a un modelo 3D propio (.glb) dentro de /public, por ejemplo "/modelos/yerba.glb". */
  modelo: string;
  /**
   * Colores para que el cliente elija (los tonos de una tintura, los colores de un artículo). Sin
   * colores, el producto se agrega directo; con colores, el ticket guarda cuál eligió.
   */
  colores?: ColorOpcion[];
  /**
   * Lugar en las vitrinas grandes (ofertas y bebidas), ordenado desde AGL: un número es su posición
   * (los más bajos primero), false lo saca de esa vitrina. Sin dato, entra solo y va después.
   */
  vitrinas?: { ofertas?: number | false; bebidas?: number | false };
  /**
   * Lugar en la lista «Más vendidos» que arma el dueño en AGL (los más bajos primero). Esos
   * productos encabezan la góndola, en «Todos» y en su pasillo. Sin dato, no está en la lista.
   */
  masVendido?: number;
  /** Unidades pedidas por la página (se cuentan solas de los pedidos cada vez que se guarda en AGL). */
  vendidos?: number;
}

/** Un color que el cliente puede elegir: "4.0 Castaño" con su muestra. */
export interface ColorOpcion {
  nombre: string;
  /** Muestra del color (hex). */
  hex: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  color: ColorCategoria;
  /**
   * Días en que el pasillo está a la venta (0 = domingo … 6 = sábado). Vacío o sin poner: todos los
   * días. Los otros días sus productos no se muestran, y el día que abre tiene su sección propia
   * (por ejemplo, frutas y verduras los jueves).
   */
  dias?: number[];
}

export interface Sucursal {
  nombre: string;
  direccion: string;
}

export interface Negocio {
  nombre: string;
  eslogan: string;
  sucursales: Sucursal[];
  /** Provincia o región, para que los enlaces al mapa encuentren la dirección. */
  provincia: string;
  telefono: string;
  /** Número con código de país, solo dígitos. Ejemplo: 5492634123456 */
  whatsapp: string;
  horarios: string;
  /** Usuario de Instagram sin @ */
  instagram: string;
  /** Dirección completa de la página de Facebook */
  facebook: string;
  /** Usuario de TikTok sin @ */
  tiktok: string;
  /** Correo electrónico del negocio (por ejemplo, una cuenta de Gmail) */
  email: string;
  /** Avisos para los clientes, uno por renglón (feriados, horarios especiales, novedades). */
  avisos: string;
  /** Formas de pago que acepta el negocio. */
  pagos: MetodoPago[];
  /** Cuántos pesos vale 1 dólar para cobrar en USD (0: no se muestra el total en dólares). */
  cotizacionUsd: number;
  /** Alias o CBU para transferencias y Mercado Pago (opcional). */
  aliasPago: string;
  /** Si hay envío a domicilio (apagado: el ticket solo ofrece retirar en una sucursal). */
  envioDomicilio: boolean;
  /** Lo que cuesta el envío a domicilio, en pesos (0: sin cargo). */
  costoEnvio: number;
  locale: string;
  moneda: string;
}

export interface Afiche {
  imagen: string;
  titulo: string;
}

export const ESTILOS_TIENDA = ["clasico", "suizo"] as const;
export type EstiloTienda = (typeof ESTILOS_TIENDA)[number];

export interface Apariencia {
  /** Azul lapislázuli: portada, encabezado y pie. */
  colorPrincipal: string;
  /** Dorado: botones principales, precios y detalles. */
  colorAcento: string;
  /** Carmesí: ofertas y descuentos. */
  colorDestacado: string;
  /** Marfil: fondo de las secciones claras. */
  colorFondo: string;
  fuenteTitulos: string;
  fuenteTexto: string;
  /** Decoración de fechas especiales: "auto" (según el día), "ninguna" o una fija. */
  temporada: EleccionTemporada;
  /** "clasico": lapislázuli, oro y 3D. "suizo": minimal, blanco, un solo color de acento (el destacado). */
  estilo: EstiloTienda;
}

export interface PasoCompra {
  titulo: string;
  texto: string;
}

export interface Textos {
  portadaTexto: string;
  botonProductos: string;
  botonOfertas: string;
  productosTitulo: string;
  productosTexto: string;
  pasillosTitulo: string;
  pasillosTexto: string;
  ofertasTitulo: string;
  ofertasTexto: string;
  afichesTitulo: string;
  afichesTexto: string;
  comoComprarTitulo: string;
  /** Sección «Promos de Navidad»: título y texto de la invitación en la tienda. */
  navidadTitulo: string;
  navidadTexto: string;
  /** Lo que muestra WhatsApp al compartir el enlace (vacío: se arma solo con los datos del negocio). */
  compartirTitulo: string;
  compartirTexto: string;
  /**
   * Calendario de Adviento: lo que hay detrás de cada una de las 24 puertas (del 1 al 24 de
   * diciembre). Vacía: la puerta muestra una oferta de la tienda de ese momento.
   */
  adviento: PuertaAdviento[];
  pasos: PasoCompra[];
  pieTexto: string;
}

export interface PuertaAdviento {
  /** Lo que dice la puerta (por ejemplo, «10 % en pan dulce»). */
  texto: string;
  /** Código para mencionar en el pedido (opcional). */
  codigo: string;
}

export interface Secciones {
  pasillos: boolean;
  ofertas: boolean;
  afiches: boolean;
  comoComprar: boolean;
  /** Promos de Navidad: sección en la tienda y apartado a pantalla completa con los combos que se arman. */
  navidad: boolean;
  /** Calendario de Adviento (se ve del 1 al 25 de diciembre). */
  adviento: boolean;
}

export interface Tienda {
  negocio: Negocio;
  apariencia: Apariencia;
  textos: Textos;
  secciones: Secciones;
  categorias: Categoria[];
  productos: Producto[];
  afiches: Afiche[];
}

/* ---------- Pedidos y clientes ---------- */

export interface Cliente {
  nombre: string;
  apellido: string;
  /** Solo dígitos, 7 u 8. */
  dni: string;
  /** Tal como lo escribió el cliente (código de área y número). */
  telefono: string;
  /** Calle y número (o manzana y casa, o ruta y km). */
  domicilio: string;
  /** Localidad o barrio. */
  localidad: string;
}

export interface LineaPedido {
  id: string;
  nombre: string;
  presentacion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  ahorro: number;
}

export const METODOS_PAGO = ["efectivo", "usd", "transferencia", "mercadopago", "debito", "credito"] as const;
export type MetodoPago = (typeof METODOS_PAGO)[number];
export const NOMBRES_PAGO: Record<MetodoPago, string> = {
  efectivo: "Efectivo (pesos)",
  usd: "Dólares (USD)",
  transferencia: "Transferencia",
  mercadopago: "Mercado Pago",
  debito: "Tarjeta de débito",
  credito: "Tarjeta de crédito",
};

/** Cómo recibe el pedido: lo retira en una sucursal o se lo llevan a su domicilio (con el costo del envío). */
export type Entrega = { tipo: "retiro"; sucursal: string } | { tipo: "domicilio"; costo: number };
/** Lo que elige el cliente en el ticket (el costo del envío lo pone el negocio). */
export type EleccionEntrega = { tipo: "retiro"; sucursal: string } | { tipo: "domicilio" };

export const ESTADOS_PEDIDO = ["pendiente", "listo", "entregado"] as const;
export type EstadoPedido = (typeof ESTADOS_PEDIDO)[number];

export interface Pedido {
  numero: string;
  /** Fecha y hora ISO de cuando llegó. */
  creado: string;
  estado: EstadoPedido;
  listoEn: string | null;
  entregadoEn: string | null;
  cliente: Cliente;
  lineas: LineaPedido[];
  total: number;
  ahorro: number;
  /** Cómo dijo que va a pagar el cliente (si eligió). */
  pago?: MetodoPago;
  /** Cotización del dólar al momento del pedido, para cobrar en USD. */
  cotizacionUsd?: number;
  /** Si lo retira (y en qué sucursal) o se lo llevan. El total ya incluye el envío. */
  entrega?: Entrega;
}

export interface ClienteRegistrado extends Cliente {
  creado: string;
  actualizado: string;
  pedidos: number;
}
