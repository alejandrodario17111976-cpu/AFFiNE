import React from "react";
import { AbsoluteFill, Audio, Easing, Sequence, staticFile, useCurrentFrame } from "remotion";
import { linearTiming, TransitionSeries, type TransitionPresentation } from "@remotion/transitions";
import { lightLeak } from "./transiciones/light-leak";
import { zoomBlur } from "./transiciones/zoom-blur";
import { anim, cargarFuentes, SUAVE } from "./base";
import { Barrido, MarcoOro } from "./piezas";
import { Subtitulos } from "./Subtitulos";
import { Apertura, Buscar, Catalogo, Carrusel, Cierre, Envio, Ficha, Negocio, Ofertas, Opiniones, Pedidos, Registro, Seguir, Temas, Ticket, Ubicacion, Verduras, Bebidas, Helados, Navidad } from "./escenas/Escenas";
import L from "./linea.json";

cargarFuentes();

const ESCENAS: { id: keyof typeof L.escenas; C: React.FC }[] = [
  { id: "apertura", C: Apertura },
  { id: "carrusel", C: Carrusel },
  { id: "catalogo", C: Catalogo },
  { id: "buscar", C: Buscar },
  { id: "ficha", C: Ficha },
  { id: "seguir", C: Seguir },
  { id: "ticket", C: Ticket },
  { id: "registro", C: Registro },
  { id: "envio", C: Envio },
  { id: "pedidos", C: Pedidos },
  { id: "ofertas", C: Ofertas },
  { id: "navidad", C: Navidad },
  { id: "verduras", C: Verduras },
  { id: "bebidas", C: Bebidas },
  { id: "helados", C: Helados },
  { id: "temas", C: Temas },
  { id: "negocio", C: Negocio },
  { id: "opiniones", C: Opiniones },
  { id: "ubicacion", C: Ubicacion },
  { id: "cierre", C: Cierre },
];

export type PropsSanBenito = {
  conAudio: boolean;
  /**
   * "clasicas": cortes con el barrido de luz dorada (la versión de siempre).
   * "cine": transiciones del claude-code-video-toolkit (fuga de luz cálida y, en los momentos fuertes,
   * zoom con desenfoque), con los criterios del skill motion-design de LottieFiles: una sola
   * personalidad (cálida, "premium"), 400 ms por cambio, curva de entrada que frena al llegar.
   */
  transiciones?: "clasicas" | "cine";
};

/** Momentos fuertes: entran con zoom y desenfoque (energía); el resto, con la fuga de luz dorada. */
const FUERTES = new Set(["carrusel", "ofertas", "navidad", "verduras", "bebidas", "helados", "cierre"]);
const CURVA_CAMBIO = Easing.bezier(0.4, 0, 0.2, 1);
function transicionPara(id: string, i: number): TransitionPresentation<Record<string, unknown>> {
  const t = FUERTES.has(id)
    ? zoomBlur({ direction: "in", blurAmount: 14, scaleAmount: 1.08 })
    : lightLeak({ temperature: "warm", direction: i % 2 ? "left" : "right", intensity: 0.6 });
  return t as unknown as TransitionPresentation<Record<string, unknown>>;
}

/**
 * Video de presentación de San Benito. La misma composición sirve para el horizontal
 * (1920×1080) y el vertical (1080×1920): cada escena acomoda su diseño según la orientación.
 * Las escenas cambian en los tiempos fuertes de la música (un compás = 80 cuadros).
 */
export const SanBenito: React.FC<PropsSanBenito> = ({ conAudio, transiciones = "clasicas" }) => {
  const f = useCurrentFrame();
  const negro = anim(f, 0, 10, 1, 0, SUAVE) + anim(f, L.duracion - 18, 18, 0, 1, SUAVE);
  if (transiciones === "cine") {
    // Mismos tiempos que la versión clásica: cada escena empieza `solape` cuadros antes de su corte y
    // la transición ocupa justo ese solape, así la voz y la música siguen cayendo en el mismo cuadro
    return (
      <AbsoluteFill style={{ background: "#040b17" }}>
        <TransitionSeries>
          {ESCENAS.map(({ id, C }, i) => {
            const e = L.escenas[id];
            return (
              <React.Fragment key={id}>
                {i > 0 && (
                  <TransitionSeries.Transition
                    presentation={transicionPara(id, i)}
                    timing={linearTiming({ durationInFrames: L.solape, easing: CURVA_CAMBIO })}
                  />
                )}
                <TransitionSeries.Sequence durationInFrames={e.dur + (i === 0 ? 0 : L.solape)} name={id}>
                  <C />
                </TransitionSeries.Sequence>
              </React.Fragment>
            );
          })}
        </TransitionSeries>
        <MarcoOro />
        <Subtitulos />
        <AbsoluteFill style={{ background: "#040b17", opacity: Math.min(1, negro), pointerEvents: "none" }} />
        {conAudio && <Audio src={staticFile("sanbenito/audio/mezcla.wav")} />}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ background: "#040b17" }}>
      {ESCENAS.map(({ id, C }, i) => {
        const e = L.escenas[id];
        const desde = i === 0 ? 0 : e.desde - L.solape;
        const dur = e.dur + (i === 0 ? 0 : L.solape);
        return (
          <Sequence key={id} from={desde} durationInFrames={dur} name={id}>
            <C />
          </Sequence>
        );
      })}
      {ESCENAS.slice(1).map(({ id }) => (
        <Sequence key={`barrido-${id}`} from={L.escenas[id].desde - 10} durationInFrames={28} name={`barrido ${id}`}>
          <Barrido />
        </Sequence>
      ))}
      <MarcoOro />
      <Subtitulos />
      <AbsoluteFill style={{ background: "#040b17", opacity: Math.min(1, negro), pointerEvents: "none" }} />
      {conAudio && <Audio src={staticFile("sanbenito/audio/mezcla.wav")} />}
    </AbsoluteFill>
  );
};
