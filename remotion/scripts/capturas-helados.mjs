// Toma de la sección de helados para el video, cuadro por cuadro (30 por segundo, sin saltos): la página
// corre con un reloj falso (Playwright clock) que avanza exactamente 1/30 s entre captura y captura.
// Guion de la toma, en los cuadros de linea.json (momentos de la escena «helados»):
//   la bandeja gira sola cuando la voz dice «helados», el dedo (o el mouse) la arrastra cuando dice
//   «girá», queda el balde nuevo con sus sabores en grande, y un toque en AGREGAR cuando dice «sumalo».
// Salida: public/sanbenito/capturas/helados-{pc,tel}.mp4 y src/sanbenito/helados-puntero.json (dónde
// está el dedo en cada cuadro, para dibujarlo encima en el video).
// Uso: node scripts/capturas-helados.mjs http://localhost:8765/index.html
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const aca = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aca, "..");
const L = JSON.parse(fs.readFileSync(path.join(raiz, "src/sanbenito/linea.json"), "utf8"));
const m = L.momentos.helados;
const total = L.escenas.helados.dur + L.solape;
const [pagina = "http://localhost:8765/index.html"] = process.argv.slice(2);
const PASO = 1000 / 30;

// En cada formato: tamaño de la ventana, densidad, si es táctil y cuántos cuadros correr antes de
// empezar para que el giro solo caiga cuando la voz dice «helados» (en el celu el giro es más lento)
const FORMATOS = [
  { nombre: "pc", vp: { width: 1600, height: 900 }, dpr: 1.2, tactil: false, antes: 4 },
  { nombre: "tel", vp: { width: 432, height: 768 }, dpr: 2.5, tactil: true, antes: 42 },
];

const b = await chromium.launch();
const punteros = {};
for (const fmt of FORMATOS) {
  const ctx = await b.newContext({ viewport: fmt.vp, deviceScaleFactor: fmt.dpr, isMobile: fmt.tactil, hasTouch: fmt.tactil });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("san-benito-tema", "claro");
    } catch {}
    document.addEventListener("DOMContentLoaded", () => {
      const v = document.createElement("meta");
      v.name = "viewport";
      v.content = "width=device-width,initial-scale=1";
      document.head.prepend(v);
    });
  });
  const p = await ctx.newPage();
  await p.clock.install({ time: new Date("2026-12-11T12:00:00-03:00") });
  await p.goto(`${pagina}?temporada=ninguna`, { waitUntil: "domcontentloaded" });
  // Mientras carga, el reloj avanza de a poco (las fotos y las letras llegan en tiempo real)
  const correr = async (ms, real = 15) => {
    for (let t = 0; t < ms; t += 50) {
      await p.clock.runFor(Math.min(50, ms - t));
      if (real) await p.waitForTimeout(real);
    }
  };
  for (let i = 0; i < 400; i++) {
    await correr(100);
    if (await p.evaluate(() => document.querySelector("#helados")?.classList.contains("hl-listo"))) break;
  }
  // La sección justo debajo del encabezado, como cuando se toca «Helados» en el menú
  await p.evaluate(() => {
    const s = document.getElementById("helados");
    const enc = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--alto-encabezado")) || 64;
    window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - enc, behavior: "instant" });
  });
  await correr(1200, 40);
  // El giro solo cuenta desde que la sección aparece en pantalla: se la saca de la vista y se la vuelve
  // a mostrar con el reloj quieto, así el giro cae justo cuando la voz dice «helados»
  const aLaSeccion = () =>
    p.evaluate(() => {
      const s = document.getElementById("helados");
      const enc = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--alto-encabezado")) || 64;
      window.scrollTo({ top: s.getBoundingClientRect().top + window.scrollY - enc, behavior: "instant" });
    });
  // Desde acá el reloj queda quieto (si no, el tiempo real que tarda cada foto también cuenta)
  await p.clock.pauseAt(new Date((await p.evaluate(() => Date.now())) + 300));
  await p.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await correr(200, 60);
  await p.waitForTimeout(400);
  await aLaSeccion();
  await p.waitForTimeout(500);
  const geo = await p.evaluate(() => {
    const s = document.getElementById("helados");
    const bowls = [...s.querySelectorAll(".hl-bowl")];
    const frente = bowls.sort((a, b2) => Number(b2.style.zIndex) - Number(a.style.zIndex))[0].getBoundingClientRect();
    const boton = s.querySelector(".hl-comprar").getBoundingClientRect();
    return { frente: { x: frente.x + frente.width / 2, y: frente.y + frente.height / 2, r: frente.width / 2 }, boton: { x: boton.x + boton.width / 2, y: boton.y + boton.height / 2 } };
  });
  console.log(fmt.nombre, "geometría", JSON.stringify(geo));

  // Puntero por cuadro: [x, y] en fracciones de la ventana y si está apretando
  const W = fmt.vp.width;
  const H = fmt.vp.height;
  const arrastre = { desde: m.gira - 4, hasta: m.gira + 12 };
  const x0 = geo.frente.x + geo.frente.r * 0.62;
  const x1 = geo.frente.x - geo.frente.r * 0.78;
  const yA = geo.frente.y + geo.frente.r * 0.18;
  const toque = { abajo: m.agregar - 3, arriba: m.agregar - 1 };
  const curva = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const puntero = [];
  const cdp = fmt.tactil ? await ctx.newCDPSession(p) : null;
  const tocar = (tipo, x, y) =>
    cdp.send("Input.dispatchTouchEvent", { type: tipo, touchPoints: tipo === "touchEnd" ? [] : [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 1 }] });

  await correr(fmt.antes * PASO, 0);
  const dir = path.join(os.tmpdir(), `helados-${fmt.nombre}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let k = 0; k < total; k++) {
    // --- lo que hace el dedo en este cuadro
    let estado = null;
    if (k >= arrastre.desde - 8 && k <= arrastre.hasta + 6) {
      const t = Math.min(1, Math.max(0, (k - arrastre.desde) / (arrastre.hasta - arrastre.desde)));
      const x = x0 + (x1 - x0) * curva(t);
      const apretado = k >= arrastre.desde && k <= arrastre.hasta;
      estado = { x, y: yA, apretado };
      if (k === arrastre.desde) {
        if (cdp) await tocar("touchStart", x, yA);
        else {
          await p.mouse.move(x, yA);
          await p.mouse.down();
        }
      } else if (k > arrastre.desde && k < arrastre.hasta) {
        if (cdp) await tocar("touchMove", x, yA);
        else await p.mouse.move(x, yA);
      } else if (k === arrastre.hasta) {
        if (cdp) {
          await tocar("touchMove", x, yA);
          await tocar("touchEnd");
        } else {
          await p.mouse.move(x, yA);
          await p.mouse.up();
        }
      }
    }
    if (k >= toque.abajo - 10 && k <= toque.arriba + 8) {
      const apretado = k >= toque.abajo && k <= toque.arriba;
      estado = { x: geo.boton.x, y: geo.boton.y, apretado };
      if (k === toque.abajo) {
        if (cdp) await tocar("touchStart", geo.boton.x, geo.boton.y);
        else {
          await p.mouse.move(geo.boton.x, geo.boton.y);
          await p.mouse.down();
        }
      } else if (k === toque.arriba) {
        if (cdp) await tocar("touchEnd");
        else await p.mouse.up();
      }
    }
    if (!cdp && !estado) await p.mouse.move(2, 2);
    puntero.push(estado ? [+(estado.x / W).toFixed(4), +(estado.y / H).toFixed(4), estado.apretado ? 1 : 0] : null);
    // --- un cuadro de tiempo y la foto
    await p.clock.runFor(PASO);
    await p.screenshot({ path: path.join(dir, `${String(k).padStart(4, "0")}.jpg`), quality: 92 });
  }
  punteros[fmt.nombre] = puntero;
  const salida = path.join(raiz, "public/sanbenito/capturas", `helados-${fmt.nombre}.mp4`);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "30", "-i", path.join(dir, "%04d.jpg"), "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-pix_fmt", "yuv420p", "-movflags", "+faststart", salida]);
  console.log(fmt.nombre, "listo:", salida, `${total} cuadros`);
  await ctx.close();
}
fs.writeFileSync(path.join(raiz, "src/sanbenito/helados-puntero.json"), JSON.stringify(punteros));
await b.close();
