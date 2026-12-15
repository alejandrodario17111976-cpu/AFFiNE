"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { gsap } from "@/lib/gsap";
import {
  elegirTemporada,
  TEMPORADAS,
  type Colgante,
  type EleccionTemporada,
  type IdTemporada,
  type Temporada,
} from "@/lib/temporadas";

/* ---------- Qué fecha especial se muestra ---------- */

const ContextoTemporada = createContext<Temporada | null>(null);
export const useTemporada = () => useContext(ContextoTemporada);

/**
 * Elige la decoración según la fecha de quien mira (en su hora local) o lo que se fijó en AGL.
 * Se calcula al abrir la página en el navegador, así no depende del reloj del servidor.
 * Con ?temporada=navidad (o cualquier otra) en la dirección se puede ver una fecha de antemano.
 */
export function ProveedorTemporada({ eleccion, children }: { eleccion: EleccionTemporada; children: ReactNode }) {
  const [t, setT] = useState<Temporada | null>(null);
  useEffect(() => {
    const pedida = new URLSearchParams(location.search).get("temporada");
    const valida =
      pedida === "ninguna" || (TEMPORADAS as readonly string[]).includes(pedida ?? "") ? (pedida as EleccionTemporada) : null;
    const elegir = () => setT(elegirTemporada(valida ?? eleccion, new Date()));
    elegir();
    // Si la página queda abierta de un día para otro, la decoración cambia sola
    const reloj = window.setInterval(elegir, 30 * 60 * 1000);
    return () => window.clearInterval(reloj);
  }, [eleccion]);
  return <ContextoTemporada.Provider value={t}>{children}</ContextoTemporada.Provider>;
}

/** Variables de color de la fecha, para la raíz de la tienda. */
export function estiloTemporada(t: Temporada | null): CSSProperties | undefined {
  if (!t) return undefined;
  return { "--tm-1": t.colores[0], "--tm-2": t.colores[1], "--tm-3": t.colores[2] } as CSSProperties;
}

const reducido = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Partículas que caen o suben por toda la página ---------- */

type P = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  giro: number;
  vgiro: number;
  fase: number;
  color: string;
  vida: number;
  tipo: number;
};

/** El mismo color, más oscuro (f = cuánto se apaga, de 0 a 1). */
function oscurecer(hex: string, f: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - f)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function dibujarCorazon(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.35);
  ctx.bezierCurveTo(-r * 1.2, -r * 0.4, -r * 0.5, -r * 1.25, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.5, -r * 1.25, r * 1.2, -r * 0.4, 0, r * 0.35);
  ctx.closePath();
  ctx.fill();
}

function dibujarEstrella(ctx: CanvasRenderingContext2D, r: number, puntas = 4) {
  ctx.beginPath();
  for (let i = 0; i < puntas * 2; i++) {
    const a = (i / (puntas * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 ? r * 0.28 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

export function ParticulasTemporada() {
  const t = useTemporada();
  const lienzo = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const tipo = t?.particulas;
    const c = lienzo.current;
    if (!tipo || !c || reducido()) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const colores = t.colores;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const medir = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    medir();
    window.addEventListener("resize", medir);

    const angosto = w < 768;
    const cuantas =
      tipo === "fuegos" ? 0 : tipo === "globos" || tipo === "murcielagos" ? (angosto ? 5 : 9) : tipo === "estrellas" ? (angosto ? 18 : 34) : angosto ? 24 : 46;
    const sube = tipo === "corazones" || tipo === "globos";
    const nueva = (alAzar: boolean): P => {
      const r =
        tipo === "nieve"
          ? 1.4 + Math.random() ** 2 * 3.6
          : tipo === "globos"
            ? 14 + Math.random() * 10
            : tipo === "murcielagos"
              ? 9 + Math.random() * 7
              : tipo === "estrellas"
                ? 2 + Math.random() * 4
                : 4 + Math.random() * 5;
      const vel = tipo === "nieve" ? 18 + r * 9 : tipo === "globos" ? 26 + Math.random() * 20 : 30 + Math.random() * 45;
      return {
        x: Math.random() * w,
        y: alAzar ? Math.random() * h : sube ? h + 40 : -40,
        vx: tipo === "murcielagos" ? (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 50) : 0,
        vy: tipo === "murcielagos" ? 0 : tipo === "estrellas" ? 4 : sube ? -vel : vel,
        r,
        giro: Math.random() * Math.PI * 2,
        vgiro: (Math.random() - 0.5) * 3,
        fase: Math.random() * Math.PI * 2,
        color: tipo === "nieve" ? "#FFFFFF" : tipo === "uvas" ? colores[Math.random() < 0.7 ? 0 : 1] : colores[Math.floor(Math.random() * colores.length)],
        vida: 1,
        tipo: Math.random() < 0.22 ? 1 : 0,
      };
    };
    const ps: P[] = Array.from({ length: cuantas }, () => nueva(true));
    const chispas: P[] = [];
    let proximoFuego = 0;
    let viento = 0;
    let ultimoScroll = window.scrollY;

    /**
     * Figuras ya dibujadas (con su sombra y su degradé) en lienzos chiquitos: en cada cuadro solo se
     * estampan. Armar degradés y sombras borrosas por cada copo, 60 veces por segundo, era lo que
     * más trabajo le daba al celular en toda la página.
     */
    const sprites = new Map<string, HTMLCanvasElement>();
    const estampar = (clave: string, lado: number, pintar: (g: CanvasRenderingContext2D) => void) => {
      let sp = sprites.get(clave);
      if (!sp) {
        sp = document.createElement("canvas");
        sp.width = sp.height = Math.ceil(lado * dpr);
        const g = sp.getContext("2d");
        if (g) {
          g.scale(dpr, dpr);
          g.translate(lado / 2, lado / 2);
          pintar(g);
        }
        sprites.set(clave, sp);
      }
      ctx.drawImage(sp, -lado / 2, -lado / 2, lado, lado);
    };

    const dibujar = (p: P, tiempo: number) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      switch (tipo) {
        case "nieve": {
          // Copos con un contorno apenas azulado: se ven también sobre el papel claro
          ctx.globalAlpha = 0.9;
          const r = Math.round(p.r * 4) / 4;
          if (p.tipo && p.r > 2.6) {
            ctx.rotate(p.giro);
            estampar(`cristal${r}`, 2 * (r * 1.6 + 4), (g) => {
              g.strokeStyle = "rgba(255,255,255,0.95)";
              g.lineWidth = 1;
              g.shadowColor = "rgba(40,70,110,0.45)";
              g.shadowBlur = 2;
              for (let i = 0; i < 6; i++) {
                g.rotate(Math.PI / 3);
                g.beginPath();
                g.moveTo(0, 0);
                g.lineTo(0, -r * 1.6);
                g.moveTo(0, -r * 0.9);
                g.lineTo(r * 0.45, -r * 1.25);
                g.moveTo(0, -r * 0.9);
                g.lineTo(-r * 0.45, -r * 1.25);
                g.stroke();
              }
            });
          } else {
            estampar(`copo${r}`, 2 * (r + 4), (g) => {
              const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
              gr.addColorStop(0, "rgba(255,255,255,1)");
              gr.addColorStop(0.6, "rgba(255,255,255,0.85)");
              gr.addColorStop(1, "rgba(200,215,235,0)");
              g.fillStyle = gr;
              g.shadowColor = "rgba(40,70,110,0.35)";
              g.shadowBlur = 2;
              g.beginPath();
              g.arc(0, 0, r, 0, Math.PI * 2);
              g.fill();
            });
          }
          break;
        }
        case "confeti": {
          ctx.rotate(p.giro);
          ctx.scale(1, Math.cos(tiempo * 4 + p.fase));
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.9;
          ctx.fillRect(-p.r * 0.5, -p.r, p.r, p.r * 2);
          break;
        }
        case "corazones": {
          ctx.rotate(Math.sin(tiempo + p.fase) * 0.3);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.75;
          dibujarCorazon(ctx, p.r * 1.3);
          break;
        }
        case "petalos":
        case "hojas": {
          ctx.rotate(p.giro);
          ctx.scale(1, 0.6 + Math.abs(Math.cos(tiempo * 2 + p.fase)) * 0.4);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          if (tipo === "petalos") {
            ctx.ellipse(0, 0, p.r * 0.7, p.r * 1.3, 0, 0, Math.PI * 2);
          } else {
            ctx.moveTo(0, -p.r * 1.4);
            ctx.quadraticCurveTo(p.r * 1.2, 0, 0, p.r * 1.4);
            ctx.quadraticCurveTo(-p.r * 1.2, 0, 0, -p.r * 1.4);
          }
          ctx.fill();
          break;
        }
        case "huevos": {
          ctx.rotate(Math.sin(tiempo + p.fase) * 0.4);
          ctx.fillStyle = p.color;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.8, p.r * 1.05, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.85)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (let i = -4; i <= 4; i++) ctx.lineTo(i * p.r * 0.18, i % 2 ? -p.r * 0.12 : p.r * 0.12);
          ctx.stroke();
          break;
        }
        case "globos": {
          ctx.rotate(Math.sin(tiempo * 0.8 + p.fase) * 0.12);
          ctx.strokeStyle = "rgba(90,90,90,0.5)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, p.r * 1.2);
          ctx.quadraticCurveTo(p.r * 0.4, p.r * 2.2, 0, p.r * 3.4);
          ctx.stroke();
          const g = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.45, p.r * 0.1, 0, 0, p.r * 1.2);
          g.addColorStop(0, "rgba(255,255,255,0.85)");
          g.addColorStop(0.25, p.color);
          g.addColorStop(1, p.color);
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 1.2, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "murcielagos": {
          const aleteo = Math.sin(tiempo * 14 + p.fase);
          ctx.scale(p.vx < 0 ? -1 : 1, 1);
          ctx.fillStyle = "#1b1424";
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(-p.r * 0.6, -p.r * (0.2 + aleteo * 0.6), -p.r * 1.4, -p.r * aleteo * 0.5);
          ctx.quadraticCurveTo(-p.r * 0.8, p.r * 0.1, -p.r * 0.5, p.r * 0.3);
          ctx.quadraticCurveTo(-p.r * 0.2, p.r * 0.1, 0, p.r * 0.35);
          ctx.quadraticCurveTo(p.r * 0.2, p.r * 0.1, p.r * 0.5, p.r * 0.3);
          ctx.quadraticCurveTo(p.r * 0.8, p.r * 0.1, p.r * 1.4, -p.r * aleteo * 0.5);
          ctx.quadraticCurveTo(p.r * 0.6, -p.r * (0.2 + aleteo * 0.6), 0, 0);
          ctx.fill();
          break;
        }
        case "uvas": {
          // Uvas: granos redondos con brillo, como recién cosechadas
          const g = ctx.createRadialGradient(-p.r * 0.35, -p.r * 0.4, p.r * 0.08, 0, 0, p.r);
          g.addColorStop(0, "rgba(255,255,255,0.75)");
          g.addColorStop(0.22, p.color);
          g.addColorStop(1, oscurecer(p.color, 0.45));
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.92, p.r, Math.sin(tiempo + p.fase) * 0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "estrellas": {
          ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(tiempo * 1.6 + p.fase));
          const r = Math.round(p.r * 4) / 4;
          estampar(`estrella${r}${p.color}`, 2 * (r * 1.6 + 10), (g) => {
            g.fillStyle = p.color;
            g.shadowColor = p.color;
            g.shadowBlur = 6;
            dibujarEstrella(g, r * 1.6);
          });
          break;
        }
      }
      ctx.restore();
    };

    const tic = (tiempo: number, deltaMs: number) => {
      if (document.hidden) return;
      const dt = Math.min(0.05, deltaMs / 1000);
      // El scroll empuja un poco las partículas (y el viento se calma solo)
      const sy = window.scrollY;
      viento = viento * 0.94 + (sy - ultimoScroll) * 0.6;
      ultimoScroll = sy;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.x += (p.vx + Math.sin(tiempo * 0.9 + p.fase) * (tipo === "globos" ? 6 : 18)) * dt;
        p.y += (p.vy - viento * (tipo === "nieve" ? 0.6 : 0.3)) * dt;
        p.giro += p.vgiro * dt;
        if (p.y > h + 50 || p.y < -60 || p.x < -60 || p.x > w + 60) {
          ps[i] = nueva(false);
          if (tipo === "murcielagos") {
            ps[i].x = ps[i].vx > 0 ? -40 : w + 40;
            ps[i].y = Math.random() * h * 0.6;
          }
          if (tipo === "estrellas") ps[i].y = Math.random() * h;
        }
        dibujar(p, tiempo);
      }
      if (tipo === "fuegos") {
        // Fuegos artificiales solo mientras se ve la portada; más abajo, chispas doradas sueltas
        const enPortada = sy < h * 0.8;
        if (tiempo > proximoFuego && enPortada) {
          proximoFuego = tiempo + 0.7 + Math.random() * 0.9;
          const cx = w * (0.15 + Math.random() * 0.7);
          const cy = h * (0.15 + Math.random() * 0.3);
          const color = colores[Math.floor(Math.random() * colores.length)];
          const n = angosto ? 26 : 44;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2;
            const v = 90 + Math.random() * 110;
            chispas.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.6, giro: 0, vgiro: 0, fase: 0, color, vida: 1, tipo: 0 });
          }
        }
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let k = chispas.length - 1; k >= 0; k--) {
          const s = chispas[k];
          s.vy += 70 * dt;
          s.vx *= 0.985;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.vida -= dt * 0.75;
          if (s.vida <= 0) {
            chispas.splice(k, 1);
            continue;
          }
          ctx.globalAlpha = s.vida;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.04, s.y - s.vy * 0.04);
          ctx.stroke();
        }
        ctx.restore();
      }
    };
    gsap.ticker.add(tic);
    return () => {
      gsap.ticker.remove(tic);
      window.removeEventListener("resize", medir);
      ctx.clearRect(0, 0, w, h);
    };
  }, [t]);

  if (!t?.particulas) return null;
  return <canvas ref={lienzo} aria-hidden className="pointer-events-none fixed inset-0 z-[17] h-full w-full" />;
}

/* ---------- Guirnalda en el borde del encabezado ---------- */

const COLORES_LUCES = ["#FF4D4D", "#FFD25E", "#4CD3A5", "#5AA8FF", "#FF8BD1"];

export function GuirnaldaEncabezado() {
  const t = useTemporada();
  const tramos = 8;
  const piezas = useMemo(() => {
    if (!t?.guirnalda || t.guirnalda === "cinta") return [];
    const n = t.guirnalda === "luces" ? 40 : 32;
    return Array.from({ length: n }, (_, i) => {
      const f = (i + 0.5) / n;
      const enTramo = (f * tramos) % 1;
      return {
        x: f * 100,
        y: 4 + 4 * 9 * enTramo * (1 - enTramo),
        color:
          t.guirnalda === "luces" ? (t.id === "navidad" ? COLORES_LUCES[i % COLORES_LUCES.length] : t.colores[i % 2 === 0 ? 0 : 2]) : t.colores[i % t.colores.length],
        retraso: ((i * 0.37) % 1.8).toFixed(2),
        dur: (1.4 + ((i * 0.53) % 1.2)).toFixed(2),
      };
    });
  }, [t]);
  if (!t?.guirnalda) return null;
  if (t.guirnalda === "cinta") {
    return <div aria-hidden className="filete-temporada pointer-events-none absolute inset-x-0 -bottom-[3px] h-[3px]" />;
  }
  // Hilo: una curva por tramo (cuelga entre los ganchos)
  const hilo = Array.from({ length: tramos }, (_, i) => {
    const x0 = (i / tramos) * 1000;
    const x1 = ((i + 1) / tramos) * 1000;
    return `M${x0} 4 Q${(x0 + x1) / 2} 22 ${x1} 4`;
  }).join(" ");
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-full h-7 overflow-visible">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 28" preserveAspectRatio="none">
        <path d={hilo} fill="none" stroke="rgba(30,40,30,0.75)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      </svg>
      {piezas.map((p, i) => (
        <span
          key={i}
          className={t.guirnalda === "luces" ? "luz-guirnalda absolute" : "colgante absolute"}
          style={
            {
              left: `${p.x}%`,
              top: `${p.y}px`,
              "--luz": p.color,
              "--retraso": `${p.retraso}s`,
              "--dur": `${t.guirnalda === "luces" ? p.dur : Number(p.dur) * 2.4}s`,
              "--giro": "4deg",
            } as CSSProperties
          }
        >
          {t.guirnalda === "luces" ? (
            <svg width="9" height="15" viewBox="0 0 9 15" className="-translate-x-1/2">
              <rect x="2.5" y="0" width="4" height="4" rx="1" fill="#3b3b33" />
              <path d="M4.5 3.5 C8.5 6 8.5 12 4.5 14.5 C0.5 12 0.5 6 4.5 3.5Z" fill={p.color} />
              <ellipse cx="3.3" cy="8" rx="1" ry="2" fill="rgba(255,255,255,0.7)" />
            </svg>
          ) : t.guirnalda === "banderines" ? (
            <svg width="16" height="20" viewBox="0 0 16 20" className="-translate-x-1/2">
              <path d="M0 0 H16 L8 19Z" fill={p.color} stroke="rgba(0,0,0,0.12)" strokeWidth="0.6" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 14 14" className="-translate-x-1/2">
              {[0, 72, 144, 216, 288].map((a) => (
                <ellipse key={a} cx="7" cy="3.6" rx="2.4" ry="3.4" fill={p.color} transform={`rotate(${a} 7 7)`} />
              ))}
              <circle cx="7" cy="7" r="2" fill="#F6C443" />
            </svg>
          )}
        </span>
      ))}
    </div>
  );
}

/* ---------- Adornos que cuelgan en la portada ---------- */

export function FormaColgante({ tipo, colores, tam = 48, indice = 0 }: { tipo: Colgante; colores: [string, string, string]; tam?: number; indice?: number }) {
  const c = colores[indice % colores.length];
  const id = `cg-${tipo}-${indice}`;
  switch (tipo) {
    case "esferas":
      return (
        <svg width={tam} height={tam * 1.12} viewBox="0 0 50 56">
          <defs>
            <radialGradient id={id} cx="35%" cy="38%" r="70%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
              <stop offset="18%" stopColor={c} />
              <stop offset="100%" stopColor={c} stopOpacity="0.75" />
            </radialGradient>
          </defs>
          <rect x="19" y="0" width="12" height="8" rx="2" fill="#D9B35B" />
          <rect x="19" y="5" width="12" height="2" fill="#9C7A2E" />
          <circle cx="25" cy="31" r="23" fill={`url(#${id})`} />
          <circle cx="25" cy="31" r="23" fill="none" stroke="rgba(0,0,0,0.18)" />
          <path d="M3.5 33 Q25 40 46.5 33" fill="none" stroke="#E9C46A" strokeWidth="2" opacity="0.9" />
          <path d="M5 26 Q25 32 45 26" fill="none" stroke="#fff" strokeWidth="1" opacity="0.5" strokeDasharray="1 3" />
        </svg>
      );
    case "estrellas":
    case "soles": {
      const puntas = tipo === "soles" ? 16 : 5;
      const pts = Array.from({ length: puntas * 2 }, (_, i) => {
        const a = (i / (puntas * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 ? (tipo === "soles" ? 15 : 10) : 24;
        return `${25 + Math.cos(a) * r},${25 + Math.sin(a) * r}`;
      }).join(" ");
      return (
        <svg width={tam} height={tam} viewBox="0 0 50 50">
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFF1C2" />
              <stop offset="50%" stopColor="#F6B40E" />
              <stop offset="100%" stopColor="#B07A12" />
            </linearGradient>
          </defs>
          <polygon points={pts} fill={`url(#${id})`} stroke="#8A5E0B" strokeWidth="0.6" />
          {tipo === "soles" && (
            <g fill="#8A5E0B">
              <circle cx="25" cy="25" r="9" fill="#F9C94B" stroke="#8A5E0B" strokeWidth="0.6" />
              <circle cx="21.5" cy="23" r="1" />
              <circle cx="28.5" cy="23" r="1" />
              <path d="M21 28 Q25 31 29 28" fill="none" stroke="#8A5E0B" strokeWidth="0.9" />
            </g>
          )}
        </svg>
      );
    }
    case "corazones":
      return (
        <svg width={tam} height={tam} viewBox="0 0 50 50">
          <path d="M25 44 C2 28 6 8 18 8 C22 8 25 12 25 14 C25 12 28 8 32 8 C44 8 48 28 25 44Z" fill={c} />
          <ellipse cx="16" cy="17" rx="4" ry="6" fill="#fff" opacity="0.35" transform="rotate(-30 16 17)" />
        </svg>
      );
    case "escarapelas":
      return (
        <svg width={tam} height={tam * 1.3} viewBox="0 0 50 65">
          <path d="M18 38 L12 64 L19 58 L24 63 L25 40Z" fill="#74ACDF" />
          <path d="M32 38 L38 64 L31 58 L26 63 L25 40Z" fill="#F7F7F2" stroke="#cfd7df" strokeWidth="0.5" />
          <circle cx="25" cy="25" r="22" fill="#74ACDF" />
          {Array.from({ length: 24 }, (_, i) => (
            <line key={i} x1="25" y1="25" x2={25 + Math.cos((i / 24) * Math.PI * 2) * 22} y2={25 + Math.sin((i / 24) * Math.PI * 2) * 22} stroke="rgba(255,255,255,0.35)" strokeWidth="0.6" />
          ))}
          <circle cx="25" cy="25" r="14" fill="#F7F7F2" />
          <circle cx="25" cy="25" r="8" fill="#74ACDF" />
        </svg>
      );
    case "huevos":
      return (
        <svg width={tam * 0.82} height={tam} viewBox="0 0 41 50">
          <ellipse cx="20.5" cy="27" rx="18" ry="22" fill={c} />
          <path d="M3 24 L8 20 L13 24 L18 20 L23 24 L28 20 L33 24 L38 20" fill="none" stroke="#fff" strokeWidth="2" opacity="0.85" />
          <path d="M3 33 Q20.5 38 38 33" fill="none" stroke={colores[(indice + 1) % 3]} strokeWidth="3" />
          <ellipse cx="13" cy="15" rx="3" ry="5" fill="#fff" opacity="0.4" />
        </svg>
      );
    case "calabazas":
      return (
        <svg width={tam} height={tam} viewBox="0 0 50 50">
          <path d="M25 9 Q27 3 31 2" stroke="#3E6B2B" strokeWidth="3" fill="none" strokeLinecap="round" />
          <ellipse cx="25" cy="30" rx="22" ry="17" fill="#F77F00" />
          <ellipse cx="25" cy="30" rx="12" ry="17" fill="#FF9A1F" />
          <ellipse cx="25" cy="30" rx="4" ry="17" fill="#E06F00" />
          <path d="M14 26 L19 22 L20 28Z M36 26 L31 22 L30 28Z" fill="#2B1600" />
          <path d="M15 35 Q25 42 35 35 L32 36 L30 34 L27 37 L25 34 L23 37 L20 34 L18 36Z" fill="#2B1600" />
        </svg>
      );
    case "racimos": {
      // Racimo de uvas con su hoja de parra
      const granos = [
        [25, 18], [17, 19], [33, 19], [21, 26], [29, 26], [13, 27], [37, 27],
        [17, 34], [25, 34], [33, 34], [21, 41], [29, 41], [25, 48],
      ];
      return (
        <svg width={tam} height={tam * 1.14} viewBox="0 0 50 57">
          <defs>
            <radialGradient id={id} cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.8" />
              <stop offset="25%" stopColor={colores[0]} />
              <stop offset="100%" stopColor="#1d0610" />
            </radialGradient>
          </defs>
          <path d="M25 2 Q26 8 25 12" stroke="#6B4A2A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M26 9 C34 2 46 4 47 12 C40 11 36 15 30 13Z" fill={colores[1]} />
          {granos.map(([x, y], k) => (
            <circle key={k} cx={x} cy={y} r="5.2" fill={`url(#${id})`} />
          ))}
        </svg>
      );
    }
    case "mates":
      return (
        <svg width={tam} height={tam * 1.25} viewBox="0 0 50 62">
          <path d="M33 2 L27 24" stroke="#C9C9C9" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="25" cy="24" rx="13" ry="4" fill="#3C5A22" />
          <path d="M10 26 C6 40 12 58 25 58 C38 58 44 40 40 26 Z" fill={colores[2]} />
          <path d="M10 26 C6 40 12 58 25 58 C38 58 44 40 40 26 Z" fill="none" stroke="rgba(0,0,0,0.25)" />
          <rect x="9" y="24" width="32" height="5" rx="2" fill="#C9A44C" />
          <ellipse cx="18" cy="38" rx="3" ry="7" fill="#fff" opacity="0.18" />
        </svg>
      );
    case "globos":
      return (
        <svg width={tam} height={tam * 1.9} viewBox="0 0 50 95">
          <defs>
            <radialGradient id={id} cx="35%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#fff" stopOpacity="0.85" />
              <stop offset="22%" stopColor={c} />
              <stop offset="100%" stopColor={c} />
            </radialGradient>
          </defs>
          <path d="M25 52 Q30 70 22 94" stroke="rgba(80,80,80,0.6)" fill="none" />
          <ellipse cx="25" cy="25" rx="21" ry="25" fill={`url(#${id})`} />
          <path d="M22 50 L28 50 L25 54Z" fill={c} />
        </svg>
      );
  }
}

/**
 * Esferas navideñas de verdad: fotos libres de derechos (CC0) recortadas con IA.
 * Azules con cinta de organza: rawpixel "Free Christmas bauble image" (dominio público).
 * Rojas mate: StockSnap "Christmas Baubles", de Birch Landing Home (CC0).
 * Las azules traen la cinta larga (el casquete está a 1000 de 1244 px, con la esfera de 260 px):
 * se corre la foto hacia arriba y la cinta sale de debajo del encabezado.
 */
type Adorno = {
  src: string;
  /** Dónde se ata el hilo: x e y como fracción del ancho y alto de la imagen. Sin gancho: trae su cinta. */
  gancho?: number;
  ganchoY?: number;
};

const ESFERAS_REALES: Adorno[] = [
  { src: "esfera-azul-1.webp" },
  { src: "esfera-roja-1.webp", gancho: 0.644 },
  { src: "esfera-azul-2.webp" },
  { src: "esfera-roja-2.webp", gancho: 0.625 },
  { src: "esfera-azul-3.webp" },
  { src: "esfera-roja-1.webp", gancho: 0.644 },
];

/**
 * Adornos de las demás fechas: modelados y renderizados en 3D con materiales físicos (oro, vidrio,
 * látex, cinta de raso, uvas, calabaza de mate) e iluminación de estudio real (HDRI libre de Poly Haven).
 * El generador está en scripts/adornos-3d.
 */
const ADORNOS: Partial<Record<Colgante, Adorno[]>> = {
  esferas: ESFERAS_REALES,
  estrellas: [
    { src: "estrella-oro.webp", gancho: 0.482 },
    { src: "estrella-plata.webp", gancho: 0.482 },
  ],
  corazones: [
    { src: "corazon-rojo.webp", gancho: 0.47, ganchoY: 0.07 },
    { src: "corazon-rosa.webp", gancho: 0.47, ganchoY: 0.07 },
  ],
  escarapelas: [{ src: "escarapela.webp", gancho: 0.477 }],
  huevos: [
    { src: "huevo-amarillo.webp", gancho: 0.398 },
    { src: "huevo-celeste.webp", gancho: 0.398 },
    { src: "huevo-rosa.webp", gancho: 0.398 },
  ],
  calabazas: [{ src: "calabaza.webp", gancho: 0.55 }],
  globos: ["rojo", "azul", "amarillo", "verde", "naranja"].map((c) => ({ src: `globo-${c}.webp` })),
  soles: [{ src: "sol.webp", gancho: 0.478 }],
  racimos: [
    { src: "racimo-tinto.webp", gancho: 0.613 },
    { src: "racimo-blanco.webp", gancho: 0.613 },
  ],
  mates: [{ src: "mate.webp", gancho: 0.495, ganchoY: 0.25 }],
};

/** Algunas fechas usan sus propios colores del mismo adorno. */
const ADORNOS_FECHA: Partial<Record<string, Adorno[]>> = {
  // Navidad: las esferas de siempre con un bastón de caramelo y un copo dorado (modelos 3D de Adobe
  // Stock con licencia gratuita, renderizados con sus texturas PBR)
  navidad: [
    { src: "esfera-azul-1.webp" },
    { src: "esfera-roja-1.webp", gancho: 0.644 },
    { src: "baston-caramelo.webp", gancho: 0.5 },
    { src: "esfera-azul-2.webp" },
    { src: "copo-oro.webp", gancho: 0.525 },
    { src: "baston-caramelo.webp", gancho: 0.5 },
  ],
  "dulce-de-leche": [{ src: "corazon-caramelo.webp", gancho: 0.47, ganchoY: 0.07 }],
  madre: [
    { src: "corazon-rosa.webp", gancho: 0.47, ganchoY: 0.07 },
    { src: "corazon-rojo.webp", gancho: 0.47, ganchoY: 0.07 },
  ],
  vino: [{ src: "racimo-tinto.webp", gancho: 0.613 }],
  malbec: [{ src: "racimo-tinto.webp", gancho: 0.613 }],
};

const rutaAdorno = (archivo: string) => `${process.env.NEXT_PUBLIC_BASE_ADORNOS ?? "/adornos"}/${archivo}`;

function ColganteReal({ adorno, largo, tam, flota }: { adorno: Adorno; largo: number; tam: number; flota: boolean }) {
  const e = adorno;
  if (flota) {
    // Globo: flota con su cinta colgando debajo del nudo
    return (
      <div className="flex flex-col items-center drop-shadow-[0_14px_16px_rgba(0,0,0,0.3)]">
        {/* eslint-disable-next-line @next/next/no-img-element -- adorno decorativo de tamaño fijo */}
        <img src={rutaAdorno(e.src)} alt="" decoding="async" width={tam} className="max-w-none" />
        <svg width="14" height={tam * 1.1} viewBox="0 0 14 100" preserveAspectRatio="none" className="-mt-1" aria-hidden>
          <path d="M7 0 C1 18 13 34 7 52 S1 82 7 100" fill="none" stroke="rgba(235,235,235,0.85)" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>
    );
  }
  if (e.gancho === undefined) {
    // Con cinta: la foto es alta; sólo se ve desde el borde de arriba hasta la esfera
    const casquete = (tam * 1000) / 260;
    return (
      <div className="relative drop-shadow-[0_12px_14px_rgba(0,0,0,0.38)]" style={{ width: tam, height: largo + tam * 1.02 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- adorno decorativo de tamaño fijo */}
        <img src={rutaAdorno(e.src)} alt="" decoding="async" width={tam} className="absolute left-0 max-w-none" style={{ top: largo - casquete }} />
      </div>
    );
  }
  // Con hilo dorado atado al gancho
  return (
    <div className="flex flex-col items-center">
      <div className="w-px bg-gradient-to-b from-oro/25 to-oro/80" style={{ height: largo }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- adorno decorativo de tamaño fijo */}
      <img
        src={rutaAdorno(e.src)}
        alt=""
        decoding="async"
        width={tam}
        className="-mt-px max-w-none drop-shadow-[0_12px_14px_rgba(0,0,0,0.38)]"
        style={{ transform: `translate(${(0.5 - e.gancho) * 100}%, -${(e.ganchoY ?? 0) * 100}%)` }}
      />
    </div>
  );
}

export function ColgantesPortada() {
  const t = useTemporada();
  const capa = useRef<HTMLDivElement>(null);
  const angosto = useSyncExternalStore(
    (avisar) => {
      window.addEventListener("resize", avisar);
      return () => window.removeEventListener("resize", avisar);
    },
    () => window.innerWidth < 768,
    () => false,
  );

  // El puntero empuja los adornos: cada uno se hamaca según la velocidad del mouse al pasar cerca
  useEffect(() => {
    const el = capa.current;
    if (!el || !t?.colgantes || reducido()) return;
    const piezas = Array.from(el.querySelectorAll<HTMLElement>("[data-empuje]"));
    const giros = piezas.map((p) => gsap.quickTo(p, "rotation", { duration: 1.6, ease: "elastic.out(1, 0.25)" }));
    let px = 0;
    const mover = (e: PointerEvent) => {
      const vx = e.clientX - px;
      px = e.clientX;
      piezas.forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        if (Math.hypot(dx, dy) < 140) giros[i](gsap.utils.clamp(-22, 22, vx * 0.8));
        else giros[i](0);
      });
    };
    window.addEventListener("pointermove", mover, { passive: true });
    return () => window.removeEventListener("pointermove", mover);
  }, [t]);

  if (!t?.colgantes) return null;
  const flotan = t.colgantes === "globos";
  const lista = ADORNOS_FECHA[t.id] ?? ADORNOS[t.colgantes];
  const lugares = (angosto ? [0.58, 0.74, 0.87] : [0.46, 0.58, 0.7, 0.81, 0.92, 0.36]).map((x, i) => ({
    x,
    largo: [70, 140, 40, 110, 60, 170][i],
    tam: (angosto ? 34 : 46) + ((i * 7) % 16),
  }));
  return (
    <div ref={capa} aria-hidden className="pointer-events-none absolute inset-x-0 top-[var(--alto-encabezado)] z-[18] h-[60svh] overflow-hidden">
      {lugares.map((l, i) => (
        <div
          key={i}
          className="absolute top-0"
          style={{ left: `${l.x * 100}%`, ...(flotan ? { top: "auto", bottom: `${10 + ((i * 13) % 30)}%` } : null) }}
        >
          <div data-empuje style={{ transformOrigin: "50% 0" }}>
            <div
              className={flotan ? "flota" : "colgante"}
              style={{ "--dur": `${4.5 + (i % 3) * 1.3}s`, "--retraso": `${-i * 0.9}s`, "--giro": `${2.5 + (i % 3)}deg` } as CSSProperties}
            >
              {lista ? (
                <ColganteReal adorno={lista[i % lista.length]} largo={l.largo} tam={Math.round(l.tam * (flotan ? 1.5 : 1.3))} flota={flotan} />
              ) : (
                <>
                  {!flotan && <div className="mx-auto w-px bg-gradient-to-b from-oro/20 to-oro/70" style={{ height: l.largo }} />}
                  <div className="-mt-1 flex justify-center drop-shadow-[0_10px_14px_rgba(0,0,0,0.35)]">
                    <FormaColgante tipo={t.colgantes!} colores={t.colores} tam={l.tam} indice={i} />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Adorno chiquito junto a los títulos de sección (acebo en Navidad, escarapela en fechas patrias…). */
export function AdornoTitulo() {
  const t = useTemporada();
  if (!t || t.solemne) return null;
  if (t.id === "navidad") {
    return (
      <svg aria-hidden className="adorno-titulo" viewBox="0 0 40 40">
        <path d="M20 22 C10 10 2 16 4 8 C10 12 14 6 20 14Z" fill="#1F6B45" />
        <path d="M20 22 C30 10 38 16 36 8 C30 12 26 6 20 14Z" fill="#2E8A5C" />
        <circle cx="17" cy="24" r="4.5" fill="#C8102E" />
        <circle cx="24" cy="25" r="4.5" fill="#B3132B" />
        <circle cx="20.5" cy="18.5" r="4" fill="#D7263D" />
      </svg>
    );
  }
  if (!t.colgantes) return null;
  // Junto al título va el mismo adorno 3D que cuelga en la portada
  const adorno = (ADORNOS_FECHA[t.id] ?? ADORNOS[t.colgantes])?.[0];
  if (adorno) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- adorno decorativo chiquito
      <img src={rutaAdorno(adorno.src)} alt="" aria-hidden decoding="async" loading="lazy" className="adorno-titulo object-contain" />
    );
  }
  return (
    <span aria-hidden className="adorno-titulo inline-flex items-center justify-center [&>svg]:h-full [&>svg]:w-auto">
      <FormaColgante tipo={t.colgantes} colores={t.colores} tam={40} indice={0} />
    </span>
  );
}

export const idTemporadaValido = (v: unknown): v is IdTemporada => (TEMPORADAS as readonly unknown[]).includes(v);
