# Fotos e imágenes

Para sitios que no venden productos: fotos reales del lugar, del equipo y del trabajo (con
permiso de quienes aparecen), bien iluminadas y recortadas al encuadre; si faltan, fotos libres
(CC0) o ilustraciones coherentes con el estilo, nunca personas inventadas presentadas como
reales. Lo de abajo es el caso más exigente: fotos de productos.

# Fotos de productos

Las fotos son el 80 % de cómo se ve una tienda. Objetivo: cada producto recortado limpio, sin
restos de fondo, sin marcas de agua, con el envase completo, en WebP de ~600 px.

## Conseguirlas

Orden de preferencia:
1. **Fotos del propio negocio** (subidas desde AGL): siempre ganan.
2. **Catálogos de supermercados y distribuidoras** del país, por su API pública de búsqueda:
   - VTEX (Carrefour, Jumbo, Vea, Día, Más Online, Cordiez, Farmacity…):
     `/api/catalog_system/pub/products/search?ft=<texto>`
   - PrestaShop: página de búsqueda `?controller=search&s=<texto>` y tomar la imagen grande.
   - WooCommerce: `/wp-json/wc/store/v1/products?search=<texto>`.
   - Open Food Facts por código de barras o nombre.
3. **Foto ilustrativa** generada (Figma, Canva, Adobe, etc.) solo para productos genéricos sin
   marca (conitos, guantes, vaso, repasador): fondo blanco liso, "sin logos ni texto", y marcada
   `fotoIlustrativa: true`. **No** generes envases de marcas reales: sería engañoso.

Al elegir entre resultados, filtrá: nombre y presentación tienen que coincidir (no traigas
"Don Vicente" para "Vic", ni un juguete para "maceta"); descartá placeholders ("imagen no
disponible": casi sin color y casi sin tinta). Si no hay una buena, mejor sin foto (el producto se
dibuja en 3D con sus colores) que una equivocada.

La red de la sesión puede bloquear sitios: si un pedido devuelve 403 del proxy, pedí habilitar
ese sitio (con la herramienta del entorno) y explicá para qué.

## Recortar

- Quitar fondo con **rembg** y el modelo `birefnet-general-lite` (o `isnet-general-use`);
  reducir a ~1000 px antes, quedarse con el componente más grande (y los que midan más del 12 %
  de él), recortar al contenido y bajar a 600 px.
- **Envases blancos sobre fondo blanco** (desodorantes, sachets, cajas claras): el modelo se come
  partes. Rellená el fondo desde los bordes (flood fill con tolerancia) en lugar de usar IA.
- **Cajas con fondo complicado**: recorte rectangular con bordes redondeados.
- **Vidrio**: el blanco del interior pasa a semitransparente según la luminancia para que se vea
  el fondo a través.
- **Marcas de agua o carteles agregados**: pintá encima con el color vecino del envase dentro de
  su ancho y dejá transparente fuera.

## Controlar (siempre)

1. Componé cada foto sobre **negro, blanco y verde** en una hoja de contacto y miralas: el negro
   delata restos blancos, el blanco delata sombras, el verde delata bordes sucios.
2. Medí el **halo**: píxeles del borde mucho más claros que el producto vecino. Más de 6 % del
   borde = limpiar.
3. Limpiar: quitar el color del fondo original de los bordes semitransparentes (decontaminar) y
   bajar la opacidad del borde claro sobrante; suavizar 1 px.
4. Confirmá que el 3D no quede vacío (bordes demasiado suaves → bajar el umbral de alfa).

## Datos que salen de la foto

- `color` y `colorSecundario`: promedio de la mitad clara y de la mitad oscura de los píxeles
  opacos. Se usan en halos, arcos, fondos de detalle.
- `envase` sugerido por la silueta (alto y simétrico → botella/lata; ancho y plano → bolsa).

Guardá los scripts de cada tanda (buscar, elegir, recortar, unir a los datos) para repetirlos.
