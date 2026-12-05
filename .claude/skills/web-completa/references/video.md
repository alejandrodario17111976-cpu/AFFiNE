# Video de presentación (Remotion)

Un video de ~2 minutos que muestra la página como si alguien la usara en un celular y una
notebook realistas, con voz en off alegre, música original y subtítulos. Dos formatos con la
misma composición: horizontal 1920×1080 y vertical 1080×1920 (para estados e historias).

## Estructura de escenas (una idea por escena, cortes en el tiempo de la música)
Apertura (nombre + eslogan) → mostrador 3D → catálogo (cantidad de productos y pasillos) →
buscar y agregar → ficha → seguir comprando → ticket que se imprime → registro con datos →
cómo recibe y paga + envío por WhatsApp y aviso de "listo" → bandeja de pedidos en AGL →
ofertas → especial del día → bebidas → modo claro/oscuro y fechas especiales → AGL (precios,
foto que se recorta sola y se vuelve 3D) → opiniones → ubicación → cierre con la dirección web.

## Pipeline
1. **Capturas** del sitio con Playwright (scripts por sección), sin temporada, en el tema que
   luzca más (la vitrina de bebidas, en oscuro).
2. **Guion**: una frase por escena, en el idioma del negocio, entusiasta y concreta. Palabras
   clave por frase (cuando la voz nombra algo, ese algo entra en escena en ese cuadro).
3. **Voz**: Piper (voz es_AR "daniela" para rioplatense) con varias tomas por frase; Whisper
   transcribe cada toma y se queda la que mejor se entiende; marca el cuadro de cada palabra
   clave. Si Whisper oye mal una palabra, cambiá la frase por sinónimos más claros. Con voz
   grabada por una persona, se usa esa y Whisper solo mide los tiempos.
4. **Línea de tiempo** (`linea.json`): duración de cada escena redondeada a medios compases de la
   música, momentos clave, pistas de voz y subtítulos (también `.srt`).
5. **Música** original de N compases estirada en compases enteros hasta el largo total; efectos
   (clics, impresora, campana, brillos) en los cuadros de cada momento; mezcla a -14 LUFS y -1
   dBTP con la música que baja cuando habla la voz.
6. **Render** con `--concurrency=1` y `--gl=swangle` (sin placa de video: con varios procesos
   aparecen cuadros rotos). Control automático de cuadros rotos, negros o congelados.
7. **Copias para compartir** (H.264 CRF 23, AAC 192k, `+faststart`, ~55 MB) y entregarlas como
   archivo al dueño.

## Recursos de animación del video
Títulos que se revelan desde una máscara; lo que entra empuja a lo que estaba; la cámara sigue
lo importante; un objeto se transforma en el siguiente (ticket → ficha de datos → celular);
pastillas doradas que entran con un saltito cuando la voz las nombra; transiciones de fuga de
luz cálida y zoom con desenfoque en los momentos fuertes.
