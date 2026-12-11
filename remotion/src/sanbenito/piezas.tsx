import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { anim, Aparece, C, ENTRA, F, Revelar, SUAVE, useDisenio } from "./base";
import L from "./linea.json";

/* ---------- Bloque de texto de cada escena ---------- */

export const Bloque: React.FC<{
  paso?: string;
  titulo: string[];
  sub?: string;
  desde?: number;
  claro?: boolean;
  ancho?: number;
  alinear?: "left" | "center";
  estilo?: React.CSSProperties;
}> = ({ paso, titulo, sub, desde = 6, claro = false, ancho, alinear = "left", estilo }) => {
  const { u, vertical } = useDisenio();
  const color = claro ? C.tinta : C.marfil;
  const suave = claro ? C.tinta2 : "rgba(247,243,234,0.74)";
  const tam = (vertical ? 96 : 92) * u;
  return (
    <div style={{ position: "absolute", width: ancho, textAlign: alinear, ...estilo }}>
      {paso && (
        <Aparece desde={desde} estilo={{ fontFamily: F.texto, fontSize: 26 * u, letterSpacing: "0.04em", color: claro ? C.oroSombra : C.oro, marginBottom: 22 * u }}>
          {paso}
        </Aparece>
      )}
      {titulo.map((linea, i) => (
        <Revelar
          key={i}
          texto={linea}
          desde={desde + 4 + i * 8}
          estilo={{ fontFamily: F.titulo, fontWeight: 500, fontSize: tam, lineHeight: 1.02, letterSpacing: "-0.015em", color }}
        />
      ))}
      {sub && (
        <Aparece
          desde={desde + 18 + titulo.length * 8}
          estilo={{ fontFamily: F.texto, fontWeight: 400, fontSize: 32 * u, lineHeight: 1.45, color: suave, marginTop: 30 * u, maxWidth: ancho }}
        >
          {sub}
        </Aparece>
      )}
    </div>
  );
};

/* ---------- Teléfono realista con una captura real del sitio ---------- */

export const PROPORCION_TEL = 390 / 664;
/** Barra de estado arriba de la página (hora, señal, batería), como en un teléfono de verdad. */
const BARRA = 0.066;

export type Foco = { en: number; x: number; y: number; zoom: number; dur?: number };

/** Cámara dentro de la pantalla: se acerca a cada punto en su momento (x, y de 0 a 1 de la captura). */
function camaraPantalla(f: number, focos: Foco[] | undefined) {
  if (!focos || focos.length === 0) return { x: 0.5, y: 0.5, zoom: 1 };
  let actual = { x: 0.5, y: 0.5, zoom: 1 };
  for (const k of focos) {
    const t = anim(f, k.en, k.dur ?? 22, 0, 1, SUAVE);
    actual = {
      x: actual.x + (k.x - actual.x) * t,
      y: actual.y + (k.y - actual.y) * t,
      zoom: actual.zoom + (k.zoom - actual.zoom) * t,
    };
  }
  return actual;
}

export const Telefono: React.FC<{
  alto: number;
  /** fundido: la pantalla cambia apenas (por ejemplo, un número), así que aparece sin empujar a la anterior. */
  capturas: { src: string; desde: number; fundido?: boolean }[];
  estilo?: React.CSSProperties;
  children?: React.ReactNode;
  entrada?: number;
  /** Giro del teléfono en 3D (grados): [hasta, en el cuadro]. */
  giros?: { en: number; y: number; x?: number }[];
  focos?: Foco[];
}> = ({ alto, capturas, estilo, children, entrada = 0, giros, focos }) => {
  const f = useCurrentFrame();
  const marco = alto * 0.016;
  const altoPantalla = alto - marco * 2;
  const anchoPantalla = (altoPantalla * (1 - BARRA)) * PROPORCION_TEL;
  const radio = alto * 0.072;
  const t = anim(f, entrada, 26);
  let gy = -12;
  let gx = 4;
  for (const g of giros ?? []) {
    const k = anim(f, g.en, 30, 0, 1, SUAVE);
    gy += (g.y - gy) * k;
    gx += ((g.x ?? gx) - gx) * k;
  }
  // el giro respira apenas, y entra desde más girado
  gy += (1 - t) * -22 + Math.sin(f / 46) * 2.2;
  gx += Math.sin(f / 61) * 0.8;
  const cam = camaraPantalla(f, focos);
  // reflejo que se mueve con el giro
  const reflejo = 30 + gy * 1.6 + Math.sin(f / 90) * 6;
  const boton = (lado: "izq" | "der", top: number, largo: number) => (
    <span
      style={{
        position: "absolute",
        [lado === "izq" ? "left" : "right"]: -alto * 0.004,
        top: alto * top,
        width: alto * 0.006,
        height: alto * largo,
        borderRadius: alto * 0.004,
        background: "linear-gradient(90deg, #2c2e33, #a9adb3 50%, #3a3c41)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.5)",
      }}
    />
  );
  return (
    <div
      style={{
        position: "absolute",
        width: anchoPantalla + marco * 2,
        height: alto,
        perspective: alto * 3.2,
        transform: `translateY(${(1 - t) * alto * 0.12 + Math.sin(f / 28) * alto * 0.005}px)`,
        opacity: t,
        ...estilo,
      }}
    >
      {/* sombra en el piso, separada del teléfono */}
      <div
        style={{
          position: "absolute",
          left: "8%",
          right: "8%",
          bottom: -alto * 0.05,
          height: alto * 0.06,
          borderRadius: "50%",
          background: "radial-gradient(50% 50% at 50% 50%, rgba(2,6,14,0.55), transparent 70%)",
          filter: `blur(${alto * 0.012}px)`,
          transform: `translateX(${-gy * alto * 0.002}px)`,
        }}
      />
      <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `rotateY(${gy}deg) rotateX(${gx}deg)` }}>
        {boton("izq", 0.17, 0.045)}
        {boton("izq", 0.25, 0.085)}
        {boton("izq", 0.35, 0.085)}
        {boton("der", 0.28, 0.13)}
        {/* marco de titanio */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: radio,
            background: `linear-gradient(${135 + gy}deg, rgba(255,255,255,0.6), transparent 16%, transparent 80%, rgba(255,255,255,0.28)), linear-gradient(160deg, #a3a6ab 0%, #4d5056 20%, #26282d 50%, #575a60 80%, #a8abb0 100%)`,
            boxShadow: `0 ${alto * 0.05}px ${alto * 0.09}px rgba(3,8,18,0.5), 0 ${alto * 0.01}px ${alto * 0.02}px rgba(3,8,18,0.35), inset 0 0 0 ${Math.max(1, alto * 0.0015)}px rgba(255,255,255,0.25), inset 0 0 0 ${alto * 0.005}px #101114`,
          }}
        />
        {/* pantalla */}
        <div
          style={{
            position: "absolute",
            inset: marco,
            borderRadius: radio - marco,
            overflow: "hidden",
            background: "#000",
            boxShadow: "0 0 0 2px #050506",
          }}
        >
          {/* barra de estado */}
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              height: altoPantalla * BARRA,
              background: "linear-gradient(180deg, #0a1628, #13233b)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: `0 ${anchoPantalla * 0.09}px`,
              color: "#fff",
              fontFamily: F.texto,
              fontWeight: 600,
              fontSize: altoPantalla * 0.022,
              zIndex: 5,
            }}
          >
            <span>9:41</span>
            <span style={{ display: "flex", gap: altoPantalla * 0.008, alignItems: "center" }}>
              {[0.4, 0.6, 0.8, 1].map((h, i) => (
                <span key={i} style={{ width: altoPantalla * 0.005, height: altoPantalla * 0.016 * h, background: "#fff", borderRadius: 1 }} />
              ))}
              <span
                style={{
                  marginLeft: altoPantalla * 0.008,
                  width: altoPantalla * 0.038,
                  height: altoPantalla * 0.018,
                  borderRadius: altoPantalla * 0.005,
                  border: `${Math.max(1, altoPantalla * 0.0018)}px solid rgba(255,255,255,0.8)`,
                  padding: 1.5,
                  display: "flex",
                }}
              >
                <span style={{ flex: 0.78, background: "#fff", borderRadius: 2 }} />
              </span>
            </span>
          </div>
          {/* isla de la cámara */}
          <span
            style={{
              position: "absolute",
              top: altoPantalla * 0.012,
              left: "50%",
              width: anchoPantalla * 0.3,
              height: altoPantalla * 0.034,
              transform: "translateX(-50%)",
              borderRadius: 999,
              background: "#000",
              zIndex: 6,
            }}
          />
          {/* página, con su cámara propia */}
          <div style={{ position: "absolute", left: 0, right: 0, top: altoPantalla * BARRA, bottom: 0, overflow: "hidden" }}>
            <div
              style={{
                position: "absolute",
                inset: 0,
                transform: `scale(${cam.zoom})`,
                transformOrigin: `${cam.x * 100}% ${cam.y * 100}%`,
              }}
            >
              {capturas.map((c, i) => {
                // cada pantalla nueva entra empujando hacia arriba a la anterior
                const entra = i === 0 ? 1 : anim(f, c.desde, c.fundido ? 8 : 14, 0, 1, SUAVE);
                const siguiente = capturas[i + 1];
                const sale = siguiente && !siguiente.fundido ? anim(f, siguiente.desde, 14, 0, 1, SUAVE) : 0;
                return (
                  <Img
                    key={c.src}
                    src={staticFile(`sanbenito/capturas/${c.src}`)}
                    style={{
                      position: "absolute",
                      inset: 0,
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      objectPosition: "top",
                      transform: c.fundido ? `translateY(${-sale * 10}%)` : `translateY(${(1 - entra) * 18 - sale * 10}%)`,
                      clipPath: i === 0 || c.fundido ? undefined : `inset(${(1 - entra) * 100}% 0 0 0)`,
                      opacity: c.fundido ? entra : 1,
                    }}
                  />
                );
              })}
              {children}
            </div>
          </div>
          {/* vidrio: reflejo diagonal que sigue al giro y brillo del borde */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(115deg, transparent ${reflejo - 22}%, rgba(255,255,255,0.13) ${reflejo}%, rgba(255,255,255,0.03) ${reflejo + 12}%, transparent ${reflejo + 24}%)`,
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.07), inset 0 0 40px rgba(0,0,0,0.25)",
              pointerEvents: "none",
              zIndex: 7,
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** Convierte un punto de la captura del celular (en px CSS de 390×664) a px dentro de la página del teléfono. */
export const puntoTel = (altoTelefono: number, x: number, y: number) => {
  const marco = altoTelefono * 0.016;
  const altoPantalla = altoTelefono - marco * 2;
  const altoPagina = altoPantalla * (1 - BARRA);
  return { x: (x / 390) * altoPagina * PROPORCION_TEL, y: (y / 664) * altoPagina };
};

/** Ancho total del teléfono para un alto dado. */
export const anchoTelefono = (alto: number) => {
  const marco = alto * 0.016;
  return (alto - marco * 2) * (1 - BARRA) * PROPORCION_TEL + marco * 2;
};

/* ---------- Notebook realista con el sitio abierto ---------- */

export const Portatil: React.FC<{
  ancho: number;
  capturas: { src: string; desde: number; circulo?: { x: number; y: number } }[];
  titulo: string;
  oscuro?: boolean;
  focos?: Foco[];
  estilo?: React.CSSProperties;
  children?: React.ReactNode;
  entrada?: number;
}> = ({ ancho, capturas, titulo, oscuro = false, focos, estilo, children, entrada = 0 }) => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  const bisel = ancho * 0.018;
  const barra = ancho * 0.028;
  const altoImg = (ancho - bisel * 2) / 1.6;
  const altoTapa = altoImg + barra + bisel * 2;
  const t = anim(f, entrada, 26);
  const cam = camaraPantalla(f, focos);
  return (
    <div style={{ position: "absolute", width: ancho, transform: `translateY(${(1 - t) * 60 * u}px)`, opacity: t, perspective: ancho * 2.4, ...estilo }}>
      {/* tapa: aluminio con bisel negro y cámara */}
      <div
        style={{
          position: "relative",
          width: ancho,
          height: altoTapa,
          borderRadius: `${ancho * 0.022}px ${ancho * 0.022}px ${ancho * 0.006}px ${ancho * 0.006}px`,
          background: "linear-gradient(180deg, #c9ccd1, #9b9fa5)",
          padding: ancho * 0.004,
          transform: "rotateX(3deg)",
          transformOrigin: "50% 100%",
          boxShadow: "0 40px 80px -30px rgba(3,8,18,0.55)",
        }}
      >
        <div style={{ position: "absolute", inset: ancho * 0.004, borderRadius: ancho * 0.019, background: "#0b0c0e", padding: bisel }}>
          <span style={{ position: "absolute", top: bisel * 0.35, left: "50%", width: bisel * 0.35, height: bisel * 0.35, borderRadius: "50%", background: "#1d2430", boxShadow: "inset 0 0 2px #5a6b85", transform: "translateX(-50%)" }} />
          <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", borderRadius: ancho * 0.004, background: oscuro ? "#0c111a" : "#f4f1ea" }}>
            {/* barra del navegador */}
            <div style={{ height: barra, display: "flex", alignItems: "center", gap: barra * 0.25, padding: `0 ${barra * 0.45}px`, background: oscuro ? "#141a24" : "#e9e5dc", borderBottom: `1px solid ${oscuro ? "#222b38" : "#d6d0c3"}` }}>
              {["#E46A5E", "#E5B84C", "#6CBF6A"].map((c) => (
                <span key={c} style={{ width: barra * 0.26, height: barra * 0.26, borderRadius: "50%", background: c }} />
              ))}
              <span style={{ marginLeft: barra * 0.5, flex: 0.55, padding: `${barra * 0.08}px ${barra * 0.45}px`, borderRadius: 999, background: oscuro ? "#0c111a" : "#fbf9f4", color: oscuro ? "#9aa6b8" : "#6b6459", fontFamily: F.texto, fontSize: barra * 0.38, whiteSpace: "nowrap", overflow: "hidden" }}>
                {titulo}
              </span>
            </div>
            <div style={{ position: "relative", height: altoImg, overflow: "hidden" }}>
              <div style={{ position: "absolute", inset: 0, transform: `scale(${cam.zoom})`, transformOrigin: `${cam.x * 100}% ${cam.y * 100}%` }}>
                {capturas.map((c, i) => {
                  const k = i === 0 ? 1 : anim(f, c.desde, c.circulo ? 26 : 16, 0, 1, SUAVE);
                  const recorte = c.circulo
                    ? `circle(${k * 130}% at ${c.circulo.x * 100}% ${c.circulo.y * 100}%)`
                    : `inset(0 0 0 ${(1 - k) * 100}%)`;
                  return (
                    <Img
                      key={c.src}
                      src={staticFile(`sanbenito/capturas/${c.src}`)}
                      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", clipPath: i === 0 ? undefined : recorte }}
                    />
                  );
                })}
                {children}
              </div>
              {/* reflejo de la pantalla */}
              <div style={{ position: "absolute", inset: 0, background: "linear-gradient(120deg, rgba(255,255,255,0.07), transparent 35%)", pointerEvents: "none" }} />
            </div>
          </div>
        </div>
      </div>
      {/* base de aluminio con la muesca para abrirla */}
      <div
        style={{
          position: "relative",
          width: ancho * 1.12,
          left: -ancho * 0.06,
          height: ancho * 0.026,
          borderRadius: `0 0 ${ancho * 0.03}px ${ancho * 0.03}px`,
          background: "linear-gradient(180deg, #e3e5e8 0%, #b8bcc2 45%, #8c9096 100%)",
          boxShadow: "0 18px 30px -10px rgba(3,8,18,0.6)",
        }}
      >
        <span style={{ position: "absolute", left: "50%", top: 0, width: ancho * 0.14, height: ancho * 0.009, transform: "translateX(-50%)", borderRadius: `0 0 ${ancho * 0.01}px ${ancho * 0.01}px`, background: "linear-gradient(180deg, #9ea2a8, #c3c6cb)" }} />
      </div>
    </div>
  );
};

/* ---------- Ventana de navegador (computadora) ---------- */

export const Navegador: React.FC<{
  ancho: number;
  capturas: { src: string; desde: number }[];
  titulo: string;
  foco?: { x: number; y: number; zoom: number; desde: number; dur: number };
  estilo?: React.CSSProperties;
  children?: React.ReactNode;
}> = ({ ancho, capturas, titulo, foco, estilo, children }) => (
  <Portatil
    ancho={ancho}
    capturas={capturas}
    titulo={titulo}
    estilo={estilo}
    focos={foco ? [{ en: foco.desde, dur: foco.dur, x: foco.x, y: foco.y, zoom: foco.zoom }] : undefined}
  >
    {children}
  </Portatil>
);

/* ---------- Cámara de la escena: sigue lo importante ---------- */

/** Encuadre de toda la escena: se acerca y se desplaza hacia cada punto (en px de la escena) en su momento. */
export const Camara: React.FC<{ focos: { en: number; x: number; y: number; zoom: number; dur?: number }[]; children: React.ReactNode }> = ({ focos, children }) => {
  const f = useCurrentFrame();
  const { W, H } = useDisenio();
  let c = { x: W / 2, y: H / 2, zoom: 1 };
  for (const k of focos) {
    const t = anim(f, k.en, k.dur ?? 30, 0, 1, SUAVE);
    c = { x: c.x + (k.x - c.x) * t, y: c.y + (k.y - c.y) * t, zoom: c.zoom + (k.zoom - c.zoom) * t };
  }
  // el punto de interés queda centrado sin dejar ver los bordes de la escena
  const tx = Math.min(0, Math.max(W - W * c.zoom, W / 2 - c.x * c.zoom));
  const ty = Math.min(0, Math.max(H - H * c.zoom, H / 2 - c.y * c.zoom));
  return (
    <AbsoluteFill style={{ transformOrigin: "0 0", transform: `translate(${tx}px, ${ty}px) scale(${c.zoom})` }}>{children}</AbsoluteFill>
  );
};

/* ---------- Empuje encadenado ---------- */

/** Cuando llega algo nuevo, lo anterior se corre (con un pequeño rebote) para hacerle lugar. */
export function empuje(f: number, en: number, distancia: number, dur = 20) {
  return interpolate(f, [en, en + dur * 0.55, en + dur], [0, distancia * 1.06, distancia], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: SUAVE,
  });
}

/* ---------- Toque (anillo dorado donde se aprieta) ---------- */

export const Toque: React.FC<{ x: number; y: number; en: number; tam?: number }> = ({ x, y, en, tam = 70 }) => {
  const f = useCurrentFrame();
  if (f < en - 8 || f > en + 30) return null;
  const llega = anim(f, en - 8, 8, 0, 1, SUAVE);
  const onda = anim(f, en, 22, 0, 1, ENTRA);
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: x - tam / 2,
          top: y - tam / 2,
          width: tam,
          height: tam,
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(241,221,160,0.75) 0%, rgba(201,164,76,0.35) 55%, transparent 72%)",
          transform: `scale(${0.6 + llega * 0.4 - (f > en ? anim(f, en, 6, 0, 0.15) : 0)})`,
          opacity: llega * (1 - anim(f, en + 8, 18)),
        }}
      />
      <div
        style={{
          position: "absolute",
          left: x - tam,
          top: y - tam,
          width: tam * 2,
          height: tam * 2,
          borderRadius: "50%",
          border: `${Math.max(2, tam * 0.04)}px solid ${C.oroClaro}`,
          transform: `scale(${0.3 + onda * 0.9})`,
          opacity: f >= en ? 1 - onda : 0,
        }}
      />
    </>
  );
};

/* ---------- Marco dorado y barrido de luz ---------- */

export const MarcoOro: React.FC = () => {
  const f = useCurrentFrame();
  const { u } = useDisenio();
  const o = anim(f, 8, 30, 0, 0.55, SUAVE) * (1 - anim(f, L.duracion - 25, 25, 0, 1, SUAVE));
  const m = 26 * u;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", inset: m, border: `${Math.max(1, 1.5 * u)}px solid ${C.oro}`, opacity: o * 0.7 }} />
      <div style={{ position: "absolute", inset: m + 8 * u, border: `${Math.max(1, 0.75 * u)}px solid ${C.oro}`, opacity: o * 0.35 }} />
    </AbsoluteFill>
  );
};

/** Banda de luz dorada que cruza la pantalla en cada cambio de escena. */
export const Barrido: React.FC = () => {
  const f = useCurrentFrame();
  const x = interpolate(f, [0, 26], [-70, 170], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE });
  const o = interpolate(f, [0, 6, 18, 26], [0, 0.55, 0.4, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // Destello anamórfico: una línea de luz horizontal que cruza en el corte, con su brillo central
  const destello = interpolate(f, [6, 10, 22], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dx = interpolate(f, [4, 24], [18, 82], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: SUAVE });
  // Fuga de luz cálida desde una esquina (como en la película fotográfica)
  const fuga = interpolate(f, [0, 10, 28], [0, 0.55, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: "screen" }}>
      <div
        style={{
          position: "absolute",
          top: "-30%",
          bottom: "-30%",
          left: `${x}%`,
          width: "28%",
          transform: "rotate(14deg)",
          background: "linear-gradient(90deg, transparent, rgba(241,221,160,0.35) 40%, rgba(255,246,220,0.55) 50%, rgba(241,221,160,0.35) 60%, transparent)",
          filter: "blur(18px)",
          opacity: o,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: "46%",
          height: "1.2%",
          background: `radial-gradient(50% 50% at ${dx}% 50%, rgba(255,244,214,0.95), rgba(241,221,160,0.45) 18%, rgba(160,190,255,0.12) 45%, transparent 70%)`,
          filter: "blur(2px)",
          opacity: destello,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: `${dx}%`,
          top: "47%",
          width: "14%",
          aspectRatio: "1",
          transform: "translate(-50%, -50%)",
          background: "radial-gradient(circle, rgba(255,248,230,0.9), rgba(241,221,160,0.35) 22%, transparent 60%)",
          opacity: destello * 0.8,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(60% 70% at 100% 0%, rgba(255,170,80,0.55), rgba(255,120,40,0.18) 40%, transparent 70%)",
          opacity: fuga,
        }}
      />
    </AbsoluteFill>
  );
};
