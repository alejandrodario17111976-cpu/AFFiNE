/* Prendas dibujadas y maniquí.
   Todo se dibuja en el mismo lienzo de 1100 × 1956 (9:16), ya "puesto" en el cuerpo,
   así cualquier prenda cae en su lugar cuando se arma un look. */
{
const W = 1100, H = 1956;

/* Espeja medio contorno: se describe el lado izquierdo de arriba hacia abajo y se cierra solo. */
const sim = (ini, segs) => {
  const m = x => W - x;
  let d = `M${ini[0]} ${ini[1]}`;
  for (const s of segs) d += s.length === 2 ? `L${s[0]} ${s[1]}` : `C${s[0]} ${s[1]} ${s[2]} ${s[3]} ${s[4]} ${s[5]}`;
  for (let i = segs.length - 1; i >= 0; i--) {
    const s = segs[i], p = i ? segs[i - 1].slice(-2) : ini;
    d += s.length === 2 ? `L${m(p[0])} ${p[1]}` : `C${m(s[2])} ${s[3]} ${m(s[0])} ${s[1]} ${m(p[0])} ${p[1]}`;
  }
  return d + 'Z';
};
const camino = (ini, segs, cerrar = true) => `M${ini[0]} ${ini[1]}` + segs.map(s => s.length === 2 ? `L${s[0]} ${s[1]}` : `C${s.join(' ')}`).join('') + (cerrar ? 'Z' : '');
const espejo = s => `<g transform="translate(${W} 0) scale(-1 1)">${s}</g>`;
const dosLados = s => s + espejo(s);

/* ---------- color ---------- */
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mezcla = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const luz = h => { const [r, g, b] = rgb(h); return (r * .299 + g * .587 + b * .114) / 255; };
const osc = (h, t) => mezcla(h, '#0a1214', t), cla = (h, t) => mezcla(h, '#ffffff', t);

/* ---------- telas ---------- */
const TELAS = {
  algodon: () => '',
  punto: c => `<pattern id="tela" width="18" height="16" patternUnits="userSpaceOnUse"><path d="M0 2l9 8 9-8M0 10l9 8 9-8" fill="none" stroke="${osc(c, .5)}" stroke-width="2.6" opacity=".34"/><path d="M0 5l9 8 9-8" fill="none" stroke="#fff" stroke-width="1.6" opacity=".12"/></pattern>`,
  denim: c => `<pattern id="tela" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="7" height="2.6" fill="${osc(c, .6)}" opacity=".2"/><rect y="4" width="7" height="1.4" fill="#fff" opacity=".13"/></pattern>`,
  rayas: (c, d) => `<pattern id="tela" width="70" height="70" patternUnits="userSpaceOnUse"><rect width="70" height="24" fill="${d}" opacity=".92"/></pattern>`,
  cuadros: (c, d) => `<pattern id="tela" width="96" height="96" patternUnits="userSpaceOnUse"><rect width="96" height="34" fill="${d}" opacity=".42"/><rect width="34" height="96" fill="${d}" opacity=".42"/><rect y="62" width="96" height="6" fill="${luz(c) > .5 ? '#1b2b30' : '#f5f1e8'}" opacity=".5"/><rect x="62" width="6" height="96" fill="${luz(c) > .5 ? '#1b2b30' : '#f5f1e8'}" opacity=".5"/></pattern>`,
};
/* telas con relieve para lo que se marca "con textura", y raya fina vertical para pantalones y polleras */
TELAS.canale = c => `<pattern id="tela" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="5" height="16" fill="${osc(c, .7)}" opacity=".34"/><rect x="8" width="3" height="16" fill="#fff" opacity=".16"/></pattern>`;
TELAS.rayitas = (c, d) => `<pattern id="tela" width="30" height="30" patternUnits="userSpaceOnUse"><rect x="12" width="5" height="30" fill="${d}" opacity=".8"/></pattern>`;
const contraste = c => luz(c) > .62 ? '#1d3f47' : luz(c) > .32 ? '#f5f1e8' : '#d9d2c4';

/* Una pieza de tela: color, trama, volumen lateral, pliegues y borde. */
let n = 0;
const pieza = (d, c, o = {}) => {
  const id = 'p' + (n++), claro = luz(c), s = claro > .75 ? .85 : claro < .16 ? 1.25 : 1;
  const [x, w] = o.vol || [330, 440];
  const g = o.grosor || 17, trazos = (o.pliegues || []).map(p => `<path d="${p}"/>`).join('');
  const plg = trazos && `<g stroke="#04141a" stroke-width="${g}" opacity="${.2 * s}" filter="url(#b9)">${trazos}</g><g transform="translate(${o.dx ?? 13} 5)" stroke="#fff" stroke-width="${g * .7}" opacity="${claro < .16 ? .13 : claro > .75 ? .5 : .19}" filter="url(#b9)">${trazos}</g>`;
  const v = o.suave || (w < 260 ? .5 : 1);
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${x}" x2="${x + w}" y1="0" y2="60"><stop offset="0" stop-color="#03161b" stop-opacity="${.34 * v}"/><stop offset=".2" stop-color="#03161b" stop-opacity="${.07 * v}"/><stop offset=".4" stop-color="#fff" stop-opacity="${claro < .16 ? .13 : .17}"/><stop offset=".66" stop-color="#03161b" stop-opacity="${.04 * v}"/><stop offset="1" stop-color="#03161b" stop-opacity="${(claro > .75 ? .22 : .38) * v}"/></linearGradient>
  <path d="${d}" fill="${c}"/><g clip-path="url(#${id})" fill="none" stroke-linecap="round">${o.tela !== false ? '<path d="' + d + '" fill="url(#tela)"/>' : ''}${o.dentro || ''}${o.sinVol ? '' : `<path d="${d}" fill="url(#${id}g)"/>`}${plg}<path d="${d}" stroke="#03161b" stroke-width="${o.borde || 26}" opacity="${(claro > .75 ? .22 : .34) * v}" filter="url(#b9)"/><path d="${d}" stroke="#fff" stroke-width="5" opacity="${claro < .16 ? .2 : .16}" transform="translate(3 4)" filter="url(#b2)"/><path d="${d}" fill="none" filter="url(#grano)" opacity=".13"/></g>`;
};
const costura = (d, c, o = .5) => `<path d="${d}" fill="none" stroke="${osc(c, .75)}" stroke-width="3" opacity="${o}"/>`;
const pespunte = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="3" stroke-dasharray="9 6" opacity=".75"/>`;
const boton = (x, y, c) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${c}" stroke="#03161b" stroke-opacity=".45" stroke-width="2"/>`;

/* ---------- mangas y torsos ---------- */
const HOMBRO = [450, 376, 402, 388, 352, 404];
const MANGA = {
  corta: [[318, 418, 299, 452, 292, 492], [281, 540, 268, 590, 258, 640], [288, 658, 324, 666, 360, 664], [370, 632, 380, 598, 386, 562]],
  corta_amplia: [[306, 420, 280, 458, 270, 510], [254, 575, 238, 640, 226, 712], [262, 734, 312, 742, 352, 736], [360, 690, 370, 630, 374, 584]],
  larga: [[314, 418, 296, 455, 290, 505], [276, 600, 262, 700, 254, 790], [247, 870, 243, 940, 246, 1010], [270, 1022, 304, 1022, 326, 1012], [334, 900, 348, 800, 356, 706], [364, 646, 378, 604, 388, 568]],
  larga_amplia: [[300, 420, 274, 462, 266, 516], [246, 620, 232, 720, 226, 810], [220, 900, 226, 960, 238, 1010], [266, 1024, 306, 1024, 330, 1012], [344, 910, 352, 810, 356, 716], [362, 660, 372, 616, 378, 586]],
  nada: [[404, 440, 400, 510, 384, 572]],
};
const cuello = { redondo: [[520, 402, 494, 388, 484, 356]], ve: [[534, 440, 506, 396, 482, 356]], alto: [[520, 338, 500, 336, 492, 334], [488, 344, 486, 350, 484, 358]], ancho: [[506, 446, 470, 430, 452, 372]] };
const y0 = { redondo: 402, ve: 486, alto: 338, ancho: 446 };
const torso = ({ cu = 'redondo', manga = 'corta', ruedo = 1012, ancho = 386, entalle = 0 }) =>
  sim([550, y0[cu]], [...cuello[cu], cu === 'ancho' ? [440, 378, 424, 382, 412, 386] : HOMBRO, ...MANGA[manga],
    [ancho + 4 + entalle, 700, ancho + entalle, 850, ancho, ruedo - 6], [430, ruedo + 4, 490, ruedo + 6, 550, ruedo + 6]]);
const PLG_TORSO = ['M392 590C430 622 470 640 512 640', 'M706 584C668 622 640 640 604 648', 'M446 730C462 820 436 900 452 1010', 'M652 700C640 800 664 900 646 1010', 'M540 860C552 910 540 960 548 1010'];
const PLG_MANGA = ['M286 700C306 716 330 716 348 706', 'M262 800C286 822 318 818 340 800', 'M254 880C280 896 306 894 330 880', 'M814 690C794 712 770 716 752 704', 'M838 806C812 824 784 818 762 802', 'M846 884C820 898 794 894 770 880'];
const punos = (c, w = 1) => dosLados(`<path d="M${246 - (w - 1) * 10} 968C272 984 306 984 330 972L326 1014C304 1024 268 1024 246 1012Z" fill="${osc(c, .14)}"/><path d="M256 978v34M270 982v36M284 984v37M298 983v37M312 980v36" stroke="#03161b" stroke-width="3" opacity=".25"/>`);
const elastico = (c, ruedo, x = 386) => { let r = ''; for (let i = x + 10; i < W - x; i += 14) r += `M${i} ${ruedo - 40}v44`; return `<path d="M${x} ${ruedo - 46}C440 ${ruedo - 36} 660 ${ruedo - 36} ${W - x} ${ruedo - 46}L${W - x + 1} ${ruedo - 4}C660 ${ruedo + 7} 440 ${ruedo + 7} ${x - 1} ${ruedo - 4}Z" fill="${osc(c, .14)}"/><path d="${r}" stroke="#03161b" stroke-width="3" opacity=".22"/>`; };
const tirilla = (c, w = 17) => `<path d="M486 356C496 388 520 402 550 402S604 388 614 356" fill="none" stroke="${osc(c, .16)}" stroke-width="${w}"/><path d="M476 362C488 402 516 415 550 415S612 402 624 362" fill="none" stroke="#03161b" stroke-width="3" opacity=".34"/>`;
const estampa = (c, k) => { const t = contraste(c); return k % 2 ? `<g opacity=".94"><circle cx="550" cy="620" r="82" fill="${t}"/><path d="M468 640q41-46 82 0t82 0v64a82 82 0 0 1-164 0z" fill="${c}" opacity=".9"/><path d="M478 736h144" stroke="${t}" stroke-width="10"/></g>` : `<g fill="${t}" opacity=".94"><path d="M462 560h176v34H462zM462 610h118v34H462zM462 660h176v34H462z"/><circle cx="614" cy="627" r="21"/></g>`; };

/* ---------- pantalones ---------- */
const pantalon = ({ sup = 394, inf = [350, 516], ruedo = 1862, rodilla = [380, 520], cintura = 902 }) => sim([550, cintura + 4], [
  [500, cintura + 4, 450, cintura, 412, cintura], [402, 940, sup - 4, 985, sup - 6, 1040],
  [sup - 12, 1180, rodilla[0], 1300, rodilla[0] - 4, 1420], [rodilla[0] - 10, 1560, inf[0], 1720, inf[0], ruedo],
  [inf[0] + 50, ruedo + 12, inf[1] - 50, ruedo + 12, inf[1], ruedo], [inf[1] + 2, 1720, rodilla[1] + 2, 1560, rodilla[1] + 4, 1420], [rodilla[1] + 12, 1280, 542, 1160, 550, 1086]]);
const PLG_PANT = ['M404 1060C440 1100 490 1110 536 1092', 'M698 1056C660 1100 610 1112 566 1094', 'M396 1390C430 1412 470 1410 508 1396', 'M702 1376C668 1408 630 1410 594 1400', 'M440 1140C452 1240 440 1320 446 1400', 'M656 1140C644 1240 662 1320 652 1400'];
const RUEDOS = ['M372 1720C410 1744 460 1742 504 1722', 'M728 1716C690 1744 640 1744 598 1720', 'M364 1786C410 1812 462 1808 510 1786', 'M736 1784C690 1812 638 1810 592 1786', 'M430 1480C420 1580 438 1660 428 1740', 'M668 1480C680 1580 662 1660 674 1740'];
const pretina = c => `<path d="M412 900C460 908 640 908 688 900L692 944C640 954 460 954 408 944Z" fill="${osc(c, .1)}"/><path d="M408 946C460 956 640 956 692 946" fill="none" stroke="#03161b" stroke-width="3" opacity=".4"/>${boton(550, 928, '#c9b68a')}<path d="M446 902v48M500 906v48M604 906v48M656 902v48" stroke="${osc(c, .32)}" stroke-width="10" opacity=".7"/>`;
const bragueta = (c, h) => costura('M550 950V1086', c, .55) + pespunte('M572 952V1040Q572 1062 552 1072', h) + dosLados(pespunte('M426 952C430 1000 410 1030 396 1040', h));

/* ---------- abrigos abiertos ---------- */
const abrigo = ({ ruedo = 1030, manga = 'larga_amplia', borde = 494, bajo = 484, cuelloX = 492 }) => camino([cuelloX, 350], [[448, 370, 400, 384, 344, 398], ...MANGA[manga].map((s, i) => i === 0 ? [s[0] - 4, s[1] - 4, s[2] - 6, s[3], s[4] - 4, s[5]] : s),
  [380, 720, 372, 880, 368, ruedo - 4], [410, ruedo + 6, 450, ruedo + 8, bajo, ruedo + 6], [borde - 6, 860, borde - 26, 640, borde + 8, 404]]);
const PLG_ABR = ['M392 610C420 660 440 760 430 900', 'M282 640C302 664 326 664 346 650', 'M250 760C276 784 312 780 338 762', 'M240 860C268 880 304 878 330 862', 'M446 700C440 800 452 900 444 1010'];

/* ---------- calzado (lado izquierdo; el derecho es espejo) ---------- */
const zapatilla = (c, suela, alta) => {
  const up = camino([506, 1876], [[512, 1846, 512, 1820, 508, alta ? 1752 : 1796], [486, alta ? 1742 : 1788, 452, alta ? 1744 : 1790, 434, alta ? 1756 : 1800], [424, 1824, 392, 1836, 360, 1848], [336, 1856, 330, 1870, 332, 1884]]);
  return pieza(up, c, { vol: [330, 200], borde: 12, grosor: 9, suave: .45, tela: false, dentro: `<path d="M332 1884C330 1850 360 1846 388 1842C388 1866 384 1880 380 1890Z" fill="${osc(c, .13)}"/><path d="M508 1806C478 1812 470 1846 474 1890L512 1890Z" fill="${osc(c, .2)}"/><path d="M400 1880C430 1864 452 1846 470 1822" stroke="${contraste(c)}" stroke-width="11" opacity=".72"/>` })
    + `<path d="M404 1840l26 18M418 1828l26 18M430 1814l26 17${alta ? 'M434 1796l28 15M436 1778l28 14' : ''}" stroke="${luz(c) > .8 ? '#cfc7b6' : '#f7f3ea'}" stroke-width="7" stroke-linecap="round"/><path d="M326 1874C370 1886 460 1884 514 1870L516 1898C512 1908 500 1910 488 1910H350C332 1910 324 1900 326 1874Z" fill="${suela}"/><path d="M326 1892C380 1898 470 1896 516 1888" fill="none" stroke="#03161b" stroke-width="3" opacity=".25"/><path d="M348 1910H492" stroke="#03161b" stroke-width="5" opacity=".4"/>`;
};
const zapato = (c, cana, taco = 0) => pieza(camino([510, 1892], [[514, 1850, 512, 1820, 508, cana], [484, cana - 10, 446, cana - 8, 430, cana + 4], [cana < 1700 ? 434 : 424, 1800, 398, 1838, 366, 1852], [340, 1862, 330, 1876, 332, 1894]]), c, { vol: [330, 200], borde: 16, grosor: 10, tela: false, pliegues: cana < 1760 ? ['M436 1800C460 1812 486 1810 508 1798', 'M434 1760C460 1772 486 1770 508 1756'] : [] })
  + `<path d="M330 1888C380 1896 460 1894 512 1886L512 1908H${taco ? 470 : 340}${taco ? 'L464 1898H342' : ''}Q328 1908 330 1888Z" fill="${osc(c, .62)}"/>`;

/* ---------- catálogo ---------- */
const t = (nombre, capa, abrigoN, formal, caja, dib, extra = {}) => ({ nombre, capa, abrigo: abrigoN, formal, caja, dib, ...extra });
const oro = '#c8924a';
const buzoBase = (c, o, cu = 'redondo') => pieza(torso({ cu, manga: 'larga_amplia', ruedo: 1036, ancho: 374 }), c, { pliegues: [...PLG_TORSO, ...PLG_MANGA], vol: [310, 480], dentro: o.estampa ? estampa(c, 0) : '' }) + punos(c, 1.4) + elastico(c, 1036, 374);

const TIPOS = {
  remera: t('Remera', 'arriba', 1, 1, [232, 330, 636, 712], (c, o) => ({ f: pieza(torso({}), c, { pliegues: PLG_TORSO, dentro: o.estampa ? estampa(c, 1) : '' }) + tirilla(c) + costura('M388 992C440 1002 660 1002 712 992', c, .35) + dosLados(costura('M264 622C292 640 326 648 362 646', c, .35)) })),
  remera_amplia: t('Remera amplia', 'arriba', 1, 1, [200, 330, 700, 750], (c, o) => ({ f: pieza(torso({ manga: 'corta_amplia', ruedo: 1052, ancho: 368 }), c, { pliegues: [...PLG_TORSO, 'M300 640C316 660 336 664 352 660', 'M800 636C786 658 766 664 748 660'], vol: [300, 500], dentro: o.estampa ? estampa(c, 0) : '' }) + tirilla(c, 21) + costura('M370 1030C440 1042 660 1042 730 1030', c, .35) + dosLados(costura('M232 692C264 712 310 720 354 716', c, .35)) })),
  musculosa: t('Musculosa', 'arriba', 1, 1, [350, 340, 400, 700], (c, o) => ({ f: pieza(torso({ cu: 'ancho', manga: 'nada' }), c, { pliegues: PLG_TORSO, dentro: o.estampa ? estampa(c, 1) : '' }) + `<path d="M452 372C470 430 506 446 550 446S630 430 648 372" fill="none" stroke="${osc(c, .16)}" stroke-width="13"/>` })),
  camisa: t('Camisa', 'arriba', 1, 3, [214, 316, 672, 760], (c, o) => ({ f: pieza(torso({ cu: 've', manga: 'larga', ruedo: 1044, ancho: 380 }), c, { pliegues: [...PLG_TORSO, ...PLG_MANGA] }) + `<path d="M536 470V1050M566 470V1050" stroke="#03161b" stroke-width="3" opacity=".3"/>` + [520, 610, 700, 790, 880, 970].map(y => boton(551, y, cla(c, .55))).join('') + dosLados(`<path d="M484 338C470 350 462 366 458 384L512 452L550 482L534 420C516 390 498 362 484 338Z" fill="${cla(c, .1)}" stroke="#03161b" stroke-opacity=".35" stroke-width="3"/><path d="M246 960C272 974 306 974 332 962L328 1014C304 1024 268 1024 246 1012Z" fill="${cla(c, .05)}" stroke="#03161b" stroke-opacity=".3" stroke-width="3"/>`) + costura('M600 640H680V730L640 746L600 730Z', c, .3) })),
  camisa_corta: t('Camisa de manga corta', 'arriba', 1, 2, [214, 316, 672, 760], (c, o) => ({ f: pieza(torso({ cu: 've', manga: 'corta_amplia', ruedo: 1040, ancho: 374 }), c, { pliegues: PLG_TORSO, vol: [300, 500] }) + `<path d="M538 480V1046" stroke="#03161b" stroke-width="3" opacity=".35"/>` + [540, 640, 740, 840, 940].map(y => boton(553, y, cla(c, .55))).join('') + dosLados(`<path d="M484 340C464 356 450 374 440 396L500 452L550 486L536 424C518 392 500 364 484 340Z" fill="${cla(c, .1)}" stroke="#03161b" stroke-opacity=".35" stroke-width="3"/>`) })),
  chomba: t('Chomba', 'arriba', 1, 2, [232, 322, 636, 720], (c, o) => ({ f: pieza(torso({}), c, { pliegues: PLG_TORSO }) + `<path d="M530 398H570V540H530Z" fill="${osc(c, .08)}" stroke="#03161b" stroke-opacity=".3" stroke-width="3"/>` + boton(550, 440, cla(c, .5)) + boton(550, 496, cla(c, .5)) + dosLados(`<path d="M486 338C472 350 464 368 462 384L520 430L550 402C520 396 498 372 486 338Z" fill="${osc(c, .12)}" stroke="#03161b" stroke-opacity=".3" stroke-width="3"/><path d="M262 616C292 634 326 642 364 640L360 666C324 668 288 660 256 642Z" fill="${osc(c, .12)}"/>`) })),
  buzo: t('Buzo', 'arriba', 2, 1, [200, 330, 700, 740], (c, o) => ({ f: buzoBase(c, o) + tirilla(c, 24) })),
  canguro: t('Buzo con capucha', 'arriba', 2, 1, [200, 262, 700, 808], (c, o) => ({
    a: pieza(sim([550, 268], [[470, 266, 424, 300, 424, 366], [430, 410, 480, 430, 550, 430]]), osc(c, .2), { vol: [420, 260] }),
    f: buzoBase(c, o) + pieza(sim([550, 470], [[520, 452, 486, 414, 470, 330], [444, 344, 424, 366, 418, 392], [440, 452, 500, 498, 550, 512]]), osc(c, .05), { vol: [410, 280], borde: 16 }) + `<path d="M526 486C520 540 524 590 518 640M576 486C582 540 576 600 584 656" stroke="${cla(c, .45)}" stroke-width="8" fill="none" stroke-linecap="round"/>` + `<path d="M446 780H654L690 930H410Z" fill="${osc(c, .06)}" stroke="#03161b" stroke-opacity=".35" stroke-width="4"/><path d="M446 782C440 840 424 890 410 930M654 782C660 840 676 890 690 930" fill="none" stroke="#03161b" stroke-width="8" opacity=".28"/>` })),
  sweater: t('Sweater', 'arriba', 3, 2, [200, 330, 700, 740], (c, o) => ({ f: buzoBase(c, o) + tirilla(c, 28) }), { tela: 'punto' }),
  polera: t('Polera de cuello alto', 'arriba', 3, 3, [214, 290, 672, 756], (c, o) => ({ f: pieza(torso({ cu: 'alto', manga: 'larga', ruedo: 1024 }), c, { pliegues: [...PLG_TORSO, ...PLG_MANGA] }) + pieza(sim([550, 300], [[526, 300, 504, 298, 498, 296], [494, 330, 490, 350, 484, 372], [506, 384, 530, 388, 550, 388]]), osc(c, .05), { vol: [480, 140], borde: 12 }) })),
  campera: t('Campera bomber', 'abrigo', 2, 1, [196, 318, 708, 760], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1036, bajo: 486 }), c, { pliegues: PLG_ABR, vol: [220, 330] }) + `<path d="M364 988C410 998 450 1000 486 998L484 1044C450 1046 410 1044 366 1034Z" fill="${osc(c, .3)}"/><path d="M378 994v42M394 996v44M410 998v44M426 999v45M442 1000v45M458 1000v45M472 1000v45" stroke="#000" stroke-width="3" opacity=".25"/><path d="M232 972C268 988 306 986 332 976L330 1016C306 1028 266 1028 238 1014Z" fill="${osc(c, .3)}"/><path d="M494 346C478 352 470 362 466 380C480 420 492 460 498 512C504 470 504 420 512 392Z" fill="${osc(c, .3)}"/><path d="M498 512C486 660 490 860 485 1000" stroke="#d8d2c2" stroke-width="7" fill="none"/>`) + costura('M642 800L700 760', c, .6) + espejo(costura('M642 800L700 760', c, .6)) })),
  campera_jean: t('Campera de jean', 'abrigo', 2, 1, [196, 318, 708, 740], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1012, bajo: 488 }), c, { pliegues: PLG_ABR, vol: [220, 330] }) + pespunte('M352 540C400 552 450 552 482 548', oro) + pespunte('M420 552L440 960M470 552L462 960', oro) + `<path d="M400 566H470V640L435 658L400 640Z" fill="${osc(c, .07)}" stroke="${oro}" stroke-width="3" stroke-dasharray="8 5"/>` + boton(435, 584, '#d8c79a') + `<path d="M368 960C410 970 450 972 488 970L488 1018C450 1020 410 1018 368 1008Z" fill="${osc(c, .1)}"/><path d="M230 964C266 980 306 978 332 968L330 1014C306 1026 266 1026 238 1012Z" fill="${osc(c, .1)}"/>` + pespunte('M368 962C410 972 450 974 488 972', oro) + `<path d="M494 338C468 350 450 370 444 392L488 452L522 404C508 384 498 362 494 338Z" fill="${osc(c, .12)}" stroke="#03161b" stroke-opacity=".4" stroke-width="3"/>` + [600, 700, 800, 900].map(y => boton(480, y, '#d8c79a')).join('')) }), { tela: 'denim' }),
  camisaco: t('Sobrecamisa', 'abrigo', 2, 2, [196, 318, 708, 780], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1060, bajo: 482 }), c, { pliegues: PLG_ABR, vol: [220, 330] }) + `<path d="M390 590H466V676L428 692L390 676Z" fill="${osc(c, .07)}" stroke="#03161b" stroke-opacity=".35" stroke-width="3"/><path d="M494 338C468 350 450 370 444 392L488 456L522 404C508 384 498 362 494 338Z" fill="${osc(c, .06)}" stroke="#03161b" stroke-opacity=".4" stroke-width="3"/>` + [560, 670, 780, 890, 1000].map(y => boton(476, y, cla(c, .4))).join('')) })),
  blazer: t('Saco', 'abrigo', 2, 3, [196, 318, 708, 830], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1112, bajo: 496, manga: 'larga', borde: 508 }), c, { pliegues: PLG_ABR, vol: [230, 320] }) + `<path d="M490 340C466 356 452 372 446 390L412 470L456 492L440 520C462 620 488 700 508 760C510 640 506 500 520 404C506 384 496 362 490 340Z" fill="${cla(c, .06)}" stroke="#03161b" stroke-opacity=".45" stroke-width="3"/><path d="M386 900L466 892L468 924L388 932Z" fill="${osc(c, .1)}" stroke="#03161b" stroke-opacity=".35" stroke-width="3"/>`) + boton(596, 790, osc(c, .4)) + boton(598, 870, osc(c, .4)) + dosLados(boton(262, 990, osc(c, .4)) + boton(264, 966, osc(c, .4))) })),
  tapado: t('Tapado', 'abrigo', 3, 3, [196, 318, 708, 1180], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1470, bajo: 486, borde: 500 }), c, { pliegues: [...PLG_ABR, 'M430 1000C424 1160 440 1300 428 1460', 'M396 1100C392 1240 400 1340 394 1460'], vol: [220, 330] }) + `<path d="M490 338C458 356 440 376 434 398L404 500L452 520L440 552C458 650 480 720 498 780C504 650 500 500 520 404C506 384 496 362 490 338Z" fill="${cla(c, .06)}" stroke="#03161b" stroke-opacity=".45" stroke-width="3"/><path d="M384 960L460 940L466 976L390 996Z" fill="${osc(c, .1)}" stroke="#03161b" stroke-opacity=".35" stroke-width="3"/>`) + [820, 930, 1040].map(y => boton(600, y, osc(c, .45))).join('') })),
  puffer: t('Campera inflada', 'abrigo', 3, 1, [186, 296, 728, 780], (c, o) => ({ f: dosLados(pieza(abrigo({ ruedo: 1040, bajo: 488 }), c, { vol: [210, 330], borde: 34, grosor: 24, dx: 0, pliegues: ['M340 500C400 524 450 526 484 520', 'M360 610C410 630 450 632 484 628', 'M366 720C410 740 450 742 486 738', 'M368 830C410 850 450 852 486 848', 'M368 940C410 958 450 960 486 956', 'M262 580C300 604 340 604 370 594', 'M236 700C280 724 326 722 354 710', 'M222 820C264 846 316 842 346 826', 'M226 930C262 950 310 948 338 936'] }) + pieza(camino([500, 306], [[470, 312, 452, 336, 446, 392], [470, 440, 494, 470, 500, 500], [512, 460, 514, 380, 512, 330]]), c, { vol: [440, 90], borde: 14 })) })),

  jean: t('Jean', 'abajo', 2, 1, [360, 886, 380, 996], (c) => ({ f: pieza(pantalon({ inf: [388, 512], rodilla: [396, 514] }), c, { pliegues: [...PLG_PANT, ...RUEDOS.slice(0, 2)], vol: [380, 340], dentro: `<ellipse cx="452" cy="1220" rx="34" ry="190" fill="#fff" opacity=".16" filter="url(#b20)"/><ellipse cx="648" cy="1220" rx="34" ry="190" fill="#fff" opacity=".16" filter="url(#b20)"/>` }) + pretina(c) + bragueta(c, oro) + dosLados(pespunte('M390 1840C430 1850 474 1850 510 1840', oro)) }), { tela: 'denim', color: '#4f7396' }),
  jean_ancho: t('Jean ancho', 'abajo', 2, 1, [310, 886, 480, 1016], (c) => ({ f: pieza(pantalon({ sup: 390, inf: [328, 530], rodilla: [360, 528], ruedo: 1876 }), c, { pliegues: [...PLG_PANT, ...RUEDOS], vol: [340, 420], dentro: `<ellipse cx="440" cy="1240" rx="42" ry="210" fill="#fff" opacity=".18" filter="url(#b20)"/><ellipse cx="660" cy="1240" rx="42" ry="210" fill="#fff" opacity=".18" filter="url(#b20)"/>` }) + pretina(c) + bragueta(c, oro) + dosLados(pespunte('M332 1856C390 1868 474 1868 528 1856', oro)) }), { tela: 'denim', color: '#86a7c4' }),
  cargo: t('Pantalón cargo', 'abajo', 2, 1, [316, 886, 468, 1010], (c) => ({ f: pieza(pantalon({ sup: 390, inf: [350, 524], rodilla: [364, 526], ruedo: 1870 }), c, { pliegues: [...PLG_PANT, ...RUEDOS], vol: [345, 410] }) + pretina(c) + costura('M550 950V1086', c) + dosLados(`<path d="M362 1210L440 1206L444 1370L356 1376Z" fill="${osc(c, .06)}" stroke="#03161b" stroke-opacity=".4" stroke-width="4"/><path d="M358 1200L444 1194L446 1238L356 1246Z" fill="${osc(c, .13)}" stroke="#03161b" stroke-opacity=".4" stroke-width="4"/>` + costura('M426 952C430 1000 410 1030 396 1040', c)) })),
  chino: t('Pantalón chino', 'abajo', 1, 2, [360, 886, 380, 990], (c) => ({ f: pieza(pantalon({ inf: [396, 508], rodilla: [394, 516], ruedo: 1848 }), c, { pliegues: [...PLG_PANT, 'M452 1100C448 1300 452 1500 450 1840', 'M650 1100C652 1300 648 1500 650 1840'], vol: [380, 340] }) + pretina(c) + costura('M550 950V1086', c) + dosLados(costura('M438 952L402 1050', c)) })),
  vestir: t('Pantalón de vestir', 'abajo', 1, 3, [340, 886, 420, 1000], (c) => ({ f: pieza(pantalon({ sup: 392, inf: [366, 520], rodilla: [376, 522], ruedo: 1866 }), c, { pliegues: ['M404 1060C440 1090 490 1096 536 1086', 'M698 1056C660 1090 610 1096 566 1088'], vol: [355, 390] }) + pretina(c) + costura('M550 950V1086', c, .4) + `<path d="M462 960C450 1200 444 1500 443 1866M638 960C650 1200 656 1500 657 1866" fill="none" stroke="#03161b" stroke-width="5" opacity=".34"/><path d="M468 960C456 1200 450 1500 449 1866M632 960C644 1200 650 1500 651 1866" fill="none" stroke="#fff" stroke-width="4" opacity=".16"/>` })),
  jogger: t('Jogger', 'abajo', 2, 1, [352, 886, 396, 970], (c) => ({ f: pieza(pantalon({ inf: [420, 500], rodilla: [378, 520], ruedo: 1830 }), c, { pliegues: [...PLG_PANT, 'M400 1700C440 1730 470 1728 506 1706', 'M700 1700C662 1730 630 1728 594 1706'], vol: [370, 360] }) + `<path d="M412 900C460 908 640 908 688 900L692 950C640 960 460 960 408 950Z" fill="${osc(c, .12)}"/><path d="M534 940C528 1000 534 1030 526 1060M566 940C574 990 566 1030 576 1072" stroke="${cla(c, .5)}" stroke-width="7" fill="none" stroke-linecap="round"/>` + dosLados(`<path d="M418 1790C446 1798 474 1798 502 1790L500 1834C474 1842 446 1842 420 1834Z" fill="${osc(c, .16)}"/>`) })),
  short: t('Short', 'abajo', 1, 1, [330, 886, 440, 500], (c) => ({ f: pieza(sim([550, 906], [[500, 906, 450, 902, 412, 902], [402, 940, 384, 1000, 378, 1060], [368, 1160, 356, 1260, 350, 1346], [410, 1364, 470, 1366, 528, 1356], [534, 1260, 542, 1170, 550, 1100]]), c, { pliegues: ['M404 1060C440 1100 490 1110 536 1092', 'M698 1056C660 1100 610 1112 566 1094', 'M430 1150C440 1230 420 1290 430 1350', 'M670 1150C660 1230 682 1290 668 1350'], vol: [345, 410] }) + `<path d="M412 900C460 908 640 908 688 900L692 946C640 956 460 956 408 946Z" fill="${osc(c, .1)}"/><path d="M536 940C530 980 536 1000 530 1026M564 940C570 980 564 1000 572 1034" stroke="${cla(c, .5)}" stroke-width="7" fill="none" stroke-linecap="round"/>` })),
  pollera: t('Pollera', 'abajo', 1, 2, [320, 880, 460, 640], (c) => ({ f: pieza(sim([550, 896], [[500, 896, 450, 892, 414, 890], [392, 990, 360, 1240, 334, 1484], [400, 1510, 480, 1514, 550, 1514]]), c, { pliegues: ['M450 960C430 1140 410 1320 396 1496', 'M510 960C502 1140 484 1320 476 1510', 'M590 960C598 1140 610 1320 622 1510', 'M650 960C672 1140 690 1320 704 1496'], vol: [350, 400] }) + `<path d="M414 888C460 896 640 896 686 888L690 922C640 932 460 932 410 922Z" fill="${osc(c, .1)}"/>` })),
  vestido: t('Vestido', 'entero', 1, 2, [320, 340, 460, 1180], (c, o) => ({ f: pieza(sim([550, 452], [[506, 450, 470, 430, 454, 372], [440, 378, 420, 384, 404, 392], [384, 450, 390, 500, 398, 552], [410, 640, 424, 720, 422, 790], [388, 960, 344, 1240, 330, 1486], [400, 1512, 480, 1516, 550, 1516]]), c, { pliegues: ['M440 830C420 1040 400 1260 392 1490', 'M510 830C500 1040 484 1280 478 1510', 'M596 830C604 1040 616 1280 624 1510', 'M664 830C684 1040 700 1260 708 1490', 'M430 640C460 660 490 664 520 660'], vol: [345, 410] }) + costura('M424 796C470 808 630 808 676 796', c, .5) })),

  zapatillas: t('Zapatillas', 'calzado', 1, 1, [308, 1700, 484, 226], (c) => ({ f: dosLados(zapatilla(c, luz(c) > .8 ? '#e9e3d5' : '#f3eee2')) }), { color: '#f4f1ea' }),
  zapatillas_altas: t('Zapatillas altas', 'calzado', 1, 1, [308, 1690, 484, 236], (c) => ({ f: dosLados(zapatilla(c, '#f3eee2', true)) })),
  botas: t('Botas', 'calzado', 2, 2, [308, 1640, 484, 286], (c) => ({ f: dosLados(zapato(c, 1690) + `<path d="M430 1790l28 14M434 1766l28 12M434 1742l28 11M434 1718l28 10" stroke="#e6dcc4" stroke-width="6" stroke-linecap="round" opacity=".8"/>`) }), { color: '#6b4a32' }),
  zapatos: t('Zapatos', 'calzado', 1, 3, [308, 1740, 484, 186], (c) => ({ f: dosLados(zapato(c, 1800, 1) + `<path d="M404 1846C424 1850 440 1842 452 1826" fill="none" stroke="#fff" stroke-width="6" opacity=".25" stroke-linecap="round"/>`) }), { color: '#2a2320' }),
  sandalias: t('Sandalias', 'calzado', 1, 1, [308, 1760, 484, 166], (c) => ({ f: dosLados(`<path d="M332 1884C380 1896 460 1894 514 1882L516 1906H344Q328 1906 332 1884Z" fill="${osc(c, .3)}"/><path d="M356 1882C364 1846 396 1838 420 1850L434 1888Z" fill="${c}"/><path d="M452 1888C452 1838 484 1812 510 1816L512 1846C492 1846 478 1862 480 1888Z" fill="${c}"/><path d="M356 1882C364 1846 396 1838 420 1850L434 1888M452 1888C452 1838 484 1812 510 1816" fill="none" stroke="#03161b" stroke-width="4" opacity=".35"/>`) }), { color: '#8a5a37' }),

  gorra: t('Gorra', 'accesorio', 1, 1, [430, 34, 240, 180], (c) => ({ f: pieza(sim([550, 50], [[488, 50, 456, 92, 454, 156], [480, 150, 516, 146, 550, 146]]), c, { vol: [452, 196], borde: 14, grosor: 8, pliegues: ['M506 62C492 90 484 120 482 150', 'M594 62C608 90 616 120 618 150'] }) + costura('M550 52V146', c, .5) + pieza(sim([550, 142], [[508, 142, 474, 146, 452, 158], [462, 190, 506, 208, 550, 208]]), osc(c, .16), { vol: [446, 208], borde: 12, suave: .7 }) + `<path d="M470 160C500 186 600 186 630 160" fill="none" stroke="#fff" stroke-width="3" opacity=".18"/><circle cx="550" cy="51" r="8" fill="${osc(c, .2)}"/>` })),
  gorro: t('Gorro de lana', 'accesorio', 3, 1, [430, 30, 240, 170], (c) => ({ f: pieza(sim([550, 44], [[490, 44, 456, 90, 456, 158], [490, 168, 520, 170, 550, 170]]), c, { vol: [452, 196], borde: 16 }) + pieza(sim([550, 128], [[510, 128, 474, 124, 454, 120], [450, 140, 450, 158, 454, 172], [490, 182, 520, 184, 550, 184]]), osc(c, .08), { vol: [446, 208], borde: 12 }) }), { tela: 'punto' }),
  lentes: t('Lentes de sol', 'accesorio', 1, 1, [440, 140, 220, 90], (c) => ({ f: `<path d="M466 176L478 172M634 176L622 172" stroke="${c}" stroke-width="8"/>` + dosLados(`<rect x="476" y="162" width="66" height="44" rx="17" fill="${osc(c, .3)}" stroke="${c}" stroke-width="7"/><path d="M488 172L508 170L494 196Z" fill="#fff" opacity=".35"/>`) + `<path d="M540 176Q550 168 560 176" fill="none" stroke="${c}" stroke-width="7"/>` }), { color: '#141a1c' }),
  bandolera: t('Bandolera', 'accesorio', 1, 1, [400, 360, 420, 720], (c) => ({ f: `<path d="M462 372C540 560 640 760 716 900" fill="none" stroke="${osc(c, .25)}" stroke-width="17"/><path d="M464 370C542 558 642 758 718 898" fill="none" stroke="#fff" stroke-width="3" opacity=".25"/>` + pieza('M642 884H796Q808 884 808 898V1024Q808 1042 790 1042H648Q630 1042 630 1024V898Q630 884 642 884Z', c, { vol: [625, 190], borde: 18, tela: false }) + `<path d="M632 936H806" stroke="#03161b" stroke-width="5" opacity=".45"/><path d="M700 930h36v22h-36z" fill="#d8c79a"/>` })),
  bolso: t('Bolso', 'accesorio', 1, 2, [720, 800, 270, 480], (c) => ({ f: `<path d="M800 1050C800 900 880 900 880 1050" fill="none" stroke="${osc(c, .25)}" stroke-width="14"/>` + pieza('M750 1040H934L952 1262Q952 1274 938 1274H746Q732 1274 733 1262Z', c, { vol: [730, 230], borde: 18, pliegues: ['M790 1080C784 1140 796 1200 788 1260', 'M890 1080C900 1140 888 1200 898 1260'] }) })),
  bufanda: t('Bufanda', 'accesorio', 3, 2, [430, 290, 260, 520], (c) => ({ f: pieza('M588 380L640 372C660 500 664 620 670 776L596 786C586 640 584 500 588 380Z', osc(c, .06), { vol: [580, 100], borde: 14 }) + pieza(sim([550, 330], [[510, 326, 480, 312, 470, 300], [452, 330, 444, 370, 450, 402], [480, 428, 520, 436, 550, 436]]), c, { vol: [446, 210], pliegues: ['M466 340C500 366 600 366 634 340', 'M460 380C500 402 600 402 640 380'] }) }), { tela: 'punto' }),
};

/* ---------- más prendas: se arman con las mismas piezas ---------- */
const pierna2 = (d, c, o) => pieza(d, c, { pliegues: [...PLG_PANT, ...RUEDOS.slice(0, 2)], vol: [370, 360], ...o });
const faldon = (c, ruedo, vuelo, pl) => pieza(sim([550, 896], [[500, 896, 450, 892, 414, 890], [392, 970, 380 - vuelo * .4, 1080, 380 - vuelo, ruedo], [430, ruedo + 22, 490, ruedo + 26, 550, ruedo + 26]]), c, { pliegues: pl, vol: [360, 380] });
Object.assign(TIPOS, {
  crop: t('Top corto', 'arriba', 1, 1, [290, 336, 520, 470], (c, o) => ({ f: pieza(torso({ manga: 'corta', ruedo: 776, ancho: 398 }), c, { pliegues: PLG_TORSO.slice(0, 2), vol: [300, 500], dentro: o.estampa ? estampa(c, 1) : '' }) + tirilla(c) + costura('M400 756C450 766 650 766 700 756', c, .35) })),
  cardigan: t('Cárdigan', 'abrigo', 2, 2, [196, 318, 708, 800], (c) => ({ f: dosLados(pieza(abrigo({ ruedo: 1076, bajo: 490, borde: 470 }), c, { pliegues: PLG_ABR, vol: [220, 330] }) + `<path d="M484 340C462 470 440 700 470 1080L494 1082C470 800 480 560 520 404C506 384 494 360 484 340Z" fill="${osc(c, .14)}"/>`) + punos(c, 1.4) + [760, 850, 940].map(y => boton(482, y, osc(c, .5))).join('') }), { tela: 'punto' }),
  chaleco: t('Chaleco', 'abrigo', 2, 1, [360, 318, 380, 760], (c) => ({ f: dosLados(pieza(abrigo({ ruedo: 1030, bajo: 488, manga: 'nada' }), c, { vol: [350, 200], borde: 30, grosor: 20, dx: 0, suave: .8, pliegues: ['M396 560C430 574 460 574 486 568', 'M388 680C424 696 458 696 486 690', 'M382 800C420 816 456 816 486 810', 'M376 920C418 936 456 936 486 930'] }) + `<path d="M490 338C466 344 444 346 430 356L436 398C466 404 500 402 520 404C508 384 496 362 490 338Z" fill="${osc(c, .12)}"/>`) })),
  piloto: t('Piloto', 'abrigo', 2, 2, [196, 318, 708, 1100], (c) => ({ f: dosLados(pieza(abrigo({ ruedo: 1392, bajo: 486, borde: 500 }), c, { pliegues: [...PLG_ABR, 'M430 1000C424 1140 440 1260 428 1380', 'M396 1100C392 1220 400 1300 394 1380'], vol: [220, 330] }) + `<path d="M490 338C458 356 440 376 434 398L398 470L444 512L432 560C452 660 480 720 498 760C504 640 500 500 520 404C506 384 496 362 490 338Z" fill="${cla(c, .1)}" stroke="#03161b" stroke-opacity=".4" stroke-width="3"/><path d="M372 850C410 862 450 866 492 864L492 908C450 910 408 906 370 894Z" fill="${osc(c, .2)}"/><path d="M380 1010L450 996L458 1022L388 1038Z" fill="${osc(c, .14)}"/>${boton(462, 640, osc(c, .6))}${boton(466, 760, osc(c, .6))}`) })),

  calzas: t('Calzas', 'abajo', 1, 1, [372, 886, 356, 960], (c) => ({ f: pierna2(pantalon({ sup: 398, inf: [424, 498], rodilla: [404, 506], ruedo: 1824 }), c, { pliegues: ['M404 1060C440 1100 490 1110 536 1092', 'M698 1056C660 1100 610 1112 566 1094', 'M410 1420C440 1440 474 1438 500 1424', 'M690 1410C664 1438 630 1438 600 1422'] }) + `<path d="M412 900C460 908 640 908 688 900L694 976C640 988 460 988 406 976Z" fill="${osc(c, .1)}"/>` })),
  bermuda: t('Bermuda', 'abajo', 1, 2, [344, 886, 412, 590], (c) => ({ f: pieza(sim([550, 906], [[500, 906, 450, 902, 412, 902], [402, 940, 388, 1000, 382, 1070], [374, 1200, 366, 1320, 364, 1440], [414, 1456, 470, 1458, 524, 1450], [532, 1320, 542, 1190, 550, 1100]]), c, { pliegues: ['M404 1060C440 1100 490 1110 536 1092', 'M698 1056C660 1100 610 1112 566 1094', 'M440 1140C444 1260 436 1360 440 1440', 'M660 1140C656 1260 664 1360 660 1440'], vol: [350, 400] }) + pretina(c) + costura('M550 950V1086', c) + dosLados(costura('M366 1418C420 1432 470 1434 525 1426', c, .4)) })),
  minifalda: t('Minifalda', 'abajo', 1, 1, [330, 880, 440, 330], (c) => ({ f: faldon(c, 1170, 26, ['M430 950C416 1020 408 1100 404 1180', 'M500 950C494 1030 486 1110 482 1190', 'M600 950C606 1030 614 1110 618 1190', 'M670 950C684 1020 692 1100 696 1180']) + pretina(c) })),
  vestido_corto: t('Vestido corto', 'entero', 1, 2, [250, 340, 600, 930], (c, o) => ({ f: pieza(sim([550, 402], [[520, 402, 494, 388, 484, 356], HOMBRO, ...MANGA.corta, [398, 660, 414, 740, 418, 800], [396, 930, 366, 1100, 346, 1230], [410, 1252, 480, 1256, 550, 1256]]), c, { pliegues: ['M440 830C424 960 410 1100 402 1236', 'M510 830C502 960 492 1120 486 1250', 'M596 830C602 960 610 1120 616 1250', 'M660 830C676 960 690 1100 700 1236', ...PLG_TORSO.slice(0, 2)], vol: [330, 440], dentro: o.estampa ? estampa(c, 1) : '' }) + tirilla(c) + costura('M420 800C470 812 630 812 680 800', c, .5) })),
  enterito: t('Enterito', 'entero', 1, 2, [250, 340, 600, 1530], (c) => ({ f: pierna2(pantalon({ sup: 392, inf: [372, 520], rodilla: [378, 522], ruedo: 1846, cintura: 860 }), c, {}) + pieza(torso({ cu: 've', manga: 'corta', ruedo: 900, ancho: 402 }), c, { pliegues: PLG_TORSO.slice(0, 2) }) + `<path d="M400 868C460 880 640 880 700 868L702 916C640 928 460 928 398 916Z" fill="${osc(c, .22)}"/>` + [560, 640, 720, 800].map(y => boton(550, y, cla(c, .5))).join('') })),
  malla: t('Malla enteriza', 'entero', 1, 1, [380, 350, 340, 760], (c) => ({ f: pieza(sim([550, 520], [[500, 516, 470, 450, 462, 368], [450, 370, 440, 374, 430, 380], [420, 460, 404, 520, 396, 580], [414, 680, 434, 740, 430, 790], [420, 870, 396, 900, 392, 950], [440, 1000, 500, 1050, 522, 1090], [532, 1094, 540, 1094, 550, 1094]]), c, { pliegues: ['M440 720C480 744 520 748 550 744', 'M660 720C620 744 580 748 550 744'], vol: [380, 340], tela: undefined }) })),

  tacos: t('Zapatos de taco', 'calzado', 1, 3, [308, 1740, 484, 186], (c) => ({ f: dosLados(pieza(camino([512, 1880], [[516, 1850, 512, 1826, 506, 1806], [480, 1812, 466, 1836, 440, 1850], [404, 1862, 352, 1868, 336, 1890], [340, 1900, 420, 1902, 452, 1894], [480, 1884, 498, 1880, 512, 1880]]), c, { vol: [330, 200], borde: 12, grosor: 8, tela: false }) + `<path d="M494 1868L512 1868L508 1908H499Z" fill="${osc(c, .4)}"/>`) }), { color: '#1c2022' }),
  mocasines: t('Mocasines', 'calzado', 1, 3, [308, 1740, 484, 186], (c) => ({ f: dosLados(zapato(c, 1806, 1) + `<path d="M372 1856C396 1836 424 1834 446 1846L436 1868C416 1862 396 1866 384 1876Z" fill="${osc(c, .18)}"/><path d="M398 1846L440 1862" stroke="${osc(c, .5)}" stroke-width="9"/>`) }), { color: '#6b4a32' }),
  ojotas: t('Ojotas', 'calzado', 1, 1, [308, 1760, 484, 166], (c) => ({ f: dosLados(`<path d="M330 1886C380 1896 460 1894 516 1884L518 1907H342Q326 1907 330 1886Z" fill="${osc(c, .3)}"/><path d="M366 1878C376 1850 420 1836 470 1842L478 1888L452 1890C440 1866 400 1862 384 1886Z" fill="${c}"/>`) })),

  medias: t('Medias', 'accesorio', 1, 1, [330, 1500, 440, 410], (c, o) => ({ f: dosLados(pieza(camino([414, 1560], [[416, 1640, 430, 1720, 440, 1800], [436, 1840, 400, 1862, 366, 1880], [354, 1892, 366, 1904, 390, 1904], [430, 1906, 480, 1904, 504, 1896], [512, 1870, 502, 1830, 498, 1800], [506, 1700, 514, 1630, 514, 1560]]), c, { vol: [360, 170], borde: 12, grosor: 8, suave: .5 }) + `<path d="M414 1560H514V1596H416Z" fill="${osc(c, .12)}"/>`) }), { orden: -1 }),
  cinturon: t('Cinturón', 'accesorio', 1, 2, [390, 886, 320, 80], (c) => ({ f: `<path d="M411 906C460 916 640 916 689 906L691 940C640 950 460 950 409 940Z" fill="${c}"/><path d="M411 908C460 918 640 918 689 908" stroke="#fff" stroke-width="3" opacity=".25" fill="none"/><rect x="524" y="902" width="52" height="48" rx="6" fill="none" stroke="#c9a45c" stroke-width="8"/><path d="M548 926H580" stroke="#c9a45c" stroke-width="7"/>` }), { color: '#5b3a28', orden: 1.5 }),
  corbata: t('Corbata', 'accesorio', 1, 3, [480, 420, 140, 520], (c) => ({ f: pieza('M530 452H570L580 492L566 512L592 860L550 920L508 860L534 512L520 492Z', c, { vol: [508, 84], borde: 10, grosor: 7, pliegues: ['M534 512H566'] }) }), { color: '#22344a', orden: 3.5 }),
  mochila: t('Mochila', 'accesorio', 1, 1, [330, 350, 440, 560], (c) => ({ a: pieza('M400 450Q404 380 470 372H630Q696 380 700 450L716 860Q716 900 676 900H424Q384 900 384 860Z', osc(c, .12), { vol: [384, 332] }), f: dosLados(pieza('M452 372C430 440 410 540 404 660L372 700L388 704L432 676C438 560 462 450 484 378Z', c, { vol: [372, 112], borde: 10, grosor: 7 })) })),
  piluso: t('Piluso', 'accesorio', 1, 1, [410, 40, 280, 170], (c) => ({ f: pieza(sim([550, 52], [[500, 52, 470, 70, 462, 150], [440, 164, 424, 184, 420, 200], [470, 214, 510, 216, 550, 216]]), c, { vol: [420, 260], borde: 12, grosor: 8, suave: .7 }) + costura('M462 150C500 160 600 160 638 150', c, .6) + costura('M444 178C500 192 600 192 656 178', c, .3) })),
  collar: t('Collar', 'accesorio', 1, 2, [470, 370, 160, 130], (c) => ({ f: `<path d="M490 380C500 440 526 466 550 470C574 466 600 440 610 380" fill="none" stroke="${c}" stroke-width="7"/><path d="M490 380C500 440 526 466 550 470" fill="none" stroke="#fff" stroke-width="2.5" opacity=".6"/><circle cx="550" cy="480" r="12" fill="${c}"/>` }), { color: '#c9a45c', orden: 3.6 }),
  reloj: t('Reloj', 'accesorio', 1, 2, [780, 950, 80, 80], (c) => ({ f: `<path d="M786 974L838 970L840 1004L788 1008Z" fill="${c}"/><circle cx="813" cy="989" r="21" fill="#f5f1e8" stroke="#c9a45c" stroke-width="6"/><path d="M813 977V989L821 994" stroke="#0f2a30" stroke-width="3.5" fill="none"/>` }), { color: '#5b3a28' }),
  guantes: t('Guantes', 'accesorio', 3, 1, [230, 970, 640, 160], (c) => ({ f: dosLados(pieza('M256 990C250 1030 248 1070 260 1108C280 1128 310 1116 318 1076C324 1040 318 1010 314 988Z', c, { vol: [246, 78], borde: 10, grosor: 7 })) })),
});
/* secciones del perchero, en el orden en que cuelgan */
const SECCIONES = {
  remeras: ['Remeras y tops', 'remera remera_amplia musculosa crop chomba'], camisas: ['Camisas', 'camisa camisa_corta'], buzos: ['Buzos y sweaters', 'buzo canguro sweater polera cardigan'],
  abrigos: ['Camperas y abrigos', 'campera campera_jean camisaco blazer chaleco piloto tapado puffer'], pantalones: ['Pantalones', 'jean jean_ancho cargo chino vestir jogger calzas'], cortos: ['Shorts y polleras', 'short bermuda pollera minifalda'],
  enteros: ['Vestidos y enteros', 'vestido vestido_corto enterito malla'], calzado: ['Calzado', 'zapatillas zapatillas_altas botas zapatos mocasines tacos sandalias ojotas'],
  accesorios: ['Accesorios', 'gorra gorro piluso lentes bufanda corbata cinturon collar reloj guantes medias bandolera bolso mochila'],
};
for (const k in SECCIONES) for (const x of SECCIONES[k][1].split(' ')) TIPOS[x].sec = k;

/* ---------- maniquí ---------- */
const PIEL = '#e9e1d2';
const cuerpo = (brazos, PIEL) => {
  n = 9000;
  const v = { tela: false, borde: 30 };
  const pierna = camino([398, 940], [[384, 1040, 392, 1200, 410, 1390], [400, 1490, 416, 1640, 440, 1800], [436, 1840, 400, 1862, 366, 1880], [354, 1892, 366, 1904, 390, 1904], [430, 1906, 480, 1904, 504, 1896], [512, 1870, 502, 1830, 498, 1800], [512, 1650, 524, 1500, 514, 1390], [534, 1240, 546, 1130, 552, 1040], [552, 940]]);
  const brazo = camino([352, 404], [[316, 420, 304, 470, 300, 540], [290, 620, 276, 700, 274, 770], [262, 850, 262, 930, 264, 990], [250, 1030, 250, 1070, 262, 1104], [280, 1122, 306, 1110, 314, 1076], [320, 1040, 312, 1010, 308, 988], [320, 900, 334, 830, 338, 770], [352, 690, 374, 620, 392, 540], [400, 480, 390, 430, 352, 404]]);
  return dosLados(pieza(pierna, PIEL, { ...v, vol: [380, 170] })) + (brazos ? dosLados(pieza(brazo, PIEL, { ...v, vol: [262, 130], borde: 22 })) : '')
    + pieza(sim([550, 262], [[530, 262, 514, 262, 508, 262], [510, 310, 508, 344, 480, 360], [440, 380, 392, 384, 352, 404], [344, 470, 384, 520, 396, 580], [414, 680, 434, 740, 430, 790], [420, 870, 396, 920, 394, 990], [430, 1050, 500, 1080, 550, 1080]]), PIEL, { ...v, vol: [360, 380], pliegues: ['M470 392C500 398 520 412 530 430', 'M630 392C600 398 580 412 570 430'], grosor: 9 })
    + pieza(sim([550, 70], [[492, 70, 460, 116, 464, 182], [468, 246, 506, 304, 550, 306]]), PIEL, { ...v, vol: [450, 200], suave: .7 });
};

const DEFS = tela => `<defs><filter id="b2"><feGaussianBlur stdDeviation="2"/></filter><filter id="b9" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter><filter id="b20" x="-100%" y="-50%" width="300%" height="200%"><feGaussianBlur stdDeviation="20"/></filter><filter id="grano" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 .06 0 0 0 0 .08 0 0 0 1.6 -.45"/></filter>${tela || '<pattern id="tela" width="4" height="4" patternUnits="userSpaceOnUse"/>'}</defs>`;
const svg = (cuerpoSvg, caja, tela, alto) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caja.join(' ')}" width="${Math.round(alto * caja[2] / caja[3])}" height="${alto}">${DEFS(tela)}${cuerpoSvg}</svg>`;

const TODO = [0, 0, W, H];
/* con relieve a la vista: tejido, corderoy, ochos. El sweater lo tiene salvo que se marque liso */
const conTextura = p => !p.estampa && (p.textura ?? TIPOS[p.tipo].tela === 'punto');
const telaDe = p => {
  const tp = TIPOS[p.tipo], c = colorDe(p);
  const abajo = tp.capa === 'abajo', k = p.estampa === 'rayas' ? (abajo ? 'rayitas' : 'rayas') : p.estampa === 'cuadros' ? 'cuadros' : conTextura(p) ? (abajo ? 'canale' : 'punto') : tp.tela === 'punto' ? '' : tp.tela;
  return k ? TELAS[k](c, p.color2 || contraste(c)) : '';
};
const colorDe = p => /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : TIPOS[p.tipo].color || '#8fa3a6';
const dibujo = p => { n = 0; return TIPOS[p.tipo].dib(colorDe(p), { estampa: p.estampa === 'grafica' }); };

/* perchero: gancho para lo que se cuelga */
const PERCHA = `<path d="M550 356V318C550 300 578 302 578 278A28 28 0 1 0 522 280" fill="none" stroke="#7d6a4c" stroke-width="9" stroke-linecap="round"/><path d="M550 352C500 366 440 384 376 408Q550 440 724 408C660 384 600 366 550 352Z" fill="#b99a6b"/>`;

const GANCHO = (x, y) => `<path d="M${x} ${y}V${y - 38}C${x} ${y - 56} ${x + 28} ${y - 54} ${x + 28} ${y - 78}A28 28 0 1 0 ${x - 28} ${y - 76}" fill="none" stroke="#7d6a4c" stroke-width="9" stroke-linecap="round"/>`;
/* percha de pinzas para pantalones y polleras; soga con gancho para calzado y accesorios */
const PINZAS = y => GANCHO(550, y - 50) + `<path d="M404 ${y - 46}H696" stroke="#b99a6b" stroke-width="20" stroke-linecap="round"/><path d="M430 ${y - 50}h34v66h-34zM636 ${y - 50}h34v66h-34z" fill="#7d6a4c"/>`;
const SOGA = (x, y, w) => GANCHO(x, y - 96) + `<path d="M${x} ${y - 96}L${x - w} ${y + 30}M${x} ${y - 96}L${x + w} ${y + 30}" stroke="#b99a6b" stroke-width="7" stroke-linecap="round"/>`;

/* lo chico se cuelga un poco más grande, para que se distinga */
const AUMENTO = tp => tp.capa === 'calzado' ? 1.3 : tp.capa === 'accesorio' ? Math.min(2.4, Math.max(1.1, 480 / tp.caja[2] * .7)) : 1;

window.Prendas = {
  conTextura,
  W, H, TIPOS, SECCIONES, PIEL, luz, rgb, mezcla, colorDe,
  svgCuerpo: (brazos, tono = PIEL) => svg(cuerpo(brazos, tono), TODO, '', H),
  svgCapa: (p, parte) => { const d = dibujo(p); return d[parte] ? svg(d[parte], TODO, telaDe(p), H) : null; },
  /* colgada del perchero: la punta del gancho queda arriba y al centro. Medidas en unidades del lienzo. */
  colgada: p => {
    const tp = TIPOS[p.tipo], d = dibujo(p), [x, y, w, h] = tp.caja, cx = x + w / 2, pinza = tp.capa === 'abajo', ropa = ['arriba', 'abrigo', 'entero'].includes(tp.capa);
    const y1 = ropa ? 246 : pinza ? y - 164 : y - 208, m = 14, caja = [x - m, y1, w + 2 * m, y + h + m - y1];
    return { svg: svg((ropa ? PERCHA : pinza ? '' : SOGA(cx, y, w * .26)) + (d.a || '') + d.f + (pinza ? PINZAS(y + 14) : ''), caja, telaDe(p), Math.round(caja[3] * .62)), w: caja[2] * AUMENTO(tp), h: caja[3] * AUMENTO(tp) };
  },
  perchaSola: tipo => { const c = TIPOS[tipo].capa; return ['arriba', 'abrigo', 'entero'].includes(c) ? { svg: svg(PERCHA, [360, 246, 380, 190], '', 190), w: 380, h: 190, baja: 112 } : c === 'abajo' ? { svg: svg(PINZAS(400), [380, 268, 340, 156], '', 156), w: 340, h: 156, baja: 118 } : { svg: svg(SOGA(550, 400, 60), [470, 222, 160, 216], '', 216), w: 160, h: 216, baja: 196 }; },
  /* miniatura recortada a la prenda sola */
  svgMini: (p, alto = 420) => {
    const tp = TIPOS[p.tipo], d = dibujo(p), cuelga = tp.capa === 'arriba' || tp.capa === 'abrigo' || tp.capa === 'entero';
    const [x, y, w, h] = tp.caja, m = Math.max(w, h) * .03;
    const y1 = cuelga ? 236 : y - m;
    return svg((cuelga ? PERCHA : '') + (d.a || '') + d.f, [x - m, y1, w + 2 * m, y + h + m - y1], telaDe(p), alto);
  },
};
}
