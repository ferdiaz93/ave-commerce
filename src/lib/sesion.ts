import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { crearClienteServidor } from "./supabase/servidor";

/** Devuelve el cliente ya verificado o manda al ingreso. Usar en toda página y acción del panel. */
export const exigirAdmin = cache(async () => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const usuario = data?.claims;
  if (!usuario) redirect("/panel/ingresar");

  const { data: permiso, error } = await supabase
    .from("administradoras")
    .select("user_id")
    .eq("user_id", usuario.sub)
    .maybeSingle();
  if (error) throw new Error("No se pudo verificar el permiso de administradora.", { cause: error });
  if (!permiso) redirect("/panel/ingresar");
  return { supabase, email: usuario.email };
});
