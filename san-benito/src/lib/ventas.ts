import type { Pedido, Producto } from "./tipos";

/*
 * Lo más vendido primero. Dos fuentes, en este orden:
 *   1. La lista «Más vendidos» que arma el dueño en AGL (`masVendido`): lo que más sale en el local,
 *      que la página no puede saber sola.
 *   2. Las unidades pedidas por la página (`vendidos`), que AGL cuenta de los pedidos al guardar.
 * Lo que no tiene ninguna de las dos sigue en el orden en que está cargado.
 */

/** Unidades pedidas de cada producto (por su identificador) en estos pedidos. */
export function contarVendidos(pedidos: Pedido[]) {
  const cuenta = new Map<string, number>();
  for (const pedido of pedidos) {
    for (const l of pedido.lineas) {
      if (!l.id || !(l.cantidad > 0)) continue;
      cuenta.set(l.id, (cuenta.get(l.id) ?? 0) + l.cantidad);
    }
  }
  return cuenta;
}

/** Los productos con `vendidos` al día según estos pedidos (sin el dato si no se pidió nunca). */
export function conVendidos(productos: Producto[], pedidos: Pedido[]): Producto[] {
  const cuenta = contarVendidos(pedidos);
  return productos.map((p) => {
    const n = Math.round(cuenta.get(p.id) ?? 0);
    if ((p.vendidos ?? 0) === n) return p;
    const nuevo: Producto = { ...p, vendidos: n };
    if (n === 0) delete nuevo.vendidos;
    return nuevo;
  });
}

/** Compara dos productos: primero la lista del dueño, después los más pedidos. 0 si empatan. */
export function compararVentas(a: Producto, b: Producto) {
  const la = a.masVendido ?? Infinity;
  const lb = b.masVendido ?? Infinity;
  if (la !== lb) return la - lb;
  return (b.vendidos ?? 0) - (a.vendidos ?? 0);
}

/** Ordena sin perder el orden de carga entre los que empatan. */
export function ordenarPorVentas<T>(items: T[], producto: (x: T) => Producto) {
  return items
    .map((x, i) => ({ x, i }))
    .sort((a, b) => compararVentas(producto(a.x), producto(b.x)) || a.i - b.i)
    .map(({ x }) => x);
}

/** La lista «Más vendidos» del dueño, en orden. */
export function listaMasVendidos<T>(items: T[], producto: (x: T) => Producto) {
  return ordenarPorVentas(
    items.filter((x) => typeof producto(x).masVendido === "number"),
    producto,
  );
}
