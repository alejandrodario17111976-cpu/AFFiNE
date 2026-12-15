# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Clientes de San Benito**, casi siempre desde el celular. Son de Las Catitas y La Dormida (Mendoza). Hay de todo:
  - familias que hacen la compra del día o de la semana;
  - personas mayores que no se manejan tanto con el celular;
  - jóvenes que compran bebidas, kiosco y cosas rápidas;
  - comercios y emprendedores que compran por mayor (dulce de leche de 10 kg, pan inglés por 100, esencias de 5 L).
- **El dueño del negocio**, que maneja todo desde el celular en AGL (el panel del negocio): precios, ofertas, fotos, avisos, métodos de pago y pedidos. No es técnico. Escribe en español rioplatense.

## Product Purpose

San Benito es un almacén con dos sucursales. La página deja que el cliente:

1. mire el catálogo con precios y ofertas;
2. arme su ticket, con los precios por cantidad aplicados solos;
3. lo mande al negocio.

El negocio prepara el pedido, avisa por WhatsApp cuando está listo y **el cliente lo retira en el local** (no hay envío a domicilio).

Éxito: el pedido llega completo, con los datos del cliente (nombre, apellido, DNI, celular, domicilio y localidad), y el dueño puede cambiar precios y fotos al toque, sin ayuda.

## Positioning

La gente elige San Benito por:

- **precios y ofertas**: precios bajos, promos y precios por cantidad;
- **variedad**: de todo en un solo lugar, del almacén a la perfumería, el bazar y el cotillón;
- **atención de confianza**: trato de barrio;
- **cercanía**: dos sucursales, Emilio Civit 93 (Las Catitas) y Remo Falsiani 55 (La Dormida).

La página es el almacén del pueblo en el teléfono, no un supermercado online genérico. El ticket se ve como el papel impreso del negocio.

## Operating Context

- **Horarios:** de 9:00 a 13:00 y de 17:30 a 22:00. Los pedidos de la mañana se entregan a la tarde; los de la tarde se retiran al día siguiente. Esto lo dice un aviso que carga el dueño.
- **Canal principal: WhatsApp.**
  - El ticket arma el mensaje del pedido.
  - El dueño lo pega en AGL ("Cargar pedido de WhatsApp").
  - Cuando el pedido está listo, avisa al cliente por WhatsApp.
- **Dónde está la página:** se publica en claude.ai, con AGL protegido por PIN. También existe la versión de servidor (Next.js) con pedidos y clientes en archivos.
- **Pago:**
  - Métodos: efectivo y dólares (USD). En AGL se activan también transferencia, Mercado Pago, débito y crédito.
  - Los precios están en pesos (ARS) con formato es-AR; el total en dólares sale de la cotización que carga el dueño.
- **Fechas especiales:** la página se adapta sola a las fechas especiales argentinas (Navidad, 25 de Mayo, Día del Mate, etc.).

## Capabilities and Constraints

- **Catálogo:** unos 180 productos en 15 pasillos, con buscador con sugerencias, ofertas, afiches de promociones, precios por cantidad y fotos reales con recorte automático y vista 3D.
- **AGL:** productos y precios, afiches, pasillos, textos, colores y fuentes, datos del negocio (avisos, métodos de pago, horarios, contacto), pedidos y clientes.
- **Pedidos en la página publicada:** solo los pueden mandar directo quienes tienen acceso a la página en claude.ai. El resto manda el pedido por WhatsApp.
- **Repositorio público:** nunca escribir el PIN de AGL (solo su huella) ni datos de clientes (`data/pedidos.json`, `data/clientes.json`).
- **Sin decidir:** la cotización del dólar todavía no está cargada. El envío a domicilio no se ofrece.

## Brand Commitments

- **Nombre:** "San Benito". **Eslogan:** "Tu mejor elección".
- **Voz:** español rioplatense con voseo ("Elegí", "Armá tu ticket", "Retirá"), cálida y simple, sin tecnicismos.
- **Colores de marca:** azul lapislázuli, dorado y rojo carmesí. Los eligió el dueño y se pueden ajustar en AGL.

## Evidence on Hand

- **Fotos reales de productos:** `data/imagenes/` y las que sube el dueño en AGL.
- **Afiches de promociones:** `data/afiches/`.
- **Direcciones y horarios reales:** en los datos del negocio.
- **Video de presentación:** en `../remotion/`.
- **No hay:** reseñas, testimonios, cantidad de clientes ni premios. No inventarlos.

## Product Principles

1. **El celular primero.** Clientes y dueño usan la página desde el teléfono; ahí tiene que andar perfecto.
2. **Claro para todos, incluidas las personas mayores.** Letra legible, pasos cortos, nada importante escondido.
3. **El precio siempre a la vista.** Ofertas y precios por cantidad claros; el ticket hace las cuentas solo.
4. **El pedido llega completo.** Con todos los datos para prepararlo y avisar por WhatsApp, sin idas y vueltas.
5. **El dueño se arregla solo.** Todo se cambia desde AGL, en palabras simples, sin pedir ayuda técnica.

## Accessibility & Inclusion

No hay una norma formal exigida, pero una parte de los clientes son personas mayores. Por eso:

- buen contraste;
- texto de al menos 16 px en los campos;
- botones grandes para el dedo;
- respetar "reducir movimiento";
- nada que dependa solo del color o del pasar el mouse.
