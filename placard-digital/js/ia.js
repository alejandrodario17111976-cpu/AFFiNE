/* La IA (Claude) mira la ropa, busca looks de Pinterest en la web y combina solo con lo que hay en el placard. */
{
let sample = null, lim = null;
const lista = (window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null)).then(async s => { sample = s; lim = s ? await s.limits().catch(() => null) : null; return !!s; });
const T = () => Prendas.TIPOS;
const OCASION = { diario: 'todos los días', trabajo: 'trabajo o facultad', salida: 'salida de noche', deporte: 'deporte o movimiento', evento: 'evento formal' };
const CLIMA = { calor: 'calor', templado: 'templado', frio: 'frío', lluvia: 'lluvia' };
const texto = (v, n) => typeof v === 'string' ? v.trim().slice(0, n) : '';
const leer = s => { const m = String(s).match(/[[{][\s\S]*[\]}]/); return m ? JSON.parse(m[0]) : null; };
const esPinterest = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)pinterest\.[a-z.]+$/.test(x.hostname) ? x.href : ''; } catch { return ''; } };
const norma = u => u.replace(/^https:\/\/[a-z]+\.pinterest\.[a-z.]+/, '').replace(/[/?#].*?$/, m => m.split(/[?#]/)[0]).replace(/\/$/, '');

const ERRORES = {
  not_granted: 'No le diste permiso a la IA. Si cambiás de idea, recargá la página y volvé a tocar el botón.',
  sampling_disabled: 'La IA no está disponible en esta cuenta.', rate_limited: 'Llegaste al límite de uso por ahora. Probá de nuevo en un rato.',
  session_expired: 'Se venció tu sesión. Volvé a entrar a Claude y probá otra vez.', image_rejected: 'No pude leer esa imagen. Probá con otra foto en JPG o PNG.',
  images_unavailable: 'En esta vista la IA no puede mirar fotos.', refused: 'La IA no quiso trabajar con esa imagen. Probá con otra.', invalid_json: 'La respuesta llegó incompleta. Tocá otra vez para reintentar.',
};
const error = e => e?.code === 'cancelled' ? '' : ERRORES[e?.code] || 'Se cortó la conexión con la IA. Tocá otra vez para reintentar.';

/* ---------- mirar una prenda ---------- */
async function mirarPrenda(blob, signal) {
  const r = await sample.json(`Mirá la foto de una prenda, ya recortada sobre blanco, y describila para un placard digital. Escribí en español rioplatense. Nombrá solo lo que se ve: si no se lee una marca o no se nota la tela, no la inventes.
Respondé solo con este JSON:
{"nombre":"cómo la llamaría su dueño: la prenda, el color y el detalle que más se nota (cuello, capucha, largo, dibujo o marca que se lea bien). Máximo 5 palabras, primera letra en mayúscula, sin punto. Por ejemplo Buzo gris con capucha","tipo":"una de las claves de la lista","color":"#rrggbb del color principal de la tela","estampa":"" | "rayas" | "cuadros" | "grafica","textura":true | false,"calce":"ajustado" | "recto" | "ancho","abrigo":1 | 2 | 3,"aviso":""}
Claves de tipo: ${Object.entries(T()).map(([k, v]) => `${k} (${v.nombre})`).join(', ')}.
abrigo: 1 fresca, 2 media, 3 abrigada.
textura: true solo si la tela tiene un relieve que se nota (tejido grueso, ochos, corderoy, piqué, matelassé). El algodón liso y el jean común son false.
calce: compará el ancho con el largo. "ajustado" va al cuerpo (una remera o chomba común también), "recto" cae derecho, "ancho" es holgado u oversize.
aviso: dejalo vacío si se ve una sola prenda. Si se ven varias prendas o algo que no es ropa, explicá en una frase corta qué conviene hacer.`, { images: [blob], signal });
  return { nombre: texto(r?.nombre, 60).replace(/[.\s]+$/, '').replace(/^./, c => c.toUpperCase()), tipo: T()[r?.tipo] ? r.tipo : '', color: /^#[0-9a-f]{6}$/i.test(r?.color) ? r.color.toLowerCase() : '', estampa: ['rayas', 'cuadros', 'grafica'].includes(r?.estampa) ? r.estampa : '', textura: r?.textura === true, calce: Reglas.CALCES[r?.calce] ? r.calce : '', abrigo: [1, 2, 3].includes(+r?.abrigo) ? +r.abrigo : 0, aviso: texto(r?.aviso, 200) };
}

/* ---------- mirar un pin ---------- */
async function mirarPin(blob, signal) {
  const r = await sample.json(`Esta imagen es una captura de un outfit que alguien guardó en Pinterest. Analizá la ropa, no a la persona. Español rioplatense.
Respondé solo con este JSON:
{"titulo":"2 a 4 palabras","formula":"qué prendas lleva, con corte y color, en una frase","clave":"qué hace que funcione, en una frase corta","paleta":["#rrggbb", "hasta 5"]}
Si no hay ropa en la imagen, respondé {"titulo":""}.`, { images: [blob], signal });
  return { titulo: texto(r?.titulo, 60), formula: texto(r?.formula, 300), clave: texto(r?.clave, 200), paleta: (Array.isArray(r?.paleta) ? r.paleta : []).filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 5) };
}

/* ---------- buscar en Pinterest ---------- */
async function buscarPinterest({ estilo, ocasion, clima, tipos, pedido }, signal) {
  if (!lim?.webSearch) return { referencias: [], sinBusqueda: true };
  const { text, sources = [] } = await sample(`Buscá en la web outfits publicados en Pinterest (agregá site:pinterest.com a las búsquedas, en inglés o español). Como mucho 3 búsquedas.
Estilo: ${estilo || 'libre'}. Ocasión: ${OCASION[ocasion] || 'cualquiera'}. Clima: ${CLIMA[clima] || 'cualquiera'}.${tipos ? ' Tipos de prenda que me interesan: ' + tipos + '.' : ''}${pedido ? ' Pedido: ' + pedido + '.' : ''}
Después respondé solo con este JSON, en español rioplatense:
{"referencias":[{"titulo":"nombre corto del look","url":"dirección exacta de la página de Pinterest que apareció en los resultados","formula":"prendas, cortes y colores en una frase","clave":"qué lo hace funcionar"}]}
Entre 3 y 6 referencias. No inventes direcciones ni looks: usá solo lo que salió en la búsqueda. Si no salió nada de Pinterest, devolvé la lista vacía.`, { webSearch: true, signal, cache: { gcTime: 36e5 } });
  const vistas = new Set(sources.map(s => norma(esPinterest(s.url))).filter(Boolean));
  let r = null; try { r = leer(text); } catch { /* sin JSON, quedan las fuentes */ }
  const referencias = (Array.isArray(r?.referencias) ? r.referencias : []).slice(0, 6).map(x => {
    const u = esPinterest(x?.url); return { titulo: texto(x?.titulo, 80), url: u && vistas.has(norma(u)) ? u : '', formula: texto(x?.formula, 300), clave: texto(x?.clave, 200) };
  }).filter(x => x.titulo && x.formula);
  return { referencias, fuentes: sources.map(s => ({ url: esPinterest(s.url), titulo: texto(s.title, 100) })).filter(s => s.url) };
}

/* ---------- armar los looks ---------- */
async function armarLooks({ prendas, ocasion, clima, estilo, pines, referencias, rechazados, pedido, obligatorias }, signal) {
  const act = prendas.slice(0, 90).map((p, i) => ({ ...p, num: i + 1 })), num = new Map(act.map(p => [p.num, p])), ids = new Map(act.map(p => [p.id, p.num]));
  let images; if (lim?.images) { try { images = []; for (let i = 0; i < act.length && images.length < Math.min(3, lim.images.maxCount); i += 30) images.push(await Figura.hoja(act.slice(i, i + 30))); } catch { images = undefined; } }
  const inspira = [...(pines || []).map(p => `Pin guardado por mí: ${p.titulo}. ${p.formula} ${p.clave}`), ...(referencias || []).map(r => `Pinterest: ${r.titulo}. ${r.formula} ${r.clave}`)];
  const r = await sample.json(`Sos estilista y armás looks solo con la ropa que ya tengo.${images?.length ? ' Las imágenes son mi placard: cada prenda tiene su número en la esquina. Fiate de lo que ves en la foto antes que del nombre.' : ''}

MI PLACARD
${act.map(p => `${p.num}. ${p.nombre} | ${T()[p.tipo].nombre} | ${T()[p.tipo].capa} | ${Estilos.nombreColor(Prendas.colorDe(p))}${p.estampa ? ' | ' + p.estampa : ''}${Reglas.paraIA.prenda(p)}`).join('\n')}

QUÉ NECESITO
Ocasión: ${OCASION[ocasion]}. Clima: ${CLIMA[clima]}. Estilo: ${estilo || 'el que mejor le quede a mi ropa'}.${pedido ? ' Además: ' + pedido + '.' : ''}

${obligatorias?.length ? 'Todos los looks tienen que incluir alguna de estas prendas, y entre todos usarlas todas: ' + obligatorias.map(i => ids.get(i)).filter(Boolean).join(', ') + '.\n' : ''}
REFERENCIAS NUMERADAS (de acá sale la idea de cada look)
${inspira.length ? inspira.map((x, i) => `[${i}] ${x}`).join('\n') : 'No hay. Usá tu criterio sobre lo que se comparte en Pinterest para este estilo.'}

${Reglas.paraIA.reglas()}

OTRAS INDICACIONES
- Hasta 6 looks bien distintos entre sí. Si hay poca ropa, menos looks pero buenos.
- Cada look lleva una prenda "arriba" y una "abajo", o una "entero". Más un "calzado" si hay. "abrigo" solo si el clima lo pide o suma al look. Hasta 2 "accesorio".
- Copiá la lógica de la referencia (proporciones, paleta, capas), no hace falta tener la misma prenda.
- No repitas la misma prenda de arriba en más de 2 looks si hay otras.
${estilo ? '- El estilo que pedí se tiene que notar en cada look. Si con mi ropa no alcanza, hacé lo más parecido y decí en "porque" qué prenda le falta.\n' : ''}${rechazados?.length ? '- Estas combinaciones ya las descarté, no las propongas: ' + rechazados.slice(-40).map(k => k.split('+').map(i => ids.get(i)).filter(Boolean).join(' con ')).filter(s => s.includes(' con ')).join('; ') + '.\n' : ''}- Escribí en español rioplatense, concreto y sin frases de vendedor.

Respondé solo con este JSON:
{"looks":[{"nombre":"2 a 4 palabras","prendas":[números],"porque":"por qué funciona: color, corte o contraste, máximo 30 palabras","consejo":"cómo llevarlo, máximo 14 palabras","referencia":número de la referencia o null}]}`, { images: images?.length ? images : undefined, signal, cache: false });
  const no = new Set(rechazados), vistos = new Set();
  const salen = (Array.isArray(r?.looks) ? r.looks : []).map(k => {
    const ps = [...new Set((Array.isArray(k?.prendas) ? k.prendas : []).map(Number))].map(x => num.get(x)).filter(Boolean), de = c => ps.filter(p => T()[p.tipo].capa === c);
    const usa = [...(de('entero').slice(0, 1)), ...(de('entero').length ? [] : [...de('arriba').slice(0, 1), ...de('abajo').slice(0, 1)]), ...de('abrigo').slice(0, 1), ...de('calzado').slice(0, 1), ...de('accesorio').slice(0, 2)].map(p => p.id);
    const completo = de('entero').length || (de('arriba').length && de('abajo').length), c = Estilos.claveCombo(usa);
    if (!completo || no.has(c) || vistos.has(c)) return null; vistos.add(c);
    const nPin = (pines || []).length, ri = Number.isInteger(k.referencia) ? k.referencia : -1, ref = ri >= nPin ? referencias?.[ri - nPin] : pines?.[ri];
    return { id: Datos.nuevoId(), nombre: texto(k.nombre, 50) || 'Look', prendas: usa, porque: texto(k.porque, 320), consejo: texto(k.consejo, 160), origen: 'ia', ocasion, ref: ref ? { titulo: ref.titulo, url: ref.url || '' } : null };
  }).filter(Boolean);
  /* la IA puede equivocarse: lo que rompe las reglas no pasa, salvo que con esta ropa no haya otra opción */
  const van = salen.filter(l => !Reglas.choca(l.prendas.map(i => act.find(p => p.id === i)))), hay = c => { const l = act.filter(p => T()[p.tipo].capa === c), o = l.filter(p => obligatorias.includes(p.id)); return o.length ? o : l; };
  return (van.length || hay('arriba').some(a => hay('abajo').some(b => !Reglas.choca([a, b]))) ? van : salen).slice(0, 6);
}
window.IA = { lista, get hay() { return !!sample; }, get ve() { return !!(sample && lim?.images); }, get busca() { return !!(sample && lim?.webSearch); }, mirarPrenda, mirarPin, buscarPinterest, armarLooks, error, OCASION, CLIMA };
}
