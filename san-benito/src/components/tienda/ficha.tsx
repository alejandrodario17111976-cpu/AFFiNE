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
  // Un enlace a un producto que ya no está (lo sacaron o cambió): aviso con salida, no un silencio
  const [perdido, setPerdido] = useState(false);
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
      const existe = Boolean(id && existeRef.current(id));
      setAbierto(existe ? id : null);
      setPerdido(Boolean(id) && !existe);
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

  const salir = (aProductos: boolean) => {
    setPerdido(false);
    try {
      window.history.replaceState(null, "", sinMarca());
    } catch {
      // idem
    }
    if (aProductos) document.getElementById("productos")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Contexto.Provider value={{ abierto, abrir, cerrar }}>
      {children}
      {perdido && (
        <div
          role="alertdialog"
          aria-labelledby="producto-perdido"
          className="fixed inset-x-4 bottom-4 z-[80] mx-auto flex max-w-md flex-col gap-3 rounded-2xl border border-tinta/10 bg-papel p-5 text-tinta shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)]"
        >
          <p id="producto-perdido" className="font-titulo text-2xl leading-tight">
            Ese producto ya no está en la tienda
          </p>
          <p className="text-sm text-tinta-2">Puede que se haya terminado o que cambie de nombre. Mirá los demás productos o buscalo por su nombre.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => salir(true)} className="boton-lapis h-11 cursor-pointer rounded-full px-6 text-[15px] font-medium text-marfil">
              Ver productos
            </button>
            <button type="button" onClick={() => salir(false)} className="vb vb-claro h-11 cursor-pointer rounded-full px-6 text-[15px] font-medium text-tinta">
              Cerrar
            </button>
          </div>
        </div>
      )}
    </Contexto.Provider>
  );
}

export const useFicha = () => useContext(Contexto);
