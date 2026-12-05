# Pedido: del ticket al WhatsApp y a la bandeja del negocio

El pedido es la razón de ser de la página. Tiene que salir completo, claro y sin errores de
cuenta, y el negocio tiene que poder leerlo en un vistazo.

## Recorrido del cliente

1. **Agrega productos** (tarjeta, vitrina o ficha). El carrito guarda líneas por `id|color`.
   Precios por cantidad se aplican solos (el mejor combo posible) y se muestra el ahorro.
2. **Abre el ticket**: panel lateral con forma de ticket térmico (ver `diseno.md`). Cada línea:
   "2 x $1.490", nombre, subtotal, "Promo por cantidad -$290", presentación y − cantidad +.
3. **Sus datos** (la primera vez): nombre, apellido, DNI, celular, domicilio, localidad. Se
   guardan en el teléfono y se imprimen en el ticket. "Cambiar" para editarlos.
4. **Cómo recibe el pedido** (en grande, arriba de todo en la barra de abajo):
   - Un botón por sucursal: "Retiro en el local · Las Catitas · Emilio Civit 93".
   - "Envío a domicilio · + $5.000" (costo editable en AGL) que suma al total y muestra
     "Lo llevamos a: <domicilio>".
   - Sin elegir, no se puede enviar ni copiar: aviso claro y el selector se trae a la vista.
   - En el papel: "Envío a domicilio ..... $5.000" antes del total y un renglón destacado
     "RETIRA EN LAS CATITAS" / "ENVÍO A DOMICILIO".
5. **Cómo paga**: chips (Efectivo, Dólares, Transferencia, Mercado Pago, Débito, Crédito, los que
   acepte el negocio). Dólares muestra el total en US$ con la cotización; transferencia muestra
   el alias para copiar.
6. **Enviar**: si hay servidor, se registra el pedido (número, confeti, "Te avisamos por
   WhatsApp"); siempre está el botón WhatsApp con el mensaje armado y "Copiar ticket".
7. **Estado**: el cliente puede consultar su pedido (número + DNI): En preparación / ¡Listo para
   retirar! (o "¡Listo, sale para tu casa!") / Entregado.

Elecciones (entrega, pago) se recuerdan en el teléfono para la próxima compra.

## Mensaje de WhatsApp (formato fijo, lo lee una persona y también AGL)

```
Hola San Benito, quiero hacer este pedido (N.º 261204-2103):

- 2 x Yerba mate Chamigo (500 g): $ 2.690 (ahorro $ 290)
- 1 x Piturro (1.600 ml): $ 25.000

Subtotal: $ 27.690
Envío a domicilio: $ 5.000
Total: $ 32.690
Entrega: Envío a domicilio
Pago: Transferencia

Nombre: Ana
Apellido: Pérez
DNI: 30.123.456
Celular: 261 555 0000
Domicilio: San Martín 100
Localidad: Las Catitas
```

Con retiro: sin Subtotal/Envío y "Entrega: Retiro en Las Catitas (Emilio Civit 93)". Los
renglones de productos empiezan con "-" y los campos son "Clave: valor" para que AGL pueda
**cargar un pedido pegando el mensaje** (lee productos, cliente, pago y entrega).

## Del lado del servidor (reglas que protegen al negocio)

- El cliente manda **solo** ids, cantidades, color, forma de pago y elección de entrega. El
  servidor recalcula precios, promos, total y costo de envío con los datos del negocio.
- Valida el cliente (DNI, celular), que la sucursal exista y que la forma de pago se acepte.
- Límite de pedidos seguidos por cliente (por ejemplo, 5 cada 10 minutos).
- El pedido guarda: número, fecha, estado, cliente, líneas (con precio unitario, subtotal,
  ahorro), total (con envío), ahorro, pago (+ cotización si es USD) y entrega
  (`{tipo:"retiro",sucursal}` o `{tipo:"domicilio",costo}`).
- Leer pedidos guardados siempre "limpiando" campo por campo (otra persona pudo escribirlos).

## Bandeja de pedidos en AGL

Cada pedido como ticket imprimible: datos del cliente con su WhatsApp tocable, líneas, envío,
total, pago, renglón "RETIRA EN …"/"ENVÍO A DOMICILIO", estado. Acciones: **Marcar listo** (abre
WhatsApp con "Tu pedido N.º X ya está listo. Podés pasar a retirarlo por Las Catitas" o "Ya sale
para tu domicilio"), **Entregado**, **Imprimir**. Filtros por estado y búsqueda. Pestaña
**Clientes** con historial. Datos de clientes: nunca al repositorio.

## Dónde vive cada cosa (referencia)

`components/tienda/carrito.tsx` (carrito, `textoPedido`), `Ticket.tsx`, `MisDatos.tsx`,
`EstadoMiPedido.tsx`, `lib/armar-pedido.ts` (armar, limpiar, leer de WhatsApp, entrega y pago),
`lib/pedidos.ts` (servidor), `vista-previa/pedidos.ts` (base de datos de claude.ai),
`components/admin/Pedidos.tsx`.
