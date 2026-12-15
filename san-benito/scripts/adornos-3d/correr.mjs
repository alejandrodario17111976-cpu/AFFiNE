// Renderiza todos los adornos (ver adornos.ts) con Chromium sin pantalla y guarda los PNG.
// Uso: node scripts/adornos-3d/correr.mjs <carpeta con index.html, adornos.js y estudio.hdr>
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { mkdirSync, readFile, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const carpeta = process.argv[2];
const ADORNOS = [
  ["estrella-oro", "estrella", ["#e2b347"]],
  ["estrella-plata", "estrella", ["#cfd6de"]],
  ["corazon-rojo", "corazon", ["#c0182e"]],
  ["corazon-rosa", "corazon", ["#e0567f"]],
  ["corazon-caramelo", "corazon", ["#a2581d", 0.35]],
  ["escarapela", "escarapela", []],
  ["huevo-amarillo", "huevo", ["#F2C14E", "#d4553a"]],
  ["huevo-celeste", "huevo", ["#9BC1BC", "#2f6f8f"]],
  ["huevo-rosa", "huevo", ["#F4D6E3", "#8e4a8a"]],
  ["calabaza", "calabaza", []],
  ["globo-rojo", "globo", ["#d62839"]],
  ["globo-verde", "globo", ["#14897b"]],
  ["globo-naranja", "globo", ["#f07a1a"]],
  ["globo-azul", "globo", ["#2c6cb0"]],
  ["globo-amarillo", "globo", ["#f2bb05"]],
  ["sol", "sol", []],
  ["racimo-tinto", "racimo", ["#3b1030"]],
  ["racimo-blanco", "racimo", ["#a3bd4f"]],
  ["mate", "mate", []],
];

const tipos = { ".js": "text/javascript", ".html": "text/html" };
const servidor = createServer((q, r) => {
  const archivo = path.join(carpeta, decodeURIComponent(q.url.split("?")[0]));
  readFile(archivo, (e, d) => {
    if (e) {
      r.statusCode = 404;
      return r.end();
    }
    r.setHeader("Content-Type", tipos[path.extname(archivo)] ?? "application/octet-stream");
    r.end(d);
  });
}).listen(3312);

const navegador = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const pagina = await navegador.newPage({ viewport: { width: 700, height: 700 } });
await pagina.goto("http://localhost:3312/index.html");
mkdirSync(path.join(carpeta, "salida"), { recursive: true });
for (const [salida, nombre, args] of ADORNOS) {
  const datos = await pagina.evaluate(([n, a]) => window.renderizar(n, a), [nombre, args]);
  writeFileSync(path.join(carpeta, "salida", `${salida}.png`), Buffer.from(datos.split(",")[1], "base64"));
  console.log(salida);
}
await navegador.close();
servidor.close();
