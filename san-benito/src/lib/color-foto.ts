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

export type ModoColor = "promedio" | "dominante";

/**
 * Color dominante: se agrupan los píxeles con color por tono (12 grupos de 30°) y gana el grupo con más
 * peso, junto con sus vecinos. Así una sandía da verde (y no el marrón de mezclar verde y rojo).
 */
function dominante(d: Uint8ClampedArray) {
  const peso = new Array(12).fill(0);
  const suma = Array.from({ length: 12 }, () => [0, 0, 0]);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const [R, G, B] = [d[i], d[i + 1], d[i + 2]];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const luz = (max + min) / 510;
    const sat = max ? (max - min) / max : 0;
    if (luz < 0.08 || luz > 0.95 || sat < 0.25) continue;
    let h = 0;
    if (max === R) h = ((G - B) / (max - min)) % 6;
    else if (max === G) h = (B - R) / (max - min) + 2;
    else h = (R - G) / (max - min) + 4;
    const k = (Math.floor(((h * 60 + 360) % 360) / 30) + 12) % 12;
    const p = sat * sat;
    peso[k] += p;
    suma[k][0] += R * p;
    suma[k][1] += G * p;
    suma[k][2] += B * p;
  }
  let mejor = -1;
  let k = 0;
  for (let i = 0; i < 12; i++) {
    const v = peso[i] + 0.5 * (peso[(i + 11) % 12] + peso[(i + 1) % 12]);
    if (v > mejor) [mejor, k] = [v, i];
  }
  const grupo = [(k + 11) % 12, k, (k + 1) % 12];
  const total = grupo.reduce((t, i) => t + peso[i], 0);
  if (!total) return null;
  const c = [0, 1, 2].map((j) => grupo.reduce((t, i) => t + suma[i][j], 0) / total);
  return hex(c[0], c[1], c[2]);
}

function medir(img: HTMLImageElement, modo: ModoColor = "promedio") {
  const lienzo = document.createElement("canvas");
  lienzo.width = lienzo.height = 32;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  if (modo === "dominante") return dominante(d);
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
export function useColorFoto(src: string | undefined, respaldo: string, modo: ModoColor = "promedio") {
  const [medido, setMedido] = useState<{ clave: string; color: string } | null>(null);
  const clave = src ? `${modo}|${src}` : "";
  useEffect(() => {
    if (!src || guardados.has(clave)) return;
    let vigente = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      try {
        const c = medir(img, modo);
        if (!c) return;
        guardados.set(clave, c);
        if (vigente) setMedido({ clave, color: c });
      } catch {
        // foto de otro origen sin permiso para leerla: queda el color de respaldo
      }
    };
    img.src = src;
    return () => {
      vigente = false;
    };
  }, [src, clave, modo]);
  if (!src) return respaldo;
  return guardados.get(clave) ?? (medido?.clave === clave ? medido.color : respaldo);
}
