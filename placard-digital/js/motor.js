/* Corre los modelos del recorte. El mismo archivo sirve en un hilo aparte (así la página no se traba) o adentro de la página. */
(() => {
const hilo = typeof importScripts === 'function', base = new URL(hilo ? '../modelo/' : 'modelo/', hilo ? location.href : document.baseURI).href;
const MODELOS = { borde: ['u2netp.onnx', 4574861], ropa: ['ropa.onnx', 4384537] }, ses = {}, bajado = {}; let motor = null, avance = null;
const guion = src => hilo ? new Promise(ok => { importScripts(src); ok(); }) : new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('guion')); document.head.append(s); });
const arrancar = () => motor ||= guion(base + 'ort.wasm.min.js').then(() => { ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false; ort.env.wasm.wasmPaths = base; }).catch(e => { motor = null; throw e; });
const sesion = k => ses[k] ||= (async () => {
  await arrancar(); const r = await fetch(base + MODELOS[k][0]); if (!r.ok) throw new Error('modelo ' + k);
  const lec = r.body.getReader(), partes = [], pesan = MODELOS.borde[1] + MODELOS.ropa[1]; let n = 0;
  for (;;) { const { done, value } = await lec.read(); if (done) break; partes.push(value); bajado[k] = n += value.length; avance?.(Math.min(1, ((bajado.borde || 0) + (bajado.ropa || 0)) / pesan)); }
  const b = new Uint8Array(n); let o = 0; for (const p of partes) { b.set(p, o); o += p.length; }
  return ort.InferenceSession.create(b.buffer, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
})().catch(e => { delete ses[k]; throw e; });
const correr = async (k, t, L) => { const s = await sesion(k); return Float32Array.from((await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', t, [1, 3, L, L]) }))[s.outputNames[0]].data); };
self.Motor = { sesion, correr, set alAvanzar(f) { avance = f; } };
if (!hilo) return;
avance = x => postMessage({ avance: x });
let cola = Promise.resolve(); /* de a uno: el motor no atiende dos pedidos juntos */
onmessage = ({ data: { id, k, t, L } }) => { if (!t) return void sesion(k).catch(() => {}); cola = cola.then(() => correr(k, t, L)).then(y => postMessage({ id, y }, [y.buffer]), e => postMessage({ id, error: String(e?.message || e) })); };
})();
