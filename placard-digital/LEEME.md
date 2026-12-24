# Placard digital

Página para guardar tu ropa con fotos de la galería, verla por secciones y armar outfits con IA a partir de ideas de Pinterest.
HTML, CSS y JS sin librerías ni paso de armado: se abre `index.html` desde un servidor.

- `js/datos.js`: guardado. En Claude cada persona guarda lo suyo; en otro lugar funciona en memoria.
- `js/ia.js`: pedidos a la IA y búsqueda web. Solo anda dentro de Claude.
- `js/perchero.js` (Mi ropa y tarjetas), `pasarela.js` (Outfits), `probador.js`, `inspiracion.js`, `agregar.js`.
- `js/util.js`: respuesta instantánea con vuelta atrás, avisos, globito.
- `css/placard.css`: espacios de a 8 px; entre secciones, 120 px en compu y 64 px en celu (`--seccion`).
- `skill/liquid-glass-visionos/`: el skill del vidrio. Sus archivos de estilo y movimiento son copia de los de `css/` y `js/`.
