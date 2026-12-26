// Capturas de la sección «Frutas y verduras» para el video: la sección entera (sin la barra de arriba
// del sitio), con cuatro productos distintos al centro, en computadora (para el horizontal) y en
// celular (para el vertical). Uso: node scripts/capturas-verduras.mjs http://localhost:3200
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";

const aca = path.dirname(fileURLToPath(import.meta.url));
const salida = path.join(aca, "..", "public", "sanbenito", "capturas");
const [base = "http://localhost:3200"] = process.argv.slice(2);
const PRODUCTOS = ["Sandía", "Tomate perita", "Cebolla", "Palta Hass"];

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const [nombre, vp, dpr] of [["pc", { width: 1600, height: 900 }, 1.2], ["tel", { width: 432, height: 768 }, 2.5]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, reducedMotion: "reduce" });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("san-benito-tema", "claro");
    } catch {}
  });
  const p = await ctx.newPage();
  // Un día cualquiera de la semana: el cartel dice «Llegan todos los jueves»
  await p.goto(`${base}/?temporada=ninguna&dia=lunes`, { waitUntil: "networkidle" });
  await p.addStyleTag({ content: "header.fixed, .fixed.top-0 { visibility: hidden !important; }" });
  await p.waitForTimeout(2000);
  const sec = p.locator("#especial-del-dia");
  for (const [i, prod] of PRODUCTOS.entries()) {
    await sec.getByRole("button", { name: new RegExp(`^${prod}, `) }).click();
    await p.mouse.move(0, 0);
    await p.waitForTimeout(1600);
    await sec.screenshot({ path: path.join(salida, `verduras-${nombre}-${i + 1}.jpg`), quality: 88, animations: "disabled" });
  }
  const r = await sec.boundingBox();
  console.log(nombre, "sección", Math.round(r.width), "x", Math.round(r.height));
  await ctx.close();
}
await b.close();
