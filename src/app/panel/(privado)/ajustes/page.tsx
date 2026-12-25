import type { Metadata } from "next";
import { estilos } from "@/app/estilos";
import { cloudinaryListo } from "@/lib/cloudinary";
import { elegirTransferencia } from "@/lib/configuracion";
import { exigirAdmin } from "@/lib/sesion";
import { FormularioAjustes } from "./formulario";

export const metadata: Metadata = { title: "Ajustes" };

export default async function PaginaAjustes() {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase
    .from("configuracion").select("transferencia_alias,transferencia_titular,banner_titulo,banner_foto").single();
  if (error) throw new Error("No se pudieron leer los ajustes.", { cause: error });
  const t = elegirTransferencia(data);
  return (
    <>
      <h1 className={estilos.titulo}>Ajustes</h1>
      <FormularioAjustes inicial={{ alias: t?.alias ?? "", titular: t?.titular ?? "", titulo: data.banner_titulo, foto: data.banner_foto }} fotosActivas={cloudinaryListo()} />
    </>
  );
}
