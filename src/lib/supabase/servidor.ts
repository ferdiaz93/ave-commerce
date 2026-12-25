import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { entornoSupabase } from "./entorno";

export async function crearClienteServidor() {
  const almacen = await cookies();
  const { url, clave } = entornoSupabase();
  return createServerClient(url, clave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll(nuevas) {
        try {
          nuevas.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Un Server Component no puede escribir cookies; las renueva proxy.ts.
        }
      },
    },
  });
}
