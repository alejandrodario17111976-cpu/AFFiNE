// La página de la vista previa, tal como se publica en claude.ai. La usan el armado
// (construir.mjs) y el panel AGL de la propia página, que se guarda a sí misma
// publicando una versión nueva con los datos cambiados adentro.
import { textosParaCompartir } from "../src/lib/compartir.mjs";

/** Estilos base que agrega la herramienta de publicación (tienen que ser idénticos). */
export const RESET =
  ":root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}";

const GOOGLE = {
  cormorant: "Cormorant+Garamond:wght@400..700",
  fraunces: "Fraunces:opsz,wght@9..144,300..700",
  playfair: "Playfair+Display:wght@400..800",
  newsreader: "Newsreader:opsz,wght@6..72,300..700",
  jost: "Jost:wght@300..700",
  instrument: "Instrument+Sans:wght@400..700",
  dm: "DM+Sans:wght@300..700",
};

/** Fuentes de Google Fonts (el único servidor de fuentes que permite la página) según la apariencia elegida. */
export function urlFuentes(apariencia) {
  // Estilo suizo: una sola letra para todo (Instrument Sans) y la del ticket
  if (apariencia?.estilo === "suizo") {
    return `https://fonts.googleapis.com/css2?family=${GOOGLE.instrument}&family=Courier+Prime:wght@400;700&display=swap`;
  }
  const familias = [
    GOOGLE[apariencia?.fuenteTitulos] ?? GOOGLE.cormorant,
    GOOGLE[apariencia?.fuenteTexto] ?? GOOGLE.jost,
    "Courier+Prime:wght@400;700",
    // Sección de helados (Mundo Helado): título y etiquetas
    "Dela+Gothic+One",
    "Archivo:wght@500;600;700",
  ];
  return `https://fonts.googleapis.com/css2?${familias.map((f) => `family=${f}`).join("&")}&display=swap`;
}

const escapar = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** El contenido de la página (lo que va dentro de <body>), con los datos de la tienda incluidos. */
export function cuerpoPagina(tienda) {
  const datos = JSON.stringify(tienda).replace(/</g, "\\u003c");
  return `<meta charset="utf-8">
<title>${escapar(tienda?.negocio?.nombre || "San Benito")}</title>
<link rel="artifact-thumbnail" href="miniatura.jpg">
<link rel="stylesheet" href="${urlFuentes(tienda?.apariencia)}">
<link rel="stylesheet" href="estilos.css">
<div id="raiz"></div>
<script type="application/json" id="datos-tienda">${datos}</script>
<script src="tienda.js"></script>
`;
}

/** El documento completo, con el mismo esqueleto que arma la herramienta al publicar. */
export function documentoCompleto(tienda) {
  return `<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>${RESET}</style></head><body>\n${cuerpoPagina(tienda)}\n</body></html>`;
}

/**
 * La tienda pública (GitHub Pages): documento completo con título, descripción e imagen para
 * que el enlace se vea lindo al compartirlo por WhatsApp o en redes. `url` es la dirección pública.
 */
export function documentoPublico(tienda, url, version = "", versionImagen = "") {
  const n = tienda?.negocio ?? {};
  const nombre = escapar(n.nombre || "San Benito");
  const fichaGoogle = datosEstructurados(tienda, url).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${metaCompartir(tienda, url, versionImagen)}
<meta name="theme-color" content="#0f2238">
<link rel="icon" href="favicon.ico">
<link rel="canonical" href="${escapar(url)}">
<script type="application/ld+json">${fichaGoogle}</script>
<style>${RESET}</style>
</head>
<body>
${sinJavascript(tienda)}
${cuerpoPagina(tienda)
  .replace(/^<meta charset="utf-8">\n<title>[^\n]*<\/title>\n<link rel="artifact-thumbnail"[^\n]*\n/, "")
  .replace('href="estilos.css"', version ? `href="estilos.css?v=${version}"` : 'href="estilos.css"')
  .replace('src="tienda.js"', version ? `src="tienda.js?v=${version}"` : 'src="tienda.js"')}
<!-- Formulario de valoraciones: Netlify lo detecta al publicar y guarda lo que mandan los clientes -->
<form name="valoraciones" data-netlify="true" netlify-honeypot="bot-field" hidden>
<input type="hidden" name="form-name" value="valoraciones"><input name="estrellas"><input name="sucursal"><input name="lo_mejor"><input name="a_mejorar"><textarea name="opinion"></textarea><textarea name="cambios"></textarea><input name="nombre"><input name="bot-field">
</form>
</body>
</html>
`;
}

/**
 * Lo que leen WhatsApp, Facebook y Google al compartir el enlace (va arriba de todo en <head>):
 * título de menos de 60 letras, descripción de menos de 150 que dice qué se vende y dónde, y la
 * imagen de 1200 × 630 con dirección completa. La imagen lleva ?v=<huella>: si cambia, WhatsApp la
 * vuelve a bajar en vez de mostrar la vieja.
 */
export function metaCompartir(tienda, url, versionImagen = "") {
  const n = tienda?.negocio ?? {};
  const { titulo, descripcion } = textosParaCompartir(tienda);
  const imagen = new URL(`miniatura.jpg${versionImagen ? `?v=${versionImagen}` : ""}`, url).href;
  const alt = `${n.nombre || "San Benito"}: productos del almacén sobre una bandeja de mármol`;
  return [
    `<title>${escapar(titulo)}</title>`,
    `<meta name="description" content="${escapar(descripcion)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:locale" content="es_AR">`,
    `<meta property="og:site_name" content="${escapar(n.nombre || "San Benito")}">`,
    `<meta property="og:title" content="${escapar(titulo)}">`,
    `<meta property="og:description" content="${escapar(descripcion)}">`,
    `<meta property="og:url" content="${escapar(url)}">`,
    `<meta property="og:image" content="${escapar(imagen)}">`,
    `<meta property="og:image:secure_url" content="${escapar(imagen)}">`,
    `<meta property="og:image:type" content="image/jpeg">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapar(alt)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapar(titulo)}">`,
    `<meta name="twitter:description" content="${escapar(descripcion)}">`,
    `<meta name="twitter:image" content="${escapar(imagen)}">`,
  ].join("\n");
}

/**
 * Página 404 de la tienda pública: dice que esa dirección no existe y da salidas claras (la
 * tienda, los productos y WhatsApp). Sin JavaScript, con los colores de la marca.
 */
export function documento404(tienda, url, versionImagen = "") {
  const n = tienda?.negocio ?? {};
  const nombre = escapar(n.nombre || "San Benito");
  const inicio = escapar(url);
  const wa = n.whatsapp ? `https://wa.me/${encodeURIComponent(n.whatsapp)}` : "";
  return `<!doctype html>
<html lang="es-AR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Página no encontrada — ${nombre}</title>
<meta name="robots" content="noindex">
${metaCompartir(tienda, url, versionImagen).split("\n").filter((l) => !/^<title>|name="description"/.test(l)).join("\n")}
<meta name="theme-color" content="#0f2238">
<link rel="icon" href="${inicio}favicon.ico">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600&family=Jost:wght@400;500&display=swap">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px 16px;background:#0f2238;color:#f7f3ea;font:16px/1.5 Jost,system-ui,sans-serif}
main{width:min(100%,560px);text-align:center}
.marca{font:600 28px/1 "Cormorant Garamond",Georgia,serif;letter-spacing:.02em;color:#e9d9a8}
.numero{margin:32px 0 8px;font:600 clamp(88px,22vw,160px)/1 "Cormorant Garamond",Georgia,serif;color:#c9a44c}
h1{margin:0;font:600 clamp(28px,6vw,40px)/1.1 "Cormorant Garamond",Georgia,serif;text-wrap:balance}
p{margin:16px auto 0;max-width:40ch;color:rgba(247,243,234,.75);text-wrap:pretty}
nav{margin-top:32px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
a.b{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:999px;text-decoration:none;font-weight:500;transition:background-color .15s}
.oro{background:#c9a44c;color:#1f1b16}.oro:hover{background:#d8b65e}
.linea{border:1px solid rgba(247,243,234,.3);color:#f7f3ea}.linea:hover{background:rgba(247,243,234,.08)}
a:focus-visible{outline:2px solid #e9d9a8;outline-offset:3px}
</style>
</head>
<body>
<main>
<div class="marca">${nombre}</div>
<div class="numero" aria-hidden="true">404</div>
<h1>Esta página no existe</h1>
<p>Puede que el enlace esté mal escrito o que la página ya no esté. La tienda sigue abierta: elegí por dónde seguir.</p>
<nav aria-label="Salidas">
<a class="b oro" href="${inicio}">Ir a la tienda</a>
<a class="b linea" href="${inicio}#productos">Ver productos</a>
${wa ? `<a class="b linea" href="${escapar(wa)}" rel="noopener">Escribinos por WhatsApp</a>` : ""}
</nav>
</main>
</body>
</html>
`;
}

const PAGOS = {
  efectivo: "Efectivo",
  usd: "Dólares",
  transferencia: "Transferencia",
  mercadopago: "Mercado Pago",
  debito: "Tarjeta de débito",
  credito: "Tarjeta de crédito",
};

/** Teléfono argentino en formato internacional (+54 …) para la ficha de Google. */
function telefonoInternacional(t) {
  const digitos = String(t ?? "").replace(/\D/g, "");
  if (!digitos) return "";
  return digitos.startsWith("54") ? `+${digitos}` : `+54${digitos.replace(/^0/, "")}`;
}

/**
 * La ficha del negocio para Google (schema.org): un almacén por sucursal, con su dirección, el
 * teléfono, WhatsApp y las formas de pago. Solo lo que está cargado en AGL; nada inventado.
 */
export function datosEstructurados(tienda, url) {
  const n = tienda?.negocio ?? {};
  const nombre = n.nombre || "San Benito";
  const telefono = telefonoInternacional(n.telefono);
  const pagos = (n.pagos ?? []).map((p) => PAGOS[p]).filter(Boolean);
  const redes = [n.instagram, n.facebook, n.tiktok].filter((r) => /^https?:\/\//.test(String(r ?? "")));
  const base = {
    "@type": "GroceryStore",
    name: nombre,
    url,
    image: new URL("miniatura.jpg", url).href,
    ...(n.eslogan ? { slogan: n.eslogan } : {}),
    ...(telefono ? { telephone: telefono } : {}),
    ...(n.email ? { email: n.email } : {}),
    ...(pagos.length ? { paymentAccepted: pagos.join(", ") } : {}),
    currenciesAccepted: (n.pagos ?? []).includes("usd") ? "ARS, USD" : "ARS",
    ...(redes.length ? { sameAs: redes } : {}),
  };
  if (n.whatsapp) {
    base.contactPoint = { "@type": "ContactPoint", contactType: "pedidos", url: `https://wa.me/${String(n.whatsapp).replace(/\D/g, "")}` };
  }
  const sucursales = (n.sucursales ?? []).filter((s) => s?.nombre || s?.direccion);
  const fichas = sucursales.length
    ? sucursales.map((s) => ({
        ...base,
        name: s.nombre ? `${nombre} — ${s.nombre}` : nombre,
        address: {
          "@type": "PostalAddress",
          ...(s.direccion ? { streetAddress: s.direccion } : {}),
          ...(s.nombre ? { addressLocality: s.nombre } : {}),
          ...(n.provincia ? { addressRegion: n.provincia } : {}),
          addressCountry: "AR",
        },
      }))
    : [base];
  return JSON.stringify({ "@context": "https://schema.org", "@graph": fichas });
}

/** Lo esencial del negocio para quien abre la página sin JavaScript (y para los buscadores). */
function sinJavascript(tienda) {
  const n = tienda?.negocio ?? {};
  const sucursales = (n.sucursales ?? [])
    .filter((s) => s?.nombre || s?.direccion)
    .map((s) => `<li>${escapar([s.nombre, s.direccion].filter(Boolean).join(": "))}</li>`)
    .join("");
  const wa = String(n.whatsapp ?? "").replace(/\D/g, "");
  return `<noscript><div style="max-width:640px;margin:0 auto;padding:24px 16px;font:16px/1.5 system-ui,sans-serif;color:#1f1b16">
<h1 style="margin:0 0 4px">${escapar(n.nombre || "San Benito")}</h1>
${n.eslogan ? `<p style="margin:0 0 12px">${escapar(n.eslogan)}</p>` : ""}
${sucursales ? `<ul>${sucursales}</ul>` : ""}
${n.horarios ? `<p>Horarios: ${escapar(n.horarios)}</p>` : ""}
${n.telefono ? `<p>Teléfono: ${escapar(n.telefono)}</p>` : ""}
${wa ? `<p><a href="https://wa.me/${wa}">Hacé tu pedido por WhatsApp</a></p>` : ""}
<p>Para ver los productos y armar el ticket, activá JavaScript en el navegador.</p>
</div></noscript>`;
}

