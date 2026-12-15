"use client";

import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import { LucesTienda, Producto3D, SombraSuelo } from "@/components/escena/Producto3D";
import type { Interaccion } from "@/components/escena/compartido";
import { marca3D, ProveedorMarca } from "@/lib/marca";
import type { Apariencia, Producto } from "@/lib/tipos";

/**
 * Vista previa del producto en 3D dentro del panel AGL, igual a como se va a ver en la tienda.
 * Se abre sola después de subir una foto (y con el botón "Ver en 3D"); solo hay una abierta a la vez.
 * Tocándola o pasando el mouse se inclina hacia el dedo, como en la tarjeta del sitio.
 */
export default function Vista3D({ producto, apariencia }: { producto: Producto; apariencia: Apariencia }) {
  const interaccion = useRef<Interaccion>({ hover: false, x: 0, y: 0 });
  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    interaccion.current = {
      hover: true,
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: ((e.clientY - r.top) / r.height) * 2 - 1,
    };
  };
  return (
    <div
      className="relative h-full w-full touch-pan-y"
      onPointerMove={mover}
      onPointerDown={mover}
      onPointerLeave={() => (interaccion.current = { hover: false, x: 0, y: 0 })}
    >
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = 1.05;
        }}
      >
        <ProveedorMarca value={marca3D(apariencia)}>
          <PerspectiveCamera makeDefault position={[0, 0.3, 5.8]} fov={34} />
          <LucesTienda interaccion={interaccion} />
          <Producto3D producto={producto} calidad="alta" interaccion={interaccion} velocidad={0.5} />
          <SombraSuelo y={-1.3} />
        </ProveedorMarca>
      </Canvas>
    </div>
  );
}
