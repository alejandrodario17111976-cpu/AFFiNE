---
name: tienda-web-local
description: >-
  Receta completa para hacer la página web de un negocio de barrio (almacén, kiosco, despensa,
  verdulería, rotisería, bazar, perfumería, mayorista) con catálogo, productos en 3D, vitrinas
  de ofertas y bebidas, ticket de pedido por WhatsApp con retiro o envío, panel de administración
  (AGL) para cambiar precios y fotos sin programar, modo oscuro, fechas especiales, animaciones
  de primer nivel, SEO local y video de presentación. Usala SIEMPRE que alguien pida una página,
  tienda online, catálogo, carta, lista de precios web, "web para mi negocio", "que los clientes
  pidan por WhatsApp", un panel para editar productos/precios, o mejorar una página de ese tipo,
  aunque no diga "skill" ni nombre estas partes. Also use it for any small-business storefront,
  online catalog, WhatsApp ordering site, local shop website or admin panel for prices, in
  Spanish or English.
---

# Tienda web local, con todo

Esta skill condensa lo aprendido haciendo la página de un almacén real (San Benito, Mendoza): una
tienda que se ve de primera, que el dueño puede manejar desde el celular y que convierte visitas
en pedidos por WhatsApp. Sirve para cualquier negocio parecido: cambiás marca, rubro y datos.

La persona que pide estas páginas suele ser el dueño del negocio: no programa, trabaja desde el
celular y escribe como habla. Eso define casi todo lo de abajo: la página tiene que ser hermosa
y clarísima para sus clientes, y el panel tiene que ser fácil para él.

## Cómo trabajar con el dueño

- **Hablale en su idioma y su registro** (en Argentina: castellano rioplatense, con voseo). Nada
  de jerga: decí "la foto queda recortada" y no "le saco el alpha". Contá resultados en términos
  de lo que va a ver en la página.
- **No le pidas contraseñas, claves ni tokens por el chat.** Si algo necesita una clave, decile
  dónde cargarla él.
- **Mandale lo que tiene que ver** (capturas, video, enlace a la página) en vez de describirlo.
- **Preguntá solo lo que cambia el resultado** y que no se puede deducir: nombre del negocio,
  sucursales con dirección, WhatsApp, horarios, formas de pago, costo de envío, colores o logo si
  tiene. Lo demás, decidilo bien y contale qué decidiste.
- **Nunca inventes datos que el cliente final va a creer**: opiniones, estrellas, precios,
  "más vendido", stock. Si falta algo, dejalo vacío o marcalo como pendiente.

## La receta (en este orden)

1. **Datos primero.** Armá `tienda.json` con el modelo de `references/datos-y-agl.md` (negocio,
   apariencia, textos, secciones, categorías, productos, afiches). Si te pasa listas de precios en
   fotos, transcribilas a productos (nombre, presentación, precio, pasillo) y marcá duplicados.
   Partí de `assets/tienda.ejemplo.json`.
2. **Fotos de productos.** Buscalas, recortalas sin fondo y revisalas sobre fondo negro, blanco
   y verde antes de usarlas (`references/fotos.md`). Una foto mala arruina una tienda linda.
3. **Sistema de diseño.** Tokens de color con un solo lugar de verdad, dos tipografías y una
   tercera para el ticket, texturas reales, modo claro/oscuro y fechas especiales
   (`references/diseno.md`).
4. **Secciones de la tienda.** Encabezado, portada, avisos, especial del día, vitrina de ofertas,
   vitrina de bebidas, pasillos, catálogo con buscador, ficha del producto, ticket, cómo comprar,
   afiches, opiniones y contacto (`references/secciones.md`). Cada una con su animación
   (`references/animaciones.md`).
5. **Pedido de punta a punta.** Ticket → datos del cliente → cómo lo recibe (retiro por sucursal o
   envío con costo) → cómo paga → WhatsApp con el mensaje armado; y del lado del negocio, la
   bandeja de pedidos (`references/pedidos.md`).
6. **Panel AGL.** Todo lo que el dueño quiera cambiar se cambia desde ahí, sin tocar código
   (`references/datos-y-agl.md`).
7. **Calidad.** Probá en celular (390×844) y computadora (1366×900), claro y oscuro, con
   capturas; control de accesibilidad, errores de consola, SEO local (`references/publicar.md`).
8. **Publicar** y dejar el código guardado (`references/publicar.md`).
9. **Video de presentación** si lo pide (`references/video.md`).

No hace falta hacerlo todo de una: si pide algo puntual ("una vitrina para las bebidas", "que se
pueda elegir sucursal"), andá directo a la guía de esa parte. Pero cuidá siempre que lo nuevo
respete el sistema de diseño, se pueda editar en AGL y funcione en el celular.

## Principios que no se negocian (y por qué)

**Celular primero.** Casi todos los clientes entran desde el teléfono, con una mano. Botones de
44 px o más, nada de interacciones que dependan del mouse, lo importante (precio, Agregar, ticket)
siempre a mano. Probá a 390 px de ancho antes que en la computadora.

**Una sola fuente de datos.** La página se dibuja desde `tienda.json`; nada de precios o textos
escritos a mano en los componentes. Así AGL puede cambiar cualquier cosa y el sitio público, la
vista previa y el video usan lo mismo.

**Todo campo nuevo pasa por la validación.** Cada vez que agregás un dato (por ejemplo, costo de
envío o el orden de una vitrina), sumalo al tipo, a `validar.ts` (con valor por defecto para los
datos viejos), al editor de AGL y a quien lo use. Si te olvidás de la validación, el dato se
pierde la primera vez que el dueño guarda.

**El panel es parte del producto.** Si el dueño no puede cambiarlo solo, no está terminado. Cada
vitrina, texto, color, costo o sección nueva lleva su lugar en AGL.

**Lo que se ve tiene que ser verdad.** Fotos generadas o de catálogo genérico se marcan "Imagen
ilustrativa". Sin opiniones inventadas: la sección de opiniones arranca vacía e invita a opinar.

**Animación con intención.** Cada movimiento explica algo (de dónde viene, adónde va, qué cambió) y
dura poco. Respetá "reducir movimiento" del sistema. Ver `references/animaciones.md`.

**3D liviano.** Un solo Canvas compartido para toda la página, sólidos armados a partir de la
foto, carga perezosa y calidad que baja sola en teléfonos lentos. Si el 3D no puede, se ve la
foto: nunca un hueco.

**Accesible y encontrable.** Textos con contraste, botones con nombre, foco visible, `lang` en la
página, datos estructurados de Google por sucursal. Ver `references/publicar.md`.

**Seguridad básica.** El PIN de AGL nunca va al repositorio: solo su huella (PBKDF2) en un archivo
ignorado. Los datos de clientes y pedidos no se suben al repositorio. Los precios y el costo del
envío los pone el negocio del lado del servidor, nunca los manda el cliente.

## Stack recomendado

- **Next.js** (App Router) + **React 19** + **TypeScript** + **Tailwind CSS v4** (tokens en
  `@theme`, consultas de contenedor `@container`). Antes de escribir código de Next, leé la guía
  que trae el paquete en `node_modules/next/dist/docs/`: las versiones nuevas cambian APIs.
- **Motion** (`motion/react`) para microinteracciones y paneles; **GSAP** + SplitText +
  ScrollTrigger para revelar textos y escenas con scroll; **Lenis** para el scroll suave.
- **React Three Fiber** + **drei** (`View`) para el 3D; three.js.
- Fuentes con **@fontsource-variable** (o Google Fonts si la página va a claude.ai).
- Pruebas visuales con **Playwright** (capturas) y **axe-core** (accesibilidad).
- Publicación: página de claude.ai (artifact con capacidades de base de datos para pedidos) y/o
  sitio público estático (Netlify, Vercel, GitHub Pages). Ver `references/publicar.md`.

## Estructura de carpetas que funciona

```
src/
  app/            layout, page (tienda), admin (AGL), acciones de pedidos
  components/
    tienda/       Tienda, Encabezado, Portada, VitrinaOfertas, VitrinaBebidas, Pasillos,
                  TarjetaProducto, FichaProducto, Ticket, carrito, ComoComprar, Valoracion…
    escena/       Escena3D (Canvas compartido), Producto3D, solido (foto → sólido)
    admin/        EditorAdmin (pestañas), Pedidos, Vista3D
  lib/            tipos, validar, formato, armar-pedido, vitrinas, temporadas, tema, sonidos…
data/             tienda.json, imagenes/, afiches/
vista-previa/     armado de la página de claude.ai (datos adentro del HTML)
scripts/          publicar el sitio público, capturas
```

Implementación de referencia (si estás en ese repositorio): `san-benito/` del repo AFFiNE. Ante la
duda sobre cómo resolver algo, mirá cómo está hecho ahí antes de inventar.

## Guías de detalle (leé la que toca)

| Necesitás… | Leé |
|---|---|
| Colores, letras, texturas, modo oscuro, fechas especiales, botones de vidrio | `references/diseno.md` |
| Cualquier animación, scroll, texto que aparece, 3D, sonidos | `references/animaciones.md` |
| Qué lleva cada sección y cómo se ve | `references/secciones.md` |
| Modelo de datos, validación, panel AGL, vitrinas editables, PIN | `references/datos-y-agl.md` |
| Ticket, entrega, pagos, mensaje de WhatsApp, bandeja de pedidos | `references/pedidos.md` |
| Conseguir, recortar y controlar fotos de productos | `references/fotos.md` |
| Publicar, SEO, accesibilidad, pruebas y checklist final | `references/publicar.md` |
| Video promocional con voz | `references/video.md` |

## Antes de decir "listo"

- [ ] Capturas en celular y computadora, modo claro y oscuro, de cada sección tocada; miralas vos.
- [ ] Cero errores en consola; control de accesibilidad sin fallas graves.
- [ ] El flujo de pedido completo probado (agregar → ticket → entrega → pago → WhatsApp).
- [ ] Lo nuevo se puede editar en AGL y sobrevive a "Guardar cambios" (validación).
- [ ] Si la página publicada se editó desde AGL mientras trabajabas, traé esos cambios antes de
      volver a publicar: nunca pises lo que guardó el dueño.
- [ ] Código guardado (commit y push) y página publicada; enlace al dueño.
- [ ] Mensaje final corto, en su idioma: qué cambió, cómo lo usa, qué falta o depende de él.
