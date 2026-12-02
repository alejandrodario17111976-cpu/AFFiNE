"use client";

import { useEffect, useState } from "react";

/*
 * El color de cada producto sale de su foto: se achica a 32×32 y se promedian los píxeles con más
 * color (los casi blancos, los casi negros y lo transparente no cuentan). Así el fondo de la vitrina
 * y de la ficha toma el tono real del paquete, sin cargar nada a mano.
 */
const guardados = new Map<string, string>();

function hex(r: number, g: number, b: number) {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

function medir(img: HTMLImageElement) {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 32;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let peso = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const luz = (max + min) / 510;
    if (luz > 0.93 || luz < 0.07) continue;
    const sat = max ? (max - min) / max : 0;
    const p = 0.1 + sat * sat * 2;
    r += R * p;
    g += G * p;
    b += B * p;
    peso += p;
  }
  return peso ? hex(r / peso, g / peso, b / peso) : null;
}

/** Color principal de la foto (o el de respaldo mientras carga o si no se puede medir). */
export function useColorFoto(src: string | undefined, respaldo: string) {
  const [medido, setMedido] = useState<{ src: string; color: string } | null>(null);
  useEffect(() => {
    if (!src || guardados.has(src)) return;
    let vigente = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const c = medir(img);
        if (!c) return;
        guardados.set(src, c);
        if (vigente) setMedido({ src, color: c });
      } catch {
        // foto de otro origen sin permiso para leerla: queda el color de respaldo
      }
    };
    img.src = src;
    return () => {
      vigente = false;
    };
  }, [src]);
  if (!src) return respaldo;
  return guardados.get(src) ?? (medido?.src === src ? medido.color : respaldo);
}
