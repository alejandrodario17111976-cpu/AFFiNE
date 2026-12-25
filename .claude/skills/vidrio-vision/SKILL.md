---
name: vidrio-vision
description: Vidrio líquido «visión» (estilo visionOS / Apple Vision Pro) con color de marca para webs. Paneles, botones, menús, pestañas tipo píldora, chips, barras y tarjetas esmerilados, mate y translúcidos, con tinte de color, velo blanco, filo de luz de 1 px, destellos en el borde y reflejo que sigue al puntero. Usar cuando pidan liquid glass, vidrio líquido, vidrio esmerilado o mate, glassmorphism, frosted glass, estilo visionOS o Vision Pro, o «botones de vidrio con color» en HTML/CSS, React o Tailwind.
---

# Vidrio de visión

Un vidrio **mate y translúcido con color**: lo de atrás se ve muy desenfocado, teñido con el color
de la marca y con un velo blanco que se aclara arriba a la izquierda. Lo terminan un filo de luz de
1 px y destellos suaves en el medio de cada borde. Con mouse, el reflejo y el brillo del borde
siguen al puntero. La referencia es la interfaz de Apple Vision Pro (paneles flotando sobre una
foto), pero **con color**, no gris neutro: así lo pidió quien creó la skill.

Archivos de la skill (copiarlos al proyecto y adaptar los tokens):
- `references/receta.css`: todas las clases, listas para pegar.
- `references/efectos.js`: el reflejo que sigue al puntero y el imán (sin dependencias).
- `assets/demo.html`: muestra de todos los componentes. Abrirla para ver cómo tiene que quedar.

## Anatomía (de atrás para adelante)

1. **Desenfoque del fondo:** `backdrop-filter: blur(20–30px) saturate(160–180%)`. Es lo que da el
   aspecto mate. Siempre con `-webkit-backdrop-filter` para Safari.
2. **Tinte de color:** `background-color` con el color de la marca mezclado y transparente:
   `color-mix(in oklab, var(--vv-color) 52%, rgba(8,14,28,.42))` sobre fondos oscuros, y 14% sobre
   blanco en la variante clara.
3. **Velo blanco:** `background-image: linear-gradient(155deg, blanco 24% → 6% → 12%)`. Es lo que
   lo hace parecer vidrio y no un color plano.
4. **Filo de luz:** `inset 0 1px 0` blanco fuerte arriba, más `inset 0 0 0 1px` blanco suave
   alrededor.
5. **Sombra:** `0 12px 28px -12px`, suave y hacia abajo, para que flote.
6. **Efectos** (los quiere el dueño, no quitarlos):
   - `::before` es el reflejo que sigue al puntero (`--mx`, `--my`).
   - `::after` es el anillo del borde con destellos y el brillo que recorre el borde al pasar el
     mouse (`--vv-borde-luz`).
   - Al pasar el mouse el elemento sube 2 px, y al apretar se achica a 0,96.
   - El imán (`data-iman`) es opcional.

## Variantes y cuándo usar cada una

| Clase | Dónde | Letra |
|---|---|---|
| `.vv` | sobre fondo oscuro, foto o video | blanca, con sombra suave |
| `.vv.vv-claro` | sobre fondo claro o papel | oscura |
| `.vv-panel` | menús, desplegables, barra de abajo, hojas: lo que se abre encima de cualquier sección | blanca |
| `.vv-segmento` | pestañas tipo píldora; la elegida va en **blanco sólido con letra oscura** | — |
| `.vv-chip` | opciones redondas (talle, cantidad); la elegida, blanca | — |
| `.vv-icono` | botón redondo de un ícono (flechas, cerrar), de 44 px | — |
| `.vv-barra` | barra vertical de íconos | — |
| `.vv-tarjeta` | tarjeta de producto | — |

Los botones de acción con color propio (por ejemplo «Comprar» en dorado) conservan su color. El
vidrio va en los botones secundarios, la navegación y los menús.

## Reglas que no se negocian

- **Que se lea.** La letra blanca sobre vidrio se lee solo si el tinte es oscuro (≥ 45%) o el fondo
  de atrás es oscuro. Sobre fondos claros usá `.vv-claro` con letra oscura. Lo que flota sobre
  cualquier sección (botón fijo, menú) lleva más tinte (`--vv-tinte-panel`). Revisá el contraste
  con una captura real sobre la parte más clara y la más oscura de la página.
- **Nunca vidrio dentro de vidrio.** Lo que está adentro de una superficie de vidrio no vuelve a
  desenfocar (ya está en la receta).
- **La trampa del «backdrop root».** Si un contenedor tiene `backdrop-filter` (por ejemplo, el
  encabezado), un menú que se abre adentro **no puede desenfocar la página**: solo ve lo de adentro
  del contenedor, y se ve transparente con el texto de atrás encima. Solución: poné el desenfoque
  del contenedor en una capa `::before` (absoluta, `z-index: -1`, `isolation: isolate` en el
  contenedor) y no en la caja misma. Lo mismo vale para `filter`, `opacity < 1`, `mask` y
  `mix-blend-mode` en un ancestro. Ojo también con las animaciones de entrada que dejan
  `filter: blur(0px)` puesto: al terminar, pasalo a `none`.
- **Menús y desplegables: tinte denso.** Aun con todo eso, adentro de un encabezado fijo el
  navegador a veces no desenfoca lo de atrás (pasó en San Benito, en Chrome). La solución segura
  es que el panel lleve tinte denso, de 90 a 95%: se sigue viendo mate por el velo blanco y el
  filo, y el texto de atrás nunca se mezcla. Probalo siempre con un texto detrás del menú.
- **Rendimiento.** Como mucho 6 a 8 superficies con desenfoque a la vista. En el celu, desenfoque
  de 20 px como máximo. Nunca animar el valor del blur. Animá `transform` y `opacity`.
- **Accesibilidad.**
  - Con `prefers-reduced-transparency` o en navegadores sin `backdrop-filter`, el vidrio queda
    macizo (ya está en la receta).
  - Con `prefers-reduced-motion`, nada se mueve.
  - El foco del teclado tiene que verse.
  - Los botones de un ícono llevan `aria-label` y miden 44 px o más.
- **Diseño.**
  - Pocas superficies de vidrio, sobre un fondo con imagen o color que valga la pena desenfocar.
    Sobre un fondo liso el vidrio no se nota.
  - Radios grandes (16–24 px, píldoras de 999 px). Radio interno = radio externo − relleno.
  - Espaciado en múltiplos de 8 px.

## Cómo aplicarlo en un proyecto

1. Copiá `references/receta.css` (o pasala a `@layer components` en Tailwind) y cambiá los tokens
   de `:root`: `--vv-color` (el color de la marca) y, si hace falta, cuánto tinte lleva cada
   variante.
2. Cargá `references/efectos.js` una sola vez. Funciona con cualquier `.vv` de la página,
   también con los que aparecen después.
3. Poné las clases: `.vv` en los botones sobre fondos oscuros, `.vv.vv-claro` sobre fondos claros,
   y `.vv-panel` en menús y barras.
4. **Si el proyecto ya tiene botones de vidrio, no los reemplaces de cero.** Cambiá el material
   (tinte, velo, filo, desenfoque) y conservá sus efectos: destellos, reflejo, resplandor, imán.
5. Probá con capturas en celu (390 px) y compu (1366 px), en modo claro y oscuro, con el menú
   abierto sobre la parte más clara de la página. Mirá que se lea y que el menú desenfoque lo de
   atrás.

## Ejemplo mínimo

```html
<nav class="vv vv-segmento" role="tablist">
  <button role="tab" aria-selected="true">Remeras</button>
  <button role="tab" aria-selected="false">Pantalones</button>
</nav>
<button class="vv vv-icono" aria-label="Siguiente" data-iman>›</button>
<div class="vv-panel" role="menu">…</div>
<button class="vv vv-claro" style="padding:0 20px;height:48px">Ver ofertas</button>
```

Implementación real (si estás en el repositorio de San Benito): las clases `.vb-noche`, `.vb-claro`
y `.panel-vidrio` de `san-benito/src/app/globals.css`, con los efectos en `src/lib/vidrio-botones.ts`.
