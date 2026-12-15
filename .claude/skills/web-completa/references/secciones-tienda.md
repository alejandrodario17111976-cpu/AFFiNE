# Secciones de una tienda o catálogo

(Para otros tipos de sitio, ver `tipos-de-sitio.md`; los bloques comunes —encabezado, portada,
avisos, opiniones, contacto, pie— se adaptan de acá.)

Orden recomendado de arriba hacia abajo. Cada sección se muestra solo si tiene contenido (y se
puede apagar desde AGL); los enlaces del encabezado salen de las secciones que existen.

## Índice
1. Encabezado
2. Portada
3. Avisos
4. Especial del día (frutas y verduras)
5. Vitrina de ofertas
6. Vitrina de bebidas
7. Afiches (promociones de la semana)
8. Pasillos
9. Catálogo y buscador
10. Tarjeta de producto
11. Ficha del producto
12. Ticket (ver pedidos-y-reservas.md)
13. Cómo comprar
14. Opiniones
15. Contacto y ubicación
16. Pie

## 1. Encabezado
Fijo, fondo azul noche con vidrio. Nombre del negocio en la letra de títulos; enlaces a secciones
(Frutas y verduras, Productos, Ofertas, Bebidas, Afiches, Pasillos, Cómo comprar, Contacto);
botón **Ticket** dorado con contador; botón de modo oscuro; menú (abre hoja con secciones,
"Mis datos", "Mi pedido" y el acceso a AGL). En temporada, guirnalda de luces en el borde inferior.

## 2. Portada
- Nombre y eslogan grandes con revelado letra por letra; texto corto ("Elegí tus productos, armá
  el ticket y envialo al negocio"); dos botones: **Ver productos** (oro) y **Ver ofertas**.
- Mostrador 3D con 3–5 productos destacados (los marcados "En la portada" en AGL) que flotan.
- Datos rápidos: sucursales, horario de hoy (abierto/cerrado), formas de pago.

## 3. Avisos
Franja con los avisos del negocio (uno por renglón en AGL: feriados, horarios especiales,
cuándo se retiran los pedidos). Ícono de campana, texto legible, se puede cerrar.

## 4. Especial del día
Una categoría con días (por ejemplo, frutas y verduras los jueves): sección destacada con el
producto en grande, fondo del color del producto, "Llegan todos los jueves", lista lateral para
cambiar de producto. Los días se configuran en la categoría (AGL → Pasillos).

## 5. Vitrina de ofertas
Una oferta por vez, en grande:
- Izquierda: contador "01 / 07", chip "Oferta", nombre en serif enorme, presentación,
  descripción, **etiqueta de precio**, precio de antes tachado y "-X%", cartel rojo de
  **precios por cantidad** ("Llevando 2 · $2.690 · $1.345 c/u · Ahorrás $290"), Agregar.
- Derecha: producto en 3D bajo un arco del color de su paquete, con el nombre gigante detrás en
  tono suave; las ofertas vecinas asoman a los costados.
- Navegación: flechas, deslizar, puntos; autoplay que se pausa al interactuar.
- Qué entra: lo que está en oferta (precio de antes, precio por cantidad o "Mostrar en Ofertas"),
  con foto y stock, respetando el orden y las exclusiones de AGL (`lib/vitrinas.ts`).

## 6. Vitrina de bebidas
- **Claro**: fondo blanco con mármol suave; **oscuro**: escenario negro con luz desde arriba y
  brillo del color de la bebida abajo.
- Curva (arco) 3D: la del centro más grande sobre un pedestal (piedra en claro, vidrio negro con
  aro de color en oscuro); ±1, ±2, ±3 más chicas y atrás. Escalas sugeridas: centro 1.18, ±1 0.84,
  ±2 0.72, ±3 0.62; sachets y cajas más chicos.
- Placa debajo: nombre en mayúsculas itálica, presentación, precio, "-X%".
- Contador "04 / 15", barra de progreso del color de la bebida, "Deslizá para descubrir · Tocá la
  bebida para ver el detalle". Zonas táctiles invisibles: 22 % izquierda/derecha navegan, el
  centro abre el detalle. Flechas de vidrio por encima del Canvas.
- **Detalle**: fondo degradado del color de la bebida, lata grande inclinada (~18°), nombre en
  itálica gigante, presentación, descripción, precio grande, promos, **Agregar al ticket** y
  **Ficha completa**; flechas "Otra bebida"; "Todas las bebidas" vuelve. Escape cierra.
- Qué entra: pasillo Bebidas con foto, en el orden de AGL (si no hay orden: latas y botellas
  primero). Aparece con 3 o más.

## 7. Afiches
Carrusel de afiches promocionales (imágenes que sube el negocio, hasta 1600 px) con título.
Toque abre en grande. Sin texto encima de la imagen (el afiche ya lo trae).

## 8. Pasillos
Grilla de categorías como carteles de pasillo numerados ("01 Almacén", "02 Desayuno y
merienda"…), cada uno con su color y 2–3 productos asomando. Tocar lleva al catálogo filtrado.

## 9. Catálogo y buscador
- Filtros por pasillo en chips desplazables; buscador con **sugerencias** mientras escribe (la
  parte que coincide resaltada en rojo), sin acentos ni mayúsculas.
- Grilla paginada (24–30 por vez, "Ver más"); vista de góndola opcional.
- Vacío útil: "No encontramos «x». Probá con…" y acceso a WhatsApp para preguntar.

## 10. Tarjeta de producto
Foto o 3D (el 3D se monta al estar en pantalla), pasillo arriba, "Imagen ilustrativa" si
corresponde, nombre, presentación, etiqueta de precio y botón Agregar (o "Elegir y agregar" si
tiene colores). En el ticket ya: el botón pasa a − cantidad +. Sin stock: "Sin stock", gris.

## 11. Ficha del producto
Panel que se abre desde la tarjeta o la vitrina: foto/3D grande sobre halo del color del
producto, nombre, presentación, descripción, precio, precio de antes, promos grandes, selector
de color si tiene (paleta con número y nombre de cada tono), cantidad y **Agregar al ticket**.
**Seguir comprando** cierra y deja la página donde estaba.

## 13. Cómo comprar
Tres pasos (editables en AGL) con números dorados grandes y un celular que muestra cada paso al
scrollear (escena con ScrollTrigger). En celular, los pasos van uno debajo del otro sin pinear.

## 14. Opiniones
- Formulario: estrellas (1–5), sucursal, "Lo mejor" y "Para mejorar" como chips, comentario y
  nombre opcional. Antispam (campo oculto) y límite de envíos por persona por día.
- Se guarda en el servidor (o se manda por WhatsApp si no hay servidor).
- Resumen solo con opiniones reales: promedio, distribución, chips más elegidos (puede ser un
  gráfico 3D de prismas). **Nunca** opiniones de ejemplo.

## 15. Contacto y ubicación
Sucursales con dirección y botón "Cómo llegar" (mapa), horarios, teléfono, WhatsApp, redes,
correo, formas de pago (con cotización del dólar si acepta USD).

## 16. Pie
Nombre, eslogan, texto del pie (AGL), enlaces, año. Acceso discreto a AGL.

## Apartado «que se arma solo» (promos de temporada)

Para destacar pocos productos de temporada (por ejemplo, los combos de Navidad de San Benito):
una franja oscura en la página que invita, y un apartado a pantalla completa donde cada producto
es una sección que no se desplaza libre (rueda, dedo, flechas, pestañas o una flecha abajo pasan
de a una, con 0,8 s de deslizamiento y 1,1 s mínimo entre pasos). Al llegar, un video ya hecho
muestra cómo se arma (los ingredientes caen y un estallido lo termina) y el texto aparece a mitad
del armado; al terminar queda la foto del último cuadro. Solo la interfaz se anima con código.
- Videos con Remotion: uno horizontal (compu, el producto termina a la derecha porque el texto va a
  la izquierda) y uno vertical (celu, abajo y fundido con el fondo). Mismo color de fondo en video y
  página para que no se vean bordes.
- En la compu dejá el producto dentro de lo que se ve en 16:10 y 3:2 (esas pantallas recortan los
  costados de un video 16:9).
- Que siga el modo claro u oscuro de la página: un juego de videos por modo, con el fondo y los
  bordes del video del mismo color que la sección. En el celu, texto arriba y escena abajo (nunca
  encima de los botones). En la franja de la tienda, los botones de cada producto lo muestran ahí
  mismo (se arma, precio, agregar), sin obligar a abrir la pantalla completa.
- Enlace propio para compartir por WhatsApp (#promos-navidad=3), «atrás» lo cierra, el ticket se
  abre encima, y un producto sin video se muestra con su foto.
- Ejemplo completo: `san-benito/src/components/tienda/PromosNavidad.tsx` y
  `remotion/src/navidad/ArmadoNavidad.tsx`.
