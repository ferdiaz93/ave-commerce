import type { Metadata } from "next";
import { cloudinaryListo } from "@/lib/cloudinary";
import { iaLista } from "@/lib/descripcion-ia";
import { enviosHabilitados } from "@/lib/micorreo";
import type { Categoria } from "@/lib/producto";
import { exigirAdmin } from "@/lib/sesion";
import { Editor } from "../editor";

export const metadata: Metadata = { title: "Agregar producto" };

export default async function PaginaNuevo() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("categorias").select("id,nombre,slug").order("orden");
  if (error) throw new Error("No se pudieron leer las categorías.", { cause: error });
  return (
    <Editor
      id={null} titulo="Agregar producto" categorias={data as Categoria[]} fotosActivas={cloudinaryListo()} iaActiva={iaLista()}
      inicial={{
        nombre: "", descripcion: "", categoriaId: "", minorista: null, mayorista: null, oferta: null,
        minimoMayorista: 6, peso: enviosHabilitados() ? null : undefined, visible: true, destacado: false, talles: ["S", "M", "L", "XL"], colores: [], noHay: [], medios: [],
      }}
    />
  );
}
