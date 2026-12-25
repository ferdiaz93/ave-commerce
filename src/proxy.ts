import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { entornoSupabase } from "@/lib/supabase/entorno";

const INGRESO = "/panel/ingresar";

// Renueva la sesión y corta el paso a quien no ingresó. El permiso de
// administradora se verifica en exigirAdmin() y en las políticas de la base.
export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const { url, clave } = entornoSupabase();
  const supabase = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(nuevas, cabeceras) {
        nuevas.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        nuevas.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        Object.entries(cabeceras).forEach(([k, v]) => respuesta.headers.set(k, v));
      },
    },
  });

  // getClaims verifica la firma; no reemplazar por getSession.
  const { data } = await supabase.auth.getClaims();
  if (data?.claims || request.nextUrl.pathname === INGRESO) return respuesta;

  const redireccion = NextResponse.redirect(new URL(INGRESO, request.url));
  respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
  for (const k of ["cache-control", "expires", "pragma"]) {
    const v = respuesta.headers.get(k);
    if (v) redireccion.headers.set(k, v);
  }
  return redireccion;
}

export const config = { matcher: ["/panel", "/panel/:path*"] };
