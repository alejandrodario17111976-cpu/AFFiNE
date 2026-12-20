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
import { cuerpoPagina, documento404, documentoPublico } from "./pagina.mjs";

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
  writeFileSync(
    join(dist, ".htaccess"),
    [
      "# Tienda pública San Benito en Hostinger (lo arma vista-previa/construir.mjs: no editar acá)",
      "ErrorDocument 404 /404.html",
      "Options -Indexes",
      "<IfModule mod_rewrite.c>",
      "RewriteEngine On",
      "# «Tu opinión»: guarda y resume las opiniones",
      "RewriteRule ^api/opiniones/?$ api/opiniones.php [L,QSA]",
      "# La función de Netlify no corre acá: que no se pueda bajar",
      "RewriteRule ^netlify/ - [R=404,L]",
      "</IfModule>",
      "",
    ].join("\n"),
  );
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
} else {
  writeFileSync(join(dist, "index.html"), cuerpoPagina(tienda));
}
console.log("Vista previa lista en", dist, huella ? "(AGL con PIN)" : "(AGL sin PIN)");
