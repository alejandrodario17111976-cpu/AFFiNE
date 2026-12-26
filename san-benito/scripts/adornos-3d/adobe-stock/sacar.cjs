const { chromium } = require('playwright');
const fs = require('fs');
const M = JSON.parse(fs.readFileSync('manifiesto.json', 'utf8'));
const AJ = JSON.parse(fs.existsSync('ajustes.json') ? fs.readFileSync('ajustes.json', 'utf8') : '{}');
const solo = process.argv[2] ? process.argv[2].split(',') : Object.keys(M);
const vueltas = Number(process.argv[3] || 0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto('http://localhost:8770/render.html');
  await p.waitForFunction(() => window.listo, null, { timeout: 60000 });
  for (const n of solo) {
    const a = AJ[n] || {};
    const t0 = Date.now();
    const info = await p.evaluate(([m, a]) => window.cargar(m, a), [M[n], a]);
    const guardar = (url, f) => fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64'));
    guardar(await p.evaluate(([g, h, d]) => window.foto(g, h, d), [a.giro ?? 0.6, a.alto ?? 0.35, a.dist ?? 1]), `fotos/${n}.png`);
    if (vueltas) {
      fs.mkdirSync(`vueltas/${n}`, { recursive: true });
      for (let i = 0; i < vueltas; i++) {
        guardar(await p.evaluate(([g, h, d]) => window.foto(g, h, d), [(a.giro ?? 0.6) + (i / vueltas) * Math.PI * 2, a.alto ?? 0.35, a.dist ?? 1]), `vueltas/${n}/${String(i).padStart(3, '0')}.png`);
      }
    }
    console.log(n, JSON.stringify(info.tam.map((x) => +x.toFixed(2))), ((Date.now() - t0) / 1000).toFixed(1) + 's');
  }
  await b.close();
})();
