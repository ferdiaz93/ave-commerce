# Decisiones

Qué se eligió, por qué, y qué haría cambiar de idea.

## Negocio

| Decisión | Por qué | Cuándo revisarla |
| --- | --- | --- |
| Sin cantidades de stock: cada talle y color se marca a mano como disponible o no | Es lo que la dueña puede mantener hoy | Si se venden prendas que ya no hay |
| Precio por menor y por mayor en cada producto, iguales para todos sus talles y colores | Así trabaja ella | Si algún talle empieza a costar distinto |
| Cada producto define su mínimo por mayor (6 si no se cambia) | Varía según la prenda | |
| El mínimo suma talles y colores de un mismo producto, sin mezclar productos | Regla fácil de explicar y de calcular | Si los revendedores piden surtido |
| Un producto puede venderse solo por menor o solo por mayor: se deja vacío el otro precio. Lo que es solo por mayor exige llegar a su mínimo para comprar | No todo se vende de las dos formas | |
| Un pedido puede mezclar precios por menor y por mayor | Sale de la regla anterior. La lista se guarda en cada prenda | |
| La oferta aplica solo al precio por menor | Supuesto, falta confirmarlo con la dueña | |
| Mismo precio con los dos medios de pago | Más simple para empezar | Si quiere premiar la transferencia |
| Entrega coordinada por WhatsApp, sin tarifas | No hay zonas ni precios definidos | Cuando los haya |
| Compra sin crear cuenta | Menos pasos, sobre todo en el celular | |

## Tecnología

### Una sola aplicación con Next.js
Tienda, panel y API comparten código, tipos y reglas de precio. Un backend aparte sumaría costo y trabajo sin resolver nada que hoy haga falta.

### Cloudflare Workers en lugar de Vercel
El plan gratis de Cloudflare permite uso comercial; en Vercel hace falta el plan pago. A cambio, hay un límite de **10 ms de procesamiento por visita** y se necesita OpenNext como adaptador.

Mediciones de diciembre de 2026 en el sitio publicado, en milisegundos:

| Qué | Procesamiento |
| --- | --- |
| Página de la tienda desde la caché | 1 a 11 |
| Página calculada en cada visita, antes de usar la caché | 14 a 29, con un pico de 115 |
| Panel con la sesión iniciada | 31 a 33 |
| Dirección que no existe | 4 a 138 |
| Estado del pedido | 5 a 87 |
| Aviso de Mercado Pago | 7 a 71 |

Son pocas muestras y ninguna visita falló, pero lo que no sale de la caché suele pasar el límite. **Antes de vender conviene evaluar el plan pago**, de unos USD 5 por mes, que entra en el presupuesto.

### Páginas guardadas en KV
Consecuencia del límite anterior. La contra es que un cambio del panel puede tardar hasta un minuto en verse. No afecta lo que se cobra: al comprar, el servidor vuelve a leer los precios.

### Supabase para base e ingreso
Postgres con permisos por fila y sistema de usuarios, gratis. Límites del plan: 500 MB, sin backups, y se pausa tras una semana sin uso.

### Fotos y videos en Cloudinary, no en Supabase
El plan gratis de Supabase tiene poco espacio y transferencia. Cloudinary además entrega cada foto en el tamaño justo. El archivo va directo del navegador a Cloudinary, con un permiso firmado, sin pasar por el servidor.

### Mercado Pago: Checkout Pro con Orders API
El cliente paga en la página de Mercado Pago, así la tienda nunca ve datos de tarjetas. Se usó Orders porque es la API nueva; Preferences es la anterior.

### Mailgun en lugar de Resend
El plan inicial era Resend. Se cambió porque ya había una cuenta de Mailgun y su plan gratis alcanza.

### Gemini para las descripciones
Primero se armó con Claude Haiku, que cuesta centavos pero pide cargar USD 5. Se cambió a Gemini 3.5 Flash-Lite porque tiene plan gratis. A cambio, Google puede usar lo que se le manda para mejorar sus productos: por eso solo recibe datos de la prenda. La IA solo propone el texto: la dueña lo revisa y lo guarda.

### El panel no devuelve plata
Solo muestra lo que se devolvió desde Mercado Pago. Un botón que mueve dinero es un riesgo que no se justifica para pocas devoluciones.

## Reglas al programar

- **El precio lo calcula el servidor.** Lo que manda el navegador solo se usa para avisar si algo cambió.
- **Un pago de Mercado Pago se confirma consultándoselo a Mercado Pago**, no por la dirección a la que vuelve el cliente. Las transferencias las marca la dueña a mano.
- **Toda operación se puede repetir sin efectos dobles:** pedidos, avisos de pago y emails.
- **Los permisos van en la base**, además de en las pantallas.
- **Las claves van en `.env.local`.** Las que empiezan con `NEXT_PUBLIC_` las ve cualquiera.
- **La dirección de un producto no cambia al editarlo**, para no romper links compartidos.
- **El pedido guarda una copia de nombre y precio**, para no cambiar si después se edita o se elimina el producto.
