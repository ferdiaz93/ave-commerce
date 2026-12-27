# Tienda online de ropa (reemplazo de Tiendanube)

Respondé siempre en español.

@AGENTS.md

## Decisiones tomadas (diciembre 2026)

Si contradicen algo de más abajo, vale lo de esta sección.

- **Stock:** por ahora no se manejan cantidades. Cada combinación de talle y color se marca a mano como disponible o no.
- **Precios:** cada producto tiene precio minorista y mayorista, iguales para todos sus talles y colores. La oferta aplica solo al minorista. Uno de los dos precios puede quedar vacío: ese producto no se vende de esa forma. Lo que se vende solo por mayor no se puede comprar sin llegar al mínimo del producto.
- **Regla mayorista:** cada producto define desde cuántas prendas vale el precio por mayor (6 si no se cambia). Se cuentan las prendas de ese producto, sumando talles y colores; no se mezclan productos distintos. Un pedido puede tener productos por menor y por mayor a la vez, así que la lista de precios se guarda en cada prenda (`pedido_items.lista_precios`).
- **Checkout:** `/comprar` guarda el pedido y `/pedido?id=…` muestra cómo sigue. El precio se recalcula siempre en el servidor. Mismo precio con los dos medios de pago, por ahora.
- **Mercado Pago:** Checkout Pro vía Orders API, con credenciales de prueba. Un pedido pasa a pagado solo después de consultarle el pago a Mercado Pago y comparar el total. El aviso llega a `/api/mercado-pago`; si no llega, la página del pedido lo confirma igual. Las devoluciones y contracargos quedan anotados en `pedidos.devuelto`; si se devuelve todo antes de entregar, el pedido pasa a cancelado. El panel nunca mueve plata: se devuelve desde la cuenta de Mercado Pago.
- **Transferencia:** el alias se carga en Ajustes. `TRANSFERENCIA_ALIAS` vale solo hasta que se guarda por primera vez desde el panel; un alias vacío apaga ese medio de pago.
- **Pedidos en el panel:** los pasos permitidos están en `destino()` (`src/lib/pedido.ts`). Los de Mercado Pago no se marcan pagados a mano. Al cancelar uno sin pagar también se anula su link de pago.
- **Emails:** Mailgun (cuenta de Fernando). Sin dominio propio solo se le avisa a la tienda, en `AVISOS_EMAIL`. Los emails a clientes se activan al configurar `EMAIL_REMITENTE` con un dominio verificado.
- **Descripciones con IA:** en el editor de productos, "Generar con IA" arma el texto desde las palabras clave con Gemini 3.5 Flash-Lite, en el plan gratis. Solo propone: no guarda. Sin `GEMINI_API_KEY` el botón no aparece. No tiene que inventar datos de la prenda.
- **WhatsApp:** consultas, comprobantes y entrega. El número está en `NEXT_PUBLIC_WHATSAPP` (por ahora, el de Fernando).
- **Envíos:** apagados por ahora. Se encienden con `ENVIOS_HABILITADOS=true`, que muestra todo en la tienda y en el panel; apagado, cualquier compra se coordina por WhatsApp y tiene que funcionar completa. Se cotizan con la API de MiCorreo (plan y etapas en `docs/envios.md`). El cliente elige domicilio, sucursal o coordinar por WhatsApp, y paga el envío junto con las prendas; el servidor vuelve a cotizar al confirmar. Falta probarlo con credenciales reales: sin ellas, sin código postal de origen o sin paquetes, la tienda no ofrece envíos y se coordina. Si no se puede cotizar, la compra tiene que poder seguir. El retiro en persona está previsto en la base, pero no se ofrece.
- **Dominio y facturación:** más adelante.
- **Cuentas:** Supabase y Cloudinary a nombre de Fernando. Mercado Pago también, solo para pruebas; antes de vender hay que pasarlo a la cuenta de la dueña.
- **Hosting:** Cloudflare Workers con OpenNext. Sitio de prueba: https://ave-commerce.ave-commerce.workers.dev
- **CPU en Cloudflare:** el plan Free limita a 10 ms por pedido. Medido el 24/12/2026: una página fija servida desde caché usa 2–6 ms; una generada en cada visita, 14–29 ms. Por eso la tienda pública tiene que salir de caché. Si no alcanza, el plan pago cuesta unos USD 5 por mes.
- **Caché:** las páginas de la tienda se guardan armadas en KV (`ave-commerce-cache`). Toda acción del panel que cambie algo visible en la tienda tiene que llamar a `revalidatePath("/", "layout")`. El aviso puede tardar hasta un minuto en llegar a todos lados. Las páginas públicas no pueden usar cookies ni `searchParams` en el servidor, porque dejarían de salir de caché.
- **Buscadores:** la tienda pide no aparecer en Google hasta el lanzamiento (`ABIERTA_A_BUSCADORES` en `src/lib/sitio.ts`).
- **Supabase:** proyecto en São Paulo (`sa-east-1`).
- **Ramas:** se trabaja en `development`, lo probado pasa a `staging`, y `main` queda para lo que esté a la venta.
- **Documentación:** está en `docs/`. Si cambia una decisión, una integración o la estructura, actualizala en el mismo commit.
- **Diseño:** https://www.figma.com/design/LuY0jXcmAKHxmangnrPFdA/ave-store (marca "ave", textos y fotos provisorios).

## Contexto del proyecto

Proyecto freelance para una amiga que vende ropa en Tiendanube (plan Impulso, ~$79.000 ARS/mes, unos USD 53).
Problemas a resolver:
1. El panel de Tiendanube le resulta confuso: necesita un panel MUY simple para cargar productos, cambiar precios y gestionar pedidos.
2. Bajar costos: el costo fijo de infraestructura debe quedar en USD 0–5/mes al arrancar (planes gratuitos).

Supuestos:
- Una sola administradora (la dueña). Los clientes compran sin crear cuenta.
- La mayoría de las compras son desde el celular: mobile first y carga rápida.
- Todo lo que no sea imprescindible para vender queda para la fase 2.

## Stack

- Next.js (App Router) + TypeScript, deploy en Cloudflare (gratis, uso comercial OK) o Vercel Pro más adelante.
- Supabase (plan Free): Postgres + Auth para el login del panel.
  - Free: 500 MB DB, 1 GB archivos (máx. 50 MB por archivo), 5 GB transferencia, sin backups automáticos, pausa tras 1 semana sin uso.
  - Por eso: las fotos y videos NO van a Supabase Storage, y hay que armar un backup diario propio (pg_dump desde GitHub Actions).
- Cloudinary (plan gratis) para fotos y videos: optimización y CDN.
- Mailgun (plan gratis) para emails de pedidos.
- Mercado Pago Checkout Pro para pagos, con webhook de confirmación. También pago por transferencia.
- Dominio .com.ar (NIC Argentina).

## Alcance del MVP

### Tienda pública
- Inicio: banner editable y productos destacados.
- Catálogo por categoría, filtro por talle, orden por precio.
- Ficha de producto: galería de fotos, video opcional, selector talle/color que solo muestra combinaciones con stock, guía de talles.
- Carrito guardado en el navegador, sin login.
- Checkout: datos de contacto, envío (retiro o tarifa fija por zona), pago con Mercado Pago Checkout Pro o transferencia.
- Confirmación: página de gracias + email con resumen del pedido.
- Páginas fijas: cómo comprar, envíos, cambios, contacto, botón de WhatsApp.
- SEO básico: títulos, descripciones, Open Graph, sitemap.

### Panel de administración
Regla de diseño: cada tarea común se resuelve en una sola pantalla, sin menús anidados ni términos técnicos.
- Login con email solo para la dueña.
- Productos: nombre, descripción, precio, precio de oferta, categoría; subir fotos arrastrando (compresión automática) y video opcional; interruptor mostrar/ocultar.
- Grilla talle × color con stock por combinación.
- Precios en bloque: subir un % a toda la tienda o a una categoría.
- Pedidos: estados (pendiente de pago, pagado, enviado, entregado, cancelado), detalle, cambio de estado, número de seguimiento.
- Stock automático: se descuenta cuando Mercado Pago confirma el pago (webhook); en transferencias, cuando ella marca el pedido como pagado.
- Email a la dueña por cada pedido nuevo.
- Configuración: zonas y tarifas de envío, datos para transferencia, banner del inicio.
- Resumen: ventas del mes y pedidos pendientes de enviar.

### Fuera del MVP (fase 2)
Cupones, cotización automática con Correo Argentino/Andreani, cuentas de cliente, fotos por color, carritos abandonados, facturación electrónica ARCA, catálogo de Instagram/Facebook, analytics y píxel de Meta.

## Plan de trabajo (100–125 h)

1. Base del proyecto (8–12 h): repo, modelo de datos (productos, variantes, pedidos), login del panel, deploy inicial.
2. Panel de productos (25–30 h): alta/edición, fotos y video, grilla de talles y colores, precios en bloque.
3. Tienda pública (25–30 h): inicio, catálogo, ficha, carrito, páginas fijas, SEO.
4. Checkout y pagos (15–20 h): Checkout Pro, webhook, descuento de stock, transferencia, emails.
5. Panel de pedidos y configuración (12–15 h): estados, seguimiento, zonas de envío, resumen.
6. Migración y lanzamiento (10–13 h): importar el catálogo exportado de Tiendanube (CSV), dominio, pruebas de compra reales, backups.
7. Capacitación (5 h): sesión con ella y guía corta de uso.

Tiendanube sigue activo hasta que la tienda nueva pase pruebas de compra reales; recién ahí se apunta el dominio.

## Forma de trabajar

- Avanzar por las fases en orden; antes de cada fase, proponer el plan y esperar mi OK.
- Priorizar simplicidad y bajo costo sobre features.
- Nunca subir credenciales al repo: usar variables de entorno (.env.local, .env.example sin valores reales).
