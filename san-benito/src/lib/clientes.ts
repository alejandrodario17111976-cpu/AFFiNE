import type { Cliente } from "./tipos";

const NOMBRE = /^[\p{L}][\p{L}' .-]{0,39}$/u;

type Campo = keyof Cliente;
export const CAMPOS_CLIENTE: Campo[] = ["nombre", "apellido", "dni", "telefono", "domicilio", "localidad"];

/** Los datos como se guardan: sin espacios de más, el DNI solo con números. */
function limpiar(v: Partial<Cliente> | null | undefined): Cliente {
  return {
    nombre: String(v?.nombre ?? "").trim().replace(/\s+/g, " "),
    apellido: String(v?.apellido ?? "").trim().replace(/\s+/g, " "),
    dni: String(v?.dni ?? "").replace(/\D/g, ""),
    telefono: String(v?.telefono ?? "").trim(),
    domicilio: String(v?.domicilio ?? "").trim().replace(/\s+/g, " ").slice(0, 90),
    localidad: String(v?.localidad ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
  };
}

/** El problema de un campo (para mostrarlo debajo, en el momento) o "" si está bien. */
export function errorDeCampo(campo: Campo, v: Partial<Cliente> | null | undefined): string {
  const c = limpiar(v);
  switch (campo) {
    case "nombre":
      return NOMBRE.test(c.nombre) ? "" : c.nombre ? "Usá solo letras" : "Escribí tu nombre";
    case "apellido":
      return NOMBRE.test(c.apellido) ? "" : c.apellido ? "Usá solo letras" : "Escribí tu apellido";
    case "dni":
      return c.dni.length >= 7 && c.dni.length <= 8 ? "" : "El DNI tiene que tener 7 u 8 números";
    case "telefono": {
      const d = c.telefono.replace(/\D/g, "");
      return d.length >= 10 && d.length <= 13 ? "" : "Con código de área, sin 0 ni 15 (por ejemplo 263 4123456)";
    }
    case "domicilio":
      return c.domicilio.length >= 5 && /\p{L}/u.test(c.domicilio) ? "" : "Calle y número (o manzana y casa)";
    case "localidad":
      return c.localidad.length >= 3 && /\p{L}/u.test(c.localidad) ? "" : "Escribí tu localidad o barrio";
  }
}

/** Revisa los datos que carga el cliente. Devuelve el cliente limpio o el primer error para mostrar. */
export function validarCliente(v: Partial<Cliente> | null | undefined): { ok: true; cliente: Cliente } | { ok: false; error: string } {
  for (const campo of CAMPOS_CLIENTE) {
    const e = errorDeCampo(campo, v);
    if (!e) continue;
    const min = `${e.charAt(0).toLowerCase()}${e.slice(1)}`;
    if (campo === "telefono") return { ok: false, error: `Escribí el celular ${min}` };
    if (campo === "domicilio") return { ok: false, error: `Escribí tu domicilio: ${min}` };
    return { ok: false, error: e };
  }
  return { ok: true, cliente: limpiar(v) };
}

/**
 * Número para abrir WhatsApp (wa.me) a partir de un celular argentino:
 * "263 4123456", "0263 4123456" o "+54 9 263 4123456" → "5492634123456".
 */
export function whatsappDe(telefono: string) {
  let d = telefono.replace(/\D/g, "");
  if (d.startsWith("549")) return d;
  if (d.startsWith("54")) return `549${d.slice(2)}`;
  d = d.replace(/^0/, "");
  return `549${d}`;
}

/** DNI con puntos: 12345678 → 12.345.678 */
export function dniConPuntos(dni: string) {
  return dni.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
