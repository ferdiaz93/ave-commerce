import type { Metadata } from "next";
import { estilos } from "@/app/estilos";
import { cloudinaryListo } from "@/lib/cloudinary";
import { elegirTransferencia } from "@/lib/configuracion";
import type { Paquete } from "@/lib/envio";
import { enviosHabilitados } from "@/lib/micorreo";
import { exigirAdmin } from "@/lib/sesion";
import { FormularioAjustes } from "./formulario";
import { FormularioEnvios } from "./formulario-envios";

export const metadata: Metadata = { title: "Ajustes" };

export default async function PaginaAjustes() {
  const { supabase } = await exigirAdmin();
  const [ajustes, categorias] = await Promise.all([
    supabase.from("configuracion").select("transferencia_alias,transferencia_titular,banner_titulo,banner_foto,envio_origen,paquetes").single(),
    supabase.from("categorias").select("id,nombre,peso:peso_gramos").order("orden"),
  ]);
  const error = ajustes.error ?? categorias.error;
  if (error) throw new Error("No se pudieron leer los ajustes.", { cause: error });
  const data = ajustes.data!;
  const t = elegirTransferencia(data);
  return (
    <>
      <h1 className={estilos.titulo}>Ajustes</h1>
      <FormularioAjustes inicial={{ alias: t?.alias ?? "", titular: t?.titular ?? "", titulo: data.banner_titulo, foto: data.banner_foto }} fotosActivas={cloudinaryListo()} />
      {enviosHabilitados() && <FormularioEnvios inicial={{ origen: data.envio_origen ?? "", paquetes: data.paquetes as Paquete[] }} categorias={categorias.data!} />}
    </>
  );
}
