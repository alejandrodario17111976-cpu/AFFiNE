/* Cámara dentro de la página, para la compu. En el celu se usa la del teléfono (ver sacarFoto en agregar.js).
   Se prende solo cuando la persona toca el botón y se apaga al sacar la foto, volver o cerrar la ventana. */
{
const { h, ico } = U;
const LLAVE = 'placard-camara'; let flujo = null, turno = 0, reloj = 0, espera = true, cual = '';
const recuerda = v => { try { v ? sessionStorage.setItem(LLAVE, JSON.stringify({ ...v, hora: Date.now() })) : sessionStorage.removeItem(LLAVE); } catch { /* sin memoria */ } };
/* al dar permiso por primera vez, la página se recarga sola: esto dice qué se estaba por hacer */
const pendiente = () => { try { const v = JSON.parse(sessionStorage.getItem(LLAVE)); recuerda(null); return v && Date.now() - v.hora < 120000 ? v : null; } catch { return null; } };
const soltar = () => { turno++; clearTimeout(reloj); flujo?.getTracks().forEach(t => t.stop()); flujo = null; };
const apagar = () => { soltar(); recuerda(null); };
const PROBLEMA = {
  NotAllowedError: ['La cámara no tiene permiso', 'Si recién lo diste, tocá “Probar de nuevo”. Si no, tocá el ícono que está a la izquierda de la dirección de la página y permití la cámara.'],
  NotFoundError: ['No encontré ninguna cámara', 'Conectá una y probá de nuevo, o elegí una foto que ya tengas.'],
  NotReadableError: ['Otro programa está usando la cámara', 'Cerralo y probá de nuevo.'],
};

/* alSacar(archivo) recibe la foto; volver() y galeria() son las otras salidas */
const mostrar = (cont, { alSacar, volver, galeria, quien = '', apagada = false }) => {
  soltar(); let lista = false;
  const video = h('video', { autoplay: true, playsinline: true }), numero = h('b.cam-cuenta', { 'aria-hidden': 'true' }), texto = h('div.cam-texto.sobre-oscuro', { role: 'status' }), viva = h('span.cam-viva', { hidden: true }, h('i'), 'Cámara encendida'); video.muted = true;
  const visor = h('div.cam-visor', video, viva, numero, texto), rotulo = h('span', 'Sacar foto');
  const disparo = h('button.pri.grande', { id: 'cam-sacar', disabled: true, onclick: () => tocar() }, ico('camara'), rotulo), otra = h('button', { hidden: true, onclick: () => girar() }, ico('volver'), 'Cambiar de cámara');
  const tres = h('button', { 'aria-pressed': String(espera), onclick: e => { espera = !espera; e.currentTarget.setAttribute('aria-pressed', String(espera)); } }, ico('listo'), 'Esperar 3 segundos');
  const decir = (t, d, ...b) => texto.replaceChildren(...[t && h('b', t), d && h('p', d), b.length ? h('div.fila', b) : null].filter(Boolean));
  const falla = e => { if (e?.name !== 'NotAllowedError') recuerda(null); console.warn(e); const [t, d] = PROBLEMA[e?.name] || ['No pude abrir la cámara', 'Probá de nuevo o elegí una foto que ya tengas.']; visor.classList.remove('viva'); viva.hidden = true; disparo.disabled = true; decir(t, d, h('button', { onclick: prender }, ico('volver'), 'Probar de nuevo'), h('button', { onclick: galeria }, ico('fotos'), 'Elegir de la galería')); };
  const prender = async () => {
    soltar(); const v = turno; lista = false; disparo.disabled = true; recuerda({ quien }); decir('Abriendo la cámara…', 'Si te pide permiso, aceptalo. La primera vez la página se puede recargar sola.');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotAllowedError');
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1440 }, ...(cual ? { deviceId: { ideal: cual } } : { facingMode: { ideal: 'environment' } }) } });
      if (v !== turno || !cont.contains(visor)) return s.getTracks().forEach(t => t.stop());
      flujo = s; recuerda(null); video.srcObject = s; const p = s.getVideoTracks()[0], c = p.getSettings?.() || {}; cual = c.deviceId || cual; p.addEventListener('ended', () => { if (v === turno) { soltar(); falla({}); } });
      await video.play().catch(() => {}); if (v !== turno) return; if (!video.videoWidth) await new Promise(ok => { video.onloadeddata = ok; }); if (v !== turno) return;
      visor.style.setProperty('--forma', video.videoWidth / video.videoHeight); visor.classList.toggle('espejo', c.facingMode !== 'environment'); visor.classList.add('viva'); viva.hidden = false; decir(); lista = true; disparo.disabled = false; disparo.focus({ preventScroll: true });
      const n = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput'); if (v === turno) { otra.hidden = n.length < 2; otra._todas = n.map(d => d.deviceId); }
    } catch (e) { if (v === turno) falla(e); }
  };
  const girar = () => { const l = otra._todas; cual = l[(l.indexOf(cual) + 1) % l.length]; prender(); };
  const contar = n => { clearTimeout(reloj); numero.textContent = n || ''; rotulo.textContent = n ? 'Cancelar' : 'Sacar foto'; if (n) { if (!U.calma()) numero.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); reloj = setTimeout(() => n > 1 ? contar(n - 1) : (contar(0), foto()), 1000); } };
  const tocar = () => { if (!lista) return; if (numero.textContent) return contar(0); espera ? contar(3) : foto(); };
  /* se guarda como la ve la cámara, sin espejar: si no, los textos de la ropa salen al revés */
  const foto = async () => {
    if (!lista || !video.videoWidth) return; lista = false; disparo.disabled = true; const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d').drawImage(video, 0, 0); const v = turno; video.pause(); visor.classList.add('flash');
    const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .93)); if (v !== turno) return; apagar(); if (!b) return falla({}); alSacar(new File([b], 'foto.jpg', { type: 'image/jpeg' }));
  };
  cont.replaceChildren(h('div.cam', visor, h('p.ayuda', 'Que la prenda entre completa, de frente y con buena luz. Le saco el fondo yo.'), h('div.cam-pie', h('button', { onclick: () => { apagar(); volver(); } }, 'Volver'), tres, otra, disparo)));
  if (apagada) decir('Listo para sacar la foto', '', h('button.pri', { onclick: prender }, ico('camara'), 'Encender la cámara')); else prender();
};
window.Camara = { mostrar, apagar, pendiente };
}
