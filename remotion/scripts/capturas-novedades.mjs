// Capturas de las novedades de la tienda para el video: ficha de producto, «Seguir comprando»,
// cómo pagar (con dólares), el envío con el ticket nuevo y la sección «Tu opinión».
// Necesita el sitio corriendo con datos de prueba (no los reales) y una cotización cargada:
//   DATOS_DIR=<copia con cotizacionUsd> ADMIN_PASSWORD=<clave> npx next start -p 3105
// Uso: node scripts/capturas-novedades.mjs http://localhost:3105
// Guarda en src/sanbenito/zonas.json dónde está cada botón (px CSS de la captura de 390×664),
// para que los toques del video caigan justo encima.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";

const aca = path.dirname(fileURLToPath(import.meta.url));
const salida = path.join(aca, "..", "public", "sanbenito", "capturas");
const archivoZonas = path.join(aca, "..", "src", "sanbenito", "zonas.json");
mkdirSync(salida, { recursive: true });
const [base = "http://localhost:3105"] = process.argv.slice(2);
const espera = (p, ms) => p.waitForTimeout(ms);
const zonas = {};

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
await ctx.addInitScript(() => {
  try {
    if (!sessionStorage.getItem("preparado")) {
      localStorage.clear();
      localStorage.setItem("san-benito-tema", "claro");
      sessionStorage.setItem("preparado", "1");
    }
  } catch {}
});
// El WhatsApp de la opinión se abre en otra pestaña: no hace falta salir a internet
await ctx.route("https://wa.me/**", (r) => r.abort());
const p = await ctx.newPage();
const foto = (nombre) => p.screenshot({ path: path.join(salida, `${nombre}.jpg`), quality: 90 });
const centro = async (loc, nombre) => {
  const r = await loc.boundingBox();
  if (!r) throw new Error(`sin lugar para ${nombre}`);
  zonas[nombre] = { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
};

await p.goto(`${base}/?temporada=ninguna`, { waitUntil: "networkidle" });
await espera(p, 3500);

// 1. La tarjeta del producto en la góndola
const nombre = p.locator("#productos h3 button", { hasText: "Yerba mate Chamigo" }).first();
await nombre.evaluate((el) => {
  const t = el.closest("article").getBoundingClientRect();
  window.scrollTo(0, t.top + window.scrollY - 90);
});
await espera(p, 3000);
await foto("tel-tarjeta");
await centro(nombre, "nombreProducto");

// 2. La ficha: arriba (foto grande) y más abajo (precio, promos y cantidad)
await nombre.click();
await espera(p, 1600);
await foto("tel-ficha");
const desliza = p.locator("[role=dialog] [data-lenis-prevent]");
await desliza.evaluate((el) => {
  const precio = el.querySelector("#ficha-nombre").getBoundingClientRect();
  el.scrollBy(0, precio.top - el.getBoundingClientRect().top - 12);
});
await espera(p, 700);
await foto("tel-ficha-precio");
const mas = p.getByRole("button", { name: "Una unidad más" });
const agregarFicha = p.getByRole("button", { name: /Agregar al ticket/ });
await centro(mas, "mas");
await centro(agregarFicha, "agregarFicha");
await mas.click();
await espera(p, 250);
await mas.click();
await espera(p, 500);
await foto("tel-ficha-3");
await agregarFicha.click();
await espera(p, 1400);
await foto("tel-ficha-ok");
await p.keyboard.press("Escape");
await espera(p, 900);

// Un par de productos más, para que el ticket tenga varias líneas
const buscador = p.locator('input[type="search"]').first();
for (const [n, busqueda] of [["Yerba mate Mateando", "mateando"], ["Aceite de girasol Cocinero", "cocinero"]]) {
  await buscador.scrollIntoViewIfNeeded();
  await buscador.fill(busqueda);
  await espera(p, 700);
  await p.keyboard.press("Escape");
  const boton = p.getByRole("button", { name: new RegExp(`^Agregar ${n}`) }).first();
  await boton.scrollIntoViewIfNeeded();
  await boton.click();
  await espera(p, 600);
}
await buscador.fill("");
await espera(p, 500);

// 3. El ticket entero: al final, «Seguir comprando»
await p.getByRole("button", { name: /^Abrir ticket/ }).click();
await espera(p, 3000);
const papel = p.locator("[role=dialog] .overflow-y-auto").first();
await papel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
await espera(p, 800);
await foto("tel-ticket-abajo");
const seguir = p.getByRole("button", { name: "Seguir comprando" });
await centro(seguir, "seguir");
await seguir.click();
await espera(p, 2600);
await foto("tel-volver");
await centro(p.getByRole("button", { name: /^Abrir ticket/ }), "botonTicket");

// 4. Con los datos guardados: cómo pagar y enviar
await p.evaluate(() =>
  localStorage.setItem(
    "san-benito-cliente",
    JSON.stringify({ nombre: "Ana", apellido: "Pérez", dni: "30123456", telefono: "263 4123456", domicilio: "Belgrano 450", localidad: "Las Catitas" }),
  ),
);
await p.reload({ waitUntil: "networkidle" });
await espera(p, 2500);
await p.getByRole("button", { name: /^Abrir ticket/ }).click();
await espera(p, 3200);
await foto("tel-pagos");
const usd = p.getByRole("radio", { name: "Dólares (USD)" });
const enviar = p.getByRole("button", { name: "Enviar pedido al negocio" });
await centro(usd, "usd");
await centro(enviar, "enviar");
await usd.click();
await espera(p, 700);
await foto("tel-pagos-usd");
await enviar.click();
await espera(p, 2800);
await foto("tel-enviado");
await p.getByRole("button", { name: "Cerrar ticket" }).click();
await espera(p, 1000);

// 5. «Tu opinión»: estrellas, lo mejor y lo que hay que mejorar (sin el aviso del pedido encima)
await p.evaluate(() => localStorage.removeItem("san-benito-ultimo-pedido"));
await p.reload({ waitUntil: "networkidle" });
await espera(p, 2500);
const seccion = p.locator("#opinion");
await seccion.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
await espera(p, 1500);
await foto("tel-opinion");
const cinco = p.getByRole("radio", { name: /^5 estrellas/ });
await centro(cinco, "estrella5");
await cinco.click();
await espera(p, 900);
await p.getByRole("radio", { name: "Las Catitas" }).click();
await espera(p, 500);
await foto("tel-opinion-5");
const chips = p.locator("#opinion [role=group]").first();
await chips.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 110));
await espera(p, 600);
for (const c of ["La atención", "Los precios", "La variedad"]) {
  await p.locator("#opinion [role=group]").first().getByRole("button", { name: c }).click();
  await espera(p, 200);
}
await p.locator("#opinion [role=group]").nth(1).getByRole("button", { name: "Los horarios" }).click();
await espera(p, 600);
await foto("tel-opinion-chips");
await centro(p.locator("#opinion [role=group]").first().getByRole("button", { name: "La atención" }), "chipAtencion");
await p.locator("#opinion textarea").first().fill("¡Muy buena atención y los mejores precios del pueblo!");
await p.locator("#opinion input:not([name])").first().fill("Ana");
await p.locator("#opinion button[type=submit]").click();
await espera(p, 1800);
await seccion.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70));
await espera(p, 1200);
await foto("tel-opinion-gracias");

await b.close();
writeFileSync(archivoZonas, JSON.stringify(zonas, null, 2) + "\n");
console.log("Capturas listas en", salida);
console.log("zonas", JSON.stringify(zonas));
