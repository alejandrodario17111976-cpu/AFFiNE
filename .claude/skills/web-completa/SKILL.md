---
name: web-completa
description: >-
  Skill general para hacer cualquier página web o app web de primer nivel, de punta a punta:
  tiendas y catálogos, almacenes y comercios, restaurantes y rotiserías, servicios con turnos,
  profesionales, empresas, landings, eventos, portfolios y herramientas o constructores de sitios.
  Trae el método completo: cómo hablar con el dueño, modelo de datos, sistema de diseño (colores,
  tipografías, texturas, modo oscuro, fechas especiales, botones de vidrio), animaciones (efecto
  cortina, scroll suave, microinteracciones, 3D), secciones, pedidos/reservas por WhatsApp, panel
  de administración para editar sin programar, fotos, SEO, accesibilidad, pruebas, publicación y
  video de presentación. Usala SIEMPRE que alguien pida hacer, rediseñar o mejorar una página,
  sitio, web, landing, tienda, catálogo, carta, app web o panel, aunque no lo diga con esas
  palabras ("quiero una web para mi negocio", "hacé que se vea más pro", "agregá una sección").
  Also for any website, web app, landing page, storefront or admin panel request.
---

# Web completa: cualquier página o app, de primer nivel

Esta skill junta lo aprendido haciendo sitios reales para dueños de negocios que no programan
(una tienda de almacén con 3D, pedidos por WhatsApp y panel propio; un constructor de sitios
gratuito). Sirve para cualquier tipo de sitio: elegís el tipo, tomás sus bloques y aplicás el
mismo sistema de diseño, animación y calidad.

## Cómo trabajar con quien pide la página

- **Hablale en su idioma y su registro** (en Argentina, rioplatense con voseo). Sin jerga: contá
  los resultados como lo que va a ver en la pantalla.
- **No le pidas contraseñas, claves ni tokens por el chat.** Si algo necesita una clave, decile
  dónde cargarla él.
- **Mostrá, no describas**: capturas, video, enlace a la página publicada.
- **Preguntá solo lo que cambia el resultado** y no podés deducir: nombre, rubro, qué tiene que
  lograr la página (vender, reservar, que llamen), datos de contacto, logo o colores. Lo demás
  decidilo bien y contale qué decidiste.
- **Nunca inventes lo que el visitante va a creer**: opiniones, estrellas, precios, cifras,
  clientes, premios. Si falta, queda vacío o pendiente.
- **Sus correcciones son ley para la próxima vez**: si te pidió un estilo (por ejemplo, botones
  de vidrio o el efecto cortina en todos los textos), aplicalo sin que lo repita.

## La receta (en este orden)

1. **Entender el objetivo y el tipo de sitio.** ¿Qué acción tiene que hacer el visitante
   (pedir, reservar, escribir, comprar, registrarse)? Elegí el tipo en
   `references/tipos-de-sitio.md` y tomá su lista de bloques.
2. **Contenido y datos primero.** Todo lo editable vive en un archivo de datos (JSON) con tipos y
   validación; los componentes lo leen. Modelo base en `references/panel-admin.md` y ejemplo de
   tienda en `assets/tienda.ejemplo.json`.
3. **Imágenes.** Conseguí, recortá y controlá cada foto (`references/fotos.md`).
4. **Sistema de diseño** con un solo lugar de verdad: tokens de color, dos tipografías con
   carácter, texturas reales, modo claro/oscuro, fechas especiales (`references/diseno.md`).
5. **Secciones** del tipo elegido, cada una con su animación (`references/animaciones.md`).
   Tiendas: `references/secciones-tienda.md`.
6. **La acción principal de punta a punta**: pedido, reserva, consulta o formulario, con el
   mensaje de WhatsApp armado y la bandeja del lado del dueño (`references/pedidos-y-reservas.md`).
7. **Panel de administración** para que el dueño cambie todo sin código
   (`references/panel-admin.md`).
8. **Calidad**: celular (390×844) y computadora (1366×900), claro y oscuro, con capturas;
   accesibilidad, consola sin errores, SEO (`references/publicar.md`).
9. **Publicar** y guardar el código (`references/publicar.md`).
10. **Video de presentación** si lo pide (`references/video.md`).

Si te piden algo puntual ("agregá una sección de turnos", "que el botón brille"), andá directo a
la guía de esa parte, pero respetá el sistema de diseño, que se pueda editar en el panel y que
funcione en el celular.

## Criterio de diseño (reglas del dueño, obligatorias)

Lo pidió explícitamente y vale para todo sitio: **calidad real de diseño, originalidad,
coherencia e identidad propia**, no "que parezca hecho por un humano" ni engañar detectores.

- No convertir la página en una plantilla genérica de IA. No abusar de degradados, sombras,
  brillos ni animaciones. No usar por sistema tarjetas con bordes redondeados.
- Nada decorativo sin función. Nada de textos comerciales genéricos ni frases típicas de IA.
- No repetir la misma estructura visual en todas las secciones. No sobrecargar. No forzar una
  simetría perfecta en todo.
- No inventar testimonios, estadísticas ni información. No agregar secciones innecesarias.
- **Antes de modificar, analizar el diseño existente y conservar lo que funciona**; no cambiar la
  identidad visual ni elementos que andan bien sin una razón concreta.
- Sí: personalidad y criterio, jerarquía tipográfica natural, espacios bien distribuidos, colores
  coherentes, textos claros, específicos y humanos, navegación intuitiva, detalles con sentido,
  experiencia profesional.
- **Escala de espaciado de 8 px** (lo pidió dos veces): márgenes, rellenos y separaciones en
  múltiplos de 8 (4 solo como medio paso), también en las secciones con medidas propias (ahí, en
  sus unidades de diseño). Radio interno = radio externo − relleno; `text-wrap: balance` en títulos.
- **En el celular el movimiento tiene que ser suave**: nada de saltos al soltar un arrastre (seguir
  con la velocidad del dedo y frenar con un resorte), giros automáticos más lentos que en la
  computadora y nada que repinte la pantalla entera en cada cuadro (cambios de color con capas
  que se funden por opacidad).

Cómo aplicarlo: auditá primero con capturas (celular y computadora, claro y oscuro), anotá cada
problema con la regla que rompe y su arreglo, corregí solo eso y dejá marcado el punto anterior
(commit y versión publicada) para volver si al dueño no le gusta. Detalle en
`references/diseno.md` → "Criterio y auditoría".

## Principios que no se negocian (y por qué)

**Celular primero.** La mayoría entra desde el teléfono, con una mano. Botones de 44 px o más,
nada que dependa del mouse, la acción principal siempre a mano. Diseñá y probá primero a 390 px.

**Una sola fuente de datos.** Nada de textos, precios o datos escritos a mano en componentes: así
el panel puede cambiarlo todo y el sitio, la vista previa y el video muestran lo mismo.

**Todo dato nuevo pasa por la validación.** Tipo + normalización con valor por defecto para datos
viejos + editor en el panel. Si falta la validación, el dato se pierde la primera vez que el dueño
guarda.

**El panel es parte del producto.** Lo que el dueño no puede cambiar solo, no está terminado.

**Lo que se ve tiene que ser verdad.** Imágenes generadas o genéricas, marcadas "Imagen
ilustrativa". Testimonios solo reales; la sección arranca vacía e invita a opinar.

**Animación con intención.** Cada movimiento explica algo y dura poco; todos los textos aparecen
con efecto cortina; se respeta "reducir movimiento".

**Liviano.** Un solo Canvas 3D compartido, carga perezosa, imágenes WebP, calidad que se adapta
al teléfono. Si algo pesado falla, se ve una alternativa: nunca un hueco.

**Accesible y encontrable.** Contraste, foco visible, botones con nombre, `lang`, datos
estructurados de Google con la dirección y el contacto reales.

**Seguridad básica.** Claves y PIN fuera del repositorio (solo huellas PBKDF2 en archivos
ignorados); datos de clientes fuera del repositorio; el servidor recalcula precios y totales.

## Stack recomendado

- **Next.js** (App Router) + **React 19** + **TypeScript** + **Tailwind CSS v4** (tokens en
  `@theme`, `@container`). Antes de escribir código de Next, leé la guía que trae el paquete en
  `node_modules/next/dist/docs/`: las versiones nuevas cambian APIs.
- **Motion** (microinteracciones, paneles), **GSAP** + SplitText + ScrollTrigger (textos y
  escenas con scroll), **Lenis** (scroll suave).
- **React Three Fiber** + **drei** (`View`) si hay 3D.
- Fuentes de Google Fonts o @fontsource-variable.
- **Playwright** (capturas y pruebas) y **axe-core** (accesibilidad).
- Para algo chico y estático (una landing, una tarjeta), un HTML con Tailwind y GSAP alcanza:
  no armes un proyecto Next si no hace falta.

## Estructura de carpetas que funciona

```
src/
  app/            layout, página pública, panel (admin), acciones del servidor
  components/
    sitio/        Encabezado, Portada, secciones del tipo de sitio, Pie
    escena/       Canvas 3D compartido y piezas 3D (si hay)
    admin/        Editor del panel con pestañas, bandejas (pedidos, turnos)
  lib/            tipos, validar, formato, tema, temporadas, sonidos, reglas del negocio
data/             datos.json, imagenes/
scripts/          publicar, capturas, procesar fotos
```

Implementación de referencia (si estás en ese repositorio): `san-benito/` del repo AFFiNE (tienda
completa con 3D, pedidos y panel). Ante la duda, mirá cómo está resuelto ahí.

## Guías de detalle (leé la que toca)

| Necesitás… | Leé |
|---|---|
| Qué bloques lleva cada tipo de sitio y cuál es su acción principal | `references/tipos-de-sitio.md` |
| Colores, letras, texturas, modo oscuro, fechas especiales, botones de vidrio | `references/diseno.md` |
| Animaciones, efecto cortina, scroll, microinteracciones, 3D, sonidos | `references/animaciones.md` |
| Secciones de una tienda o catálogo (vitrinas, ficha, buscador, ticket) | `references/secciones-tienda.md` |
| Pedidos, reservas, turnos, consultas y el mensaje de WhatsApp | `references/pedidos-y-reservas.md` |
| Modelo de datos, validación y panel de administración | `references/panel-admin.md` |
| Conseguir, recortar y controlar fotos | `references/fotos.md` |
| Publicar, SEO, accesibilidad, pruebas y checklist final | `references/publicar.md` |
| Video promocional con voz | `references/video.md` |

## Antes de decir "listo"

- [ ] Capturas en celular y computadora, claro y oscuro, de lo que tocaste; miralas vos.
- [ ] Cero errores en consola; control de accesibilidad sin fallas graves.
- [ ] La acción principal probada de punta a punta (pedido, reserva o consulta).
- [ ] Lo nuevo se edita en el panel y sobrevive a "Guardar cambios".
- [ ] Si el dueño guardó cambios en la página publicada mientras trabajabas, traelos antes de
      volver a publicar: nunca pises lo suyo.
- [ ] Código guardado (commit y push) y página publicada; enlace al dueño.
- [ ] Mensaje final corto, en su idioma: qué cambió, cómo lo usa, qué depende de él.
