"use server";

import { revalidatePath } from "next/cache";
import { revisarAjustes, type Ajustes } from "@/lib/ajustes";
import { borrarDeCloudinary, subidaValida } from "@/lib/cloudinary";
import { exigirAdmin } from "@/lib/sesion";

const REINTENTAR = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";

export async function guardarAjustes(datos: Ajustes): Promise<{ error: string | null }> {
  const { supabase } = await exigirAdmin();
  const r = revisarAjustes(datos);
  if ("error" in r) return r;
  const { alias, titular, titulo, foto } = r.ajustes;

  const { data: antes, error: alLeer } = await supabase.from("configuracion").select("banner_foto").single();
  if (alLeer) return { error: REINTENTAR };
  if (foto && foto.cloudinary_id !== antes.banner_foto && (foto.tipo !== "foto" || !subidaValida(foto)))
    return { error: "La foto no se subió bien. Quitala y volvé a cargarla." };

  const { data, error } = await supabase.from("configuracion").update({
    transferencia_alias: alias, transferencia_titular: titular || null, banner_titulo: titulo, banner_foto: foto?.cloudinary_id ?? null,
  }).eq("id", true).select("id");
  if (error || !data.length) {
    console.error("No se guardaron los ajustes:", error);
    return { error: REINTENTAR };
  }
  revalidatePath("/", "layout");
  // Los ajustes ya quedaron guardados: si falla el borrado, solo sobra un archivo.
  if (antes.banner_foto && antes.banner_foto !== foto?.cloudinary_id)
    await borrarDeCloudinary({ cloudinary_id: antes.banner_foto, tipo: "foto" }).catch(console.error);
  return { error: null };
}
