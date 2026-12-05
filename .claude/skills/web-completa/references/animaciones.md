# Animaciones, scroll y 3D

La animación es lo que hace que la tienda se sienta "de primera", pero solo si cada movimiento
cuenta algo. Pensá cada animación como un camarero atento: aparece cuando hace falta, no estorba.

## Índice
1. Reglas generales
2. Tiempos y curvas
3. Qué herramienta para qué
4. Textos: efecto cortina
5. Scroll (Lenis + ScrollTrigger)
6. Microinteracciones de compra
7. 3D: Canvas compartido y productos desde la foto
8. Carruseles y vitrinas
9. Sonidos
10. Rendimiento y accesibilidad

## 1. Reglas generales

- **Una idea por movimiento**: entrar, salir, enfatizar o transformar. Si una animación hace tres
  cosas, partila o simplificala.
- **Lo que entra empuja a lo que estaba** (movimientos encadenados), **la cámara sigue a lo
  importante**, y **un objeto se transforma en el siguiente** cuando hay continuidad (el producto
  que se agrega "vuela" al ticket; la tarjeta se abre en ficha).
- Las animaciones de entrada pasan **una vez** (al aparecer en pantalla), no cada vez que se
  scrollea arriba y abajo.
- Nada bloquea la compra: un cliente apurado tiene que poder agregar y mandar el pedido sin
  esperar ninguna animación.
- **Reducir movimiento**: con `prefers-reduced-motion`, reemplazá desplazamientos y giros por
  fundidos cortos; apagá autoplay, parallax y partículas.

## 2. Tiempos y curvas

| Tipo | Duración | Curva |
|---|---|---|
| Respuesta a toque (presión, check) | 100–160 ms | `ease-out` / resorte firme |
| Cambio de estado (pestaña, chip) | 180–250 ms | `cubic-bezier(.22,1,.36,1)` |
| Panel que entra (ticket, ficha, hoja) | 320–450 ms | misma curva (frena al llegar) |
| Panel que sale | 180–250 ms | `ease-in` (más rápido que la entrada) |
| Revelado de texto/sección | 600–900 ms, escalonado 40–90 ms | `power3.out` / `expo.out` |
| Rebote de pastilla o cartel | 250–350 ms | `cubic-bezier(.34,1.56,.64,1)` |

Curva de marca: `--curva: cubic-bezier(0.22, 1, 0.36, 1)`, expuesta como `ease-sb` en Tailwind.
Animá solo `transform`, `opacity`, `filter` y `clip-path`: nada de `top/left/width/height`.

## 3. Qué herramienta para qué

- **Motion** (`motion/react`): estados de componentes, `AnimatePresence` para paneles y listas,
  `whileTap` en botones, `layout` en líneas del ticket. Transiciones compartidas (tempo) en un
  solo archivo para que todo el sitio respire igual.
- **GSAP** + **SplitText** + **ScrollTrigger**: textos que se revelan, escenas atadas al scroll
  ("Cómo comprar" con un celular que cambia de pantalla), contadores.
- **CSS** puro: brillos que corren sobre el oro, nieve, guirnaldas, pulsos sutiles.
- **React Three Fiber**: todo lo 3D, con `useFrame` y amortiguación (no saltos).

Registrá los plugins de GSAP una sola vez (`lib/gsap.ts`) y usá `useGSAP` con `scope` para que se
limpien solos.

## 4. Textos: efecto cortina

El revelado tipo cortina es la firma del sitio: cada título y párrafo aparece desde una máscara,
línea por línea (y en títulos de portada, letra por letra).

```ts
const sp = SplitText.create(el, { type: "lines,words", mask: "lines", linesClass: "revelar-linea" });
gsap.from(sp.lines, { yPercent: 110, duration: 0.9, ease: "expo.out", stagger: 0.08,
  scrollTrigger: { trigger: el, start: "top 85%", once: true } });
```

- En títulos (`h1`, `h2`) dejá que SplitText ponga `aria-label`. En contenedores `div` usá
  `aria: "none"`: un `aria-label` en un `div` sin rol es un error de accesibilidad.
- Esperá a que carguen las fuentes (`document.fonts.ready`) antes de partir líneas, o las
  líneas quedan mal cortadas.
- Con reducir movimiento: sin máscara, solo fundido.

## 5. Scroll (Lenis + ScrollTrigger)

- Lenis para un scroll suave; conectalo a `ScrollTrigger.update` y al `ticker` de GSAP.
- **Pausá Lenis** cuando se abre un panel (ticket, ficha, paleta) y volvé a activarlo al cerrar;
  marcá los contenedores con scroll propio con `data-lenis-prevent`.
- Para ir a una sección, una función `irA(elemento)` que descuenta el alto del encabezado fijo.
- Las vitrinas con autoplay se pausan cuando no están en pantalla (IntersectionObserver), cuando
  la persona interactúa y cuando la pestaña no está visible.

## 6. Microinteracciones de compra

- **Agregar**: el botón se hunde (`scale .97`), suena un "clic", y una copia de la foto vuela en
  arco hasta el ícono del ticket, que rebota y actualiza el contador.
- **Precio que cambia** (cantidad, envío, promo): número animado que rueda dígito a dígito
  (`PrecioAnimado`), con `tabular-nums`.
- **Ticket**: el papel sale de la impresora de arriba hacia abajo y cada línea se "imprime" con
  `clip-path` escalonado; suena la impresora.
- **Pedido enviado**: confeti dorado breve desde el ticket y sonido de campana.
- Elecciones (entrega, pago, color): el elegido se llena de oro con transición de 150 ms.

## 7. 3D: Canvas compartido y productos desde la foto

**Un solo `<Canvas>` fijo para toda la página** (detrás o delante, `pointer-events: none`) y cada
lugar con 3D usa `<View>` de drei. Muchos Canvas se comen la memoria del celular y el navegador
corta contextos WebGL.

- Lo que tiene que quedar **encima** del 3D (flechas, botones) necesita `z-index` mayor que el del
  Canvas; ojo con `isolate`/`transform` en ancestros, que crean contextos de apilado y lo tapan.
- **Producto desde la foto**: la silueta recortada se convierte en un sólido. Botellas, latas y
  frascos por **revolución** (perfil de la silueta girado); cajas, bolsas y paquetes por
  **extrusión** con bordes redondeados. La foto se proyecta como textura al frente.
- Umbral de transparencia **adaptativo**: si la foto tiene bordes muy suaves, bajalo (si no, el
  sólido queda vacío y la foto ya está escondida: el producto desaparece).
- Movimiento: balanceo suave en vez de giro completo cuando el dorso no tiene información (se vería
  la etiqueta espejada). Amortiguá con `THREE.MathUtils.damp` en `useFrame`.
- Luces: un juego base compartido; en modo oscuro, luces de contorno frías y una del color del
  producto. Sombra de contacto suave en el piso.
- Portada: "mostrador 3D" con algunos productos destacados que flotan y responden al dedo.

## 8. Carruseles y vitrinas

- **Vitrina de ofertas**: una oferta por vez, en grande; producto flotando bajo un arco de su
  color, nombre gigante detrás, contador "01 / 07", flechas y deslizar.
- **Vitrina de bebidas**: curva 3D (arco) de bebidas; la del centro más grande sobre un pedestal
  con su placa (nombre, tamaño, precio). Se desliza con el dedo, flechas o teclado; tocar la del
  centro abre el detalle (fondo del color de la bebida, lata grande inclinada, nombre en
  itálica gigante, precio, promos, Agregar). Detalles de implementación en `secciones-tienda.md`.
- Deslizar: umbral ~45 px en el eje X; si el gesto es vertical, dejá que la página scrollee.
- Bucle infinito con índice módulo n y desfase "más corto" (`desfase(i, centro, n)`), así nunca
  se ve un salto al dar la vuelta.

## 9. Sonidos

Sonidos cortos y suaves, sintetizados o de librería libre: agregar, quitar, abrir ticket,
impresora, pedido enviado, pestaña, error. Volumen bajo, nunca al cargar la página, y un
silenciador recordado. Sin sonido cuando el sistema pide reducir movimiento o el dispositivo está
en silencio (no se puede saber siempre: por eso el silenciador).

## 10. Rendimiento y accesibilidad

- 3D perezoso: se monta cuando la sección está por entrar en pantalla y se desmonta al salir.
- Resolución del Canvas adaptativa (DPR que baja si los cuadros por segundo caen).
- Imágenes WebP de ~600 px para productos; afiches hasta 1600 px.
- Lista de productos paginada (de a 24–30) para que el celular no se trabe con cientos.
- Todo lo que se anima por hover tiene equivalente táctil o no es necesario para comprar.
