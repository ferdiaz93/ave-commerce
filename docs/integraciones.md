# Integraciones

Cada servicio, dónde se configura, qué variables usa y qué conviene saber para repetirlo en otro proyecto. Mercado Pago tiene [su propia guía](mercado-pago.md).

| Servicio | Para qué | Código |
| --- | --- | --- |
| Supabase | Base de datos e ingreso al panel | `src/lib/supabase`, `supabase/migrations` |
| Cloudflare | Publicar el sitio | `wrangler.jsonc`, `open-next.config.ts` |
| Cloudinary | Fotos y videos | `src/lib/cloudinary.ts`, `src/lib/medios.ts` |
| Mercado Pago | Cobros | `src/lib/mercado-pago.ts` |
| Mailgun | Emails de pedidos | `src/lib/emails.ts` |
| MiCorreo | Cotizar envíos | `src/lib/micorreo.ts` |
| Claude | Escribir descripciones desde palabras clave | `src/lib/descripcion-ia.ts` |
| WhatsApp | Consultas, comprobantes y entrega | `src/lib/sitio.ts` |

Las cuentas están a nombre de Fernando. Mercado Pago tiene que pasar a la dueña antes de vender, porque ahí llega la plata.

## Supabase

**Configurar:** pasos 2 a 5 del [README](../README.md).

| Variable | Qué es |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Dirección del proyecto |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública, limitada por los permisos de la base |
| `SUPABASE_SECRET_KEY` | Empieza con `sb_secret_` y saltea los permisos. Solo en el servidor |

**Para tener en cuenta:**
- El comando de Supabase apunta por defecto a una base local. Para la real hay que agregar `--remote`.
- Primero se aplican las migraciones y después se publica: la compilación lee la base.
- Una migración aplicada no se edita. Los cambios van en un archivo nuevo.
- Crear un usuario no alcanza para entrar al panel: también tiene que estar en `administradoras`.
- La clave nueva va en el encabezado `apikey`. La vieja `service_role` no se usa.

## Cloudflare

**Configurar:** cuenta gratis, `npx wrangler login` y `npm run deploy`. En un proyecto nuevo hay que crear el espacio KV y poner su id en `wrangler.jsonc`, además de cambiar el nombre del Worker.

| En `wrangler.jsonc` | Para qué |
| --- | --- |
| `NEXT_INC_CACHE_KV` y `NEXT_TAG_CACHE_KV` | Páginas armadas y avisos de cuáles rehacer |
| `LIMITE_PEDIDOS` y `LIMITE_ENVIOS` | Hasta 10 intentos de compra y 20 consultas de envío por minuto desde la misma conexión |
| `LIMITE_IA` | Hasta 10 descripciones con IA por minuto en el panel |
| `observability` | Registros y consumo |

**Para tener en cuenta:**
- Las variables de `.env.local` se incorporan **al compilar**. Si cambia una, hay que publicar de nuevo.
- Hay que publicar con `npm run deploy`, que antes borra las consultas guardadas. Sin ese paso, el sitio puede salir con precios viejos.
- `npm run preview` corre el sitio en local con el mismo motor de Cloudflare. Sirve para encontrar errores que `npm run dev` no muestra.
- Al cambiar de dominio hay que actualizar `URL_SITIO` en `src/lib/sitio.ts` y la dirección de avisos en Mercado Pago.

## Cloudinary

**Configurar:** en Settings > API Keys están los tres datos.

| Variable | Qué es |
| --- | --- |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Nombre de la cuenta, aparece en cada foto |
| `CLOUDINARY_API_KEY` | Identifica la clave |
| `CLOUDINARY_API_SECRET` | Firma los permisos. Solo en el servidor |

**Cómo funciona:**
1. El navegador achica la foto (2000 px como máximo) y pide un permiso al servidor.
2. La sube directo a Cloudinary con ese permiso.
3. Al guardar, el servidor comprueba con la firma de Cloudinary que el archivo se haya subido a esta cuenta.
4. Lo que se quita del producto se borra también de Cloudinary, después de guardar.

**Para tener en cuenta:**
- Límites del panel: 20 archivos por producto, 10 MB por foto y 50 MB por video.
- El tamaño y el recorte se piden en la dirección de cada foto (`miniatura()`).
- La miniatura de un video necesita `f_jpg`; sin eso Cloudinary devuelve el video.

## Mailgun

**Configurar:** paso 9 del [README](../README.md).

| Variable | Qué es |
| --- | --- |
| `MAILGUN_API_KEY` | Clave de la cuenta. Solo en el servidor |
| `MAILGUN_DOMINIO` | El dominio *sandbox* o el propio |
| `AVISOS_EMAIL` | Quién recibe los pedidos |
| `EMAIL_REMITENTE` | Remitente con dominio propio. Al completarla se activan los emails a clientes |
| `MAILGUN_API` | Solo si la cuenta está en Europa |

**Para tener en cuenta:**
- El plan gratis permite 100 emails por día y un dominio propio.
- El *sandbox* solo escribe a direcciones autorizadas y confirmadas, hasta cinco. Por eso todavía no se les escribe a los clientes.
- Con el *sandbox*, los emails pueden caer en spam. Se corrige al verificar un dominio propio.
- Mailgun no evita envíos repetidos. Antes de mandar se anota en `pedidos.avisado_en`, y si falla se borra esa marca para reintentar.

## MiCorreo (Correo Argentino)

**Configurar:** crear una cuenta en MiCorreo y pedirle a Correo las credenciales de la API con el formulario de integraciones de su [página de contacto](https://www.correoargentino.com.ar/MiCorreo/public/contact).

| Variable | Qué es |
| --- | --- |
| `ENVIOS_HABILITADOS` | Con `true` enciende los envíos. Vacía, están apagados |
| `MICORREO_USUARIO` y `MICORREO_CLAVE` | Credenciales de la API. No son las de la web. Solo en el servidor |
| `MICORREO_CLIENTE` | Número de cliente de la cuenta |
| `MICORREO_API` | Vacía para producción. Para credenciales de prueba, `https://apitest.correoargentino.com.ar/micorreo/v1` |

**Para tener en cuenta:**
- Las credenciales de prueba y las de producción son distintas.
- Cada consulta usa un permiso que dura unas horas. Se guarda en memoria y se renueva solo. El vencimiento viene en hora argentina.
- Sin credenciales la tienda funciona igual y el envío se coordina.
- La misma API puede crear envíos en la cuenta (`/shipping/import`). No se usa.
- El manual de Paq.ar es de otro servicio, para empresas con contrato, y no cotiza.

El plan y las reglas están en [envios.md](envios.md).

## Claude (descripciones con IA)

**Configurar:** crear una cuenta en la [consola de Claude](https://platform.claude.com), cargar saldo en **Billing** y crear una clave en **API Keys**. Es una cuenta aparte de claude.ai.

| Variable | Qué es |
| --- | --- |
| `ANTHROPIC_API_KEY` | Clave secreta, solo en el servidor. Vacía, el botón no aparece |

**Para tener en cuenta:**
- Usa Claude Haiku 5.5. El modelo y las instrucciones de estilo están al principio de `src/lib/descripcion-ia.ts`.
- Se le mandan las palabras clave, el nombre y la categoría del producto. Ningún dato de clientes.
- El texto queda en el campo para revisarlo. No se guarda hasta tocar **Guardar cambios**.
- Las instrucciones le piden no inventar telas ni medidas, pero puede equivocarse: hay que leerlo antes de guardar.
- Si falla (sin saldo, clave inválida, sin conexión), el panel avisa y el producto se puede guardar igual. El motivo queda en los registros de Cloudflare.

**Cómo se cobra** (consultado el 26 de diciembre de 2026):
- Es saldo prepago. La tarjeta se cobra al cargar saldo, no por cada texto.
- La carga mínima es de USD 5, más los impuestos que apliquen. Vence al año y no se devuelve.
- Cada texto descuenta unos USD 0,0004 del saldo. Es una estimación: falta medirla con textos reales.
- Si el saldo se termina, el botón avisa que no pudo generar y no se cobra nada más.
- La recarga automática tiene que quedar **apagada** en **Billing**. Encendida, cobra sola cuando baja el saldo.
- Paga quien es titular de la cuenta.

**Cómo probarlo** (pendiente, hasta ahora se probó con una IA simulada):
1. Cargar el saldo, crear la clave y ponerla en `.env.local` como `ANTHROPIC_API_KEY`.
2. Correr `npm run dev`, entrar al panel y abrir un producto. Si ya estaba corriendo, reiniciarlo. Usa la base real: no tocar **Guardar cambios** si es solo una prueba.
3. Escribir palabras clave reales y tocar **Generar con IA**. Probar con varias prendas, y también con muy pocas palabras.
4. Revisar en cada texto que no invente telas, medidas, talles ni colores, que use voseo y que no pase de 90 palabras.
5. Probar **Generar otra** y **Volver a lo que escribí**.
6. Mirar en la consola de Claude cuánto se gastó y corregir la estimación de arriba.
7. Si está bien, publicar con `npm run deploy` y repetir una prueba en el sitio.

## WhatsApp

No es una integración con API: son links `wa.me` con el mensaje ya escrito, gratis y sin configuración.

| Variable | Qué es |
| --- | --- |
| `NEXT_PUBLIC_WHATSAPP` | Número de la tienda: 549, característica y número, solo dígitos |

Para escribirle a un cliente desde el panel, `celularWhatsapp()` (`src/lib/pedido.ts`) convierte lo que haya escrito, por ejemplo `011 15 5555 0134`, al formato que pide WhatsApp.

## Cómo probar sin tocar los servicios reales

`MERCADO_PAGO_API`, `MAILGUN_API`, `MICORREO_API` y `ANTHROPIC_BASE_URL` cambian la dirección de esos servicios. Apuntándolas a un servidor propio se pueden simular rechazos, caídas y devoluciones. En producción, `MERCADO_PAGO_API` va siempre vacía.
