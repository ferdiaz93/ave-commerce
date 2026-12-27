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
| Gemini | Escribir descripciones desde palabras clave | `src/lib/descripcion-ia.ts` |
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
4. Lo que se quita del producto se borra también de Cloudinary, después de guardar. Al eliminar un producto desde el panel se borran todos sus archivos.

**Para tener en cuenta:**
- Límites del panel: 20 archivos por producto, 10 MB por foto y 50 MB por video.
- Borrar un producto a mano en Supabase deja sus archivos sueltos en Cloudinary: hacerlo siempre desde el panel. También queda suelto lo que se sube y no se guarda.
- El plan gratis da 25 créditos: cada uno vale 1 GB guardado, 1 GB visto o 1.000 transformaciones. El uso se ve en la consola de Cloudinary, y avisa por email cerca del límite.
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

## Gemini (descripciones con IA)

**Configurar:** entrar a [Google AI Studio](https://aistudio.google.com/api-keys) con una cuenta de Google y crear una clave. No pide tarjeta. Si aparece **Verification needed**, se verifica el proyecto escaneando un código con el celular.

| Variable | Qué es |
| --- | --- |
| `GEMINI_API_KEY` | Clave secreta, solo en el servidor. Vacía, el botón no aparece |

**Para tener en cuenta:**
- Usa Gemini 3.5 Flash-Lite. El modelo y las instrucciones de estilo están al principio de `src/lib/descripcion-ia.ts`.
- Se le mandan las palabras clave, el nombre y la categoría del producto. En el plan gratis Google puede usar esos datos para mejorar sus productos, y pueden leerlos personas: **nunca mandar datos de clientes**.
- Los textos van de 50 a 90 palabras. Si Gemini no respeta el largo se le pide una vez más. El color se menciona solo si está en las palabras clave.
- El texto queda en el campo para revisarlo. No se guarda hasta tocar **Guardar cambios**.
- Las instrucciones le piden no inventar telas ni medidas, pero puede equivocarse: hay que leerlo antes de guardar.
- Si falla (clave inválida, límite gratis, sin conexión), el panel avisa y el producto se puede guardar igual. El motivo queda en los registros de Cloudflare.

**Costo** (consultado el 26 de diciembre de 2026):
- El plan gratis no cobra ni la entrada ni la salida, y no hay saldo que cargar.
- Permite 15 pedidos por minuto (medido el 26 de diciembre de 2026); el panel corta antes, en 10. También hay un límite por día, que se ve en [AI Studio](https://aistudio.google.com/rate-limit). El diario se renueva a la medianoche de California. Al llegar, el botón avisa y no se cobra nada.
- No activar la facturación (**Set up billing**) en ese proyecto: pasa al plan pago, unos USD 0,17 cada 100 descripciones.
- Google puede cambiar los límites o los modelos gratis.

**Qué se probó con Gemini real:** unos 30 textos, llamando a la función sin pasar por el panel. Tardan entre 1 y 5 segundos. Cuantas más palabras clave, mejor sale: con una sola, el texto es genérico. Con las primeras instrucciones llegó a inventar bolsillos; se reforzaron y no volvió a pasar.

**Cómo probarlo en el panel** (pendiente):
1. Crear la clave y ponerla en `.env.local` como `GEMINI_API_KEY`.
2. Correr `npm run dev`, entrar al panel y abrir un producto. Si ya estaba corriendo, reiniciarlo. Usa la base real: no tocar **Guardar cambios** si es solo una prueba.
3. Escribir palabras clave reales y tocar **Generar con IA**. Probar con varias prendas, y también con muy pocas palabras.
4. Revisar en cada texto que no invente telas, medidas, talles ni colores, que use voseo que tenga entre 50 y 90 palabras y que no nombre colores que no se escribieron.
5. Probar **Generar otra** y **Volver a lo que escribí**.
6. Mirar en AI Studio el límite diario y anotarlo arriba.
7. Si está bien, publicar con `npm run deploy` y repetir una prueba en el sitio.

## WhatsApp

No es una integración con API: son links `wa.me` con el mensaje ya escrito, gratis y sin configuración.

| Variable | Qué es |
| --- | --- |
| `NEXT_PUBLIC_WHATSAPP` | Número de la tienda: 549, característica y número, solo dígitos |

Para escribirle a un cliente desde el panel, `celularWhatsapp()` (`src/lib/pedido.ts`) convierte lo que haya escrito, por ejemplo `011 15 5555 0134`, al formato que pide WhatsApp.

## Cómo probar sin tocar los servicios reales

`MERCADO_PAGO_API`, `MAILGUN_API`, `MICORREO_API` y `GEMINI_API` cambian la dirección de esos servicios. Apuntándolas a un servidor propio se pueden simular rechazos, caídas y devoluciones. En producción, `MERCADO_PAGO_API` va siempre vacía.
