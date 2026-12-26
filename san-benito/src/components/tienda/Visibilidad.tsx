"use client";

/*
 * Cuando el cliente se va a otra pestaña (pedido del dueño, 26/12), con la Page Visibility API:
 *
 *  - Al irse (document.visibilityState === "hidden"): la pestaña dice «¡Vuelve! tu café se enfría»,
 *    el icono cambia por uno triste (iconos/diseno-icono-triste.svg) y se pausan los videos y los
 *    sonidos que estaban andando. La tienda no tiene música de fondo: lo que suena son los efectos
 *    cortitos de lib/sonidos, que se callan suspendiendo su AudioContext.
 *  - Al volver ("visible"): vuelven el título y el icono de siempre, siguen solo los videos y sonidos
 *    que estaban andando y aparece un aviso de bienvenida que entra con un resorte y se va solo a los 3 s.
 *
 * Solo escucha el cambio: si la página se abre directamente en segundo plano, no hace nada hasta
 * que el cliente la mira y se vuelve a ir.
 */

import { useEffect } from "react";
import { avisar } from "./Ayudas";
import { FAVICON_TRISTE } from "./favicon-triste";
import { pausarSonidos, reanudarSonidos } from "@/lib/sonidos";

export const TITULO_AUSENTE = "¡Vuelve! tu café se enfría";
const BIENVENIDA = "¡Volviste! Tu café sigue calentito";

interface Icono {
  el: HTMLLinkElement;
  href: string | null;
  type: string | null;
}

export function Visibilidad() {
  useEffect(() => {
    let ausente = false;
    let titulo = "";
    let iconos: Icono[] = [];
    let pausados: HTMLMediaElement[] = [];
    let sonaba = false;

    const alIrse = () => {
      if (ausente) return;
      ausente = true;

      titulo = document.title;
      document.title = TITULO_AUSENTE;

      iconos = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')].map((el) => ({
        el,
        href: el.getAttribute("href"),
        type: el.getAttribute("type"),
      }));
      for (const { el } of iconos) {
        el.setAttribute("type", "image/png");
        el.setAttribute("href", FAVICON_TRISTE);
      }

      pausados = [...document.querySelectorAll<HTMLMediaElement>("video, audio")].filter((m) => !m.paused && !m.ended);
      for (const m of pausados) m.pause();
      sonaba = pausarSonidos();
    };

    const alVolver = (saludar: boolean) => {
      if (!ausente) return;
      ausente = false;

      // Si mientras tanto otra parte de la página cambió el título, se deja el nuevo
      if (document.title === TITULO_AUSENTE) document.title = titulo;

      for (const { el, href, type } of iconos) {
        if (type === null) el.removeAttribute("type");
        else el.setAttribute("type", type);
        if (href === null) el.removeAttribute("href");
        else el.setAttribute("href", href);
      }
      iconos = [];

      for (const m of pausados) {
        if (m.isConnected && m.paused) void m.play()?.catch(() => {});
      }
      pausados = [];
      if (sonaba) reanudarSonidos();
      sonaba = false;

      if (saludar) avisar(BIENVENIDA, undefined, { duracion: 3000, icono: "cafe" });
    };

    const alCambiar = () => {
      if (document.visibilityState === "hidden") alIrse();
      else alVolver(true);
    };

    document.addEventListener("visibilitychange", alCambiar);
    return () => {
      document.removeEventListener("visibilitychange", alCambiar);
      alVolver(false);
    };
  }, []);

  return null;
}
