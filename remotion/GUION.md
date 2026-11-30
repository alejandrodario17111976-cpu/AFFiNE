# Guion · Video de presentación de San Benito

**Objetivo:** presentar la nueva página de San Benito e invitar a la gente a entrar y hacer su pedido.
**Tono:** alegre, cercano, rioplatense. Presentación con entusiasmo, no lectura.
**Duración:** alrededor de 88 segundos, en 13 escenas. Sale en dos formatos: horizontal 16:9 y vertical 9:16, para historias, Reels y TikTok.
**Voz:** locutora rioplatense (Daniela), con un ritmo ágil y un tono y medio más aguda: suena sonriente.
**Música:** original, en Re mayor a 90 bpm. Tiene pulso de bombo en negras, palmas en los tiempos 2 y 4 y vibráfono. Todos los cortes caen en el tiempo.
**Look:** lapislázuli y oro. La gradación tiene sombras frías, luces doradas, una curva suave, viñeta y grano fino.

Regla de oro: **lo que la voz nombra aparece en pantalla en ese mismo cuadro.** Para eso, los tiempos de cada palabra salen de la voz con Whisper (`audio-sanbenito/narracion.py`).

Los **subtítulos animados** van palabra por palabra. La palabra que se dice va en oro y las demás aparecen con un saltito. Además se entrega `subtitulos_es.srt`, para subirlo aparte a las redes.

**Para que lo grabe otra persona:** el guion de locución (texto, tiempos y pronunciación) está en el documento "Guion de locución · Video San Benito". Con los 13 archivos grabados, `python3 audio-sanbenito/narracion.py --grabada <carpeta>` usa esa voz y recalcula los tiempos y los subtítulos.

---

## 1 · Apertura

- **Voz:** ¡Bienvenidos a la nueva página de San Benito! Tu mejor elección, ¡ahora también en internet!
- **En pantalla:**
  - Aparece la cápsula "La nueva página".
  - "San Benito" se revela letra por letra desde una máscara.
  - Debajo, "Tu mejor elección" en oro y "Ahora también en internet".
- **Motion:** polvo de oro flotando; un filete dorado se dibuja de izquierda a derecha.
- **Sonido:** brillo dorado cuando aparecen las letras.

## 2 · El almacén en 3D

- **Voz:** ¡Mirá! Todo el almacén en tres dimensiones, ¡como si lo tuvieras en la mano!
- **En pantalla:**
  - El mostrador de mármol gira con productos 3D hechos con fotos reales.
  - Cuando se dice "en la mano", la cámara se acerca al producto del frente.
- **Sonido:** un "vista" suave en el acercamiento.

## 3 · Catálogo

- **Voz:** ¡Una gran variedad de productos, en quince pasillos, del almacén a la perfumería!
- **En pantalla:**
  - "Una gran **variedad** de productos": cada letra de "variedad" cae con su propio rebote, en oro.
  - Entran los quince pasillos, uno empujando al otro.
  - La vitrina muestra el Almacén y después la Perfumería.
- **Sonido:** brillo en "variedad"; clics en los pasillos.

## 4 · Buscar

- **Voz:** Escribí las primeras letras, elegí de la lista, ¡y agregalo al ticket con un solo toque!
- **En pantalla:**
  - El celular muestra el buscador nuevo: la lista de sugerencias, con las letras que coinciden en rojo.
  - Dos toques en "Agregar".
- **Sonido:** toque y "agregar".

## 5 · El ticket

- **Voz:** ¡Y el ticket se arma solito! Con las promociones aplicadas y el total al instante.
- **En pantalla:**
  - El ticket se imprime línea por línea.
  - Se marca la promo.
  - El total se ilumina.
- **Sonido:** impresora térmica; caja registradora ("¡ka-ching!") en el total.

## 6 · Registro

- **Voz:** La primera vez ponés tu nombre, tu DNI, tu número de celular y tu domicilio, ¡y queda guardado en tu teléfono!
- **En pantalla:**
  - La ficha de datos se completa campo por campo: nombre, DNI, celular y domicilio.
  - Aparece "Guardado en tu teléfono".

## 7 · Envío

- **Voz:** Lo enviás al negocio, ¡y te avisamos por WhatsApp apenas esté listo para retirar!
- **En pantalla:**
  - Toque en "Enviar pedido".
  - Llega el mensaje de WhatsApp.
  - Aparece el aviso "¡Tu pedido está listo para retirar!".
- **Sonido:** envío, notificación y campanita de "listo".

## 8 · Pedidos en AGL

- **Voz:** Del otro lado, el negocio recibe tu pedido en AGL: el ticket, con todos tus datos. ¡Un toque y queda listo!
- **En pantalla:**
  - Aparece el aviso dorado "Pedido nuevo · Ana Pérez" sobre la notebook con AGL abierto en "Pedidos".
  - La cámara se acerca al ticket: nombre, apellido, DNI, celular, domicilio y localidad.
  - Un toque en "¡Pedido Listo!" y cae el sello "¡LISTO!".
- **Sonido:** pedido nuevo, vista, toque y campanita de "listo".

## 9 · Ofertas

- **Voz:** ¡Ofertas todas las semanas! Y precios por cantidad, que el ticket aplica solo.
- **En pantalla:** afiches de ofertas sobre terciopelo y etiquetas de precio por cantidad.

## 10 · Temas y fechas especiales

- **Voz:** ¿De día o de noche? ¡Como más te guste! Y en cada fecha especial, ¡la página se viste de fiesta!
- **En pantalla:**
  - Modo claro y modo oscuro.
  - Desfilan Navidad, 25 de Mayo y Halloween.
  - Los adornos 3D de cada fecha.

## 11 · El panel del negocio (AGL)

- **Voz:** Desde su panel, el negocio cambia precios y ofertas al toque, ¡y sube fotos que se recortan solas y aparecen en tres dimensiones!
- **En pantalla:**
  - El panel AGL: precios, foto nueva y su recorte automático.
  - La foto se vuelve un producto 3D.
- **Sonido:** obturador de cámara en "fotos".

## 12 · Dónde estamos

- **Voz:** ¡Te esperamos en Las Catitas, en Emilio Civit 93, y en La Dormida, en Remo Falsiani 55!
- **En pantalla:** mapa con los dos pines, que caen cuando se nombra cada sucursal.

## 13 · Cierre

- **Voz:** San Benito, tu mejor elección. ¡Entrá ya y conocé la nueva página!
- **En pantalla:**
  - "San Benito" en grande y "Tu mejor elección".
  - Elegí · Armá tu ticket · Retirá.
  - El botón dorado "¡Entrá y conocé la nueva página!".
  - Las dos direcciones.
- **Sonido:** impacto de cine en el logo, brillos y cadencia final de la música.

---

## Recursos visuales en todo el video

1. Títulos que se revelan desde una máscara.
2. Movimientos encadenados: lo que entra empuja a lo que estaba.
3. La cámara sigue lo importante.
4. Un objeto se transforma para presentar la escena siguiente.
5. Entradas sincronizadas con la voz.

Además:

- Destello anamórfico dorado y fuga de luz cálida en cada corte.
- Subtítulos animados.
- Gradación de color final.
