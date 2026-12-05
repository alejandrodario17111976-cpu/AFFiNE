// Capturas de la vitrina de bebidas para el video, en modo oscuro (la luz de escenario de arriba):
// la curva de bebidas en tres pasos (se va deslizando) y el detalle de la bebida tocada, en
// computadora (para el horizontal) y en celular (para el vertical).
// Uso: node scripts/capturas-bebidas.mjs http://localhost:8765/index.html
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";

const aca = path.dirname(fileURLToPath(import.meta.url));
const salida = path.join(aca, "..", "public", "sanbenito", "capturas");
const [pagina = "http://localhost:8765/index.html"] = process.argv.slice(2);

const b = await chromium.launch();
for (const [nombre, vp, dpr] of [["pc", { width: 1600, height: 900 }, 1.2], ["tel", { width: 432, height: 768 }, 2.5]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dpr });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("san-benito-tema", "oscuro");
    } catch {}
  });
  const p = await ctx.newPage();
  await p.goto(`${pagina}?temporada=ninguna`, { waitUntil: "load" });
  await p.addStyleTag({ content: "header.fixed, .fixed.top-0 { visibility: hidden !important; }" });
  await p.waitForTimeout(2500);
  const alInicio = () =>
    p.evaluate(() => {
      const el = document.getElementById("bebidas");
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
    });
  await alInicio();
  await p.waitForTimeout(5000);
  const sec = p.locator("#bebidas");
  for (let i = 1; i <= 3; i++) {
    if (i > 1) {
      await sec.getByRole("button", { name: "Siguiente", exact: true }).click();
      await p.mouse.move(0, 0);
      await p.waitForTimeout(2600);
    }
    await p.screenshot({ path: path.join(salida, `bebidas-${nombre}-arco-${i}.jpg`), quality: 88 });
  }
  await sec.getByRole("button", { name: /^Ver / }).click();
  await p.mouse.move(0, 0);
  await p.waitForTimeout(3500);
  // El detalle, con el botón de volver justo arriba
  await p.evaluate(() => {
    const el = document.getElementById("bebidas");
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + (innerWidth < 600 ? 0 : 10));
  });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: path.join(salida, `bebidas-${nombre}-detalle.jpg`), quality: 88 });
  console.log(nombre, "listo");
  await ctx.close();
}
await b.close();
