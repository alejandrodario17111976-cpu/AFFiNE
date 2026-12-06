"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Float, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import type { Producto } from "@/lib/tipos";
import { LucesTienda, Pedestal, Producto3D, SombraSuelo } from "./Producto3D";
import { mezclar, useMarca } from "@/lib/marca";
import { movimientoReducido, puntero, scrollPortada } from "./compartido";
import { useTemporada } from "@/components/tienda/Temporada";


/** Números pseudoaleatorios con semilla: la lluvia de granos sale igual en cada carga. */
function crearAzar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Solo en fechas especiales (nieve en Navidad, papel picado en las fiestas): sin temporada, el
 * mostrador queda limpio; el polvo dorado suelto no decía nada.
 */
function GranosDeTemporada() {
  const t = useTemporada();
  return t ? <Granos /> : null;
}

/** Partículas alrededor del mostrador: en Navidad, nieve que cae; en otras fechas, sus colores. */
function Granos({ cantidad = 70 }: { cantidad?: number }) {
  const marca = useMarca();
  const t = useTemporada();
  const cae = t?.particulas === "nieve";
  const malla = useRef<THREE.InstancedMesh>(null);
  const datos = useMemo(() => {
    const azar = crearAzar(20251125);
    const colores = cae
      ? ["#FFFFFF", "#F2F6FF", "#DDE7F5", marca.oro]
      : t && !t.solemne
        ? [...t.colores, marca.oro]
        : [marca.oro, mezclar(marca.oro, "#FFFFFF", 0.45), mezclar(marca.oro, "#000000", 0.25), marca.fondo];
    return Array.from({ length: cantidad }, (_, i) => ({
      x: (azar() - 0.5) * 11,
      y: (azar() - 0.5) * 6,
      z: (azar() - 0.5) * 6,
      vel: 0.15 + azar() * 0.35,
      giro: azar() * Math.PI * 2,
      escala: 0.025 + azar() * 0.05,
      color: colores[i % colores.length],
    }));
  }, [cantidad, marca, t, cae]);
  const aux = useMemo(() => new THREE.Object3D(), []);
  const colorAux = useMemo(() => new THREE.Color(), []);
  const listo = useRef(false);
  const quieto = useMemo(() => movimientoReducido(), []);

  useFrame((state, delta) => {
    const m = malla.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    datos.forEach((d, i) => {
      if (!quieto) {
        d.y += delta * d.vel * (cae ? -0.7 : 1);
        if (d.y > 3.2) d.y = -3.2;
        if (d.y < -3.2) d.y = 3.2;
      }
      aux.position.set(d.x + Math.sin(t * 0.6 + i) * 0.15, d.y, d.z);
      aux.rotation.set(d.giro + t * d.vel, d.giro * 0.5 + t * 0.7, 0);
      if (cae) aux.scale.setScalar(d.escala * 0.9);
      else aux.scale.set(d.escala, d.escala * 0.6, d.escala * 1.4);
      aux.updateMatrix();
      m.setMatrixAt(i, aux.matrix);
      if (!listo.current) m.setColorAt(i, colorAux.set(d.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (!listo.current && m.instanceColor) m.instanceColor.needsUpdate = true;
    listo.current = true;
  });

  // Al cambiar la fecha hay que volver a pintar los colores
  const clave = t?.id ?? "base";
  useEffect(() => {
    listo.current = false;
  }, [clave]);
  return (
    <instancedMesh ref={malla} args={[undefined, undefined, cantidad]}>
      <icosahedronGeometry args={[1, cae ? 1 : 0]} />
      <meshStandardMaterial roughness={cae ? 0.6 : 0.25} metalness={cae ? 0 : 0.85} emissive={cae ? "#9fb6d6" : "#000000"} emissiveIntensity={cae ? 0.25 : 0} />
    </instancedMesh>
  );
}

/** Corona sobre el canto del mostrador: guirnalda de pino con esferas en Navidad, cinta y cuentas en otras fechas. */
function CoronaPedestal({ radio }: { radio: number }) {
  const t = useTemporada();
  const cuentas = useMemo(() => {
    if (!t || t.solemne) return [];
    const n = Math.round(radio * 14);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { a, color: t.colores[i % 3 === 0 ? 0 : i % 3 === 1 ? 2 : 1], r: 0.05 + ((i * 7) % 5) * 0.008 };
    });
  }, [t, radio]);
  if (!t) return null;
  const navidad = t.id === "navidad";
  return (
    <group position={[0, -1.2, 0]}>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[radio * 1.0, navidad ? 0.1 : 0.035, 12, 180]} />
        <meshStandardMaterial color={navidad ? "#1F5A3A" : t.colores[0]} roughness={navidad ? 0.85 : 0.4} metalness={navidad ? 0 : 0.2} />
      </mesh>
      {cuentas.map((c, i) => (
        <mesh key={i} position={[Math.cos(c.a) * radio, 0.06, Math.sin(c.a) * radio]}>
          <sphereGeometry args={[c.r, 12, 10]} />
          <meshStandardMaterial color={c.color} roughness={0.2} metalness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

/** Carrusel de productos destacados que gira, sigue al puntero y reacciona al scroll. */
export default function EscenaPortada({ productos }: { productos: Producto[] }) {
  const carrusel = useRef<THREE.Group>(null);
  const raiz = useRef<THREE.Group>(null);
  const quieto = useMemo(() => movimientoReducido(), []);
  const inicio = useRef<number | null>(null);
  const vectores = useRef({ pos: new THREE.Vector3(), mira: new THREE.Vector3(0, -0.5, 0) });
  // Las fotos reales son más anchas que los envases dibujados: más espacio entre productos
  const radio = productos.length > 1 ? Math.max(2.8, productos.length * 0.66) : 0;

  useFrame((state, delta) => {
    const c = carrusel.current;
    const r = raiz.current;
    if (!c || !r) return;
    const avance = scrollPortada.valor;
    // Entrada: el mostrador llega girando rápido y frena hasta su vuelta lenta
    inicio.current ??= state.clock.elapsedTime;
    const entrada = quieto ? 1 : Math.min(1, (state.clock.elapsedTime - inicio.current) / 2.2);
    const impulso = (1 - entrada) ** 2;
    if (!quieto) c.rotation.y += delta * (0.18 + impulso * 3.2);
    // Ancho que ve la cámara de esta vista (no el de toda la pantalla), para que el mostrador entre justo
    const camara = state.camera as THREE.PerspectiveCamera;
    const anchoVisible =
      2 * camara.position.length() * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) * camara.aspect;
    const escala = THREE.MathUtils.clamp(anchoVisible / (radio * 2 + 3.8), 0.36, 0.9);
    r.scale.setScalar(THREE.MathUtils.damp(r.scale.x, escala * (1 - avance * 0.25), 5, delta));
    r.rotation.x = THREE.MathUtils.damp(r.rotation.x, -puntero.y * 0.12 + avance * 0.5, 4, delta);
    r.rotation.z = THREE.MathUtils.damp(r.rotation.z, -puntero.x * 0.06, 4, delta);
    r.position.y = THREE.MathUtils.damp(r.position.y, 0.2 + avance * 1.4 - impulso * 1.6, 5, delta);

    // La cámara sigue lo importante: mira al producto que está al frente y se acerca con el scroll
    if (!quieto && c.children.length > 0) {
      const { pos: posAux, mira } = vectores.current;
      let frente: THREE.Object3D | null = null;
      let mayorZ = -Infinity;
      for (const hijo of c.children) {
        hijo.getWorldPosition(posAux);
        if (posAux.z > mayorZ) {
          mayorZ = posAux.z;
          frente = hijo;
        }
      }
      if (frente) {
        frente.getWorldPosition(posAux);
        mira.x = THREE.MathUtils.damp(mira.x, posAux.x * 0.45, 2.2, delta);
        mira.y = THREE.MathUtils.damp(mira.y, -0.5 + avance * 0.6, 3, delta);
        camara.position.x = THREE.MathUtils.damp(camara.position.x, posAux.x * 0.18 + puntero.x * 0.35, 2, delta);
        camara.position.z = THREE.MathUtils.damp(camara.position.z, 11 - avance * 2.2, 3, delta);
        camara.lookAt(mira);
      }
    }
  });

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 2.8, 11]} fov={34} onUpdate={(c) => c.lookAt(0, -0.5, 0)} />
      <LucesTienda dinamica />
      <group ref={raiz}>
        <group ref={carrusel}>
          {productos.map((p, i) => {
            const angulo = (i / productos.length) * Math.PI * 2;
            return (
              <group key={p.id} position={[Math.sin(angulo) * radio, 0, Math.cos(angulo) * radio]}>
                <Float speed={1.6} rotationIntensity={0.35} floatIntensity={0.7} floatingRange={[-0.12, 0.12]}>
                  <Producto3D producto={p} calidad={i === 0 ? "alta" : "normal"} velocidad={0.5} />
                </Float>
                <SombraSuelo y={-1.2} ancho={2.4} />
              </group>
            );
          })}
        </group>
        <Pedestal radio={radio + 0.95} />
        <CoronaPedestal radio={radio + 0.95} />
        <GranosDeTemporada />
      </group>
    </>
  );
}
