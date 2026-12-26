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

<!-- impeccable:design-map -->
Name: San Benito
Colors: primary: azul-san-benito #26619c; secondary: oro-cepillado #C9A44C; tertiary: carmesi-de-oferta #A11D33; neutral: marfil #F7F3EA; primary: azul-medio #1A3C62; primary: azul-hondo #122843 (+14 more in the sidecar)
Fonts: Cormorant Garamond (display, headline, title); Jost (body, body-lg, label); Courier Prime (ticket)
Spacing: margen-movil 16px, margen 32px, encabezado 64px, contenedor 1440px
Radius: ticket 6px, campo 8px, boton 10px, tarjeta 16px, vidrio 18px, pastilla 9999px
North Star: "La vidriera del pueblo"
Elevation:
- Suave: tarjetas en reposo.
- Flotante: tarjeta al pasar el mouse y panel del ticket.
- Papel de ticket: el ticket impreso.
- Oro: el relieve del botón dorado.
Don't:
- Don't usar carmesí para algo que no sea una oferta.
- Don't usar grises fríos o negro puro: la tinta es cálida (Tinta, Tinta 2, Tinta 3).
- Don't poner sombras o relieve en los fondos; el relieve es para lo que se toca.
- Don't agregar una tercera tipografía fuera del ticket.
- Don't depender del hover para mostrar algo importante: en el celular no existe.
Do:
- Do usar los tokens de color (azul, oro, carmesí, marfil) y no valores fijos: el dueño los cambia desde AGL.
- Do reservar el carmesí para ofertas y precios por cantidad.
- Do darles textura de material real a las zonas de marca: piedra lapislázuli con pirita, papel, oro cepillado, terciopelo.
- Do dejar un solo botón dorado por pantalla, con al menos 44 px de área para el dedo.
- Do poner al menos 16 px de letra en todo campo y mostrar el hover solo con mouse.
- Do vestir la página en cada fecha especial (guirnaldas, adornos, colores de la fecha) sin tapar textos ni precios.
- Do respetar "reducir movimiento": los avisos pasan a lista quieta y las animaciones se apagan.
Map: src/app/globals.css
Map: .impeccable/design.json
Full: .impeccable/design-full.md (read a section when you need its detail)
