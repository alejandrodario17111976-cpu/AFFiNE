"use client";

/*
 * Vitrina de bebidas: las latas y botellas flotan en un arco y se pasan hacia la izquierda o la
 * derecha (flechas, deslizando con el dedo, el teclado o solas cada pocos segundos). Se mueve como
 * la bandeja de los helados: el arco sigue al dedo o al mouse cuadro por cuadro, al soltar sigue con
 * el envión y se acomoda con un resorte en la bebida más cercana, sin saltos. La del centro
 * queda adelante, más grande y sobre un pedestal con su nombre y su precio. Al tocarla se abre su
 * detalle: el fondo toma el color de la bebida, la lata aparece grande e inclinada y al costado
 * están los datos, el precio y los precios por cantidad, como en la vitrina de ofertas.
 * Modo claro: fondo blanco con mármol y luz suave. Modo oscuro: negro con un foco de luz arriba y
 * un brillo del color de la bebida abajo.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { PerspectiveCamera, View } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { scale, spring, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import type { Producto, Tienda } from "@/lib/tipos";
import { descuento, urlMedio } from "@/lib/formato";
import { useColorFoto } from "@/lib/color-foto";
import { useTema } from "@/lib/tema";
import { irA } from "@/lib/desplazamiento";
import { sonar } from "@/lib/sonidos";
import { LucesTienda, Producto3D, SombraSuelo } from "@/components/escena/Producto3D";
import type { Interaccion } from "@/components/escena/compartido";
import { useCarrito } from "./carrito";
import { lanzarVuelo } from "./Efectos";
import { useFicha } from "./ficha";
import { EtiquetaPrecio } from "./TarjetaProducto";
import { PromosGrandes } from "./VitrinaOfertas";
import { IconoCerrar, IconoFlecha, IconoMas, IconoMenos, IconoTicket } from "./Iconos";
import { ORDEN_ENVASE, productosDeVitrina } from "@/lib/vitrinas";

const CADA = 5200;
const CURVA = [0.16, 1, 0.3, 1] as const;
/** Cuántas bebidas se ven a cada lado de la del centro. */
const ALCANCE = 3;

/** Distancia de una bebida a la del centro, por el camino más corto (el arco da la vuelta). */
function desfase(i: number, centro: number, n: number) {
  let k = i - centro;
  if (k > n / 2) k -= n;
  if (k < -n / 2) k += n;
  return k;
}

/** Lo mismo con la posición continua del arco (la que sigue al dedo). */
function desfaseContinuo(i: number, posicion: number, n: number) {
  let k = (((i - posicion) % n) + n) % n;
  if (k >= n / 2) k -= n;
  return k;
}

const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;

/** Tamaño de cada bebida según su distancia (continua) al centro; más allá del alcance se achica a nada. */
function tamanoEnArco(a: number) {
  if (a <= 1) return mezclar(1.18, 0.84, a);
  if (a <= 2) return mezclar(0.84, 0.72, a - 1);
  if (a <= ALCANCE) return mezclar(0.72, 0.62, (a - 2) / (ALCANCE - 2));
  return mezclar(0.62, 0.001, Math.min(1, a - ALCANCE));
}

/**
 * El movimiento del arco, como la bandeja de los helados: «P» es la posición continua (la parte
 * entera cuenta las bebidas pasadas, sin volver a cero) y «V» su velocidad. Con la mano, sigue al
 * dedo con un resorte muy firme (filtra los saltitos del táctil); al soltar o con las flechas, va con
 * un resorte suave a la bebida elegida, arrancando con la velocidad que traía.
 */
type Motor = { P: number; V: number; obj: number; modo: "quieto" | "mano" | "va"; ultimo: number };

function moverMotor(m: Motor, t: number, reducir: boolean) {
  if (m.ultimo === t) return;
  const dt = m.ultimo < 0 ? 0 : Math.min(0.05, Math.max(0, t - m.ultimo));
  m.ultimo = t;
  if (m.modo === "quieto") return;
  if (reducir) {
    m.P = m.obj;
    m.V = 0;
    m.modo = "quieto";
    return;
  }
  const [k, c] = m.modo === "mano" ? [1600, 80] : [90, 19];
  let resto = dt;
  while (resto > 1e-6) {
    const h = Math.min(resto, 0.004);
    m.V += (k * (m.obj - m.P) - c * m.V) * h;
    m.P += m.V * h;
    resto -= h;
  }
  if (m.modo === "va" && Math.abs(m.obj - m.P) < 0.0015 && Math.abs(m.V) < 0.03) {
    m.P = m.obj;
    m.V = 0;
    m.modo = "quieto";
  }
}

/** Cuántos píxeles hay entre la bebida del centro y la de al lado (lo que hay que arrastrar para pasar una). */
function pixelesPorPaso(caja: DOMRect) {
  const aspecto = caja.width / Math.max(1, caja.height);
  const separacion = aspecto < 1 ? 1.45 : aspecto < 1.5 ? 1.75 : 2.05;
  const distancia = aspecto < 1 ? 7.4 * 1.08 : 7.4;
  const t = Math.tan((30 * Math.PI) / 360);
  return Math.max(40, ((separacion * 0.94) / ((distancia + 1.55) * t * aspecto) / 2) * caja.width);
}

/**
 * Qué bebida del arco está bajo el puntero: proyecta a la pantalla el lugar de cada una (con la misma
 * cámara y separación que el 3D) y devuelve la más cercana, o null si el clic cayó lejos de todas.
 */
function bebidaBajo(clienteX: number, caja: DOMRect): number | null {
  const aspecto = caja.width / Math.max(1, caja.height);
  const separacion = aspecto < 1 ? 1.45 : aspecto < 1.5 ? 1.75 : 2.05;
  const distancia = aspecto < 1 ? 7.4 * 1.08 : 7.4;
  const t = Math.tan((30 * Math.PI) / 360);
  const px = clienteX - caja.left;
  let mejor: number | null = null;
  let cerca = Infinity;
  for (let k = -ALCANCE; k <= ALCANCE; k++) {
    const a = Math.abs(k);
    const x = k * separacion * (1 - a * 0.06);
    const z = -Math.pow(a, 1.25) * 1.55;
    const sx = ((x / ((distancia - z) * t * aspecto) + 1) / 2) * caja.width;
    // Ancho aproximado de cada bebida en pantalla (la del centro es más grande)
    const medio = ((k === 0 ? 0.62 : 0.42) / ((distancia - z) * t * aspecto)) * caja.width;
    const d = Math.abs(sx - px);
    if (d < cerca && d <= medio * 1.25) {
      cerca = d;
      mejor = k;
    }
  }
  return mejor;
}

/* ---------- 3D ---------- */

/**
 * Luz de vitrina: la del centro brilla con todo y las de los costados quedan en penumbra (pero se
 * ven), según cuánto se alejan del centro. Se calcula con la posición animada, así cada bebida se
 * va iluminando mientras llega al centro. Cada material guarda su color original para no oscurecerse
 * de más con cada cuadro.
 */
function iluminar(o: THREE.Object3D, distancia: number, oscuro: boolean) {
  const d = Math.min(distancia, ALCANCE);
  const brillo = 1 - d * (oscuro ? 0.14 : 0.1);
  const sombra = 1 - (d / ALCANCE) * 0.6;
  o.traverse((m) => {
    const malla = m as THREE.Mesh;
    if (!malla.isMesh) return;
    const materiales = Array.isArray(malla.material) ? malla.material : [malla.material];
    for (const mat of materiales) {
      if (malla.name === "sombra-suelo") {
        mat.opacity = sombra;
        continue;
      }
      const conColor = mat as THREE.MeshStandardMaterial;
      if (!conColor.color) continue;
      const base = (conColor.userData.colorBase ??= conColor.color.clone()) as THREE.Color;
      conColor.color.copy(base).multiplyScalar(brillo);
      if (typeof conColor.envMapIntensity === "number") {
        const env = (conColor.userData.envBase ??= conColor.envMapIntensity) as number;
        conColor.envMapIntensity = env * brillo;
      }
    }
  });
}

/**
 * Una bebida en su lugar del arco. La posición sale en cada cuadro del movimiento del arco (continuo):
 * mientras se arrastra, todas acompañan al dedo; no hay saltos de un lugar a otro.
 */
function EnElArco({
  p,
  i,
  n,
  k,
  motor,
  separacion,
  oscuro,
  interaccion,
}: {
  p: Producto;
  i: number;
  n: number;
  k: number;
  motor: React.RefObject<Motor>;
  separacion: number;
  oscuro: boolean;
  interaccion?: React.RefObject<Interaccion>;
}) {
  const g = useRef<THREE.Group>(null);
  const reducir = useShouldReduceMotion();
  const fase = useMemo(() => (p.id.length * 0.53) % (Math.PI * 2), [p.id]);
  useFrame((state) => {
    const o = g.current;
    const m = motor.current;
    if (!o || !m) return;
    moverMotor(m, state.clock.elapsedTime, reducir);
    const d = desfaseContinuo(i, m.P, n);
    const a = Math.abs(d);
    const lado = Math.min(1, a);
    // Arco: hacia los costados se alejan, bajan un poco y miran hacia el centro
    const flota = reducir ? 0 : Math.sin(state.clock.elapsedTime * 0.9 + fase) * mezclar(0.07, 0.045, lado);
    o.position.set(d * separacion * (1 - a * 0.06), -a * 0.12 + flota, -Math.pow(a, 1.25) * 1.55);
    o.rotation.y = -d * 0.26;
    // Las del costado inclinadas, cada una un poco distinta; la del centro apenas
    o.rotation.z = mezclar(-0.08, d * 0.05 + Math.sin(fase) * 0.14, lado);
    // Los sobres y las cajas son más anchos que una lata: se achican para que no tapen el arco
    const forma = p.envase === "bolsa" || p.envase === "recorte" ? 0.74 : p.envase === "caja" || p.envase === "carton" ? 0.86 : 1;
    o.scale.setScalar(forma * tamanoEnArco(a));
    iluminar(o, a, oscuro);
  });
  return (
    <group ref={g} position={[k * separacion, 0, -3]} scale={0.001}>
      <Producto3D producto={p} balancear interaccion={interaccion} />
      <SombraSuelo y={-1.32} ancho={2.1} />
    </group>
  );
}

/**
 * Luces: las de la tienda, un foco desde arriba sobre la del centro (la que llega al centro se
 * enciende) y, en modo oscuro, contraluces de color que dibujan el borde de las latas.
 */
function Luces({ oscuro, color }: { oscuro: boolean; color: string }) {
  const objetivo = useMemo(() => new THREE.Object3D(), []);
  return (
    <>
      <LucesTienda />
      <primitive object={objetivo} position={[0, -0.2, 0]} />
      <spotLight position={[0, 5.5, 4.2]} angle={0.3} penumbra={0.85} intensity={oscuro ? 85 : 45} distance={14} decay={1.6} color="#FFF3DC" target={objetivo} />
      {oscuro && (
        <>
          <directionalLight position={[-4, 2, -4]} intensity={2.2} color="#8FD8FF" />
          <directionalLight position={[4.5, 1, -3]} intensity={1.6} color={color} />
        </>
      )}
    </>
  );
}

/** Cámara que se aleja en pantallas angostas, así entran la del centro y las vecinas. */
function Camara({ distancia }: { distancia: number }) {
  const tam = useThree((s) => s.size);
  const angosto = tam.width / Math.max(1, tam.height) < 1;
  return <PerspectiveCamera makeDefault position={[0, 0.25, angosto ? distancia * 1.08 : distancia]} fov={30} />;
}

function Arco({
  bebidas,
  centro,
  motor,
  oscuro,
  color,
  interaccion,
}: {
  bebidas: Producto[];
  centro: number;
  motor: React.RefObject<Motor>;
  oscuro: boolean;
  color: string;
  interaccion: React.RefObject<Interaccion>;
}) {
  const tam = useThree((s) => s.size);
  const aspecto = tam.width / Math.max(1, tam.height);
  // En el celular las vecinas quedan cortadas en los bordes; en la computadora se ve el arco entero
  const separacion = aspecto < 1 ? 1.45 : aspecto < 1.5 ? 1.75 : 2.05;
  const n = bebidas.length;
  return (
    <>
      <Camara distancia={7.4} />
      <Luces oscuro={oscuro} color={color} />
      {bebidas.map((p, i) => {
        const k = desfase(i, centro, n);
        // Se montan una más de las que se ven, para que entren y salgan achicándose
        if (Math.abs(k) > ALCANCE + 1) return null;
        return (
          <EnElArco key={p.id} p={p} i={i} n={n} k={k} motor={motor} separacion={separacion} oscuro={oscuro} interaccion={k === 0 ? interaccion : undefined} />
        );
      })}
    </>
  );
}

/** La bebida del detalle: grande, inclinada, y entra girando desde abajo. */
function Destacada({ p, oscuro, color }: { p: Producto; oscuro: boolean; color: string }) {
  const g = useRef<THREE.Group>(null);
  const reducir = useShouldReduceMotion();
  useFrame((state, delta) => {
    const o = g.current;
    if (!o) return;
    const r = reducir ? 30 : 4;
    o.position.y = THREE.MathUtils.damp(o.position.y, reducir ? 0 : Math.sin(state.clock.elapsedTime * 0.8) * 0.06, r, delta);
    o.rotation.z = THREE.MathUtils.damp(o.rotation.z, 0.32, r, delta);
    o.scale.setScalar(THREE.MathUtils.damp(o.scale.x, 1.42, r, delta));
  });
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 0.1, 7.2]} fov={30} />
      <Luces oscuro={oscuro} color={color} />
      <group ref={g} key={p.id} position={[0, -0.6, 0]} rotation={[0, 0, -0.3]} scale={0.6}>
        <Producto3D producto={p} balancear />
      </group>
    </>
  );
}

/* ---------- Comprar ---------- */

function Comprar({ p }: { p: Producto }) {
  const { agregar, quitar, cantidadDe } = useCarrito();
  const { abrir } = useFicha();
  const presion = useTempoTransition(spring.press);
  const cantidad = cantidadDe(p.id);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {!p.disponible ? (
        <span className="rounded-xl bg-tinta/10 px-4 py-4 font-medium">Sin stock por ahora</span>
      ) : cantidad === 0 ? (
        <motion.button
          type="button"
          onClick={(e) => {
            lanzarVuelo(e.currentTarget.getBoundingClientRect(), urlMedio("imagenes", p.imagen));
            agregar(p.id);
          }}
          whileTap={{ scale: scale.press, transition: presion }}
          className="boton-oro flex h-13 cursor-pointer items-center gap-2 rounded-[12px] px-6 text-[16px] font-medium text-[#1f1b16]"
        >
          <IconoTicket className="text-lg" /> Agregar al ticket
        </motion.button>
      ) : (
        <div className="vb vb-claro tono-fijo flex h-13 items-stretch overflow-hidden rounded-[12px] border border-tinta/25 bg-papel text-tinta">
          <button type="button" onClick={() => quitar(p.id)} aria-label={`Quitar una unidad de ${p.nombre}`} className="flex w-12 cursor-pointer items-center justify-center hover:bg-crema active:bg-tinta/10">
            <IconoMenos />
          </button>
          <span className="flex min-w-12 items-center justify-center font-semibold tabular-nums" aria-live="polite">
            {cantidad}
          </span>
          <button type="button" onClick={() => agregar(p.id)} aria-label={`Agregar una unidad de ${p.nombre}`} className="flex w-12 cursor-pointer items-center justify-center hover:bg-crema active:bg-tinta/10">
            <IconoMas />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => abrir(p.id)}
        className="vb vb-claro flex h-13 cursor-pointer items-center gap-2 rounded-[12px] border border-current/30 px-6 text-[16px] font-medium transition-colors duration-150 hover:border-current/60 hover:bg-white/10 active:bg-white/20"
      >
        Ficha completa <IconoFlecha />
      </button>
    </div>
  );
}

/* ---------- La sección ---------- */

export default function VitrinaBebidas({ tienda }: { tienda: Tienda }) {
  const bebidas = useMemo(() => productosDeVitrina("bebidas", tienda.productos), [tienda.productos]);
  const n = bebidas.length;
  // Empieza con latas y botellas a los dos lados (los sobres quedan al final del arco). Si el
  // negocio las ordenó en AGL, la primera de su lista va al centro.
  const [paso, setPaso] = useState(() => {
    if (bebidas.some((p) => typeof p.vitrinas?.bebidas === "number")) return 0;
    const envasadas = bebidas.filter((p) => (ORDEN_ENVASE[p.envase] ?? 9) < 5).length;
    return envasadas >= 2 * ALCANCE + 1 ? ALCANCE : Math.floor(envasadas / 2);
  });
  const [detalle, setDetalle] = useState(false);
  const [quieta, setQuieta] = useState(false);
  const [aLaVista, setALaVista] = useState(false);
  const reducir = useShouldReduceMotion();
  const oscuro = useTema() === "oscuro";
  const { precio } = useCarrito();
  const seccion = useRef<HTMLElement>(null);
  const seDeslizo = useRef(false);
  const interaccion = useRef<Interaccion>({ hover: false, x: 0, y: 0 });
  const motor = useRef<Motor>({ P: paso, V: 0, obj: paso, modo: "quieto", ultimo: -1 });
  const arrastre = useRef<{ id: number; x0: number; p0: number; porPaso: number; movio: boolean } | null>(null);
  const detalleRef = useRef(detalle);
  useEffect(() => {
    detalleRef.current = detalle;
  }, [detalle]);

  // La bebida del centro (para los textos) sigue al arco: cambia cuando el arco pasa la mitad entre dos
  useEffect(() => {
    if (detalle || n < 2 || !aLaVista) return;
    let raf = 0;
    let ultima = Math.round(motor.current.P);
    const mirar = () => {
      raf = requestAnimationFrame(mirar);
      const r = Math.round(motor.current.P);
      if (r !== ultima) {
        ultima = r;
        setPaso(r);
      }
    };
    raf = requestAnimationFrame(mirar);
    return () => cancelAnimationFrame(raf);
  }, [detalle, n, aLaVista]);

  const centro = n ? ((paso % n) + n) % n : 0;
  const actual = bebidas[centro];
  const color = useColorFoto(actual ? urlMedio("imagenes", actual.imagen) : undefined, actual?.color ?? "#3A7BD5", "dominante");

  /** Pasa «d» bebidas: con el arco a la vista va con el resorte; en el detalle cambia de una. */
  const ir = useCallback(
    (d: number) => {
      const m = motor.current;
      const destino = Math.round(m.modo === "va" ? m.obj : m.P) + d;
      m.obj = destino;
      if (detalleRef.current || reducir) {
        m.P = destino;
        m.V = 0;
        m.modo = "quieto";
        setPaso(destino);
      } else m.modo = "va";
    },
    [reducir],
  );
  const tocar = (d: number) => {
    sonar("pestana");
    setQuieta(true);
    ir(d);
  };
  const abrirDetalle = () => {
    sonar("vista");
    setQuieta(true);
    setDetalle(true);
    // El detalle empieza arriba de la sección (debajo del encabezado fijo)
    window.setTimeout(() => irA(seccion.current), 60);
  };
  const cerrarDetalle = useCallback(() => {
    sonar("menu");
    setDetalle(false);
  }, []);

  // Pasa sola cuando se ve, nadie la tocó, no está abierto el detalle y no se pidió menos movimiento
  useEffect(() => {
    const el = seccion.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setALaVista(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (n < 2 || quieta || reducir || !aLaVista || detalle) return;
    const id = window.setInterval(() => ir(1), CADA);
    return () => window.clearInterval(id);
  }, [n, quieta, reducir, aLaVista, detalle, ir]);
  useEffect(() => {
    if (!detalle) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrarDetalle();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [detalle, cerrarDetalle]);

  if (n < 3 || !actual) return null;
  const off = descuento(actual);
  const numero = `${String(centro + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`;
  const vecina = (d: number) => bebidas[(centro + d + n) % n];

  // Arrastre: el arco sigue al dedo (o al mouse) y al soltar sigue con el envión hasta la bebida más
  // cercana a donde llegaría. Lo vertical sigue siendo de la página (touch-pan-y).
  const deslizar = {
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || (e.target as Element).closest("button")) return;
      arrastre.current = { id: e.pointerId, x0: e.clientX, p0: motor.current.P, porPaso: pixelesPorPaso(e.currentTarget.getBoundingClientRect()), movio: false };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = arrastre.current;
      if (!a || a.id !== e.pointerId) return;
      const m = motor.current;
      if (!a.movio) {
        if (Math.abs(e.clientX - a.x0) < 6) return;
        a.movio = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* sin captura igual funciona */
        }
        // Se agarra desde donde está (aunque estuviera pasando sola): sin saltos, y agarrarlo lo frena
        a.x0 = e.clientX;
        a.p0 = m.P;
        m.V = 0;
        m.modo = "mano";
        setQuieta(true);
      }
      m.obj = a.p0 - (e.clientX - a.x0) / a.porPaso;
      if (detalle || reducir) m.P = m.obj;
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = arrastre.current;
      if (!a || a.id !== e.pointerId) return;
      arrastre.current = null;
      seDeslizo.current = a.movio;
      if (!a.movio) return;
      const m = motor.current;
      let hasta = Math.round(m.P + m.V * 0.25);
      // Un golpecito rápido de costado siempre pasa a la siguiente (como en cualquier carrusel)
      if (hasta === Math.round(a.p0) && Math.abs(m.V) > 1) hasta += Math.sign(m.V);
      hasta = Math.max(Math.round(m.P) - 3, Math.min(Math.round(m.P) + 3, hasta));
      if (hasta !== Math.round(a.p0)) sonar("pestana");
      if (detalle) {
        // En el detalle no hay arco: pasa de a una según para dónde fue el gesto
        const d = Math.sign(hasta - Math.round(a.p0));
        m.P = m.obj = Math.round(a.p0);
        m.modo = "quieto";
        if (d) ir(d);
        return;
      }
      m.obj = hasta;
      m.modo = "va";
    },
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => {
      const a = arrastre.current;
      if (!a || a.id !== e.pointerId) return;
      arrastre.current = null;
      if (!a.movio) return;
      const m = motor.current;
      m.obj = Math.round(m.P);
      m.modo = detalle ? "quieto" : "va";
    },
  };
  // Clic o toque sobre una bebida: la del centro abre el detalle; otra, pasa al centro
  const clicEnArco = (e: React.MouseEvent<HTMLDivElement>) => {
    if (seDeslizo.current) {
      seDeslizo.current = false;
      return;
    }
    const k = bebidaBajo(e.clientX, e.currentTarget.getBoundingClientRect());
    if (k === null) return;
    if (k === 0) abrirDetalle();
    else tocar(k);
  };
  const moverEnArco = (e: React.PointerEvent<HTMLDivElement>) => {
    const k = bebidaBajo(e.clientX, e.currentTarget.getBoundingClientRect());
    interaccion.current.hover = k === 0;
    e.currentTarget.style.cursor = k === null ? "default" : "pointer";
  };

  return (
    <section
      ref={seccion}
      id="bebidas"
      aria-roledescription="carrusel"
      aria-label="Bebidas"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") tocar(1);
        if (e.key === "ArrowLeft") tocar(-1);
      }}
      onPointerEnter={(e) => e.pointerType === "mouse" && setQuieta(true)}
      className="vitrina-bebidas relative overflow-hidden"
      style={{ "--bebida": color } as React.CSSProperties}
    >
      <AnimatePresence mode="wait" initial={false}>
        {!detalle ? (
          <motion.div
            key="arco"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.45 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            className="relative mx-auto max-w-[1440px] px-4 pt-16 pb-12 md:px-8 md:pt-24 md:pb-16"
          >
            {/* encabezado: título, número y flechas */}
            <div className="relative z-20 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs tracking-[0.24em] text-tinta-3 uppercase">Bien frías, para llevar</p>
                <h2 className="titulo-seccion mt-2 font-titulo text-[clamp(2.75rem,6vw,5rem)] leading-[0.95] tracking-[-0.02em] text-tinta">Bebidas</h2>
              </div>
              <p className="pb-2 text-sm tracking-[0.18em] text-tinta-2 tabular-nums">{numero}</p>
            </div>

            {/* el arco */}
            <div className="relative mt-4 h-[clamp(340px,min(54vw,60vh),600px)] touch-pan-y select-none md:mt-2" {...deslizar}>
              {/* luz detrás de la del centro, del color de la bebida */}
              <div aria-hidden className="vitrina-bebidas-luz pointer-events-none absolute inset-x-[18%] top-[6%] bottom-[2%] transition-[background] duration-700" />
              {/* pedestal bajo la del centro */}
              <div aria-hidden className="vitrina-bebidas-pedestal pointer-events-none absolute bottom-[4%] left-1/2 h-[9%] w-[min(46%,340px)] -translate-x-1/2 rounded-[50%]" />
              <View className="absolute inset-0">
                <Arco bebidas={bebidas} centro={centro} motor={motor} oscuro={oscuro} color={color} interaccion={interaccion} />
              </View>
              {/* tocar una bebida: la del centro abre el detalle; cualquier otra pasa al centro
                  (con teclado: las flechas de los costados y el nombre de abajo) */}
              <div
                aria-hidden
                onClick={clicEnArco}
                onPointerMove={moverEnArco}
                onPointerLeave={() => (interaccion.current.hover = false)}
                className="absolute inset-y-[4%] inset-x-0 z-20"
              />
              {/* flechas */}
              <button
                type="button"
                onClick={() => tocar(-1)}
                aria-label="Anterior"
                className="vb vb-claro vitrina-bebidas-flecha absolute top-1/2 left-1 z-30 -translate-y-1/2 md:left-4"
              >
                <IconoFlecha className="rotate-180 text-xl" />
              </button>
              <button
                type="button"
                onClick={() => tocar(1)}
                aria-label="Siguiente"
                className="vb vb-claro vitrina-bebidas-flecha absolute top-1/2 right-1 z-30 -translate-y-1/2 md:right-4"
              >
                <IconoFlecha className="text-xl" />
              </button>
            </div>

            {/* placa con el nombre y el precio de la del centro */}
            <div aria-live="polite" className="relative z-20 mx-auto -mt-1 flex max-w-xl flex-col items-center text-center">
              <AnimatePresence mode="wait" initial={false}>
                <motion.button
                  key={actual.id}
                  type="button"
                  onClick={abrirDetalle}
                  initial={{ opacity: 0, y: reducir ? 0 : 12, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.45, ease: CURVA } }}
                  exit={{ opacity: 0, y: reducir ? 0 : -8, filter: "blur(4px)", transition: { duration: 0.18 } }}
                  className="vitrina-bebidas-placa cursor-pointer rounded-2xl px-6 pt-4 pb-4"
                >
                  <span className="block text-[clamp(1.35rem,3.2vw,2.1rem)] leading-[1.05] font-extrabold tracking-[-0.01em] uppercase italic">{actual.nombre}</span>
                  <span className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
                    {actual.presentacion && <span className="opacity-75">{actual.presentacion}</span>}
                    <span className="font-titulo text-xl font-semibold tabular-nums">{precio(actual.precio)}</span>
                    {off > 0 && <span className="terciopelo rounded-md px-2 py-1 text-xs text-marfil">−{off}%</span>}
                  </span>
                </motion.button>
              </AnimatePresence>
              {/* barra de recorrido */}
              <div aria-hidden className="mt-6 h-[2px] w-[min(70%,360px)] rounded-full bg-tinta/12">
                <div
                  className="h-full rounded-full bg-[var(--bebida)] transition-[width,background-color] duration-500 ease-sb"
                  style={{ width: `${((centro + 1) / n) * 100}%` }}
                />
              </div>
              <p className="mt-4 text-xs tracking-[0.2em] text-tinta-3 uppercase">
                Deslizá para descubrir<span className="hidden sm:inline"> · Tocá la bebida para ver el detalle</span>
              </p>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="detalle"
            role="region"
            aria-label={`Detalle de ${actual.nombre}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.5 } }}
            exit={{ opacity: 0, transition: { duration: 0.25 } }}
            className="vitrina-bebidas-detalle relative transition-[background] duration-700"
          >
            <div className="relative mx-auto grid max-w-[1440px] gap-6 px-4 pt-6 pb-12 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] md:items-center md:gap-8 md:px-8 md:pt-10 md:pb-16">
              {/* volver */}
              <div className="flex items-center justify-between md:col-span-3">
                <button
                  type="button"
                  onClick={cerrarDetalle}
                  className="vb vb-claro flex h-11 cursor-pointer items-center gap-2 rounded-full border border-current/25 px-4 text-sm font-medium transition-colors hover:bg-white/10"
                >
                  <IconoFlecha className="rotate-180" /> Todas las bebidas
                </button>
                <p className="text-sm tracking-[0.18em] tabular-nums opacity-80">{numero}</p>
              </div>

              {/* la bebida, grande e inclinada (en el celular va arriba) */}
              <div className="relative order-1 h-[min(52vh,440px)] md:order-2 md:h-[min(72vh,640px)]" {...deslizar}>
                <div aria-hidden className="pointer-events-none absolute inset-[8%] rounded-full bg-[var(--bebida)] opacity-40 blur-[70px]" />
                <View className="absolute inset-0">
                  <Destacada p={actual} oscuro={oscuro} color={color} />
                </View>
              </div>

              {/* los datos */}
              <div className="order-2 md:order-1" aria-live="polite">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={actual.id}
                    initial={{ opacity: 0, x: reducir ? 0 : -18 }}
                    animate={{ opacity: 1, x: 0, transition: { duration: 0.5, ease: CURVA } }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  >
                    {off > 0 && <span className="terciopelo inline-block rounded-md px-2 py-1 text-sm font-medium text-marfil">−{off}%</span>}
                    <h3 className="mt-4 text-[clamp(2.2rem,5vw,4.2rem)] leading-[0.95] font-extrabold tracking-[-0.02em] text-balance uppercase italic [overflow-wrap:anywhere]">
                      {actual.nombre}
                    </h3>
                    {actual.presentacion && <p className="mt-4 text-lg opacity-80">{actual.presentacion}</p>}
                    {actual.descripcion && <p className="mt-4 max-w-[32rem] text-[17px] leading-relaxed opacity-90">{actual.descripcion}</p>}
                    <div className="mt-6 flex flex-col gap-4">
                      <div>
                        <EtiquetaPrecio producto={actual} grande />
                      </div>
                      <PromosGrandes p={actual} />
                    </div>
                    <div className="mt-8">
                      <Comprar p={actual} />
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* pasar a otra bebida sin volver */}
              <div className="order-3 flex items-center justify-center gap-4 md:flex-col">
                <button type="button" onClick={() => tocar(-1)} aria-label={`Anterior: ${vecina(-1).nombre}`} className="vb vb-claro vitrina-bebidas-flecha">
                  <IconoFlecha className="rotate-180 text-xl md:-rotate-90" />
                </button>
                <span className="text-xs tracking-[0.2em] uppercase opacity-70 md:[writing-mode:vertical-rl]">Otra bebida</span>
                <button type="button" onClick={() => tocar(1)} aria-label={`Siguiente: ${vecina(1).nombre}`} className="vb vb-claro vitrina-bebidas-flecha">
                  <IconoFlecha className="text-xl md:rotate-90" />
                </button>
              </div>
            </div>
            <button type="button" onClick={cerrarDetalle} aria-label="Cerrar el detalle" className="sr-only">
              <IconoCerrar />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
