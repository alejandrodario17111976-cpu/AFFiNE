/* Los looks: cuáles se muestran, cómo se piden a la IA y qué pasa si no hay IA. */
{
const { $, h, ico } = U;
let demo = null, porReglas = null, firmaReglas = '', corte = null;
const T = () => Prendas.TIPOS;
const sirve = l => { const ps = Datos.vestir(l).filter(p => p.estado !== 'descartada'), c = ps.map(p => T()[p.tipo].capa); return ps.length === l.prendas.length && (c.includes('entero') || (c.includes('arriba') && c.includes('abajo'))); };
const L = window.Looks = {
  op: { ocasion: 'diario', clima: 'templado', estilo: '' }, trabajando: false, nota: '',
  falta() { const c = new Set(Datos.activas().map(p => T()[p.tipo].capa)); if (c.has('entero')) return []; return [!c.has('arriba') && 'algo para arriba', !c.has('abajo') && 'algo para abajo'].filter(Boolean); },
  actuales() {
    if (Datos.modo === 'cargando') return [];
    if (Datos.ejemplo) return (demo || Estilos.LOOKS_EJEMPLO).filter(sirve);
    const g = (Datos.estado.looks || []).filter(sirve); if (g.length) return g;
    const f = Datos.activas().map(p => [p.id, p.tipo, p.color, p.estampa, p.textura, p.calce].join('/')).join(); if (f !== firmaReglas) { firmaReglas = f; porReglas = Estilos.combinar(Datos.activas(), { rechazados: Datos.estado.rechazados }); }
    return porReglas;
  },
  todos() { const v = new Set(), r = []; for (const l of [...L.actuales(), ...Datos.guardados.filter(sirve)]) { const k = Datos.claveLook(l); if (!v.has(k)) { v.add(k); r.push(l); } } return r; },
  poner(looks, extra = {}) { if (Datos.ejemplo) { demo = looks; Datos.estado = { ...Datos.estado, ...extra }; return Promise.resolve(); } return Datos.guardarEstado({ looks: looks.map(({ ocasion, ...l }) => ({ ...l, ocasion: ocasion || '' })), ...extra }); },
  cambiar(viejo, nuevo) { const l = L.actuales().map(x => x === viejo || x.id === viejo.id ? nuevo : x); L.poner(l).catch(() => U.aviso('No se pudo guardar', { mal: true, accion: 'Reintentar', al: () => L.poner(l) })); App.repintar(); },
  descartar(l) {
    const antes = L.actuales(), rech = Datos.estado.rechazados || [], i = antes.findIndex(x => x.id === l.id);
    const hacer = () => { const p = L.poner(antes.filter(x => x.id !== l.id), { rechazados: [...rech, Datos.claveLook(l)].slice(-120) }); App.repintar(); return p; };
    U.alInstante('tira:' + l.id, hacer, { suma: false, alFallar: () => App.repintar() });
    U.aviso('Look descartado. La IA no lo va a repetir', { accion: 'Deshacer', al: () => { const a = [...L.actuales()]; a.splice(i, 0, l); L.poner(a, { rechazados: rech }).catch(() => {}); App.repintar(); } });
  },
  parar() { corte?.abort(); },
  /* deja elegido un estilo (queda en el selector de Outfits) y arma los looks */
  conEstilo(id) { const s = $('#estilo'); s.value = id; s.dispatchEvent(new Event('change', { bubbles: true })); return L.pedir(); },
  /* pide outfits: primero busca en Pinterest y después combina con tu ropa */
  async pedir({ obligatorias = [], pedido = '', estilo, regla = '' } = {}) {
    if (L.trabajando) return; const ropa = Datos.activas(), f = L.falta();
    if (f.length) return U.aviso('Todavía falta ' + f.join(' y ') + ' para armar un look', { accion: 'Agregar', al: () => Agregar.abrir() });
    if (regla) { estilo = ''; pedido = `Todos los looks tienen que cumplir esta regla: “${Reglas.LISTA.find(r => r.id === regla).titulo}”.`; }
    const o = { ...L.op, ...(estilo != null ? { estilo } : {}) }, est = Estilos.estilo(o.estilo), nombreEst = est ? est.nombre + '. ' + est.formula : o.estilo;
    L.trabajando = true; L.nota = ''; corte = new AbortController(); location.hash = 'outfits'; const sg = corte.signal, corta = new Promise((_, no) => sg.addEventListener('abort', () => no({ code: 'cancelled' }))), paso = t => { $('#paso').textContent = t; }; $('#trabajando').hidden = false; $('#armar').disabled = true;
    corta.catch(() => {});
    const reglas = motivo => { const r = Estilos.combinar(ropa, { ...o, rechazados: Datos.estado.rechazados, obligatorias, regla }); L.nota = motivo; return r; };
    try {
      let looks; await IA.lista;
      if (!IA.hay) looks = reglas('En esta vista no hay IA disponible. Estos looks los armé con las reglas de calce y tela, y cuidando el color y el abrigo.');
      else {
        let refs = []; paso('Buscando outfits en Pinterest');
        try { refs = (await Promise.race([corta, IA.buscarPinterest({ estilo: est ? est.nombre + ' (' + est.busca + ')' : o.estilo, ocasion: o.ocasion, clima: o.clima, pedido, tipos: obligatorias.map(i => T()[Datos.prenda(i)?.tipo]?.nombre).filter(Boolean).join(', ') }, sg)])).referencias; } catch (e) { if (e?.code === 'cancelled' || sg.aborted || /not_granted|disabled|session|rate/.test(e?.code || '')) throw e; }
        if (sg.aborted) throw { code: 'cancelled' };
        paso(refs.length ? `Encontré ${refs.length === 1 ? 'una referencia' : refs.length + ' referencias'}. Combinando con tu ropa` : 'Combinando con tu ropa');
        looks = await Promise.race([corta, IA.armarLooks({ prendas: ropa, ...o, estilo: nombreEst, pines: Datos.pines, referencias: refs, rechazados: Datos.estado.rechazados, pedido, obligatorias }, sg)]);
        if (regla) looks = looks.filter(l => Reglas.medir(Datos.vestir(l)).cumple.some(r => r.id === regla));
        if (!looks.length) looks = reglas('La IA no encontró una combinación nueva. Estos looks salen de las reglas de calce, tela y color.');
        else L.nota = refs.length ? '' : 'Esta vez no encontré pines en la búsqueda, así que la IA combinó con su propio criterio.';
      }
      if (!looks.length) { U.aviso('Ya viste todas las combinaciones posibles. Sumá alguna prenda y probá de nuevo'); return; }
      if (est) looks = looks.map(l => ({ ...l, estilo: est.id }));
      Pasarela.alInicio(); L.poner(looks).catch(() => U.aviso('No se pudo guardar', { mal: true, accion: 'Reintentar', al: () => L.poner(looks) })); App.repintar();
      U.aviso(looks.length === 1 ? 'Listo, un look nuevo' : `Listo, ${looks.length} looks nuevos`);
    } catch (e) {
      const m = IA.error(e); if (!m || sg.aborted) U.aviso('Búsqueda detenida');
      else { const r = reglas(m + ' Mientras tanto, armé estos con reglas.').map(l => est ? { ...l, estilo: est.id } : l); if (r.length) { Pasarela.alInicio(); L.poner(r).catch(() => {}); App.repintar(); } U.aviso(m, { mal: true }); }
    } finally { L.trabajando = false; $('#trabajando').hidden = true; $('#armar').disabled = false; Pasarela.pintar(); }
  },
};
$('#parar').addEventListener('click', L.parar);
}
