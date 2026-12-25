# ave-commerce

Tienda online de ropa con panel de administración. Qué se hizo, cómo está armado y por qué: [docs](docs/README.md).

## Primera vez

1. `npm install`
2. Creá un proyecto en Supabase. Copiá `.env.example` a `.env.local` y completá la URL y la clave *publishable* (botón **Connect**).
3. Creá las tablas: `npx supabase login`, `npx supabase link` y `npx supabase db push --remote`.
4. En Supabase, en la configuración de Authentication, desactivá el registro de usuarios nuevos.
5. En Authentication > Users, creá la usuaria con email y contraseña. Después, en el SQL Editor, dale acceso al panel:

   ```sql
   insert into public.administradoras (user_id)
   select id from auth.users where email = 'EMAIL_DE_LA_USUARIA';
   ```

6. Para las fotos, creá una cuenta gratis en Cloudinary. En Settings > API Keys están el *cloud name*, la *API key* y el *API secret*: copialos en `.env.local`. Sin esto el panel funciona, pero no deja cargar fotos.
7. En `NEXT_PUBLIC_WHATSAPP` va el número de la tienda, solo dígitos: 549, característica y número. Sin esto no aparecen los botones de WhatsApp.
8. Para vender hacen falta la clave secreta de Supabase (Project Settings > API Keys) y al menos un medio de pago:
   - **Mercado Pago:** seguí la guía de [docs/mercado-pago.md](docs/mercado-pago.md).
   - **Transferencia:** cargá el alias en el panel, en Ajustes. `TRANSFERENCIA_ALIAS` sirve solo como valor inicial.
9. Para recibir un email por cada pedido hace falta una cuenta en Mailgun. En Send > Domains, entrá al dominio *sandbox*, agregá tu email en "Authorized recipients" y confirmalo desde el email que te llega. Después completá `MAILGUN_API_KEY`, `MAILGUN_DOMINIO` y `AVISOS_EMAIL`.
10. `npm run dev` y entrá a http://localhost:3000/panel

Para cargar los productos de ejemplo, pegá `supabase/seed.sql` en el SQL Editor. No lo uses en la tienda real.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Desarrollo local |
| `npm test` | Prueba las reglas, las tablas y los permisos, con un Postgres en memoria |
| `npm run lint` / `npm run typecheck` | Revisa el código |
| `npm run preview` | Compila y corre en el motor de Cloudflare, en tu máquina |
| `npm run deploy` | Publica en Cloudflare (antes, `npx wrangler login`) |

Publicá siempre con `npm run deploy`: antes de compilar borra las consultas guardadas, para que la tienda no salga con precios viejos.

Las variables de `.env.local` se incorporan al compilar: si cambian, hay que volver a publicar. Las que no empiezan con `NEXT_PUBLIC_` quedan solo en el servidor.

Si hay migraciones nuevas en `supabase/migrations`, aplicalas con `npx supabase db push --remote` antes de publicar.
