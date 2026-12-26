# Placard digital

Página para guardar tu ropa con fotos de la galería, verla por secciones y armar outfits con IA a partir de ideas de Pinterest.
HTML, CSS y JS sin librerías ni paso de armado: se abre `index.html` desde un servidor.

- `js/datos.js`: guardado. En Claude cada persona guarda lo suyo; en otro lugar funciona en memoria.
- `js/ia.js`: pedidos a la IA y búsqueda web. Solo anda dentro de Claude.
- `js/reglas.js`: las seis reglas para combinar (calce, textura y estampado entre la prenda de arriba y la de abajo). Las usan el armador, la IA, el probador, la ficha y la sección de Inspiración. Salen del video «6 reglas para combinar prendas», de @soy.firulais2 en TikTok.
- `js/camara.js`: cámara dentro de la página, para la compu. En el navegador del celu se usa la del teléfono. La app de Claude no le da la cámara a las páginas: ahí el botón explica cómo sacarla y elegirla en dos pasos. En Claude necesita el permiso `camera`.
- **Estilos** (`ESTILOS` en `js/estilos.js`): 14 estilos y 4 tendencias. Cada uno tiene la fórmula, el conjunto del maniquí y qué tipos de prenda, colores y estampas le van. Con eso arma el armador por reglas, se cuenta qué ropa tuya va y se le explica el estilo a la IA. Para sumar uno, agregá una línea ahí: aparece solo en la portada, en Outfits y en Inspiración.
- `js/inicio.js` y `css/inicio.css`: la portada (se abre sola; también con `#inicio` o tocando el logo). Un look del placard se viste, se separa en prendas y termina en la fila de looks, según el scroll. Usa `Figura.separar`, que da el cuerpo y cada prenda por separado. Si con lo cargado no se arma ningún look, muestra los de ejemplo. En ese archivo también está la barra de arriba en forma de cápsula.
- `js/perchero.js` (Mi ropa y tarjetas), `pasarela.js` (Outfits), `probador.js`, `inspiracion.js`, `agregar.js`.
- `js/util.js`: respuesta instantánea con vuelta atrás, avisos, globito.
- `css/placard.css`: espacios de a 8 px; entre secciones, 120 px en compu y 64 px en celu (`--seccion`).
- `skill/liquid-glass-visionos/`: el skill del vidrio. Sus archivos de estilo y movimiento son copia de los de `css/` y `js/`.
