# Publicar, SEO, accesibilidad y pruebas

## Dónde publicar

| Opción | Para qué | Cuidado |
|---|---|---|
| **Página de claude.ai** (artifact) | Vista previa y tienda "viva" con AGL que se guarda sola y base de datos para pedidos | Todo en un HTML con los datos adentro; fotos y código como archivos de la página. Antes de republicar, leé la versión publicada y fusioná lo que guardó el dueño |
| **Netlify** | Sitio público con función para opiniones (Blobs) | Plan gratis con **créditos**: cada despliegue de producción gasta; si se acaban, los despliegues quedan "skipped" hasta el mes siguiente. Agrupá cambios y no despliegues por cada detalle |
| **Vercel** | Alternativa gratis (Hobby) para el sitio público | Las funciones de Netlify hay que portarlas |
| **GitHub Pages** | Sitio estático gratis | Sin funciones de servidor |
| **Servidor propio** (Railway, VPS) | Next.js completo con pedidos y AGL con contraseña | Variables `ADMIN_PASSWORD`, volumen para datos |

Flujo que funcionó: datos vivos en la página de claude.ai → script `tienda-publica.mjs`
(`preparar` / `faltantes` / `publicar` / `subir`) que baja las fotos nuevas de AGL, arma el sitio
público y lo sube a la rama que despliega Netlify.

## SEO local

- `<html lang="es-AR">`, título "Nombre — Eslogan", descripción con rubro y localidades.
- Open Graph y Twitter con imagen 1200×630 (`miniatura.jpg`): se ve lindo al compartir por
  WhatsApp.
- **Datos estructurados** JSON-LD con el tipo que corresponda (`GroceryStore`, `Restaurant`,
  `BeautySalon`, `LocalBusiness`, `Organization`, `Event`, `Person`…), uno **por sucursal** con dirección, teléfono internacional, `paymentAccepted`, `currenciesAccepted`,
  contacto de WhatsApp. Solo datos cargados; los horarios se agregan si se pueden expresar por día
  sin inventar.
- `<noscript>` con nombre, sucursales, horarios, teléfono y enlace a WhatsApp.
- URL canónica; favicon.

## Accesibilidad (mínimos)

- Contraste ≥ 4.5:1; foco visible; botones con nombre (`aria-label` si son solo ícono).
- Diálogos (`role="dialog"`, `aria-modal`, foco al abrir y Escape para cerrar, foco vuelve).
- Grupos de opciones como `radiogroup`/`radio` con `aria-checked` (entrega, pago).
- Animaciones con alternativa para reducir movimiento.
- Pasá **axe-core** con Playwright en celular claro y oscuro y en computadora; cero fallas
  "serious"/"critical". Errores típicos: `aria-label` en `div` sin rol (SplitText), página sin
  `lang`.

## Pruebas con Playwright (antes de cada entrega)

- Viewports: **390×844** (celular) y **1366×900** (computadora); tema claro y oscuro (guardado en
  `localStorage` con `addInitScript`); `?temporada=ninguna` para capturas limpias.
- Escenarios: cargar sin errores de consola; buscar y agregar; abrir ticket; elegir entrega y
  pago; verificar el texto del enlace de WhatsApp (total con envío); abrir ficha; vitrinas
  (siguiente, abrir detalle); AGL (abrir con sesión de prueba, editar, ordenar vitrinas).
- Para capturas de secciones con 3D en Canvas fijo, scrolleá la sección a la vista y capturá la
  pantalla (no el elemento), con el encabezado oculto si molesta.
- Medí LCP y CLS (PerformanceObserver); apuntá a LCP < 3 s en local y CLS < 0.1.
- Mirá las capturas vos antes de mostrarlas: alineación de precios entre tarjetas, textos
  cortados, botones tapados por el 3D, cosas que se salen del ancho.

## Checklist de publicación

1. Leer la versión publicada y fusionar cambios del dueño (datos y fotos).
2. Armar con esos datos; publicar con los archivos que cambiaron (código, estilos, fotos nuevas).
3. Sitio público: bajar fotos nuevas, armar, subir.
4. Commit (sin PIN, sin datos de clientes) y push.
5. Avisar al dueño con el enlace y, si algo depende de él (crédito de Netlify, una clave), decirle
   qué y dónde, sin pedir claves por el chat.
