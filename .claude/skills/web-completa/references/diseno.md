# Sistema de diseño

Objetivo: que el sitio se vea hecho a mano por alguien con oficio (en una tienda: cartel de
vidriera, góndola cuidada, papel de ticket; en un restaurante: carta impresa; en una app: un
instrumento preciso), no como una plantilla. Pocos colores bien usados, dos tipografías con carácter,
texturas reales y un modo oscuro pensado, no invertido.

## Índice
1. Color: tokens y rampa
2. Tipografía
3. Texturas y materiales
4. Componentes con identidad (precio, botón oro, ticket, vidrio)
5. Modo oscuro
6. Fechas especiales
7. Diseño de página y grillas
8. Qué evitar

## 1. Color: tokens y rampa

Cuatro colores elegibles en AGL y todo lo demás derivado con `color-mix(in oklab, …)`:

| Token | Rol | Ejemplo (San Benito) |
|---|---|---|
| `--sb-principal` | marca, fondos profundos, encabezado | lapislázuli `#26619C` |
| `--sb-acento` | oro: precios, botón principal, filetes | `#C9A44C` |
| `--sb-destacado` | ofertas, "-20%", alertas | carmesí `#A11D33` |
| `--sb-fondo` | papel/marfil de la página | `#F7F3EA` |

Derivados en `:root` y expuestos a Tailwind en `@theme`:

```css
--c-marfil: var(--sb-fondo);
--c-papel: color-mix(in oklab, var(--sb-fondo) 35%, #ffffff);
--c-crema: color-mix(in oklab, var(--sb-fondo) 90%, #8a7550);
--c-tinta: #1f1b16;  --c-tinta-2: #5e554a;  --c-tinta-3: #776e62;
--color-lapis-hondo: color-mix(in oklab, var(--sb-principal) 40%, #050811);
--color-lapis-noche: color-mix(in oklab, var(--sb-principal) 26%, #04060c);
--c-oro-claro: color-mix(in oklab, var(--sb-acento) 28%, var(--sb-fondo));
```

Reglas:
- Los neutros son **cálidos** (tinta marrón oscuro, no negro puro; papel marfil, no blanco puro).
- El oro se reserva para lo que vende: precio, "Agregar al ticket", número del paso. Si todo es
  dorado, nada lo es.
- El carmesí es para urgencia (oferta, error). Nunca para texto largo.
- Contraste mínimo 4.5:1 en textos; revisalo en los dos modos.
- Cada categoría tiene un color asignado entre principal/acento/destacado (lo elige AGL).
- Color de cada producto: sacalo de la foto (dominante y secundario) y usalo en halos, arcos y
  fondos de su ficha. Hace que cada producto "ilumine" su espacio.

## 2. Tipografía

- **Títulos**: serif de display con contraste (Cormorant Garamond; alternativas Fraunces,
  Playfair Display, Newsreader). Tamaños grandes con `clamp()`, interletra negativa (-0.02em).
- **Texto**: sans geométrica legible (Jost; alternativas Instrument Sans, DM Sans). 16 px mínimo
  en campos de formulario del celular (evita el zoom de iOS).
- **Ticket**: monoespaciada de máquina (Courier Prime), mayúsculas, puntos de relleno entre
  concepto e importe.
- Números de precio con `tabular-nums`. Nombres de productos en vitrina: mayúsculas en itálica
  extra negrita, al estilo cartel.
- Fuentes elegibles desde AGL (lista cerrada, todas de Google Fonts para que funcionen en
  claude.ai). Un estilo alternativo "suizo" (una sola sans, grilla estricta, un acento) puede
  ofrecerse como opción en AGL.
- Si el negocio pide un logo en letra manuscrita ornamental, probá varias (por ejemplo Ballet) y
  mostrale opciones: es una decisión de gusto.

## 3. Texturas y materiales

Las texturas dan la sensación de "material real". Usá fotos CC0 (ambientCG, Poly Haven,
Wikimedia) optimizadas a WebP, siempre con un color de fondo debajo por si no cargan:

- **Mármol** claro para vitrinas elegantes (bebidas en modo claro), al 70–80 % de blanco encima.
- **Lapislázuli** para fondos profundos de marca (encabezado del video, portadas).
- **Pirita/oro cepillado** para botones y filetes dorados (`.boton-oro`).
- **Papel** con fibra para el ticket y las tarjetas.
- **Terciopelo** para paneles oscuros de lujo.
- **Grano** (ruido sutil) sobre fondos planos grandes para que no se vean digitales.

Regla: textura a baja intensidad; si se nota antes que el producto, está muy fuerte.

## 4. Componentes con identidad

- **Etiqueta de precio** (`.etiqueta-precio`): cartelito de papel con borde dorado fino y sombra
  corta, como el que se pincha en la góndola. Mismo tamaño para cualquier botón que vaya al lado
  (por ejemplo "Elegir color").
- **Botón oro** (`.boton-oro`): textura de oro cepillado, texto tinta, brillo que corre al pasar.
  Es el botón principal (Agregar al ticket, Enviar pedido).
- **Cartel de promo**: rojo carmesí, "LLEVANDO 2" en versalitas, precio grande, precio por unidad
  y "Ahorrás $X" en una pastilla.
- **Ticket térmico**: papel con borde dentado arriba y abajo, filas con puntos de relleno, código
  de barras Code 128 real con el número de pedido, impresora metálica arriba de donde "sale".
- **Botones de vidrio ("liquid glass")**: mantienen su color propio y llevan una capa de vidrio
  encima, translúcida y quieta (solo un reflejo fijo arriba). Usalos en barras flotantes y
  controles sobre fondos ricos.
- **Botones sin brillo (pedido del dueño, 15/12)**: nada de luz que sigue al dedo o al mouse,
  glow, destellos, chispas al tocar, imán ni texto que rueda. Al tocar, el botón solo se achica un
  poco (sin cambiar de color). Al pasar el **mouse** (`@media (hover:hover) and (pointer:fine)`)
  solo cambia el color de fondo; nada de subir, crecer ni sombras nuevas.
- **Estados con salida**: búsqueda sin resultados, ticket vacío y listas vacías dicen qué pasó y
  ofrecen un botón para seguir (ver todo, borrar la búsqueda, preguntar por WhatsApp). Mientras
  carga, silueta gris (`.esqueleto`) del tamaño de lo que viene; 404 con salida a la tienda; aviso
  cuando se corta internet.
- **Fichas de producto**: foto grande sobre halo del color del producto, nombre, presentación,
  precio, promos y cantidad; "Seguir comprando" vuelve exactamente adonde estaba.
- Íconos de línea propios y coherentes (un solo grosor). Nada de emojis como íconos.

## 5. Modo oscuro

- Botón luna/sol en el encabezado; se recuerda en el teléfono y se aplica **antes** de pintar
  (script en el `<head>`) para que no parpadee.
- Se redefinen los neutros bajo `[data-tema="oscuro"] .tienda`: fondo azul noche derivado del
  principal, tinta clara cálida. El oro y el carmesí se mantienen.
- Los objetos "de papel" (ticket, etiqueta de precio, botón oro) **no** se oscurecen: se marcan
  con `.tono-fijo` y vuelven a los valores claros. Un ticket negro no es un ticket.
- Las secciones con escenografía tienen su versión oscura propia (bebidas: luz de escenario
  desde arriba, pedestal de vidrio negro, brillo del color de la bebida).

## 6. Fechas especiales

Calendario de temporadas (Navidad, Año Nuevo, Reyes, Carnaval, Pascuas, Día de la Madre/Padre/
Niño, fechas patrias argentinas, Halloween, San Valentín, etc.) con adornos reales (guirnaldas
de luces, nieve, banderines), un saludo en el ticket y un acento de color. Automático según la
fecha, con opción en AGL de fijar una o apagarlas. Los adornos se quedan en los bordes: nunca
tapan precios ni botones.

## 7. Diseño de página y grillas

- Ancho máximo ~1280–1440 px; márgenes de 16 px en celular, 32 px en computadora.
- Grillas de productos con consultas de contenedor: 1 columna si la tarjeta es angosta, 2 desde
  250 px; `auto-rows-fr` para que precios y botones queden alineados entre tarjetas.
- Ritmo vertical generoso entre secciones (96–160 px en computadora). Títulos de sección grandes
  con un adorno de temporada opcional.
- Encabezado fijo con: logo/nombre, secciones (solo las que existen), ticket con contador, modo
  oscuro, menú. En celular, el menú abre una hoja con las secciones.
- Ninguna sección empuja el contenido horizontalmente; nada de scroll lateral accidental.

## 8. Qué evitar

- Degradados violeta-azul de plantilla, sombras enormes difusas, tarjetas idénticas sin jerarquía.
- Texto gris claro sobre blanco; precios chicos.
- Animar todo a la vez; parallax que marea; autoplay que no se detiene al tocar.
- Fotos con restos de fondo o recortes mordidos (ver `fotos.md`).
- Íconos de distintas familias mezclados.

## 9. Criterio y auditoría (reglas del dueño)

Estas reglas mandan sobre cualquier gusto propio. Sirven para crear y, sobre todo, para revisar.

**Señales de "plantilla de IA" que hay que sacar**
- Degradados por todos lados, halos y brillos de fondo detrás de cada cosa, sombras grandes
  difusas, "glow" en botones y bordes.
- Todo dentro de tarjetas redondeadas iguales, en grillas simétricas de 3; cada sección con la
  misma estructura (título centrado + subtítulo + grilla de tarjetas).
- Íconos o adornos que no dicen nada (chispitas, burbujas, partículas, líneas sueltas).
- Textos tipo folleto: "Descubrí la mejor experiencia", "Calidad y confianza", "Todo lo que
  necesitás en un solo lugar", "¡No te lo pierdas!", emojis de relleno, tres adjetivos seguidos.
- Cifras redondas sin fuente, testimonios genéricos, sellos de confianza inventados.
- Animación en todo, a la vez, al cargar.

**Qué hace que un diseño tenga identidad**
- Un elemento propio que solo tiene sentido para ese negocio (en un almacén: el ticket de papel,
  la etiqueta de góndola, el número de pasillo) usado con criterio, no en todas partes.
- Jerarquía tipográfica clara: un tamaño protagonista por sección, el resto subordinado; títulos
  alineados a la izquierda cuando el contenido es para leer.
- Ritmo variado entre secciones: una a sangre completa, otra en columna angosta, otra en lista,
  otra en grilla; alternar densidad y aire.
- Bordes y radios con intención: rectos o casi rectos en lo que imita papel o cartel; redondeos
  solo en controles táctiles (botones, chips) y con un mismo radio.
- Color con propósito: el acento marca acciones y precios; el fondo y la tinta hacen el resto.
- Textos concretos del negocio: qué vende, dónde, cuándo, cómo se pide, cuánto cuesta.

**Cómo auditar (antes de tocar nada)**
1. Capturas de cada sección en celular y computadora, claro y oscuro.
2. Para cada sección, anotá: qué funciona (se conserva), qué rompe una regla (cuál) y el arreglo
   mínimo. Mirá también la consola, la accesibilidad y los textos uno por uno.
3. Prioridad: lo que confunde o traba la compra; después exceso visual; después detalles.
4. Corregí en tandas chicas, con captura antes/después de cada una.
5. Guardá el punto de partida (commit y versión publicada) y decíselo al dueño para volver atrás
   si no le gusta.
