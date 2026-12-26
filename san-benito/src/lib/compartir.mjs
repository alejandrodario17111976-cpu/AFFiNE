// Lo que muestran WhatsApp, Facebook y los buscadores cuando se comparte el enlace de la tienda: un
// título de menos de 60 letras y una descripción de menos de 150 que dicen qué se vende y dónde.
// Si en AGL no se escribieron, se arman con los datos del negocio (nombre, sucursales y provincia).
// Lo usan el armado de la página pública (vista-previa/pagina.mjs) y AGL (para mostrar cómo queda).

export const MAX_TITULO_COMPARTIR = 60;
export const MAX_TEXTO_COMPARTIR = 150;

const unaLinea = (t) => String(t ?? "").replace(/\s+/g, " ").trim();

/** "Las Catitas y La Dormida" (o "A, B y C"). */
function lugares(tienda) {
  const nombres = (tienda?.negocio?.sucursales ?? []).map((s) => unaLinea(s?.nombre)).filter(Boolean);
  if (nombres.length < 2) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/** El título y la descripción que se arman solos con los datos del negocio. */
export function compartirAutomatico(tienda) {
  const n = tienda?.negocio ?? {};
  const nombre = unaLinea(n.nombre) || "San Benito";
  const donde = lugares(tienda);
  const provincia = unaLinea(n.provincia);
  const opcionesTitulo = [
    donde && `${nombre} — Almacén en ${donde}`,
    provincia && `${nombre} — Almacén en ${provincia}`,
    `${nombre} — Almacén`,
  ].filter(Boolean);
  const titulo = opcionesTitulo.find((t) => t.length <= MAX_TITULO_COMPARTIR) ?? nombre.slice(0, MAX_TITULO_COMPARTIR);
  const lugar = [donde, provincia].filter(Boolean).join(", ");
  const en = lugar ? ` en ${lugar}` : "";
  const opcionesTexto = [
    `Almacén, verdulería, fiambrería, limpieza y más${en}. Armá tu pedido en la web y mandalo por WhatsApp.`,
    `Almacén, verdulería y fiambrería${en}. Armá tu pedido en la web y mandalo por WhatsApp.`,
    `Almacén${en}. Armá tu pedido en la web y mandalo por WhatsApp.`,
  ];
  const descripcion = opcionesTexto.find((t) => t.length <= MAX_TEXTO_COMPARTIR) ?? opcionesTexto[2].slice(0, MAX_TEXTO_COMPARTIR);
  return { titulo, descripcion };
}

/** El título y la descripción para compartir: los de AGL si están escritos; si no, los automáticos. */
export function textosParaCompartir(tienda) {
  const auto = compartirAutomatico(tienda);
  const t = tienda?.textos ?? {};
  return {
    titulo: unaLinea(t.compartirTitulo).slice(0, MAX_TITULO_COMPARTIR) || auto.titulo,
    descripcion: unaLinea(t.compartirTexto).slice(0, MAX_TEXTO_COMPARTIR) || auto.descripcion,
  };
}
