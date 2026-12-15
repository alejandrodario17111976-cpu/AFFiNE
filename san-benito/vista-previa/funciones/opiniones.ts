/*
 * Función de Netlify para «Tu opinión» (se arma en netlify/functions/opiniones.mjs con la tienda
 * pública). Guarda cada opinión en Netlify Blobs y devuelve el resumen que dibuja el gráfico.
 *
 *  GET  /api/opiniones           → { total, promedio, estrellas[5], mejor[], mejorar[] }
 *  POST /api/opiniones  (JSON)   → guarda la opinión y devuelve { ok, resumen }
 *
 * Cada opinión es una entrada propia, y lo que hace falta para contarla (estrellas y qué se marcó)
 * va en el nombre de la entrada. Así el resumen sale de una sola lista y dos opiniones que llegan
 * juntas no se pisan. Los textos y los nombres nunca se devuelven: se leen en Netlify (Blobs, almacén
 * «opiniones») o en Formularios.
 *
 * Contra el spam: el campo trampa «bot-field», un tope de opiniones por día y por conexión (la IP no se
 * guarda: solo una huella con sal secreta) y límites de largo en cada campo.
 * Con el encabezado «x-prueba: 1» (o ?prueba=1 al leer) usa otro almacén, para probar sin ensuciar.
 */
import { createHash, randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { A_MEJORAR, LO_MEJOR, type OpinionNueva, type ResumenOpiniones } from "../../src/lib/opiniones";

export const config = { path: "/api/opiniones" };

const POR_DIA = 4;
const DIA = 24 * 60 * 60 * 1000;

type Contexto = { ip?: string };
type Almacen = ReturnType<typeof getStore>;

// Lectura fuerte (ve al instante lo que se acaba de guardar). Si el entorno no la ofrece, se sigue
// con la lectura común, que tarda unos segundos en ponerse al día.
let fuerte = true;
const almacen = (prueba: boolean) =>
  getStore({ name: prueba ? "opiniones-prueba" : "opiniones", ...(fuerte ? { consistency: "strong" as const } : {}) });

const json = (cuerpo: unknown, estado = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extra },
  });

const texto = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max) : "";

/** Qué opciones se marcaron, como un número (un bit por opción). */
const mascara = (elegidas: unknown, opciones: readonly string[]) => {
  if (!Array.isArray(elegidas)) return 0;
  let m = 0;
  for (const e of elegidas) {
    const i = opciones.indexOf(String(e));
    if (i >= 0) m |= 1 << i;
  }
  return m;
};

async function resumir(a: Almacen): Promise<ResumenOpiniones> {
  const estrellas: ResumenOpiniones["estrellas"] = [0, 0, 0, 0, 0];
  const mejor = LO_MEJOR.map(() => 0);
  const mejorar = A_MEJORAR.map(() => 0);
  let suma = 0;
  const { blobs } = await a.list({ prefix: "o/" });
  for (const { key } of blobs) {
    // o/<momento>-<azar>_<estrellas>_<lo mejor>_<a mejorar>
    const [, e, mm, mr] = key.split("_");
    const n = Number(e);
    if (!(n >= 1 && n <= 5)) continue;
    estrellas[n - 1] += 1;
    suma += n;
    LO_MEJOR.forEach((_, i) => {
      if (Number(mm) & (1 << i)) mejor[i] += 1;
    });
    A_MEJORAR.forEach((_, i) => {
      if (Number(mr) & (1 << i)) mejorar[i] += 1;
    });
  }
  const total = estrellas.reduce((s, n) => s + n, 0);
  const lista = (nombres: readonly string[], cuentas: number[]) =>
    nombres
      .map((nombre, i) => ({ nombre, cantidad: cuentas[i] }))
      .filter((c) => c.cantidad > 0)
      .sort((x, y) => y.cantidad - x.cantidad);
  return {
    total,
    promedio: total ? Math.round((suma / total) * 10) / 10 : 0,
    estrellas,
    mejor: lista(LO_MEJOR, mejor),
    mejorar: lista(A_MEJORAR, mejorar),
  };
}

/** Huella de la conexión con una sal que solo vive en el almacén (no se puede revertir a la IP). */
async function huellaDe(a: Almacen, ip: string) {
  let sal = await a.get("sal");
  if (!sal) {
    sal = randomBytes(24).toString("hex");
    await a.set("sal", sal);
  }
  return createHash("sha256").update(`${sal}:${ip}`).digest("hex").slice(0, 32);
}

export default async function opiniones(req: Request, contexto: Contexto) {
  try {
    return await atender(req, contexto);
  } catch (e) {
    if (fuerte && /consistency|uncachedEdgeURL/i.test(String(e))) {
      fuerte = false;
      return atender(req, contexto).catch(() => json({ error: "No pudimos guardar la opinión" }, 500));
    }
    console.error(e);
    return json({ error: "No pudimos guardar la opinión" }, 500);
  }
}

async function atender(req: Request, contexto: Contexto) {
  const url = new URL(req.url);

  if (req.method === "GET") {
    const resumen = await resumir(almacen(url.searchParams.has("prueba")));
    return json(resumen, 200, {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Netlify-CDN-Cache-Control": "public, durable, s-maxage=60, stale-while-revalidate=600",
      "Netlify-Vary": "query=prueba",
    });
  }

  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405, { Allow: "GET, POST" });

  const crudo = await req.text();
  if (crudo.length > 12000) return json({ error: "La opinión es demasiado larga" }, 413);
  let datos: Partial<OpinionNueva>;
  try {
    datos = JSON.parse(crudo);
  } catch {
    return json({ error: "No se entendió la opinión" }, 400);
  }

  const a = almacen(req.headers.get("x-prueba") === "1");
  // El campo trampa lo llenan los robots: se les contesta que salió bien y no se guarda nada
  if (texto(datos["bot-field"], 200)) return json({ ok: true, resumen: await resumir(a) });

  const estrellas = Math.round(Number(datos.estrellas));
  if (!(estrellas >= 1 && estrellas <= 5)) return json({ error: "Faltan las estrellas" }, 400);

  const ip = contexto.ip || req.headers.get("x-nf-client-connection-ip") || "sin-ip";
  const huella = await huellaDe(a, ip);
  const ahora = Date.now();
  const recientes = ((await a.get(`l/${huella}`, { type: "json" })) as number[] | null)?.filter((t) => ahora - t < DIA) ?? [];
  if (recientes.length >= POR_DIA) return json({ error: "Ya recibimos tus opiniones de hoy. ¡Gracias!" }, 429);
  await a.setJSON(`l/${huella}`, [...recientes, ahora]);

  const mm = mascara(datos.lo_mejor, LO_MEJOR);
  const mr = mascara(datos.a_mejorar, A_MEJORAR);
  const clave = `o/${ahora.toString(36)}-${randomBytes(4).toString("hex")}_${estrellas}_${mm}_${mr}`;
  await a.setJSON(clave, {
    fecha: new Date(ahora).toISOString(),
    estrellas,
    sucursal: texto(datos.sucursal, 80) || "Sin especificar",
    lo_mejor: LO_MEJOR.filter((_, i) => mm & (1 << i)),
    a_mejorar: A_MEJORAR.filter((_, i) => mr & (1 << i)),
    opinion: texto(datos.opinion, 1500),
    cambios: texto(datos.cambios, 1500),
    nombre: texto(datos.nombre, 60),
  });

  return json({ ok: true, resumen: await resumir(a) }, 201);
}
