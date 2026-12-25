// Next reemplaza estas variables al compilar, por eso se nombran completas.
export function entornoSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !clave) {
    throw new Error("Faltan las claves de Supabase. Copiá .env.example a .env.local y completalas.");
  }
  return { url, clave };
}
