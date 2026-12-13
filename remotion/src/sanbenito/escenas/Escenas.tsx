import React from "react";
import { AbsoluteFill, Img, interpolate, OffthreadVideo, random, staticFile, useCurrentFrame } from "remotion";
import {
  anim,
  Aparece,
  C,
  ENTRA,
  Escena,
  estiloOro,
  F,
  Filete,
  FondoLapis,
  FondoMarfil,
  FondoTerciopelo,
  PolvoOro,
  Producto,
  Revelar,
  REBOTE,
  SALE,
  SUAVE,
  useDisenio,
} from "../base";
import { anchoTelefono, Bloque, Camara, empuje, Portatil, puntoTel, Telefono, Toque } from "../piezas";
import { MostradorGiratorio, ProductoGiratorio } from "./Carrusel3D";
import L from "../linea.json";
import Z from "../zonas.json";
import PUNTERO from "../helados-puntero.json";

/*
 * Cada escena sigue la voz en off (linea.json → momentos): cuando la voz nombra algo,
 * ese algo entra en escena en ese cuadro. Los cinco recursos del video:
 * 1. títulos que se revelan desde una máscara (Revelar, letras del logo),
 * 2. movimientos encadenados: lo que entra empuja a lo que ya estaba (empuje),
 * 3. la cámara sigue lo importante (Camara de la escena y focos de cada pantalla),
 * 4. un objeto se transforma para presentar la escena siguiente (ticket → ficha → celular,
 *    la notebook clara que se vuelve oscura y después panel AGL, la foto que se vuelve 3D),
 * 5. entradas sincronizadas con la narración.
 */

const E = L.escenas;
const M = L.momentos;
/** Un poco antes de la palabra, así la entrada termina justo cuando se la oye. */
const ANT = 4;

/**
 * Etiquetas que aparecen cuando la voz nombra cada cosa. La que se está nombrando se enciende en oro
 * (o, con «elegido», queda encendida la que se elige).
 */
const Etiquetas: React.FC<{ items: { texto: string; en: number }[]; claro?: boolean; elegido?: number; estilo?: React.CSSProperties }> = ({
  items,
  claro = false,
  elegido,
  estilo,
}) => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12 * u, ...estilo }}>
      {items.map((x, i) => {
        const t = anim(f, x.en, 18, 0, 1, REBOTE);
        const activo = elegido !== undefined ? i === elegido && f >= x.en : f >= x.en && (i === items.length - 1 || f < items[i + 1].en);
        return (
          <span
            key={x.texto}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 12 * u,
              fontFamily: F.texto,
              fontSize: 26 * u,
              padding: `${10 * u}px ${22 * u}px`,
              borderRadius: 999,
              border: `${1.5 * u}px solid ${activo ? C.oro : claro ? "rgba(31,27,22,0.16)" : "rgba(247,243,234,0.2)"}`,
              background: activo ? "rgba(201,164,76,0.2)" : claro ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.04)",
              color: claro ? C.tinta : C.marfil,
              opacity: Math.min(1, t),
              transform: `translateY(${(1 - Math.min(1, t)) * 16 * u}px) scale(${0.9 + 0.1 * t})`,
            }}
          >
            <span style={{ width: 10 * u, height: 10 * u, transform: "rotate(45deg)", background: activo ? C.oro : "rgba(201,164,76,0.45)" }} />
            {x.texto}
          </span>
        );
      })}
    </div>
  );
};

/* Estrella dorada con relieve (la misma de «Tu opinión» en la página): diez caras iluminadas
   desde arriba a la izquierda, borde oscuro y un brillo. */
const CENTRO_E = { x: 50, y: 53 };
const puntoE = (r: number, a: number) => ({ x: CENTRO_E.x + r * Math.cos((a * Math.PI) / 180), y: CENTRO_E.y + r * Math.sin((a * Math.PI) / 180) });
const PUNTAS_E = [0, 1, 2, 3, 4].map((i) => puntoE(47, -90 + 72 * i));
const VALLES_E = [0, 1, 2, 3, 4].map((i) => puntoE(19.5, -54 + 72 * i));
const CONTORNO_E = `M${PUNTAS_E.map((q, i) => `${q.x.toFixed(2)},${q.y.toFixed(2)} L${VALLES_E[i].x.toFixed(2)},${VALLES_E[i].y.toFixed(2)}`).join(" L")}Z`;
const mezclar = (a: string, b: string, t: number) => {
  const h = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
  const [x, y] = [h(a), h(b)];
  return `rgb(${x.map((v, k) => Math.round(v * t + y[k] * (1 - t))).join(",")})`;
};
const CARAS_E = [0, 1, 2, 3, 4].flatMap((i) => {
  const cara = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const medio = { x: (a.x + b.x) / 2 - CENTRO_E.x, y: (a.y + b.y) / 2 - CENTRO_E.y };
    let n = { x: b.y - a.y, y: -(b.x - a.x) };
    if (n.x * medio.x + n.y * medio.y < 0) n = { x: -n.x, y: -n.y };
    const t = 0.12 + 0.88 * (0.5 + 0.5 * Math.cos(Math.atan2(n.y, n.x) - (-125 * Math.PI) / 180));
    return { puntos: [CENTRO_E, a, b].map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).join(" "), oro: mezclar("#FFF3C4", "#9C6512", t), vacia: mezclar("#3A5478", "#132A48", t) };
  };
  return [cara(PUNTAS_E[i], VALLES_E[i]), cara(VALLES_E[(i + 4) % 5], PUNTAS_E[i])];
});

const EstrellaOro: React.FC<{ tam: number; llena: number; destello?: number }> = ({ tam, llena, destello = 0 }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ position: "relative", width: tam, height: tam }}>
      <svg viewBox="0 0 100 100" width={tam} height={tam} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {CARAS_E.map((c, i) => (
          <polygon key={i} points={c.puntos} fill={c.vacia} />
        ))}
        <path d={CONTORNO_E} fill="none" stroke="rgba(247,243,234,0.28)" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
      <svg
        viewBox="0 0 100 100"
        width={tam}
        height={tam}
        style={{
          position: "absolute",
          inset: 0,
          overflow: "visible",
          opacity: Math.min(1, llena * 1.4),
          transform: `scale(${0.35 + 0.65 * llena}) rotate(${(1 - llena) * -25}deg)`,
          transformOrigin: "50% 53%",
          filter: `drop-shadow(0 ${tam * 0.04}px ${tam * 0.04}px rgba(40,25,0,0.45))`,
        }}
      >
        <defs>
          <radialGradient id="brilloEstrella">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
        </defs>
        {CARAS_E.map((c, i) => (
          <polygon key={i} points={c.puntos} fill={c.oro} />
        ))}
        <path d={CONTORNO_E} fill="none" stroke="#6A440B" strokeWidth="1.6" strokeLinejoin="round" />
        <ellipse cx="38" cy="34" rx="15" ry="8" transform="rotate(-28 38 34)" fill="url(#brilloEstrella)" opacity={0.7 + 0.3 * Math.sin(f / 9)} />
      </svg>
      {destello > 0 &&
        [0, 1, 2, 3, 4, 5].map((k) => {
          const a = ((-90 + k * 60) * Math.PI) / 180;
          return (
            <span
              key={k}
              style={{
                position: "absolute",
                left: tam / 2 + Math.cos(a) * tam * 0.62 * destello - tam * 0.04,
                top: tam * 0.53 + Math.sin(a) * tam * 0.62 * destello - tam * 0.04,
                width: tam * 0.08,
                height: tam * 0.08,
                borderRadius: "50%",
                background: C.oroClaro,
                opacity: 1 - destello,
              }}
            />
          );
        })}
    </div>
  );
};

/** Fila de cinco estrellas que se llenan una tras otra desde «en». */
const Estrellas: React.FC<{ en: number; tam: number; gap: number }> = ({ en, tam, gap }) => {
  const f = useCurrentFrame();
  return (
    <div style={{ display: "flex", gap }}>
      {[0, 1, 2, 3, 4].map((i) => {
        const desde = en + i * 5;
        const llena = interpolate(f, [desde, desde + 7, desde + 11], [0, 1.15, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const destello = f >= desde + 4 && f <= desde + 22 ? (f - desde - 4) / 18 : 0;
        return <EstrellaOro key={i} tam={tam} llena={llena} destello={destello} />;
      })}
    </div>
  );
};

/* ================= 1. Apertura ================= */

export const Apertura: React.FC = () => {
  const f = useCurrentFrame();
  const { u, vertical } = useDisenio();
  const m = M.apertura;
  const tam = (vertical ? 186 : 214) * u;
  const salida = anim(f, E.apertura.dur - 22, 22, 0, 1, SALE);
  // cada línea nueva empuja hacia arriba a las anteriores
  const sube = empuje(f, m.eslogan - ANT, -18 * u) + empuje(f, m.internet - ANT, -16 * u);
  return (
    <Escena duracion={E.apertura.dur} fondo={<FondoLapis />}>
      <PolvoOro semilla="apertura" />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          opacity: 1 - salida,
          transform: `translateY(${sube - salida * 30 * u}px) scale(${1 + salida * 0.02})`,
        }}
      >
        {/* "¡Llegó la nueva página…!": el aviso aparece cuando la voz lo dice */}
        <Aparece
          desde={m.nueva - ANT}
          estilo={{
            fontFamily: F.texto,
            fontSize: 30 * u,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: C.oroClaro,
            padding: `${10 * u}px ${26 * u}px`,
            border: `${1.5 * u}px solid rgba(233,196,106,0.55)`,
            borderRadius: 999,
            marginBottom: 30 * u,
          }}
        >
          La nueva página
        </Aparece>
        <Filete desde={m.letras - 18} ancho={(vertical ? 460 : 620) * u} />
        <div style={{ fontFamily: F.titulo, fontWeight: 500, fontSize: tam, lineHeight: 1.05, color: C.marfil, letterSpacing: "-0.012em", margin: `${26 * u}px 0 ${6 * u}px`, whiteSpace: "nowrap" }}>
          {"San Benito".split("").map((l, i) => {
            const t = anim(f, m.letras - 10 + i * 2.4, 32);
            return (
              <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingTop: "0.05em" }}>
                <span style={{ display: "inline-block", transform: `translateY(${(1 - t) * 105}%)`, opacity: interpolate(t, [0, 0.3, 1], [0, 1, 1]) }}>{l === " " ? "\u00a0" : l}</span>
              </span>
            );
          })}
        </div>
        <Revelar texto="Tu mejor elección" desde={m.eslogan - ANT} oro escalon={5} estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: tam * 0.36 }} />
        <Filete desde={m.eslogan + 6} ancho={(vertical ? 300 : 380) * u} estilo={{ marginTop: 34 * u }} />
        <Revelar
          texto="Ahora también en internet"
          desde={m.internet - 10}
          escalon={3}
          estilo={{ fontFamily: F.texto, fontSize: 30 * u, color: "rgba(247,243,234,0.78)", marginTop: 28 * u, letterSpacing: "0.04em" }}
        />
      </AbsoluteFill>
    </Escena>
  );
};

/* ================= 2. Mostrador 3D ================= */

export const Carrusel: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.carrusel;
  const area = vertical ? { left: 0, top: Math.round(H * 0.36), width: W, height: Math.round(H * 0.64) } : { left: 0, top: 0, width: W, height: H };
  // "como si lo tuvieras en la mano": la cámara se acerca al producto del frente
  const acercar = anim(f, m.mano - 14, 46, 0, 0.5, SUAVE);
  return (
    <Escena duracion={E.carrusel.dur} fondo={<FondoLapis deriva={E.carrusel.desde} />}>
      <div style={{ position: "absolute", ...area }}>
        <MostradorGiratorio ancho={area.width} alto={area.height} vertical={vertical} corrimiento={vertical ? 0 : 4.2} acercar={acercar} />
      </div>
      <AbsoluteFill
        style={{
          background: vertical
            ? `linear-gradient(180deg, ${C.lapisNoche} 0%, rgba(7,20,40,0.85) 30%, transparent 46%)`
            : `linear-gradient(90deg, rgba(7,20,40,0.92) 0%, rgba(7,20,40,0.7) 34%, transparent 52%)`,
        }}
      />
      <PolvoOro semilla="carrusel" cantidad={30} />
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 190 * u, width: W - 170 * u } : { left: 130 * u, top: H / 2 - 230 * u, width: 760 * u }) }}>
        <Aparece desde={m.titulo - 8} estilo={{ fontFamily: F.texto, fontSize: 26 * u, letterSpacing: "0.04em", color: C.oro, marginBottom: 22 * u }}>
          La tienda en línea
        </Aparece>
        <div style={{ transform: `translateY(${empuje(f, m.tres - ANT, -10 * u)}px)` }}>
          <Revelar texto="Todo el almacén," desde={m.titulo - ANT} estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: 92 * u, lineHeight: 1.02, color: C.marfil }} />
        </div>
        <Revelar texto="en tres dimensiones." desde={m.tres - ANT} oro estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 92 * u, lineHeight: 1.02 }} />
        <Aparece desde={m.mano - ANT} estilo={{ fontFamily: F.texto, fontSize: 32 * u, lineHeight: 1.45, color: "rgba(247,243,234,0.78)", marginTop: 30 * u }}>
          Como si lo tuvieras en la mano: fotos reales hechas sólidos, que giran y se inclinan hacia tu dedo.
        </Aparece>
      </div>
    </Escena>
  );
};

/* ================= 3. Catálogo ================= */

const PASILLOS_TODOS = [
  "Almacén",
  "Desayuno y merienda",
  "Bebidas",
  "Carnes y pollo",
  "Fiambres y lácteos",
  "Panificados",
  "Repostería",
  "Helados",
  "Kiosco",
  "Limpieza",
  "Perfumería",
  "Bazar",
  "Electro",
  "Descartables",
  "Cotillón",
];
const VITRINAS = [
  { nombre: "Almacén", fotos: ["harina-integral-blancaflor-1-kg.webp", "aceite-de-girasol-cocinero-900-ml.webp", "fideos-favorita-variedades-500-g.webp"] },
  { nombre: "Perfumería e higiene", fotos: ["desodorante-rexona-aerosol-150-cc.webp", "crema-corporal-nivea-lata-60-cc.webp", "shampoo-o-acondicionador-dove-400-cc.webp"] },
];

export const Catalogo: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.catalogo;
  const escenario = vertical ? { left: 0, top: H * 0.53, width: W, height: H * 0.4 } : { left: W * 0.5, top: H * 0.22, width: W * 0.45, height: H * 0.7 };
  const altoFoto = (vertical ? 400 : 320) * u;
  // el número de pasillo cambia junto con el título (a mitad del pase)
  const k = f >= m.ultimo - ANT + 6 ? 1 : 0;
  // la cámara se va hacia la vitrina cuando se nombran los pasillos
  const focos = [
    { en: m.primero - 10, x: vertical ? W / 2 : W * 0.72, y: vertical ? H * 0.66 : H * 0.6, zoom: 1.06, dur: 36 },
    { en: E.catalogo.dur - 40, x: W / 2, y: H / 2, zoom: 1, dur: 36 },
  ];
  return (
    <Escena duracion={E.catalogo.dur} fondo={<FondoMarfil />}>
      <Camara focos={focos}>
        {/* Vitrina del pasillo que se nombra */}
        <div style={{ position: "absolute", ...escenario, opacity: anim(f, m.primero - 14, 14) }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, textAlign: "center" }}>
            <div style={{ fontFamily: F.texto, fontSize: 24 * u, color: C.oroSombra, letterSpacing: "0.04em" }}>Pasillo {k === 0 ? "01" : "11"}</div>
            <div style={{ position: "relative", height: 80 * u, overflow: "hidden", marginTop: 6 * u }}>
              {VITRINAS.map((v, i) => {
                // Como un cartel que pasa: el pasillo nuevo empuja al anterior hacia arriba, sin encimarse
                const ini = i === 0 ? m.primero - ANT : m.ultimo - ANT;
                const entra = anim(f, ini, 12, 0, 1, SUAVE);
                const sale = i === 0 ? anim(f, m.ultimo - ANT, 12, 0, 1, SUAVE) : 0;
                return (
                  <div key={v.nombre} style={{ position: "absolute", inset: 0, fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 64 * u, color: C.tinta, transform: `translateY(${(1 - entra) * 100 - sale * 100}%)`, opacity: i === 0 && f < m.primero ? entra : 1 }}>
                    {v.nombre}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ position: "absolute", left: "12%", right: "12%", bottom: escenario.height * 0.04, height: 60 * u, background: "radial-gradient(50% 50% at 50% 50%, rgba(60,45,20,0.22), transparent 70%)" }} />
          {VITRINAS.map((v, i) => {
            // los productos del pasillo anterior se van primero y recién después entran los nuevos: nunca se enciman
            const ini = i === 0 ? m.primero - ANT : m.ultimo - ANT + 7;
            return v.fotos.map((foto, j) => {
              const entra = anim(f, ini + j * 3, 16);
              const sale = i === 0 ? anim(f, m.ultimo - ANT - 6 + j * 2, 9, 0, 1, SALE) : 0;
              const x = [0.2, 0.5, 0.8][j];
              const alto = altoFoto * [0.82, 1, 0.82][j];
              return (
                <Producto
                  key={`${v.nombre}-${foto}`}
                  archivo={foto}
                  alto={alto}
                  semilla={i * 3 + j}
                  estilo={{
                    left: escenario.width * x,
                    bottom: escenario.height * 0.08,
                    transform: `translateX(calc(-50% + ${-sale * 260 * u}px)) translateY(${(1 - entra) * 50 * u}px) scale(${0.94 + entra * 0.06})`,
                    opacity: entra * (1 - sale),
                    zIndex: j === 1 ? 2 : 1,
                  }}
                />
              );
            });
          })}
        </div>
      </Camara>
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 170 * u } : { left: 130 * u, top: H / 2 - 320 * u }) }}>
          <Aparece desde={m.contador - 10} estilo={{ fontFamily: F.texto, fontSize: 26 * u, color: C.oroSombra, letterSpacing: "0.04em" }}>
            El catálogo
          </Aparece>
          {/* "¡Una gran variedad de productos!": cada letra de "variedad" cae con su propio rebote */}
          <div style={{ transform: `translateY(${empuje(f, m.pasillos - ANT, -8 * u)}px)` }}>
            <Revelar texto="Una gran" desde={m.contador - 14} estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 64 * u, color: C.tinta, marginBottom: -10 * u }} />
            <div style={{ fontFamily: F.titulo, fontWeight: 600, fontSize: (vertical ? 168 : 178) * u, lineHeight: 1.02, letterSpacing: "-0.025em", whiteSpace: "nowrap" }}>
              {"variedad".split("").map((letra, i) => {
                const t = anim(f, m.contador - ANT + i * 2.2, 22, 0, 1, REBOTE);
                return (
                  <span
                    key={i}
                    style={{
                      display: "inline-block",
                      ...estiloOro(f + i * 6, 0.4),
                      transform: `translateY(${(1 - t) * -70 * u}px) rotate(${(1 - t) * (i % 2 ? 8 : -8)}deg) scale(${0.6 + t * 0.4})`,
                      opacity: Math.min(1, t * 1.6),
                    }}
                  >
                    {letra}
                  </span>
                );
              })}
            </div>
            <Revelar texto="de productos" desde={m.contador + 14} estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: 62 * u, color: C.tinta, marginTop: -4 * u }} />
          </div>
          <Revelar texto="en 16 pasillos" desde={m.pasillos - ANT} oro estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 62 * u }} />
        </div>

        {/* Cinta de pasillos: cada uno entra empujando al anterior */}
        <div
          style={{
            position: "absolute",
            left: vertical ? 85 * u : 130 * u,
            right: vertical ? 0 : W * 0.52,
            top: vertical ? H * 0.39 : H / 2 + 170 * u,
            display: "flex",
            flexWrap: "wrap",
            gap: 12 * u,
          }}
        >
          {PASILLOS_TODOS.map((p, i) => {
            const t = anim(f, m.pasillos + i * 1.6, 14);
            const activo = (p === "Almacén" && f >= m.primero - ANT && f < m.ultimo - ANT) || (p === "Perfumería" && f >= m.ultimo - ANT);
            return (
              <span
                key={p}
                style={{
                  fontFamily: F.texto,
                  fontSize: 22 * u,
                  padding: `${8 * u}px ${16 * u}px`,
                  borderRadius: 999,
                  border: `1px solid ${activo ? C.oro : "rgba(31,27,22,0.14)"}`,
                  background: activo ? `linear-gradient(140deg, ${C.oroClaro}, ${C.oro})` : "rgba(255,255,255,0.55)",
                  color: C.tinta,
                  opacity: t,
                  transform: `translateX(${(1 - t) * 40 * u}px) scale(${activo ? 1.06 : 1})`,
                }}
              >
                {p}
              </span>
            );
          })}
        </div>
    </Escena>
  );
};

/* ================= 4. Buscar y agregar ================= */

export const Buscar: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.buscar;
  const altoTel = (vertical ? 1080 : 920) * u;
  const anchoTel = anchoTelefono(altoTel);
  const pos = vertical ? { left: (W - anchoTel) / 2, top: H - altoTel - 110 * u } : { left: W * 0.64 - anchoTel / 2, top: (H - altoTel) / 2 + 10 * u };
  const toques = [
    { x: 100, y: 335, en: m.toque1, foto: "yerba-chamigo.webp" },
    { x: 283, y: 335, en: m.toque2, foto: "yerba-mate-mateando-500-g.webp" },
  ];
  const vuelo = 24;
  const destino = puntoTel(altoTel, 300, 32);
  const cuenta = toques.filter((t) => f >= t.en + vuelo).length;
  // El teléfono entra desde la derecha y empuja al texto hacia la izquierda
  const corre = vertical ? 0 : empuje(f, m.busca - 10, -24 * u, 24);
  return (
    <Escena duracion={E.buscar.dur} fondo={<FondoLapis deriva={E.buscar.desde} />}>
      <PolvoOro semilla="buscar" cantidad={26} />
      <Camara focos={[{ en: m.toque1 - 16, x: pos.left + anchoTel / 2, y: H * 0.45, zoom: 1.06, dur: 34 }]}>
        <Telefono
          alto={altoTel}
          capturas={[{ src: "tel-buscar.jpg", desde: 0 }]}
          estilo={pos}
          entrada={m.busca - 14}
          giros={[{ en: m.toque1 - 20, y: -4, x: 2 }]}
          focos={[
            { en: m.busca, x: 0.5, y: 0.22, zoom: 1.3 },
            { en: m.toque1 - 16, x: 0.5, y: 0.4, zoom: 1, dur: 18 },
          ]}
        >
          {toques.map((t, i) => {
            const p = puntoTel(altoTel, t.x, t.y);
            const v = anim(f, t.en + 2, vuelo - 2, 0, 1, SUAVE);
            const visible = f >= t.en + 2 && f <= t.en + vuelo + 2;
            const x = p.x + (destino.x - p.x) * v;
            const y = p.y + (destino.y - p.y) * v - Math.sin(v * Math.PI) * 140 * u;
            const tam = 140 * u * (1 - v * 0.75);
            return (
              <React.Fragment key={i}>
                <Toque x={p.x} y={p.y} en={t.en} tam={90 * u} />
                {visible && (
                  <Img
                    src={staticFile(`sanbenito/productos/${t.foto}`)}
                    style={{ position: "absolute", left: x - tam / 2, top: y - tam / 2, height: tam, filter: "drop-shadow(0 10px 12px rgba(0,0,0,0.35))", opacity: interpolate(v, [0, 0.85, 1], [1, 1, 0]) }}
                  />
                )}
              </React.Fragment>
            );
          })}
          <div
            style={{
              position: "absolute",
              left: destino.x - 18 * u,
              top: destino.y - 18 * u,
              width: 36 * u,
              height: 36 * u,
              borderRadius: "50%",
              background: `linear-gradient(140deg, ${C.oroClaro}, ${C.oro})`,
              color: C.tinta,
              fontFamily: F.texto,
              fontWeight: 600,
              fontSize: 20 * u,
              display: cuenta ? "grid" : "none",
              placeItems: "center",
              transform: `scale(${1 + Math.max(0, 0.35 - anim(f, (cuenta > 1 ? m.toque2 : m.toque1) + vuelo, 10, 0, 0.35))})`,
              boxShadow: "0 0 0 3px rgba(15,39,71,0.9)",
            }}
          >
            {cuenta}
          </div>
        </Telefono>
      </Camara>
      <div style={{ position: "absolute", transform: `translateX(${corre}px)`, ...(vertical ? { left: 85 * u, top: 160 * u } : { left: 130 * u, top: H / 2 - 230 * u }) }}>
          <Bloque
            paso="01 · Elegí"
            titulo={["Escribí y", "elegí de la lista."]}
            sub="Con las primeras letras aparecen las sugerencias. Un toque y vuela a tu ticket."
            desde={m.busca - 12}
            ancho={vertical ? W - 170 * u : 620 * u}
            estilo={{ position: "relative" }}
          />
        </div>
    </Escena>
  );
};

/* ================= 4 bis. La ficha de cada producto ================= */

/** Teléfono de las escenas Buscar, Ficha y Seguir: el mismo lugar, así se sigue la historia. */
function lugarTel(W: number, H: number, u: number, vertical: boolean) {
  const alto = (vertical ? 1080 : 920) * u;
  const ancho = anchoTelefono(alto);
  return { alto, ancho, pos: vertical ? { left: (W - ancho) / 2, top: H - alto - 110 * u } : { left: W * 0.64 - ancho / 2, top: (H - alto) / 2 + 10 * u } };
}

export const Ficha: React.FC = () => {
  const { W, H, u, vertical } = useDisenio();
  const m = M.ficha;
  const { alto, ancho, pos } = lugarTel(W, H, u, vertical);
  const toca = m.ficha - 14;
  const mas1 = m.cantidad - 6;
  const mas2 = m.cantidad + 4;
  const agrega = m.cantidad + 18;
  const pNombre = puntoTel(alto, Z.nombreProducto.x, Z.nombreProducto.y);
  const pMas = puntoTel(alto, Z.mas.x, Z.mas.y);
  const pAgregar = puntoTel(alto, Z.agregarFicha.x, Z.agregarFicha.y);
  return (
    <Escena duracion={E.ficha.dur} fondo={<FondoLapis deriva={E.ficha.desde} />}>
      <PolvoOro semilla="ficha" cantidad={24} />
      <Camara focos={[{ en: m.precio - 10, x: pos.left + ancho / 2, y: H * 0.5, zoom: 1.05, dur: 30 }]}>
        <Telefono
          alto={alto}
          estilo={pos}
          entrada={-30}
          giros={[{ en: m.ficha, y: -6, x: 2 }]}
          capturas={[
            { src: "tel-tarjeta.jpg", desde: 0 },
            { src: "tel-ficha.jpg", desde: toca + 6 },
            { src: "tel-ficha-precio.jpg", desde: m.precio - ANT - 8 },
            { src: "tel-ficha-3.jpg", desde: mas2 + 4, fundido: true },
            { src: "tel-ficha-ok.jpg", desde: agrega + 4, fundido: true },
          ]}
          focos={[
            { en: toca - 18, x: 0.72, y: 0.5, zoom: 1.2, dur: 16 },
            { en: toca + 6, x: 0.5, y: 0.35, zoom: 1.06, dur: 20 },
            { en: m.precio - 6, x: 0.3, y: 0.25, zoom: 1.28, dur: 20 },
            { en: m.cantidad - 16, x: 0.5, y: 0.58, zoom: 1.32, dur: 16 },
          ]}
        >
          <Toque x={pNombre.x} y={pNombre.y} en={toca} tam={90 * u} />
          <Toque x={pMas.x} y={pMas.y} en={mas1} tam={70 * u} />
          <Toque x={pMas.x} y={pMas.y} en={mas2} tam={70 * u} />
          <Toque x={pAgregar.x} y={pAgregar.y} en={agrega} tam={90 * u} />
        </Telefono>
      </Camara>
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 160 * u } : { left: 130 * u, top: H / 2 - 250 * u }) }}>
        <Bloque
          paso="Cada producto"
          titulo={["Tocá y mirá", "su ficha."]}
          sub="Foto grande, precio, promos por cantidad y cuántos llevás."
          desde={m.toque - 10}
          ancho={vertical ? W - 170 * u : 620 * u}
          estilo={{ position: "relative" }}
        />
        <Etiquetas
          items={[
            { texto: "Foto grande", en: m.ficha - ANT },
            { texto: "Precio y promos", en: m.precio - ANT },
            { texto: "Cuántos llevás", en: m.cantidad - ANT },
          ]}
          estilo={{ marginTop: 34 * u, maxWidth: vertical ? W - 170 * u : 620 * u }}
        />
      </div>
    </Escena>
  );
};

/* ================= 4 ter. Seguir comprando ================= */

export const Seguir: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.seguir;
  const { alto, ancho, pos } = lugarTel(W, H, u, vertical);
  const k = puntoTel(alto, 1, 0).x; // px del video por px de la página
  const pSeguir = puntoTel(alto, Z.seguir.x, Z.seguir.y);
  const pTicket = puntoTel(alto, Z.botonTicket.x, Z.botonTicket.y);
  const anillo = anim(f, m.espera - ANT, 16);
  return (
    <Escena duracion={E.seguir.dur} fondo={<FondoLapis deriva={E.seguir.desde} />}>
      <PolvoOro semilla="seguir" cantidad={22} />
      <Camara focos={[{ en: m.espera - 10, x: pos.left + ancho * 0.55, y: pos.top + alto * 0.25, zoom: 1.08, dur: 26 }]}>
        <Telefono
          alto={alto}
          estilo={pos}
          entrada={-30}
          giros={[{ en: m.toque, y: -4, x: 2 }]}
          capturas={[
            { src: "tel-ticket-abajo.jpg", desde: 0 },
            { src: "tel-volver.jpg", desde: m.toque + 8 },
          ]}
          focos={[
            { en: -30, x: 0.5, y: 0.66, zoom: 1.16, dur: 1 },
            { en: m.toque + 8, x: 0.5, y: 0.4, zoom: 1, dur: 20 },
            { en: m.espera - 10, x: 0.56, y: 0.04, zoom: 1.5, dur: 22 },
          ]}
        >
          <Toque x={pSeguir.x} y={pSeguir.y} en={m.toque} tam={100 * u} />
          {/* el ticket quedó guardado: un anillo dorado late alrededor del botón */}
          <div
            style={{
              position: "absolute",
              left: pTicket.x - 66 * k,
              top: pTicket.y - 24 * k,
              width: 132 * k,
              height: 48 * k,
              borderRadius: 14 * k,
              border: `${2.5 * k}px solid ${C.oroClaro}`,
              boxShadow: `0 0 ${16 * k}px rgba(241,221,160,0.85)`,
              opacity: anillo * (0.75 + 0.25 * Math.sin(f / 5)),
              transform: `scale(${1.3 - 0.3 * anillo})`,
            }}
          />
        </Telefono>
      </Camara>
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 160 * u } : { left: 130 * u, top: H / 2 - 250 * u }) }}>
        <Bloque
          paso="¿Te olvidaste de algo?"
          titulo={["Seguí comprando,", "tu ticket te espera."]}
          sub="Un toque en «Seguir comprando» y volvés a los productos con todo guardado."
          desde={m.pregunta - 12}
          ancho={vertical ? W - 170 * u : 680 * u}
          estilo={{ position: "relative" }}
        />
        <Etiquetas
          items={[
            { texto: "Volvés a los productos", en: m.vuelve - ANT },
            { texto: "Tu ticket, guardado", en: m.espera - ANT },
          ]}
          estilo={{ marginTop: 34 * u, maxWidth: vertical ? W - 170 * u : 680 * u }}
        />
      </div>
    </Escena>
  );
};

/* ================= 5. El ticket ================= */

/** Lugar de la ficha de datos (escena Registro): el ticket viaja hasta ahí y se transforma en ella. */
function rectFicha(W: number, H: number, u: number, vertical: boolean) {
  const ancho = (vertical ? 820 : 700) * u;
  const alto = (vertical ? 1020 : 900) * u;
  return { x: vertical ? (W - ancho) / 2 : W * 0.64 - ancho / 2, y: vertical ? H - alto - 330 * u : (H - alto) / 2, ancho, alto };
}

const LINEAS: { izq: string; der?: string; tipo?: "titulo" | "centro" | "corte" | "total" | "promo" | "chico" }[] = [
  { izq: "SAN BENITO", tipo: "titulo" },
  { izq: "Tu mejor elección", tipo: "centro" },
  { izq: "EMILIO CIVIT 93 · LAS CATITAS", tipo: "chico" },
  { izq: "REMO FALSIANI 55 · LA DORMIDA", tipo: "chico" },
  { izq: "", tipo: "corte" },
  { izq: "PEDIDO N.º", der: "261129-001" },
  { izq: "", tipo: "corte" },
  { izq: "2 x $ 1.490", tipo: "chico" },
  { izq: "YERBA MATE CHAMIGO", der: "$ 2.980" },
  { izq: "Promo llevando 2", der: "-$ 290", tipo: "promo" },
  { izq: "YERBA MATE MATEANDO", der: "$ 2.390" },
  { izq: "ACEITE COCINERO 900", der: "$ 3.990" },
  { izq: "", tipo: "corte" },
  { izq: "TOTAL", der: "$ 9.070", tipo: "total" },
  { izq: "Ahorraste $ 290", tipo: "centro" },
];

const CodigoBarras: React.FC<{ ancho: number; alto: number }> = ({ ancho, alto }) => {
  const barras = React.useMemo(() => {
    const r: number[] = [];
    let s = 7;
    for (let i = 0; i < 64; i++) {
      s = (s * 9301 + 49297) % 233280;
      r.push(1 + Math.floor((s / 233280) * 3));
    }
    return r;
  }, []);
  const total = barras.reduce((a, b) => a + b, 0) * 2;
  return (
    <div style={{ display: "flex", height: alto, width: ancho, margin: "0 auto" }}>
      {barras.map((b, i) => (
        <React.Fragment key={i}>
          <span style={{ width: (b / total) * ancho, background: "#2a2622" }} />
          <span style={{ width: (((i * 7) % 3) + 1) * (ancho / total) }} />
        </React.Fragment>
      ))}
    </div>
  );
};

export const Ticket: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.ticket;
  const dur = E.ticket.dur;
  const ancho = (vertical ? 720 : 560) * u;
  const fs = ancho / 24;
  const alturaLinea = fs * 1.55;
  const altoPapel = LINEAS.length * alturaLinea + fs * 7.5;
  const ranura = vertical ? H - 170 * u : H - 70 * u;
  const x = vertical ? (W - ancho) / 2 : W * 0.64 - ancho / 2;
  const fin = m.imprime + 92;
  const p = anim(f, m.imprime - ANT, fin - m.imprime, 0, 1, (t) => t);
  const tirones = p + Math.sin(p * Math.PI * 22) * 0.004;
  const salido = Math.min(altoPapel, altoPapel * tirones);
  const glowPromo = anim(f, m.promo - ANT, 12) * (1 - anim(f, m.promo + 30, 24));
  const glowTotal = anim(f, m.total - ANT, 14) * (1 - anim(f, m.total + 40, 30));
  // Transformación: al final el ticket se suelta, viaja y se vuelve la ficha de datos de la escena siguiente
  const viaje = anim(f, dur - 30, 30, 0, 1, SUAVE);
  const ficha = rectFicha(W, H, u, vertical);
  const top0 = ranura - altoPapel - 40 * u + 40 * u;
  const dx = (ficha.x + ficha.ancho / 2 - (x + ancho / 2)) * viaje;
  const dy = (ficha.y + ficha.alto / 2 - (top0 + altoPapel / 2)) * viaje;
  const esc = 1 + (Math.min(ficha.ancho / ancho, ficha.alto / altoPapel) - 1) * viaje;
  // el papel que sale empuja el texto hacia arriba
  const subeTexto = vertical ? empuje(f, m.imprime + 30, -60 * u, 40) : 0;
  return (
    <Escena duracion={dur} fondo={<FondoLapis deriva={E.ticket.desde} claro />}>
      <PolvoOro semilla="ticket" cantidad={24} />
      <div style={{ position: "absolute", transform: `translateY(${subeTexto}px)`, opacity: 1 - viaje * 0.6, ...(vertical ? { left: 85 * u, top: 150 * u } : { left: 130 * u, top: H / 2 - 230 * u }) }}>
        <Bloque
          paso="02 · Armá tu ticket"
          titulo={["Se arma solo,", "como en la caja."]}
          sub="Promociones aplicadas y el total al instante."
          desde={m.imprime - 10}
          ancho={vertical ? W - 170 * u : 620 * u}
          estilo={{ position: "relative" }}
        />
      </div>
      <div style={{ position: "absolute", left: x - 30 * u, width: ancho + 60 * u, top: ranura - altoPapel - 40 * u, height: altoPapel + 40 * u, overflow: viaje > 0 ? "visible" : "hidden", zIndex: 3 }}>
        <div
          style={{
            position: "absolute",
            left: 30 * u,
            width: ancho,
            top: 40 * u + altoPapel - salido,
            height: altoPapel,
            transform: `translate(${dx}px, ${dy}px) scale(${esc}) rotate(${(f > fin ? anim(f, fin, 30, 0, -1.2, SUAVE) : 0) * (1 - viaje)}deg)`,
            transformOrigin: "50% 50%",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `${C.papel} url(${staticFile("sanbenito/texturas/papel.webp")})`,
              backgroundSize: `${ancho * 0.8}px`,
              backgroundBlendMode: "multiply",
              boxShadow: "0 30px 50px -20px rgba(0,0,0,0.6)",
              padding: `${fs * 2}px ${fs * 1.6}px`,
              fontFamily: F.ticket,
              fontSize: fs,
              color: "#2a2622",
              textShadow: "0 0 0.6px rgba(42,38,34,0.55)",
              borderRadius: viaje * 30 * u,
              WebkitMaskImage: viaje > 0 ? undefined : `conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg)`,
              WebkitMaskSize: `${fs * 0.9}px 100%`,
              WebkitMaskPosition: "50% 0",
            }}
          >
            <div style={{ opacity: 1 - anim(f, dur - 30, 14) }}>
              {LINEAS.map((l, i) => {
                if (l.tipo === "corte") {
                  return <div key={i} style={{ height: alturaLinea, borderTop: `${Math.max(1, fs * 0.08)}px dashed rgba(42,38,34,0.55)`, marginTop: alturaLinea * 0.5 }} />;
                }
                const centro = l.tipo === "titulo" || l.tipo === "centro" || l.tipo === "chico";
                const brillo = l.tipo === "promo" ? glowPromo : l.tipo === "total" ? glowTotal : 0;
                return (
                  <div
                    key={i}
                    style={{
                      height: alturaLinea,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: centro ? "center" : "space-between",
                      gap: fs * 0.4,
                      fontWeight: l.tipo === "titulo" || l.tipo === "total" ? 700 : 400,
                      fontSize: l.tipo === "titulo" ? fs * 1.45 : l.tipo === "total" ? fs * 1.25 : l.tipo === "chico" ? fs * 0.82 : fs,
                      letterSpacing: l.tipo === "titulo" ? "0.3em" : undefined,
                      color: l.tipo === "promo" ? "#7a1a2a" : undefined,
                      position: "relative",
                      transform: `scale(${1 + brillo * 0.04})`,
                    }}
                  >
                    {brillo > 0 && <div style={{ position: "absolute", inset: `-${fs * 0.2}px -${fs * 0.6}px`, background: "linear-gradient(90deg, transparent, rgba(201,164,76,0.45), transparent)", opacity: brillo }} />}
                    <span style={{ position: "relative" }}>{l.izq}</span>
                    {l.der && (
                      <>
                        <span style={{ flex: 1, borderBottom: `${Math.max(1, fs * 0.08)}px dotted rgba(42,38,34,0.45)`, transform: `translateY(${fs * 0.3}px)` }} />
                        <span style={{ position: "relative" }}>{l.der}</span>
                      </>
                    )}
                  </div>
                );
              })}
              <div style={{ marginTop: fs * 1.2 }}>
                <CodigoBarras ancho={ancho * 0.62} alto={fs * 2.2} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: x - 50 * u,
          width: ancho + 100 * u,
          top: ranura - 6 * u,
          height: 34 * u,
          borderRadius: 17 * u,
          background: "linear-gradient(180deg, #0b1526, #050b16)",
          boxShadow: `0 1px 0 ${C.oro}, 0 -1px 0 rgba(241,221,160,0.4), 0 20px 40px rgba(0,0,0,0.5)`,
          opacity: anim(f, 0, 16) * (1 - viaje),
          zIndex: 4,
        }}
      />
    </Escena>
  );
};

/* ================= 6. Registro con domicilio ================= */

const CAMPOS = [
  { etiqueta: "Nombre y apellido", valor: "Ana Pérez", clave: "nombre" as const },
  { etiqueta: "DNI", valor: "30.123.456", clave: "dni" as const },
  { etiqueta: "Celular (WhatsApp)", valor: "263 4123456", clave: "celular" as const },
  { etiqueta: "Domicilio", valor: "Belgrano 450 · Las Catitas", clave: "domicilio" as const },
];

/** Lugar de la pantalla del teléfono de la escena Envío (la ficha se achica hasta ahí). */
function rectTelEnvio(W: number, H: number, u: number, vertical: boolean) {
  const alto = (vertical ? 1000 : 900) * u;
  const ancho = anchoTelefono(alto);
  return { x: vertical ? (W - ancho) / 2 - 60 * u : W * 0.25 - ancho / 2, y: vertical ? H - alto - 110 * u : (H - alto) / 2 + 10 * u, ancho, alto };
}

export const Registro: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.registro;
  const dur = E.registro.dur;
  const r = rectFicha(W, H, u, vertical);
  // La ficha nace del ticket (papel) y se vuelve la hoja de datos de lapislázuli…
  const nace = anim(f, 0, 26, 0, 1, SUAVE);
  // …y al final se achica hasta la pantalla del teléfono de la escena siguiente
  const va = anim(f, dur - 28, 28, 0, 1, SUAVE);
  const tel = rectTelEnvio(W, H, u, vertical);
  const cx = r.x + r.ancho / 2 + (tel.x + tel.ancho / 2 - (r.x + r.ancho / 2)) * va;
  const cy = r.y + r.alto / 2 + (tel.y + tel.alto / 2 - (r.y + r.alto / 2)) * va;
  const ancho = r.ancho + (tel.ancho - r.ancho) * va;
  const alto = r.alto + (tel.alto - r.alto) * va;
  const fs = 30 * u;
  const guardado = anim(f, m.guardado - ANT, 18);
  return (
    <Escena duracion={dur} fondo={<FondoMarfil />}>
      <div style={{ position: "absolute", opacity: 1 - va, ...(vertical ? { left: 85 * u, top: 150 * u } : { left: 130 * u, top: H / 2 - 250 * u }) }}>
        <Bloque
          paso="Una sola vez"
          titulo={["Tus datos,", "con domicilio."]}
          sub="Nombre, DNI, celular y domicilio: quedan guardados en tu teléfono para los próximos pedidos."
          claro
          desde={8}
          ancho={vertical ? W - 170 * u : 640 * u}
          estilo={{ position: "relative" }}
        />
      </div>
      <div
        style={{
          position: "absolute",
          left: cx - ancho / 2,
          top: cy - alto / 2,
          width: ancho,
          height: alto,
          borderRadius: (30 + va * 60) * u,
          overflow: "hidden",
          background: `linear-gradient(180deg, rgba(251,248,241,${1 - nace}), rgba(251,248,241,${1 - nace})), radial-gradient(120% 90% at 30% 10%, #1d4a80, ${C.lapisHondo} 60%, ${C.lapisNoche})`,
          boxShadow: "0 40px 90px -30px rgba(3,8,18,0.6), 0 0 0 1px rgba(201,164,76,0.3)",
          transform: `scale(${0.92 + nace * 0.08})`,
          padding: `${50 * u}px ${54 * u}px`,
          color: C.marfil,
        }}
      >
        <div style={{ opacity: nace * (1 - anim(f, dur - 28, 12)) }}>
          <div style={{ fontFamily: F.titulo, fontSize: 70 * u, lineHeight: 1 }}>Tus datos</div>
          <div style={{ fontFamily: F.texto, fontSize: 22 * u, color: "rgba(247,243,234,0.6)", marginTop: 10 * u }}>Van impresos en el ticket para que el negocio sepa de quién es el pedido</div>
          <div style={{ marginTop: 36 * u, display: "flex", flexDirection: "column", gap: 22 * u }}>
            {CAMPOS.map((c, i) => {
              const en = m[c.clave] - ANT;
              const t = anim(f, en, 14);
              // se escribe letra por letra, cuando la voz lo nombra
              const letras = Math.floor(anim(f, en + 4, 18, 0, c.valor.length, (x) => x));
              const sigue = CAMPOS[i + 1];
              const empujado = sigue ? empuje(f, m[sigue.clave] - ANT, -6 * u, 16) : 0;
              return (
                <div key={c.clave} style={{ opacity: 0.35 + t * 0.65, transform: `translateY(${(1 - t) * 24 * u + empujado}px)` }}>
                  <div style={{ fontFamily: F.texto, fontSize: 20 * u, color: "rgba(247,243,234,0.6)", marginBottom: 8 * u }}>{c.etiqueta}</div>
                  <div
                    style={{
                      height: 64 * u,
                      borderRadius: 12 * u,
                      border: `${1.5 * u}px solid ${t > 0.5 && f < (sigue ? m[sigue.clave] - ANT : m.guardado) ? C.oro : "rgba(247,243,234,0.2)"}`,
                      background: "rgba(255,255,255,0.05)",
                      display: "flex",
                      alignItems: "center",
                      padding: `0 ${20 * u}px`,
                      fontFamily: F.texto,
                      fontSize: fs,
                    }}
                  >
                    {c.valor.slice(0, letras)}
                    {t > 0 && letras < c.valor.length && <span style={{ width: 2 * u, height: fs * 1.1, background: C.oroClaro, marginLeft: 2 * u }} />}
                  </div>
                </div>
              );
            })}
          </div>
          <div
            style={{
              marginTop: 34 * u,
              height: 70 * u,
              borderRadius: 14 * u,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 14 * u,
              fontFamily: F.texto,
              fontWeight: 500,
              fontSize: 28 * u,
              color: C.tinta,
              background: `linear-gradient(140deg, ${C.oroSombra}, ${C.oroClaro} 30%, ${C.oro} 55%, ${C.oroClaro} 85%)`,
              transform: `scale(${1 + guardado * 0.03 - anim(f, m.guardado + 14, 10, 0, 0.03)})`,
            }}
          >
            {guardado > 0.5 ? "✓ Guardado en tu teléfono" : "Listo, volver al ticket"}
          </div>
        </div>
      </div>
    </Escena>
  );
};

/* ================= 7. Envío y aviso ================= */

export const Envio: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.envio;
  const tel = rectTelEnvio(W, H, u, vertical);
  const boton = puntoTel(tel.alto, Z.enviar.x, Z.enviar.y);
  const dolares = puntoTel(tel.alto, Z.usd.x, Z.usd.y);
  const aviso = anim(f, m.mensaje - ANT, 20);
  // En vertical la cámara se acerca al teléfono: la burbuja queda más adentro para no cortarse
  const burbuja = vertical ? { right: 130 * u, top: H * 0.5, width: 560 * u } : { left: W * 0.47, top: H / 2 + 230 * u, width: 640 * u };
  return (
    <Escena duracion={E.envio.dur} fondo={<FondoMarfil />}>
      <Camara
        focos={[
          { en: m.mensaje - 18, x: vertical ? W * 0.55 : W * 0.6, y: vertical ? H * 0.58 : H * 0.72, zoom: 1.08, dur: 30 },
          { en: m.listo - 8, x: tel.x + tel.ancho / 2, y: tel.y + tel.alto * 0.8, zoom: 1.12, dur: 30 },
        ]}
      >
        <Telefono
          alto={tel.alto}
          estilo={{ left: tel.x, top: tel.y }}
          entrada={-30}
          giros={[{ en: 0, y: 8, x: 3 }]}
          capturas={[
            { src: "tel-pagos.jpg", desde: 0 },
            { src: "tel-pagos-usd.jpg", desde: m.dolares + 2, fundido: true },
            { src: "tel-enviado.jpg", desde: m.toque + 6 },
            { src: "tel-listo.jpg", desde: m.listo - ANT },
          ]}
          focos={[
            { en: m.pagos - 8, x: 0.5, y: 0.88, zoom: 1.38, dur: 20 },
            { en: m.toque - 16, x: 0.5, y: 0.86, zoom: 1.15, dur: 14 },
            { en: m.toque + 8, x: 0.5, y: 0.5, zoom: 1, dur: 18 },
            { en: m.listo, x: 0.5, y: 0.95, zoom: 1.25 },
          ]}
        >
          <Toque x={dolares.x} y={dolares.y} en={m.dolares - 2} tam={80 * u} />
          <Toque x={boton.x} y={boton.y} en={m.toque} tam={110 * u} />
        </Telefono>
        <div
          style={{
            position: "absolute",
            ...burbuja,
            background: "#FFFFFF",
            borderRadius: 26 * u,
            padding: `${22 * u}px ${28 * u}px`,
            boxShadow: "0 24px 60px -20px rgba(31,27,22,0.35), 0 0 0 1px rgba(37,163,90,0.35)",
            transform: `translateY(${(1 - aviso) * 30 * u}px) scale(${0.96 + aviso * 0.04})`,
            opacity: aviso,
            fontFamily: F.texto,
            color: C.tinta,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 * u, fontSize: 22 * u, color: C.tinta2 }}>
            <span style={{ width: 26 * u, height: 26 * u, borderRadius: "50%", background: "#25A35A", display: "grid", placeItems: "center", color: "#fff", fontSize: 16 * u }}>✓</span>
            WhatsApp · San Benito · ahora
          </div>
          <div style={{ marginTop: 10 * u, fontSize: 28 * u, lineHeight: 1.4 }}>Hola Ana, ¡tu pedido ya está listo! Podés pasar a retirarlo cuando quieras. ¡Gracias por elegirnos!</div>
        </div>
      </Camara>
      <div style={{ position: "absolute", transform: `translateY(${empuje(f, m.mensaje - ANT, -30 * u)}px)`, ...(vertical ? { left: 85 * u, top: 150 * u, width: W - 170 * u } : { left: W * 0.47, top: H / 2 - 280 * u, width: 800 * u }) }}>
          <Bloque
            paso="03 · Pagá y envialo"
            titulo={["Elegí cómo pagás", "y te avisamos."]}
            sub="Sin cuentas ni contraseñas. El pedido llega al negocio con tus datos."
            claro
            desde={m.pagos - 14}
            ancho={vertical ? W - 170 * u : 760 * u}
            estilo={{ position: "relative" }}
          />
          <Etiquetas
            claro
            elegido={1}
            items={[
              { texto: "Efectivo", en: m.pagos + 10 },
              { texto: "Dólares", en: m.dolares - ANT },
              { texto: "Transferencia", en: m.dolares + 18 },
              { texto: "Mercado Pago", en: m.dolares + 36 },
            ]}
            // En horizontal las cuatro entran en una fila, así la burbuja de WhatsApp no las pisa
            estilo={{ marginTop: 30 * u, maxWidth: vertical ? W - 170 * u : 840 * u }}
          />
          {/* En horizontal la burbuja de WhatsApp ocupa ese lugar */}
          {vertical && <Revelar texto="Listo para retirar." desde={m.listo - ANT} oro estilo={{ marginTop: 26 * u, fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 52 * u }} />}
        </div>
    </Escena>
  );
};

/* ================= 7 bis. Pedidos en AGL ================= */

/** Lugares de la captura de AGL · Pedidos (fracción del ancho y alto), medidos al sacarla (scripts/capturas.mjs). */
const ZONAS_PEDIDO = {
  datos: { x: 0.215, y: 0.395 },
  listo: { x: 0.215, y: 0.906 },
};

export const Pedidos: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.pedidos;
  const ancho = vertical ? W - 140 * u : 1120 * u;
  const r = { left: vertical ? 70 * u : W - ancho - 110 * u, top: vertical ? H * 0.36 : H / 2 - ancho / 1.6 / 2 - 30 * u };
  // Tamaño de la pantalla de la notebook (para ubicar el toque sobre la captura)
  const bisel = ancho * 0.018;
  const anchoPantalla = ancho - bisel * 2 - ancho * 0.008;
  const altoPantalla = (ancho - bisel * 2) / 1.6;
  // Llega el pedido: un aviso dorado que late sobre la notebook
  const llega = anim(f, m.llega - ANT, 16, 0, 1, REBOTE);
  const sale = anim(f, m.datos - ANT, 12);
  const texto = vertical ? { left: 85 * u, top: 150 * u, width: W - 170 * u } : { left: 120 * u, top: 150 * u, width: 560 * u };
  return (
    <Escena duracion={E.pedidos.dur} fondo={<FondoLapis deriva={E.pedidos.desde} />}>
      <PolvoOro semilla="pedidos" cantidad={24} />
      <Camara
        focos={[
          { en: m.datos - 8, x: r.left + ancho * 0.3, y: r.top + ancho / 1.6 * 0.45, zoom: 1.08, dur: 30 },
          { en: E.pedidos.dur - 36, x: W / 2, y: H / 2, zoom: 1, dur: 30 },
        ]}
      >
        <Portatil
          ancho={ancho}
          estilo={{ left: r.left, top: r.top }}
          entrada={-24}
          titulo="sanbenito · AGL · Pedidos"
          capturas={[{ src: "pc-agl-pedido.jpg", desde: 0 }]}
          focos={[
            { en: m.datos - 6, x: ZONAS_PEDIDO.datos.x, y: ZONAS_PEDIDO.datos.y, zoom: 1.9 },
            { en: m.toque - 22, x: ZONAS_PEDIDO.listo.x, y: ZONAS_PEDIDO.listo.y, zoom: 1.7, dur: 18 },
          ]}
        >
          <Toque x={ZONAS_PEDIDO.listo.x * anchoPantalla} y={ZONAS_PEDIDO.listo.y * altoPantalla} en={m.toque} tam={60 * u} />
        </Portatil>
        {/* Aviso de pedido nuevo */}
        <div
          style={{
            position: "absolute",
            left: r.left + ancho * (vertical ? 0.5 : 0.62),
            top: r.top - 40 * u,
            transform: `translate(-50%, ${(1 - llega) * 30 * u}px) scale(${0.7 + llega * 0.3})`,
            opacity: llega * (1 - sale),
            display: "flex",
            alignItems: "center",
            gap: 14 * u,
            padding: `${14 * u}px ${26 * u}px`,
            borderRadius: 999,
            fontFamily: F.texto,
            fontWeight: 600,
            fontSize: 28 * u,
            color: C.lapisNoche,
            backgroundImage: `linear-gradient(105deg, ${C.oroSombra} 0%, ${C.oro} 24%, ${C.oroClaro} 46%, ${C.oro} 70%, ${C.oroSombra} 100%)`,
            boxShadow: `0 ${14 * u}px ${30 * u}px -${10 * u}px rgba(0,0,0,0.6)`,
          }}
        >
          <span style={{ width: 14 * u, height: 14 * u, borderRadius: "50%", background: C.carmesi, boxShadow: `0 0 0 ${6 * u * (1 - ((f - m.llega) % 20) / 20)}px rgba(161,29,51,0.35)` }} />
          Pedido nuevo · Ana Pérez
        </div>
        {/* ¡Listo!: el sello del pedido */}
        <div
          style={{
            position: "absolute",
            left: r.left + ancho * (vertical ? 0.62 : 0.7),
            top: r.top + (ancho / 1.6) * 0.55,
            transform: `translate(-50%, -50%) rotate(-8deg) scale(${1.4 - anim(f, m.toque + 4, 12, 0, 0.4, REBOTE)})`,
            opacity: anim(f, m.toque + 4, 8),
            padding: `${10 * u}px ${28 * u}px`,
            border: `${4 * u}px solid #1d6b3a`,
            borderRadius: 14 * u,
            color: "#1d6b3a",
            background: "rgba(227,243,232,0.92)",
            fontFamily: F.titulo,
            fontWeight: 600,
            fontSize: 56 * u,
            letterSpacing: "0.04em",
          }}
        >
          ¡LISTO!
        </div>
      </Camara>
      <div style={{ position: "absolute", ...texto, opacity: 1 - anim(f, E.pedidos.dur - 24, 20) }}>
        <Bloque
          paso="AGL · Pedidos"
          titulo={["Cada pedido,", "un ticket completo."]}
          sub="Llega al instante con nombre, DNI, celular y domicilio. Un toque en «¡Pedido Listo!» y le avisa por WhatsApp."
          desde={m.llega - 10}
          ancho={texto.width}
          estilo={{ position: "relative" }}
        />
      </div>
    </Escena>
  );
};

/* ================= 8. Ofertas ================= */

const Etiqueta: React.FC<{ foto: string; nombre: string; llevando: string; precio: string; desde: number; estilo: React.CSSProperties }> = ({
  foto,
  nombre,
  llevando,
  precio,
  desde,
  estilo,
}) => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  const t = anim(f, desde, 22);
  return (
    <div
      style={{
        position: "absolute",
        display: "flex",
        alignItems: "center",
        gap: 26 * u,
        padding: `${20 * u}px ${34 * u}px ${20 * u}px ${20 * u}px`,
        borderRadius: 18 * u,
        background: `linear-gradient(${C.papel}, ${C.papel}) padding-box, linear-gradient(135deg, ${C.oroSombra}, ${C.oroClaro}, ${C.oro}, ${C.oroSombra}) border-box`,
        border: `${2 * u}px solid transparent`,
        boxShadow: `inset 0 0 0 ${5 * u}px ${C.papel}, inset 0 0 0 ${6.5 * u}px rgba(201,164,76,0.55), 0 30px 60px -24px rgba(20,0,6,0.6)`,
        transform: `translateX(${(1 - t) * -60 * u}px) rotate(${(1 - t) * -3}deg)`,
        opacity: t,
        ...estilo,
      }}
    >
      <Img src={staticFile(`sanbenito/productos/${foto}`)} style={{ height: 150 * u, filter: "drop-shadow(0 10px 10px rgba(0,0,0,0.25))" }} />
      <div>
        <div style={{ fontFamily: F.texto, fontSize: 26 * u, color: C.tinta }}>{nombre}</div>
        <div
          style={{
            display: "inline-block",
            marginTop: 10 * u,
            padding: `${4 * u}px ${12 * u}px`,
            borderRadius: 8 * u,
            background: `radial-gradient(120% 140% at 30% 0%, rgba(255,255,255,0.18), transparent 55%), ${C.carmesi}`,
            color: C.marfil,
            fontFamily: F.texto,
            fontSize: 22 * u,
          }}
        >
          {llevando}
        </div>
        <div style={{ fontFamily: F.titulo, fontWeight: 600, fontSize: 76 * u, lineHeight: 1, color: C.tinta, marginTop: 6 * u }}>{precio}</div>
      </div>
    </div>
  );
};

export const Ofertas: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.ofertas;
  const afiches = ["yerba-chamigo.webp", "promo-fideos-pure.webp", "pollo-cuarto-trasero.webp"];
  const altoAfiche = 560 * u;
  const centro = vertical ? { x: W / 2, y: H * 0.46 } : { x: W * 0.72, y: H * 0.5 };
  return (
    <Escena duracion={E.ofertas.dur} fondo={<FondoTerciopelo />}>
      <PolvoOro semilla="ofertas" cantidad={22} intensidad={0.7} />
      {afiches.map((a, i) => {
        // cada afiche entra y empuja a los anteriores hacia los costados
        const t = anim(f, m.afiches - ANT + i * 7, 24);
        // el primero queda al centro hasta que llega el segundo y lo corre a su lugar
        const abre = i === 0 ? empuje(f, m.afiches - ANT + 7, 1, 18) : 1;
        const giro = [-9, 0, 9][i];
        const dx = [-1, 0, 1][i] * altoAfiche * (vertical ? 0.42 : 0.46) * abre;
        return (
          <Img
            key={a}
            src={staticFile(`sanbenito/afiches/${a}`)}
            style={{
              position: "absolute",
              height: altoAfiche,
              left: centro.x + dx,
              top: centro.y - altoAfiche / 2 + Math.abs(giro) * 3 * u,
              transform: `translateX(-50%) translateY(${(1 - t) * 80 * u + Math.sin(f / 30 + i) * 6 * u}px) rotate(${giro * t}deg)`,
              opacity: t,
              borderRadius: 10 * u,
              boxShadow: "0 30px 60px -20px rgba(20,0,6,0.7)",
              zIndex: i === 1 ? 2 : 1,
            }}
          />
        );
      })}
      <Bloque
        paso="Ofertas"
        titulo={["Las ofertas", "de la semana."]}
        sub="Y precios por cantidad que el ticket aplica solo."
        desde={m.afiches - 10}
        ancho={vertical ? W - 170 * u : 760 * u}
        estilo={vertical ? { left: 85 * u, top: 150 * u } : { left: 130 * u, top: 150 * u }}
      />
      <Etiqueta
        foto="yerba-chamigo.webp"
        nombre="Yerba mate Chamigo · 500 g"
        llevando="Llevando 2"
        precio="$ 2.690"
        desde={m.etiquetas - ANT}
        estilo={{
          ...(vertical ? { left: 85 * u, top: H - 560 * u } : { left: 130 * u, top: H - 520 * u }),
          translate: `0 ${empuje(f, m.etiquetas + 12, -18 * u)}px`,
        }}
      />
      <Etiqueta
        foto="pollo-cuarto-trasero.webp"
        nombre="Pollo cuarto trasero · 1 kg"
        llevando="Llevando 3"
        precio="$ 9.990"
        desde={m.etiquetas + 12}
        estilo={vertical ? { left: 85 * u, top: H - 330 * u } : { left: 130 * u, top: H - 290 * u }}
      />
    </Escena>
  );
};

/* ================= 9. De día o de noche, y de fiesta ================= */

/** La notebook de esta escena y la del panel AGL están en el mismo lugar: una se vuelve la otra. */
function rectPortatil(W: number, H: number, u: number, vertical: boolean) {
  const ancho = vertical ? W - 140 * u : 1060 * u;
  return { left: vertical ? 70 * u : W - ancho - 120 * u, top: vertical ? H * 0.42 : H / 2 - (ancho / 1.6) / 2 - 40 * u, ancho };
}

const FECHAS = [
  { src: "pc-navidad.jpg", nombre: "Navidad" },
  { src: "pc-patria.jpg", nombre: "25 de Mayo" },
  { src: "pc-halloween.jpg", nombre: "Halloween" },
];

const Confeti: React.FC<{ en: number; x: number; y: number }> = ({ en, x, y }) => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  if (f < en || f > en + 60) return null;
  const t = (f - en) / 30;
  const colores = [C.oroClaro, C.oro, "#74ACDF", "#F7F7F2", C.carmesi, "#2E8A5C"];
  return (
    <>
      {Array.from({ length: 46 }, (_, i) => {
        const a = random(`c${i}`) * Math.PI * 2;
        const v = (300 + random(`v${i}`) * 500) * u;
        const px = x + Math.cos(a) * v * t;
        const py = y + Math.sin(a) * v * t + 500 * u * t * t;
        return (
          <span
            key={i}
            style={{
              position: "absolute",
              left: px,
              top: py,
              width: 12 * u,
              height: 20 * u,
              background: colores[i % colores.length],
              transform: `rotate(${a * 57 + f * 12}deg) scaleY(${Math.cos(f / 3 + i)})`,
              opacity: 1 - Math.max(0, t - 1.2),
            }}
          />
        );
      })}
    </>
  );
};

export const Temas: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.temas;
  const r = rectPortatil(W, H, u, vertical);
  const entreFechas = Math.round((m.fiesta - m.fecha) / 3);
  const fechas = FECHAS.map((x, i) => ({ ...x, en: m.fecha - ANT + i * entreFechas }));
  const icono = anim(f, m.noche - ANT, 20, 0, 1, SUAVE);
  // el botón del sol y la luna, sobre la notebook (donde está en la página)
  const boton = { x: r.left + r.ancho * 0.82, y: r.top + r.ancho * 0.028 + r.ancho * 0.018 + ((r.ancho - r.ancho * 0.036) / 1.6) * 0.035 };
  return (
    <Escena duracion={E.temas.dur} fondo={<FondoLapis deriva={E.temas.desde} />}>
      <PolvoOro semilla="temas" cantidad={24} />
      <Camara
        focos={[
          { en: m.noche - 16, x: boton.x, y: boton.y + 120 * u, zoom: 1.08, dur: 24 },
          { en: m.noche + 22, x: W / 2, y: H / 2, zoom: 1, dur: 30 },
          { en: m.fiesta - 6, x: r.left + r.ancho / 2, y: r.top + r.ancho * 0.3, zoom: 1.05, dur: 30 },
        ]}
      >
        <Portatil
          ancho={r.ancho}
          estilo={{ left: r.left, top: r.top }}
          entrada={m.dia - 16}
          oscuro={f >= m.noche}
          titulo="sanbenito · Productos"
          capturas={[
            { src: "pc-claro-gondola.jpg", desde: 0 },
            // la página clara se vuelve oscura en círculo desde el botón, como en el sitio
            { src: "pc-oscuro-gondola.jpg", desde: m.noche - ANT, circulo: { x: 0.82, y: 0.035 } },
            ...fechas.map((x) => ({ src: x.src, desde: x.en })),
          ]}
        />
        {/* El botón del sol y la luna */}
        <div
          style={{
            position: "absolute",
            left: boton.x - 34 * u,
            top: boton.y - 34 * u,
            width: 68 * u,
            height: 68 * u,
            borderRadius: 18 * u,
            display: "grid",
            placeItems: "center",
            background: "rgba(15,39,71,0.55)",
            backdropFilter: "blur(10px)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 10px 30px rgba(0,0,0,0.4), 0 0 0 1px rgba(255,255,255,0.15)",
            opacity: anim(f, m.dia, 12) * (1 - anim(f, m.fecha - 10, 12)),
            transform: `scale(${1 + anim(f, m.noche - ANT - 4, 6, 0, -0.12) + anim(f, m.noche - ANT + 2, 10, 0, 0.12)})`,
          }}
        >
          <svg viewBox="0 0 24 24" width={36 * u} height={36 * u} fill="none" stroke={C.oro} strokeWidth="1.8" strokeLinecap="round">
            <g style={{ transformOrigin: "12px 12px", transform: `rotate(${icono * 90}deg) scale(${1 - icono})` }} opacity={1 - icono}>
              <circle cx="12" cy="12" r="4.2" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                <line key={a} x1="12" y1="2.6" x2="12" y2="4.6" transform={`rotate(${a} 12 12)`} />
              ))}
            </g>
            <path d="M20 14.5A8 8 0 1 1 9.5 4a6.3 6.3 0 0 0 10.5 10.5Z" opacity={icono} style={{ transformOrigin: "12px 12px", transform: `scale(${icono})` }} />
          </svg>
        </div>
        <Confeti en={m.fiesta - 2} x={r.left + r.ancho / 2} y={r.top + r.ancho * 0.18} />
      </Camara>
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 150 * u, width: W - 170 * u } : { left: 120 * u, top: H / 2 - 260 * u, width: 560 * u }) }}>
          <Aparece desde={m.dia - 10} estilo={{ fontFamily: F.texto, fontSize: 26 * u, letterSpacing: "0.04em", color: C.oro, marginBottom: 22 * u }}>
            A tu gusto
          </Aparece>
          <div style={{ transform: `translateY(${empuje(f, m.fecha - ANT, -12 * u)}px)` }}>
            <Revelar texto="De día" desde={m.dia - ANT} estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: 92 * u, lineHeight: 1.02, color: C.marfil }} />
            <Revelar texto="o de noche," desde={m.noche - ANT} oro estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 92 * u, lineHeight: 1.02 }} />
          </div>
          <Revelar texto="y de fiesta." desde={m.fecha - ANT} estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: 92 * u, lineHeight: 1.02, color: C.marfil }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12 * u, marginTop: 34 * u }}>
            {fechas.map((x, i) => {
              const t = anim(f, x.en, 14);
              const activo = f >= x.en && (i === fechas.length - 1 || f < fechas[i + 1].en);
              return (
                <span
                  key={x.nombre}
                  style={{
                    fontFamily: F.texto,
                    fontSize: 24 * u,
                    padding: `${8 * u}px ${18 * u}px`,
                    borderRadius: 999,
                    border: `1px solid ${activo ? C.oro : "rgba(247,243,234,0.2)"}`,
                    background: activo ? "rgba(201,164,76,0.18)" : "rgba(255,255,255,0.04)",
                    color: C.marfil,
                    opacity: t,
                    transform: `translateY(${(1 - t) * 16 * u}px)`,
                  }}
                >
                  {x.nombre}
                </span>
              );
            })}
          </div>
        </div>
    </Escena>
  );
};

/* ================= 10. El negocio (AGL) ================= */

export const Negocio: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.negocio;
  const r = rectPortatil(W, H, u, vertical);
  // La foto nueva: entra, se le quita el fondo y se vuelve un sólido 3D que gira
  const foto = vertical ? { x: W * 0.5, y: H * 0.6, alto: 640 * u } : { x: W * 0.27, y: H * 0.66, alto: 470 * u };
  const entraFoto = anim(f, m.fotos - ANT, 22);
  const recorte = anim(f, m.recorte - ANT, 26, 0, 1, SUAVE);
  const tres = anim(f, m.tres - 10, 30, 0, 1, SUAVE);
  const altoFoto = foto.alto;
  const anchoFoto = altoFoto * 0.72;
  const texto = vertical ? { left: 85 * u, top: 150 * u, width: W - 170 * u } : { left: 120 * u, top: 130 * u, width: 560 * u };
  return (
    <Escena duracion={E.negocio.dur} fondo={<FondoMarfil />}>
      <Camara
        focos={[
          { en: m.precios - 10, x: r.left + r.ancho * 0.5, y: r.top + r.ancho * 0.3, zoom: 1.06, dur: 30 },
          { en: m.fotos - 12, x: foto.x, y: foto.y, zoom: 1.06, dur: 30 },
          { en: m.tres + 30, x: W / 2, y: H / 2, zoom: 1, dur: 40 },
        ]}
      >
        <Portatil
          ancho={r.ancho}
          estilo={{ left: r.left, top: r.top + (vertical ? empuje(f, m.fotos - ANT - 6, 1150 * u, 26) : 0) }}
          entrada={-30}
          titulo="sanbenito · AGL"
          capturas={[
            { src: "pc-agl-pedidos.jpg", desde: 0 },
            { src: "pc-agl-precios.jpg", desde: m.precios - ANT },
            { src: "pc-agl-foto.jpg", desde: m.tres - ANT },
          ]}
          focos={[
            { en: m.precios, x: 0.42, y: 0.3, zoom: 1.35 },
            { en: m.fotos - 10, x: 0.5, y: 0.5, zoom: 1, dur: 18 },
          ]}
        />
        {/* La foto del celular del dueño, sobre fondo blanco… */}
        <div
          style={{
            position: "absolute",
            left: foto.x - anchoFoto / 2,
            top: foto.y - altoFoto / 2,
            width: anchoFoto,
            height: altoFoto,
            opacity: entraFoto,
            transform: `translateY(${(1 - entraFoto) * 60 * u}px) rotate(${(1 - entraFoto) * -6 + (1 - recorte) * -2}deg)`,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              borderRadius: 18 * u,
              background: "#fff",
              boxShadow: `0 30px 60px -20px rgba(31,27,22,${0.4 * (1 - recorte)})`,
              opacity: 1 - recorte,
              border: `${10 * u}px solid #fff`,
            }}
          />
          {/* …que se recorta: el fondo se va detrás de una línea dorada */}
          <Img
            src={staticFile("sanbenito/fotos/aceite-morixe-original.jpg")}
            style={{ position: "absolute", inset: 12 * u, width: `calc(100% - ${24 * u}px)`, height: `calc(100% - ${24 * u}px)`, objectFit: "cover", clipPath: `inset(${recorte * 100}% 0 0 0)`, opacity: 1 - tres }}
          />
          <Img
            src={staticFile("sanbenito/productos/aceite-de-girasol-morixe-900-ml.webp")}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              height: "88%",
              transform: "translate(-50%, -50%)",
              clipPath: `inset(0 0 ${(1 - recorte) * 100}% 0)`,
              filter: "drop-shadow(0 20px 20px rgba(31,27,22,0.3))",
              opacity: 1 - tres,
            }}
          />
          {recorte > 0 && recorte < 1 && (
            <div style={{ position: "absolute", left: -10 * u, right: -10 * u, top: `${recorte * 100}%`, height: 3 * u, background: `linear-gradient(90deg, transparent, ${C.oroClaro}, ${C.oro}, ${C.oroClaro}, transparent)`, boxShadow: `0 0 18px ${C.oro}` }} />
          )}
          {/* …y la foto recortada se vuelve un sólido que gira */}
          {tres > 0 && (
            <div style={{ position: "absolute", left: -anchoFoto * 0.4, top: -altoFoto * 0.1, opacity: tres }}>
              <ProductoGiratorio ancho={Math.round(anchoFoto * 1.8)} alto={Math.round(altoFoto * 1.2)} pieza={{ archivo: "aceite-de-girasol-morixe-900-ml.webp", forma: "cilindro" }} aparece={tres} />
            </div>
          )}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: -64 * u, textAlign: "center", fontFamily: F.texto, fontSize: 24 * u, color: C.tinta2, opacity: entraFoto }}>
            {tres > 0.5 ? "Así se ve en la tienda, en 3D" : recorte > 0.5 ? "Fondo quitado automáticamente" : "Foto nueva desde el celular"}
          </div>
        </div>
      </Camara>
      <div style={{ position: "absolute", ...texto, transform: `translateY(${vertical ? 0 : empuje(f, m.fotos - ANT, -20 * u)}px)` }}>
          <Bloque
            paso="AGL · El panel del negocio"
            titulo={["Precios, ofertas", "y fotos nuevas."]}
            sub="Cada foto se recorta sola y aparece en 3D, igual que en la tienda."
            claro
            desde={m.panel - 10}
            ancho={texto.width}
            estilo={{ position: "relative" }}
          />
        </div>
    </Escena>
  );
};

/* ================= 11. Ubicación ================= */

const Pin: React.FC<{ x: number; y: number; en: number; tam: number }> = ({ x, y, en, tam }) => {
  const f = useCurrentFrame();
  const t = anim(f, en, 20);
  const onda = anim(f, en + 10, 40, 0, 1, SUAVE);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - tam * 1.4,
          top: y - tam * 0.35,
          width: tam * 2.8,
          height: tam * 0.7,
          borderRadius: "50%",
          border: `2px solid ${C.oroClaro}`,
          transform: `scale(${0.2 + onda * 1.4})`,
          opacity: f >= en + 10 ? (1 - onda) * 0.8 : 0,
        }}
      />
      <svg
        width={tam}
        height={tam * 1.35}
        viewBox="0 0 40 54"
        style={{ position: "absolute", left: x - tam / 2, top: y - tam * 1.35, transform: `translateY(${(1 - t) * -60}px)`, opacity: t, filter: "drop-shadow(0 8px 8px rgba(0,0,0,0.45))" }}
      >
        <defs>
          <linearGradient id="pinOro" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={C.oroClaro} />
            <stop offset="0.5" stopColor={C.oro} />
            <stop offset="1" stopColor={C.oroSombra} />
          </linearGradient>
        </defs>
        <path d="M20 53 C20 53 2 32 2 20 A18 18 0 1 1 38 20 C38 32 20 53 20 53 Z" fill="url(#pinOro)" />
        <circle cx="20" cy="20" r="7" fill={C.lapisNoche} />
      </svg>
    </>
  );
};

export const Ubicacion: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.ubicacion;
  const mapa = vertical ? { left: 60 * u, top: H * 0.36, width: W - 120 * u, height: H * 0.5 } : { left: W * 0.44, top: H * 0.16, width: W * 0.5, height: H * 0.68 };
  const a = { x: mapa.width * 0.26, y: mapa.height * 0.56 };
  const b = { x: mapa.width * 0.76, y: mapa.height * 0.42 };
  const dibujo = anim(f, 8, 60, 0, 1, SUAVE);
  const ruta = anim(f, m.pinB + 10, 40, 0, 1, SUAVE);
  const caminos = [
    `M0 ${mapa.height * 0.7} C ${mapa.width * 0.3} ${mapa.height * 0.62}, ${mapa.width * 0.6} ${mapa.height * 0.5}, ${mapa.width} ${mapa.height * 0.38}`,
    `M${mapa.width * 0.15} 0 C ${mapa.width * 0.2} ${mapa.height * 0.4}, ${mapa.width * 0.3} ${mapa.height * 0.7}, ${mapa.width * 0.22} ${mapa.height}`,
    `M${mapa.width * 0.7} 0 C ${mapa.width * 0.72} ${mapa.height * 0.3}, ${mapa.width * 0.82} ${mapa.height * 0.6}, ${mapa.width * 0.9} ${mapa.height}`,
    `M0 ${mapa.height * 0.25} C ${mapa.width * 0.35} ${mapa.height * 0.3}, ${mapa.width * 0.55} ${mapa.height * 0.2}, ${mapa.width} ${mapa.height * 0.12}`,
  ];
  const etiqueta = (p: { x: number; y: number }, pueblo: string, calle: string, en: number) => {
    const t = anim(f, en + 6, 20);
    return (
      <div style={{ position: "absolute", left: p.x, top: p.y + 22 * u, transform: `translateX(-50%) translateY(${(1 - t) * 16 * u}px)`, opacity: t, textAlign: "center", whiteSpace: "nowrap" }}>
        <Revelar texto={pueblo} desde={en + 4} estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: 58 * u, color: C.marfil, lineHeight: 1.05 }} />
        <div style={{ fontFamily: F.texto, fontSize: 28 * u, color: "rgba(247,243,234,0.75)", marginTop: 6 * u }}>{calle}</div>
      </div>
    );
  };
  // la cámara va a cada sucursal cuando se la nombra
  const focos = [
    { en: m.pinA - 12, x: mapa.left + a.x, y: mapa.top + a.y, zoom: 1.14, dur: 30 },
    { en: m.pinB - 12, x: mapa.left + b.x, y: mapa.top + b.y, zoom: 1.14, dur: 34 },
    { en: m.pinB + 40, x: W / 2, y: H / 2, zoom: 1, dur: 40 },
  ];
  return (
    <Escena duracion={E.ubicacion.dur} fondo={<FondoLapis deriva={E.ubicacion.desde} />}>
      <PolvoOro semilla="ubicacion" cantidad={22} />
      <Camara focos={focos}>
        <div style={{ position: "absolute", ...mapa }}>
          <svg width={mapa.width} height={mapa.height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            {Array.from({ length: 9 }, (_, i) => (
              <line key={`v${i}`} x1={(mapa.width / 8) * i} y1={0} x2={(mapa.width / 8) * i} y2={mapa.height * dibujo} stroke={C.oro} strokeOpacity={0.12} strokeWidth={1} />
            ))}
            {Array.from({ length: 6 }, (_, i) => (
              <line key={`h${i}`} x1={0} y1={(mapa.height / 5) * i} x2={mapa.width * dibujo} y2={(mapa.height / 5) * i} stroke={C.oro} strokeOpacity={0.12} strokeWidth={1} />
            ))}
            {caminos.map((d, i) => (
              <path key={i} d={d} fill="none" stroke={C.oro} strokeOpacity={0.45} strokeWidth={i === 0 ? 2.5 * u : 1.4 * u} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - anim(f, 10 + i * 6, 50, 0, 1, SUAVE)} />
            ))}
            <path
              d={`M${a.x} ${a.y} Q ${(a.x + b.x) / 2} ${Math.min(a.y, b.y) - mapa.height * 0.18} ${b.x} ${b.y}`}
              fill="none"
              stroke={C.oroClaro}
              strokeWidth={3 * u}
              strokeDasharray={`${10 * u} ${12 * u}`}
              strokeDashoffset={-f * 0.8}
              opacity={ruta}
              style={{ clipPath: `inset(0 ${(1 - ruta) * 100}% 0 0)` }}
            />
          </svg>
          <Pin x={a.x} y={a.y} en={m.pinA - ANT} tam={54 * u} />
          <Pin x={b.x} y={b.y} en={m.pinB - ANT} tam={54 * u} />
          {etiqueta(a, "Las Catitas", "Emilio Civit 93", m.pinA - ANT)}
          {etiqueta(b, "La Dormida", "Remo Falsiani 55", m.pinB - ANT)}
        </div>
      </Camara>
      <Bloque
          paso="Dónde estamos"
          titulo={["Te esperamos."]}
          sub="Pasá a retirar tu pedido por cualquiera de nuestras dos sucursales, en Mendoza."
          desde={6}
          ancho={vertical ? W - 170 * u : 620 * u}
          estilo={vertical ? { left: 85 * u, top: 170 * u } : { left: 130 * u, top: H / 2 - 200 * u }}
        />
    </Escena>
  );
};

/* ================= 11 bis. Tu opinión ================= */

export const Opiniones: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.opiniones;
  const { alto, pos } = lugarTel(W, H, u, vertical);
  const p5 = puntoTel(alto, Z.estrella5.x, Z.estrella5.y);
  const pChip = puntoTel(alto, Z.chipAtencion.x, Z.chipAtencion.y);
  const excelente = anim(f, m.estrellas + 26, 14);
  return (
    <Escena duracion={E.opiniones.dur} fondo={<FondoLapis deriva={E.opiniones.desde} />}>
      <PolvoOro semilla="opiniones" cantidad={34} />
      <Telefono
        alto={alto}
        estilo={pos}
        entrada={m.pregunta - 18}
        giros={[{ en: m.estrellas, y: -6, x: 2 }]}
        capturas={[
          { src: "tel-opinion.jpg", desde: 0 },
          { src: "tel-opinion-5.jpg", desde: m.estrellas + 4, fundido: true },
          { src: "tel-opinion-chips.jpg", desde: m.gusto - ANT - 6 },
          { src: "tel-opinion-gracias.jpg", desde: m.mejorar + 34 },
        ]}
        focos={[
          { en: m.estrellas - 14, x: 0.6, y: 0.48, zoom: 1.3, dur: 16 },
          { en: m.gusto - 10, x: 0.4, y: 0.3, zoom: 1.12, dur: 18 },
          { en: m.mejorar + 34, x: 0.5, y: 0.5, zoom: 1, dur: 18 },
        ]}
      >
        <Toque x={p5.x} y={p5.y} en={m.estrellas - 2} tam={80 * u} />
        <Toque x={pChip.x} y={pChip.y} en={m.gusto - 2} tam={80 * u} />
      </Telefono>
      <div style={{ position: "absolute", ...(vertical ? { left: 85 * u, top: 150 * u, width: W - 170 * u } : { left: 130 * u, top: H / 2 - 300 * u, width: 700 * u }) }}>
        <Bloque
          paso="Tu opinión"
          titulo={["Contanos", "qué te pareció."]}
          sub={vertical ? undefined : "Estrellas, lo que más te gustó y lo que podemos mejorar. Lo lee el dueño."}
          desde={m.pregunta - 12}
          ancho={vertical ? W - 170 * u : 700 * u}
          estilo={{ position: "relative" }}
        />
        <div style={{ marginTop: (vertical ? 30 : 40) * u, display: "flex", alignItems: "center", gap: 24 * u, flexWrap: "wrap" }}>
          <Estrellas en={m.estrellas - ANT} tam={(vertical ? 92 : 104) * u} gap={10 * u} />
          <span style={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 54 * u, color: C.oroClaro, opacity: excelente, transform: `translateX(${(1 - excelente) * -20 * u}px)` }}>
            ¡Excelente!
          </span>
        </div>
        {!vertical && (
          <div style={{ marginTop: 34 * u, display: "flex", flexDirection: "column", gap: 16 * u }}>
            <Etiquetas
              elegido={0}
              items={[
                { texto: "Lo mejor: la atención", en: m.gusto - ANT },
                { texto: "Los precios", en: m.gusto + 6 },
              ]}
            />
            <Etiquetas elegido={0} items={[{ texto: "Para mejorar: los horarios", en: m.mejorar - ANT }]} />
          </div>
        )}
      </div>
    </Escena>
  );
};

/* ================= 12. Cierre ================= */

export const Cierre: React.FC = () => {
  const f = useCurrentFrame();
  const { u, vertical } = useDisenio();
  const m = M.cierre;
  const tam = (vertical ? 170 : 186) * u;
  const pasos = ["Elegí", "Armá tu ticket", "Retirá"];
  const final = E.cierre.dur - 40;
  const apagado = anim(f, final, 40, 0, 1, SUAVE);
  const base = m.eslogan + 26;
  // cada paso entra y empuja el bloque hacia arriba
  const sube = pasos.reduce((s, _, i) => s + empuje(f, base + i * 14, -6 * u, 14), 0);
  return (
    <Escena duracion={E.cierre.dur} fondo={<FondoLapis deriva={E.cierre.desde} />}>
      <PolvoOro semilla="cierre" cantidad={50} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", flexDirection: "column", textAlign: "center", opacity: 1 - apagado, transform: `translateY(${sube}px)` }}>
        <div style={{ fontFamily: F.titulo, fontWeight: 500, fontSize: tam, lineHeight: 1.05, color: C.marfil, whiteSpace: "nowrap" }}>
          {"San Benito".split("").map((l, i) => {
            const t = anim(f, m.letras - 8 + i * 2.2, 30);
            return (
              <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "top", paddingTop: "0.05em" }}>
                <span style={{ display: "inline-block", transform: `translateY(${(1 - t) * 105}%)`, opacity: t }}>{l === " " ? "\u00a0" : l}</span>
              </span>
            );
          })}
        </div>
        <Revelar texto="Tu mejor elección" desde={m.eslogan - ANT} oro estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: tam * 0.36 }} />
        <Filete desde={m.eslogan + 10} ancho={(vertical ? 420 : 520) * u} estilo={{ margin: `${40 * u}px 0` }} />
        <div style={{ display: "flex", alignItems: "center", gap: 26 * u, flexWrap: "wrap", justifyContent: "center" }}>
          {pasos.map((p, i) => {
            const t = anim(f, base + i * 14, 18);
            return (
              <React.Fragment key={p}>
                {i > 0 && <span style={{ width: 10 * u, height: 10 * u, transform: "rotate(45deg)", background: C.oro, opacity: t }} />}
                <span style={{ fontFamily: F.titulo, fontWeight: 500, fontSize: (vertical ? 58 : 62) * u, color: C.marfil, opacity: t, transform: `translateY(${(1 - t) * 16 * u}px)` }}>{p}</span>
              </React.Fragment>
            );
          })}
        </div>
        {/* "¡Entrá ya a…!": la invitación y la dirección de la página aparecen cuando la voz las dice */}
        <Aparece desde={Math.max(m.cta - ANT, base + 30)} estilo={{ fontFamily: F.titulo, fontStyle: "italic", fontWeight: 500, fontSize: 50 * u, color: C.oroClaro, marginTop: 40 * u }}>
          ¡Entrá ya!
        </Aparece>
        <Aparece
          desde={Math.max(m.url - ANT, base + 40)}
          estilo={{
            fontFamily: F.texto,
            fontWeight: 600,
            fontSize: (vertical ? 38 : 42) * u,
            color: C.lapisNoche,
            marginTop: 18 * u,
            letterSpacing: "0.01em",
            padding: `${18 * u}px ${44 * u}px`,
            borderRadius: 999,
            backgroundImage: `linear-gradient(105deg, ${C.oroSombra} 0%, ${C.oro} 24%, ${C.oroClaro} 46%, ${C.oro} 70%, ${C.oroSombra} 100%)`,
            boxShadow: `0 ${14 * u}px ${30 * u}px -${10 * u}px rgba(0,0,0,0.55)`,
          }}
        >
          san-benito-web.netlify.app
        </Aparece>
        <Aparece
          desde={Math.max(m.url - ANT, base + 40) + 18}
          estilo={{ fontFamily: F.texto, fontSize: 28 * u, lineHeight: 1.6, color: "rgba(247,243,234,0.72)", marginTop: 22 * u, display: "flex", flexDirection: vertical ? "column" : "row", gap: vertical ? 0 : 30 * u, alignItems: "center" }}
        >
          <span>Las Catitas · Emilio Civit 93</span>
          {!vertical && <span style={{ color: C.oro }}>|</span>}
          <span>La Dormida · Remo Falsiani 55</span>
        </Aparece>
      </AbsoluteFill>
    </Escena>
  );
};

// ENTRA se usa en las piezas de apoyo
void ENTRA;

/* ================= 11 bis. Frutas y verduras (la página en primer plano) ================= */

/** Pastilla dorada que entra con un saltito cuando la voz la nombra. */
const PastillaOro: React.FC<{ texto: string; desde: number; estilo: React.CSSProperties }> = ({ texto, desde, estilo }) => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  const t = anim(f, desde - ANT, 18, 0, 1, REBOTE);
  return (
    <div
      style={{
        position: "absolute",
        padding: `${16 * u}px ${30 * u}px`,
        borderRadius: 999,
        background: `linear-gradient(180deg, ${C.oroClaro} 0%, ${C.oro} 55%, #A9822F 100%)`,
        boxShadow: "0 22px 44px -16px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.6)",
        fontFamily: F.texto,
        fontWeight: 600,
        fontSize: 34 * u,
        color: C.tinta,
        whiteSpace: "nowrap",
        opacity: t,
        transform: `translateY(${(1 - t) * 26 * u}px) scale(${0.85 + t * 0.15})`,
        ...estilo,
      }}
    >
      {texto}
    </div>
  );
};

/**
 * La sección «Frutas y verduras» de la página, grande, en una ventana de navegador (o a lo alto del
 * vertical): entra inclinada, baja hasta el producto y va cambiando de fruta o verdura —con su color de
 * fondo— cuando la voz nombra cada cosa. Capturas: scripts/capturas-verduras.mjs.
 */
export const Verduras: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.verduras;
  const tipo = vertical ? "tel" : "pc";
  const ancho = vertical ? W * 0.9 : W * 0.8;
  const alto = vertical ? H * 0.8 : H * 0.84;
  const barra = 58 * u;
  const imgAlto = ancho * (vertical ? 2558 / 1080 : 1724 / 1920);
  const recorrido = Math.max(0, imgAlto - (alto - barra));
  // Arriba se ve el título y el cartel; cuando nombra las frutas, baja hasta el producto y el precio
  const baja = anim(f, m.frutas - 6, 46, 0, 1, SUAVE) * recorrido * (vertical ? 0.36 : 0.62);
  const entra = anim(f, -6, 30);
  const cambios = [0, m.frutas + 22, m.semana - 4, m.proximo - 2];
  return (
    <Escena duracion={E.verduras.dur} fondo={<FondoLapis deriva={0.4} />}>
      <PolvoOro semilla="verduras" cantidad={20} intensidad={0.6} />
      <div
        style={{
          position: "absolute",
          left: (W - ancho) / 2,
          top: (H - alto) / 2 + (vertical ? -10 * u : 18 * u),
          width: ancho,
          height: alto,
          borderRadius: 26 * u,
          overflow: "hidden",
          background: "#FBF7EE",
          boxShadow: "0 50px 120px -30px rgba(0,0,0,0.75), 0 0 0 1px rgba(241,221,160,0.35)",
          transform: `perspective(${2400 * u}px) translateY(${(1 - entra) * 120 * u}px) rotateX(${(1 - entra) * 16}deg) scale(${0.92 + entra * 0.08 + anim(f, 20, 180, 0, 0.025, SUAVE)})`,
          opacity: entra,
        }}
      >
        {/* Barra del navegador con la dirección de la página */}
        <div style={{ height: barra, display: "flex", alignItems: "center", gap: 10 * u, padding: `0 ${22 * u}px`, background: "#EDE7DA", borderBottom: "1px solid rgba(31,27,22,0.1)" }}>
          {["#E0675A", "#E8B54A", "#62B46A"].map((c) => (
            <span key={c} style={{ width: 14 * u, height: 14 * u, borderRadius: "50%", background: c }} />
          ))}
          <span
            style={{
              margin: "0 auto",
              padding: `${7 * u}px ${26 * u}px`,
              borderRadius: 999,
              background: "rgba(255,255,255,0.8)",
              fontFamily: F.texto,
              fontSize: 22 * u,
              color: C.tinta2,
            }}
          >
            san-benito-web.netlify.app
          </span>
        </div>
        <div style={{ position: "relative", height: alto - barra, overflow: "hidden" }}>
          {cambios.map((desde, i) => (
            <Img
              key={i}
              src={staticFile(`sanbenito/capturas/verduras-${tipo}-${i + 1}.jpg`)}
              style={{
                position: "absolute",
                left: 0,
                top: -baja,
                width: ancho,
                height: imgAlto,
                opacity: i === 0 ? 1 : anim(f, desde, 12, 0, 1, SUAVE),
              }}
            />
          ))}
        </div>
      </div>
      <PastillaOro
        texto="Llegan todos los jueves"
        desde={m.jueves}
        estilo={vertical ? { left: 70 * u, top: 66 * u } : { left: W * 0.055, top: H * 0.2 }}
      />
      <PastillaOro
        texto="¡Aprovechalas toda la semana!"
        desde={m.semana}
        estilo={vertical ? { right: 70 * u, bottom: 56 * u } : { right: W * 0.055, bottom: H * 0.2 }}
      />
    </Escena>
  );
};

/* ================= 11 ter. Bebidas (la vitrina en arco, en modo oscuro) ================= */

/**
 * La vitrina de bebidas de la página, en una ventana de navegador (o a lo alto del vertical), con la
 * luz de escenario del modo oscuro: las bebidas se deslizan cuando la voz dice «deslizá», un toque
 * en la del medio y aparece su detalle —del color de la bebida, con el precio— cuando dice «tocá».
 * Capturas: scripts/capturas-bebidas.mjs.
 */
export const Bebidas: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.bebidas;
  const tipo = vertical ? "tel" : "pc";
  const ancho = vertical ? W * 0.9 : W * 0.8;
  const imgAlto = ancho * (vertical ? 768 / 432 : 900 / 1600);
  const barra = 58 * u;
  const alto = imgAlto + barra;
  const entra = anim(f, -6, 30);
  // Dos pasos de la curva: el dedo pasa de derecha a izquierda y la curva cambia con un fundido corto
  const pasos = [m.desliza, m.desliza + 18];
  const cambio = (desde: number) => anim(f, desde + 4, 7, 0, 1, SUAVE);
  const toque = m.toque + 6;
  const detalle = anim(f, toque + 4, 8, 0, 1, SUAVE);
  const onda = anim(f, toque - 4, 20);
  return (
    <Escena duracion={E.bebidas.dur} fondo={<FondoLapis deriva={0.5} />}>
      <PolvoOro semilla="bebidas" cantidad={18} intensidad={0.55} />
      <div
        style={{
          position: "absolute",
          left: (W - ancho) / 2,
          top: (H - alto) / 2 + (vertical ? 0 : 10 * u),
          width: ancho,
          height: alto,
          borderRadius: 26 * u,
          overflow: "hidden",
          background: "#08090B",
          boxShadow: "0 50px 120px -30px rgba(0,0,0,0.8), 0 0 0 1px rgba(241,221,160,0.3)",
          transform: `perspective(${2400 * u}px) translateY(${(1 - entra) * 120 * u}px) rotateX(${(1 - entra) * 16}deg) scale(${0.92 + entra * 0.08 + anim(f, 20, 200, 0, 0.02, SUAVE)})`,
          opacity: entra,
        }}
      >
        <div style={{ height: barra, display: "flex", alignItems: "center", gap: 10 * u, padding: `0 ${22 * u}px`, background: "#1B1D22", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
          {["#E0675A", "#E8B54A", "#62B46A"].map((c) => (
            <span key={c} style={{ width: 14 * u, height: 14 * u, borderRadius: "50%", background: c }} />
          ))}
          <span
            style={{
              margin: "0 auto",
              padding: `${7 * u}px ${26 * u}px`,
              borderRadius: 999,
              background: "rgba(255,255,255,0.1)",
              fontFamily: F.texto,
              fontSize: 22 * u,
              color: "rgba(246,241,232,0.8)",
            }}
          >
            san-benito-web.netlify.app
          </span>
        </div>
        <div style={{ position: "relative", height: imgAlto, overflow: "hidden" }}>
          {[1, 2, 3].map((n, i) => (
            <Img
              key={n}
              src={staticFile(`sanbenito/capturas/bebidas-${tipo}-arco-${n}.jpg`)}
              style={{ position: "absolute", inset: 0, width: ancho, height: imgAlto, opacity: i === 0 ? 1 : cambio(pasos[i - 1]) }}
            />
          ))}
          <Img
            src={staticFile(`sanbenito/capturas/bebidas-${tipo}-detalle.jpg`)}
            style={{ position: "absolute", inset: 0, width: ancho, height: imgAlto, opacity: detalle, transform: `scale(${1.06 - detalle * 0.06})` }}
          />
          {/* El dedo que desliza la curva (de derecha a izquierda) */}
          {pasos.map((desde) => {
            const t = anim(f, desde - 6, 16, 0, 1, SUAVE);
            if (f < desde - 6 || f > desde + 12) return null;
            return (
              <div
                key={desde}
                style={{
                  position: "absolute",
                  left: `${62 - t * 26}%`,
                  top: vertical ? "44%" : "52%",
                  width: 96 * u,
                  height: 96 * u,
                  marginLeft: -48 * u,
                  marginTop: -48 * u,
                  borderRadius: "50%",
                  background: "radial-gradient(circle, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.18) 60%, transparent 72%)",
                  boxShadow: "0 0 0 2px rgba(255,255,255,0.5)",
                  opacity: Math.sin(Math.PI * t),
                }}
              />
            );
          })}
          {/* El toque en la bebida del medio */}
          {f >= toque - 4 && f < toque + 22 && (
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: vertical ? "44%" : "52%",
                width: 150 * u,
                height: 150 * u,
                marginLeft: -75 * u,
                marginTop: -75 * u,
                borderRadius: "50%",
                border: `${4 * u}px solid rgba(255,255,255,0.85)`,
                background: "rgba(255,255,255,0.18)",
                opacity: 1 - onda,
                transform: `scale(${0.4 + onda * 0.9})`,
              }}
            />
          )}
        </div>
      </div>
      <PastillaOro
        texto="Deslizá para elegir"
        desde={m.desliza}
        estilo={vertical ? { left: 70 * u, top: 48 * u } : { left: W * 0.055, top: H * 0.16 }}
      />
      <PastillaOro
        texto="Tocala y mirá su precio"
        desde={m.precio}
        estilo={vertical ? { right: 70 * u, bottom: 40 * u } : { right: W * 0.055, bottom: H * 0.14 }}
      />
    </Escena>
  );
};

/* ================= 11 quater. Helados (la bandeja giratoria de Mundo Helado) ================= */

/** Encuadre dentro de la toma: [cuadro, x, y (fracciones de la toma), zoom, duración]. */
type Foco = [number, number, number, number, number];
const FOCOS_HELADOS: Record<"pc" | "tel", (m: typeof M.helados) => Foco[]> = {
  // En «sabores» la cámara deja los sabores y el precio por encima de los subtítulos
  pc: (m) => [
    [m.gira - 12, 0.5, 0.5, 1.24, 22],
    [m.sabores - 30, 0.5, 0.6, 1.06, 26],
    [m.agregar - 14, 0.26, 0.66, 1.3, 14],
    [m.agregar + 2, 0.5, 0.5, 1, 20],
  ],
  tel: (m) => [
    [m.gira - 12, 0.5, 0.36, 1.22, 22],
    [m.sabores - 30, 0.5, 0.56, 1.04, 26],
    [m.agregar - 14, 0.5, 0.62, 1.2, 14],
    [m.agregar + 2, 0.5, 0.5, 1, 20],
  ],
};

/**
 * La sección de helados de la página, filmada cuadro por cuadro (scripts/capturas-helados.mjs) y puesta
 * en una ventana de navegador: la bandeja gira sola cuando la voz dice «helados», el dedo la arrastra
 * en «girá», la cámara baja a los sabores grandes con su precio y termina en el toque de AGREGAR, que
 * manda el balde al ticket. Principios de animación (skills motion-design y video-motion-graphics):
 * anticipación en la entrada de la ventana, puesta en escena con la cámara que sigue al dedo,
 * continuidad en las pastillas que pasan y vuelven, y una acción secundaria en el ticket que late.
 */
export const Helados: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.helados;
  const tipo = vertical ? "tel" : "pc";
  // En el vertical la ventana va arriba y un poco más chica: abajo quedan los subtítulos y la pastilla
  const ancho = vertical ? W * 0.78 : W * 0.76;
  const imgAlto = ancho * (vertical ? 768 / 432 : 900 / 1600);
  const barra = 58 * u;
  const alto = imgAlto + barra;
  // Anticipación: la ventana baja apenas antes de subir a su lugar
  const antes = anim(f, -6, 8, 0, 1, SUAVE) * (1 - anim(f, 2, 26, 0, 1, ENTRA));
  const entra = anim(f, -2, 30, 0, 1, ENTRA);
  // Cámara dentro de la toma
  let c = { x: 0.5, y: 0.5, z: 1 };
  for (const [en, x, y, z, dur] of FOCOS_HELADOS[tipo](m)) {
    const t = anim(f, en, dur, 0, 1, SUAVE);
    c = { x: c.x + (x - c.x) * t, y: c.y + (y - c.y) * t, z: c.z + (z - c.z) * t };
  }
  const tx = Math.min(0, Math.max(ancho - ancho * c.z, ancho / 2 - c.x * ancho * c.z));
  const ty = Math.min(0, Math.max(imgAlto - imgAlto * c.z, imgAlto / 2 - c.y * imgAlto * c.z));
  // El dedo (dónde estaba en cada cuadro de la toma)
  const lista = (PUNTERO as Record<string, ([number, number, number] | null)[]>)[tipo] ?? [];
  const pto = lista[Math.max(0, Math.min(lista.length - 1, Math.round(f)))];
  const visible = (k: number) => lista[k] != null;
  let entraDedo = 0;
  for (let k = 0; k < 6; k++) if (visible(Math.round(f) - k) && visible(Math.round(f) + k)) entraDedo = Math.max(entraDedo, 1 - k / 6);
  const soltar = m.agregar - 1;
  const onda = anim(f, soltar, 20, 0, 1, ENTRA);
  // Acción secundaria: el botón del ticket late cuando llega el balde
  const late = anim(f, m.agregar + 8, 8, 0, 1, SUAVE) * (1 - anim(f, m.agregar + 16, 14, 0, 1, SUAVE));
  const ticket = vertical ? { x: 0.47, y: 0.028 } : { x: 0.806, y: 0.034 };
  return (
    <Escena duracion={E.helados.dur} fondo={<FondoLapis deriva={0.45} />}>
      <PolvoOro semilla="helados" cantidad={20} intensidad={0.6} />
      <div
        style={{
          position: "absolute",
          left: (W - ancho) / 2,
          top: vertical ? 40 * u : (H - alto) / 2 - 6 * u,
          width: ancho,
          height: alto,
          borderRadius: 26 * u,
          overflow: "hidden",
          background: "#F7F3EA",
          boxShadow: "0 50px 120px -30px rgba(0,0,0,0.8), 0 0 0 1px rgba(241,221,160,0.35)",
          transform: `perspective(${2400 * u}px) translateY(${(1 - entra) * 130 * u + antes * 14 * u}px) rotateX(${(1 - entra) * 16}deg) scale(${0.9 + entra * 0.1 - antes * 0.015 + anim(f, 24, 200, 0, 0.02, SUAVE)})`,
          opacity: anim(f, -6, 14, 0, 1, SUAVE),
        }}
      >
        <div style={{ height: barra, display: "flex", alignItems: "center", gap: 10 * u, padding: `0 ${22 * u}px`, background: "#EDE7DA", borderBottom: "1px solid rgba(31,27,22,0.1)" }}>
          {["#E0675A", "#E8B54A", "#62B46A"].map((col) => (
            <span key={col} style={{ width: 14 * u, height: 14 * u, borderRadius: "50%", background: col }} />
          ))}
          <span
            style={{
              margin: "0 auto",
              padding: `${7 * u}px ${26 * u}px`,
              borderRadius: 999,
              background: "rgba(255,255,255,0.8)",
              fontFamily: F.texto,
              fontSize: 22 * u,
              color: C.tinta2,
            }}
          >
            san-benito-web.netlify.app/#helados
          </span>
        </div>
        <div style={{ position: "relative", height: imgAlto, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, top: 0, width: ancho, height: imgAlto, transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${c.z})` }}>
            <OffthreadVideo src={staticFile(`sanbenito/capturas/helados-${tipo}.mp4`)} muted style={{ position: "absolute", inset: 0, width: ancho, height: imgAlto }} />
            {/* El ticket del encabezado late cuando recibe el balde */}
            {late > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: ticket.x * ancho,
                  top: ticket.y * imgAlto,
                  width: 150 * u,
                  height: 150 * u,
                  marginLeft: -75 * u,
                  marginTop: -75 * u,
                  borderRadius: "50%",
                  border: `${4 * u}px solid ${C.oroClaro}`,
                  opacity: late * 0.9,
                  transform: `scale(${0.4 + anim(f, m.agregar + 8, 22, 0, 1, ENTRA) * 0.9})`,
                }}
              />
            )}
            {/* El dedo: se acerca, aprieta (se achica y brilla) y se va */}
            {pto && entraDedo > 0 && (
              <div
                style={{
                  position: "absolute",
                  left: pto[0] * ancho,
                  top: pto[1] * imgAlto,
                  width: 96 * u,
                  height: 96 * u,
                  marginLeft: -48 * u,
                  marginTop: -48 * u,
                  borderRadius: "50%",
                  background: pto[2]
                    ? "radial-gradient(circle, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0.3) 58%, transparent 72%)"
                    : "radial-gradient(circle, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.15) 60%, transparent 72%)",
                  boxShadow: `0 0 0 ${2 * u}px rgba(255,255,255,0.6), 0 ${10 * u}px ${30 * u}px rgba(0,0,0,0.25)`,
                  opacity: entraDedo,
                  transform: `scale(${(pto[2] ? 0.82 : 1) * (0.7 + entraDedo * 0.3)})`,
                }}
              />
            )}
            {/* La onda del toque en AGREGAR */}
            {f >= soltar && f < soltar + 22 && lista[soltar] && (
              <div
                style={{
                  position: "absolute",
                  left: lista[soltar]![0] * ancho,
                  top: lista[soltar]![1] * imgAlto,
                  width: 160 * u,
                  height: 160 * u,
                  marginLeft: -80 * u,
                  marginTop: -80 * u,
                  borderRadius: "50%",
                  border: `${4 * u}px solid rgba(255,255,255,0.9)`,
                  background: "rgba(255,255,255,0.16)",
                  opacity: 1 - onda,
                  transform: `scale(${0.4 + onda * 0.9})`,
                }}
              />
            )}
          </div>
        </div>
      </div>
      <PastillaOro
        texto="Girá la bandeja con el dedo"
        desde={m.gira}
        estilo={vertical ? { left: 70 * u, top: 48 * u } : { left: W * 0.055, top: H * 0.16 }}
      />
      {/* En el horizontal está arriba a la derecha: se corre cuando el balde llega al ticket, para que se vea */}
      <AbsoluteFill style={{ opacity: vertical ? 1 : 1 - anim(f, m.agregar - 6, 10, 0, 1, SUAVE) }}>
        <PastillaOro
          texto="Balde de 3 sabores · $2.500"
          desde={m.sabores}
          estilo={vertical ? { right: 70 * u, bottom: 40 * u } : { right: W * 0.055, top: H * 0.16 }}
        />
      </AbsoluteFill>
    </Escena>
  );
};

/* ================= 8 bis. Combos de Navidad (con modelos 3D de Adobe Stock) ================= */

/**
 * Un modelo 3D que gira sobre sí mismo: 48 cuadros renderizados con sus texturas PBR (bastón de
 * caramelo, pino, copo dorado y regalo de Adobe Stock, licencia gratuita). Apoyado en (x, y) por la base.
 */
const Giratorio3D: React.FC<{ n: string; x: number; y: number; alto: number; desde: number; vel?: number; fase?: number; flota?: number }> = ({
  n,
  x,
  y,
  alto,
  desde,
  vel = 0.5,
  fase = 0,
  flota = 0,
}) => {
  const f = useCurrentFrame();
  const t = anim(f, desde, 26, 0, 1, REBOTE);
  const cuadro = Math.floor(((f * vel + fase) % 48) + 48) % 48;
  return (
    <Img
      src={staticFile(`sanbenito/3d/${n}/${String(cuadro).padStart(2, "0")}.webp`)}
      style={{
        position: "absolute",
        left: x,
        top: y,
        height: alto,
        transform: `translate(-50%, -100%) translateY(${(1 - t) * 90 + Math.sin((f + fase * 7) / 26) * flota}px) scale(${0.6 + t * 0.4})`,
        transformOrigin: "50% 100%",
        opacity: t,
        filter: "drop-shadow(0 24px 26px rgba(0,0,0,0.45))",
      }}
    />
  );
};

const COMBOS = [
  { foto: "promo-navidad-1.webp", precio: "$ 17.990" },
  { foto: "promo-navidad-2.webp", precio: "$ 21.990" },
  { foto: "promo-navidad-3.webp", precio: "$ 21.990" },
  { foto: "promo-navidad-4.webp", precio: "$ 22.990" },
  { foto: "promo-navidad-5.webp", precio: "$ 24.990" },
];

/**
 * Los cinco combos de Navidad entran en abanico cuando la voz dice «combos», con un pino, bastones de
 * caramelo y un copo dorado que giran en 3D; «desde $17.990» aparece cuando lo dice.
 */
export const Navidad: React.FC = () => {
  const f = useCurrentFrame();
  const { W, H, u, vertical } = useDisenio();
  const m = M.navidad;
  // Ningún precio queda tapado: abanico abierto en la compu, dos filas (3 + 2) en el celular
  const ancho = vertical ? 300 * u : 290 * u;
  const lugar = (k: number) => {
    if (!vertical) {
      const d = k - 2;
      return { x: W * 0.44 + d * 300 * u, y: H * 0.72 + d * d * 10 * u, giro: d * 4 };
    }
    const fila = k < 3 ? 0 : 1;
    const d = fila === 0 ? k - 1 : k - 3.5;
    return { x: W / 2 + d * 324 * u, y: H * (fila === 0 ? 0.47 : 0.635), giro: d * 3 };
  };
  return (
    <Escena duracion={E.navidad.dur} fondo={<FondoLapis deriva={0.6} />}>
      <PolvoOro semilla="navidad" cantidad={26} intensidad={0.8} />
      {vertical ? (
        <>
          <Giratorio3D n="pino" x={W * 0.7} y={H * 0.97} alto={520 * u} desde={m.titulo - ANT} vel={0.4} />
          <Giratorio3D n="regalo" x={W * 0.36} y={H * 0.955} alto={190 * u} desde={m.titulo + 4} vel={0.35} fase={20} />
          <Giratorio3D n="baston" x={W * 0.15} y={H * 0.9} alto={300 * u} desde={m.titulo + 8} fase={12} flota={10 * u} />
          <Giratorio3D n="copo" x={W * 0.84} y={H * 0.2} alto={190 * u} desde={m.titulo + 2} vel={0.6} flota={8 * u} />
        </>
      ) : (
        <>
          <Giratorio3D n="pino" x={W * 0.875} y={H * 0.93} alto={640 * u} desde={m.titulo - ANT} vel={0.4} />
          <Giratorio3D n="regalo" x={W * 0.925} y={H * 0.975} alto={150 * u} desde={m.titulo + 4} vel={0.35} fase={20} />
          <Giratorio3D n="baston" x={W * 0.7} y={H * 0.44} alto={300 * u} desde={m.titulo + 8} fase={12} flota={12 * u} />
          <Giratorio3D n="copo" x={W * 0.9} y={H * 0.3} alto={200 * u} desde={m.titulo + 2} vel={0.6} flota={8 * u} />
        </>
      )}
      <Bloque
        paso="Navidad"
        titulo={["Combos", "de Navidad."]}
        sub="Pan de miga x 100 con fiambres y queso."
        desde={m.titulo - 10}
        ancho={vertical ? W - 170 * u : 760 * u}
        estilo={vertical ? { left: 85 * u, top: 150 * u } : { left: 130 * u, top: 130 * u }}
      />
      {COMBOS.map((c, k) => {
        const { x, y, giro } = lugar(k);
        const t = anim(f, m.combos - ANT + k * 5, 24, 0, 1, REBOTE);
        return (
          <div
            key={c.foto}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: ancho,
              padding: `${18 * u}px ${18 * u}px ${16 * u}px`,
              borderRadius: 18 * u,
              background: `linear-gradient(${C.papel}, ${C.papel}) padding-box, linear-gradient(135deg, ${C.oroSombra}, ${C.oroClaro}, ${C.oro}, ${C.oroSombra}) border-box`,
              border: `${2 * u}px solid transparent`,
              boxShadow: `inset 0 0 0 ${5 * u}px ${C.papel}, inset 0 0 0 ${6.5 * u}px rgba(201,164,76,0.55), 0 30px 60px -24px rgba(0,0,0,0.7)`,
              transform: `translate(-50%, -50%) translateY(${(1 - t) * 140 * u + Math.sin(f / 28 + k) * 5 * u}px) rotate(${giro * t}deg) scale(${0.8 + t * 0.2})`,
              opacity: t,
              textAlign: "center",
            }}
          >
            <Img src={staticFile(`sanbenito/productos/${c.foto}`)} style={{ width: "100%", filter: "drop-shadow(0 10px 10px rgba(0,0,0,0.22))" }} />
            <div style={{ fontFamily: F.texto, fontSize: 22 * u, letterSpacing: "0.08em", textTransform: "uppercase", color: C.carmesi, marginTop: 10 * u }}>
              Promo N.º {k + 1}
            </div>
            <div style={{ fontFamily: F.titulo, fontWeight: 600, fontSize: 58 * u, lineHeight: 1, color: C.tinta, marginTop: 4 * u }}>{c.precio}</div>
          </div>
        );
      })}
      <PastillaOro texto="Desde $ 17.990" desde={m.precio} estilo={vertical ? { left: 85 * u, top: H * 0.33 } : { left: 130 * u, top: H * 0.47 }} />
    </Escena>
  );
};
