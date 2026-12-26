# Arquitectura

```mermaid
flowchart LR
  Cliente --> CF[Tienda en Cloudflare]
  Dueña --> CF
  CF --> KV[(KV: páginas armadas)]
  CF --> SB[(Supabase: base e ingreso)]
  CF <--> MP[Mercado Pago]
  CF --> MG[Mailgun]
  CF --> CA[MiCorreo]
  CF --> IA[Claude: descripciones]
  Dueña -- sube fotos --> CL[Cloudinary]
  CL -- fotos y videos --> Cliente
```

Es una sola aplicación de Next.js (App Router, TypeScript, Tailwind) que corre en Cloudflare Workers con OpenNext. No hay un backend aparte.

## Carpetas

| Carpeta | Contenido |
| --- | --- |
| `src/app/(tienda)` | Páginas públicas |
| `src/app/panel` | Panel. Lo que está en `(privado)` exige ser administradora |
| `src/app/api` | Pedidos, avisos de Mercado Pago y cotización de envíos |
| `src/lib` | Reglas de negocio y conexión con cada servicio |
| `src/proxy.ts` | Corta el paso al panel a quien no ingresó |
| `supabase/migrations` | Tablas, permisos y funciones de la base, en orden |
| `tests` | Pruebas automáticas |

Dentro de `src/lib` hay dos clases de archivos:

- **Reglas sin claves** (`carrito`, `pedido`, `precios`, `producto`, `envio`, `ajustes`): las usan el navegador y el servidor, así las dos partes calculan igual.
- **Solo servidor**, marcados con `server-only` (`pedidos`, `mercado-pago`, `micorreo`, `cotizacion`, `descripcion-ia`, `emails`, `cloudinary`, `configuracion`, `tienda`, `sesion`, `limite`, y `servidor` y `servicio` dentro de `supabase`): si uno se importa por error desde el navegador, la compilación falla.

## Base de datos

| Tabla | Qué guarda |
| --- | --- |
| `administradoras` | Quién puede entrar al panel |
| `categorias` | Categorías, su orden y el peso de una prenda |
| `productos` | Nombre, precios, mínimo por mayor, visible y destacado |
| `variantes` | Cada talle y color, y si está disponible |
| `producto_medios` | Fotos y videos, con su orden |
| `pedidos` | Cliente, total, estado, medio de pago, entrega, costo de envío y monto devuelto |
| `pedido_items` | Las prendas, con el nombre y precio del momento de la compra |
| `configuracion` | Una sola fila: datos de transferencia, del inicio y de envío |

Los importes están en pesos enteros, sin centavos.

Las operaciones que tocan varias tablas son funciones de la base, para que se guarde todo o nada: `guardar_producto`, `ajustar_precios`, `guardar_envios` y `guardar_pedido`. `resumen_pedidos` calcula los números del inicio del panel.

### Permisos

La seguridad está en la base (RLS), no solo en las pantallas:

| Quién | Qué puede |
| --- | --- |
| Visitante | Ver productos visibles, categorías y el banner |
| Administradora | Todo el catálogo y los ajustes. De los pedidos, cambiar solo estado, fecha de pago y seguimiento |
| Servidor, con la clave secreta | Crear pedidos y registrar pagos y devoluciones |

Un visitante no puede crear pedidos ni leer el alias consultando la base: pasa siempre por el servidor, que revisa los datos. El alias se lo muestra la página del pedido, si eligió transferencia.

## Páginas y caché

- **Tienda:** las páginas se guardan armadas en KV y se sirven sin volver a calcularlas.
- **Panel y `/api`:** se calculan en cada visita.

Cuando la dueña guarda un producto o un ajuste, la acción llama a `revalidatePath("/", "layout")` y la tienda se rehace en la próxima visita. Puede tardar hasta un minuto en verse en todos lados. Por las dudas, todo se rehace una vez por día.

Consecuencia al programar: **una página pública no puede leer cookies ni `searchParams` en el servidor**, porque dejaría de salir de la caché. Por eso los filtros, el carrito y el estado del pedido se resuelven en el navegador.

## Cómo viaja un pedido

1. El carrito vive en el navegador (`localStorage`).
2. `/comprar` manda los datos a `POST /api/pedidos`. El servidor vuelve a leer precios y talles, y a cotizar el envío. Si algo cambió, avisa y no guarda.
3. El pedido se guarda con un id elegido por el navegador: si se corta la conexión y se reintenta, no se duplica.
4. Con Mercado Pago, se crea el pago y el cliente va a pagar allá. Con transferencia, ve el alias en `/pedido?id=…`.
5. Mercado Pago avisa a `/api/mercado-pago`. Se revisa la firma, se consulta el pago y se compara el total. Recién ahí el pedido pasa a pagado.
6. Si el aviso no llega, lo confirma la página del pedido cuando el cliente vuelve, o el botón **Consultar el pago** del panel.
7. Sale el email a la tienda, una sola vez: con Mercado Pago, cuando se acredita el pago; con transferencia, al hacer el pedido.

La página del pedido la puede ver quien tenga el link, por eso no muestra nombre, celular, email ni dirección.

### Estados

```mermaid
stateDiagram-v2
  [*] --> esperando_pago
  esperando_pago --> pagado
  pagado --> enviado
  pagado --> entregado
  enviado --> entregado
  esperando_pago --> cancelado
  pagado --> cancelado
  enviado --> cancelado
```

En el panel, `pagado` se muestra como "Para entregar". Los pasos permitidos, incluido volver atrás, están en `destino()` (`src/lib/pedido.ts`). Casos especiales:

- Un pago de Mercado Pago no se puede marcar ni deshacer a mano.
- Al cancelar un pedido sin pagar se anula también su link de pago. Si el cliente pagó justo antes, no se cancela.
- Si entra plata de un pedido cancelado que no estaba pagado, vuelve a "Para entregar".
- Si se devuelve todo antes de enviarlo, pasa a cancelado. Si ya estaba enviado o entregado, conserva el estado y muestra lo devuelto.

## Pruebas

`npm test` aplica las migraciones reales en un Postgres en memoria y revisa permisos, funciones y reglas. No toca Supabase ni necesita claves.
