/**
 * Botones de vidrio (estilos en globals.css, «Botones de vidrio»):
 * - El reflejo y el brillo del borde siguen al dedo o al mouse: pone --mx/--my (en px, desde la
 *   esquina del botón) en el botón que está debajo del puntero.
 * - Imán suave (magnetic cursor): con mouse, el botón se corre apenas hacia el cursor (como mucho
 *   6 px de costado y 4 px para arriba o abajo) y vuelve solo al salir. Usa la propiedad
 *   `translate`, sumada a la que el botón ya tenga, así no pisa las animaciones ni el "subir" al
 *   pasar el mouse. Con "reducir movimiento" o en el celu no se mueve.
 * Devuelve la función para sacarlo.
 */
const BOTON = ".tienda :is(.boton-oro, .boton-lapis, .vb)";
// También los contadores de cantidad (un div con − y +), que reemplazan al botón al agregar
const IMAN = ".tienda :is(button, a, div):is(.boton-oro, .boton-lapis, .vb):not(:disabled)";
const FUERZA_X = 0.22;
const FUERZA_Y = 0.3;
const MAX_X = 6;
const MAX_Y = 4;

const limitar = (v: number, max: number) => Math.max(-max, Math.min(max, v));

export function iniciarVidrioBotones(): () => void {
  const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** El botón que está atrayendo ahora, con su translate de antes y su corrimiento actual. */
  let iman: { el: HTMLElement; base: [string, string]; dx: number; dy: number } | null = null;

  const soltar = () => {
    if (!iman) return;
    iman.el.style.removeProperty("translate");
    iman = null;
  };

  // El translate propio de cada botón (por ejemplo, las flechas centradas con -translate-y-1/2).
  // Se lee la primera vez, antes de que el imán lo toque, y se guarda: después la propiedad puede
  // estar en plena transición de vuelta y no serviría.
  const bases = new WeakMap<HTMLElement, [string, string]>();
  const baseDe = (el: HTMLElement): [string, string] => {
    let b = bases.get(el);
    if (!b) {
      const t = getComputedStyle(el).translate;
      const [x = "0px", y = "0px"] = !t || t === "none" ? [] : t.split(" ");
      b = [x, y];
      bases.set(el, b);
    }
    return b;
  };

  const mover = (e: PointerEvent) => {
    const objetivo = e.target;
    if (!(objetivo instanceof Element)) return;
    const boton = objetivo.closest<HTMLElement>(BOTON);
    if (boton) {
      const r = boton.getBoundingClientRect();
      boton.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
      boton.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
    }

    if (e.pointerType !== "mouse" || !conMouse.matches || quieto.matches) return soltar();
    const el = objetivo.closest<HTMLElement>(IMAN);
    if (!el) return soltar();
    if (iman?.el !== el) {
      soltar();
      iman = { el, base: baseDe(el), dx: 0, dy: 0 };
    }
    // El centro sin el corrimiento del imán, para que no se persiga a sí mismo
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - iman.dx;
    const cy = r.top + r.height / 2 - iman.dy;
    iman.dx = limitar((e.clientX - cx) * FUERZA_X, MAX_X);
    iman.dy = limitar((e.clientY - cy) * FUERZA_Y, MAX_Y);
    const [bx, by] = iman.base;
    el.style.translate = `calc(${bx} + ${iman.dx.toFixed(1)}px) calc(${by} + ${iman.dy.toFixed(1)}px)`;
  };

  const salir = (e: PointerEvent) => {
    if (!e.relatedTarget) soltar();
  };

  window.addEventListener("pointermove", mover, { passive: true });
  window.addEventListener("pointerdown", mover, { passive: true });
  document.addEventListener("pointerout", salir, { passive: true });
  window.addEventListener("scroll", soltar, { passive: true });
  window.addEventListener("blur", soltar);
  return () => {
    soltar();
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerdown", mover);
    document.removeEventListener("pointerout", salir);
    window.removeEventListener("scroll", soltar);
    window.removeEventListener("blur", soltar);
  };
}
