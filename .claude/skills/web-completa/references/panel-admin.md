# Datos del sitio y panel de administración

Todo sitio tiene datos (negocio, apariencia, textos, secciones encendidas) y colecciones propias
de su tipo: productos (tienda), platos (restaurante), servicios y horarios (turnos), proyectos
(portfolio), invitados (evento). El panel edita todo eso. Abajo, el caso completo de la tienda,
donde el panel se llama **AGL**; para otros tipos, mismas reglas con sus colecciones.

## Índice
1. Modelo de datos (`tienda.json`)
2. Validación
3. Panel AGL: pestañas y qué hace cada una
4. Vitrinas editables
5. Fotos desde AGL
6. Guardar y publicar desde AGL
7. Seguridad

## 1. Modelo de datos (tienda)

Un solo archivo describe toda la tienda (ver `assets/tienda.ejemplo.json`):

```ts
Tienda {
  negocio: { nombre, eslogan, sucursales: {nombre, direccion}[], provincia, telefono,
             whatsapp /* solo dígitos con país */, horarios, instagram, facebook, tiktok, email,
             avisos /* uno por renglón */, pagos: MetodoPago[], cotizacionUsd, aliasPago,
             costoEnvio /* pesos; 0 = sin cargo */, locale, moneda }
  apariencia: { colorPrincipal, colorAcento, colorDestacado, colorFondo, fuenteTitulos,
                fuenteTexto, temporada /* "auto" | id | "ninguna" */, estilo /* clasico|suizo */ }
  textos: { portadaTexto, botonProductos, botonOfertas, productosTitulo, ofertasTitulo,
            pasillosTitulo, afichesTitulo, comoComprarTitulo, pasos: {titulo, texto}[], pieTexto… }
  secciones: { pasillos, ofertas, afiches, comoComprar }   // encendido/apagado
  categorias: { id, nombre, color: "principal"|"acento"|"destacado", dias?: number[] }[]
  productos: Producto[]
  afiches: { imagen, titulo }[]
}
Producto {
  id, nombre, categoria, presentacion, descripcion, precio,
  promos: { cantidad, precio /* total */ }[], enOferta, precioAnterior: number|null,
  imagen, fotoIlustrativa, disponible /* stock */, visible, destacado /* portada */,
  envase: "lata"|"botella"|"frasco"|"carton"|"caja"|"bolsa"|"recorte", color, colorSecundario,
  contenido /* color del líquido, frascos/botellas */, modelo /* 3D propio, opcional */,
  colores?: { nombre, hex }[],                     // tonos para elegir (tinturas)
  vitrinas?: { ofertas?: number|false; bebidas?: number|false }   // orden o fuera
}
```

Convenciones: ids en kebab-case sin acentos derivados del nombre y la presentación; precios
enteros en pesos; presentación corta ("500 g", "x 6", "1,5 L"); descripciones de una línea.

## 2. Validación

`lib/validar.ts` normaliza todo lo que entra (de AGL, del archivo o de la página publicada):
límites de largo, colores hex, precios no negativos, promos coherentes (cantidad ≥ 2, total
menor que el precio por unidad × cantidad), hasta 80 colores con nombres únicos, sucursales,
pagos de la lista, cotización y costo de envío leídos de texto ("1.250,50", "$ 5.000").

Cada campo nuevo: tipo + normalización con valor por defecto para datos viejos + editor en AGL.
Los mensajes de error se escriben para el dueño ("El costo del envío no es válido. Escribí
cuántos pesos cuesta, por ejemplo 5000.").

## 3. Panel AGL

Encabezado oscuro con "AGL", nombre del negocio, estado ("Hay cambios sin guardar" / "Todo
guardado"), **Descargar copia** y **Guardar cambios**. Pestañas:

| Pestaña | Qué permite |
|---|---|
| Pedidos | Bandeja de pedidos (ver `pedidos-y-reservas.md`); cargar un pedido pegando el WhatsApp |
| Productos y precios | Buscar/filtrar, editar cada producto (todo el modelo), subir foto, ver 3D, agregar productos desde varias fotos juntas, subir/bajar precios por porcentaje del filtro |
| Vitrina de ofertas | Lista ordenada de lo que pasa en la vitrina: editar precio, precio de antes, promos, descripción, foto y stock ahí mismo; flechas para ordenar; sacar/volver a poner; agregar existentes o crear uno nuevo; avisos de por qué algo no se ve |
| Vitrina de bebidas | Igual, para la curva de bebidas (más envase 3D); agregar desde otro pasillo lo pasa a Bebidas |
| Afiches | Subir, ordenar, titular y quitar afiches |
| Clientes | Lista con historial de pedidos (si hay servidor) |
| Pasillos | Categorías: nombre, color, días especiales, orden |
| Textos y secciones | Todos los textos y el encendido de secciones |
| Colores y fuentes | Los 4 colores, fuentes, estilo clásico/suizo, temporada |
| Datos del negocio | Sucursales, contacto, horarios, avisos, formas de pago, cotización USD, alias, costo de envío |

Pautas del panel: cada campo con etiqueta clara y ejemplo; precios en campos dorados; nada se
guarda hasta "Guardar cambios" (y se avisa al salir con cambios pendientes); funciona en el
celular (campos de 16 px, botones grandes); se puede revisar el recorte de las fotos sobre
distintos fondos (crema, negro, verde, blanco).

## 4. Vitrinas editables

`lib/vitrinas.ts` es la única fuente de qué entra y en qué orden, y la usan la tienda y AGL:
- `esDeVitrina(tipo, p)`: ofertas = está en oferta; bebidas = pasillo Bebidas; salvo
  `vitrinas[tipo] === false`.
- `motivoOculto(tipo, p)`: oculto, sin foto, sin stock (ofertas), sin oferta.
- `ordenarVitrina`: primero por `vitrinas[tipo]` numérico, después (bebidas) por envase, después
  como vienen.
- Reordenar numera todos los de la vitrina 0..n-1 en una sola actualización.

## 5. Fotos desde AGL

Al subir una foto, en el navegador: se quita el fondo (si la foto es sobre fondo liso), se
recorta al contenido, se toman los dos colores principales, se sugiere el envase 3D por la
silueta y se abre la vista 3D para verla como en la tienda. Si el recorte comió partes blancas
del envase, la opción "Quitar el fondo de las fotos nuevas" se puede destildar y subir de nuevo.

## 6. Guardar y publicar

- **Sitio con servidor**: AGL guarda vía acciones del servidor protegidas por contraseña
  (`ADMIN_PASSWORD` en variables del servidor).
- **Página de claude.ai**: la página se guarda a sí misma publicando una versión nueva con los
  datos dentro del HTML (`<script type="application/json" id="datos-tienda">`); las fotos van al
  almacén de la página (`/_blob/…`). Antes de que vos (el asistente) publiques código nuevo,
  leé la versión publicada y fusioná lo que el dueño guardó.

## 7. Seguridad

- PIN de AGL: solo su huella PBKDF2 (sal + 210 000 iteraciones) en un archivo ignorado por git;
  el PIN no se escribe en el código, ni en commits, ni en el chat.
- Solo la cuenta dueña (o colaboradores invitados) puede guardar.
- Datos de clientes y pedidos fuera del repositorio.
- Nunca confiar en precios o totales que mande el navegador.
