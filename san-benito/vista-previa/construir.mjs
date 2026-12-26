// Arma la página de la tienda para publicar en claude.ai, en vista-previa/dist.
// Uso: CLAVE_AGL=<pin> npm run vista-previa
//  - CLAVE_AGL: el PIN de AGL. En el código solo queda su huella (PBKDF2); se guarda en
//    vista-previa/.clave-agl (fuera del repositorio) para los armados siguientes.
//  - DATOS_TIENDA: otro tienda.json (por ejemplo, el que se editó desde la página publicada).
import { execFileSync } from "node:child_process";
import { createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
import { documento404, documentoCompleto, documentoPublico } from "./pagina.mjs";

const aca = dirname(fileURLToPath(import.meta.url));
const raiz = join(aca, "..");
const dist = join(aca, "dist");
// Huella del PIN de AGL
const archivoClave = join(aca, ".clave-agl");
let huella = "";
if (process.env.CLAVE_AGL) {
  const sal = randomBytes(16);
  const iteraciones = 210000;
  const hash = pbkdf2Sync(process.env.CLAVE_AGL.trim(), sal, iteraciones, 32, "sha256");
  huella = `pbkdf2$${iteraciones}$${sal.toString("hex")}$${hash.toString("hex")}`;
  writeFileSync(archivoClave, huella);
} else if (existsSync(archivoClave)) {
  huella = readFileSync(archivoClave, "utf8").trim();
} else {
  console.warn("Sin CLAVE_AGL: AGL no va a pedir PIN (igual, solo la cuenta dueña puede guardar).");
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

// Estilos (Tailwind) con rutas relativas a las texturas
execFileSync(join(raiz, "node_modules/.bin/tailwindcss"), ["-i", "src/app/globals.css", "-o", join(dist, "estilos.css"), "--minify"], {
  cwd: raiz,
  stdio: "inherit",
});
const css = readFileSync(join(dist, "estilos.css"), "utf8").replaceAll('url("/texturas/', 'url("texturas/').replaceAll("url(/texturas/", "url(texturas/");
writeFileSync(join(dist, "estilos.css"), css);

await build({
  entryPoints: [join(aca, "entrada.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  jsx: "automatic",
  outfile: join(dist, "tienda.js"),
  alias: { "next/link": join(aca, "enlace.tsx") },
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.NEXT_PUBLIC_BASE_MEDIOS": '"medios"',
    "process.env.NEXT_PUBLIC_BASE_SONIDOS": '"sonidos"',
    "process.env.NEXT_PUBLIC_BASE_CAPTURAS": '"capturas"',
    "process.env.NEXT_PUBLIC_BASE_ADORNOS": '"adornos"',
    "process.env.NEXT_PUBLIC_BASE_TEXTURAS": '"texturas"',
    "process.env.NEXT_PUBLIC_BASE_NAVIDAD": '"navidad"',
    "process.env.CLAVE_AGL_HASH": JSON.stringify(huella),
    "process.env.ENLACE_AGL": JSON.stringify(process.env.ENLACE_AGL ?? ""),
    // En la tienda pública (Hostinger) cada pedido que sale por WhatsApp también se guarda en
    // api/pedidos.php, para que aparezca en AGL
    "process.env.PEDIDOS_WEB": JSON.stringify(process.env.SITIO_PUBLICO_URL ? "1" : ""),
  },
  logLevel: "warning",
  tsconfig: join(raiz, "tsconfig.json"),
});

// Fotos, afiches, texturas y sonidos
cpSync(join(raiz, "data/imagenes"), join(dist, "medios/imagenes"), { recursive: true });
cpSync(join(raiz, "data/afiches"), join(dist, "medios/afiches"), { recursive: true });
cpSync(join(raiz, "public/texturas"), join(dist, "texturas"), { recursive: true });
cpSync(join(raiz, "public/sonidos"), join(dist, "sonidos"), { recursive: true });
cpSync(join(raiz, "public/capturas"), join(dist, "capturas"), { recursive: true });
cpSync(join(raiz, "public/adornos"), join(dist, "adornos"), { recursive: true });
// Promos de Navidad: videos de los combos que se arman y sus cuadros de inicio y fin
if (existsSync(join(raiz, "public/navidad"))) cpSync(join(raiz, "public/navidad"), join(dist, "navidad"), { recursive: true });
// Imagen de la tarjeta de la página (galería y vista previa del enlace)
if (existsSync(join(aca, "miniatura.jpg"))) cpSync(join(aca, "miniatura.jpg"), join(dist, "miniatura.jpg"));

// La página, con los datos de la tienda adentro (AGL los cambia publicando una versión nueva)
const tienda = JSON.parse(readFileSync(process.env.DATOS_TIENDA || join(raiz, "data/tienda.json"), "utf8"));
if (process.env.SITIO_PUBLICO_URL) {
  // Tienda pública (Hostinger; también sirve para Netlify y GitHub Pages): documento completo e ícono.
  // tienda.js y estilos.css van con ?v=<huella>: el hosting los guarda 7 días en cada navegador, y así
  // cada versión nueva se baja sola en vez de mezclarse con la anterior.
  const version = createHash("sha256")
    .update(readFileSync(join(dist, "tienda.js")))
    .update(readFileSync(join(dist, "estilos.css")))
    .digest("hex")
    .slice(0, 10);
  // La imagen para compartir también lleva su huella: si cambia, WhatsApp y Facebook la bajan de nuevo
  const versionImagen = existsSync(join(aca, "miniatura.jpg")) ? createHash("sha256").update(readFileSync(join(aca, "miniatura.jpg"))).digest("hex").slice(0, 8) : "";
  writeFileSync(join(dist, "index.html"), documentoPublico(tienda, process.env.SITIO_PUBLICO_URL, version, versionImagen));
  writeFileSync(join(dist, ".nojekyll"), "");
  // Página para direcciones que no existen, con salidas a la tienda (GitHub Pages y Netlify la usan solas;
  // Hostinger, por el .htaccess)
  writeFileSync(join(dist, "404.html"), documento404(tienda, process.env.SITIO_PUBLICO_URL, versionImagen));
  // Hostinger: «Tu opinión» en PHP (api/opiniones.php, con las mismas opciones que el formulario) y el
  // .htaccess que la conecta, usa nuestra página 404 y no deja listar carpetas
  await build({
    entryPoints: [join(raiz, "src/lib/opiniones.ts")],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: join(dist, "opciones-opiniones.mjs"),
    logLevel: "warning",
  });
  const { A_MEJORAR, LO_MEJOR } = await import(pathToFileURL(join(dist, "opciones-opiniones.mjs")).href);
  rmSync(join(dist, "opciones-opiniones.mjs"), { force: true });
  const listaPhp = (l) => `[${l.map((s) => `'${s.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`).join(", ")}]`;
  mkdirSync(join(dist, "api"), { recursive: true });
  writeFileSync(
    join(dist, "api/opiniones.php"),
    readFileSync(join(aca, "funciones/opiniones.php"), "utf8").replace("__LO_MEJOR__", listaPhp(LO_MEJOR)).replace("__A_MEJORAR__", listaPhp(A_MEJORAR)),
  );
  // Pedidos (api/pedidos.php): guarda los que salen por WhatsApp y atiende el conector de AGL. Lleva
  // adentro el catálogo con los mismos precios que la página (para calcular el total acá, nunca con
  // lo que manda el navegador) y la huella de la llave del conector (la llave no está en el repositorio).
  await build({
    entryPoints: [join(raiz, "src/lib/validar.ts")],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile: join(dist, "validar.mjs"),
    logLevel: "warning",
    tsconfig: join(raiz, "tsconfig.json"),
  });
  const { normalizarTienda } = await import(pathToFileURL(join(dist, "validar.mjs")).href);
  rmSync(join(dist, "validar.mjs"), { force: true });
  const limpia = normalizarTienda(tienda);
  const catalogo = {};
  for (const p of limpia.productos) {
    if (!p.disponible || !p.visible) continue;
    catalogo[p.id] = {
      nombre: p.nombre,
      presentacion: p.presentacion ?? "",
      precio: p.precio,
      promos: (p.promos ?? []).map((x) => [x.cantidad, x.precio]),
      colores: (p.colores ?? []).map((c) => c.nombre),
    };
  }
  const negocio = limpia.negocio;
  const datosPedidos = {
    productos: catalogo,
    negocio: {
      sucursales: negocio.sucursales.filter((s) => s.nombre).map((s) => s.nombre),
      pagos: negocio.pagos ?? [],
      envioDomicilio: negocio.envioDomicilio === true,
      costoEnvio: negocio.costoEnvio || 0,
      cotizacionUsd: negocio.cotizacionUsd || 0,
    },
  };
  const archivoHuellaMcp = join(aca, "funciones/mcp-huella.txt");
  const huellaMcp = existsSync(archivoHuellaMcp) ? readFileSync(archivoHuellaMcp, "utf8").trim() : "";
  if (!/^[0-9a-f]{64}$/.test(huellaMcp)) console.warn("Sin funciones/mcp-huella.txt: el conector de AGL queda apagado.");
  writeFileSync(
    join(dist, "api/pedidos.php"),
    readFileSync(join(aca, "funciones/pedidos.php"), "utf8")
      .replace("__HUELLA_MCP__", /^[0-9a-f]{64}$/.test(huellaMcp) ? huellaMcp : "")
      .replace("__DATOS_TIENDA__", Buffer.from(JSON.stringify(datosPedidos)).toString("base64")),
  );
  writeFileSync(
    join(dist, ".htaccess"),
    [
      "# Tienda pública San Benito en Hostinger (lo arma vista-previa/construir.mjs: no editar acá)",
      "ErrorDocument 404 /404.html",
      "Options -Indexes",
      "AddType application/manifest+json .webmanifest",
      "<IfModule mod_rewrite.c>",
      "RewriteEngine On",
      "# «Tu opinión»: guarda y resume las opiniones",
      "RewriteRule ^api/opiniones/?$ api/opiniones.php [L,QSA]",
      "# Pedidos: los guarda la página; el conector de AGL los lee con su llave",
      "RewriteRule ^api/pedidos/?$ api/pedidos.php [L]",
      "RewriteRule ^api/mcp/([A-Za-z0-9_-]{32,100})/?$ api/pedidos.php?mcp=$1 [L]",
      "# La función de Netlify no corre acá: que no se pueda bajar",
      "RewriteRule ^netlify/ - [R=404,L]",
      "</IfModule>",
      "",
    ].join("\n"),
  );
  // Para Google: qué puede recorrer y la lista de páginas
  const base = process.env.SITIO_PUBLICO_URL.replace(/\/?$/, "/");
  writeFileSync(join(dist, "robots.txt"), ["User-agent: *", "Allow: /", "Disallow: /api/", "", `Sitemap: ${base}sitemap.xml`, ""].join("\n"));
  writeFileSync(
    join(dist, "sitemap.xml"),
    [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      `  <url><loc>${base}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      "</urlset>",
      "",
    ].join("\n"),
  );
  // Verificación de Google Search Console: un código por renglón (cada cuenta de Google tiene el suyo
  // y pueden convivir). Puede ser el archivo que baja el dueño (googleXXXX.html) o el código de la
  // etiqueta <meta name="google-site-verification">.
  const archivoGoogle = join(aca, "google-verificacion.txt");
  const codigosGoogle = existsSync(archivoGoogle) ? readFileSync(archivoGoogle, "utf8").split(/\s+/).filter(Boolean) : [];
  const etiquetasGoogle = [];
  for (const g of codigosGoogle) {
    if (/^google[0-9a-f]{8,32}\.html$/.test(g)) writeFileSync(join(dist, g), `google-site-verification: ${g}`);
    else if (/^[A-Za-z0-9_-]{20,80}$/.test(g)) etiquetasGoogle.push(`<meta name="google-site-verification" content="${g}">`);
  }
  if (etiquetasGoogle.length) {
    const pagina = readFileSync(join(dist, "index.html"), "utf8");
    writeFileSync(join(dist, "index.html"), pagina.replace('<meta charset="utf-8">', ['<meta charset="utf-8">', ...etiquetasGoogle].join("\n")));
  }
  // Función de Netlify que guarda las opiniones y arma el resumen del gráfico (con todo adentro:
  // Netlify no tiene que instalar nada)
  await build({
    entryPoints: [join(aca, "funciones/opiniones.ts")],
    bundle: true,
    minify: true,
    format: "esm",
    platform: "node",
    target: "node20",
    outfile: join(dist, "netlify/functions/opiniones.mjs"),
    logLevel: "warning",
    tsconfig: join(raiz, "tsconfig.json"),
  });
  cpSync(join(raiz, "src/app/favicon.ico"), join(dist, "favicon.ico"));
  // Iconos de la página (pestaña, pantalla de inicio del celu, Google): diseño en iconos/diseno-icono.html
  const iconos = ["favicon-96.png", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];
  for (const f of iconos) cpSync(join(aca, "iconos", f), join(dist, f));
  // Los iconos llevan ?v=<huella>: el hosting los guarda 7 días en cada navegador, y así el que tenía
  // el icono viejo baja el nuevo enseguida
  const huellaIconos = createHash("sha256");
  for (const f of ["favicon.ico", ...iconos]) huellaIconos.update(readFileSync(join(dist, f)));
  const vi = huellaIconos.digest("hex").slice(0, 8);
  for (const pagina of ["index.html", "404.html"]) {
    const html = readFileSync(join(dist, pagina), "utf8").replace(
      /(href="[^"]*?)(favicon\.ico|favicon-96\.png|apple-touch-icon\.png|manifest\.webmanifest)"/g,
      `$1$2?v=${vi}"`,
    );
    writeFileSync(join(dist, pagina), html);
  }
  writeFileSync(
    join(dist, "manifest.webmanifest"),
    JSON.stringify(
      {
        name: tienda?.negocio?.nombre || "San Benito",
        short_name: tienda?.negocio?.nombre || "San Benito",
        lang: "es-AR",
        start_url: "/",
        display: "standalone",
        background_color: "#0f2238",
        theme_color: "#0f2238",
        icons: [
          { src: `icon-192.png?v=${vi}`, sizes: "192x192", type: "image/png", purpose: "any" },
          { src: `icon-512.png?v=${vi}`, sizes: "512x512", type: "image/png", purpose: "any" },
          { src: `icon-maskable-512.png?v=${vi}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      null,
      2,
    ),
  );
} else {
  // El documento completo (con <!doctype html>), igual al que publica AGL cuando se guarda
  writeFileSync(join(dist, "index.html"), documentoCompleto(tienda));
}
console.log("Vista previa lista en", dist, huella ? "(AGL con PIN)" : "(AGL sin PIN)");
