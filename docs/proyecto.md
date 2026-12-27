# El proyecto

Tienda online de ropa con un panel de administración simple, para reemplazar una tienda en Tiendanube. Estado al 25 de diciembre de 2026.

## Qué resuelve

1. **Un panel fácil de usar.** El de Tiendanube le resulta confuso a la dueña. Acá, cada tarea común se hace en una sola pantalla y sin términos técnicos.
2. **Menos costo fijo.** Tiendanube cuesta unos USD 53 por mes. La meta es gastar entre USD 0 y 5.

Hay una sola administradora. Los clientes compran sin crear cuenta, casi siempre desde el celular.

## Qué se hizo

### Diseño
Pantallas de la tienda y del panel en [Figma](https://www.figma.com/design/LuY0jXcmAKHxmangnrPFdA/ave-store), antes de programar. La marca "ave", los textos y las fotos son provisorios.

### Fase 1: base
Proyecto en Next.js, modelo de datos con permisos en Supabase, ingreso al panel y primera publicación en Cloudflare.

### Fase 2: panel de productos
Alta y edición con fotos y video, talles y colores, precio por menor, por mayor o los dos, y oferta, mostrar, ocultar o eliminar, cambiar los precios de un producto desde la lista, y subir o bajar precios por porcentaje viendo antes cómo quedan.

### Fase 3: tienda pública
Inicio, catálogo por categoría con filtros, ficha de producto, carrito, páginas fijas y datos para buscadores. Durante esta fase se agregó que cada producto defina desde cuántas prendas vale el precio por mayor.

### Fase 4: compra y pagos
Compra sin cuenta, Mercado Pago, transferencia, página de seguimiento del pedido y email a la tienda por cada pedido.

### Fase 5: pedidos y ajustes
Resumen al entrar, lista y detalle de pedidos, cambios de estado, número de seguimiento, cancelaciones, devoluciones, y ajustes de transferencia e inicio.

## Qué se probó

| Qué | Cómo |
| --- | --- |
| Reglas de precios, pedidos, permisos y estados | Pruebas automáticas (`npm test`) |
| Compra completa y casos de error | En el motor de Cloudflare, en local, con Mercado Pago, Mailgun y Supabase simulados |
| Compra aprobada con Mercado Pago | En el sitio publicado, con tarjeta de prueba |
| Pago rechazado y nuevo intento | En el sitio publicado, con tarjeta de prueba |
| Devolución total | En el sitio publicado, con la cuenta de prueba |
| Email a la tienda | En el sitio publicado, con Mailgun |

Sin confirmar todavía:

- Que los avisos automáticos de Mercado Pago lleguen con respuesta 200 (se ve en la aplicación, en **Inicio > Webhooks**).
- La devolución parcial y el contracargo, que se probaron solo simulados.
- Los emails a clientes, que necesitan un dominio propio.
- Una compra con plata real.
- Las descripciones con IA desde el panel publicado, y el límite diario de Gemini ([pasos](integraciones.md#gemini-descripciones-con-ia)).

## Qué falta

### Fase 6: migración y lanzamiento
- Importar el catálogo desde el CSV de Tiendanube.
- Backup diario de la base. El plan gratis de Supabase no los hace.
- Separar la base de pruebas de la real: hoy hay una sola.
- Dominio propio, que también habilita los emails a clientes.
- Pasar Mercado Pago a la cuenta de la dueña y activar producción.
- Cambiar el WhatsApp por el de la tienda.
- Borrar los pedidos y productos de prueba.
- Permitir que aparezca en buscadores (`ABIERTA_A_BUSCADORES` en `src/lib/sitio.ts`).
- Definir si se contrata el plan pago de Cloudflare (ver [decisiones.md](decisiones.md)).

Tiendanube sigue activa hasta que la tienda nueva pase compras reales.

### Fase 7: capacitación
Una sesión con la dueña y una guía corta de uso.

### Para definir con la dueña
- Descuento por pagar con transferencia.
- Si la oferta aplica solo al precio por menor, como ahora.
- Redondeo de precios a la centena.
- Guía de talles, política de cambios, y textos y foto definitivos.

### Para más adelante
Cantidades de stock, tarifas de envío, cupones, cuentas de cliente, fotos por color, carritos abandonados, factura electrónica y analytics.

## Forma de trabajar

- Se avanza por fases. Antes de cada una se propone un plan y se espera el visto bueno.
- Se prioriza lo simple y barato sobre sumar funciones.

| Rama | Qué tiene |
| --- | --- |
| `development` | El trabajo de todos los días |
| `staging` | Lo que ya está probado |
| `main` | Reservada para lo que esté a la venta. Hoy tiene solo la fase 1 |

Subir a una rama no publica nada: el sitio se actualiza con `npm run deploy` desde la computadora.
