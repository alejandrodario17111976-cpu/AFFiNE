"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const suscribir = (avisar: () => void) => {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
};

/**
 * Aviso de que el teléfono se quedó sin internet (offline banner): se puede seguir mirando y armando
 * el ticket, pero para enviarlo hace falta conexión. Cuando vuelve, lo dice unos segundos y se va.
 */
export default function SinConexion() {
  const enLinea = useSyncExternalStore(
    suscribir,
    () => navigator.onLine,
    () => true,
  );
  const [volvio, setVolvio] = useState(false);
  const antes = useRef(true);
  useEffect(() => {
    if (enLinea && !antes.current) {
      setVolvio(true);
      const t = window.setTimeout(() => setVolvio(false), 3500);
      antes.current = enLinea;
      return () => window.clearTimeout(t);
    }
    antes.current = enLinea;
  }, [enLinea]);

  if (enLinea && !volvio) return <div role="status" aria-live="polite" className="sr-only" />;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-x-4 bottom-[calc(16px+env(safe-area-inset-bottom))] z-[90] mx-auto flex max-w-md items-start gap-3 rounded-2xl px-5 py-4 text-[15px] leading-snug shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] ${
        enLinea ? "bg-[#1d6b3a] text-white" : "bg-[#2b2118] text-[#f7f3ea]"
      }`}
    >
      <span aria-hidden className={`mt-1.5 size-2.5 shrink-0 rounded-full ${enLinea ? "bg-[#8fd6a3]" : "bg-[#ff9b6b]"}`} />
      {enLinea ? (
        <p>Volviste a tener conexión.</p>
      ) : (
        <p>
          <strong className="font-semibold">Sin conexión.</strong> Podés seguir mirando y armando tu ticket; para enviarlo necesitás internet.
        </p>
      )}
    </div>
  );
}
