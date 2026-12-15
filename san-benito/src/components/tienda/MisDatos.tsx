"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { scale, spring, transition as motionTransition, useShouldReduceMotion, useTempoTransition } from "@animate-ui/react/utils/motion";
import { CAMPOS_CLIENTE, errorDeCampo, validarCliente } from "@/lib/clientes";
import { guardarMiCliente, useMiClienteGuardado } from "@/lib/mis-datos";
import { sonar } from "@/lib/sonidos";
import { useSinDesplazamiento } from "@/lib/desplazamiento";
import type { Cliente } from "@/lib/tipos";
import { IconoCerrar } from "./Iconos";

const claseCampo =
  "h-11 w-full rounded-[10px] border border-marfil/20 bg-white/5 px-4 text-base text-marfil outline-none transition-colors placeholder:text-marfil/35 focus:border-oro";

/** Formulario de registro: nombre, apellido, DNI, celular y domicilio. Se guarda en el teléfono del cliente. */
export function FormularioCliente({ alGuardar, textoBoton = "Guardar mis datos" }: { alGuardar?: (c: Cliente) => void; textoBoton?: string }) {
  const guardado = useMiClienteGuardado();
  const [datos, setDatos] = useState<Cliente>(() => ({
    nombre: "",
    apellido: "",
    dni: "",
    telefono: "",
    domicilio: "",
    localidad: "",
    ...guardado,
  }));
  const [error, setError] = useState("");
  // Validación en línea: cada campo dice qué le falta apenas se sale de él (y deja de decirlo en
  // cuanto se corrige, mientras se escribe)
  const [tocados, setTocados] = useState<Partial<Record<keyof Cliente, boolean>>>({});
  const id = useId();
  const refs = useRef<Partial<Record<keyof Cliente, HTMLInputElement | null>>>({});
  const presion = useTempoTransition(spring.press);

  const campo = (clave: keyof Cliente, etiqueta: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => {
    const problema = tocados[clave] ? errorDeCampo(clave, datos) : "";
    const bien = tocados[clave] && !problema;
    const idError = `${id}-${clave}-error`;
    return (
      <label className="flex flex-col gap-2">
        <span className="flex items-center gap-1 text-xs text-marfil/60">
          {etiqueta}
          {bien && (
            <span aria-hidden className="text-[#8fd6a3]">
              ✓
            </span>
          )}
        </span>
        <input
          {...extra}
          ref={(el) => void (refs.current[clave] = el)}
          value={datos[clave] ?? ""}
          aria-invalid={problema ? true : undefined}
          aria-describedby={problema ? idError : undefined}
          onChange={(e) => {
            setDatos((d) => ({ ...d, [clave]: e.target.value }));
            setError("");
          }}
          onBlur={() => {
            if ((datos[clave] ?? "").trim()) setTocados((t) => ({ ...t, [clave]: true }));
          }}
          className={`${claseCampo} ${problema ? "border-[#ff9b9b] focus:border-[#ff9b9b]" : ""}`}
        />
        {problema && (
          <span id={idError} className="text-xs leading-snug text-[#ffb4b4]">
            {problema}
          </span>
        )}
      </label>
    );
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const r = validarCliente(datos);
        if (!r.ok) {
          sonar("error");
          // Todos los campos muestran lo que les falta y el cursor va al primero con problemas
          setTocados(Object.fromEntries(CAMPOS_CLIENTE.map((c) => [c, true])));
          const primero = CAMPOS_CLIENTE.find((c) => errorDeCampo(c, datos));
          if (primero) refs.current[primero]?.focus();
          else setError(r.error);
          return;
        }
        guardarMiCliente(r.cliente);
        sonar("registro");
        alGuardar?.(r.cliente);
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        {campo("nombre", "Nombre", { autoComplete: "given-name", required: true })}
        {campo("apellido", "Apellido", { autoComplete: "family-name", required: true })}
      </div>
      {campo("dni", "DNI", { inputMode: "numeric", autoComplete: "off", placeholder: "Sin puntos", required: true })}
      {campo("telefono", "Celular (WhatsApp)", { type: "tel", inputMode: "tel", autoComplete: "tel-national", placeholder: "263 4123456", required: true })}
      <div className="grid grid-cols-[1.4fr_1fr] gap-4">
        {campo("domicilio", "Domicilio", { autoComplete: "street-address", placeholder: "Calle y número", required: true })}
        {campo("localidad", "Localidad o barrio", { autoComplete: "address-level2", placeholder: "Las Catitas", required: true })}
      </div>
      {error && (
        <motion.p
          initial={{ opacity: 0, transform: "translateX(-6px)" }}
          animate={{ opacity: 1, transform: "translateX(0px)" }}
          className="rounded-lg bg-carmesi/25 px-4 py-2 text-sm text-marfil"
          role="alert"
        >
          {error}
        </motion.p>
      )}
      <p className="text-xs leading-relaxed text-marfil/55">
        Los usamos solo para identificar tu pedido, saber dónde vivís y avisarte por WhatsApp cuando esté listo.
      </p>
      <motion.button
        type="submit"
        whileTap={{ scale: scale.press, transition: presion }}
        className="boton-oro h-12 cursor-pointer rounded-[10px] font-medium text-tinta"
      >
        {textoBoton}
      </motion.button>
    </form>
  );
}

/** Ventana "Mis datos" que se abre desde el menú. */
export function VentanaMisDatos({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  useSinDesplazamiento(abierta);
  const reducir = useShouldReduceMotion();
  const entrar = useTempoTransition(spring.dialog);
  const salir = useTempoTransition(motionTransition.dismiss);
  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [abierta, cerrar]);

  return (
    <AnimatePresence>
      {abierta && (
        <motion.div
          data-lenis-prevent
          className="fixed inset-0 z-[70] flex items-end justify-center bg-lapis-noche/60 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: motionTransition.overlay }}
          exit={{ opacity: 0, transition: salir }}
          onClick={cerrar}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-mis-datos"
            onClick={(e) => e.stopPropagation()}
            className="grano relative w-full max-w-md overflow-hidden rounded-[34px] border border-oro/25 bg-lapis-hondo p-6 text-marfil shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)]"
            initial={{ opacity: 0, scale: reducir ? 1 : scale.dialog, transform: reducir ? "none" : "translateY(16px)" }}
            animate={{ opacity: 1, scale: 1, transform: "translateY(0px)", transition: entrar }}
            exit={{ opacity: 0, scale: reducir ? 1 : 0.97, transition: salir }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 id="titulo-mis-datos" className="font-titulo text-3xl">
                Mis datos
              </h2>
              <button
                type="button"
                onClick={cerrar}
                aria-label="Cerrar"
                className="vb vb-noche flex size-9 cursor-pointer items-center justify-center rounded-lg text-lg text-marfil/70 hover:bg-white/10"
              >
                <IconoCerrar />
              </button>
            </div>
            <FormularioCliente alGuardar={cerrar} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
