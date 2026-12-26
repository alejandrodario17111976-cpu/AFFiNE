# Cómo seguir con San Benito en una sesión nueva

Resumen de lo hecho y de cómo se trabaja, para que una sesión nueva arranque sin perder nada.

## Quién pide y cómo hablarle
El dueño de San Benito (almacén con sucursales en Las Catitas y La Dormida, Mendoza). No programa,
trabaja desde el celular y escribe en castellano rioplatense: respondé igual, sin jerga, y mandá
capturas o videos en vez de describir. Nunca le pidas claves por el chat.

## Dónde está todo
- Código de la tienda: `san-benito/` (Next.js + React + Tailwind v4 + R3F/drei + Motion + GSAP
  + Lenis). Video: `remotion/`. Skill general de páginas web: `.claude/skills/web-completa/`
  (leela antes de tocar diseño, animaciones, secciones o el panel).
- Rama de trabajo: `claude/remotion-setup-dwtzlf`. Rama del sitio público: `pagina-san-benito`
  (la despliega Hostinger sola en cada push; tarda menos de un minuto).
- Tienda en claude.ai (con AGL y pedidos): https://claude.ai/artifact/MFV5Bm52B73549uRyTnPmw
- **Sitio público: https://sanbenitomza.com** (desde el 20/12/2026). Hostinger, plan «Ilimitado» de
  hosting compartido por 12 meses (vence en diciembre de 2027), servidor en Sudamérica (Brasil),
  dominio `sanbenitomza.com` gratis el primer año. hPanel → Sitios web → sanbenitomza.com →
  Git: repositorio AFFiNE, rama `pagina-san-benito`, carpeta `/` → `public_html`, despliegue
  automático (app de GitHub de Hostinger). El dueño tiene que verificar el correo del registro del
  dominio. La tarea diaria (22:52 Mendoza) sube lo de AGL a esa rama y Hostinger lo publica.
  - Lo arma `construir.mjs` en modo público: `index.html` con `tienda.js?v=<huella>` y
    `estilos.css?v=<huella>` (Hostinger guarda esos archivos 7 días en el navegador), `404.html`,
    `.htaccess` (404 propia, sin listar carpetas, `/api/opiniones` → `api/opiniones.php`,
    `/netlify/` cerrado) y `api/opiniones.php`.
  - «Tu opinión» en Hostinger: `vista-previa/funciones/opiniones.php` (mismo contrato que la
    función de Netlify). Guarda en `opiniones-san-benito/` **afuera de public_html** (un nivel
    arriba, en la carpeta del dominio): `opiniones.csv` (cada opinión, se abre con Excel o Sheets;
    el dueño la baja desde hPanel → Administrador de archivos), `resumen.json`, `limites.json`
    (4 por día por conexión; el CDN pasa la IP real en REMOTE_ADDR y no se puede falsear) y
    `sal.txt`. Pruebas: encabezado `x-prueba: 1` al mandar y `?prueba=1` al leer (carpeta
    `prueba/`). El 20/12 se mandaron 2 opiniones de prueba ahí; el conteo real quedó en 0.
  - El formulario solo manda a Formularios de Netlify si está en `*.netlify.app` (en Hostinger un
    POST a `/` devuelve 200 con la página y parecía enviado sin guardarse).
  - **Pedidos de sanbenitomza.com → AGL (20/12)**. Antes solo salían por WhatsApp y no llegaban a
    AGL. Ahora, al mandar por WhatsApp (ticket o botón flotante), la página también los guarda en
    segundo plano (`src/components/tienda/pedido-web.ts`, solo si el armado puso `PEDIDOS_WEB=1`)
    en `api/pedidos.php` (`vista-previa/funciones/pedidos.php`), con el **mismo número** del
    mensaje (ahora con dos cifras al azar al final: `261220-153847`). El PHP recalcula precios y
    total con el catálogo que le pone el armado (igual que `armarLineas`), tope de 20 cada 10 min y
    150 por día por conexión (alto a propósito: en el celu muchos clientes comparten IP), y guarda en `pedidos-san-benito/pedidos.json` **afuera de public_html**
    (pruebas: `x-prueba: 1` → `prueba/`; el 20/12 quedó un pedido de prueba ahí).
  - AGL los lee con el **conector MCP «Pedidos San Benito»**: el mismo PHP en
    `/api/mcp/<llave>` (JSON-RPC, herramientas `ver_pedidos` y `cambiar_estado_pedido`; probado con
    el cliente oficial de MCP). En el repositorio solo está la huella SHA-256 de la llave
    (`funciones/mcp-huella.txt`); la llave está en la base de la página de claude.ai, documento
    `pedidos/conector-web` (lo leen solo la dueña y los editores) y en `vista-previa/.llave-mcp`
    (ignorado, se pierde con el contenedor). La página declara la capacidad
    `mcp: {servers: [{server: "Pedidos San Benito", tools: [ver_pedidos, cambiar_estado_pedido]}]}`
    además de artifact, assets, db (2 reglas) y user: **si se vuelve a publicar con `capabilities`,
    incluirla**. Sin el conector, AGL → Pedidos muestra los pasos y el enlace para copiar
    (`claude.ai/customize/connectors` → «Agregar conector personalizado»). Los pedidos de la web
    llevan `origen: "web"` y la tarjeta dice «desde sanbenitomza.com». Para cambiar la llave:
    generar otra, guardar su huella en `mcp-huella.txt`, actualizar `pedidos/conector-web` y que el
    dueño cambie la dirección del conector.
  - **Vidrio de visión (24/12)**: el dueño pidió el vidrio de una referencia estilo visionOS
    (esmerilado, mate y translúcido) en botones, menús y todo lo que ya era liquid glass, **con el
    color de antes**. `.vb-noche` y `.vb-claro` (globals.css) ahora llevan tinte azul de la marca +
    velo blanco en degradé (más claro arriba a la izquierda) + filo blanco de 1 px + desenfoque de
    24 px; se conservan destellos, reflejo, resplandor e imán. Menús (encabezado, pasillos, menú
    del botón +): clase `.panel-vidrio`, azul mate con tinte denso (94%) porque adentro del
    encabezado fijo Chrome no desenfoca lo de atrás (probado: el texto de Avisos se mezclaba). El
    elegido en el menú es una píldora blanca con letra oscura, como en la referencia. Las
    animaciones de entrada de esos menús terminan con `filter: none`. El botón + lleva
    `.boton-flotante` (tinte más oscuro porque flota sobre papel claro). Skill para otros chats:
    `.claude/skills/vidrio-vision/` (receta.css, efectos.js, demo.html).
  - **Tooltips y toast (24/12)**, de una lista del dueño (toast, modal, tooltip, skeleton, badge;
    safe triangle, radio interno y text-wrap: balance ya estaban del 15/12): `Ayudas.tsx`.
    `Ayudas` muestra un cartelito con el aria-label de cualquier botón que sea solo un ícono, al
    pasar el mouse (450 ms) o con el teclado; nunca al tocar; `data-ayuda` cambia el texto (vacío
    lo apaga). Montado en la tienda (las dos variantes) y en AGL. `Notificaciones` + `avisar()`:
    el carrito avisa «Agregaste … · Ver ticket» si el ticket está cerrado (celu: arriba, bajo el
    encabezado; compu: abajo al centro; se va a los 2,6 s; un solo aviso que se reemplaza).
    `avisar(texto, accion?, { duracion, icono })` cambia cuánto dura y suma la tacita («cafe»).
  - **Pestaña que extraña al cliente (26/12)**, `Visibilidad.tsx` (Page Visibility API, montado
    en las dos variantes de la tienda): al irse a otra pestaña el título pasa a «¡Vuelve! tu café
    se enfría», los `link[rel~=icon]` muestran el icono triste (`favicon-triste.ts`, PNG de 64 px
    adentro del código, dibujado en `vista-previa/iconos/diseno-icono-triste.svg`; el 96 px está
    al lado) y se pausan los videos/audios que andaban y los efectos de sonido
    (`pausarSonidos()` suspende el AudioContext; la tienda no tiene música de fondo). Al volver
    se restaura todo, siguen solo los que andaban y sale «¡Volviste! Tu café sigue calentito»
    con resorte y tacita con vapor, 3 s. Solo reacciona al cambio (abrir en segundo plano no
    hace nada). En el artifact el título no se ve (está dentro de claude.ai), pero no molesta.
  - **Icono propio (24/12)**, pedido por el dueño en lugar del «mundito» y de la «N» de Next: «SB»
    en Cormorant Garamond 700 dorado (#e2c779) sobre azul lapislázuli, con aro dorado. Diseño en
    `vista-previa/iconos/diseno-icono.html` (también copiado en el Adobe Express del dueño, donde
    Express cambió la letra por Georgia). Archivos en `vista-previa/iconos/` (96, 180, 192, 512 y
    512 «maskable» sin aro) y `src/app/favicon.ico` (16/32/48, versión sin aro y letras grandes);
    el armado los copia y escribe `manifest.webmanifest` (el .htaccess le da su tipo).
  - **Pantalla de carga (24/12)**: mientras baja `tienda.js` (2 MB), dentro de `#raiz` se ve
    `esqueletoCarga()` de `vista-previa/pagina.mjs`: bloques grises en el lugar exacto del
    encabezado, Avisos (alto según el texto), dato, título, eslogan, texto y botones (en la compu
    también pasillos y la bandeja), medidos de la portada real en 390×664 y 1366×900, con un brillo
    que los recorre de izquierda a derecha cada 1,4 s (solo CSS, quieto con «reducir movimiento»).
    React la reemplaza al dibujar. `.esqueleto` (globals.css) usa el mismo brillo claro.
  - Google (20/12): `robots.txt` (cierra `/api/`), `sitemap.xml` y la etiqueta de verificación de
    Google Search Console (código en `vista-previa/google-verificacion.txt`; el armado la pone sola
    en el `<head>`). El dueño verifica en Search Console, carga el sitemap y pide la indexación.
- Sitio viejo: https://san-benito-web.netlify.app (Netlify sin crédito; quedó en una versión vieja).

## Cómo publicar (sin pisar lo que el dueño guardó desde AGL)
1. `get_artifact` de la página: si la versión no es la última que publicaste vos, leerla
   (`read_artifact`) y fusionar los productos/fotos que el dueño cambió en `datos-tienda`.
2. `DATOS_TIENDA=<datos fusionados> node vista-previa/construir.mjs` (desde el 24/12 escribe el
   documento completo con `<!doctype html>`, igual al que publica AGL) y publicar con
   `publish_files` (servidor claude-artifacts; antes `list_files`): `index.html`, `tienda.js`,
   `estilos.css` y fotos nuevas (`medios/imagenes/...`), con `base_version`. Las capacidades
   (artifact, assets, db, user, mcp) se conservan solas.
3. Sitio público: `node scripts/tienda-publica.mjs preparar`, `faltantes <html>` (bajar cada
   `/_blob/<id>` con Artifact `read path=<id>` a una carpeta), `publicar <html> <carpeta>`,
   `subir "<mensaje>"`.
4. Commit y push a la rama de trabajo.

## Reglas
- El PIN de AGL nunca va al repo: solo su huella en `vista-previa/.clave-agl` (ignorado).
- Nada de datos de clientes ni pedidos en el repo. Nada de opiniones inventadas.
- Cada dato nuevo: tipo (`lib/tipos.ts`) + `lib/validar.ts` + editor en AGL.
- Probar con Playwright en 390×844 y 1366×900, claro y oscuro, antes de entregar.
- Efectos de botones y página (vidrio con destellos, luz que sigue al dedo, glow, imán, chispas,
  destello del precio, texto que rueda, border draw, tarjetas que suben): **se quedan**. El 15/12 se
  sacaron todos y el dueño pidió volver a ponerlos el mismo día. No sacar efectos que él pidió sin
  preguntarle antes cuál le molesta.
- Fotos de productos: no tocarlas ni regenerarlas (pedido del dueño, 13/12).

## Hecho hasta ahora (lo más reciente)
- **Ronda del 20/12** (artifact v92 y siguientes, sanbenitomza.com):
  - Listas del 20/12: 24 precios y 42 productos nuevos (28 con foto; scripts en el scratchpad
    `catalogo8/`). «Tomate» del cartel = Tomate perita ($850, el dueño lo dejó sin stock en AGL);
    «Cebolla» → «Cebolla chica» $450 y «Cebolla de primera» → «Cebolla grande» $750 (a confirmar);
    Ananá $2.500 «de $2.500 a $3.500 según tamaño». **Chocolate $6.600 y Bon o Bon $8.990 quedaron
    ocultos** hasta saber la presentación. Las cervezas nuevas llevan «Beber con moderación…».
  - Envío a domicilio: `negocio.envioDomicilio` (interruptor en AGL → Datos del negocio, apagado).
  - Refrescos: el arco sigue al dedo con la física de los helados (`moverMotor` en VitrinaBebidas).
    Helados: − y + del balde de adelante; el giro espera 3,5 s después de agregar.
  - Vista previa al compartir: `lib/compartir.mjs` (título < 60, descripción < 150; editables en
    AGL → Textos), `vista-previa/miniatura.jpg` 1200×630 con `?v=<huella>`; también en `404.html`.
  - Navidad (`components/tienda/Navidad.tsx`): nieve detrás del texto de la portada, cuenta
    regresiva con números que se dan vuelta y papelitos rojos y dorados al agregar. El calendario de
    Adviento (con su caja de regalo) se hizo y **el dueño pidió sacarlo** el 20/12: no volver a ponerlo.
  - 5 principios de animación en `lib/movimiento.ts` (curva 0.22,1,0.36,1; 60 ms entre tarjetas;
    0,96 al apretar en 80 ms — `PRESION` + regla CSS `@keyframes presion`; seguimiento de 8 px;
    rebote a 1,04 con resorte 300/20).
  - Gestos del celular (`components/tienda/Gestos.tsx`): ficha como hoja que se arrastra (mitad,
    entera, cerrar), deslizar para quitar renglones del ticket con «Deshacer», tirar para actualizar
    en Pedidos de AGL, afiche que se cierra bajándolo y botón flotante «+» (de vidrio líquido
    `vb vb-noche`, como los del encabezado: lo pidió el dueño), en celu y compu, con la cantidad del
    ticket. Se abre como menú: **«Enviar mi pedido por WhatsApp»** (dorado; hace lo mismo que el
    WhatsApp del ticket con `pedido-whatsapp.ts`: si faltan los datos o dónde retira, abre el ticket;
    con el ticket vacío queda apagado y dice «Primero agregá productos al ticket»), «Escribinos por
    WhatsApp» (solo el chat), «Buscar un producto» y «Ver mi ticket». El 20/12 el dueño aclaró que
    quería los botones de antes **más** el de enviar: no volver al botón de un solo toque.
  - **Al mandar el pedido por WhatsApp el ticket queda vacío** (pedido del dueño, 20/12), con un
    aviso «Deshacer» por si WhatsApp no se abrió (`reponer` en el carrito).
- Vitrina 3D de bebidas (curva que se desliza + detalle del color de la bebida) y vitrina de
  ofertas; en AGL, pestañas «Vitrina de ofertas» y «Vitrina de bebidas» para ordenar, sacar,
  agregar y editar (campo `vitrinas` de cada producto; lógica en `lib/vitrinas.ts`).
- Ticket: «¿Cómo recibís tu pedido?» con retiro en Las Catitas / La Dormida o envío a domicilio
  ($5.000, editable en AGL → Datos del negocio); va en el pedido, el WhatsApp y la bandeja.
- Precios de la lista actualizados; sillas por juego de 6; tinturas Nantyr con 43 tonos.
- Listas del 10/12 (verdulería, Monster, almacén/fiambres/lácteos y limpieza/perfumería/hogar):
  9 precios cambiados y 48 productos nuevos (388 en total), 44 con foto de tiendas online
  recortada. Sin foto: mate cocido Rosamonte, salame Milán Fox, queso Reggiano Punta del Agua y
  ricotta Tío Pujio. El "Tomate" del afiche quedó como el «Tomate perita» que ya estaba ($1.690).
- Lista del 11/12 (Vim, Sedal, Dove, Granby, Ala, Skip, Comfort): 17 productos nuevos con foto
  (405 en total). Se partió de la versión que el dueño guardó desde AGL (foto propia del Monster).
- Carteles del 12/12 (autoservicio y verdulería): Goggi, Milán Cate, papa y tomate perita (con
  promo de 2 kg), «Pimiento» pasó a «Pimiento verde»; 10 nuevos (415 en total). Sin foto: queso
  barra Las Tres Niñas Danbo y mortadela bocha 254 (en internet solo aparecen de otras marcas).
- Listas del 13/12 y combos de Navidad: 5 precios (salchichas Granja Iris, pan de miga x 100,
  repasador común con 2 x $1.500, orégano x kg, Doña Norita 4,5 L) y 28 nuevos (443 en total),
  con pasillo nuevo «Promos de Navidad» (5 combos). Fotos recortadas con Adobe (Photoshop API vía
  el conector; hosts at.adobe.com, acp-aep-cs-blobstore-prod-va6-data.adobe.io y
  photoshop-api.adobe.io habilitados en el entorno). Sin foto: Upalala (4), Xulu, Ginkgo Modelife,
  Mary Bosques (2), Doña Norita 900 ml, hilo choricero, merengue. «Azúcar $9.990» sin aplicar
  (falta saber la presentación).
- Lo más vendido primero: `lib/ventas.ts`. La góndola, el buscador y la tienda suiza ordenan por
  la lista «Más vendidos» de AGL (`masVendido`) y después por unidades pedidas (`vendidos`, que AGL
  cuenta de los pedidos cada vez que se guarda).
- Adobe (13/12): con el conector de Adobe se recortaron las fotos nuevas y se bajaron 15 modelos 3D
  gratis de Adobe Stock (ver `scripts/adornos-3d/adobe-stock/LEEME.md`). Usos: bastón de caramelo y
  copo dorado en los colgantes de Navidad de la portada, y la escena «Combos de Navidad» del video
  (142 s, 20 escenas). El dueño pidió **no tocar las fotos de productos que ya estaban ni el diseño**:
  los recursos de Adobe van solo para adornos y video.
- Ronda del 15/12 (artifact v88): en v87 se sacaron todos los efectos de botones; el dueño pidió
  volver a ponerlos y en v88 están todos de nuevo (`lib/vidrio-botones.ts`, `Chispas`, destello,
  text roll, border draw), junto con lo nuevo de esa ronda. Estados vacíos con
  salida (búsqueda sin resultados con «Preguntar por WhatsApp», ticket vacío, pedidos de AGL),
  siluetas de carga (`FotoConCarga.tsx`, pedidos, helados), validación campo por campo del registro
  (`lib/clientes.ts` → `errorDeCampo`), 404 con salida (`app/not-found.tsx` y `dist/404.html` de la
  tienda pública) y aviso para `#producto=` que ya no existe, aviso «Sin conexión»
  (`SinConexion.tsx`). Texturas grano/pirita en WebP sin pérdida; adornos a 180 px de ancho (el
  doble de lo que se ven). Las fotos de productos no se tocaron.
- **Promos de Navidad** (15/12, a pedido con un video de referencia de un menú que «se arma solo»):
  franja «Navidad» en la tienda (`NavidadDestacada`, debajo de la portada, enlace «Navidad» en el
  menú) y apartado a pantalla completa (`PromosNavidad.tsx`, se abre con `#promos-navidad` o
  `#promos-navidad=3`). Cada combo es una sección que no se desplaza libre: rueda, dedo, flechas,
  pestañas N.º 1–5 o la flecha de abajo pasan de a uno. Al llegar, un video muestra cómo caen sobre
  la tabla el pan de miga, el fiambre y el queso, con un estallido de chispas doradas; a los 2 s
  aparece el texto (nombre, lo que trae, precio, cantidad y «Agregar al ticket»). Los videos y sus
  cuadros de inicio y fin están en `public/navidad` (n1…n5, `-h` compu 1920×1080 y `-v` celu
  1080×1440); se hacen con `remotion/scripts/navidad.sh` (composición `src/navidad/ArmadoNavidad.tsx`,
  ingredientes recortados en `remotion/public/navidad`, generados con Figma y marcados «Imagen
  ilustrativa»). La relación combo→video está en `CLIPS` de `PromosNavidad.tsx`: un combo nuevo sin
  video se muestra con su foto. En AGL → Textos y secciones: interruptor «Promos de Navidad» y su
  título y texto.
  Ronda 2 (15/12): **modo claro y oscuro** (sigue al botón de la página y tiene su propio botón
  dentro del apartado): videos `-claro` con fondo crema `#efe7da` y los oscuros `#0a0d14`, con
  bordes del color del fondo; en el celu el texto va arriba y la escena abajo sin pisarse; en la
  compu, si la pantalla es menos ancha que 16:9, el video se achica a la derecha. En la franja de la
  tienda, las pastillas N.º 1–5 **muestran cada promo ahí mismo** (se arma, precio, cantidad,
  agregar) y «Verlas en pantalla completa» abre el apartado.
- Video (11/12): escena de los helados filmada cuadro por cuadro y «16 pasillos»; 134 s, 4 versiones
  en remotion/out/sanbenito (cine y clásicas), control de calidad sin cuadros rotos.
- Hosting (20/12): el dueño contrató Hostinger «Ilimitado» (hosting compartido, más barato que el
  VPS) con el dominio sanbenitomza.com; ver «Dónde está todo».
- 8 fotos ilustrativas generadas con Figma; ficha del negocio para Google (JSON-LD por
  sucursal); accesibilidad sin fallas graves.
- Video de presentación (horizontal y vertical, ~2 min) con escena de bebidas; pipeline en
  `remotion/README.md`.

## Revisión de diseño con criterio (6/12) — DESHECHA
Se probó una pasada con reglas estrictas (avisos en minúscula, sin polvo dorado, sin estrellas en
"Dejanos tu opinión", textos más concretos). Al dueño **no le gustó ("faltan cosas")** y se volvió
al diseño anterior (código de `20791f4`). No volver a aplicar esos cambios sin que lo pida. Las
reglas quedaron en la skill web-completa como guía, pero este diseño se respeta como está.

## Pendiente o a confirmar
- Presentación de «Chocolate $6.600» y «Bon o Bon $8.990» (cargados ocultos), y si las cebollas
  están bien asignadas. Sin foto todavía: esencia de pan dulce 120 cc, crocante Caviwax, fruta
  escurrida Dolce, almidón Jumala y Simiente, queso Tybo Orcovi, sardo Punta del Agua, grasa bovina.
- El video de presentación todavía dice «san-benito-web.netlify.app» (escenas finales y narración):
  ofrecer cambiarlo a sanbenitomza.com.
- Avisarle al dueño, cerca de noviembre de 2027, que se renueva el hosting y el dominio.
- jsoncut quedó configurado en `.mcp.json` pero necesita que el dueño inicie sesión (conector en
  claude.ai) o cargue `JSONCUT_API_KEY` en el entorno.
- El video todavía no muestra los botones de entrega del ticket.
- Unos 37 productos siguen sin foto (marcas regionales sin fotos públicas).
