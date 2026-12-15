"use client";

import { useEffect, useRef, useState, type ImgHTMLAttributes } from "react";

/**
 * Foto con esqueleto (skeleton): mientras se baja, en su lugar se ve una silueta gris que late
 * suave; cuando llega, la foto aparece con un fundido corto. Las fotos recortadas tienen fondo
 * transparente, por eso el esqueleto es un elemento aparte y no el fondo del contenedor.
 * `claseEsqueleto` ubica la silueta (el contenedor tiene que ser relative).
 */
export default function FotoConCarga({
  src,
  className = "",
  claseEsqueleto = "absolute inset-[14%] rounded-2xl",
  alt = "",
  ...resto
}: ImgHTMLAttributes<HTMLImageElement> & { src: string; claseEsqueleto?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [lista, setLista] = useState<string | null>(null);
  // Si ya estaba en la memoria del navegador, el evento load pudo pasar antes de hidratar
  useEffect(() => {
    const el = ref.current;
    if (el?.complete && el.naturalWidth > 0) setLista(src);
  }, [src]);
  const cargada = lista === src;
  return (
    <>
      {!cargada && <span aria-hidden className={`esqueleto pointer-events-none ${claseEsqueleto}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- fotos recortadas servidas desde /medios */}
      <img
        ref={ref}
        src={src}
        alt={alt}
        onLoad={() => setLista(src)}
        onError={() => setLista(src)}
        className={`transition-opacity duration-300 ease-sb ${cargada ? "opacity-100" : "opacity-0"} ${className}`}
        {...resto}
      />
    </>
  );
}
