/*
 * Vidrio de visión — efectos que siguen al puntero (sin dependencias).
 *  - Reflejo y destellos: pone --mx / --my (en %) en cada .vv mientras el mouse pasa por encima.
 *  - Imán suave (opcional): el botón se corre hasta 4 px hacia el puntero; agregale data-iman.
 * Solo con mouse (en el celu no hay puntero que seguir) y nada si la persona pidió menos movimiento.
 * Uso: <script src="efectos.js" defer></script>  o pegarlo al final del <body>.
 */
(() => {
  const fino = matchMedia("(hover: hover) and (pointer: fine)");
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let pendiente = null;
  let ultimo = null;

  const pintar = () => {
    pendiente = null;
    if (!ultimo) return;
    const { el, x, y } = ultimo;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${((x - r.left) / r.width) * 100}%`);
    el.style.setProperty("--my", `${((y - r.top) / r.height) * 100}%`);
    if (el.hasAttribute("data-iman") && !quieto.matches) {
      const dx = (x - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (y - (r.top + r.height / 2)) / (r.height / 2);
      el.style.translate = `${(dx * 4).toFixed(2)}px ${(dy * 4).toFixed(2)}px`;
    }
  };

  document.addEventListener(
    "pointermove",
    (e) => {
      if (!fino.matches || e.pointerType !== "mouse") return;
      const el = e.target instanceof Element ? e.target.closest(".vv") : null;
      if (!el) return;
      ultimo = { el, x: e.clientX, y: e.clientY };
      if (!pendiente) pendiente = requestAnimationFrame(pintar);
    },
    { passive: true },
  );

  document.addEventListener("pointerout", (e) => {
    const el = e.target instanceof Element ? e.target.closest(".vv") : null;
    if (!el || (e.relatedTarget instanceof Node && el.contains(e.relatedTarget))) return;
    el.style.removeProperty("--mx");
    el.style.removeProperty("--my");
    el.style.translate = "";
    if (ultimo?.el === el) ultimo = null;
  });
})();
