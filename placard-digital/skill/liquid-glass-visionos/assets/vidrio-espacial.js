/* Vidrio espacial: lo que necesita movimiento. Sin librerías.
   - Pestañas (.ve-pestanas): la pastilla blanca se desliza al botón elegido y avisa con el evento "ve-cambio".
   - Tarjetas (.ve-tarjeta): un destello las cruza una vez al entrar con el mouse.
   - Cursor (data-cursor="Texto"): círculo de vidrio que muestra ese texto. data-cursor-tipo="arrastra" lo hace más suave.
   - VE.rodar(elemento, texto): cambia un texto haciéndolo rodar. */
(() => {
  const calma = matchMedia('(prefers-reduced-motion: reduce)');
  const VE = window.VE = {};

  /* pestañas */
  const elegido = p => p.querySelector('[aria-pressed=true],[aria-selected=true]');
  VE.pastilla = p => {
    let i = p.querySelector('.ve-pastilla'); if (!i) { i = document.createElement('span'); i.className = 've-pastilla'; i.setAttribute('aria-hidden', 'true'); p.prepend(i); }
    const b = elegido(p); i.style.width = b ? b.offsetWidth + 'px' : '0'; if (b) i.style.transform = `translateX(${b.offsetLeft}px)`; borde(p);
  };
  /* .entera = no queda nada escondido a la derecha: el CSS puede sacar el desvanecido */
  const borde = p => p.classList.toggle('entera', p.scrollLeft + p.clientWidth >= p.scrollWidth - 4);
  document.addEventListener('scroll', e => { if (e.target.classList?.contains('ve-pestanas')) borde(e.target); }, true);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(l => l.forEach(e => VE.pastilla(e.target))) : null;
  VE.pestanas = p => { if (p.dataset.veLista) return VE.pastilla(p); p.dataset.veLista = 1; ro?.observe(p); VE.pastilla(p); document.fonts?.ready.then(() => VE.pastilla(p)); };
  VE.elegir = (p, b) => {
    const a = p.querySelector('[role=tab]') ? 'aria-selected' : 'aria-pressed';
    p.querySelectorAll('button').forEach(x => x.setAttribute(a, x === b)); VE.pastilla(p);
    p.scrollTo({ left: b.offsetLeft - (p.clientWidth - b.offsetWidth) / 2, behavior: calma.matches ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', e => {
    const b = e.target.closest?.('.ve-pestanas button'); if (!b) return; const p = b.closest('.ve-pestanas');
    VE.elegir(p, b); p.dispatchEvent(new CustomEvent('ve-cambio', { detail: { valor: b.value || b.textContent.trim() } }));
  });

  /* destello */
  document.addEventListener('pointerover', e => {
    const t = e.pointerType === 'mouse' && e.target.closest?.('.ve-tarjeta'); if (!t || t.contains(e.relatedTarget) || calma.matches) return;
    t.classList.remove('ve-pasa'); void t.offsetWidth; t.classList.add('ve-pasa');
  });

  /* texto que rueda */
  VE.rodar = (el, txt) => {
    const viejo = el.firstElementChild; if (viejo?.textContent === txt) return;
    const n = document.createElement('span'); n.textContent = txt;
    if (!viejo || calma.matches || !el.animate) { el.replaceChildren(n); return; }
    el.querySelectorAll('span:not(:first-child)').forEach(x => x.remove()); el.append(n); n.style.cssText = 'position:absolute;inset:0';
    const o = { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' };
    viejo.animate([{ transform: 'none' }, { transform: 'translateY(-110%)' }], o);
    n.animate([{ transform: 'translateY(110%)' }, { transform: 'none' }], o).finished.then(() => { if (n.isConnected) { el.replaceChildren(n); n.style.cssText = ''; n.getAnimations().forEach(a => a.cancel()); } }).catch(() => {});
  };

  /* cursor de vidrio */
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
    let c, tx = 0, ty = 0, x = 0, y = 0, vivo = 0;
    const cuadro = () => {
      const k = calma.matches ? 1 : .22; x += (tx - x) * k; y += (ty - y) * k; c.style.transform = `translate(${x}px,${y}px)`;
      vivo = c.classList.contains('ve-on') || Math.abs(tx - x) + Math.abs(ty - y) > .5 ? requestAnimationFrame(cuadro) : 0;
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const z = e.target.closest?.('[data-cursor]'), boton = e.target.closest?.('button:not([data-cursor]),a,input,select,label'), muestra = z && !(boton && z.contains(boton));
      if (!c) { if (!muestra) return; c = document.createElement('div'); c.className = 've-cursor sin-cortina'; c.setAttribute('aria-hidden', 'true'); c.innerHTML = '<i></i><b></b>'; document.body.append(c); x = e.clientX; y = e.clientY; }
      tx = e.clientX; ty = e.clientY;
      if (muestra && !c.classList.contains('ve-on')) { x = tx; y = ty; }
      c.classList.toggle('ve-on', !!muestra);
      if (muestra) { const a = z.dataset.cursorTipo === 'arrastra'; c.lastChild.textContent = z.dataset.cursor; c.classList.toggle('ve-lleno', !a); c.classList.toggle('ve-arrastra', a); }
      if (!vivo) vivo = requestAnimationFrame(cuadro);
    }, { passive: true });
    addEventListener('pointerdown', () => c?.classList.add('ve-aprieta')); addEventListener('pointerup', () => c?.classList.remove('ve-aprieta'));
    document.documentElement.addEventListener('pointerleave', () => c?.classList.remove('ve-on'));
  }

  const iniciar = () => document.querySelectorAll('.ve-pestanas').forEach(VE.pestanas);
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : iniciar();
})();
