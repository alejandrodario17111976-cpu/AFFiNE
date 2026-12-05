// Adornos de temporada renderizados en 3D con materiales físicos (PBR) y luz de estudio real (HDRI).
// Se ejecuta en un navegador sin pantalla; cada adorno sale como PNG con fondo transparente.
//
// Uso (desde san-benito/):
//   1. Bajar la luz de estudio (CC0): https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_09_1k.hdr
//      y guardarla como <carpeta>/estudio.hdr
//   2. NODE_PATH=$PWD/node_modules npx esbuild scripts/adornos-3d/adornos.ts --bundle --format=iife --outfile=<carpeta>/adornos.js
//   3. node scripts/adornos-3d/correr.mjs <carpeta>   (deja los PNG en <carpeta>/salida)
//   4. Recortar, achicar a 300 px y guardar en public/adornos/*.webp
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";

const LADO = 640;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(LADO, LADO);
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

let entorno: THREE.Texture;

function ruido(n = 256, escala = 1, semilla = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d")!;
  const img = x.createImageData(n, n);
  let s = semilla;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n * n; i++) {
    const v = 128 + (rnd() - 0.5) * 255 * escala;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Casquete dorado con su argolla (de donde cuelga el adorno). */
function casquete(radio = 0.16, y = 1.0) {
  const g = new THREE.Group();
  const oro = new THREE.MeshPhysicalMaterial({ color: "#d8b25a", metalness: 1, roughness: 0.32 });
  const tapa = new THREE.Mesh(new THREE.CylinderGeometry(radio, radio * 1.08, radio * 0.9, 32, 1), oro);
  tapa.position.y = y;
  const borde = new THREE.Mesh(new THREE.TorusGeometry(radio * 1.08, radio * 0.12, 12, 40), oro);
  borde.rotation.x = Math.PI / 2;
  borde.position.y = y - radio * 0.42;
  const argolla = new THREE.Mesh(new THREE.TorusGeometry(radio * 0.55, radio * 0.12, 12, 32), oro);
  argolla.position.y = y + radio * 0.95;
  g.add(tapa, borde, argolla);
  return g;
}

function estrella(color: string) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.42 : 1;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.16, bevelSegments: 12 });
  geo.center();
  const brillo = ruido(512, 0.35, 7);
  brillo.repeat.set(4, 4);
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.24, bumpMap: brillo, bumpScale: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.1, emissive: color, emissiveIntensity: 0.08 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, m));
  g.add(casquete(0.11, 1.08));
  g.rotation.y = -0.35;
  return g;
}

function corazon(color: string, metal = 0.55) {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(0.2, -0.75, 1.05, -0.3, 1.0, 0.25);
  s.bezierCurveTo(0.96, 0.78, 0.36, 0.95, 0, 0.55);
  s.bezierCurveTo(-0.36, 0.95, -0.96, 0.78, -1.0, 0.25);
  s.bezierCurveTo(-1.05, -0.3, -0.2, -0.75, 0, -1);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.34, bevelSize: 0.22, bevelSegments: 14, curveSegments: 48 });
  geo.center();
  const m = new THREE.MeshPhysicalMaterial({ color, metalness: metal, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, m));
  g.add(casquete(0.12, 0.66));
  g.rotation.y = -0.3;
  return g;
}

function escarapela() {
  const g = new THREE.Group();
  const cinta = (r0: number, r1: number, color: string, z: number, pliegues: number) => {
    const geo = new THREE.RingGeometry(r0, r1, 360, 6);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const r = Math.hypot(x, y);
      const a = Math.atan2(y, x);
      const t = (r - r0) / (r1 - r0);
      p.setZ(i, z + Math.sin(a * pliegues) * 0.035 * (0.3 + t) + Math.abs(Math.sin(a * pliegues)) * 0.02 - t * 0.06);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(
      geo,
      new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, sheen: 1, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.35, side: THREE.DoubleSide }),
    );
  };
  // Cintas que cuelgan, con el corte en V
  const cola = (color: string, x: number, giro: number) => {
    const s = new THREE.Shape();
    s.moveTo(-0.17, 0);
    s.lineTo(0.17, 0);
    s.lineTo(0.17, -1.15);
    s.lineTo(0, -0.98);
    s.lineTo(-0.17, -1.15);
    s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false });
    const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color("#fff"), side: THREE.DoubleSide }));
    m.position.set(x, -0.35, -0.08);
    m.rotation.z = giro;
    return m;
  };
  g.add(cola("#6fa8dc", -0.2, -0.22), cola("#f4f4f0", 0.2, 0.22));
  g.add(cinta(0.62, 1.0, "#74ACDF", 0, 46));
  g.add(cinta(0.34, 0.64, "#f6f6f2", 0.04, 38));
  g.add(cinta(0.0, 0.36, "#74ACDF", 0.08, 30));
  g.rotation.x = -0.18;
  g.rotation.y = 0.2;
  return g;
}

function textoHuevo(base: string, linea: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = base;
  x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = linea;
  x.lineWidth = 16;
  for (const y of [170, 340]) {
    x.beginPath();
    for (let i = 0; i <= 32; i++) x.lineTo(i * 32, y + (i % 2 ? -26 : 26));
    x.stroke();
  }
  x.fillStyle = "#ffffff";
  for (let i = 0; i < 18; i++) {
    x.beginPath();
    x.arc(28 + i * 57, 255, 9, 0, Math.PI * 2);
    x.fill();
  }
  x.fillStyle = linea;
  x.fillRect(0, 70, 1024, 14);
  x.fillRect(0, 430, 1024, 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function huevo(base: string, linea: string) {
  const puntos: THREE.Vector2[] = [];
  for (let i = 0; i <= 64; i++) {
    const t = i / 64;
    const y = -1 + 2 * t;
    const r = Math.sqrt(Math.max(0, 1 - y * y)) * (0.74 - 0.1 * y);
    puntos.push(new THREE.Vector2(r, y * 1.0));
  }
  const geo = new THREE.LatheGeometry(puntos, 96);
  const m = new THREE.MeshPhysicalMaterial({ map: textoHuevo(base, linea), roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, m));
  g.add(casquete(0.1, 1.04));
  g.rotation.z = 0.12;
  return g;
}

function calabaza() {
  const geo = new THREE.SphereGeometry(1, 128, 96);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const gajo = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 5)), 0.6);
    const achata = 0.78 + 0.06 * (1 - Math.abs(v.y));
    v.set(v.x * gajo, v.y * achata * (v.y > 0 ? 0.92 : 1), v.z * gajo);
    if (Math.abs(v.y) > 0.65) v.y *= 0.96;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  // Cara tallada: la luz de adentro sale por los cortes
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#000";
  x.fillRect(0, 0, 1024, 512);
  x.fillStyle = "#ffcf5a";
  const cx = 256; // frente de la calabaza en la textura (u = 0.25 mira a la cámara)
  const tri = (pts: number[]) => {
    x.beginPath();
    x.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1]);
    x.closePath();
    x.fill();
  };
  tri([cx - 95, 225, cx - 30, 225, cx - 62, 168]);
  tri([cx + 30, 225, cx + 95, 225, cx + 62, 168]);
  tri([cx - 14, 270, cx + 14, 270, cx, 245]);
  x.beginPath();
  x.moveTo(cx - 120, 300);
  x.quadraticCurveTo(cx, 380, cx + 120, 300);
  x.quadraticCurveTo(cx, 345, cx - 120, 300);
  x.fill();
  const emis = new THREE.CanvasTexture(c);
  emis.colorSpace = THREE.SRGBColorSpace;
  const piel = ruido(256, 0.5, 3);
  piel.repeat.set(4, 2);
  const m = new THREE.MeshPhysicalMaterial({ color: "#d9620c", roughness: 0.55, bumpMap: piel, bumpScale: 0.4, clearcoat: 0.1, envMapIntensity: 0.6, emissive: "#ffffff", emissiveMap: emis, emissiveIntensity: 2.2 });
  const cuerpo = new THREE.Mesh(geo, m);
  const tallo = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.6, 0), new THREE.Vector3(0.04, 0.82, 0), new THREE.Vector3(0.16, 0.98, 0.02)]), 20, 0.075, 12),
    new THREE.MeshPhysicalMaterial({ color: "#5b6b2a", roughness: 0.8, bumpMap: piel, bumpScale: 0.8 }),
  );
  const g = new THREE.Group();
  g.add(cuerpo, tallo);
  g.rotation.y = 0;
  return g;
}

function globo(color: string) {
  const puntos: THREE.Vector2[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80; // 0 abajo, 1 arriba
    const a = -Math.PI / 2 + t * Math.PI;
    let r = Math.cos(a) * (0.82 + 0.12 * t);
    const y = Math.sin(a) * 1.08 + 0.05;
    if (t < 0.12) r = Math.max(r, 0.04 + (0.12 - t) * 0.2 * 0); // punta hacia el nudo
    puntos.push(new THREE.Vector2(Math.max(0.0, r), y));
  }
  const geo = new THREE.LatheGeometry(puntos, 96);
  const latex = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.12, envMapIntensity: 0.45, specularIntensity: 0.6 });
  const nudo = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.04, 12, 24), latex);
  nudo.position.y = -1.08;
  nudo.rotation.x = Math.PI / 2;
  const punta = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 24), latex);
  punta.position.y = -1.0;
  punta.rotation.x = Math.PI;
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, latex), nudo, punta);
  g.rotation.z = -0.08;
  return g;
}

function sol() {
  const oro = new THREE.MeshPhysicalMaterial({ color: "#e8a92a", metalness: 1, roughness: 0.28, clearcoat: 0.4 });
  const oroCara = new THREE.MeshPhysicalMaterial({ color: "#c98a17", metalness: 1, roughness: 0.38 });
  const g = new THREE.Group();
  const s = new THREE.Shape();
  const N = 32;
  for (let i = 0; i <= N * 8; i++) {
    const a = (i / (N * 8)) * Math.PI * 2;
    const k = Math.floor((i / (N * 8)) * N);
    const f = ((i / (N * 8)) * N) % 1;
    const recto = k % 2 === 0;
    const largo = recto ? 0.98 : 0.86;
    const r = 0.5 + (largo - 0.5) * (1 - Math.abs(f - 0.5) * 2) + (recto ? 0 : Math.sin(f * Math.PI * 4) * 0.035);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  const rayos = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 6 });
  rayos.center();
  g.add(new THREE.Mesh(rayos, oro));
  const cara = new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), oro);
  cara.rotation.x = Math.PI / 2;
  cara.scale.set(1, 0.35, 1);
  cara.position.z = 0.04;
  g.add(cara);
  // Rasgos del Sol de Mayo
  const rasgo = (puntos: [number, number][], grosor = 0.022) => {
    const curva = new THREE.CatmullRomCurve3(puntos.map(([x, y]) => new THREE.Vector3(x, y, 0.2 - (x * x + y * y) * 0.35)));
    return new THREE.Mesh(new THREE.TubeGeometry(curva, 24, grosor, 8), oroCara);
  };
  g.add(rasgo([[-0.27, 0.12], [-0.18, 0.17], [-0.08, 0.12]]), rasgo([[0.08, 0.12], [0.18, 0.17], [0.27, 0.12]]));
  g.add(rasgo([[-0.24, 0.05], [-0.17, 0.08], [-0.1, 0.05]], 0.03), rasgo([[0.1, 0.05], [0.17, 0.08], [0.24, 0.05]], 0.03));
  g.add(rasgo([[0, 0.08], [0.02, -0.04], [-0.03, -0.08]]));
  g.add(rasgo([[-0.14, -0.18], [0, -0.23], [0.14, -0.18]], 0.026));
  g.add(casquete(0.08, 1.0));
  g.rotation.y = -0.25;
  return g;
}

function racimo(color: string) {
  const g = new THREE.Group();
  const uva = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.25, sheen: 0.8, sheenColor: new THREE.Color("#c9bcd8"), sheenRoughness: 0.7 });
  const esfera = new THREE.SphereGeometry(0.215, 40, 28);
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const filas = [6, 6, 5, 5, 4, 3, 2, 1];
  filas.forEach((n, f) => {
    const y = 0.55 - f * 0.25;
    const radio = 0.1 + n * 0.075;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + f * 0.6;
      const m = new THREE.Mesh(esfera, uva);
      m.position.set(Math.cos(a) * radio + (rnd() - 0.5) * 0.05, y + (rnd() - 0.5) * 0.06, Math.sin(a) * radio * 0.8 + 0.05);
      m.scale.setScalar(0.9 + rnd() * 0.2);
      g.add(m);
    }
  });
  const tallo = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.62, 0), new THREE.Vector3(0.03, 0.85, 0), new THREE.Vector3(-0.05, 1.05, 0)]), 16, 0.035, 8),
    new THREE.MeshPhysicalMaterial({ color: "#6b4a2a", roughness: 0.8 }),
  );
  g.add(tallo);
  // Hoja de parra (cinco lóbulos)
  const h = new THREE.Shape();
  const lob = 5;
  for (let i = 0; i <= 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    const r = 0.55 * (0.72 + 0.28 * Math.abs(Math.cos((a * lob) / 2))) * (1 - 0.25 * Math.max(0, Math.sin(a)) ** 6);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i) h.lineTo(x, y);
    else h.moveTo(x, y);
  }
  const hojaGeo = new THREE.ShapeGeometry(h, 64);
  const ph = hojaGeo.attributes.position;
  for (let i = 0; i < ph.count; i++) ph.setZ(i, -(ph.getX(i) ** 2 + ph.getY(i) ** 2) * 0.35);
  hojaGeo.computeVertexNormals();
  const venas = ruido(128, 0.6, 5);
  const hoja = new THREE.Mesh(hojaGeo, new THREE.MeshPhysicalMaterial({ color: "#5f8a2e", roughness: 0.55, bumpMap: venas, bumpScale: 0.5, side: THREE.DoubleSide, sheen: 0.3 }));
  hoja.position.set(0.42, 0.92, -0.12);
  hoja.rotation.set(-0.5, 0.4, -0.7);
  g.add(hoja);
  g.rotation.y = 0.2;
  return g;
}

function mate() {
  const g = new THREE.Group();
  const perfil: THREE.Vector2[] = [];
  for (let i = 0; i <= 90; i++) {
    const t = i / 90; // 0 abajo, 1 boca
    const y = -0.95 + t * 1.6;
    // panza redonda abajo y cuello que se angosta hacia la boca, como una calabaza de mate
    const panza = Math.sqrt(Math.max(0, 1 - ((t - 0.4) / 0.42) ** 2)) * 0.74;
    const cuello = 0.4 + (1 - t) * 0.1;
    const mezcla = Math.min(1, Math.max(0, (t - 0.62) / 0.2));
    const r = Math.max(t < 0.02 ? 0 : 0.06, panza * (1 - mezcla) + cuello * mezcla);
    perfil.push(new THREE.Vector2(r, y));
  }
  const cuero = ruido(256, 0.9, 9);
  cuero.repeat.set(3, 3);
  const calabaza = new THREE.Mesh(
    new THREE.LatheGeometry(perfil, 96),
    new THREE.MeshPhysicalMaterial({ color: "#6b3f1f", roughness: 0.62, bumpMap: cuero, bumpScale: 0.9, clearcoat: 0.25 }),
  );
  const plata = new THREE.MeshPhysicalMaterial({ color: "#d9dde2", metalness: 1, roughness: 0.22 });
  const virola = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.14, 64, 1, true), plata);
  virola.position.y = 0.64;
  const labio = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.025, 12, 64), plata);
  labio.rotation.x = Math.PI / 2;
  labio.position.y = 0.71;
  const yerba = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: "#6f8f2c", roughness: 0.95, bumpMap: ruido(128, 1, 4), bumpScale: 2 }),
  );
  yerba.scale.set(1, 0.32, 1);
  yerba.position.y = 0.62;
  const bombilla = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([new THREE.Vector3(0.05, 0.3, 0), new THREE.Vector3(0.18, 0.9, 0.02), new THREE.Vector3(0.3, 1.25, 0.03), new THREE.Vector3(0.36, 1.32, 0.03), new THREE.Vector3(0.44, 1.3, 0.03)]),
      48,
      0.035,
      12,
    ),
    plata,
  );
  g.add(calabaza, virola, labio, yerba, bombilla);
  g.rotation.y = 0.3;
  g.position.y = -0.15;
  return g;
}

async function preparar() {
  const hdr = await new HDRLoader().loadAsync("/estudio.hdr");
  const pmrem = new THREE.PMREMGenerator(renderer);
  entorno = pmrem.fromEquirectangular(hdr).texture;
}

export async function renderizar(nombre: string, args: unknown[]): Promise<string> {
  if (!entorno) await preparar();
  const escena = new THREE.Scene();
  escena.environment = entorno;
  escena.environmentIntensity = 1.0;
  const luz = new THREE.DirectionalLight("#fff6e8", 1.6);
  luz.position.set(-2, 3, 4);
  escena.add(luz, new THREE.AmbientLight("#ffffff", 0.15));
  const fabricas: Record<string, (...a: never[]) => THREE.Object3D> = { estrella, corazon, escarapela, huevo, calabaza, globo, sol, racimo, mate };
  const obj = (fabricas[nombre] as (...a: unknown[]) => THREE.Object3D)(...args);
  escena.add(obj);
  // Encuadre: la cámara se ajusta a la caja del objeto
  const caja = new THREE.Box3().setFromObject(obj);
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  const d = (Math.max(tam.x, tam.y) / 2 / Math.tan(THREE.MathUtils.degToRad(12))) * 1.12;
  cam.position.set(centro.x, centro.y + 0.15, centro.z + d);
  cam.lookAt(centro);
  renderer.setClearColor(0x000000, 0);
  renderer.render(escena, cam);
  return renderer.domElement.toDataURL("image/png");
}

(window as unknown as { renderizar: typeof renderizar }).renderizar = renderizar;
