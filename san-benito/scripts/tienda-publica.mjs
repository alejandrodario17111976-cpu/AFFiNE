// Tienda pública (GitHub Pages) al día con lo que se cambia en AGL de la página de claude.ai.
//
//   node scripts/tienda-publica.mjs preparar
//       Trae la rama pagina-san-benito y recupera de ahí las fotos de AGL que ya se habían pasado.
//   node scripts/tienda-publica.mjs faltantes <pagina.html>
//       Muestra los ids de las fotos subidas en AGL (/_blob/…) que todavía hay que bajar.
//   node scripts/tienda-publica.mjs publicar <pagina.html> <carpeta-de-fotos-bajadas>
//       Pasa los datos y las fotos nuevas a data/ y arma la tienda pública en vista-previa/dist.
//   node scripts/tienda-publica.mjs subir "<mensaje del commit>"
//       Copia la tienda armada a la rama pagina-san-benito y la sube, solo si cambió algo.
//
// <pagina.html> es la página de claude.ai tal como la devuelve la lectura del artifact; los datos
// están en <script id="datos-tienda">. Las fotos se bajan una por una (cada id → <id>.webp).
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const RAMA = "pagina-san-benito";
const ARBOL = join(tmpdir(), "pagina-san-benito");
const git = (...args) => execFileSync("git", args, { cwd: raiz, encoding: "utf8" }).trim();
/** Archivo de una foto de AGL ya pasada (las primeras 51 tienen nombre de producto; las nuevas, agl-<id>). */
const archivoDe = (id, conocidas) => conocidas[id] ?? `agl-${id.toLowerCase()}.webp`;
const MAPA = join(raiz, "data/imagenes-agl.json");
export const URL_PUBLICA = "https://alejandrodario17111976-cpu.github.io/AFFiNE/";
export const ENLACE_AGL = "https://claude.ai/artifact/MFV5Bm52B73549uRyTnPmw";

function datosDe(html) {
  const m = /<script type="application\/json" id="datos-tienda">([\s\S]*?)<\/script>/.exec(readFileSync(html, "utf8"));
  if (!m) throw new Error("No encontré los datos de la tienda en la página");
  return JSON.parse(m[1]);
}
const mapa = () => (existsSync(MAPA) ? JSON.parse(readFileSync(MAPA, "utf8")) : {});
const blobs = (t) =>
  [...t.productos.map((p) => p.imagen), ...(t.afiches ?? []).map((a) => a.imagen)]
    .filter((i) => typeof i === "string" && i.startsWith("/_blob/"))
    .map((i) => i.slice(7));

const [orden, html, fotos] = process.argv.slice(2);
if (orden === "preparar") {
  git("fetch", "-q", "origin", RAMA);
  rmSync(ARBOL, { recursive: true, force: true });
  git("worktree", "prune");
  git("worktree", "add", "-q", "-f", "-B", RAMA, ARBOL, `origin/${RAMA}`);
  let n = 0;
  for (const carpeta of ["imagenes", "afiches"]) {
    const origen = join(ARBOL, "medios", carpeta);
    if (!existsSync(origen)) continue;
    for (const f of readdirSync(origen)) {
      if (f.startsWith("agl-") && !existsSync(join(raiz, "data", carpeta, f))) {
        copyFileSync(join(origen, f), join(raiz, "data", carpeta, f));
        n++;
      }
    }
  }
  console.log(`Rama ${RAMA} lista en ${ARBOL}; ${n} fotos de AGL recuperadas`);
} else if (orden === "faltantes") {
  const conocidas = mapa();
  const t = datosDe(html);
  const ids = [...new Set(blobs(t))].filter((id) => {
    const f = archivoDe(id, conocidas);
    return !existsSync(join(raiz, "data/imagenes", f)) && !existsSync(join(raiz, "data/afiches", f));
  });
  console.log(ids.join("\n"));
} else if (orden === "subir") {
  if (!html) throw new Error("Falta el mensaje del commit");
  if (!existsSync(join(ARBOL, ".git"))) throw new Error("Primero: node scripts/tienda-publica.mjs preparar");
  for (const f of readdirSync(ARBOL)) if (f !== ".git") rmSync(join(ARBOL, f), { recursive: true, force: true });
  cpSync(join(raiz, "vista-previa/dist"), ARBOL, { recursive: true });
  const g = (...args) => execFileSync("git", args, { cwd: ARBOL, encoding: "utf8" }).trim();
  g("add", "-A");
  if (!g("status", "--porcelain")) {
    console.log("La tienda pública ya estaba al día: no hay nada para subir");
  } else {
    g("commit", "-q", "-m", html);
    g("push", "-q", "origin", RAMA);
    console.log("Tienda pública actualizada y subida");
  }
} else if (orden === "publicar") {
  const t = datosDe(html);
  const conocidas = mapa();
  const nombre = (id, carpeta) => {
    const archivo = archivoDe(id, conocidas);
    const destino = join(raiz, "data", carpeta, archivo);
    if (!existsSync(destino)) {
      const origen = join(fotos ?? "", `${id}.webp`);
      if (!existsSync(origen)) throw new Error(`Falta bajar la foto ${id}`);
      mkdirSync(dirname(destino), { recursive: true });
      copyFileSync(origen, destino);
    }
    return archivo;
  };
  for (const p of t.productos) if (p.imagen?.startsWith("/_blob/")) p.imagen = nombre(p.imagen.slice(7), "imagenes");
  for (const a of t.afiches ?? []) if (a.imagen?.startsWith("/_blob/")) a.imagen = nombre(a.imagen.slice(7), "afiches");
  writeFileSync(join(raiz, "data/tienda.json"), `${JSON.stringify(t, null, 2)}\n`);
  execFileSync("node", ["vista-previa/construir.mjs"], {
    cwd: raiz,
    stdio: "inherit",
    env: { ...process.env, SITIO_PUBLICO_URL: URL_PUBLICA, ENLACE_AGL, DATOS_TIENDA: "" },
  });
  console.log("Tienda pública lista en vista-previa/dist (copiarla a la rama pagina-san-benito)");
} else {
  console.log('Uso: preparar | faltantes <pagina.html> | publicar <pagina.html> <carpeta-de-fotos> | subir "<mensaje>"');
  process.exit(1);
}
