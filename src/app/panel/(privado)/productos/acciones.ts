"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { borrarDeCloudinary, permisoDeSubida, subidaValida } from "@/lib/cloudinary";
import { escribirDescripcion, type PedidoDescripcion } from "@/lib/descripcion-ia";
import { superaLimite } from "@/lib/limite";
import { revisarPrecios, type Precios } from "@/lib/precios";
import { crearSlug, DESCRIPCION_MAXIMA, datosParaGuardar, esUuid, revisarProducto, type Categoria, type DatosProducto, type Medio } from "@/lib/producto";
import { exigirAdmin } from "@/lib/sesion";

const REINTENTAR = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";

const NO_SE_ELIMINO = "No se pudo eliminar. Revisá tu conexión y probá de nuevo.";

type Archivo = Pick<Medio, "cloudinary_id" | "tipo">;

/** Se llama cuando la base ya cambió: si falla, solo sobra un archivo en Cloudinary. */
async function borrarArchivos(archivos: Archivo[]) {
  const borrados = await Promise.allSettled(archivos.map(borrarDeCloudinary));
  for (const b of borrados) if (b.status === "rejected") console.error("No se borró un archivo de Cloudinary:", b.reason);
}

/** Hace que la tienda vuelva a armar sus páginas con los datos nuevos. */
const actualizarTienda = () => revalidatePath("/", "layout");

function explicar(error: { code?: string; message: string }) {
  if (error.message.includes("mayorista_no_supera_minorista")) return "El precio por mayor no puede ser más alto que el precio por menor.";
  if (error.message.includes("oferta_menor_al_minorista")) return "El precio por menor tiene que ser más alto que la oferta.";
  console.error("Error de la base:", error.code, error.message);
  return REINTENTAR;
}

export async function guardarPrecios(id: string, p: Precios) {
  const { supabase } = await exigirAdmin();
  if (!esUuid(id) || !p) return { error: REINTENTAR };
  const problema = revisarPrecios(p);
  if (problema) return { error: problema };
  const { data, error } = await supabase
    .from("productos")
    .update({ precio_minorista: p.minorista, precio_mayorista: p.mayorista, precio_oferta: p.oferta })
    .eq("id", id)
    .select("id");
  if (error) return { error: explicar(error) };
  if (data.length) actualizarTienda();
  return data.length ? { error: null } : { error: "Ese producto ya no existe. Recargá la página." };
}

export async function cambiarVisible(id: string, visible: boolean) {
  const { supabase } = await exigirAdmin();
  if (!esUuid(id) || typeof visible !== "boolean") return { error: REINTENTAR };
  const { data, error } = await supabase.from("productos").update({ visible }).eq("id", id).select("id");
  if (error) return { error: explicar(error) };
  if (data.length) actualizarTienda();
  return data.length ? { error: null } : { error: "Ese producto ya no existe. Recargá la página." };
}

export async function crearCategoria(nombre: string): Promise<{ error: string } | { error: null; categoria: Categoria }> {
  const { supabase } = await exigirAdmin();
  const limpio = typeof nombre === "string" ? nombre.trim() : "";
  if (!limpio || limpio.length > 40) return { error: "Escribí un nombre corto para la categoría." };
  const { data: ultima } = await supabase.from("categorias").select("orden").order("orden", { ascending: false }).limit(1);
  const { data, error } = await supabase
    .from("categorias")
    .insert({ nombre: limpio, slug: crearSlug(limpio), orden: (ultima?.[0]?.orden ?? 0) + 1 })
    .select("id,nombre,slug")
    .single();
  if (error) return { error: error.code === "23505" ? "Ya hay una categoría con ese nombre." : explicar(error) };
  return { error: null, categoria: data as Categoria };
}

export async function pedirPermisoDeSubida() {
  await exigirAdmin();
  return permisoDeSubida();
}

/** Solo propone un texto: no guarda nada. */
export async function generarDescripcion(p: PedidoDescripcion): Promise<{ error: string } | { error: null; texto: string }> {
  await exigirAdmin();
  const limpio = (v: unknown, maximo: number) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");
  const claves = limpio(p?.claves, DESCRIPCION_MAXIMA);
  if (!claves) return { error: "Escribí primero algunas palabras clave." };
  if (await superaLimite("LIMITE_IA", "panel")) return { error: "Generaste varias descripciones seguidas. Esperá un minuto y probá de nuevo." };
  const r = await escribirDescripcion({ claves, nombre: limpio(p.nombre, 120), categoria: limpio(p.categoria, 40) });
  if ("texto" in r) return { error: null, texto: r.texto };
  return {
    error: r.falla === "limite"
      ? "Se llegó al límite de uso gratis de la IA. Probá más tarde o mañana, o escribila a mano."
      : "No se pudo generar la descripción. Probá de nuevo en un rato, o escribila a mano.",
  };
}

export async function guardarProducto(id: string | null, datos: DatosProducto): Promise<{ error: string } | { error: null; id: string }> {
  const { supabase } = await exigirAdmin();
  if (id !== null && !esUuid(id)) return { error: REINTENTAR };
  const problema = revisarProducto(datos);
  if (problema) return { error: problema };

  let anteriores: Archivo[] = [];
  if (id) {
    const { data, error } = await supabase.from("producto_medios").select("cloudinary_id,tipo").eq("producto_id", id);
    if (error) return { error: explicar(error) };
    anteriores = data as typeof anteriores;
  }
  const conocidos = new Set(anteriores.map((m) => m.cloudinary_id));
  if (!datos.medios.every((m) => conocidos.has(m.cloudinary_id) || subidaValida(m)))
    return { error: "Una de las fotos no se subió bien. Quitala y volvé a cargarla." };

  const { data: guardado, error } = await supabase.rpc("guardar_producto", { p_id: id, p_datos: datosParaGuardar(datos) });
  if (error) return { error: error.code === "P0002" ? "Ese producto ya no existe." : explicar(error) };

  actualizarTienda();

  const actuales = new Set(datos.medios.map((m) => m.cloudinary_id));
  const quitados = anteriores.filter((m) => !actuales.has(m.cloudinary_id));
  await borrarArchivos(quitados);
  return { error: null, id: guardado as string };
}

/** Borra el producto con sus talles, colores, fotos y videos. Los pedidos guardan su propia copia y no cambian. */
export async function eliminarProducto(id: string): Promise<{ error: string }> {
  const { supabase } = await exigirAdmin();
  if (!esUuid(id)) return { error: NO_SE_ELIMINO };
  // Hay que leer los archivos antes: al borrar el producto se pierde la lista.
  const medios = await supabase.from("producto_medios").select("cloudinary_id,tipo").eq("producto_id", id);
  if (medios.error) {
    explicar(medios.error);
    return { error: NO_SE_ELIMINO };
  }
  const { data, error } = await supabase.from("productos").delete().eq("id", id).select("id");
  if (error) {
    explicar(error);
    return { error: NO_SE_ELIMINO };
  }
  if (!data.length) return { error: "Ese producto ya no existe. Volvé a la lista." };
  actualizarTienda();
  await borrarArchivos(medios.data as Archivo[]);
  // Se sale desde el servidor: la pantalla de este producto ya no existe.
  redirect("/panel/productos?eliminado=1");
}

export type Ajuste = { porcentaje: number; categoriaId: string | null; minorista: boolean; mayorista: boolean };
export type FilaAjuste = {
  id: string; nombre: string; valido: boolean;
  minorista_antes: number | null; minorista_despues: number | null;
  mayorista_antes: number | null; mayorista_despues: number | null;
  oferta_antes: number | null; oferta_despues: number | null;
};

export async function ajustarPrecios(a: Ajuste, aplicar: boolean): Promise<{ error: string } | { error: null; filas: FilaAjuste[] }> {
  const { supabase } = await exigirAdmin();
  if (!Number.isFinite(a?.porcentaje) || a.porcentaje === 0 || a.porcentaje < -90 || a.porcentaje > 500)
    return { error: "Escribí un porcentaje válido, por ejemplo 10." };
  if (a.categoriaId !== null && !esUuid(a.categoriaId)) return { error: "Elegí una categoría." };
  if (!a.minorista && !a.mayorista) return { error: "Elegí qué precio querés cambiar." };
  const { data, error } = await supabase.rpc("ajustar_precios", {
    p_porcentaje: a.porcentaje, p_categoria: a.categoriaId, p_minorista: !!a.minorista, p_mayorista: !!a.mayorista, p_aplicar: aplicar === true,
  });
  if (error) return { error: explicar(error) };
  if (aplicar === true) actualizarTienda();
  return { error: null, filas: data as FilaAjuste[] };
}
