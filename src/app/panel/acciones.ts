"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type EstadoIngreso = { error: string; email: string } | null;

export async function ingresar(_previo: EstadoIngreso, datos: FormData): Promise<EstadoIngreso> {
  const email = String(datos.get("email") ?? "").trim();
  const password = String(datos.get("password") ?? "");
  if (!email || !password) return { error: "Completá el email y la contraseña.", email };

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return error.code === "invalid_credentials"
      ? { error: "El email o la contraseña no coinciden. Revisalos y probá de nuevo.", email }
      : { error: "No pudimos conectarnos. Esperá un minuto y probá de nuevo.", email };
  }

  const { data: permiso } = await supabase
    .from("administradoras")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (!permiso) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Este usuario no tiene acceso al panel.", email };
  }
  redirect("/panel/productos");
}

export async function salir() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/panel/ingresar");
}
