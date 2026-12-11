"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Qué producto tiene la ficha abierta. La ficha deja su marca en la dirección (#producto=<id>):
 * el botón "atrás" del celular la cierra y un enlace con esa marca la abre directo.
 */
type ValorFicha = { abierto: string | null; abrir: (id: string) => void; cerrar: () => void };

const Contexto = createContext<ValorFicha>({ abierto: null, abrir: () => {}, cerrar: () => {} });

const PREFIJO = "#producto=";

function idDelEnlace() {
  try {
    const h = window.location.hash;
    return h.startsWith(PREFIJO) ? decodeURIComponent(h.slice(PREFIJO.length)) : null;
  } catch {
    return null;
  }
}

const sinMarca = () => `${window.location.pathname}${window.location.search}`;

export function ProveedorFicha({ existe, children }: { existe: (id: string) => boolean; children: ReactNode }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  // Si la ficha agregó un paso al historial (así "atrás" la cierra en vez de salir de la página)
  const empujado = useRef(false);
  const existeRef = useRef(existe);
  useEffect(() => {
    existeRef.current = existe;
  }, [existe]);

  useEffect(() => {
    const leer = () => {
      const id = idDelEnlace();
      if (!id) empujado.current = false;
      setAbierto(id && existeRef.current(id) ? id : null);
    };
    const t = window.setTimeout(leer, 0);
    window.addEventListener("popstate", leer);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", leer);
    };
  }, []);

  const abrir = useCallback((id: string) => {
    setAbierto(id);
    try {
      const url = `${sinMarca()}${PREFIJO}${encodeURIComponent(id)}`;
      if (empujado.current) window.history.replaceState({ ficha: id }, "", url);
      else {
        window.history.pushState({ ficha: id }, "", url);
        empujado.current = true;
      }
    } catch {
      // Sin historial (por ejemplo, en una vista embebida): la ficha anda igual
    }
  }, []);

  const cerrar = useCallback(() => {
    setAbierto(null);
    try {
      if (empujado.current) {
        empujado.current = false;
        window.history.back();
      } else if (idDelEnlace()) window.history.replaceState(null, "", sinMarca());
    } catch {
      // idem
    }
  }, []);

  return <Contexto.Provider value={{ abierto, abrir, cerrar }}>{children}</Contexto.Provider>;
}

export const useFicha = () => useContext(Contexto);
