import type { Metadata } from "next";
import type { Categoria } from "@/lib/producto";
import { exigirAdmin } from "@/lib/sesion";
import { estilos } from "../../../estilos";
import { FormularioPrecios } from "./formulario";

export const metadata: Metadata = { title: "Subir o bajar precios" };

export default async function PaginaPrecios() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.from("categorias").select("id,nombre,slug").order("orden");
  if (error) throw new Error("No se pudieron leer las categorías.", { cause: error });
  return (
    <>
      <h1 className={estilos.titulo}>Subir o bajar precios</h1>
      <FormularioPrecios categorias={data as Categoria[]} />
    </>
  );
}
