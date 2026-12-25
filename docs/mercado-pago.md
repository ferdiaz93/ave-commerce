# Integrar Mercado Pago en una tienda

Guía para repetir la integración en otros proyectos. Usa **Checkout Pro con la Orders API**: el cliente paga en la página de Mercado Pago y vuelve a la tienda. Revisada con la documentación oficial en diciembre de 2026.

No pegues claves en este archivo: van en `.env.local`, que no se sube al repositorio.

## 1. Crear la aplicación

En [Tus integraciones](https://www.mercadopago.com.ar/developers/panel/app), **Crear aplicación**.

1. **Elegí una solución para integrar:** Checkout Pro.

   | Opción | Cuándo conviene |
   | --- | --- |
   | **Checkout Pro** | Tienda propia que manda al cliente a pagar a Mercado Pago. Es la más simple y la tienda nunca ve los datos de la tarjeta. |
   | Checkout API | El formulario de la tarjeta va dentro de la tienda. Más control y más trabajo. |
   | Suscripciones | Cobros que se repiten, como una cuota mensual. |
   | Plataforma de e-commerce | Tiendas en WooCommerce, Shopify o similares. |
   | QR Code | Cobro en persona con un código QR. |
   | Mercado Pago Point | Cobro en persona con el lector de tarjetas. |

2. **Otros datos:** si pide elegir la API, es **Orders**, no Preferences. El nombre es para reconocer la aplicación, por ejemplo el de la tienda.
3. Después de crearla, entrá a **Editar aplicación** y comprobá que **API integrada** diga **Orders**. Con Preferences, este código no funciona.

## 2. Copiar la clave de prueba

1. Entrá a la aplicación y poné el selector de arriba en **Prueba**.
2. En **Credenciales**, copiá el **Access Token** en `MERCADO_PAGO_ACCESS_TOKEN`.

El Access Token de prueba también empieza con `APP_USR`, igual que el real. Lo que los distingue es el selector: fijate que diga **Prueba** antes de copiarlo. La Public Key no se usa en esta integración.

## 3. Configurar los avisos de pago (webhook)

Mercado Pago le avisa a la tienda cuando cambia un pago.

1. En **Configuración de Webhooks**, elegí **Prueba**.
2. Cargá la dirección `https://TU-SITIO/api/mercado-pago`. Tiene que ser pública y con https: `localhost` no sirve.
3. Elegí el evento **Order (Mercado Pago)** y guardá.
4. Copiá la **firma secreta** en `MERCADO_PAGO_WEBHOOK_SECRET`.

## 4. Probar una compra

Publicá la tienda con las claves cargadas y comprá en una ventana de incógnito, sin sesión de Mercado Pago. No hace falta crear cuentas de prueba.

| Tarjeta de prueba | Número | Código | Vencimiento |
| --- | --- | --- | --- |
| Mastercard crédito | 5031 7557 3453 0604 | 123 | 11/30 |
| Visa crédito | 4509 9535 6623 3704 | 123 | 11/30 |
| Visa débito | 4002 7686 9439 5619 | 123 | 11/30 |

El **nombre del titular** decide el resultado:

| Titular | Resultado |
| --- | --- |
| APRO (DNI 12345678) | Aprobado |
| OTHE (DNI 12345678) | Rechazado |
| FUND | Rechazado por falta de fondos |
| CONT | Pendiente |

El titular va exactamente así, en mayúsculas y sin nada más. Lo más seguro es copiar los datos del panel: en modo **Prueba**, **Inicio > Tarjeta de prueba** deja elegir la tarjeta y el resultado.

### Problemas comunes

- **"Una de las partes con la que intentás hacer el pago es de prueba":** Mercado Pago reconoció a quien compra como cuenta real. Cerrá todas las ventanas de incógnito, abrí una nueva, pagá con tarjeta sin iniciar sesión y usá un email que no tenga cuenta de Mercado Pago, como `comprador@example.com`.
- **"Tu tarjeta rechazó el pago" (`rejected_by_issuer`):** copiá todos los datos desde **Tarjeta de prueba** y volvé a intentar en el mismo pedido. En nuestras pruebas hubo cuatro rechazos antes de un pago aprobado y no supimos la causa: la API oculta el titular y los datos de la tarjeta, así que conviene sacar una captura del formulario antes de pagar.
- **Estado `action_required` con detalle `waiting_retry`:** no está en la tabla oficial de estados. Aparece después de un rechazo: el mismo link sirve para volver a intentar.

Qué revisar:

- [ ] Con APRO, el pedido queda pagado y llega el email.
- [ ] Con OTHE, la tienda deja volver a intentar.
- [ ] Con CONT, el pedido no figura como pagado.
- [ ] En **Inicio > Webhooks** de la aplicación, los avisos figuran entregados.

## 5. Probar una devolución

El pago de prueba no está en tu cuenta personal, sino en la cuenta de prueba que se crea con la aplicación.

1. En **Credenciales**, modo **Prueba**, la sección **Cuenta de prueba** tiene usuario, contraseña y código de verificación.
2. Entrá con esos datos a mercadopago.com.ar en una ventana de incógnito.
3. En **Actividad**, abrí el cobro y tocá **Devolver dinero**.
4. En el panel de la tienda tiene que aparecer el monto devuelto. Si no, tocá **Consultar el pago en Mercado Pago**.

Se puede devolver hasta 180 días después de la aprobación, si hay saldo en la cuenta.

## 6. Pasar a cobros reales

1. En **Credenciales**, elegí **Producción** y **Activar ambiente de producción**. Pide el rubro y el sitio web del negocio.
2. Reemplazá el Access Token por el de producción.
3. Repetí el paso 3 en modo **Producción**, con el sitio definitivo, y reemplazá también la firma secreta.
4. Publicá de nuevo y hacé una compra real de poco monto.

La cuenta de Mercado Pago tiene que ser la de quien vende: ahí llega la plata.

## Cómo funciona en el código

1. La tienda guarda el pedido con el precio calculado en el servidor.
2. Crea el pago con `POST /v1/orders` y manda al cliente al `checkout_url`. En `external_reference` va el id del pedido.
3. El aviso llega a `/api/mercado-pago`. Se comprueba la firma y se **vuelve a consultar el pago** con `GET /v1/orders/{id}`.
4. El pedido pasa a pagado solo si el pago está `processed` y `accredited`, en pesos y por el total exacto.

5. Las devoluciones y los contracargos llegan por el mismo aviso. El monto queda en `pedidos.devuelto`.
6. Al cancelar un pedido sin pagar se anula el link con `POST /v1/orders/{id}/cancel`.

Lo que conviene respetar en cualquier proyecto:

- No dar por pagado un pedido por lo que diga la dirección de vuelta: cualquiera puede escribirla.
- Aceptar avisos repetidos sin repetir sus efectos. Si falla algo, responder con error para que Mercado Pago reintente a los 15 minutos.
- Responder el aviso en menos de 22 segundos.
- Si el aviso no llega, poder confirmar el pago igual. Acá lo hace la página del pedido.

Para llevarlo a otro proyecto, los archivos son `src/lib/mercado-pago.ts` (conexión y firma), `src/lib/pedidos.ts` (reglas) y `src/app/api/mercado-pago/route.ts` (avisos).

## Documentación oficial

- [Crear la aplicación](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-application)
- [Crear el pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/create-order)
- [Avisos de pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/notifications)
- [Compra de prueba](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/integration-test/test-purchase-with-card)
- [Estados del pago](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/payment-management/status/order-status)
- [Devoluciones y cancelaciones](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/refunds-cancellations)
- [Contracargos](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/chargebacks/notifications)
- [Salir a producción](https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/go-to-production)
