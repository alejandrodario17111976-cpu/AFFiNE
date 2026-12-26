import type { Tienda } from "./tipos";

export declare const MAX_TITULO_COMPARTIR: number;
export declare const MAX_TEXTO_COMPARTIR: number;
export declare function compartirAutomatico(tienda: Pick<Tienda, "negocio">): { titulo: string; descripcion: string };
export declare function textosParaCompartir(tienda: Pick<Tienda, "negocio" | "textos">): { titulo: string; descripcion: string };
