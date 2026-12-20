"use client";

import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { descuento, enDolares, estaEnOferta, formatearPrecio, urlMedio } from "@/lib/formato";
import { esDeVitrina, motivoOculto, ordenarVitrina, type TipoVitrina } from "@/lib/vitrinas";
import { conVendidos, listaMasVendidos } from "@/lib/ventas";
import { formaEnvase, procesarFoto, type FotoProcesada } from "@/lib/procesar-foto";
import { DATOS_TEMPORADAS, proximasTemporadas, TEMPORADAS, temporadaDelDia, type EleccionTemporada } from "@/lib/temporadas";
import { FUENTES_TEXTO, FUENTES_TITULOS, familiaTexto, familiaTitulos } from "@/lib/fuentes";
import { estiloMarca } from "@/lib/marca";
import { PanelClientes, PanelPedidos, type AccionesPedidos } from "./Pedidos";
import { APARIENCIA_INICIAL, cotizacion } from "@/lib/validar";
import {
  COLORES_CATEGORIA,
  ENVASES,
  METODOS_PAGO,
  NOMBRES_PAGO,
  NOMBRES_COLOR,
  NOMBRES_ENVASE,
  type Afiche,
  type Apariencia,
  type Categoria,
  type EstiloTienda,
  type MetodoPago,
  type Negocio,
  type Producto,
  type Promo,
  type Secciones,
  type Sucursal,
  type Textos,
  type Tienda,
} from "@/lib/tipos";
import { IconoCampana, IconoPago } from "@/components/tienda/Iconos";
import { listaAvisos } from "@/components/tienda/Avisos";
import { NOMBRES_DIA, ORDEN_SEMANA, textoDias, tieneDias } from "@/lib/dias";
import { compartirAutomatico, MAX_TEXTO_COMPARTIR, MAX_TITULO_COMPARTIR } from "@/lib/compartir.mjs";

export type ModoAcceso = "libre" | "clave" | "sin-configurar";
export type Resultado = { ok: true } | { ok: false; error: string };

/** Cómo se guardan y verifican los cambios (en el servidor, o en otro lado en la vista previa). */
export type ResultadoImagen = { ok: true; archivo: string } | { ok: false; error: string };
type Carpeta = "imagenes" | "afiches";

export interface Acciones {
  /** true si es correcta; false o un mensaje (por ejemplo, demasiados intentos) si no. */
  verificarClave: (clave: string) => Promise<boolean | string>;
  guardarTienda: (clave: string, datos: unknown) => Promise<Resultado>;
  subirImagen?: (clave: string, carpeta: Carpeta, formulario: FormData) => Promise<ResultadoImagen>;
  borrarImagen?: (clave: string, carpeta: Carpeta, archivo: string) => Promise<Resultado>;
  pedidos?: AccionesPedidos;
}

type Fila = { uid: string; p: Producto };

/** El visor 3D se carga recién cuando se abre (el panel sigue liviano en el celular). */
const Vista3D = lazy(() => import("./Vista3D"));
type Pestaña =
  | "pedidos"
  | "clientes"
  | "productos"
  | "mas-vendidos"
  | "vitrina-ofertas"
  | "vitrina-bebidas"
  | "afiches"
  | "pasillos"
  | "textos"
  | "apariencia"
  | "negocio";

/**
 * Achica la foto en el teléfono antes de subirla (más rápido con datos móviles)
 * y la pasa a WebP, que conserva la transparencia de las fotos recortadas.
 */
async function prepararImagen(archivo: File, lado: number): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(archivo);
    const factor = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(bitmap.width * factor);
    lienzo.height = Math.round(bitmap.height * factor);
    lienzo.getContext("2d")?.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    const blob = await new Promise<Blob | null>((r) => lienzo.toBlob(r, "image/webp", 0.9));
    // Si el formato original no es web (HEIC del iPhone), se usa la versión convertida aunque pese más
    const web = ["image/webp", "image/png", "image/jpeg"].includes(archivo.type);
    return blob && (blob.size < archivo.size || !web) ? blob : archivo;
  } catch {
    return archivo;
  }
}

/** Botón de "subir foto" que usa la cámara o la galería del teléfono. */
function SubirFoto({
  texto,
  onElegir,
  onElegirVarias,
  ocupado,
}: {
  texto: string;
  onElegir?: (archivo: File) => void;
  /** Con esto se pueden elegir varias fotos juntas de la galería. */
  onElegirVarias?: (archivos: File[]) => void;
  ocupado?: boolean;
}) {
  return (
    <label
      className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-[10px] border border-tinta/15 bg-papel px-4 text-sm font-medium text-tinta transition-colors hover:bg-crema ${
        ocupado ? "pointer-events-none opacity-50" : ""
      }`}
    >
      {ocupado ? "Subiendo…" : texto}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple={Boolean(onElegirVarias)}
        className="sr-only"
        onChange={(e) => {
          const archivos = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (!archivos.length) return;
          if (onElegirVarias) onElegirVarias(archivos);
          else onElegir?.(archivos[0]);
        }}
      />
    </label>
  );
}

let contador = 0;
/** Fondos para revisar el recorte de las fotos: un resto de fondo blanco se ve en negro, uno oscuro en blanco. */
const FONDOS_FOTO = { crema: "#F1E8D6", negro: "#14161C", verde: "#1F8A4C", blanco: "#FFFFFF" } as const;

const nuevoUid = () => `f${(contador++).toString(36)}`;

/* ---------- Piezas de formulario ---------- */

const claseCampo =
  "h-10 w-full rounded-lg border border-tinta/15 bg-papel px-3 text-base text-tinta outline-none md:text-sm transition-colors focus:border-oro disabled:opacity-50";

const claseArea =
  "min-h-10 w-full resize-none rounded-lg border border-tinta/15 bg-papel px-3 py-2 text-base leading-relaxed md:text-sm text-tinta outline-none transition-colors [field-sizing:content] focus:border-oro disabled:opacity-50";

/** Caja de texto de varios renglones: Enter agrega un renglón y la caja crece con lo que se escribe. */
function AreaTexto({ className = "", value, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    // Los navegadores sin «field-sizing» se ajustan a mano
    if (!el || CSS.supports("field-sizing", "content")) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + 2}px`;
  }, [value]);
  return <textarea ref={ref} value={value} rows={props.rows ?? 2} enterKeyHint="enter" className={`${claseArea} ${className}`} {...props} />;
}

/**
 * En los campos de un solo renglón, Enter pasa al campo siguiente (en el celular, el teclado muestra
 * «Siguiente»). En las cajas de varios renglones, Enter agrega un renglón, como siempre.
 */
function enterPasaAlSiguiente(e: KeyboardEvent<HTMLElement>) {
  const campo = e.target as HTMLElement;
  if (e.key !== "Enter" || e.nativeEvent.isComposing || !(campo instanceof HTMLInputElement)) return;
  if (["checkbox", "radio", "file", "button", "submit", "color", "range"].includes(campo.type)) return;
  e.preventDefault();
  const campos = [...e.currentTarget.querySelectorAll<HTMLElement>("input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled])")];
  const siguiente = campos[campos.indexOf(campo) + 1];
  if (siguiente) {
    siguiente.focus();
    siguiente.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } else campo.blur();
}

function Campo({ etiqueta, children, className = "" }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs text-tinta-2">{etiqueta}</span>
      {children}
    </label>
  );
}

function Boton({
  children,
  onClick,
  variante = "secundario",
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  variante?: "principal" | "secundario" | "oscuro" | "peligro";
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const estilos = {
    principal: "bg-oro text-tinta hover:bg-[color-mix(in_oklab,var(--sb-acento)_85%,white)]",
    secundario: "border border-tinta/15 bg-papel text-tinta hover:bg-crema",
    oscuro: "bg-lapis-hondo text-marfil hover:bg-lapis-medio",
    peligro: "border border-carmesi/30 bg-papel text-carmesi hover:bg-carmesi hover:text-marfil",
  }[variante];
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`h-10 cursor-pointer rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${estilos}`}
    >
      {children}
    </button>
  );
}

function Tarjeta({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-tinta/8 bg-papel p-4 shadow-suave md:p-5 ${className}`}>{children}</div>;
}

function Titulo({ children, texto }: { children: ReactNode; texto?: string }) {
  return (
    <div className="mb-6">
      <h2 className="font-titulo text-3xl tracking-[-0.02em] md:text-4xl">{children}</h2>
      {texto && <p className="mt-2 max-w-2xl text-tinta-2">{texto}</p>}
    </div>
  );
}

function SelectorColor({ valor, onChange, etiqueta }: { valor: string; onChange: (v: string) => void; etiqueta: string }) {
  return (
    <Campo etiqueta={etiqueta}>
      <span className="flex h-10 items-center gap-2 rounded-lg border border-tinta/15 bg-papel pr-3 pl-1">
        <input
          type="color"
          value={valor}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="size-8 cursor-pointer rounded-md border-0 bg-transparent"
        />
        <span className="text-xs text-tinta-3 tabular-nums">{valor}</span>
      </span>
    </Campo>
  );
}

/* ---------- Acceso ---------- */

function Acceso({
  onEntrar,
  verificar,
  claveLocal,
  volver,
}: {
  onEntrar: (clave: string) => void;
  verificar: Acciones["verificarClave"];
  claveLocal?: boolean;
  volver?: () => void;
}) {
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  return (
    <main className="grano relative flex min-h-svh items-center justify-center bg-lapis-hondo p-4">
      <form
        className="flex w-full max-w-sm flex-col gap-4 rounded-2xl bg-papel p-6 shadow-flotante"
        onSubmit={async (e) => {
          e.preventDefault();
          setCargando(true);
          setError("");
          const r = await verificar(clave);
          setCargando(false);
          if (r === true) onEntrar(clave);
          else setError(typeof r === "string" ? r : "La contraseña no es correcta");
        }}
      >
        <h1 className="font-titulo text-5xl font-semibold tracking-[0.2em] text-lapis-hondo">AGL</h1>
        <Campo etiqueta="Contraseña">
          <input
            type="password"
            autoComplete="current-password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            className={claseCampo}
            required
          />
        </Campo>
        {error && <p className="rounded-lg bg-carmesi/10 px-3 py-2 text-sm text-carmesi">{error}</p>}
        {claveLocal && (
          <p className="rounded-lg bg-crema px-3 py-2 text-xs text-tinta-2">
            Estás en tu computadora sin ADMIN_PASSWORD: la contraseña es <strong>sanbenito</strong>. En el sitio publicado se usa
            la que configures.
          </p>
        )}
        <Boton type="submit" variante="oscuro" disabled={cargando || !clave}>
          {cargando ? "Entrando…" : "Entrar"}
        </Boton>
        {volver ? (
          <button type="button" onClick={volver} className="cursor-pointer text-left text-sm text-tinta-2 underline-offset-4 hover:underline">
            Volver al sitio
          </button>
        ) : (
          <Link href="/" className="text-sm text-tinta-2 underline-offset-4 hover:underline">
            Volver al sitio
          </Link>
        )}
      </form>
    </main>
  );
}

/* ---------- Editor ---------- */

const sinAcentos = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/* ---------- Vitrinas: la de ofertas y la de bebidas ---------- */

type FilaProducto = { uid: string; p: Producto };

const TEXTO_VITRINA: Record<TipoVitrina, { titulo: string; ayuda: string; nuevo: string; agregar: string; vacia: string }> = {
  ofertas: {
    titulo: "Vitrina de ofertas",
    ayuda:
      "Son las ofertas que pasan en grande en la página, una por vez. Cambiá precios y promos acá mismo, ordenalas con las flechas (la primera es la que se ve primero), sacá las que no quieras mostrar y agregá productos. Después tocá Guardar cambios.",
    nuevo: "Producto nuevo en oferta",
    agregar: "Agregar un producto a las ofertas",
    vacia: "Todavía no hay ofertas en la vitrina.",
  },
  bebidas: {
    titulo: "Vitrina de bebidas",
    ayuda:
      "Son las bebidas de la curva que se desliza. Cambiá precios acá mismo, ordenalas con las flechas (la primera queda en el centro al entrar), sacá las que no quieras mostrar y agregá bebidas. Después tocá Guardar cambios.",
    nuevo: "Bebida nueva",
    agregar: "Agregar una bebida a la vitrina",
    vacia: "Todavía no hay bebidas en la vitrina.",
  },
};

function PanelVitrina({
  tipo,
  filas,
  categorias,
  subiendo,
  precio,
  cambiar,
  cambiarVarios,
  agregarNuevo,
  subirFoto,
  irAProducto,
}: {
  tipo: TipoVitrina;
  filas: FilaProducto[];
  categorias: Categoria[];
  subiendo: string | null;
  precio: (v: number) => string;
  cambiar: (uid: string, cambios: Partial<Producto>) => void;
  cambiarVarios: (cambios: Record<string, Partial<Producto>>) => void;
  /** Crea el producto (arriba de todo en Productos) y devuelve su identificador en el panel. */
  agregarNuevo: (datos: Partial<Producto>) => string;
  subirFoto: (uid: string, p: Producto, archivo: File) => void;
  irAProducto: (uid: string) => void;
}) {
  const txt = TEXTO_VITRINA[tipo];
  const [buscar, setBuscar] = useState("");
  const [verSacados, setVerSacados] = useState(false);
  const miembros = useMemo(() => ordenarVitrina(tipo, filas.filter((f) => esDeVitrina(tipo, f.p)), (f) => f.p), [tipo, filas]);
  const sacados = useMemo(() => filas.filter((f) => f.p.vitrinas?.[tipo] === false), [tipo, filas]);
  const enLaPagina = miembros.filter((f) => motivoOculto(tipo, f.p) === null).length;
  const nombrePasillo = (id: string) => categorias.find((c) => c.id === id)?.nombre ?? id;
  const candidatos = useMemo(() => {
    const q = sinAcentos(buscar.trim());
    if (q.length < 2) return [];
    return filas
      .filter((f) => !esDeVitrina(tipo, f.p) && f.p.vitrinas?.[tipo] !== false && sinAcentos(`${f.p.nombre} ${f.p.presentacion}`).includes(q))
      .slice(0, 8);
  }, [buscar, filas, tipo]);

  /** Numera la vitrina en este orden (y suma otros cambios a los mismos productos). */
  const conOrden = (uids: string[], extra: Record<string, Partial<Producto>> = {}) => {
    const porUid = new Map(filas.map((f) => [f.uid, f.p]));
    const cambios: Record<string, Partial<Producto>> = { ...extra };
    uids.forEach((uid, i) => {
      const actual = porUid.get(uid)?.vitrinas;
      cambios[uid] = { ...extra[uid], vitrinas: { ...actual, ...extra[uid]?.vitrinas, [tipo]: i } };
    });
    cambiarVarios(cambios);
  };
  const orden = miembros.map((f) => f.uid);
  const mover = (i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= orden.length) return;
    const nuevo = [...orden];
    [nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
    conOrden(nuevo);
  };
  const sacar = (f: FilaProducto) => {
    conOrden(
      orden.filter((u) => u !== f.uid),
      { [f.uid]: { vitrinas: { ...f.p.vitrinas, [tipo]: false } } },
    );
  };
  // Para entrar a las ofertas tiene que estar en oferta; a las bebidas, en ese pasillo
  const paraEntrar = (p: Producto): Partial<Producto> =>
    tipo === "ofertas" ? (estaEnOferta(p) ? {} : { enOferta: true }) : p.categoria === "bebidas" ? {} : { categoria: "bebidas" };
  const agregar = (f: FilaProducto) => {
    conOrden([...orden, f.uid], { [f.uid]: paraEntrar(f.p) });
    setBuscar("");
  };
  const volverAPoner = (f: FilaProducto) => conOrden([...orden, f.uid], { [f.uid]: paraEntrar(f.p) });
  const nuevo = () => {
    const uid = agregarNuevo(
      tipo === "ofertas"
        ? { nombre: "Producto en oferta", enOferta: true }
        : { nombre: "Bebida nueva", categoria: "bebidas", envase: "lata" },
    );
    conOrden([...orden, uid]);
  };

  return (
    <section>
      <Titulo texto={txt.ayuda}>{txt.titulo}</Titulo>

      <Tarjeta className="flex flex-col gap-3">
        <p className="text-sm text-tinta-2">
          En la página se ven <span className="font-medium text-tinta tabular-nums">{enLaPagina}</span>
          {miembros.length !== enLaPagina ? ` de ${miembros.length}` : ""} {tipo === "ofertas" ? "ofertas" : "bebidas"}.
          {tipo === "bebidas" && enLaPagina < 3 ? " La vitrina aparece con 3 bebidas con foto o más." : ""}
        </p>
        <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
          <Campo etiqueta={txt.agregar}>
            <input
              value={buscar}
              onChange={(e) => setBuscar(e.target.value)}
              placeholder="Escribí el nombre, por ejemplo: coca, yerba, fernet"
              className={claseCampo}
              type="search"
            />
          </Campo>
          <Boton variante="principal" onClick={nuevo}>
            {txt.nuevo}
          </Boton>
        </div>
        {buscar.trim().length >= 2 && (
          <ul className="flex flex-col divide-y divide-tinta/8 rounded-xl border border-tinta/10">
            {candidatos.length === 0 && <li className="px-3 py-3 text-sm text-tinta-3">No encontré productos con ese nombre fuera de la vitrina.</li>}
            {candidatos.map((f) => (
              <li key={f.uid} className="flex items-center gap-3 px-3 py-2">
                <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-crema">
                  {f.p.imagen ? (
                    // eslint-disable-next-line @next/next/no-img-element -- foto subida por el negocio
                    <img src={urlMedio("imagenes", f.p.imagen)} alt="" className="h-full w-full object-contain p-1" />
                  ) : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{f.p.nombre}</span>
                  <span className="block truncate text-xs text-tinta-3">
                    {[f.p.presentacion, nombrePasillo(f.p.categoria), precio(f.p.precio)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <Boton onClick={() => agregar(f)}>
                  {tipo === "bebidas" && f.p.categoria !== "bebidas" ? "Pasar a Bebidas y agregar" : "Agregar"}
                </Boton>
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      {miembros.length === 0 && <p className="mt-6 text-tinta-2">{txt.vacia}</p>}
      <ol className="mt-4 flex flex-col gap-3">
        {miembros.map((f, i) => {
          const { uid, p } = f;
          const oculto = motivoOculto(tipo, p);
          return (
            <li key={uid}>
              <Tarjeta className={`grid gap-4 md:grid-cols-[112px_1fr] ${oculto ? "border-carmesi/30" : ""}`}>
                <div className="flex items-center gap-3 md:flex-col md:items-stretch">
                  <div className="relative grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_30%,var(--color-papel),var(--color-crema))] md:size-28">
                    <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-lapis-hondo text-xs font-medium text-marfil tabular-nums">
                      {i + 1}
                    </span>
                    {p.imagen ? (
                      // eslint-disable-next-line @next/next/no-img-element -- foto subida por el negocio
                      <img src={urlMedio("imagenes", p.imagen)} alt="" className="h-full w-full object-contain p-2" />
                    ) : (
                      <span className="px-2 text-center text-xs text-tinta-3">Sin foto</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 md:flex-col">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => mover(i, -1)}
                        disabled={i === 0}
                        aria-label={`Subir ${p.nombre} un lugar`}
                        className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-tinta/15 bg-papel text-lg hover:bg-crema disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => mover(i, 1)}
                        disabled={i === miembros.length - 1}
                        aria-label={`Bajar ${p.nombre} un lugar`}
                        className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-tinta/15 bg-papel text-lg hover:bg-crema disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </div>
                    <SubirFoto texto={p.imagen ? "Cambiar foto" : "Subir foto"} ocupado={subiendo === uid} onElegir={(archivo) => subirFoto(uid, p, archivo)} />
                  </div>
                </div>
                <div className="min-w-0">
                  {oculto && (
                    <p className="mb-3 rounded-lg bg-carmesi/10 px-3 py-2 text-sm text-carmesi">No aparece en la vitrina: {oculto.toLowerCase()}.</p>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
                    <Campo etiqueta="Nombre">
                      <input value={p.nombre} onChange={(e) => cambiar(uid, { nombre: e.target.value })} className={claseCampo} />
                    </Campo>
                    <Campo etiqueta="Presentación">
                      <input value={p.presentacion} placeholder="Ej: 500 g" onChange={(e) => cambiar(uid, { presentacion: e.target.value })} className={claseCampo} />
                    </Campo>
                    <Campo etiqueta="Precio">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={Number.isFinite(p.precio) ? p.precio : ""}
                        onChange={(e) => cambiar(uid, { precio: e.target.value === "" ? 0 : Number(e.target.value) })}
                        className={`${claseCampo} border-oro bg-oro-claro font-medium tabular-nums`}
                      />
                    </Campo>
                    <Campo etiqueta="Precio de antes">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Sin rebaja"
                        value={p.precioAnterior ?? ""}
                        onChange={(e) => cambiar(uid, { precioAnterior: e.target.value === "" ? null : Number(e.target.value) })}
                        className={`${claseCampo} tabular-nums`}
                      />
                    </Campo>
                  </div>
                  <Campo etiqueta="Descripción (la frase chica debajo del nombre)" className="mt-3">
                    <input value={p.descripcion} onChange={(e) => cambiar(uid, { descripcion: e.target.value })} className={claseCampo} />
                  </Campo>
                  <div className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-tinta/8 bg-marfil/60 p-3">
                    <p className="w-full text-xs text-tinta-2">Precios por cantidad (el cartel rojo «Llevando 2»)</p>
                    {p.promos.map((promo: Promo, j: number) => (
                      <div key={j} className="flex items-end gap-2">
                        <Campo etiqueta="Llevando" className="w-20">
                          <input
                            type="number"
                            min={2}
                            max={99}
                            value={promo.cantidad}
                            onChange={(e) => cambiar(uid, { promos: p.promos.map((x, k) => (k === j ? { ...x, cantidad: Number(e.target.value) } : x)) })}
                            className={`${claseCampo} tabular-nums`}
                          />
                        </Campo>
                        <Campo etiqueta="Precio total" className="w-32">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={promo.precio}
                            onChange={(e) => cambiar(uid, { promos: p.promos.map((x, k) => (k === j ? { ...x, precio: Number(e.target.value) } : x)) })}
                            className={`${claseCampo} border-oro bg-oro-claro font-medium tabular-nums`}
                          />
                        </Campo>
                        <button
                          type="button"
                          onClick={() => cambiar(uid, { promos: p.promos.filter((_, k) => k !== j) })}
                          className="h-10 cursor-pointer px-2 text-sm text-tinta-3 hover:text-carmesi"
                          aria-label="Quitar este precio por cantidad"
                        >
                          Quitar
                        </button>
                      </div>
                    ))}
                    {p.promos.length < 5 && (
                      <Boton
                        onClick={() => {
                          const siguiente = Math.max(1, ...p.promos.map((x) => x.cantidad)) + 1;
                          cambiar(uid, { promos: [...p.promos, { cantidad: siguiente, precio: Math.round(p.precio * siguiente * 0.95) }] });
                        }}
                      >
                        Agregar precio por cantidad
                      </Boton>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <label className="flex h-10 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={p.disponible}
                        onChange={(e) => cambiar(uid, { disponible: e.target.checked })}
                        className="size-4 accent-[var(--sb-principal)]"
                      />
                      Hay stock
                    </label>
                    {tipo === "bebidas" && (
                      <Campo etiqueta="Envase 3D" className="w-44">
                        <select value={p.envase} onChange={(e) => cambiar(uid, { envase: e.target.value as Producto["envase"] })} className={claseCampo}>
                          {ENVASES.map((env) => (
                            <option key={env} value={env}>
                              {NOMBRES_ENVASE[env]}
                            </option>
                          ))}
                        </select>
                      </Campo>
                    )}
                    <span className="ml-auto flex flex-wrap gap-2">
                      <Boton onClick={() => irAProducto(uid)}>Editar todo</Boton>
                      <Boton variante="peligro" onClick={() => sacar(f)}>
                        Sacar de la vitrina
                      </Boton>
                    </span>
                  </div>
                </div>
              </Tarjeta>
            </li>
          );
        })}
      </ol>

      {sacados.length > 0 && (
        <div className="mt-6">
          <button
            type="button"
            aria-expanded={verSacados}
            onClick={() => setVerSacados((v) => !v)}
            className="cursor-pointer text-sm text-tinta-2 underline-offset-4 hover:text-tinta hover:underline"
          >
            {verSacados ? "Ocultar" : "Ver"} los que sacaste de la vitrina ({sacados.length})
          </button>
          {verSacados && (
            <ul className="mt-3 flex flex-col divide-y divide-tinta/8 rounded-xl border border-tinta/10 bg-papel">
              {sacados.map((f) => (
                <li key={f.uid} className="flex items-center gap-3 px-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-sm">
                    {f.p.nombre}
                    {f.p.presentacion && <span className="text-tinta-3"> · {f.p.presentacion}</span>}
                  </span>
                  <Boton onClick={() => volverAPoner(f)}>Volver a poner</Boton>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------- Más vendidos: lo que encabeza la góndola ---------- */

function PanelMasVendidos({
  filas,
  categorias,
  precio,
  cambiarVarios,
  hayPedidos,
  actualizarVendidos,
}: {
  filas: FilaProducto[];
  categorias: Categoria[];
  precio: (v: number) => string;
  cambiarVarios: (cambios: Record<string, Partial<Producto>>) => void;
  /** Hay pedidos de la página para contar (en la vista previa sin pedidos, no). */
  hayPedidos: boolean;
  /** Vuelve a contar las unidades pedidas; devuelve cuántos pedidos leyó o un error. */
  actualizarVendidos: () => Promise<string>;
}) {
  const [buscar, setBuscar] = useState("");
  const [contando, setContando] = useState<string | null>(null);
  const lista = useMemo(() => listaMasVendidos(filas, (f) => f.p), [filas]);
  const nombrePasillo = (id: string) => categorias.find((c) => c.id === id)?.nombre ?? id;
  const candidatos = useMemo(() => {
    const q = sinAcentos(buscar.trim());
    if (q.length < 2) return [];
    return filas.filter((f) => typeof f.p.masVendido !== "number" && sinAcentos(`${f.p.nombre} ${f.p.presentacion}`).includes(q)).slice(0, 8);
  }, [buscar, filas]);
  // Lo más pedido por la página que todavía no está en la lista
  const pedidos = useMemo(
    () =>
      filas
        .filter((f) => (f.p.vendidos ?? 0) > 0 && typeof f.p.masVendido !== "number")
        .sort((a, b) => (b.p.vendidos ?? 0) - (a.p.vendidos ?? 0))
        .slice(0, 12),
    [filas],
  );

  /** Numera la lista en este orden; los que salen pierden su lugar. */
  const conOrden = (uids: string[], fuera: string[] = []) => {
    const cambios: Record<string, Partial<Producto>> = {};
    uids.forEach((uid, i) => (cambios[uid] = { masVendido: i }));
    for (const uid of fuera) cambios[uid] = { masVendido: undefined };
    cambiarVarios(cambios);
  };
  const orden = lista.map((f) => f.uid);
  const mover = (i: number, delta: number) => {
    const j = i + delta;
    if (j < 0 || j >= orden.length) return;
    const nuevo = [...orden];
    [nuevo[i], nuevo[j]] = [nuevo[j], nuevo[i]];
    conOrden(nuevo);
  };
  const agregar = (uid: string) => {
    conOrden([...orden, uid]);
    setBuscar("");
  };

  const filaChica = (f: FilaProducto, accion: ReactNode, extra?: string) => (
    <li key={f.uid} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-crema">
        {f.p.imagen ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto subida por el negocio
          <img src={urlMedio("imagenes", f.p.imagen)} alt="" className="h-full w-full object-contain p-1" />
        ) : null}
      </span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="line-clamp-2 text-sm font-medium">{f.p.nombre}</span>
        <span className="line-clamp-2 text-xs text-tinta-3">
          {[extra, f.p.presentacion, nombrePasillo(f.p.categoria), precio(f.p.precio)].filter(Boolean).join(" · ")}
        </span>
      </span>
      <span className="ml-auto shrink-0">{accion}</span>
    </li>
  );

  return (
    <section>
      <Titulo texto="Los productos de esta lista aparecen primero en la góndola, en este orden: en «Todos» y en el pasillo de cada uno. Poné lo que más sale en el local. Después siguen solos los que más se pidieron por la página. Tocá Guardar cambios para que se vea.">
        Más vendidos
      </Titulo>

      <Tarjeta className="flex flex-col gap-3">
        <Campo etiqueta="Agregar un producto a la lista">
          <input
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Escribí el nombre, por ejemplo: pan de miga, coca, yerba"
            className={claseCampo}
            type="search"
          />
        </Campo>
        {buscar.trim().length >= 2 && (
          <ul className="flex flex-col divide-y divide-tinta/8 rounded-xl border border-tinta/10">
            {candidatos.length === 0 && <li className="px-3 py-3 text-sm text-tinta-3">No encontré productos con ese nombre fuera de la lista.</li>}
            {candidatos.map((f) => filaChica(f, <Boton onClick={() => agregar(f.uid)}>Agregar</Boton>))}
          </ul>
        )}
      </Tarjeta>

      {lista.length === 0 ? (
        <p className="mt-6 text-tinta-2">Todavía no pusiste productos en la lista. Mientras tanto, la góndola muestra primero lo más pedido por la página.</p>
      ) : (
        <ol className="mt-4 flex flex-col divide-y divide-tinta/8 rounded-2xl border border-tinta/10 bg-papel">
          {lista.map((f, i) => (
            <li key={f.uid} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lapis-hondo text-sm font-medium text-marfil tabular-nums">{i + 1}</span>
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-crema">
                {f.p.imagen ? (
                  // eslint-disable-next-line @next/next/no-img-element -- foto subida por el negocio
                  <img src={urlMedio("imagenes", f.p.imagen)} alt="" className="h-full w-full object-contain p-1" />
                ) : (
                  <span className="text-[10px] text-tinta-3">Sin foto</span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-sm font-medium">{f.p.nombre}</span>
                <span className="line-clamp-2 text-xs text-tinta-3">
                  {[f.p.presentacion, nombrePasillo(f.p.categoria), (f.p.vendidos ?? 0) > 0 ? `${f.p.vendidos} ${f.p.vendidos === 1 ? "unidad pedida" : "unidades pedidas"} por la página` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="ml-auto flex shrink-0 gap-2 max-sm:w-full max-sm:justify-end">
                <button
                  type="button"
                  onClick={() => mover(i, -1)}
                  disabled={i === 0}
                  aria-label={`Subir ${f.p.nombre} un lugar`}
                  className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-tinta/15 bg-papel text-lg hover:bg-crema disabled:cursor-not-allowed disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => mover(i, 1)}
                  disabled={i === lista.length - 1}
                  aria-label={`Bajar ${f.p.nombre} un lugar`}
                  className="flex size-10 cursor-pointer items-center justify-center rounded-[10px] border border-tinta/15 bg-papel text-lg hover:bg-crema disabled:cursor-not-allowed disabled:opacity-30"
                >
                  ↓
                </button>
                <Boton variante="peligro" onClick={() => conOrden(orden.filter((u) => u !== f.uid), [f.uid])}>
                  Sacar
                </Boton>
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-8">
        <h3 className="font-titulo text-xl tracking-[-0.01em]">Lo más pedido por la página</h3>
        <p className="mt-2 max-w-[44rem] text-sm text-tinta-2">
          Se cuenta solo cada vez que guardás, con todos los pedidos que llegaron por la página y los que cargaste desde WhatsApp. Estos ya
          aparecen primero después de tu lista; agregalos si querés fijarles el lugar.
        </p>
        {hayPedidos && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Boton
              disabled={contando === "…"}
              onClick={async () => {
                setContando("…");
                setContando(await actualizarVendidos());
              }}
            >
              Contar los pedidos ahora
            </Boton>
            {contando && contando !== "…" && <span className="text-sm text-tinta-2">{contando}</span>}
          </div>
        )}
        {pedidos.length === 0 ? (
          <p className="mt-4 text-sm text-tinta-3">Todavía no hay productos pedidos por la página fuera de tu lista.</p>
        ) : (
          <ul className="mt-4 flex flex-col divide-y divide-tinta/8 rounded-2xl border border-tinta/10 bg-papel">
            {pedidos.map((f) => filaChica(f, <Boton onClick={() => agregar(f.uid)}>Agregar a la lista</Boton>, `${f.p.vendidos} ${f.p.vendidos === 1 ? "unidad pedida" : "unidades pedidas"}`))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default function EditorAdmin({
  inicial,
  modo,
  acciones,
  claveLocal = false,
  volver,
  claveInicial = null,
  avisarAlSalir = true,
  aviso,
}: {
  inicial: Tienda;
  modo: ModoAcceso;
  acciones: Acciones;
  claveLocal?: boolean;
  /** En la vista previa el panel se abre dentro de la página: "Volver al sitio" lo cierra. */
  volver?: () => void;
  /** Contraseña ya verificada en esta pestaña (la página se recarga al publicar). */
  claveInicial?: string | null;
  /** Preguntar antes de salir con cambios sin guardar (en la vista previa la página se recarga sola al guardar). */
  avisarAlSalir?: boolean;
  /** Aviso fijo debajo del encabezado. */
  aviso?: ReactNode;
}) {
  const [clave, setClave] = useState<string | null>(claveInicial ?? (modo === "libre" ? "" : null));
  const [afiches, setAfiches] = useState<Afiche[]>(inicial.afiches);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<string | null>(null);
  // Producto con la vista 3D abierta (una sola a la vez) y lo que pasó con su última foto
  const [vista3D, setVista3D] = useState<string | null>(null);
  // Fondo de las fotos en la lista: cambiarlo deja ver restos del recorte (un borde blanco se nota en negro)
  const [fondoFotos, setFondoFotos] = useState<keyof typeof FONDOS_FOTO>("crema");
  const [avisoFoto, setAvisoFoto] = useState<{ uid: string; tipo: "ok" | "aviso" | "trabajando"; texto: string } | null>(null);
  const [quitarFondo, setQuitarFondo] = useState(true);
  // Imágenes guardadas por última vez: las que se dejen de usar se borran al guardar.
  const [guardadas, setGuardadas] = useState(() => ({
    imagenes: new Set(inicial.productos.map((p) => p.imagen).filter(Boolean)),
    afiches: new Set(inicial.afiches.map((a) => a.imagen)),
  }));
  // Los datos guardados antes de existir los avisos no los traen
  const [negocio, setNegocio] = useState<Negocio>(() => ({
    ...inicial.negocio,
    avisos: inicial.negocio.avisos ?? "",
    email: inicial.negocio.email ?? "",
    pagos: inicial.negocio.pagos ?? ["efectivo"],
    cotizacionUsd: inicial.negocio.cotizacionUsd ?? 0,
    aliasPago: inicial.negocio.aliasPago ?? "",
    envioDomicilio: inicial.negocio.envioDomicilio ?? false,
    costoEnvio: inicial.negocio.costoEnvio ?? 0,
  }));
  // La cotización se escribe como texto ("1.250,50") y se guarda como número
  const [cotizacionTexto, setCotizacionTexto] = useState(() =>
    inicial.negocio.cotizacionUsd ? String(inicial.negocio.cotizacionUsd).replace(".", ",") : "",
  );
  const cotizacionValida = (() => {
    try {
      return cotizacion(cotizacionTexto) >= 0;
    } catch {
      return false;
    }
  })();
  const avisosCargados = useMemo(() => listaAvisos(negocio.avisos), [negocio.avisos]);
  const [apariencia, setApariencia] = useState<Apariencia>(inicial.apariencia);
  const [textos, setTextos] = useState<Textos>(inicial.textos);
  // Lo que se ve al compartir el enlace si no se escribe nada (se arma con los datos del negocio)
  const compartirAuto = useMemo(() => compartirAutomatico({ negocio }), [negocio]);
  const [secciones, setSecciones] = useState<Secciones>(inicial.secciones);
  const [categorias, setCategorias] = useState<Categoria[]>(inicial.categorias);
  const [filas, setFilas] = useState<Fila[]>(() => inicial.productos.map((p) => ({ uid: nuevoUid(), p })));
  const [sucio, setSucio] = useState(false);
  const [estado, setEstado] = useState<{ tipo: "ok" | "error" | "guardando"; texto: string } | null>(null);
  const [pestaña, setPestaña] = useState<Pestaña>(acciones.pedidos ? "pedidos" : "productos");
  const [filtro, setFiltro] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [porcentaje, setPorcentaje] = useState("");

  useEffect(() => {
    if (!sucio || !avisarAlSalir) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio, avisarAlSalir]);

  const visibles = useMemo(() => {
    const q = sinAcentos(busqueda.trim());
    return filas.filter(
      (f) =>
        (filtro === "todas" || f.p.categoria === filtro) &&
        (!q || sinAcentos(`${f.p.nombre} ${f.p.presentacion}`).includes(q)),
    );
  }, [filas, filtro, busqueda]);
  // Con cientos de productos se muestran de a 30 para que el panel siga ágil en el celular
  const [tope, setTope] = useState(30);

  if (modo === "sin-configurar") {
    return (
      <main className="grano relative flex min-h-svh items-center justify-center bg-lapis-hondo p-4">
        <div className="max-w-lg rounded-2xl bg-papel p-6 shadow-flotante">
          <h1 className="font-titulo text-3xl tracking-[-0.02em]">Falta la contraseña</h1>
          <p className="mt-4 leading-relaxed text-tinta-2">
            Para editar el sitio publicado, configurá la variable de entorno{" "}
            <code className="rounded bg-crema px-1.5 py-0.5 text-tinta">ADMIN_PASSWORD</code> en el servidor y reinicialo.
          </p>
        </div>
      </main>
    );
  }

  if (clave === null) {
    return (
      <div style={estiloMarca(apariencia)} className="marca font-texto text-tinta">
        <Acceso onEntrar={setClave} verificar={acciones.verificarClave} claveLocal={claveLocal} volver={volver} />
      </div>
    );
  }

  const marcar = () => {
    setSucio(true);
    setEstado(null);
  };

  const cambiarProducto = (uid: string, cambios: Partial<Producto>) => {
    setFilas((fs) => fs.map((f) => (f.uid === uid ? { ...f, p: { ...f.p, ...cambios } } : f)));
    marcar();
  };

  /** Varios productos a la vez (ordenar una vitrina numera todos sus productos). */
  const cambiarVarios = (cambios: Record<string, Partial<Producto>>) => {
    setFilas((fs) => fs.map((f) => (cambios[f.uid] ? { ...f, p: { ...f.p, ...cambios[f.uid] } } : f)));
    marcar();
  };

  /** Desde una vitrina: lleva al producto en «Productos y precios» para editar todo lo demás. */
  const irAProducto = (uid: string) => {
    const f = filas.find((x) => x.uid === uid);
    setFiltro("todas");
    setBusqueda(f?.p.nombre ?? "");
    setTope(30);
    setPestaña("productos");
    window.scrollTo({ top: 0 });
  };

  const cambiarTexto = <K extends keyof Textos>(campo: K, valor: Textos[K]) => {
    setTextos((t) => ({ ...t, [campo]: valor }));
    marcar();
  };

  const productoNuevo = (nombre = "Producto nuevo"): Producto => ({
    id: "",
    nombre,
    categoria: filtro !== "todas" ? filtro : categorias[0]?.id ?? "",
    presentacion: "",
    descripcion: "",
    precio: 0,
    promos: [],
    enOferta: false,
    imagen: "",
    precioAnterior: null,
    disponible: true,
    visible: true,
    fotoIlustrativa: false,
    destacado: false,
    envase: "caja",
    color: apariencia.colorPrincipal,
    colorSecundario: apariencia.colorAcento,
    contenido: "",
    modelo: "",
  });

  const agregarProducto = () => {
    setFilas((fs) => [{ uid: nuevoUid(), p: productoNuevo() }, ...fs]);
    setBusqueda("");
    marcar();
  };

  /** Un producto nuevo creado desde una vitrina: devuelve su identificador para ubicarlo en ella. */
  const agregarDesdeVitrina = (datos: Partial<Producto>) => {
    const uid = nuevoUid();
    const base = productoNuevo(datos.nombre);
    const categoria = datos.categoria && categorias.some((c) => c.id === datos.categoria) ? datos.categoria : base.categoria;
    setFilas((fs) => [{ uid, p: { ...base, ...datos, categoria } }, ...fs]);
    marcar();
    return uid;
  };

  /** Varios productos nuevos de una vez, uno por foto (el nombre sale del archivo si es legible). */
  const importarFotos = async (archivos: File[]) => {
    setBusqueda("");
    for (const archivo of archivos.slice(0, 24)) {
      const base = archivo.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
      const legible = base && !/^(img|dsc|pxl|photo|foto|image|imagen|whatsapp|screenshot|captura)\b|^\d|\d{6,}/i.test(base);
      const nombre = legible ? base.charAt(0).toUpperCase() + base.slice(1) : "Producto nuevo";
      const uid = nuevoUid();
      const p = productoNuevo(nombre.slice(0, 80));
      setFilas((fs) => [{ uid, p }, ...fs]);
      marcar();
      await subirFotoProducto(uid, p, archivo);
    }
  };

  const ajustarPrecios = () => {
    const n = Number(porcentaje.replace(",", "."));
    if (!Number.isFinite(n) || n === 0) return;
    const uids = new Set(visibles.map((f) => f.uid));
    const factor = 1 + n / 100;
    // Redondea a la decena más cercana, como en un cartel de góndola.
    const redondear = (v: number) => Math.max(0, Math.round((v * factor) / 10) * 10);
    setFilas((fs) =>
      fs.map((f) =>
        uids.has(f.uid)
          ? {
              ...f,
              p: {
                ...f.p,
                precio: redondear(f.p.precio),
                precioAnterior: f.p.precioAnterior ? redondear(f.p.precioAnterior) : null,
              },
            }
          : f,
      ),
    );
    setPorcentaje("");
    marcar();
  };

  const datos = (): Tienda => ({
    negocio,
    apariencia,
    textos,
    secciones,
    categorias,
    productos: filas.map((f) => f.p),
    afiches,
  });

  const subir = async (
    carpeta: Carpeta,
    archivo: File,
    nombre: string,
    marca: string,
    alListo: (archivo: string) => void,
  ) => {
    if (!acciones.subirImagen) {
      setEstado({ tipo: "error", texto: "Subir fotos funciona en el sitio publicado" });
      return;
    }
    setSubiendo(marca);
    const formulario = new FormData();
    const preparada = await prepararImagen(archivo, carpeta === "afiches" ? 1600 : 1200);
    formulario.set("archivo", preparada, archivo.name);
    formulario.set("nombre", nombre);
    const r = await acciones.subirImagen(clave, carpeta, formulario);
    setSubiendo(null);
    if (r.ok) {
      alListo(r.archivo);
      marcar();
      setEstado({ tipo: "ok", texto: "Foto subida. Tocá Guardar cambios para publicarla" });
    } else {
      setEstado({ tipo: "error", texto: r.error });
    }
  };

  /**
   * Foto de un producto: se le quita el fondo y se recorta en el teléfono, se sugiere el envase 3D
   * según la silueta, se toman sus colores y se abre la vista 3D para ver cómo queda en la tienda.
   */
  const subirFotoProducto = async (uid: string, p: Producto, archivo: File) => {
    if (!acciones.subirImagen) {
      setEstado({ tipo: "error", texto: "Subir fotos funciona en el sitio publicado" });
      return;
    }
    setSubiendo(uid);
    setVista3D(null);
    setAvisoFoto({ uid, tipo: "trabajando", texto: quitarFondo ? "Quitando el fondo y recortando…" : "Preparando la foto…" });
    let procesada: FotoProcesada | null = null;
    try {
      procesada = await procesarFoto(archivo, { quitarFondoAuto: quitarFondo });
    } catch {
      procesada = null;
    }
    const formulario = new FormData();
    const blob = procesada?.blob ?? (await prepararImagen(archivo, 1200));
    formulario.set("archivo", blob, `${(p.nombre || "producto").slice(0, 40)}.${blob.type === "image/png" ? "png" : "webp"}`);
    formulario.set("nombre", p.nombre || "producto");
    setAvisoFoto({ uid, tipo: "trabajando", texto: "Subiendo…" });
    const r = await acciones.subirImagen(clave, "imagenes", formulario);
    setSubiendo(null);
    if (!r.ok) {
      setAvisoFoto(null);
      setEstado({ tipo: "error", texto: r.error });
      return;
    }
    const cambios: Partial<Producto> = { imagen: r.archivo };
    const partes: string[] = [];
    if (procesada) {
      cambios.color = procesada.color;
      cambios.colorSecundario = procesada.colorSecundario;
      partes.push(procesada.detalle);
      // El envase se cambia solo si la silueta pide otra forma (un frasco y una lata giran igual)
      if (procesada.envase && formaEnvase(procesada.envase) !== formaEnvase(p.envase)) {
        cambios.envase = procesada.envase;
        partes.push(`Envase 3D: ${NOMBRES_ENVASE[procesada.envase]} (lo podés cambiar abajo)`);
      }
      if (procesada.fondoQuitado) {
        partes.push("Si se borró alguna parte blanca del envase, destildá «Quitar el fondo de las fotos nuevas» y subila de nuevo");
      }
    } else {
      partes.push("La foto se subió como estaba");
    }
    cambiarProducto(uid, cambios);
    setAvisoFoto({ uid, tipo: procesada?.sinFondo ? "ok" : "aviso", texto: partes.join(". ") });
    setVista3D(uid);
    setEstado({ tipo: "ok", texto: "Foto lista. Tocá Guardar cambios para publicarla" });
  };

  /**
   * Las unidades pedidas de cada producto, contadas de los pedidos (los de la página y los cargados
   * desde WhatsApp). null si no se pudieron leer: entonces quedan las que había.
   */
  const pedidosParaContar = async () => {
    if (!acciones.pedidos) return null;
    try {
      const espera = new Promise<null>((listo) => window.setTimeout(() => listo(null), 12000));
      return await Promise.race([acciones.pedidos.verPedidos(clave), espera]);
    } catch {
      return null;
    }
  };

  /** Desde «Más vendidos»: cuenta ahora (queda para guardar). */
  const actualizarVendidos = async () => {
    const pedidos = await pedidosParaContar();
    if (!pedidos) return "No se pudieron leer los pedidos. Probá de nuevo en un rato.";
    const nuevos = conVendidos(
      filas.map((f) => f.p),
      pedidos,
    );
    const cambios: Record<string, Partial<Producto>> = {};
    filas.forEach((f, i) => {
      if (nuevos[i] !== f.p) cambios[f.uid] = { vendidos: nuevos[i].vendidos };
    });
    if (Object.keys(cambios).length > 0) cambiarVarios(cambios);
    return `Listo: se contaron ${pedidos.length} ${pedidos.length === 1 ? "pedido" : "pedidos"}.${Object.keys(cambios).length > 0 ? " Tocá Guardar cambios." : ""}`;
  };

  const guardar = async () => {
    setEstado({ tipo: "guardando", texto: "Guardando…" });
    let actuales = datos();
    // Lo más pedido se cuenta solo en cada guardado
    const pedidos = await pedidosParaContar();
    if (pedidos) {
      actuales = { ...actuales, productos: conVendidos(actuales.productos, pedidos) };
      const porPosicion = actuales.productos;
      setFilas((fs) => (fs.length === porPosicion.length ? fs.map((f, i) => (f.p === porPosicion[i] ? f : { ...f, p: porPosicion[i] })) : fs));
    }
    const r = await acciones.guardarTienda(clave, actuales);
    if (r.ok) {
      setSucio(false);
      // Borra del servidor las fotos que ya no usa ningún producto ni afiche
      const usadas = {
        imagenes: new Set(actuales.productos.map((p) => p.imagen).filter(Boolean)),
        afiches: new Set(actuales.afiches.map((a) => a.imagen)),
      };
      if (acciones.borrarImagen) {
        for (const carpeta of ["imagenes", "afiches"] as const) {
          for (const archivo of guardadas[carpeta]) {
            if (!usadas[carpeta].has(archivo)) void acciones.borrarImagen(clave, carpeta, archivo);
          }
        }
      }
      setGuardadas(usadas);
      setEstado({ tipo: "ok", texto: "Cambios guardados. El sitio ya los muestra" });
    } else {
      setEstado({ tipo: "error", texto: r.error });
    }
  };

  const descargar = () => {
    const blob = new Blob([`${JSON.stringify(datos(), null, 2)}\n`], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "tienda.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const precio = (v: number) => formatearPrecio(v, negocio);

  const pestañas: { id: Pestaña; nombre: string }[] = [
    ...(acciones.pedidos ? [{ id: "pedidos" as const, nombre: "Pedidos" }] : []),
    { id: "productos", nombre: "Productos y precios" },
    { id: "mas-vendidos", nombre: "Más vendidos" },
    { id: "vitrina-ofertas", nombre: "Vitrina de ofertas" },
    { id: "vitrina-bebidas", nombre: "Vitrina de bebidas" },
    { id: "afiches", nombre: "Afiches" },
    ...(acciones.pedidos ? [{ id: "clientes" as const, nombre: "Clientes" }] : []),
    { id: "pasillos", nombre: "Pasillos" },
    { id: "textos", nombre: "Textos y secciones" },
    { id: "apariencia", nombre: "Colores y fuentes" },
    { id: "negocio", nombre: "Datos del negocio" },
  ];

  return (
    <div className="marca min-h-svh bg-marfil font-texto text-tinta" style={estiloMarca(apariencia)}>
      <header className="sticky top-0 z-40 border-b border-marfil/10 bg-lapis-noche text-marfil">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-8">
          <h1 className="font-titulo text-2xl font-semibold tracking-[0.18em] text-oro">AGL</h1>
          <span className="text-sm text-marfil/60">{negocio.nombre}</span>
          {volver ? (
            <button
              type="button"
              onClick={volver}
              className="cursor-pointer text-sm text-marfil/60 underline-offset-4 hover:text-marfil hover:underline"
            >
              Volver al sitio
            </button>
          ) : (
            <Link href="/" target="_blank" className="text-sm text-marfil/60 underline-offset-4 hover:text-marfil hover:underline">
              Ver sitio
            </Link>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="mr-2 text-sm text-marfil/60" aria-live="polite">
              {estado?.tipo === "guardando" ? estado.texto : sucio ? "Hay cambios sin guardar" : "Todo guardado"}
            </span>
            <button
              type="button"
              onClick={descargar}
              className="h-10 cursor-pointer rounded-[10px] border border-marfil/20 px-4 text-sm text-marfil hover:bg-marfil/5"
            >
              Descargar copia
            </button>
            <Boton variante="principal" onClick={guardar} disabled={!sucio || estado?.tipo === "guardando"}>
              Guardar cambios
            </Boton>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1280px] gap-1 overflow-x-auto px-2 md:px-6" aria-label="Partes del panel">
          {pestañas.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPestaña(p.id)}
              className={`relative shrink-0 cursor-pointer px-3 py-3 text-sm transition-colors ${
                pestaña === p.id ? "text-marfil" : "text-marfil/55 hover:text-marfil"
              }`}
            >
              {p.nombre}
              {pestaña === p.id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-oro" />}
            </button>
          ))}
        </nav>
      </header>

      {estado && estado.tipo !== "guardando" && (
        <p
          role="status"
          className={`px-4 py-3 text-sm md:px-8 ${estado.tipo === "ok" ? "bg-oro-claro text-tinta" : "bg-carmesi text-marfil"}`}
        >
          <span className="mx-auto block max-w-[1280px]">{estado.texto}</span>
        </p>
      )}
      {aviso && (
        <div className="bg-lapis-hondo px-4 py-2.5 text-sm text-marfil/85 md:px-8">
          <div className="mx-auto max-w-[1280px]">{aviso}</div>
        </div>
      )}
      {modo === "libre" && !volver && (
        <p className="bg-lapis-hondo px-4 py-2 text-sm text-marfil/80 md:px-8">
          <span className="mx-auto block max-w-[1280px]">
            Modo local sin contraseña. Antes de publicar el sitio, configurá ADMIN_PASSWORD
          </span>
        </p>
      )}

      <main className="mx-auto max-w-[1280px] px-4 py-10 md:px-8">
        {pestaña === "productos" && (
          <section>
            <Titulo texto="Cambiá el precio y tocá Guardar cambios. Para poner un producto en oferta, escribí el precio de antes.">
              Productos y precios
            </Titulo>

            <Tarjeta className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto] md:items-end">
              <Campo etiqueta="Pasillo">
                <select
                  value={filtro}
                  onChange={(e) => {
                    setFiltro(e.target.value);
                    setTope(30);
                  }}
                  className={claseCampo}
                >
                  <option value="todas">Todos</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Buscar">
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setTope(30);
                  }}
                  placeholder="Nombre o presentación"
                  className={claseCampo}
                />
              </Campo>
              <div className="flex items-end gap-2">
                <Campo etiqueta={`Cambiar precios de ${visibles.length} productos (%)`} className="w-56">
                  <input
                    inputMode="decimal"
                    placeholder="Ej: 10 o -5"
                    value={porcentaje}
                    onChange={(e) => setPorcentaje(e.target.value)}
                    className={claseCampo}
                  />
                </Campo>
                <Boton variante="oscuro" onClick={ajustarPrecios} disabled={!porcentaje}>
                  Aplicar
                </Boton>
              </div>
              <Boton onClick={agregarProducto}>Agregar producto</Boton>
              <SubirFoto
                texto="Agregar productos desde fotos"
                ocupado={subiendo !== null}
                onElegirVarias={(archivos) => void importarFotos(archivos)}
              />
              <label className="flex h-10 items-center gap-2 text-sm" title="Funciona con fotos sobre fondo liso (blanco o de un color)">
                <input
                  type="checkbox"
                  checked={quitarFondo}
                  onChange={(e) => setQuitarFondo(e.target.checked)}
                  className="size-4 accent-[var(--sb-principal)]"
                />
                Quitar el fondo de las fotos nuevas
              </label>
              <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Fondo para revisar las fotos">
                <span className="text-tinta-2">Revisar el recorte sobre:</span>
                {(Object.keys(FONDOS_FOTO) as (keyof typeof FONDOS_FOTO)[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={fondoFotos === f}
                    onClick={() => setFondoFotos(f)}
                    className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 capitalize transition-colors ${
                      fondoFotos === f ? "border-tinta bg-crema font-medium" : "border-tinta/15 hover:bg-crema"
                    }`}
                  >
                    <span aria-hidden className="size-4 rounded-full border border-tinta/20" style={{ background: FONDOS_FOTO[f] }} />
                    {f}
                  </button>
                ))}
              </div>
            </Tarjeta>

            <ul className="mt-4 flex flex-col gap-3">
              {visibles.slice(0, tope).map(({ uid, p }) => {
                const off = descuento(p);
                const conContenido = p.envase === "frasco" || p.envase === "botella";
                return (
                  <li key={uid}>
                    <Tarjeta className="grid gap-4 md:grid-cols-[132px_1fr]">
                      <div className="flex flex-row items-center gap-3 md:flex-col md:items-stretch">
                        <div
                          className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_50%_30%,var(--color-papel),var(--color-crema))] md:size-[132px]"
                          style={fondoFotos === "crema" ? undefined : { background: FONDOS_FOTO[fondoFotos] }}
                        >
                          {p.imagen ? (
                            // eslint-disable-next-line @next/next/no-img-element -- foto subida por el negocio
                            <img src={urlMedio("imagenes", p.imagen)} alt="" className="h-full w-full object-contain p-2" />
                          ) : (
                            <span className="px-2 text-center text-xs text-tinta-3">Sin foto: se dibuja en 3D</span>
                          )}
                        </div>
                        <div className="flex flex-col gap-2">
                          <SubirFoto
                            texto={p.imagen ? "Cambiar foto" : "Subir foto"}
                            ocupado={subiendo === uid}
                            onElegir={(archivo) => void subirFotoProducto(uid, p, archivo)}
                          />
                          <button
                            type="button"
                            aria-expanded={vista3D === uid}
                            onClick={() => setVista3D((v) => (v === uid ? null : uid))}
                            className="h-9 cursor-pointer rounded-[10px] border border-oro/50 bg-oro-claro/60 px-3 text-sm font-medium text-tinta transition-colors hover:bg-oro-claro"
                          >
                            {vista3D === uid ? "Cerrar 3D" : "Ver en 3D"}
                          </button>
                          {p.imagen && (
                            <button
                              type="button"
                              onClick={() => {
                                cambiarProducto(uid, { imagen: "" });
                                if (avisoFoto?.uid === uid) setAvisoFoto(null);
                              }}
                              className="cursor-pointer text-xs text-tinta-3 underline-offset-4 hover:text-carmesi hover:underline"
                            >
                              Quitar foto
                            </button>
                          )}
                        </div>
                      </div>
                      {(vista3D === uid || avisoFoto?.uid === uid) && (
                        <div className="flex flex-col gap-3 md:order-last md:col-span-2">
                          {avisoFoto?.uid === uid && (
                            <p
                              role="status"
                              className={`rounded-lg px-3 py-2 text-sm ${
                                avisoFoto.tipo === "aviso"
                                  ? "bg-carmesi/10 text-carmesi"
                                  : avisoFoto.tipo === "ok"
                                    ? "bg-oro-claro/70 text-tinta"
                                    : "bg-crema text-tinta-2"
                              }`}
                            >
                              {avisoFoto.texto}
                            </p>
                          )}
                          {vista3D === uid && (
                            <div className="grano-suave relative h-72 overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_50%_35%,color-mix(in_oklab,var(--sb-principal)_55%,#1b3a66),var(--color-lapis-hondo))] md:h-80">
                              <Suspense
                                fallback={<p className="grid h-full place-items-center text-sm text-marfil/70">Preparando el 3D…</p>}
                              >
                                <Vista3D producto={p} apariencia={apariencia} />
                              </Suspense>
                              <p className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-marfil/70">
                                Así se va a ver en la tienda. Tocalo para inclinarlo.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                      <div className="grid gap-3 md:grid-cols-[2fr_1fr_1.3fr_1fr_1fr]">
                        <Campo etiqueta="Nombre">
                          <input value={p.nombre} onChange={(e) => cambiarProducto(uid, { nombre: e.target.value })} className={claseCampo} />
                        </Campo>
                        <Campo etiqueta="Presentación">
                          <input
                            value={p.presentacion}
                            placeholder="Ej: 1 kg"
                            onChange={(e) => cambiarProducto(uid, { presentacion: e.target.value })}
                            className={claseCampo}
                          />
                        </Campo>
                        <Campo etiqueta="Pasillo">
                          <select value={p.categoria} onChange={(e) => cambiarProducto(uid, { categoria: e.target.value })} className={claseCampo}>
                            {categorias.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                        </Campo>
                        <Campo etiqueta="Precio">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={Number.isFinite(p.precio) ? p.precio : ""}
                            onChange={(e) => cambiarProducto(uid, { precio: e.target.value === "" ? 0 : Number(e.target.value) })}
                            className={`${claseCampo} border-oro bg-oro-claro font-medium tabular-nums`}
                          />
                        </Campo>
                        <Campo etiqueta="Precio antes (oferta)">
                          <input
                            type="number"
                            min={0}
                            step="any"
                            placeholder="Sin oferta"
                            value={p.precioAnterior ?? ""}
                            onChange={(e) =>
                              cambiarProducto(uid, { precioAnterior: e.target.value === "" ? null : Number(e.target.value) })
                            }
                            className={`${claseCampo} tabular-nums`}
                          />
                        </Campo>
                      </div>

                      <Campo etiqueta="Descripción (opcional: variedades, marcas incluidas…)" className="mt-3">
                        <input
                          value={p.descripcion}
                          onChange={(e) => cambiarProducto(uid, { descripcion: e.target.value })}
                          className={claseCampo}
                        />
                      </Campo>

                      <div className="mt-3 rounded-xl border border-tinta/8 bg-marfil/60 p-3">
                        <p className="text-xs text-tinta-2">Precios por cantidad (por ejemplo, llevando 2 a $2.690)</p>
                        <div className="mt-2 flex flex-wrap items-end gap-3">
                          {p.promos.map((promo: Promo, j: number) => (
                            <div key={j} className="flex items-end gap-2">
                              <Campo etiqueta="Llevando" className="w-20">
                                <input
                                  type="number"
                                  min={2}
                                  max={99}
                                  value={promo.cantidad}
                                  onChange={(e) =>
                                    cambiarProducto(uid, {
                                      promos: p.promos.map((x, k) => (k === j ? { ...x, cantidad: Number(e.target.value) } : x)),
                                    })
                                  }
                                  className={`${claseCampo} tabular-nums`}
                                />
                              </Campo>
                              <Campo etiqueta="Precio total" className="w-32">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={promo.precio}
                                  onChange={(e) =>
                                    cambiarProducto(uid, {
                                      promos: p.promos.map((x, k) => (k === j ? { ...x, precio: Number(e.target.value) } : x)),
                                    })
                                  }
                                  className={`${claseCampo} border-oro bg-oro-claro font-medium tabular-nums`}
                                />
                              </Campo>
                              <button
                                type="button"
                                onClick={() => cambiarProducto(uid, { promos: p.promos.filter((_, k) => k !== j) })}
                                className="h-10 cursor-pointer px-2 text-sm text-tinta-3 hover:text-carmesi"
                                aria-label="Quitar este precio por cantidad"
                              >
                                Quitar
                              </button>
                            </div>
                          ))}
                          {p.promos.length < 5 && (
                            <Boton
                              onClick={() => {
                                const siguiente = Math.max(1, ...p.promos.map((x) => x.cantidad)) + 1;
                                cambiarProducto(uid, {
                                  promos: [...p.promos, { cantidad: siguiente, precio: Math.round(p.precio * siguiente * 0.95) }],
                                });
                              }}
                            >
                              Agregar precio por cantidad
                            </Boton>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 rounded-xl border border-tinta/8 bg-marfil/60 p-3">
                        <p className="text-xs text-tinta-2">
                          Colores para elegir (por ejemplo, los tonos de una tintura): en el sitio aparece un botón al lado del precio y el
                          cliente elige uno al agregarlo. El pedido dice qué color eligió.
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {(p.colores ?? []).map((c, j) => (
                            <span key={j} className="flex items-center gap-1.5 rounded-lg border border-tinta/12 bg-papel py-1 pr-1 pl-1.5">
                              <input
                                type="color"
                                value={c.hex}
                                onChange={(e) =>
                                  cambiarProducto(uid, { colores: (p.colores ?? []).map((x, k) => (k === j ? { ...x, hex: e.target.value.toUpperCase() } : x)) })
                                }
                                aria-label={`Muestra del color ${c.nombre}`}
                                className="size-8 cursor-pointer rounded-md border-0 bg-transparent p-0"
                              />
                              <input
                                value={c.nombre}
                                maxLength={40}
                                onChange={(e) =>
                                  cambiarProducto(uid, { colores: (p.colores ?? []).map((x, k) => (k === j ? { ...x, nombre: e.target.value } : x)) })
                                }
                                aria-label="Nombre del color"
                                className="h-8 w-40 rounded-md border border-transparent bg-transparent px-1.5 text-sm hover:border-tinta/15 focus:border-tinta/30"
                              />
                              <button
                                type="button"
                                onClick={() => cambiarProducto(uid, { colores: (p.colores ?? []).filter((_, k) => k !== j) })}
                                aria-label={`Quitar el color ${c.nombre}`}
                                className="flex size-8 cursor-pointer items-center justify-center rounded-md text-tinta-3 hover:bg-crema hover:text-carmesi"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                          {(p.colores?.length ?? 0) < 80 && (
                            <Boton
                              onClick={() =>
                                cambiarProducto(uid, {
                                  colores: [...(p.colores ?? []), { nombre: `Color ${(p.colores?.length ?? 0) + 1}`, hex: "#8A6440" }],
                                })
                              }
                            >
                              Agregar color
                            </Boton>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3">
                        <label className="flex h-10 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={p.enOferta}
                            onChange={(e) => cambiarProducto(uid, { enOferta: e.target.checked })}
                            className="size-4 accent-[var(--sb-principal)]"
                          />
                          Mostrar en Ofertas
                        </label>
                        <label className="flex h-10 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={p.disponible}
                            onChange={(e) => cambiarProducto(uid, { disponible: e.target.checked })}
                            className="size-4 accent-[var(--sb-principal)]"
                          />
                          Hay stock
                        </label>
                        <label className="flex h-10 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={p.destacado}
                            onChange={(e) => cambiarProducto(uid, { destacado: e.target.checked })}
                            className="size-4 accent-[var(--sb-principal)]"
                          />
                          En la portada
                        </label>
                        <label className="flex h-10 items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={p.visible}
                            onChange={(e) => cambiarProducto(uid, { visible: e.target.checked })}
                            className="size-4 accent-[var(--sb-principal)]"
                          />
                          Mostrar en el sitio
                        </label>
                        {p.imagen && (
                          <label className="flex h-10 items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={p.fotoIlustrativa}
                              onChange={(e) => cambiarProducto(uid, { fotoIlustrativa: e.target.checked })}
                              className="size-4 accent-[var(--sb-principal)]"
                            />
                            Foto ilustrativa
                          </label>
                        )}
                        <Campo etiqueta="Envase 3D" className="w-48">
                          <select
                            value={p.envase}
                            onChange={(e) => cambiarProducto(uid, { envase: e.target.value as Producto["envase"] })}
                            className={claseCampo}
                          >
                            {ENVASES.map((env) => (
                              <option key={env} value={env}>
                                {NOMBRES_ENVASE[env]}
                              </option>
                            ))}
                          </select>
                        </Campo>
                        <SelectorColor etiqueta="Color" valor={p.color} onChange={(v) => cambiarProducto(uid, { color: v })} />
                        <SelectorColor
                          etiqueta="Detalles"
                          valor={p.colorSecundario}
                          onChange={(v) => cambiarProducto(uid, { colorSecundario: v })}
                        />
                        {conContenido && (
                          <SelectorColor
                            etiqueta="Contenido"
                            valor={p.contenido || "#D6ECFF"}
                            onChange={(v) => cambiarProducto(uid, { contenido: v })}
                          />
                        )}
                        <Campo etiqueta="Modelo 3D propio (opcional)" className="w-60">
                          <input
                            value={p.modelo}
                            placeholder="/modelos/archivo.glb"
                            onChange={(e) => cambiarProducto(uid, { modelo: e.target.value })}
                            className={claseCampo}
                          />
                        </Campo>
                        <div className="ml-auto flex items-center gap-3">
                          <span className="text-sm tabular-nums">
                            {precio(p.precio || 0)}
                            {off > 0 && <span className="ml-2 rounded-md bg-carmesi px-1.5 py-0.5 text-xs text-marfil">−{off}%</span>}
                          </span>
                          <Boton
                            variante="peligro"
                            onClick={() => {
                              // Doble toque para confirmar (sin ventanas emergentes)
                              if (confirmar !== uid) {
                                setConfirmar(uid);
                                return;
                              }
                              setConfirmar(null);
                              setFilas((fs) => fs.filter((f) => f.uid !== uid));
                              marcar();
                            }}
                          >
                            {confirmar === uid ? "Tocá de nuevo para eliminar" : "Eliminar"}
                          </Boton>
                        </div>
                      </div>
                      </div>
                    </Tarjeta>
                  </li>
                );
              })}
            </ul>
            {visibles.length > tope && (
              <div className="mt-4 flex justify-center">
                <Boton variante="oscuro" onClick={() => setTope((t) => t + 30)}>
                  Mostrar más ({visibles.length - tope} restantes)
                </Boton>
              </div>
            )}
            {visibles.length === 0 && <p className="mt-6 text-tinta-2">No hay productos con ese filtro</p>}
          </section>
        )}

        {(pestaña === "vitrina-ofertas" || pestaña === "vitrina-bebidas") && (
          <PanelVitrina
            key={pestaña}
            tipo={pestaña === "vitrina-ofertas" ? "ofertas" : "bebidas"}
            filas={filas}
            categorias={categorias}
            subiendo={subiendo}
            precio={precio}
            cambiar={cambiarProducto}
            cambiarVarios={cambiarVarios}
            agregarNuevo={agregarDesdeVitrina}
            subirFoto={(uid, p, archivo) => void subirFotoProducto(uid, p, archivo)}
            irAProducto={irAProducto}
          />
        )}

        {pestaña === "mas-vendidos" && (
          <PanelMasVendidos
            filas={filas}
            categorias={categorias}
            precio={precio}
            cambiarVarios={cambiarVarios}
            hayPedidos={Boolean(acciones.pedidos)}
            actualizarVendidos={actualizarVendidos}
          />
        )}

        {pestaña === "pedidos" && acciones.pedidos && (
          <PanelPedidos clave={clave} acciones={acciones.pedidos} negocio={negocio} productos={filas.map((f) => f.p)} />
        )}
        {pestaña === "clientes" && acciones.pedidos && <PanelClientes clave={clave} acciones={acciones.pedidos} />}

        {pestaña === "afiches" && (
          <section>
            <Titulo texto="Los afiches de promociones que hacés para redes. Se muestran en la página y se pueden ampliar con un toque.">
              Afiches
            </Titulo>
            <div className="mb-4">
              <SubirFoto
                texto="Subir afiche"
                ocupado={subiendo === "afiche"}
                onElegir={(archivo) =>
                  void subir("afiches", archivo, archivo.name.replace(/\.[a-z]+$/i, "") || "afiche", "afiche", (imagen) =>
                    setAfiches((as) => [{ imagen, titulo: "" }, ...as]),
                  )
                }
              />
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {afiches.map((a, i) => (
                <li key={a.imagen}>
                  <Tarjeta className="flex h-full flex-col gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element -- afiche subido por el negocio */}
                    <img src={urlMedio("afiches", a.imagen)} alt="" className="aspect-[2/3] w-full rounded-lg object-cover" />
                    <Campo etiqueta="Título (opcional)">
                      <input
                        value={a.titulo}
                        onChange={(e) => {
                          setAfiches((as) => as.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)));
                          marcar();
                        }}
                        className={claseCampo}
                      />
                    </Campo>
                    <div className="mt-auto flex flex-wrap gap-2">
                      <Boton
                        disabled={i === 0}
                        onClick={() => {
                          setAfiches((as) => {
                            const n = [...as];
                            [n[i - 1], n[i]] = [n[i], n[i - 1]];
                            return n;
                          });
                          marcar();
                        }}
                      >
                        Antes
                      </Boton>
                      <Boton
                        disabled={i === afiches.length - 1}
                        onClick={() => {
                          setAfiches((as) => {
                            const n = [...as];
                            [n[i + 1], n[i]] = [n[i], n[i + 1]];
                            return n;
                          });
                          marcar();
                        }}
                      >
                        Después
                      </Boton>
                      <Boton
                        variante="peligro"
                        onClick={() => {
                          if (confirmar !== a.imagen) {
                            setConfirmar(a.imagen);
                            return;
                          }
                          setConfirmar(null);
                          setAfiches((as) => as.filter((_, j) => j !== i));
                          marcar();
                        }}
                      >
                        {confirmar === a.imagen ? "Tocá de nuevo" : "Quitar"}
                      </Boton>
                    </div>
                  </Tarjeta>
                </li>
              ))}
            </ul>
            {afiches.length === 0 && <p className="text-tinta-2">Todavía no hay afiches</p>}
          </section>
        )}

        {pestaña === "pasillos" && (
          <section>
            <Titulo texto="Cada pasillo agrupa productos y toma uno de los tres colores de la marca.">Pasillos</Titulo>
            <ul className="grid gap-3 md:grid-cols-2">
              {categorias.map((c, i) => {
                const enUso = filas.filter((f) => f.p.categoria === c.id).length;
                return (
                  <li key={c.id}>
                    <Tarjeta className="flex flex-wrap items-end gap-3">
                      <Campo etiqueta="Nombre" className="min-w-40 flex-1">
                        <input
                          value={c.nombre}
                          onChange={(e) => {
                            setCategorias((cs) => cs.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)));
                            marcar();
                          }}
                          className={claseCampo}
                        />
                      </Campo>
                      <Campo etiqueta="Color" className="w-44">
                        <select
                          value={c.color}
                          onChange={(e) => {
                            setCategorias((cs) =>
                              cs.map((x, j) => (j === i ? { ...x, color: e.target.value as Categoria["color"] } : x)),
                            );
                            marcar();
                          }}
                          className={claseCampo}
                        >
                          {COLORES_CATEGORIA.map((col) => (
                            <option key={col} value={col}>
                              {NOMBRES_COLOR[col]}
                            </option>
                          ))}
                        </select>
                      </Campo>
                      <fieldset className="w-full">
                        <legend className="mb-1.5 text-sm text-tinta-2">
                          Día que llega la mercadería:{" "}
                          <span className="font-medium text-tinta">{tieneDias(c) ? textoDias(c.dias) : "sin día fijo"}</span>
                          {tieneDias(c) && " (se vende toda la semana y tiene su sección destacada; ese día anuncia que llegó)"}
                        </legend>
                        <div className="flex flex-wrap gap-1.5">
                          {ORDEN_SEMANA.map((d) => {
                            const si = c.dias?.includes(d) ?? false;
                            return (
                              <button
                                key={d}
                                type="button"
                                aria-pressed={si}
                                onClick={() => {
                                  setCategorias((cs) =>
                                    cs.map((x, j) => {
                                      if (j !== i) return x;
                                      const dias = si ? (x.dias ?? []).filter((y) => y !== d) : [...(x.dias ?? []), d].sort();
                                      const { dias: _fuera, ...resto } = x;
                                      void _fuera;
                                      return dias.length > 0 && dias.length < 7 ? { ...resto, dias } : resto;
                                    }),
                                  );
                                  marcar();
                                }}
                                className={`h-9 min-w-11 cursor-pointer rounded-lg border px-2.5 text-sm capitalize transition-colors ${
                                  si ? "border-[#1B6E36] bg-[#1B6E36] text-white" : "border-tinta/20 hover:bg-crema"
                                }`}
                              >
                                {NOMBRES_DIA[d].slice(0, 3)}
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                      <Boton
                        variante="peligro"
                        disabled={enUso > 0 || categorias.length === 1}
                        onClick={() => {
                          setCategorias((cs) => cs.filter((_, j) => j !== i));
                          marcar();
                        }}
                      >
                        {enUso > 0 ? `${enUso} productos` : "Eliminar"}
                      </Boton>
                    </Tarjeta>
                  </li>
                );
              })}
            </ul>
            <div className="mt-4">
              <Boton
                variante="oscuro"
                onClick={() => {
                  const base = `pasillo-${categorias.length + 1}`;
                  let id = base;
                  for (let n = 2; categorias.some((c) => c.id === id); n++) id = `${base}-${n}`;
                  setCategorias((cs) => [...cs, { id, nombre: "Pasillo nuevo", color: "principal" }]);
                  marcar();
                }}
              >
                Agregar pasillo
              </Boton>
            </div>
          </section>
        )}

        {pestaña === "textos" && (
          <section className="flex flex-col gap-4">
            <Titulo texto="Todos los textos del sitio. Los que quedan vacíos no se muestran.">Textos y secciones</Titulo>

            <Tarjeta>
              <h3 className="mb-4 font-medium">Secciones visibles</h3>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {(
                  [
                    ["pasillos", "Pasillos"],
                    ["ofertas", "Ofertas"],
                    ["afiches", "Afiches"],
                    ["comoComprar", "Cómo comprar"],
                    ["navidad", "Promos de Navidad"],
                    ["adviento", "Calendario de Adviento (diciembre)"],
                  ] as [keyof Secciones, string][]
                ).map(([campo, nombre]) => (
                  <label key={campo} className="flex h-10 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={secciones[campo]}
                      onChange={(e) => {
                        setSecciones((s) => ({ ...s, [campo]: e.target.checked }));
                        marcar();
                      }}
                      className="size-4 accent-[var(--sb-principal)]"
                    />
                    {nombre}
                  </label>
                ))}
              </div>
            </Tarjeta>

            <Tarjeta className="grid gap-3 md:grid-cols-2">
              <h3 className="font-medium md:col-span-2">Portada</h3>
              <Campo etiqueta="Texto de la portada" className="md:col-span-2">
                <textarea
                  rows={2}
                  value={textos.portadaTexto}
                  onChange={(e) => cambiarTexto("portadaTexto", e.target.value)}
                  className={`${claseCampo} h-auto py-2`}
                />
              </Campo>
              <Campo etiqueta="Botón de productos">
                <input value={textos.botonProductos} onChange={(e) => cambiarTexto("botonProductos", e.target.value)} className={claseCampo} />
              </Campo>
              <Campo etiqueta="Botón de ofertas">
                <input value={textos.botonOfertas} onChange={(e) => cambiarTexto("botonOfertas", e.target.value)} className={claseCampo} />
              </Campo>
            </Tarjeta>

            <Tarjeta className="grid gap-3 md:grid-cols-2">
              <h3 className="font-medium md:col-span-2">Títulos de las secciones</h3>
              {(
                [
                  ["productosTitulo", "productosTexto", "Productos"],
                  ["pasillosTitulo", "pasillosTexto", "Pasillos"],
                  ["ofertasTitulo", "ofertasTexto", "Ofertas"],
                  ["afichesTitulo", "afichesTexto", "Afiches"],
                  ["navidadTitulo", "navidadTexto", "Promos de Navidad"],
                ] as const
              ).map(([titulo, texto, nombre]) => (
                <div key={titulo} className="contents">
                  <Campo etiqueta={`Título de ${nombre}`}>
                    <input value={textos[titulo]} onChange={(e) => cambiarTexto(titulo, e.target.value)} className={claseCampo} />
                  </Campo>
                  <Campo etiqueta={`Texto de ${nombre}`}>
                    <input value={textos[texto]} onChange={(e) => cambiarTexto(texto, e.target.value)} className={claseCampo} />
                  </Campo>
                </div>
              ))}
              <Campo etiqueta="Título de Cómo comprar">
                <input value={textos.comoComprarTitulo} onChange={(e) => cambiarTexto("comoComprarTitulo", e.target.value)} className={claseCampo} />
              </Campo>
              <Campo etiqueta="Texto del pie de página">
                <input value={textos.pieTexto} onChange={(e) => cambiarTexto("pieTexto", e.target.value)} className={claseCampo} />
              </Campo>
            </Tarjeta>

            <Tarjeta>
              <details>
                <summary className="cursor-pointer font-medium">Calendario de Adviento: qué hay detrás de cada puerta</summary>
                <p className="mt-2 text-sm text-tinta-2">
                  Del 1 al 24 de diciembre se abre una puerta por día. Si dejás una vacía, muestra una oferta de la tienda. Si escribís un código, el
                  cliente lo ve grande para mencionarlo en el pedido.
                </p>
                <ol className="mt-4 grid gap-2 md:grid-cols-2">
                  {textos.adviento.map((puerta, i) => (
                    <li key={i} className="grid grid-cols-[2.5rem_1fr_8rem] items-center gap-2">
                      <span className="font-titulo text-xl text-oro-tinta tabular-nums">{i + 1}</span>
                      <input
                        value={puerta.texto}
                        maxLength={140}
                        aria-label={`Puerta ${i + 1}: texto`}
                        placeholder="Oferta de la tienda"
                        onChange={(e) =>
                          cambiarTexto(
                            "adviento",
                            textos.adviento.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)),
                          )
                        }
                        className={claseCampo}
                      />
                      <input
                        value={puerta.codigo}
                        maxLength={24}
                        aria-label={`Puerta ${i + 1}: código`}
                        placeholder="Código"
                        onChange={(e) =>
                          cambiarTexto(
                            "adviento",
                            textos.adviento.map((x, j) => (j === i ? { ...x, codigo: e.target.value.toUpperCase().replace(/\s+/g, "") } : x)),
                          )
                        }
                        className={`${claseCampo} uppercase`}
                      />
                    </li>
                  ))}
                </ol>
              </details>
            </Tarjeta>

            <Tarjeta className="grid gap-3">
              <div>
                <h3 className="font-medium">Al compartir el enlace (WhatsApp, Facebook, Google)</h3>
                <p className="mt-1 text-sm text-tinta-2">
                  Lo que aparece debajo de la foto cuando alguien manda el enlace de la tienda. Vacío: se arma solo con el nombre y las sucursales.
                  Si ya lo habías mandado, WhatsApp guarda la vista vieja un tiempo: probá agregando ?v=2 al final del enlace.
                </p>
              </div>
              <Campo etiqueta={`Título (hasta ${MAX_TITULO_COMPARTIR} letras, va ${(textos.compartirTitulo || compartirAuto.titulo).length})`}>
                <input
                  value={textos.compartirTitulo}
                  maxLength={MAX_TITULO_COMPARTIR}
                  placeholder={compartirAuto.titulo}
                  onChange={(e) => cambiarTexto("compartirTitulo", e.target.value)}
                  className={claseCampo}
                />
              </Campo>
              <Campo etiqueta={`Descripción (hasta ${MAX_TEXTO_COMPARTIR} letras, va ${(textos.compartirTexto || compartirAuto.descripcion).length})`}>
                <textarea
                  value={textos.compartirTexto}
                  maxLength={MAX_TEXTO_COMPARTIR}
                  rows={2}
                  placeholder={compartirAuto.descripcion}
                  onChange={(e) => cambiarTexto("compartirTexto", e.target.value)}
                  className={`${claseCampo} resize-y`}
                />
              </Campo>
            </Tarjeta>

            <Tarjeta>
              <h3 className="mb-4 font-medium">Pasos de Cómo comprar</h3>
              <ol className="flex flex-col gap-3">
                {textos.pasos.map((paso, i) => (
                  <li key={i} className="grid items-end gap-3 md:grid-cols-[2rem_1fr_2fr_auto]">
                    <span className="font-titulo text-2xl text-oro-tinta tabular-nums">{i + 1}</span>
                    <Campo etiqueta="Título">
                      <input
                        value={paso.titulo}
                        onChange={(e) =>
                          cambiarTexto(
                            "pasos",
                            textos.pasos.map((x, j) => (j === i ? { ...x, titulo: e.target.value } : x)),
                          )
                        }
                        className={claseCampo}
                      />
                    </Campo>
                    <Campo etiqueta="Texto">
                      <input
                        value={paso.texto}
                        onChange={(e) =>
                          cambiarTexto(
                            "pasos",
                            textos.pasos.map((x, j) => (j === i ? { ...x, texto: e.target.value } : x)),
                          )
                        }
                        className={claseCampo}
                      />
                    </Campo>
                    <Boton
                      variante="peligro"
                      onClick={() => cambiarTexto("pasos", textos.pasos.filter((_, j) => j !== i))}
                    >
                      Quitar
                    </Boton>
                  </li>
                ))}
              </ol>
              <div className="mt-4">
                <Boton
                  disabled={textos.pasos.length >= 6}
                  onClick={() => cambiarTexto("pasos", [...textos.pasos, { titulo: "Paso nuevo", texto: "" }])}
                >
                  Agregar paso
                </Boton>
              </div>
            </Tarjeta>
          </section>
        )}

        {pestaña === "apariencia" && (
          <section className="flex flex-col gap-4">
            <Titulo texto="Los colores y las fuentes se aplican a todo el sitio, incluidas las etiquetas de los productos 3D.">
              Colores y fuentes
            </Titulo>
            <Tarjeta>
              <h3 className="mb-1 font-medium">Estilo de la página</h3>
              <p className="mb-3 text-sm text-tinta-2">
                Cambia el diseño completo de la tienda. Los productos, precios y pedidos son los mismos en los dos.
              </p>
              <div role="radiogroup" aria-label="Estilo de la página" className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["clasico", "Clásico", "Lapislázuli, oro, productos en 3D y adornos de cada fecha."],
                    ["suizo", "Suizo minimal", "Blanco, letras negras y un solo color: el destacado."],
                  ] as [EstiloTienda, string, string][]
                ).map(([id, nombre, detalle]) => {
                  const elegido = apariencia.estilo === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={elegido}
                      onClick={() => {
                        setApariencia((a) => ({ ...a, estilo: id }));
                        marcar();
                      }}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-[background-color,border-color] duration-150 active:scale-[0.96] ${
                        elegido ? "border-lapis-hondo bg-lapis-hondo/5" : "border-tinta/15 bg-papel hover:border-tinta/30"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border ${elegido ? "border-lapis-hondo" : "border-tinta/25"}`}
                      >
                        {elegido && <span className="size-2.5 rounded-full bg-lapis-hondo" />}
                      </span>
                      <span>
                        <span className="block font-medium">{nombre}</span>
                        <span className="mt-1 block text-sm text-tinta-2">{detalle}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Tarjeta>
            <Tarjeta className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  ["colorPrincipal", "Principal (portada, encabezado y pie)"],
                  ["colorAcento", "Acento (botones y precios)"],
                  ["colorDestacado", apariencia.estilo === "suizo" ? "Destacado (el único color del estilo suizo)" : "Destacado (ofertas)"],
                  ["colorFondo", "Fondo de las secciones claras"],
                ] as [keyof Apariencia, string][]
              ).map(([campo, nombre]) => (
                <SelectorColor
                  key={campo}
                  etiqueta={nombre}
                  valor={apariencia[campo]}
                  onChange={(v) => {
                    setApariencia((a) => ({ ...a, [campo]: v }));
                    marcar();
                  }}
                />
              ))}
              <div className="sm:col-span-2 lg:col-span-4">
                <Boton
                  onClick={() => {
                    setApariencia((a) => ({
                      ...a,
                      colorPrincipal: APARIENCIA_INICIAL.colorPrincipal,
                      colorAcento: APARIENCIA_INICIAL.colorAcento,
                      colorDestacado: APARIENCIA_INICIAL.colorDestacado,
                      colorFondo: APARIENCIA_INICIAL.colorFondo,
                    }));
                    marcar();
                  }}
                >
                  Volver a lapislázuli, dorado y carmesí
                </Boton>
              </div>
            </Tarjeta>

            <Tarjeta className="grid gap-4 md:grid-cols-[minmax(0,22rem)_1fr]">
              <Campo etiqueta="Decoración de fechas especiales">
                <select
                  value={apariencia.temporada}
                  onChange={(e) => {
                    setApariencia((a) => ({ ...a, temporada: e.target.value as EleccionTemporada }));
                    marcar();
                  }}
                  className={claseCampo}
                >
                  <option value="auto">Automática (según la fecha)</option>
                  <option value="ninguna">Sin decoración</option>
                  {TEMPORADAS.map((id) => (
                    <option key={id} value={id}>
                      Siempre: {DATOS_TEMPORADAS[id].nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <div className="text-sm leading-relaxed text-tinta-2">
                {(() => {
                  const hoy = temporadaDelDia(new Date());
                  return (
                    <p>
                      {hoy ? (
                        <>
                          Hoy se ve la decoración de <strong className="text-tinta">{hoy.nombre}</strong>.{" "}
                        </>
                      ) : (
                        "Hoy no hay fecha especial. "
                      )}
                      Próximas:{" "}
                      {proximasTemporadas(new Date(), 4)
                        .map((p) => `${DATOS_TEMPORADAS[p.id].nombre} (${p.desde.toLocaleDateString("es-AR", { day: "numeric", month: "short" })})`)
                        .join(" · ")}
                      . Cada fecha cambia partículas, guirnalda, adornos, saludo y colores de toda la página.
                    </p>
                  );
                })()}
              </div>
            </Tarjeta>

            <Tarjeta className="grid gap-4 md:grid-cols-2">
              <Campo etiqueta="Fuente de los títulos">
                <select
                  value={apariencia.fuenteTitulos}
                  onChange={(e) => {
                    setApariencia((a) => ({ ...a, fuenteTitulos: e.target.value }));
                    marcar();
                  }}
                  className={claseCampo}
                >
                  {FUENTES_TITULOS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Fuente del texto">
                <select
                  value={apariencia.fuenteTexto}
                  onChange={(e) => {
                    setApariencia((a) => ({ ...a, fuenteTexto: e.target.value }));
                    marcar();
                  }}
                  className={claseCampo}
                >
                  {FUENTES_TEXTO.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <div className="grano relative overflow-hidden rounded-xl bg-lapis-hondo p-6 text-marfil md:col-span-2">
                <p className="text-[56px] leading-none tracking-[-0.03em]" style={{ fontFamily: familiaTitulos(apariencia.fuenteTitulos) }}>
                  {negocio.nombre}
                </p>
                <p className="mt-2 text-2xl whitespace-pre-line text-oro" style={{ fontFamily: familiaTitulos(apariencia.fuenteTitulos) }}>
                  {negocio.eslogan}
                </p>
                <p className="mt-4 max-w-lg text-marfil/75" style={{ fontFamily: familiaTexto(apariencia.fuenteTexto) }}>
                  {textos.portadaTexto || "Así se ve el texto del sitio"}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <span className="rounded-[10px] bg-oro px-4 py-2.5 text-sm font-medium text-tinta">{textos.botonProductos}</span>
                  <span className="rounded-md bg-carmesi px-2 py-1 text-xs text-marfil">−15%</span>
                </div>
              </div>
            </Tarjeta>
          </section>
        )}

        {pestaña === "negocio" && (
          <section onKeyDown={enterPasaAlSiguiente}>
            <Titulo texto="Esto aparece al final de la página. Los campos vacíos no se muestran. Con el WhatsApp cargado, el ticket se envía como pedido. En Avisos, Horarios, Eslogan y Dirección, Enter agrega un renglón; en los demás campos, Enter pasa al siguiente.">
              Datos del negocio
            </Titulo>
            <div className="flex flex-col gap-4">
              <Tarjeta className="border-oro/40">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-oro/15 text-oro">
                    <IconoCampana className="text-lg" />
                  </span>
                  <h3 className="font-medium">Avisos</h3>
                  {avisosCargados.length > 0 && (
                    <span className="rounded-full bg-oro/15 px-2.5 py-0.5 text-xs text-tinta tabular-nums">
                      {avisosCargados.length} {avisosCargados.length === 1 ? "aviso" : "avisos"}
                    </span>
                  )}
                </div>
                <p className="mb-3 text-sm text-tinta-2">
                  Escribí un aviso por renglón: apretá Enter para empezar el siguiente. Se muestran arriba de todo en la página, uno por vez,
                  y todos juntos en el pie. Para sacar un aviso, borrá su renglón.
                </p>
                <AreaTexto
                  aria-label="Avisos"
                  value={negocio.avisos}
                  rows={3}
                  placeholder={"Ej.: El lunes 8 de diciembre abrimos de 9:00 a 13:00 hs.\n¡Llegaron los pan dulces y las sidras!"}
                  onChange={(e) => {
                    setNegocio((n) => ({ ...n, avisos: e.target.value }));
                    marcar();
                  }}
                  className="min-h-24 text-base"
                />
                {avisosCargados.length > 1 && (
                  <ol className="mt-3 flex flex-col gap-1.5">
                    {avisosCargados.map((a, i) => (
                      <li key={`${i}${a}`} className="flex items-start gap-2 text-sm text-tinta-2">
                        <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-lapis-hondo text-[11px] text-marfil tabular-nums">
                          {i + 1}
                        </span>
                        <span className="min-w-0 [overflow-wrap:anywhere]">{a}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Tarjeta>
              <Tarjeta>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-full bg-oro/15 text-oro">
                    <IconoPago className="text-lg" />
                  </span>
                  <h3 className="font-medium">Métodos de pago</h3>
                </div>
                <p className="mb-3 text-sm text-tinta-2">
                  Tocá los que aceptás. Se muestran al final de la página y en el ticket, donde el cliente elige cómo va a pagar.
                </p>
                <div role="group" aria-label="Métodos de pago" className="flex flex-wrap gap-2">
                  {METODOS_PAGO.map((m: MetodoPago) => {
                    const activo = negocio.pagos.includes(m);
                    return (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => {
                          setNegocio((n) => ({
                            ...n,
                            pagos: activo ? n.pagos.filter((x) => x !== m) : METODOS_PAGO.filter((x) => x === m || n.pagos.includes(x)),
                          }));
                          marcar();
                        }}
                        className={`flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm transition-[background-color,border-color,color] duration-150 active:scale-[0.96] ${
                          activo ? "border-lapis-hondo bg-lapis-hondo text-marfil" : "border-tinta/15 bg-papel text-tinta-2 hover:border-tinta/30"
                        }`}
                      >
                        <span
                          aria-hidden
                          className={`flex size-4 items-center justify-center rounded-full border text-[10px] leading-none ${activo ? "border-oro bg-oro text-tinta" : "border-tinta/25"}`}
                        >
                          {activo ? "✓" : ""}
                        </span>
                        {NOMBRES_PAGO[m]}
                      </button>
                    );
                  })}
                </div>
                {(negocio.pagos.includes("usd") || negocio.pagos.includes("transferencia") || negocio.pagos.includes("mercadopago")) && (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {negocio.pagos.includes("usd") && (
                      <Campo etiqueta="Cotización del dólar: cuántos pesos vale 1 US$">
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 text-sm text-tinta-2 tabular-nums">1 US$ =</span>
                          <input
                            value={cotizacionTexto}
                            inputMode="decimal"
                            enterKeyHint="next"
                            placeholder="Ej: 1250"
                            aria-invalid={!cotizacionValida}
                            onChange={(e) => {
                              const texto = e.target.value;
                              setCotizacionTexto(texto);
                              try {
                                const valor = cotizacion(texto);
                                setNegocio((n) => ({ ...n, cotizacionUsd: valor }));
                                marcar();
                              } catch {
                                /* mientras el número no sea válido, se avisa abajo y no se guarda */
                              }
                            }}
                            className={`${claseCampo} tabular-nums ${cotizacionValida ? "" : "border-carmesi"}`}
                          />
                        </div>
                        <span className={`text-xs ${cotizacionValida ? "text-tinta-3" : "text-carmesi"}`}>
                          {!cotizacionValida
                            ? "Escribí solo el número, por ejemplo 1250 o 1.250,50."
                            : negocio.cotizacionUsd > 0
                              ? `Con esta cotización, un pedido de ${formatearPrecio(10000, negocio)} son ${enDolares(10000, negocio)}.`
                              : "Sin cotización, el cliente ve que aceptás dólares pero no el total en US$."}
                        </span>
                      </Campo>
                    )}
                    {(negocio.pagos.includes("transferencia") || negocio.pagos.includes("mercadopago")) && (
                      <Campo etiqueta="Alias o CBU para transferencias (opcional)">
                        <input
                          value={negocio.aliasPago}
                          enterKeyHint="next"
                          placeholder="Ej: sanbenito.almacen"
                          onChange={(e) => {
                            setNegocio((n) => ({ ...n, aliasPago: e.target.value }));
                            marcar();
                          }}
                          className={claseCampo}
                        />
                      </Campo>
                    )}
                  </div>
                )}
                <label className="mt-4 flex min-h-10 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={negocio.envioDomicilio}
                    onChange={(e) => {
                      setNegocio((n) => ({ ...n, envioDomicilio: e.target.checked }));
                      marcar();
                    }}
                    className="size-4 accent-[var(--sb-principal)]"
                  />
                  Hacemos envíos a domicilio
                </label>
                <p className="text-xs text-tinta-3">
                  {negocio.envioDomicilio
                    ? "El ticket ofrece «Envío a domicilio» además de retirar en el local."
                    : "Apagado: el ticket solo ofrece retirar en el local. Prendelo cuando tengas envíos."}
                </p>
                {negocio.envioDomicilio && (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <Campo etiqueta="Envío a domicilio: cuánto cuesta">
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 text-sm text-tinta-2">$</span>
                      <input
                        value={negocio.costoEnvio ? String(negocio.costoEnvio) : ""}
                        inputMode="numeric"
                        enterKeyHint="next"
                        placeholder="Ej: 5000"
                        onChange={(e) => {
                          const valor = Number(e.target.value.replace(/\D/g, "").slice(0, 8) || 0);
                          setNegocio((n) => ({ ...n, costoEnvio: valor }));
                          marcar();
                        }}
                        className={`${claseCampo} tabular-nums`}
                      />
                    </div>
                    <span className="text-xs text-tinta-3">
                      {negocio.costoEnvio > 0
                        ? `Cuando el cliente elige envío a domicilio, el ticket suma ${formatearPrecio(negocio.costoEnvio, negocio)} al total.`
                        : "Vacío: el envío a domicilio figura sin cargo."}
                    </span>
                  </Campo>
                </div>
                )}
              </Tarjeta>
              <Tarjeta>
                <h3 className="mb-3 font-medium">Ubicación</h3>
                <ul className="flex flex-col gap-3">
                  {negocio.sucursales.map((suc: Sucursal, i: number) => (
                    <li key={i} className="grid items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
                      <Campo etiqueta="Dirección">
                        <AreaTexto
                          rows={1}
                          value={suc.direccion}
                          onChange={(e) => {
                            setNegocio((n) => ({
                              ...n,
                              sucursales: n.sucursales.map((x, j) => (j === i ? { ...x, direccion: e.target.value } : x)),
                            }));
                            marcar();
                          }}
                        />
                      </Campo>
                      <Campo etiqueta="Localidad">
                        <input
                          value={suc.nombre}
                          onChange={(e) => {
                            setNegocio((n) => ({
                              ...n,
                              sucursales: n.sucursales.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)),
                            }));
                            marcar();
                          }}
                          className={claseCampo}
                        />
                      </Campo>
                      <Boton
                        variante="peligro"
                        onClick={() => {
                          setNegocio((n) => ({ ...n, sucursales: n.sucursales.filter((_, j) => j !== i) }));
                          marcar();
                        }}
                      >
                        Quitar
                      </Boton>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <Boton
                    onClick={() => {
                      setNegocio((n) => ({ ...n, sucursales: [...n.sucursales, { nombre: "", direccion: "Dirección nueva" }] }));
                      marcar();
                    }}
                  >
                    Agregar sucursal
                  </Boton>
                  <Campo etiqueta="Provincia (para el mapa)" className="w-56">
                    <input
                      value={negocio.provincia}
                      onChange={(e) => {
                        setNegocio((n) => ({ ...n, provincia: e.target.value }));
                        marcar();
                      }}
                      className={claseCampo}
                    />
                  </Campo>
                </div>
              </Tarjeta>
              <Tarjeta className="grid gap-3 md:grid-cols-2">
                {(
                  [
                    ["horarios", "Horarios (Enter agrega un renglón)"],
                    ["eslogan", "Eslogan (Enter agrega un renglón)"],
                  ] as const
                ).map(([campo, etiqueta]) => (
                  <Campo key={campo} etiqueta={etiqueta}>
                    <AreaTexto
                      value={negocio[campo]}
                      onChange={(e) => {
                        setNegocio((n) => ({ ...n, [campo]: e.target.value }));
                        marcar();
                      }}
                    />
                  </Campo>
                ))}
              </Tarjeta>
              <Tarjeta className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    ["telefono", "Teléfono"],
                    ["whatsapp", "WhatsApp (un solo número, ej: 261 6054584)"],
                    ["instagram", "Instagram (usuario, sin @)"],
                    ["facebook", "Facebook (dirección de la página)"],
                    ["tiktok", "TikTok (usuario, sin @)"],
                    ["email", "Correo electrónico (Gmail)"],
                    ["nombre", "Nombre del negocio"],
                    ["moneda", "Moneda de los precios (ej: ARS)"],
                    ["locale", "Formato regional (ej: es-AR)"],
                  ] as [Exclude<keyof Negocio, "sucursales" | "avisos" | "horarios" | "eslogan" | "pagos" | "cotizacionUsd" | "aliasPago" | "envioDomicilio">, string][]
                ).map(([campo, etiqueta]) => (
                  <Campo key={campo} etiqueta={etiqueta}>
                    <input
                      value={negocio[campo]}
                      type={campo === "email" ? "email" : "text"}
                      inputMode={campo === "email" ? "email" : undefined}
                      autoComplete={campo === "email" ? "email" : undefined}
                      placeholder={campo === "email" ? "sanbenito@gmail.com" : undefined}
                      enterKeyHint="next"
                      onChange={(e) => {
                        setNegocio((n) => ({ ...n, [campo]: e.target.value }));
                        marcar();
                      }}
                      className={claseCampo}
                    />
                  </Campo>
                ))}
              </Tarjeta>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
