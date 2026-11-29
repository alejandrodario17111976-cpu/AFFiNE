/**
 * Fechas especiales de Argentina y del mundo. Cada una cambia la decoración de toda la página:
 * partículas que caen o suben, guirnalda en el encabezado, adornos colgando en la portada,
 * saludo, filete de las tarjetas, adorno del mostrador 3D y colores de la escena.
 *
 * Las fechas móviles (Carnaval, Pascuas, Día del Padre, de la Niñez y de la Madre) se calculan
 * para cada año. Desde AGL se puede dejar "Automática", apagar la decoración o fijar una.
 */

export const TEMPORADAS = [
  "navidad",
  "anio-nuevo",
  "reyes",
  "san-valentin",
  "carnaval",
  "mujer",
  "memoria",
  "malvinas",
  "pascuas",
  "trabajador",
  "patria-mayo",
  "bandera",
  "padre",
  "independencia",
  "amigo",
  "ninez",
  "san-martin",
  "primavera",
  "madre",
  "halloween",
  "tradicion",
] as const;
export type IdTemporada = (typeof TEMPORADAS)[number];
export type EleccionTemporada = "auto" | "ninguna" | IdTemporada;

export type Particula =
  | "nieve"
  | "fuegos"
  | "estrellas"
  | "corazones"
  | "confeti"
  | "petalos"
  | "huevos"
  | "globos"
  | "hojas"
  | "murcielagos";
export type Guirnalda = "luces" | "banderines" | "flores" | "cinta";
export type Colgante = "esferas" | "estrellas" | "corazones" | "escarapelas" | "huevos" | "calabazas" | "globos" | "soles";

export interface Temporada {
  id: IdTemporada;
  nombre: string;
  /** Línea corta que aparece en la portada, el ticket y el pie. */
  saludo: string;
  /** Colores propios de la fecha (decoraciones, filetes, partículas). */
  colores: [string, string, string];
  particulas: Particula | null;
  guirnalda: Guirnalda | null;
  colgantes: Colgante | null;
  /** Fechas de memoria: sin festejo, solo un homenaje sobrio. */
  solemne?: boolean;
}

const CELESTE = "#74ACDF";
const BLANCO = "#F7F7F2";
const SOL = "#F6B40E";

export const DATOS_TEMPORADAS: Record<IdTemporada, Omit<Temporada, "id">> = {
  navidad: {
    nombre: "Navidad",
    saludo: "Felices fiestas",
    colores: ["#B3132B", "#1F6B45", "#E9C46A"],
    particulas: "nieve",
    guirnalda: "luces",
    colgantes: "esferas",
  },
  "anio-nuevo": {
    nombre: "Año Nuevo",
    saludo: "¡Feliz año nuevo!",
    colores: ["#E9C46A", "#F4F1E8", "#8FA8D8"],
    particulas: "fuegos",
    guirnalda: "luces",
    colgantes: "estrellas",
  },
  reyes: {
    nombre: "Día de Reyes",
    saludo: "Feliz Día de Reyes",
    colores: ["#E9C46A", "#6B3FA0", "#B3132B"],
    particulas: "estrellas",
    guirnalda: "cinta",
    colgantes: "estrellas",
  },
  "san-valentin": {
    nombre: "San Valentín",
    saludo: "Feliz San Valentín",
    colores: ["#D7263D", "#F49CBB", "#FFE3EC"],
    particulas: "corazones",
    guirnalda: "flores",
    colgantes: "corazones",
  },
  carnaval: {
    nombre: "Carnaval",
    saludo: "¡Feliz carnaval!",
    colores: ["#E63946", "#2A9D8F", "#F4A261"],
    particulas: "confeti",
    guirnalda: "banderines",
    colgantes: "globos",
  },
  mujer: {
    nombre: "Día Internacional de la Mujer",
    saludo: "8M · Día Internacional de la Mujer",
    colores: ["#6A2C91", "#B57EDC", "#F1E4F8"],
    particulas: "petalos",
    guirnalda: "flores",
    colgantes: null,
  },
  memoria: {
    nombre: "Día de la Memoria",
    saludo: "24 de marzo · Memoria, Verdad y Justicia",
    colores: [BLANCO, "#C9C3B6", "#2B2B2B"],
    particulas: null,
    guirnalda: "cinta",
    colgantes: null,
    solemne: true,
  },
  malvinas: {
    nombre: "Malvinas",
    saludo: "2 de abril · Las Malvinas son argentinas",
    colores: [CELESTE, BLANCO, SOL],
    particulas: null,
    guirnalda: "cinta",
    colgantes: null,
    solemne: true,
  },
  pascuas: {
    nombre: "Pascuas",
    saludo: "Felices Pascuas",
    colores: ["#F2C14E", "#9BC1BC", "#F4D6E3"],
    particulas: "huevos",
    guirnalda: "flores",
    colgantes: "huevos",
  },
  trabajador: {
    nombre: "Día del Trabajador",
    saludo: "Feliz Día del Trabajador",
    colores: ["#C9A44C", "#7A5C2E", BLANCO],
    particulas: "hojas",
    guirnalda: "cinta",
    colgantes: null,
  },
  "patria-mayo": {
    nombre: "Revolución de Mayo",
    saludo: "25 de Mayo · ¡Viva la Patria!",
    colores: [CELESTE, BLANCO, SOL],
    particulas: "confeti",
    guirnalda: "banderines",
    colgantes: "escarapelas",
  },
  bandera: {
    nombre: "Día de la Bandera",
    saludo: "20 de junio · Día de la Bandera",
    colores: [CELESTE, BLANCO, SOL],
    particulas: "confeti",
    guirnalda: "banderines",
    colgantes: "soles",
  },
  padre: {
    nombre: "Día del Padre",
    saludo: "Feliz Día del Padre",
    colores: ["#1D3557", "#A8DADC", "#C9A44C"],
    particulas: "estrellas",
    guirnalda: "cinta",
    colgantes: "estrellas",
  },
  independencia: {
    nombre: "Día de la Independencia",
    saludo: "9 de Julio · Feliz Día de la Independencia",
    colores: [CELESTE, BLANCO, SOL],
    particulas: "confeti",
    guirnalda: "banderines",
    colgantes: "escarapelas",
  },
  amigo: {
    nombre: "Día del Amigo",
    saludo: "Feliz Día del Amigo",
    colores: ["#F4A261", "#2A9D8F", "#E9C46A"],
    particulas: "confeti",
    guirnalda: "banderines",
    colgantes: "globos",
  },
  ninez: {
    nombre: "Día de las Infancias",
    saludo: "Feliz Día de las Infancias",
    colores: ["#E63946", "#457B9D", "#FFD166"],
    particulas: "globos",
    guirnalda: "banderines",
    colgantes: "globos",
  },
  "san-martin": {
    nombre: "Paso a la Inmortalidad de San Martín",
    saludo: "17 de agosto · Homenaje al General San Martín",
    colores: [CELESTE, BLANCO, SOL],
    particulas: null,
    guirnalda: "cinta",
    colgantes: null,
    solemne: true,
  },
  primavera: {
    nombre: "Primavera y Día del Estudiante",
    saludo: "¡Feliz primavera!",
    colores: ["#F7A1C4", "#FFD166", "#8BC34A"],
    particulas: "petalos",
    guirnalda: "flores",
    colgantes: null,
  },
  madre: {
    nombre: "Día de la Madre",
    saludo: "Feliz Día de la Madre",
    colores: ["#D6336C", "#F7C6D9", "#C9A44C"],
    particulas: "petalos",
    guirnalda: "flores",
    colgantes: "corazones",
  },
  halloween: {
    nombre: "Halloween",
    saludo: "Feliz Halloween",
    colores: ["#F77F00", "#6A2C91", "#1B1B1B"],
    particulas: "murcielagos",
    guirnalda: "banderines",
    colgantes: "calabazas",
  },
  tradicion: {
    nombre: "Día de la Tradición",
    saludo: "10 de noviembre · Día de la Tradición",
    colores: ["#8C5A2B", CELESTE, BLANCO],
    particulas: "hojas",
    guirnalda: "cinta",
    colgantes: null,
  },
};

/* ---------- Fechas ---------- */

const DIA = 86400000;
const fecha = (a: number, m: number, d: number) => new Date(a, m - 1, d);
const mas = (f: Date, dias: number) => new Date(f.getTime() + dias * DIA);

/** Domingo de Pascua (algoritmo de Meeus / Jones / Butcher, calendario gregoriano). */
export function pascua(a: number) {
  const b = a % 19;
  const c = Math.floor(a / 100);
  const d = a % 100;
  const e = Math.floor(c / 4);
  const f = c % 4;
  const g = Math.floor((c + 8) / 25);
  const h = Math.floor((c - g + 1) / 3);
  const i = (19 * b + c - e - h + 15) % 30;
  const k = Math.floor(d / 4);
  const l = d % 4;
  const m = (32 + 2 * f + 2 * k - i - l) % 7;
  const n = Math.floor((b + 11 * i + 22 * m) / 451);
  const mes = Math.floor((i + m - 7 * n + 114) / 31);
  const dia = ((i + m - 7 * n + 114) % 31) + 1;
  return fecha(a, mes, dia);
}

/** Tercer domingo del mes (Día del Padre, de las Infancias y de la Madre en Argentina). */
export function tercerDomingo(a: number, mes: number) {
  const primero = fecha(a, mes, 1);
  const hasta = (7 - primero.getDay()) % 7;
  return mas(primero, hasta + 14);
}

type Rango = [Date, Date];

/** Rangos de cada fecha en un año (de mayor a menor prioridad cuando se superponen). */
function rangos(a: number): [IdTemporada, Rango][] {
  const p = pascua(a);
  const padre = tercerDomingo(a, 6);
  const ninez = tercerDomingo(a, 8);
  const madre = tercerDomingo(a, 10);
  return [
    ["memoria", [fecha(a, 3, 24), fecha(a, 3, 24)]],
    ["malvinas", [fecha(a, 4, 2), fecha(a, 4, 2)]],
    ["san-martin", [fecha(a, 8, 17), fecha(a, 8, 17)]],
    ["trabajador", [fecha(a, 5, 1), fecha(a, 5, 1)]],
    ["patria-mayo", [fecha(a, 5, 18), fecha(a, 5, 25)]],
    ["bandera", [fecha(a, 6, 17), fecha(a, 6, 20)]],
    ["independencia", [fecha(a, 7, 3), fecha(a, 7, 9)]],
    ["reyes", [fecha(a, 1, 3), fecha(a, 1, 6)]],
    ["anio-nuevo", [fecha(a, 1, 1), fecha(a, 1, 2)]],
    ["anio-nuevo", [fecha(a, 12, 27), fecha(a, 12, 31)]],
    ["navidad", [fecha(a, 11, 20), fecha(a, 12, 26)]],
    ["carnaval", [mas(p, -50), mas(p, -47)]],
    ["pascuas", [mas(p, -3), p]],
    ["san-valentin", [fecha(a, 2, 9), fecha(a, 2, 14)]],
    ["mujer", [fecha(a, 3, 6), fecha(a, 3, 8)]],
    ["padre", [mas(padre, -5), padre]],
    ["amigo", [fecha(a, 7, 17), fecha(a, 7, 20)]],
    ["ninez", [mas(ninez, -6), ninez]],
    ["primavera", [fecha(a, 9, 19), fecha(a, 9, 23)]],
    ["madre", [mas(madre, -6), madre]],
    ["halloween", [fecha(a, 10, 27), fecha(a, 10, 31)]],
    ["tradicion", [fecha(a, 11, 8), fecha(a, 11, 10)]],
  ];
}

export function temporada(id: IdTemporada): Temporada {
  return { id, ...DATOS_TEMPORADAS[id] };
}

/** La fecha especial de un día (hora local de quien mira la página), o null si es un día común. */
export function temporadaDelDia(hoy: Date): Temporada | null {
  const dia = fecha(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate());
  for (const [id, [desde, hasta]] of rangos(dia.getFullYear())) {
    if (dia >= desde && dia <= hasta) return temporada(id);
  }
  return null;
}

export function elegirTemporada(eleccion: EleccionTemporada | undefined, hoy: Date): Temporada | null {
  if (eleccion === "ninguna") return null;
  if (eleccion && eleccion !== "auto") return temporada(eleccion);
  return temporadaDelDia(hoy);
}

/** Próximas fechas especiales (para mostrar en AGL). */
export function proximasTemporadas(hoy: Date, cantidad = 4) {
  const lista: { id: IdTemporada; desde: Date }[] = [];
  const vistos = new Set<string>();
  for (const a of [hoy.getFullYear(), hoy.getFullYear() + 1]) {
    for (const [id, [desde, hasta]] of rangos(a)) {
      const clave = `${id}-${desde.getTime()}`;
      if (hasta >= mas(hoy, -1) && !vistos.has(clave)) {
        vistos.add(clave);
        lista.push({ id, desde });
      }
    }
  }
  return lista.sort((x, y) => x.desde.getTime() - y.desde.getTime()).slice(0, cantidad);
}
