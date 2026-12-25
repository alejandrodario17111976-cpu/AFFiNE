/* Corre lo pesado del recorte. El mismo archivo sirve en un hilo aparte (así la página no se traba) o adentro de la página. */
(() => {
const hilo = typeof importScripts === 'function', aca = hilo ? new URL('../', location.href).href : document.baseURI, base = new URL('modelo/', aca).href;
const MODELOS = { borde: ['u2netp.onnx', 4574861], ropa: ['ropa.onnx', 4384537], mira: ['separa-mira.onnx', 7735187], marca: ['separa-marca.onnx', 4792997] }, CUENTAN = ['ropa', 'mira', 'marca'], ses = {}, bajado = {}; let motor = null, avance = null;
const guion = src => hilo ? new Promise(ok => { importScripts(src); ok(); }) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('guion')); document.head.append(s); });
const arrancar = () => motor ||= guion(base + 'ort.wasm.min.js').then(() => { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = base; }).catch(e => { motor = null; throw e; });
const sesion = k => ses[k] ||= (async () => {
  await arrancar(); const r = await fetch(base + MODELOS[k][0]); if (!r.ok) throw new Error('modelo ' + k);
  const lec = r.body.getReader(), partes = [], pesan = CUENTAN.reduce((a, q) => a + MODELOS[q][1], 0); let n = 0;
  for (;;) { const { done, value } = await lec.read(); if (done) break; partes.push(value); bajado[k] = n += value.length; if (CUENTAN.includes(k)) avance?.(Math.min(1, CUENTAN.reduce((a, q) => a + (bajado[q] || 0), 0) / pesan)); }
  const b = new Uint8Array(n); let o = 0; for (const p of partes) { b.set(p, o); o += p.length; }
  return ort.InferenceSession.create(b.buffer, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
})().catch(e => { delete ses[k]; throw e; });
const hacer = {
  /* foto → números del modelo */
  async correr(k, t, L) { const s = await sesion(k); return Float32Array.from((await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, L, L]) }))[s.outputNames[0]].data); },
  /* foto y tandas de puntos → tres contornos posibles por tanda, con su puntaje */
  async contornos(t, L, xy, signos, por) {
    const [mira, marca] = [await sesion('mira'), await sesion('marca')], e = await mira.run({ pixel_values: new ort.Tensor('float32', t, [1, 3, L, L]) }), n = signos.length / por;
    const r = await marca.run({ input_points: new ort.Tensor('float32', xy, [1, n, por, 2]), input_labels: new ort.Tensor('int64', BigInt64Array.from(signos, BigInt), [1, n, por]), image_embeddings: e.image_embeddings, image_positional_embeddings: e.image_positional_embeddings });
    return { puntajes: Float32Array.from(r.iou_scores.data), mapas: Float32Array.from(r.pred_masks.data) };
  },
  /* contornos + decidir qué es cada uno, todo junto y lejos de la pantalla */
  async armar(t, L, xy, signos, z, rgb) { if (!self.Separa) await guion(new URL('js/separa.js', aca).href); const r = await hacer.contornos(t, L, xy, signos, 1); return Separa.armar(z, r.puntajes, r.mapas, rgb); },
  async rellenar(d, hueco, tela, w, h) { if (!self.Relleno) await guion(new URL('js/relleno.js', aca).href); return Relleno.rellenar(d, hueco, tela, w, h) ? d : null; },
};
self.Motor = { sesion, hacer, set alAvanzar(f) { avance = f; } };
if (!hilo) return;
avance = x => postMessage({ avance: x });
let cola = Promise.resolve(); /* de a uno: el motor no atiende dos pedidos juntos */
onmessage = ({ data: { id, que, con } }) => { if (que === 'preparar') return void con.reduce((p, k) => p.then(() => sesion(k)), Promise.resolve()).catch(() => {}); cola = cola.then(() => hacer[que](...con)).then(y => postMessage({ id, y }), e => postMessage({ id, error: String(e?.message || e) })); };
})();
