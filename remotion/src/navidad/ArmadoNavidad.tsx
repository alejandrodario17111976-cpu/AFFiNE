/**
 * «Promos de Navidad»: cada combo se arma solo sobre la tabla.
 * Caen el pan de miga, el fiambre y el queso (o dos fiambres), una ramita de perejil y otra de
 * acebo; un estallido de chispas doradas lo termina mientras la tabla se corre (en la compu) y
 * crece; al final queda nevando apenas. Lo usa el apartado de Navidad de la tienda: el primer
 * cuadro es la tabla vacía y el último, el combo armado (se sacan como fotos).
 * Las fotos de los ingredientes son ilustrativas (generadas y recortadas, en public/navidad).
 */
import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";

export type Ingrediente = "miga" | "mortadela" | "paleta" | "pernil" | "jamon" | "queso" | "salame";
type Pieza = "tabla" | Ingrediente | "perejil" | "acebo";

/** Qué lleva cada combo además del pan de miga: atrás (queso o primer fiambre) y adelante. */
export const COMBOS: Record<number, { atras: Ingrediente; frente: Ingrediente }> = {
  1: { atras: "mortadela", frente: "paleta" },
  2: { atras: "queso", frente: "mortadela" },
  3: { atras: "queso", frente: "pernil" },
  4: { atras: "queso", frente: "jamon" },
  5: { atras: "queso", frente: "salame" },
};

/** Tamaño de cada recorte (ancho, alto) */
const TAM: Record<Pieza, [number, number]> = {
  tabla: [1182, 625],
  miga: [1042, 686],
  mortadela: [909, 665],
  paleta: [895, 700],
  pernil: [801, 677],
  jamon: [893, 655],
  queso: [776, 654],
  salame: [735, 673],
  perejil: [544, 553],
  acebo: [697, 660],
};

export const FPS = 25;
export const DURACION = 106; // 4,24 s, como los clips de la referencia

const CURVA = Easing.bezier(0.65, 0, 0.35, 1);

type Lugar = {
  pieza: Pieza;
  /** centro horizontal y apoyo (borde de abajo) como fracción del ancho y alto de la tabla */
  cx: number;
  by: number;
  /** ancho como fracción del ancho de la tabla */
  w: number;
  /** segundo en que empieza a caer */
  t0: number;
  /** giro mientras cae (grados) */
  giro: number;
  sombra: number;
};

function lugares(combo: number): Lugar[] {
  const c = COMBOS[combo] ?? COMBOS[1];
  const atrasEsQueso = c.atras === "queso";
  const l: Lugar[] = [
    { pieza: "acebo", cx: 0.86, by: 0.2, w: 0.2, t0: 1.4, giro: 24, sombra: 0.35 },
    { pieza: c.atras, cx: atrasEsQueso ? 0.69 : 0.68, by: 0.5, w: atrasEsQueso ? 0.3 : 0.36, t0: 0.4, giro: -10, sombra: 0.55 },
    { pieza: "miga", cx: 0.31, by: 0.66, w: 0.36, t0: 0, giro: 6, sombra: 0.6 },
    { pieza: c.frente, cx: 0.59, by: 0.84, w: c.frente === "salame" ? 0.33 : 0.36, t0: 0.7, giro: 12, sombra: 0.55 },
    { pieza: "perejil", cx: 0.21, by: 0.9, w: 0.12, t0: 1.05, giro: -30, sombra: 0.25 },
  ];
  return l;
}

/** Caída con gravedad, aplaste al tocar y un rebote chico. Devuelve desplazamiento y escalas. */
function caida(frame: number, t0: number, alto: number) {
  const f = frame - t0 * FPS;
  const F = 8; // cuadros de caída
  if (f < 0) return { y: -alto, sx: 1, sy: 1, v: 0, visible: false, p: 0 };
  if (f < F) {
    const p = f / F;
    const y = -alto * (1 - p * p);
    const v = (2 * alto * p) / F; // px por cuadro
    return { y, sx: 1 - 0.03 * p, sy: 1 + 0.06 * p, v, visible: true, p };
  }
  const g = f - F;
  // aplaste y rebote amortiguado
  const aplaste = Math.exp(-g / 1.6) * Math.cos(g * 1.4);
  const rebote = g < 7 ? -Math.sin((g / 7) * Math.PI) * Math.min(26, alto * 0.025) * Math.exp(-g / 5) : 0;
  return { y: rebote, sx: 1 + 0.045 * aplaste, sy: 1 - 0.08 * aplaste, v: 0, visible: true, p: 1 };
}

const ORO = ["#F6DE96", "#E9C46A", "#C9A44C", "#FFF4D6", "#FFFFFF", "#D8B25A"];
/** En el modo claro las chispas son de oro más hondo (el blanco no se vería sobre la crema). */
const ORO_CLARO = ["#B8862F", "#D4A748", "#A8741C", "#C9A44C", "#E0B95A", "#9C6B1E"];

export type TemaNavidad = "oscuro" | "claro";
/** Colores de cada modo. El fondo es el mismo de la página (PromosNavidad), para que no se vean bordes. */
const PALETA = {
  oscuro: {
    fondo: "#0a0d14",
    luzTabla: "rgba(201,164,76,0.16), rgba(201,164,76,0.05) 45%, transparent 70%",
    luzEsquina: "rgba(38,97,156,0.22)",
    sombraTabla: "rgba(0,0,0,0.7), rgba(0,0,0,0.35) 60%, transparent",
    sombraPieza: "20,10,4",
    gotaSombra: "28,12,2",
    brillo: 0.16,
    resplandor: "rgba(255,232,170,0.75), rgba(240,200,110,0.35) 35%, rgba(201,164,76,0.12) 60%, transparent 80%",
    mezcla: "screen" as const,
    grano: 0.07,
  },
  claro: {
    fondo: "#efe7da",
    luzTabla: "rgba(255,252,244,0.9), rgba(255,248,232,0.45) 45%, transparent 72%",
    luzEsquina: "rgba(255,255,255,0.35)",
    sombraTabla: "rgba(70,45,20,0.42), rgba(70,45,20,0.18) 60%, transparent",
    sombraPieza: "70,40,15",
    gotaSombra: "70,40,15",
    brillo: 0.06,
    resplandor: "rgba(255,240,196,0.85), rgba(240,206,130,0.4) 35%, rgba(214,170,80,0.14) 60%, transparent 80%",
    mezcla: "normal" as const,
    grano: 0.05,
  },
};

/** Posición de una chispa a los tau segundos: sale disparada, frena con el aire y cae. */
function trayecto(i: number, tau: number, cx: number, cy: number, escala: number, ancho: number) {
  const ang = -Math.PI / 2 + (random(`a${i}`) - 0.5) * Math.PI * 1.95;
  const vel = (520 + random(`s${i}`) ** 0.7 * 1500) * escala;
  const k = 2.4;
  const avance = (1 - Math.exp(-k * tau)) / k;
  return {
    x: cx + Math.cos(ang) * vel * avance * ancho,
    y: cy + Math.sin(ang) * vel * avance + 0.5 * 520 * escala * tau * tau,
  };
}

function Chispas({ cx, cy, escala, ancho, claro }: { cx: number; cy: number; escala: number; ancho: number; claro: boolean }) {
  const oro = claro ? ORO_CLARO : ORO;
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const n = 320;
  const partes: React.ReactNode[] = [];
  const estelas: React.ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const ts = 1.8 + random(`ts${i}`) ** 1.6 * 0.75;
    const vida = 0.8 + random(`v${i}`) * 1.3;
    const tau = t - ts;
    if (tau < 0 || tau > vida) continue;
    const { x, y } = trayecto(i, tau, cx, cy, escala, ancho);
    const atras = trayecto(i, Math.max(0, tau - 0.06), cx, cy, escala, ancho);
    const vidaP = tau / vida;
    const brillo = (0.6 + 0.4 * Math.sin(tau * (14 + random(`b${i}`) * 18) + i)) * interpolate(vidaP, [0, 0.06, 0.65, 1], [0, 1, 0.85, 0]);
    const r = (1.8 + random(`r${i}`) ** 2.2 * 8) * escala;
    const color = random(`c${i}`) < 0.07 ? (claro ? "#B3202F" : "#E0283C") : oro[Math.floor(random(`o${i}`) * oro.length)];
    // estela del movimiento (más larga al principio, cuando va rápido)
    estelas.push(
      <line key={`e${i}`} x1={atras.x} y1={atras.y} x2={x} y2={y} stroke={color} strokeWidth={Math.max(1.2 * escala, r * 0.7)} strokeLinecap="round" opacity={brillo * 0.7} />,
    );
    if (r > 5.2 * escala) {
      // estrella de cuatro puntas que titila
      const R = r * (2 + 0.6 * Math.sin(tau * 20 + i));
      const q = r * 0.4;
      const d = `M${x},${y - R} L${x + q},${y - q} L${x + R},${y} L${x + q},${y + q} L${x},${y + R} L${x - q},${y + q} L${x - R},${y} L${x - q},${y - q} Z`;
      partes.push(<path key={i} d={d} fill={color} opacity={brillo} />);
    } else {
      partes.push(<circle key={i} cx={x} cy={y} r={r} fill={color} opacity={brillo} />);
    }
  }
  // Escarcha dorada que cae despacio sobre la tabla después del estallido
  for (let i = 0; i < 90; i++) {
    const ts = 2.3 + random(`gs${i}`) * 0.9;
    const tau = t - ts;
    if (tau < 0 || tau > 1.8) continue;
    const x = cx + (random(`gx${i}`) - 0.5) * 900 * escala * ancho + Math.sin(tau * 3 + i) * 10 * escala;
    const y = cy - (380 + random(`gy${i}`) * 260) * escala + tau * (120 + random(`gv${i}`) * 80) * escala;
    const op = interpolate(tau, [0, 0.2, 1.3, 1.8], [0, 1, 0.7, 0]) * (0.5 + 0.5 * Math.sin(tau * 16 + i));
    partes.push(<circle key={`g${i}`} cx={x} cy={y} r={(1.4 + random(`gr${i}`) * 2.6) * escala} fill={oro[i % oro.length]} opacity={op} />);
  }
  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: claro ? "normal" : "screen" }}>
      <defs>
        <filter id="halo" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={7 * escala} />
        </filter>
      </defs>
      <g filter="url(#halo)" opacity={claro ? 0.55 : 1}>
        {estelas}
        {partes}
      </g>
      <g>
        {estelas}
        {partes}
      </g>
    </svg>
  );
}

function Nieve({ ancho, alto, escala, claro }: { ancho: number; alto: number; escala: number; claro: boolean }) {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const op = interpolate(t, [2.5, 3.2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (op <= 0) return null;
  const copos: React.ReactNode[] = [];
  for (let i = 0; i < 70; i++) {
    const x0 = random(`nx${i}`) * ancho;
    const vel = (40 + random(`nv${i}`) * 70) * escala;
    const y = ((random(`ny${i}`) * alto + (t - 2.5) * vel) % (alto + 40)) - 20;
    const x = x0 + Math.sin(t * (0.8 + random(`nw${i}`)) + i) * 14 * escala;
    const r = (1.2 + random(`nr${i}`) ** 2 * 3.6) * escala;
    const color = claro ? (i % 3 === 0 ? "#9aa3ad" : "#c9a44c") : "#ffffff";
    copos.push(<circle key={i} cx={x} cy={y} r={r * (claro ? 0.8 : 1)} fill={color} opacity={(0.25 + random(`no${i}`) * 0.5) * op * (claro ? 0.8 : 1)} />);
  }
  return (
    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
      <defs>
        <filter id="copo">
          <feGaussianBlur stdDeviation={0.8 * escala} />
        </filter>
      </defs>
      <g filter="url(#copo)">{copos}</g>
    </svg>
  );
}

export const ArmadoNavidad: React.FC<{ combo: number; tema?: TemaNavidad }> = ({ combo, tema = "oscuro" }) => {
  const P = PALETA[tema];
  const claro = tema === "claro";
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const vertical = height > width;
  const t = frame / FPS;
  const u = vertical ? width / 1080 : width / 1920;

  // La tabla: en la compu empieza al centro y termina a la derecha (el texto va a la izquierda);
  // en el celu queda centrada abajo y solo crece un poco.
  const mover = interpolate(t, [1.85, 3.25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: CURVA });
  const B0 = vertical ? 860 * u : 820 * u;
  // En la compu termina en 870–1770 px: entra entera también en pantallas 16:10 y 3:2 (que recortan los costados)
  const B1 = vertical ? 960 * u : 900 * u;
  const B = B0 + (B1 - B0) * mover;
  const H = (B * TAM.tabla[1]) / TAM.tabla[0];
  const cx = vertical ? width / 2 : (960 + (1320 - 960) * mover) * u;
  const cy = vertical ? (1040 + (1010 - 1040) * mover) * u : (600 + (585 - 600) * mover) * u;
  const izq = cx - B / 2;
  const arriba = cy - H / 2;

  // Brillo del estallido sobre la comida
  const fuego = interpolate(t, [1.8, 2.25, 2.7, 3.3], [0, 1, 0.75, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const ls = lugares(combo);

  return (
    <AbsoluteFill style={{ background: P.fondo, overflow: "hidden" }}>
      {/* Escenario: noche azul, una luz cálida detrás de la tabla y grano */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(${B * 0.95}px ${B * 0.6}px at ${cx}px ${cy + 40 * u}px, ${P.luzTabla}), radial-gradient(60% 50% at 12% 0%, ${P.luzEsquina}, transparent 70%)`,
        }}
      />
      {/* Sombra de la tabla sobre el piso */}
      <div
        style={{
          position: "absolute",
          left: cx - B * 0.56,
          top: arriba + H * 0.62,
          width: B * 1.12,
          height: H * 0.5,
          borderRadius: "50%",
          background: `radial-gradient(closest-side, ${P.sombraTabla})`,
          filter: `blur(${18 * u}px)`,
        }}
      />
      <div style={{ position: "absolute", left: izq, top: arriba, width: B, height: H, filter: `brightness(${1 + P.brillo * fuego}) saturate(${1 + 0.1 * fuego})` }}>
        <Img src={staticFile("navidad/tabla.webp")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        {ls.map((l) => {
          const [tw, th] = TAM[l.pieza];
          const w = l.w * B;
          const h = (w * th) / tw;
          const x = l.cx * B - w / 2;
          const yApoyo = l.by * H;
          const alturaCaida = arriba + yApoyo + 160 * u;
          const c = caida(frame, l.t0, alturaCaida);
          if (!c.visible) return null;
          const desenfoque = c.v > 60 ? 10 : c.v > 35 ? 6 : c.v > 15 ? 3 : 0;
          const giro = l.giro * (1 - c.p);
          const cercania = interpolate(c.y, [-alturaCaida * 0.6, 0], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          // Sombra con la forma de la pieza, hacia abajo a la derecha (la luz viene de arriba a la izquierda);
          // aparece cuando apoya, para que no "flote" pegada mientras cae
          const apoyada = interpolate(frame - l.t0 * FPS, [7, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const filtros = [
            // Sobre la crema el pan de miga se ve gris: en el modo claro se aclara un poco
            claro && l.pieza === "miga" ? "brightness(1.12) saturate(1.06)" : "",
            desenfoque ? `blur(${desenfoque * 0.35 * u}px)` : "",
            apoyada > 0 ? `drop-shadow(${10 * u}px ${12 * u}px ${12 * u}px rgba(${P.gotaSombra},${(claro ? 0.4 : 0.55) * apoyada * l.sombra * 1.6}))` : "",
          ].join(" ").trim();
          return (
            <React.Fragment key={l.pieza}>
              <div
                style={{
                  position: "absolute",
                  left: l.cx * B - w * 0.46,
                  top: yApoyo - h * 0.16,
                  width: w * 0.92,
                  height: h * 0.22,
                  borderRadius: "50%",
                  background: `radial-gradient(closest-side, rgba(${P.sombraPieza},${claro ? 0.5 : 0.75}), rgba(${P.sombraPieza},${claro ? 0.2 : 0.3}) 60%, transparent)`,
                  opacity: l.sombra * cercania,
                  transform: `scale(${0.6 + 0.4 * cercania})`,
                  filter: `blur(${8 * u}px)`,
                }}
              />
              <Img
                src={staticFile(`navidad/${l.pieza}.webp`)}
                style={{
                  position: "absolute",
                  left: x,
                  top: yApoyo - h,
                  width: w,
                  height: h,
                  transformOrigin: "50% 100%",
                  transform: `translateY(${c.y}px) rotate(${giro}deg) scale(${c.sx}, ${c.sy})`,
                  filter: filtros || undefined,
                }}
              />
            </React.Fragment>
          );
        })}
      </div>
      {/* Luz del estallido: un resplandor grande y un destello en el centro que se abre */}
      <div
        style={{
          position: "absolute",
          left: cx - 1100 * u,
          top: cy - 900 * u,
          width: 2200 * u,
          height: 1700 * u,
          background: `radial-gradient(closest-side, ${P.resplandor})`,
          opacity: fuego * (claro ? 0.8 : 1),
          mixBlendMode: P.mezcla,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: cx - 260 * u,
          top: cy - H * 0.1 - 260 * u,
          width: 520 * u,
          height: 520 * u,
          borderRadius: "50%",
          background: "radial-gradient(closest-side, rgba(255,250,230,0.95), rgba(255,220,140,0.5) 40%, transparent)",
          opacity: interpolate(t, [1.8, 1.95, 2.5], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          transform: `scale(${interpolate(t, [1.8, 2.5], [0.3, 2.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })})`,
          mixBlendMode: P.mezcla,
        }}
      />
      <Chispas cx={cx} cy={cy - H * 0.1} escala={u * (vertical ? 0.9 : 1)} ancho={vertical ? 0.85 : 1.25} claro={claro} />
      <Nieve ancho={width} alto={height} escala={u} claro={claro} />
      {/* Grano y viñeta para que el fondo no haga escalones */}
      <AbsoluteFill style={{ backgroundImage: `url(${staticFile("sanbenito/texturas/grano.webp")})`, backgroundSize: `${256 * u}px`, opacity: P.grano, mixBlendMode: "overlay" }} />
      <AbsoluteFill style={{ background: `radial-gradient(120% 100% at 55% 55%, transparent 55%, color-mix(in srgb, ${P.fondo} 90%, transparent) 100%)` }} />
      {/* Bordes exactamente del color de la página: si el video se achica para no tapar el texto, no se nota dónde termina */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, ${P.fondo}, transparent 7%, transparent 93%, ${P.fondo}), linear-gradient(90deg, ${P.fondo}, transparent 5%, transparent 95%, ${P.fondo})`,
        }}
      />
    </AbsoluteFill>
  );
};
