/**
 * Las secciones (Almacén, Bebidas…) llevan las clases "rueda" y "con-borde": con el teclado, el
 * elemento enfocado se marca con una línea que recorre su contorno (border draw). Al pasar el mouse
 * o al tocar solo cambia el color (el texto ya no rueda). Los estilos están en globals.css.
 */

/** El nombre de la sección, quieto. */
export function TextoRueda({ children, className = "" }: { children: string; className?: string }) {
  return <span className={className || undefined}>{children}</span>;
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
