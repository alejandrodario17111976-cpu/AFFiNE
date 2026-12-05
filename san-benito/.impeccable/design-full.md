---
name: San Benito
description: El almacén de ramos generales de Las Catitas y La Dormida, en el celular. Vidriera de piedra azul, oro cepillado y papel de ticket.
colors:
  azul-san-benito: "#26619c"
  azul-medio: "#1A3C62"
  azul-hondo: "#122843"
  azul-noche: "#0C1A2C"
  oro-cepillado: "#C9A44C"
  oro-claro: "#E1C98E"
  oro-sombra: "#8F7331"
  oro-tinta: "#816934"
  oro-suave: "#EADDC0"
  carmesi-de-oferta: "#A11D33"
  marfil: "#F7F3EA"
  papel: "#FCFBF8"
  crema: "#ECE6DA"
  tinta: "#1F1B16"
  tinta-2: "#5E554A"
  tinta-3: "#776E62"
  papel-termico: "#F7F5EF"
  tinta-termica: "#2A2622"
  verde-listo: "#1D6B3A"
  verde-listo-fondo: "#E3F3E8"
typography:
  display:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(4rem, 10vw, 9.5rem)"
    fontWeight: 600
    lineHeight: 0.9
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(2.75rem, 6vw, 5rem)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(1.9rem, 3.4vw, 3rem)"
    fontWeight: 600
    lineHeight: 1.25
  body:
    fontFamily: "Jost, Helvetica Neue, Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  body-lg:
    fontFamily: "Jost, Helvetica Neue, Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Jost, Helvetica Neue, Arial, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    letterSpacing: "0.12em"
  ticket:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.375
rounded:
  ticket: "6px"
  campo: "8px"
  boton: "10px"
  tarjeta: "16px"
  vidrio: "18px"
  pastilla: "9999px"
spacing:
  margen-movil: "16px"
  margen: "32px"
  encabezado: "64px"
  contenedor: "1440px"
components:
  boton-oro:
    backgroundColor: "{colors.oro-cepillado}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.boton}"
    height: "48px"
    padding: "0 20px"
  boton-azul:
    backgroundColor: "{colors.azul-hondo}"
    textColor: "{colors.marfil}"
    rounded: "{rounded.boton}"
    height: "40px"
    padding: "0 16px"
  boton-azul-hover:
    backgroundColor: "{colors.azul-medio}"
  tarjeta-producto:
    backgroundColor: "{colors.papel}"
    rounded: "{rounded.tarjeta}"
    padding: "8px"
  etiqueta-precio:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.ticket}"
    padding: "6px 12px 8px"
  cinta-oferta:
    backgroundColor: "{colors.carmesi-de-oferta}"
    textColor: "{colors.marfil}"
    rounded: "{rounded.ticket}"
    padding: "2px 8px"
  pastilla-elegida:
    backgroundColor: "{colors.oro-cepillado}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.pastilla}"
    height: "40px"
    padding: "0 14px"
  campo:
    backgroundColor: "{colors.papel}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.campo}"
    height: "40px"
    padding: "0 12px"
  ticket:
    backgroundColor: "{colors.papel-termico}"
    textColor: "{colors.tinta-termica}"
    typography: "{typography.ticket}"
    rounded: "{rounded.ticket}"
    padding: "16px"
---

# Design System: San Benito

## Overview

**Creative North Star: "La vidriera del pueblo"**

San Benito se muestra como la vidriera del almacén del pueblo, vista desde el celular. Los productos se lucen como en una vitrina cuidada:
- fotos reales sobre papel marfil;
- precios en etiquetas con doble filete de oro;
- el ticket impreso como el que da el negocio en el mostrador.

Detrás está la piedra: un azul profundo con vetas y motitas doradas, como el lapislázuli. Da noche, calidez y oficio a la portada, al encabezado y al pie.

La página es **cálida y cercana**, **clara y simple**, **elegante y cuidada** y **festiva**. Cada fecha especial argentina la viste de fiesta con guirnaldas, adornos colgantes y colores de la fecha. Lo festivo se suma encima del sistema, nunca lo reemplaza.

Los materiales son reales y se pueden tocar:
- piedra (lapislázuli y pirita);
- papel (marfil y térmico);
- oro cepillado;
- terciopelo carmesí.

No hay degradés genéricos ni fondos de un solo color plano en las zonas de marca. Todos los colores de marca los cambia el dueño desde AGL (Colores y fuentes), y todo el sitio se recalcula a partir de ellos.

**Key Characteristics:**
- Piedra azul arriba y abajo; papel marfil en el medio, donde están los productos.
- Dorado escaso, carmesí solo para ofertas.
- Títulos con serif de cartel (Cormorant Garamond); todo lo que se usa en Jost.
- Objetos con relieve suave: la tarjeta se levanta apenas, el ticket es papel, el botón es oro.
- Se viste de fiesta en cada fecha especial, sin perder la claridad.
- Primero el celular: campos de 16 px, botones grandes para el dedo y hover solo con mouse.

## Colors

Una piedra azul, un metal dorado, un rojo de oferta y una rampa cálida de papel y tinta. No hay grises fríos.

Los cuatro colores base son variables de `src/app/globals.css` (`--sb-principal`, `--sb-acento`, `--sb-destacado` y `--sb-fondo`), con los valores que se eligen en AGL. Los demás se calculan mezclándolos (`color-mix` en OKLab); sus códigos acá son el resultado con los colores de fábrica.

### Primary
- **Azul San Benito**: el color de marca. Es la base de la piedra de la portada, del encabezado de vidrio y del pie. Lo elige el dueño en AGL.
- **Azul medio, Azul hondo y Azul noche**: el mismo azul hundido hacia la noche. El hondo es el fondo de los botones azules y del texto claro; el noche es el fondo del pie y del vidrio; el medio es el hover del botón azul.

### Secondary
- **Oro cepillado**: el acento metálico. Va en el botón principal, los filetes, el borde de las etiquetas de precio, el eslogan y la opción elegida.
  - Siempre con textura (cepillado más un degradé metálico entre la sombra y el oro claro), nunca plano en botones.
  - Oro claro, Oro sombra y Oro tinta son sus luces y sombras. El Oro suave es el oro mezclado con el marfil, para fondos tenues.

### Tertiary
- **Carmesí de oferta**: el rojo del negocio, reservado para ofertas, promos por cantidad, la marca del buscador y el punto de aviso. En los afiches va como terciopelo.

### Neutral
- **Marfil**: el fondo de la página y de las secciones de productos.
- **Papel**: casi blanco cálido. Es el fondo de las tarjetas de producto, de las etiquetas de precio y de los campos.
- **Crema**: superficies secundarias y fondos de grupos en AGL.
- **Tinta, Tinta 2 y Tinta 3**: el texto, de principal a secundario y apagado. Es una tinta cálida, nunca negro puro.
- **Papel térmico y Tinta térmica**: solo para el ticket, con la tinta apenas corrida.
- **Verde de listo** (con su fondo claro): solo para el estado "Listo" de un pedido, en AGL y en el ticket del cliente.

### Named Rules
**La Regla del Carmesí.** El rojo es solo para ofertas y precios por cantidad. Nada que no sea una oferta usa carmesí.

**La Regla del Oro Escaso.** El dorado marca lo importante: el botón principal de cada pantalla, los filetes y los precios. Si todo brilla, nada se ve.

**La Regla del Color del Dueño.** Ningún componente fija a mano los colores de marca. Se usan los tokens, porque AGL los cambia y todo debe seguirlos.

## Typography

**Display Font:** Cormorant Garamond (con Georgia, serif)
**Body Font:** Jost (con Helvetica Neue, Arial, sans-serif)
**Ticket Font:** Courier Prime (con Courier New, monospace)

**Character:** Una serif de cartel de vidriera, alta y elegante, frente a una sans geométrica simple y legible. La primera anuncia, la segunda explica. La máquina de escribir del ticket es la única tercera voz.

### Hierarchy
- **Display** (600, de 4rem a 9.5rem, interlineado 0.9): el nombre "San Benito" en la portada y en el pie. Una vez por página.
- **Headline** (500, de 2.75rem a 5rem, interlineado 1): los títulos de sección (Productos, Ofertas, Pasillos, Cómo comprar).
- **Title** (600, de 1.9rem a 3rem): el eslogan en oro y los nombres de pasillo.
- **Body** (400, 16 px, interlineado 1.6): descripciones, avisos y textos de ayuda. El texto de portada va en 18 px.
- **Label** (500, 11 px, espaciado 0.12em, en mayúsculas): rótulos chicos, como el pasillo de una tarjeta o "AVISOS".
- **Ticket** (12 px, en mayúsculas): todo el papel del ticket, en el sitio y en AGL.

### Named Rules
**La Regla de las Dos Voces.** Cormorant para lo que se lee como cartel; Jost para todo lo que se toca o se completa. Courier Prime solo en el ticket.

**La Regla de los 16 Píxeles.** Todo campo para escribir tiene al menos 16 px en el celular, para que el teléfono no agrande la página al tocarlo.

## Layout

El contenido vive en un contenedor de hasta 1440 px. Los márgenes laterales son de 16 px en el celular y 32 px desde tablet. El encabezado fijo mide 64 px y cada sección se desplaza teniendo en cuenta su alto.

La página alterna bandas:
1. la portada de piedra azul, a pantalla completa;
2. la góndola de productos sobre marfil, en grilla de 2 columnas en el celular y de 3 a 5 en pantallas grandes;
3. las ofertas;
4. los afiches;
5. los pasillos, en cuadros de colores de pasillo;
6. Cómo comprar;
7. el pie de piedra azul.

En el celular, el ticket ocupa toda la pantalla y sus acciones quedan abajo, al alcance del pulgar, en un panel oscuro.

## Elevation & Depth

Relieve suave, de objetos en una vidriera. Los fondos (piedra, marfil) quedan planos y con textura; lo que se puede tocar se levanta apenas:
- la tarjeta de producto tiene una sombra mínima en reposo y se eleva al pasar el mouse;
- el ticket es una tira de papel con sombra larga y borde dentado;
- el botón dorado tiene brillo arriba y sombra dorada abajo;
- el vidrio (encabezado, avisos, saludo de fecha) desenfoca la piedra que tiene detrás.

### Shadow Vocabulary
- **Suave**: tarjetas en reposo.
- **Flotante**: tarjeta al pasar el mouse y panel del ticket.
- **Papel de ticket**: el ticket impreso.
- **Oro**: el relieve del botón dorado.

Los valores exactos están en `.impeccable/design.json`.

### Named Rules
**La Regla del Objeto en Vidriera.** Lo que se toca tiene relieve; lo que es fondo, no. Ninguna sombra decora un fondo.

## Shapes

Esquinas suaves y amables, nunca filosas ni de burbuja:
- tarjetas de 16 px;
- botones de 10 px;
- campos de 8 px;
- etiquetas de precio y ticket de 6 px;
- vidrio de 18 px.

Las pastillas (opciones de pago, pasillos en la barra, saludo de la fecha) son completamente redondas. El ticket termina en el corte dentado de la cuchilla. La etiqueta de precio lleva doble filete: un borde de oro metálico y un filo interior de oro tenue.

## Components

### Buttons
Firmes y con brillo de oro: se ven como objetos.
- **Shape:** esquinas suaves (10 px).
- **Primary (Oro):** oro cepillado con textura y degradé metálico, texto en tinta, 48 px de alto en la portada y 48 a 52 px en el ticket. Uno solo por pantalla.
- **Secondary (Azul):** azul hondo con texto marfil y un brillo interior arriba. Es el "Agregar" de las tarjetas.
- **Ghost:** borde marfil al 20 % sobre fondo oscuro. Sirve para Copiar ticket, WhatsApp y Ver ofertas.
- **Hover / Press:** el hover (solo con mouse) aclara el oro y lleva el azul al azul medio. Al apretar, el botón se achica a 0.97 y el oro se oscurece apenas.

### Chips
- **Opciones de pago:** pastillas de 40 px. La elegida va en oro con texto tinta; las demás llevan borde marfil tenue.
- **Pasillos y filtros:** pastillas con número a la derecha; la activa va subrayada en oro.

### Cards / Containers
- **Tarjeta de producto:** papel con borde de tinta al 8 %, esquinas de 16 px y relieve suave. Lleva:
  - la foto sobre el escenario del producto;
  - el rótulo del pasillo;
  - nombre, presentación y etiqueta de precio;
  - el botón Agregar, que se cambia por el contador de cantidad.
- En Navidad lleva la nieve arriba.

### Inputs / Fields
- **Style:** papel, borde de tinta al 15 %, esquinas de 8 px y cursor dorado.
- **Focus:** el borde pasa a oro; el anillo de foco es oro de 2 px con 3 px de separación.
- **Error:** borde carmesí y un mensaje que dice qué hacer.

### Estado del pedido
- **Pendiente:** pastilla de oro suave con texto oro tinta.
- **Listo:** pastilla verde de listo.
- **Entregado:** pastilla crema con texto tinta 3.

### Navigation
- **Encabezado:** vidrio azul noche con filete de oro abajo. Tiene el nombre en Cormorant, el botón dorado "Ticket" con la cantidad, el botón de tema y el menú de tres rayitas. En las fechas especiales cuelga la guirnalda.

### Etiqueta de precio (firma)
Marfil con doble filete de oro y el precio en grande. Si hay precio por cantidad, arriba va la cinta carmesí "Llevando N". Al pasar el mouse cruza un destello.

### Ticket (firma)
Papel térmico con tinta apenas corrida, en Courier Prime y mayúsculas, con puntos de relleno entre concepto e importe. Lleva el corte dentado y el código de barras del número de pedido. Es el mismo papel en la tienda, en AGL y al imprimir en 80 mm.

## Do's and Don'ts

### Do:
- **Do** usar los tokens de color (azul, oro, carmesí, marfil) y no valores fijos: el dueño los cambia desde AGL.
- **Do** reservar el carmesí para ofertas y precios por cantidad.
- **Do** darles textura de material real a las zonas de marca: piedra lapislázuli con pirita, papel, oro cepillado, terciopelo.
- **Do** dejar un solo botón dorado por pantalla, con al menos 44 px de área para el dedo.
- **Do** poner al menos 16 px de letra en todo campo y mostrar el hover solo con mouse.
- **Do** vestir la página en cada fecha especial (guirnaldas, adornos, colores de la fecha) sin tapar textos ni precios.
- **Do** respetar "reducir movimiento": los avisos pasan a lista quieta y las animaciones se apagan.

### Don't:
- **Don't** usar carmesí para algo que no sea una oferta.
- **Don't** usar grises fríos o negro puro: la tinta es cálida (Tinta, Tinta 2, Tinta 3).
- **Don't** poner sombras o relieve en los fondos; el relieve es para lo que se toca.
- **Don't** agregar una tercera tipografía fuera del ticket.
- **Don't** depender del hover para mostrar algo importante: en el celular no existe.
