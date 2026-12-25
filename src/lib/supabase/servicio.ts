import "server-only";
import { entornoSupabase } from "./entorno";

/** Consulta con la clave secreta, que se saltea los permisos: usar solo desde el servidor. */
export async function base(
  metodo: "GET" | "POST" | "PATCH", ruta: string, cuerpo?: unknown,
  devolver: "minimal" | "representation" = "minimal", opciones: RequestInit = { cache: "no-store" },
) {
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SECRET_KEY.");
  const r = await fetch(`${entornoSupabase().url.replace(/\/$/, "")}/rest/v1/${ruta}`, {
    ...opciones,
    method: metodo,
    headers: { apikey: clave, "content-type": "application/json", prefer: `return=${devolver}` },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error(`La base respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}
