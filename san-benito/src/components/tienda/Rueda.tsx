/**
 * Efectos de las secciones (Almacén, Bebidas…): el nombre que rueda al pasar el mouse (text roll)
 * y el borde que se dibuja alrededor (border draw). El elemento que los dispara lleva las clases
 * "rueda" y "con-borde"; los estilos están en globals.css.
 */

/** El texto sube y entra una copia desde abajo. La copia es solo visual. */
export function TextoRueda({ children, className = "" }: { children: string; className?: string }) {
  return (
    <span className={`texto-rueda ${className}`}>
      <span className="texto-rueda-pista">
        <span>{children}</span>
        <span aria-hidden className="texto-rueda-copia">
          {children}
        </span>
      </span>
    </span>
  );
}

/**
 * Línea que recorre el contorno del elemento (que tiene que ser relative). `radio` es el de sus
 * esquinas en px y `separacion`, cuánto se mete hacia adentro; el color sale de --borde-dibujo o,
 * si no hay, del color del texto.
 */
export function BordeDibujo({ radio = 10, separacion = 1 }: { radio?: number; separacion?: number }) {
  const estilo = separacion === 1 ? undefined : { inset: separacion, width: `calc(100% - ${separacion * 2}px)`, height: `calc(100% - ${separacion * 2}px)` };
  return (
    <svg aria-hidden focusable="false" className="borde-dibujo" style={estilo}>
      <rect x="0" y="0" width="100%" height="100%" rx={Math.max(0, radio - separacion)} pathLength={1} />
    </svg>
  );
}
