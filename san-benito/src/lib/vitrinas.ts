import { estaEnOferta } from "./formato";
import type { Producto } from "./tipos";

/*
 * Las dos vitrinas grandes de la tienda: la de ofertas (una oferta a la vez, en grande) y la de
 * bebidas (la curva que se desliza). Entran solas —las ofertas por tener precio de antes, precio
 * por cantidad o «Mostrar en Ofertas»; las bebidas por estar en ese pasillo— y desde AGL se
 * ordenan, se sacan o se agregan con el campo `vitrinas` de cada producto.
 */

export type TipoVitrina = "ofertas" | "bebidas";
export const TIPOS_VITRINA: TipoVitrina[] = ["ofertas", "bebidas"];

/** En la curva de bebidas, si nadie las ordenó: primero latas y botellas, al final sachets y bolsas. */
export const ORDEN_ENVASE: Record<string, number> = { lata: 0, botella: 1, frasco: 2, carton: 3, caja: 4, bolsa: 5, recorte: 6 };

/** Le corresponde la vitrina y no la sacaron desde AGL (aunque le falte la foto o el stock). */
export function esDeVitrina(tipo: TipoVitrina, p: Producto) {
  if (p.vitrinas?.[tipo] === false) return false;
  return tipo === "ofertas" ? estaEnOferta(p) : p.categoria === "bebidas";
}

/** Por qué no se ve en la vitrina aunque esté en la lista (para avisar en AGL). null: se ve. */
export function motivoOculto(tipo: TipoVitrina, p: Producto): string | null {
  if (p.visible === false) return "Está oculto en el sitio";
  if (!p.imagen) return "Le falta la foto";
  if (tipo === "ofertas" && !p.disponible) return "Está sin stock";
  if (tipo === "ofertas" && !estaEnOferta(p)) return "No tiene oferta: poné el precio de antes o un precio por cantidad";
  return null;
}

/** Orden de la vitrina: primero los que se ordenaron en AGL; después, los demás como venían. */
export function ordenarVitrina<T>(tipo: TipoVitrina, items: T[], producto: (x: T) => Producto) {
  return items
    .map((x, i) => ({ x, i, p: producto(x) }))
    .sort((a, b) => {
      const oa = typeof a.p.vitrinas?.[tipo] === "number" ? (a.p.vitrinas[tipo] as number) : Infinity;
      const ob = typeof b.p.vitrinas?.[tipo] === "number" ? (b.p.vitrinas[tipo] as number) : Infinity;
      if (oa !== ob) return oa - ob;
      if (tipo === "bebidas") {
        const ea = ORDEN_ENVASE[a.p.envase] ?? 9;
        const eb = ORDEN_ENVASE[b.p.envase] ?? 9;
        if (ea !== eb) return ea - eb;
      }
      return a.i - b.i;
    })
    .map(({ x }) => x);
}

/** Lo que muestra la vitrina en la tienda, en orden. */
export function productosDeVitrina(tipo: TipoVitrina, productos: Producto[]) {
  return ordenarVitrina(
    tipo,
    productos.filter((p) => esDeVitrina(tipo, p) && motivoOculto(tipo, p) === null),
    (p) => p,
  );
}
