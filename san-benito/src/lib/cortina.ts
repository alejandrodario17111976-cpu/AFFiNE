/**
 * Cortina en los textos (estilo SantaWeb, adaptado de vidrio.js de la skill santaweb-liquid-glass):
 * cada texto de la tienda se descubre de arriba hacia abajo y sube apenas (~0,8 s) cuando aparece
 * en pantalla; los de un mismo grupo salen escalonados (60 ms, hasta 6). En los botones la cortina
 * va en las letras (un span alrededor del texto), nunca en el botón, para no cortar el vidrio.
 *
 * Los títulos que ya tienen su propia entrada con GSAP (portada, títulos de sección, pasos) no se
 * tocan. Con "reducir movimiento" no hace nada. Las clases se sacan al terminar, y el span de las
 * letras de los botones también, así la página queda como estaba.
 *
 * El span de los botones envuelve un texto que maneja React: si React quiere sacar o poner algo
 * junto a ese texto mientras dura la cortina, primero se deshace el span (ver protegerReact).
 * Devuelve la función para apagarlo.
 */
const SALTAR = [
  "script", "style", "noscript", "option", "select", "textarea", "input", "svg", "canvas", "template",
  "[aria-live]", "[role=alert]", "[role=status]", "[aria-hidden=true]", "[contenteditable]",
  ".sin-cortina", ".titulo-seccion", ".portada-titulo", ".portada-saludo", ".portada-dato",
  ".portada-eslogan", ".portada-entra", ".paso-texto", ".marquesina", ".texto-rueda-copia",
].join(",");
const BOTON = "button, a.boton-oro, a.vb";
const MARCA_LETRAS = "data-cortina-letras";

function desenvolver(span: Element) {
  const padre = span.parentNode;
  if (!padre) return;
  while (span.firstChild) Node.prototype.insertBefore.call(padre, span.firstChild, span);
  quitarOriginal.call(padre, span);
}

let quitarOriginal: typeof Node.prototype.removeChild = Node.prototype.removeChild;
let protegido = false;

/** Si React toca un texto que está dentro del span de la cortina, primero se deshace el span. */
function protegerReact() {
  if (protegido) return;
  protegido = true;
  quitarOriginal = Node.prototype.removeChild;
  const insertarOriginal = Node.prototype.insertBefore;
  const envolturaDe = (nodo: Node | null, padre: Node): Element | null => {
    const p = nodo?.parentNode;
    return p && p !== padre && p instanceof Element && p.hasAttribute(MARCA_LETRAS) && p.parentNode === padre ? p : null;
  };
  Node.prototype.removeChild = function <T extends Node>(this: Node, hijo: T): T {
    const e = envolturaDe(hijo, this);
    if (e) desenvolver(e);
    return quitarOriginal.call(this, hijo) as T;
  };
  Node.prototype.insertBefore = function <T extends Node>(this: Node, nuevo: T, referencia: Node | null): T {
    const e = envolturaDe(referencia, this);
    if (e) desenvolver(e);
    return insertarOriginal.call(this, nuevo, referencia) as T;
  };
}

export function iniciarCortina(raiz: HTMLElement): () => void {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) return () => {};
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  protegerReact();

  const terminar = (el: HTMLElement) => {
    el.classList.remove("ct", "ctin", "ct-sube");
    el.style.removeProperty("--cd");
    if (el.dataset.ctib) {
      el.style.removeProperty("display");
      delete el.dataset.ctib;
    }
    if (el.hasAttribute(MARCA_LETRAS)) desenvolver(el);
  };
  const io = new IntersectionObserver(
    (entradas, obs) => {
      for (const e of entradas) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        obs.unobserve(el);
        el.classList.add("ctin");
        let listo = false;
        const fin = () => {
          if (listo) return;
          listo = true;
          terminar(el);
        };
        el.addEventListener("transitionend", (ev) => {
          if (ev.target === el && /mask-position|transform/.test(ev.propertyName)) fin();
        });
        window.setTimeout(fin, 1700);
      }
    },
    { rootMargin: "0px 0px -4% 0px" },
  );

  const textoPropio = (el: Element) =>
    Array.prototype.some.call(el.childNodes, (n: Node) => n.nodeType === 3 && Boolean(n.textContent?.trim()));

  const observar = (el: HTMLElement, demora: number) => {
    const cs = getComputedStyle(el);
    // Solo sube si nada más lo está moviendo (GSAP, motion o una clase de Tailwind) y si no está
    // dentro de una tira con scroll (ahí el corrimiento haría asomar una barra un instante)
    const enTira = el.closest('[class*="overflow-x-auto"], [class*="overflow-y-auto"], [class*="overflow-auto"]');
    if (!enTira && cs.transform === "none" && (cs.translate === "none" || cs.translate === "")) el.classList.add("ct-sube");
    el.style.setProperty("--cd", `${demora}ms`);
    el.classList.add("ct");
    io.observe(el);
  };

  const marcar = (el: HTMLElement) => {
    if (el.closest(".ct") || el.closest(SALTAR)) return;
    if (el.matches(BOTON)) {
      // En los botones, la cortina va en las letras
      for (const n of Array.from(el.childNodes)) {
        if (n.nodeType !== 3 || !n.textContent?.trim()) continue;
        const s = document.createElement("span");
        s.className = "ctw";
        s.setAttribute(MARCA_LETRAS, "");
        Node.prototype.insertBefore.call(el, s, n);
        s.appendChild(n);
        observar(s, 80);
      }
      return;
    }
    if (getComputedStyle(el).display === "inline") {
      if ((el.textContent ?? "").length > 60) return;
      el.style.display = "inline-block";
      el.dataset.ctib = "1";
    }
    const i = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    observar(el, Math.min(i, 6) * 60);
  };

  const escanear = (inicio: Element) => {
    const w = document.createTreeWalker(inicio, NodeFilter.SHOW_ELEMENT);
    let n: Node | null = w.currentNode;
    while (n) {
      if (n instanceof HTMLElement && textoPropio(n)) marcar(n);
      n = w.nextNode();
    }
  };
  escanear(raiz);

  // Al llegar al final de la página se descubre lo que quedó abajo de todo
  const alFondo = () => {
    if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 4) return;
    raiz.querySelectorAll<HTMLElement>(".ct:not(.ctin)").forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        io.unobserve(el);
        el.classList.add("ctin");
        window.setTimeout(() => terminar(el), 1700);
      }
    });
  };
  window.addEventListener("scroll", alFondo, { passive: true });

  // Lo que se agrega después (listas, resultados, el ticket) también entra con cortina; lo que se
  // va deja de observarse
  const mo = new MutationObserver((cambios) => {
    for (const c of cambios) {
      c.addedNodes.forEach((n) => {
        if (n instanceof HTMLElement && !n.closest(".ct") && raiz.contains(n)) escanear(n);
      });
      c.removedNodes.forEach((n) => {
        if (!(n instanceof HTMLElement)) return;
        if (n.classList.contains("ct")) io.unobserve(n);
        n.querySelectorAll(".ct").forEach((x) => io.unobserve(x));
      });
    }
  });
  mo.observe(raiz, { childList: true, subtree: true });

  // En el celu (sin mouse) el borde de las secciones se dibuja solo al aparecer en pantalla
  let ioBorde: IntersectionObserver | null = null;
  if (window.matchMedia("(hover: none)").matches) {
    ioBorde = new IntersectionObserver(
      (entradas, obs) => {
        for (const e of entradas) {
          if (!e.isIntersecting) continue;
          (e.target as HTMLElement).dataset.enVista = "";
          obs.unobserve(e.target);
        }
      },
      { threshold: 0.6 },
    );
    const mirarBordes = (r: ParentNode) => r.querySelectorAll(".con-borde-vista:not([data-en-vista])").forEach((el) => ioBorde?.observe(el));
    mirarBordes(raiz);
    const moBorde = new MutationObserver(() => mirarBordes(raiz));
    moBorde.observe(raiz, { childList: true, subtree: true });
    const apagarBordes = ioBorde.disconnect.bind(ioBorde);
    ioBorde.disconnect = () => {
      moBorde.disconnect();
      apagarBordes();
    };
  }

  return () => {
    io.disconnect();
    mo.disconnect();
    ioBorde?.disconnect();
    window.removeEventListener("scroll", alFondo);
    raiz.querySelectorAll<HTMLElement>(".ct").forEach(terminar);
  };
}
