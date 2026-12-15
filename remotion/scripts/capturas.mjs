// Capturas del sitio para el video (con el diseño actual). Necesita el sitio corriendo con datos de
// prueba (no los reales): DATOS_DIR=<copia> ADMIN_PASSWORD=<clave> npx next start -p 3105
// Uso: node scripts/capturas.mjs http://localhost:3105 <clave-admin> <foto-de-producto.jpg>
// Los nombres y datos de cliente que aparecen son de ejemplo.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

const aca = path.dirname(fileURLToPath(import.meta.url));
const salida = path.join(aca, "..", "public", "sanbenito", "capturas");
mkdirSync(salida, { recursive: true });
// foto: una foto de producto sobre fondo blanco (para mostrar el recorte automático de AGL)
const [base = "http://localhost:3105", clave = "", foto = ""] = process.argv.slice(2);
const args = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const espera = (p, ms) => p.waitForTimeout(ms);

async function telefono(b) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("san-benito-tema", "claro");
    } catch {}
  });
  const p = await ctx.newPage();
  await p.goto(`${base}/?temporada=ninguna`, { waitUntil: "networkidle" });
  await espera(p, 3500);
  await p.screenshot({ path: path.join(salida, "tel-portada.jpg"), quality: 90 });

  // Buscar "yer": aparece la lista de sugerencias con las letras en rojo
  await p.evaluate(() => document.getElementById("productos").scrollIntoView());
  await espera(p, 800);
  const buscador = p.locator('input[type="search"]').first();
  await buscador.click();
  await buscador.pressSequentially("yer", { delay: 140 });
  await espera(p, 600);
  await p.evaluate(() => {
    const el = document.querySelector('input[type="search"]');
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 140);
  });
  await espera(p, 2500);
  await p.screenshot({ path: path.join(salida, "tel-buscar.jpg"), quality: 90 });
  // la lista de sugerencias tapa las tarjetas: se cierra antes de tocar "Agregar"
  await p.keyboard.press("Escape");

  // Agregar al ticket
  const agregar = async (nombre, veces = 1) => {
    for (let i = 0; i < veces; i++) {
      const b = p.getByRole("button", { name: new RegExp(`^Agregar (una unidad de )?${nombre}`, "i") }).first();
      await b.scrollIntoViewIfNeeded();
      await b.click();
      await espera(p, 500);
    }
  };
  await agregar("Yerba mate Chamigo", 2);
  await agregar("Yerba mate Mateando");
  await buscador.fill("aceite");
  await espera(p, 800);
  await p.keyboard.press("Escape");
  await agregar("Aceite de girasol Cocinero");
  await buscador.fill("");
  await espera(p, 400);

  // Ticket
  await p.getByRole("button", { name: /Abrir ticket/ }).click();
  await espera(p, 2200);
  await p.screenshot({ path: path.join(salida, "tel-ticket.jpg"), quality: 90 });

  // Registro con domicilio (datos de ejemplo)
  await p.getByRole("button", { name: "Continuar con mis datos" }).click();
  await espera(p, 900);
  const campos = [
    ["Nombre", "Ana"],
    ["Apellido", "Pérez"],
    ["DNI", "30123456"],
    ["Celular (WhatsApp)", "263 4123456"],
    ["Domicilio", "Belgrano 450"],
    ["Localidad o barrio", "Las Catitas"],
  ];
  for (const [etiqueta, valor] of campos) await p.getByLabel(etiqueta, { exact: true }).fill(valor);
  await espera(p, 500);
  await p.screenshot({ path: path.join(salida, "tel-registro.jpg"), quality: 90 });
  await p.getByRole("button", { name: "Listo, volver al ticket" }).click();
  await espera(p, 1200);

  // Enviar
  await p.getByRole("button", { name: "Enviar pedido al negocio" }).click();
  await espera(p, 2500);
  await p.screenshot({ path: path.join(salida, "tel-enviado.jpg"), quality: 90 });

  // El negocio lo marca listo desde AGL
  const admCtx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const adm = await admCtx.newPage();
  await adm.goto(`${base}/admin`, { waitUntil: "networkidle" });
  await adm.fill('input[type="password"]', clave);
  await adm.keyboard.press("Enter");
  await espera(adm, 2500);
  // AGL · Pedidos: el pedido recién llegado, como ticket con todos los datos del cliente
  // (se baja un poco para que entren los datos del cliente y el botón «¡Pedido Listo!»)
  await adm.evaluate(() => window.scrollBy(0, 240));
  await espera(adm, 800);
  await adm.screenshot({ path: path.join(salida, "pc-agl-pedido.jpg"), quality: 90 });
  const caja = async (loc) => {
    const r = await loc.first().boundingBox();
    return r && { x: (r.x + r.width / 2) / 1440, y: (r.y + r.height / 2) / 900, w: r.width / 1440, h: r.height / 900 };
  };
  const zonas = {
    datos: await caja(adm.getByText("Datos del cliente")),
    domicilio: await caja(adm.getByText("Domicilio", { exact: true })),
    total: await caja(adm.getByText("Total", { exact: true })),
    listo: await caja(adm.getByText("¡Pedido Listo!")),
  };
  console.log("zonas AGL pedido", JSON.stringify(zonas));
  const listo = adm.getByText("¡Pedido Listo!").first();
  await adm.context().route("https://wa.me/**", (r) => r.abort());
  await listo.click({ modifiers: [] }).catch(() => {});
  await espera(adm, 1500);
  await admCtx.close();

  // El cliente ve el aviso (la página consulta cada 20 s)
  await p.getByRole("button", { name: "Cerrar ticket" }).click();
  await espera(p, 800);
  await p.evaluate(() => window.scrollTo(0, 0));
  await espera(p, 23000);
  await p.screenshot({ path: path.join(salida, "tel-listo.jpg"), quality: 90 });
  await ctx.close();
}

async function computadora(b) {
  const tomas = [
    ["pc-claro", "claro", "ninguna"],
    ["pc-oscuro", "oscuro", "ninguna"],
    ["pc-navidad", "claro", "navidad"],
    ["pc-patria", "claro", "patria-mayo"],
    ["pc-halloween", "oscuro", "halloween"],
  ];
  for (const [nombre, tema, temporada] of tomas) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem("san-benito-tema", t);
      } catch {}
    }, tema);
    const p = await ctx.newPage();
    await p.goto(`${base}/?temporada=${temporada}`, { waitUntil: "networkidle" });
    await espera(p, 5000);
    await p.screenshot({ path: path.join(salida, `${nombre}.jpg`), quality: 90 });
    if (nombre === "pc-claro" || nombre === "pc-oscuro") {
      await p.evaluate(() => {
        const el = document.getElementById("productos");
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY + 260);
      });
      await espera(p, 2500);
      await p.screenshot({ path: path.join(salida, `${nombre}-gondola.jpg`), quality: 90 });
    }
    await ctx.close();
  }

  // AGL: precios y foto nueva con su vista 3D
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  await p.goto(`${base}/admin`, { waitUntil: "networkidle" });
  await p.fill('input[type="password"]', clave);
  await p.keyboard.press("Enter");
  await espera(p, 1800);
  await p.screenshot({ path: path.join(salida, "pc-agl-pedidos.jpg"), quality: 90 });
  await p.getByRole("button", { name: "Productos y precios" }).click();
  await espera(p, 1500);
  await p.screenshot({ path: path.join(salida, "pc-agl-precios.jpg"), quality: 90 });
  const entrada = p.locator("label", { hasText: "Agregar productos desde fotos" }).locator("input[type=file]");
  await entrada.setInputFiles(foto);
  await p.waitForSelector("text=Así se va a ver en la tienda", { timeout: 60000 });
  await espera(p, 5000);
  await p.evaluate(() => {
    const el = [...document.querySelectorAll("p")].find((x) => x.textContent?.startsWith("Así se va a ver"));
    el?.parentElement?.scrollIntoView({ block: "center" });
    window.scrollBy(0, -120);
  });
  await espera(p, 2500);
  await p.screenshot({ path: path.join(salida, "pc-agl-foto.jpg"), quality: 90 });
  await ctx.close();
}

const b = await chromium.launch({ args });
try {
  if (!process.env.SOLO_TELEFONO) await computadora(b);
  await telefono(b);
} finally {
  await b.close();
}
console.log("Capturas listas en", salida);
