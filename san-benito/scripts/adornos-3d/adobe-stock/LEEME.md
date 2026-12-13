# Modelos 3D de Adobe Stock (licencia gratuita)

Modelos 3D gratis de Adobe Stock, licenciados con la cuenta del dueño a través del conector de Adobe
(13/12): bastón de caramelo (210882356), pino (270438917), copo dorado (395359948), regalo (172516539),
cucurucho (199461455), bocha de helado (230661525), cuchara de madera (182469430), canasto de compras
(213242450), medialuna (184728389), tomates (201384241), huevos (199460281), limón (184728982),
media naranja (191391156), morrón (197527875) y cupcake (215094325).

Los archivos originales (OBJ + texturas PBR) no van al repositorio: la licencia permite usarlos en la
página y el video, no redistribuirlos sueltos. Acá queda cómo se convierten en imágenes:

1. Bajar cada modelo (Adobe Stock → licenciar → descargar el .zip) y descomprimirlo en `modelos/<nombre>/`.
2. `python3 manifiesto.py` arma `manifiesto.json` con las texturas de cada material (color, normal,
   rugosidad, metal).
3. Servir la carpeta (`python3 -m http.server 8770`), con `three` enlazado desde `node_modules`, y
   `node sacar.cjs [nombres] [cuadros]`: una foto de cada modelo (`fotos/`) y, si se pide, una vuelta
   completa (`vueltas/<nombre>/`). `ajustes.json` fija el ángulo y, para el regalo, el color.

Se usan en: `public/adornos/baston-caramelo.webp` y `copo-oro.webp` (colgantes de Navidad de la
portada) y `remotion/public/sanbenito/3d/` (escena «Combos de Navidad» del video: vueltas de 48 cuadros
y fotos fijas de todos los modelos).
