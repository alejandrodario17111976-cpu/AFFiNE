---
name: liquid-glass-visionos
description: Vidrio "liquid glass" espacial al estilo visionOS (el del prompt VirtualFit) para páginas y apps web en HTML, CSS y JS, sin librerías. Trae listos el material de vidrio esmerilado cálido, botones, pestañas con pastilla que se desliza, riel de herramientas, tarjetas con destello, ficha flotante, borde que brilla para la acción principal y cursor de vidrio, en modo claro y oscuro. Usala siempre que pidan "liquid glass", "vidrio", "glassmorphism", "visionOS", "efecto Apple", "botones de vidrio", "glow border", "como VirtualFit" o una interfaz flotante sobre una foto o escena, aunque no nombren la skill. No es para apps nativas en SwiftUI.
---

# Liquid glass espacial (estilo visionOS)

Vidrio que flota sobre una escena: esmerilado, cálido, con una línea de luz en el canto de arriba y una sombra larga. Los archivos de `assets/` ya están hechos y probados. Copialos enteros y cambiá solo los colores.

| Archivo | Qué es |
|---|---|
| `assets/vidrio-espacial.css` | El material y todas las piezas. Todas las clases empiezan con `ve-` |
| `assets/vidrio-espacial.js` | Pastilla de las pestañas, destello, texto que rueda y cursor |
| `assets/ejemplo.html` | Página con todas las piezas funcionando, para copiar el marcado y comparar |

## Cómo aplicarla

1. Copiá el CSS y el JS al proyecto. Si se entrega una sola página HTML, pegá el CSS en un `<style>` y el JS en un `<script>` antes de `</body>`.
2. Mirá `assets/ejemplo.html` y copiá el marcado de las piezas que hagan falta.
3. Cambiá los colores solo en los dos bloques `:root` del principio del CSS (claro y oscuro).
4. Revisá la lista del final.

El modo oscuro se prende con `data-tema="oscuro"` en `<html>`. Si el proyecto usa otro nombre (`data-theme="dark"`, `.dark`), cambiá ese selector en el CSS: aparece en pocos lugares.

## Las piezas

```html
<!-- Material: cualquier superficie que flote -->
<div class="ve-vidrio">…</div>

<!-- Botones -->
<button class="ve-boton ve-vidrio">Secundario</button>
<button class="ve-boton ve-lleno">Activo o confirmación chica</button>
<button class="ve-boton ve-vidrio ve-redondo" aria-label="Siguiente"><svg>…</svg></button>

<!-- Acción principal: color firme + borde que brilla. Una por pantalla -->
<span class="ve-glow" style="--r:999px"><button class="ve-boton ve-principal">Agregar</button></span>

<!-- Pestañas: la pastilla se desliza sola -->
<div class="ve-pestanas ve-vidrio" role="group" aria-label="Sección">
  <button value="todo" aria-pressed="true">Todo</button><button value="abrigos" aria-pressed="false">Abrigos</button>
</div>

<!-- Riel de herramientas (vertical; con ve-acostado va horizontal) -->
<div class="ve-riel ve-vidrio" role="toolbar" aria-label="Herramientas"><button aria-label="Acercar"><svg>…</svg></button></div>

<!-- Tarjeta con destello -->
<article class="ve-tarjeta ve-vidrio"><i class="ve-destello"></i>…</article>

<!-- Ficha de abajo -->
<div class="ve-ficha ve-vidrio"><div class="ve-foto"><img alt=""></div><span class="ve-ln" id="nombre"></span>…</div>

<!-- Cursor de vidrio con texto (solo aparece con mouse) -->
<div data-cursor="Arrastrar" data-cursor-tipo="arrastra">…</div>
```

```js
pestanas.addEventListener('ve-cambio', e => mostrar(e.detail.valor)); // valor del botón elegido
VE.rodar(document.querySelector('#nombre'), 'Campera de jean');        // el texto rueda al cambiar
VE.pestanas(elemento);                                                 // si creaste las pestañas después de cargar
```

## Reglas, y por qué

- **El vidrio necesita algo atrás.** Sobre un fondo liso se ve como una caja gris. Poné una foto, una escena o al menos un color con volumen; donde no haya, usá una superficie sólida.
- **Nunca vidrio adentro de vidrio.** Dos desenfoques encimados se ensucian y gastan batería. Lo que va adentro lleva `ve-lleno` o fondo liso.
- **El brillo va solo en lo más importante.** Si todo brilla, nada se destaca: `ve-glow` una vez por pantalla, sobre la acción principal.
- **La letra manda.** El texto tiene que llegar a 4,5:1 contra lo que quede atrás, incluida la parte más clara y la más oscura de la foto. Si no llega, subí la opacidad de `--ve-a`, `--ve-b` y `--ve-c`, no achiques el texto ni le pongas sombra.
- **Radio de adentro = radio de afuera menos el espacio.** Así las curvas quedan paralelas. La ficha ya lo hace con `--rx` y `--pd`.
- **Espacios de a 8 px** (8, 16, 24, 32) en padding, margin y gap.
- **En el celu, pocos desenfoques a la vez.** Hasta tres superficies van bien. Una grilla o un carrusel de tarjetas de vidrio traba: ahí sacá `backdrop-filter` y subí la opacidad.
- **Movimiento con sentido.** La pastilla muestra adónde fuiste, el destello responde al mouse. No agregues brillos que se muevan solos fuera de `ve-glow`.

## Revisar antes de entregar

- [ ] Claro y oscuro: se lee todo, también sobre la parte más clara y la más oscura del fondo.
- [ ] 390 px de ancho: nada se sale y todo lo que se toca mide al menos 44 px. Las pestañas largas se deslizan de costado.
- [ ] Teclado: con Tab se llega a todo y se ve el contorno. Los botones de solo ícono tienen `aria-label`.
- [ ] Un solo `ve-glow` por pantalla y ningún vidrio adentro de otro.
- [ ] "Reducir movimiento" y "reducir transparencia": el CSS ya lo resuelve, comprobá que lo que agregaste también.
