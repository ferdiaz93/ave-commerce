# Cálculo de envío: plan

Estado: elegida la API de MiCorreo. Etapas 1 a 4 programadas y probadas con un Correo simulado. Faltan las credenciales para probarlas con precios reales, y encenderlas. Precios y manuales consultados el 25 de diciembre de 2026.

## Interruptor

`ENVIOS_HABILITADOS=true` enciende los envíos. Vacía o con otro valor, están apagados. Es el valor inicial, y al cambiarlo hay que publicar de nuevo.

Con los envíos apagados:

- La tienda no pide código postal ni dirección, no consulta a Correo y dice que la entrega se coordina por WhatsApp.
- El panel no muestra los ajustes de envío ni el peso de los productos. Lo cargado antes se conserva.
- Los pedidos que ya tengan envío se siguen viendo y cobrando completos.
- Si alguien estaba comprando con envío justo al apagarlo, la tienda le avisa y le ofrece coordinar.

## Objetivo

Que el cliente vea cuánto cuesta el envío antes de pagar y lo pague junto con las prendas, sin que la dueña tenga que cotizar a mano.

## De qué depende el precio

En Correo Argentino (tarifas de lista de MiCorreo):

- **Provincia de destino.** Hay tres zonas. Según las mediciones de Zenda, el origen no cambia el precio.
- **Peso facturable.** Es el mayor entre el peso real y el volumétrico (largo × ancho × alto en cm ÷ 6000). Una caja grande y liviana paga como pesada.
- **Domicilio o sucursal.** Hasta 1 kg, la sucursal sale cerca de un tercio menos.
- **Clásico o Expreso.** 2 a 5 días hábiles contra 1 a 3.

| Clásico, hasta 1 kg | Sucursal | Domicilio |
| --- | --- | --- |
| Zona 1: CABA, Buenos Aires, Córdoba, Entre Ríos, La Pampa, Santa Fe | $7.143 | $10.841 |
| Zona 2: Catamarca, Chaco, Corrientes, Formosa, La Rioja, Mendoza, Misiones, Neuquén, Río Negro, San Juan, San Luis, Santiago del Estero, Tucumán | $7.860 | $11.808 |
| Zona 3: Salta, Jujuy, Chubut, Santa Cruz, Tierra del Fuego | $8.210 | $11.894 |

Precios vigentes desde el 1 de diciembre de 2026, medidos por un tercero. Entre septiembre y diciembre hubo tres subas, dos de ellas del 6 %: una tabla cargada a mano queda vieja enseguida.

## Opciones

| Opción | A favor | En contra |
| --- | --- | --- |
| **API de MiCorreo** (recomendada) | Precio al día, manual oficial, cuenta con DNI o CUIT, sin intermediario | Hay que pedirle las credenciales a Correo. Un solo correo |
| **Envia.com** | Correo, Andreani, OCA y DPD con una sola conexión | Intermediario con saldo prepago. No publica el costo para Argentina |
| **Andreani directo** | Buen servicio a domicilio | Terceros mencionan un mínimo de 250 a 300 envíos por mes para dar la API. Sin confirmar |
| **Tabla propia por zona** | No depende de nadie | Hay que actualizarla con cada suba |

La tabla propia queda como plan B, si las credenciales no llegan.

## Qué cambia en la tienda

- **Productos:** peso de cada prenda, con un peso por defecto por categoría para no cargarlo uno por uno.
- **Paquetes:** dos o tres tamaños con medidas, y hasta qué peso se usa cada uno.
- **Compra:** elegir retiro, domicilio o sucursal; código postal, provincia y dirección, o la sucursal de una lista.
- **Precio:** el servidor vuelve a cotizar al confirmar. El envío se guarda separado de las prendas y se suma al total.
- **Mercado Pago:** el envío va como un renglón más del pago, para que el total coincida.
- **Panel:** ver dirección y tipo de envío en el pedido, y el origen en Ajustes. El resumen de ventas tiene que separar prendas y envíos.
- **Emails y página Envíos:** sumar la forma de entrega y el costo.
- **Privacidad:** la página del pedido la ve quien tenga el link, así que no muestra la dirección.

## Casos a resolver

- **Correo no responde:** se puede comprar igual y el envío se coordina por WhatsApp, avisando que no está incluido.
- **Pedidos por mayor:** pesan más. MiCorreo acepta hasta 50 kg y 300 cm sumando los lados; si se pasa, se coordina.
- **La tarifa sube entre la compra y el despacho:** la diferencia la absorbe la tienda. Se puede prever un pequeño recargo.
- **Devoluciones:** definir si se devuelve también el envío.

## Etapas

1. **Datos (hecha):** peso, paquetes, dirección y costo de envío en la base y el panel.
2. **Cotización (hecha, sin probar con el Correo real):** conexión con MiCorreo.
3. **Compra (hecha):** elegir la entrega y pagar todo junto.
4. **Pedidos (hecha, junto con la 1 y la 3):** dirección en el panel y en los emails.
5. **Más adelante:** cargar el envío en MiCorreo con un botón y traer el seguimiento. La API lo permite.

## Cómo quedó la etapa 1

- **Peso:** el del producto manda; si está vacío, vale el de su categoría. Si faltan los dos no se cotiza y el envío se coordina.
- **Paquetes:** hasta cinco, en Ajustes. Se usa el más chico donde entre el peso de todas las prendas. Si no entran en ninguno, se coordina.
- **Pedido:** `pedidos.entrega` (`coordinar`, `retiro`, `domicilio` o `sucursal`), `destino` (copia de la dirección) y `envio` (incluido en `total`). La base no acepta un costo sin dirección.
- **Resumen:** las ventas del mes no cuentan los envíos. Una devolución parcial se descuenta primero de las prendas.
- **Código:** las reglas están en `src/lib/envio.ts` y la migración en `supabase/migrations/20261227000000_envios.sql`. Hay que aplicarla antes de publicar.

## Cómo quedó la etapa 2

- **`POST /api/envio`** recibe el código postal y las prendas, y devuelve precio y días hábiles a domicilio y a sucursal. El peso, el paquete y el origen salen siempre de la base.
- **`GET /api/envio/sucursales?provincia=B`** devuelve las sucursales activas donde se puede retirar. Se guarda un día, o hasta que se cambie algo en el panel.
- **Lista vacía** significa "a coordinar": falta un dato, no entra en ningún paquete, o Correo falló o tardó más de 6 segundos. El motivo queda en los registros de Cloudflare.
- **Precio:** si Correo ofrece varios servicios para la misma entrega, se usa el más barato, redondeado al peso entero de arriba.
- **Límite:** 20 consultas por minuto desde la misma conexión.
- **Código:** `src/lib/micorreo.ts` habla con Correo y `src/lib/cotizacion.ts` arma la consulta.

Para revisar cuando lleguen las credenciales:

- Que el precio coincida con el del cotizador de la cuenta, y si incluye IVA.
- Qué contesta ante un código postal que no existe. Hoy se trata como "a coordinar".
- Cuánto tarda, y qué servicios devuelve además del Clásico.
- El peso que se manda es el de las prendas, sin el embalaje. Cerca de un cambio de escala, Correo puede cobrar de más.

## Cómo quedó la etapa 3

- **Cuándo aparece:** solo si está encendido el interruptor y están las credenciales, el código postal de origen y al menos un paquete. Si no, la tienda sigue coordinando por WhatsApp y sus textos no cambian.
- **En `/comprar`:** con el código postal se ven los precios. Domicilio pide la dirección; sucursal, la provincia y una sucursal de la lista, con las de código postal más parecido primero. Coordinar por WhatsApp está siempre.
- **Al confirmar:** el servidor vuelve a cotizar (`confirmarEnvio()`). Si el precio no es el que vio el cliente, no guarda nada y muestra el nuevo.
- **Sucursal:** se cotiza al código postal de la sucursal, no al del cliente, y su dirección sale de Correo. Si es de otra zona, el precio puede cambiar al confirmar, con aviso.
- **Reintentos:** si se corta la conexión después de guardar, el segundo intento sigue con el mismo pedido aunque Correo esté caído.

Por definir:

- **Código postal y provincia no se comparan.** Alguien podría poner un código postal barato y una dirección lejana. Conviene mirar que coincidan antes de despachar.
- **Retiro en persona:** la base lo acepta, pero la tienda no lo ofrece hasta que la dueña lo confirme.
- **Envío gratis** desde cierto monto.

## Para encenderlo

1. En `.env.local`, cargar las credenciales y `ENVIOS_HABILITADOS=true`, y publicar con `npm run deploy`.
2. En Ajustes, cargar origen, paquetes y pesos. Hasta que estén el origen y un paquete, la tienda sigue coordinando.
3. Hacer una compra de prueba y comparar el precio con el de MiCorreo.

## Qué hace falta

De la dueña:

- Cuenta en MiCorreo a su nombre, y pedirle a Correo las credenciales de la API, de prueba y de producción.
- Código postal desde donde despacha.
- Peso aproximado de cada tipo de prenda y medidas de sus paquetes.
- Si ofrece retiro en persona, y dónde.
- Si quiere envío gratis desde cierto monto, y si vale también por mayor.
- Con qué correo trabaja hoy, y si despacha en sucursal.

## Fuentes

- [Manual de la API de MiCorreo](https://www.correoargentino.com.ar/MiCorreo/public/img/pag/Correo%20Argentino%20-%20API%20MiCorreo.pdf), versión del 18 de mayo de 2026
- [Tarifas medidas por Zenda](https://correoargentinopro.com/blog/tarifas-correo-argentino-2026.html), que vende integraciones con Correo
- [Correos disponibles en Envia.com](https://docs.envia.com/docs/supported-carriers) y [cómo cobra](https://envia.com/es-AR/precios)
