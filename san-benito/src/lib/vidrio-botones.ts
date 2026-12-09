/**
 * El reflejo de los botones de vidrio sigue al dedo o al mouse: pone --mx/--my (en px, desde la
 * esquina del botón) en el botón que está debajo del puntero. Los estilos están en globals.css
 * («Botones de vidrio»). Devuelve la función para sacarlo.
 */
const BOTON = ".tienda :is(.boton-oro, .boton-lapis, .vb)";

export function iniciarVidrioBotones(): () => void {
  const mover = (e: PointerEvent) => {
    const objetivo = e.target;
    if (!(objetivo instanceof Element)) return;
    const boton = objetivo.closest<HTMLElement>(BOTON);
    if (!boton) return;
    const r = boton.getBoundingClientRect();
    boton.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
    boton.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
  };
  window.addEventListener("pointermove", mover, { passive: true });
  window.addEventListener("pointerdown", mover, { passive: true });
  return () => {
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerdown", mover);
  };
}
