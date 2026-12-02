"use client";

/*
 * "Lo que dicen de nosotros": el resumen de las opiniones reales que dejan los clientes en «Tu opinión».
 * Cinco prismas hexagonales (de 5 a 1 estrella) que crecen hasta el porcentaje de cada calificación,
 * con su número arriba y una línea guía; al lado, el promedio, lo que más valoran y lo que piden mejorar.
 * Los números salen de la función /api/opiniones (tienda pública de Netlify). Sin opiniones todavía,
 * los prismas quedan planos y se invita a dejar la primera: nunca se muestran datos inventados.
 * En el estilo suizo (sin 3D) las mismas columnas se dibujan planas.
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { motion } from "motion/react";
import { Edges, PerspectiveCamera, View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useShouldReduceMotion } from "@animate-ui/react/utils/motion";
import { LucesTienda } from "@/components/escena/Producto3D";
import { puntero } from "@/components/escena/compartido";
import { EVENTO_OPINION, RUTA_OPINIONES, TEXTOS_ESTRELLAS, type Mencion, type ResumenOpiniones } from "@/lib/opiniones";
import { Estrella3D } from "./Valoracion";

type Tono = "oscuro" | "claro";

/** De izquierda a derecha: 5, 4, 3, 2 y 1 estrella. */
const ORDEN = [5, 4, 3, 2, 1] as const;
const COLORES: Record<Tono, string[]> = {
  oscuro: ["#E4B443", "#F0D27E", "#EDE3CC", "#86A2DA", "#C8505F"],
  claro: ["#111111", "#3A3A3A", "#8A8A8A", "#BDBDBD", "#E4002B"],
};
const SEPARACION = 1.22;
const RADIO = 0.5;
const ALTO_MAX = 2.9;
const ALTO_MIN = 0.08;
const CURVA = [0.16, 1, 0.3, 1] as const;

const prueba = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("prueba-opiniones");

function useResumen() {
  const [resumen, setResumen] = useState<ResumenOpiniones | null>(null);
  useEffect(() => {
    let vigente = true;
    fetch(`${RUTA_OPINIONES}${prueba() ? "?prueba=1" : ""}`, { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: ResumenOpiniones | null) => {
        if (vigente && d && Array.isArray(d.estrellas) && d.estrellas.length === 5) setResumen(d);
      })
      .catch(() => {});
    const nueva = (e: Event) => {
      const d = (e as CustomEvent<ResumenOpiniones>).detail;
      if (d && Array.isArray(d.estrellas)) setResumen(d);
    };
    window.addEventListener(EVENTO_OPINION, nueva);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_OPINION, nueva);
    };
  }, []);
  return resumen;
}

function useEnPantalla(el: HTMLElement | null, margen: string, umbral = 0, unaVez = false) {
  const [si, setSi] = useState(false);
  useEffect(() => {
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSi(true);
          if (unaVez) io.disconnect();
        } else if (!unaVez) setSi(false);
      },
      { rootMargin: margen, threshold: umbral },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [el, margen, umbral, unaVez]);
  return si;
}

const porcentajes = (r: ResumenOpiniones) => ORDEN.map((n) => (r.total ? (r.estrellas[n - 1] / r.total) * 100 : 0));
const coma = (n: number) => n.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/* ---------- 3D: los prismas ---------- */

/** Aleja la cámara lo justo para que entren los cinco prismas, sea cual sea el ancho. */
function Camara() {
  const camara = useRef<THREE.PerspectiveCamera>(null);
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const c = camara.current;
    if (!c) return;
    const aspecto = width / Math.max(height, 1);
    const mitad = Math.tan(THREE.MathUtils.degToRad(c.fov / 2));
    // Mitad del ancho que tiene que entrar (cinco prismas más aire) y alto (el más alto más su número)
    const distancia = Math.max(3.2 / (mitad * aspecto), 2.15 / mitad, 6.5);
    c.position.set(0, distancia * 0.34, distancia);
    c.lookAt(0, 1.2, 0);
    c.updateProjectionMatrix();
  }, [width, height]);
  return <PerspectiveCamera ref={camara} makeDefault fov={30} near={0.5} far={60} />;
}

function Prismas({
  valores,
  tono,
  activo,
  reducir,
  etiquetas,
}: {
  valores: number[];
  tono: Tono;
  activo: boolean;
  reducir: boolean;
  etiquetas: RefObject<(HTMLDivElement | null)[]>;
}) {
  const grupo = useRef<THREE.Group>(null);
  const cuerpos = useRef<(THREE.Mesh | null)[]>([]);
  const alturas = useRef<number[]>(valores.map(() => (reducir ? 1 : 0)));
  const inicio = useRef<number | null>(null);
  const camara = useThree((s) => s.camera);
  const tam = useThree((s) => s.size);
  const punto = useMemo(() => new THREE.Vector3(), []);
  const geometria = useMemo(() => new THREE.CylinderGeometry(RADIO, RADIO, 1, 6, 1).translate(0, 0.5, 0), []);
  const colores = COLORES[tono];

  useFrame((estado, delta) => {
    const g = grupo.current;
    if (!g) return;
    // Un poco de paralaje con el puntero, como el resto de la tienda
    const giro = -0.42 + (reducir ? 0 : puntero.x * 0.12);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, giro, 3, delta);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, reducir ? 0 : -puntero.y * 0.04, 3, delta);
    g.updateMatrixWorld();
    if (activo && inicio.current === null) inicio.current = estado.clock.elapsedTime;
    const t = inicio.current === null ? -1 : estado.clock.elapsedTime - inicio.current;

    valores.forEach((pct, i) => {
      // Crecen uno detrás del otro
      const objetivo = t - i * 0.12 > 0 ? 1 : 0;
      alturas.current[i] = reducir ? 1 : THREE.MathUtils.damp(alturas.current[i], objetivo, 3.4, delta);
      const avance = alturas.current[i];
      const alto = ALTO_MIN + (pct / 100) * ALTO_MAX * avance;
      const m = cuerpos.current[i];
      if (m) m.scale.y = alto;

      const el = etiquetas.current?.[i];
      if (!el) return;
      punto.set((i - 2) * SEPARACION, alto, 0).applyMatrix4(g.matrixWorld).project(camara);
      const x = ((punto.x + 1) / 2) * tam.width;
      const y = ((1 - punto.y) / 2) * tam.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.opacity = "1";
      const numero = el.querySelector<HTMLElement>("[data-numero]");
      if (numero) numero.textContent = `${Math.round(pct * Math.min(1, avance * 1.02))}%`;
    });
  });

  return (
    <group ref={grupo} rotation-y={-0.42}>
      {/* Sombra hexagonal de cada prisma (el piso brillante es del DOM, debajo del lienzo) */}
      {valores.map((_, i) => (
        <mesh key={`sombra-${i}`} position={[(i - 2) * SEPARACION, 0.002, 0.06]} rotation={[-Math.PI / 2, 0, Math.PI / 6]}>
          <circleGeometry args={[RADIO * 1.32, 6]} />
          <meshBasicMaterial color="#000000" transparent opacity={tono === "oscuro" ? 0.42 : 0.12} depthWrite={false} />
        </mesh>
      ))}
      {valores.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            cuerpos.current[i] = m;
          }}
          geometry={geometria}
          position={[(i - 2) * SEPARACION, 0, 0]}
          rotation-y={Math.PI / 6}
          scale={[1, ALTO_MIN, 1]}
        >
          <meshPhysicalMaterial
            color={colores[i]}
            roughness={0.26}
            metalness={tono === "oscuro" && i < 2 ? 0.55 : 0.12}
            clearcoat={1}
            clearcoatRoughness={0.08}
            envMapIntensity={1.25}
            flatShading
          />
          <Edges threshold={20} scale={1.004} color={tono === "oscuro" ? "#FFF4D6" : "#FFFFFF"} />
        </mesh>
      ))}
    </group>
  );
}

/* ---------- Plano (estilo suizo o sin 3D) ---------- */

function ColumnasPlanas({ valores, tono, activo, reducir }: { valores: number[]; tono: Tono; activo: boolean; reducir: boolean }) {
  const colores = COLORES[tono];
  return (
    <div className="flex h-full items-stretch justify-center gap-[4%] px-[6%] pt-4">
      {valores.map((pct, i) => (
        <div key={i} className="flex w-[15%] flex-col items-center">
          <div className="relative w-full flex-1">
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center" style={{ height: `${4 + pct * 0.84}%` }}>
              <span className="-mt-9 mb-2 text-[clamp(1rem,2.4vw,1.6rem)] font-semibold tracking-[-0.02em] tabular-nums">{Math.round(pct)}%</span>
              <motion.div
                className="w-full flex-1 [clip-path:polygon(0_10px,50%_0,100%_10px,100%_100%,0_100%)]"
                style={{ backgroundColor: colores[i], originY: 1 }}
                initial={reducir ? false : { scaleY: 0 }}
                animate={{ scaleY: activo || reducir ? 1 : 0 }}
                transition={{ duration: 0.9, ease: CURVA, delay: i * 0.08 }}
              />
            </div>
          </div>
          <span className="mt-3 mb-1 text-sm font-medium tabular-nums">{ORDEN[i]}★</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Listas: lo que más valoran / lo que piden mejorar ---------- */

function Lista({ titulo, items, total, tono, color, activo, reducir }: { titulo: string; items: Mencion[]; total: number; tono: Tono; color: string; activo: boolean; reducir: boolean }) {
  if (!items.length) return null;
  const oscuro = tono === "oscuro";
  return (
    <div>
      <h4 className={oscuro ? "font-titulo text-[22px] leading-tight font-semibold" : "text-lg font-semibold tracking-[-0.01em]"}>{titulo}</h4>
      <ul className="mt-4 grid gap-3.5">
        {items.slice(0, 4).map((m, i) => {
          const pct = Math.round((m.cantidad / Math.max(total, 1)) * 100);
          return (
            <li key={m.nombre}>
              <div className="flex items-baseline justify-between gap-3 text-[15px]">
                <span className={oscuro ? "text-marfil/90" : "text-sz-tinta"}>{m.nombre}</span>
                <span className={`tabular-nums ${oscuro ? "text-marfil/60" : "text-sz-gris"}`}>{pct}%</span>
              </div>
              <div className={`mt-1.5 h-1.5 overflow-hidden rounded-full ${oscuro ? "bg-white/[0.07]" : "bg-sz-linea"}`}>
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: color, originX: 0, width: `${Math.max(pct, 2)}%` }}
                  initial={reducir ? false : { scaleX: 0 }}
                  animate={{ scaleX: activo || reducir ? 1 : 0 }}
                  transition={{ duration: 0.8, ease: CURVA, delay: 0.3 + i * 0.07 }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- La sección ---------- */

export default function InfografiaOpiniones({ tono, con3D }: { tono: Tono; con3D: boolean }) {
  const resumen = useResumen();
  // El escenario aparece recién cuando llegan los números: se observa el elemento, no una ref fija
  const [escenario, setEscenario] = useState<HTMLDivElement | null>(null);
  const etiquetas = useRef<(HTMLDivElement | null)[]>([]);
  const cerca = useEnPantalla(escenario, "300px 0px");
  const visto = useEnPantalla(escenario, "0px", 0.35, true);
  const reducir = !!useShouldReduceMotion();
  if (!resumen) return null;

  const valores = porcentajes(resumen);
  const oscuro = tono === "oscuro";
  const vacia = resumen.total === 0;
  const llenas = Math.round(resumen.promedio);
  const suave = oscuro ? "text-marfil/70" : "text-sz-gris";

  return (
    <section
      aria-labelledby="opiniones-titulo"
      className={
        oscuro
          ? "relative mt-16 overflow-hidden rounded-[22px] border border-marfil/10 bg-[radial-gradient(90%_70%_at_70%_100%,rgba(201,164,76,0.16),transparent_60%)] md:mt-20"
          : "relative rounded-lg border border-sz-linea bg-white text-sz-tinta"
      }
    >
      <div className="grid gap-10 p-6 md:p-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] lg:gap-x-12 lg:gap-y-10 xl:p-14">
        <div className="flex flex-col lg:col-start-1 lg:row-start-1">
          <p className={`text-sm tracking-[0.14em] uppercase ${oscuro ? "text-oro-claro" : "text-sz-acento"}`}>Opiniones de clientes</p>
          <h3
            id="opiniones-titulo"
            className={
              oscuro
                ? "mt-3 font-titulo text-[clamp(2.25rem,3.4vw,3.25rem)] leading-[1.02] font-semibold"
                : "mt-3 text-[clamp(2rem,3vw,3rem)] leading-[1.02] font-semibold tracking-[-0.03em]"
            }
          >
            Lo que dicen de nosotros
          </h3>

          {vacia ? (
            <>
              <p className={`mt-4 max-w-[38ch] text-lg leading-relaxed ${suave}`}>
                Todavía no hay opiniones. Cuando los clientes las dejen, acá vas a ver cuántas estrellas nos dan y qué es lo que más valoran.
              </p>
              <a
                href="#opinion"
                className={`mt-8 inline-flex h-12 w-fit items-center rounded-[10px] px-5 font-medium ${oscuro ? "boton-oro text-tinta" : "bg-sz-tinta text-white hover:bg-sz-acento"}`}
              >
                Dejá la primera opinión
              </a>
            </>
          ) : (
            <div className="mt-8 flex items-end gap-5">
              <span
                className={
                  oscuro
                    ? "font-titulo texto-oro text-[clamp(4.5rem,9vw,6.5rem)] leading-[0.8] font-semibold tabular-nums"
                    : "text-[clamp(4.5rem,9vw,6.5rem)] leading-[0.8] font-semibold tracking-[-0.05em] tabular-nums"
                }
              >
                {coma(resumen.promedio)}
              </span>
              <div className="pb-1">
                <div className="-ml-1 flex" aria-label={`${coma(resumen.promedio)} de 5 estrellas`} role="img">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Estrella3D key={i} llena={i <= llenas} tono={tono} className="size-7 md:size-8" />
                  ))}
                </div>
                <p className={`mt-1.5 text-[15px] ${suave}`}>
                  de 5 · {resumen.total} {resumen.total === 1 ? "opinión" : "opiniones"}
                </p>
              </div>
            </div>
          )}
        </div>

        {!vacia && (resumen.mejor.length > 0 || resumen.mejorar.length > 0) && (
          <div className="grid content-start gap-8 max-lg:order-last sm:grid-cols-2 lg:col-start-1 lg:row-start-2 lg:grid-cols-1 xl:grid-cols-2">
            <Lista titulo="Lo que más valoran" items={resumen.mejor} total={resumen.total} tono={tono} color={oscuro ? "#E4B443" : "#111111"} activo={visto} reducir={reducir} />
            <Lista titulo="Lo que nos piden mejorar" items={resumen.mejorar} total={resumen.total} tono={tono} color={oscuro ? "#86A2DA" : "#E4002B"} activo={visto} reducir={reducir} />
          </div>
        )}

        <figure className="m-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <div ref={setEscenario} className="relative aspect-[5/4] w-full sm:aspect-[16/10] lg:aspect-[7/5]">
            {con3D ? (
              <>
                {/* Piso: un brillo dorado suave debajo de los prismas */}
                <div
                  aria-hidden
                  className={`pointer-events-none absolute inset-x-[4%] bottom-[2%] h-[38%] rounded-[50%] blur-2xl ${
                    oscuro ? "bg-[radial-gradient(closest-side,rgba(201,164,76,0.32),rgba(201,164,76,0.08)_60%,transparent)]" : "bg-[radial-gradient(closest-side,rgba(0,0,0,0.08),transparent)]"
                  }`}
                />
                {cerca && (
                  <View className="absolute inset-0">
                    <Camara />
                    <LucesTienda />
                    <Prismas valores={valores} tono={tono} activo={visto} reducir={reducir} etiquetas={etiquetas} />
                  </View>
                )}
                {/* Números con su línea guía: los acomoda la escena 3D en cada cuadro */}
                <div aria-hidden className="pointer-events-none absolute inset-0 z-[16]">
                  {valores.map((pct, i) => (
                    <div
                      key={i}
                      ref={(el) => {
                        etiquetas.current[i] = el;
                      }}
                      className="absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform"
                    >
                      <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center">
                        <span
                          data-numero
                          className={`font-titulo text-[clamp(1.05rem,2.6vw,1.75rem)] leading-none font-semibold tabular-nums ${oscuro ? "text-marfil" : ""} ${vacia ? "opacity-40" : ""}`}
                        >
                          {Math.round(pct)}%
                        </span>
                        <span className={`mt-1 hidden text-xs whitespace-nowrap sm:block ${suave}`}>{TEXTOS_ESTRELLAS[ORDEN[i]].replace(/[¡!]/g, "")}</span>
                        <span className={`mt-1.5 h-[clamp(14px,3vw,26px)] w-px ${oscuro ? "bg-oro/70" : "bg-sz-tinta/50"}`} />
                        <span className={`size-1.5 rounded-full ${oscuro ? "bg-oro-claro" : "bg-sz-tinta"}`} />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <ColumnasPlanas valores={valores} tono={tono} activo={visto} reducir={reducir} />
            )}
          </div>
          <figcaption className={`mt-3 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm ${suave}`}>
            {ORDEN.map((n, i) => (
              <span key={n} className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2.5 rotate-[30deg] [clip-path:polygon(25%_6%,75%_6%,100%_50%,75%_94%,25%_94%,0_50%)]" style={{ backgroundColor: COLORES[tono][i] }} />
                {n} {n === 1 ? "estrella" : "estrellas"}
                <span className="sr-only">: {Math.round(valores[i])}%</span>
              </span>
            ))}
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
