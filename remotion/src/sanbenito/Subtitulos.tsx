import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, F, useDisenio } from "./base";
import L from "./linea.json";

type Palabra = { t: string; d: number; h: number };
type Pagina = { desde: number; hasta: number; palabras: Palabra[] };

/**
 * Subtítulos animados, palabra por palabra, con los tiempos reales de la voz (Whisper, narracion.py).
 * Cada palabra entra con un pequeño salto justo cuando se dice; la que se está diciendo va en oro.
 * De a 1 a 4 palabras por vez, en una cápsula de vidrio oscuro para que se lean sobre cualquier fondo.
 * Abajo y al centro, lejos de lo que pasa en la escena y de los botones de las redes (en el vertical).
 */
export const Subtitulos: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { u, vertical } = useDisenio();
  const paginas = (L as unknown as { subtitulos?: Pagina[] }).subtitulos ?? [];
  const p = paginas.find((x) => f >= x.desde && f < x.hasta);
  if (!p) return null;
  const entra = interpolate(f, [p.desde, p.desde + 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const sale = interpolate(f, [p.hasta - 5, p.hasta], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const tam = (vertical ? 50 : 40) * u;
  return (
    <AbsoluteFill style={{ pointerEvents: "none", justifyContent: "flex-end", alignItems: "center", paddingBottom: (vertical ? 300 : 70) * u }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: `${0.12 * tam}px ${0.3 * tam}px`,
          maxWidth: vertical ? "84%" : "64%",
          padding: `${0.32 * tam}px ${0.62 * tam}px ${0.38 * tam}px`,
          borderRadius: 0.5 * tam,
          background: "rgba(5, 12, 26, 0.62)",
          boxShadow: `0 ${10 * u}px ${30 * u}px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.14)`,
          backdropFilter: `blur(${10 * u}px)`,
          border: "1px solid rgba(241,221,160,0.18)",
          opacity: entra * sale,
          transform: `translateY(${(1 - entra) * 10 * u}px)`,
        }}
      >
        {p.palabras.map((w, i) => {
          const s = spring({ frame: f - (w.d - 2), fps, config: { damping: 13, mass: 0.55, stiffness: 180 } });
          const activa = f >= w.d - 1 && f <= Math.max(w.h, w.d + 6);
          const dicha = f > w.h;
          // Al resaltarse crece un poco; las palabras largas (como la dirección web) crecen menos
          // para no pisar el espacio con la palabra de al lado
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                fontFamily: F.texto,
                fontWeight: 600,
                fontSize: tam,
                lineHeight: 1.15,
                letterSpacing: "0.01em",
                color: activa ? C.oroClaro : dicha ? "#FFFFFF" : "rgba(255,255,255,0.4)",
                textShadow: activa ? `0 0 ${14 * u}px rgba(241,221,160,0.55)` : "0 2px 6px rgba(0,0,0,0.5)",
                opacity: interpolate(s, [0, 1], [0.35, 1]),
                transform: `translateY(${interpolate(s, [0, 1], [0.22 * tam, 0])}px) scale(${interpolate(s, [0, 1], [0.82, 1]) * (activa ? 1 + Math.min(0.06, 0.36 / w.t.length) : 1)})`,
              }}
            >
              {w.t}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
