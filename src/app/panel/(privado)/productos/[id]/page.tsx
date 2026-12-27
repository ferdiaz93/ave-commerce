import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cloudinaryListo } from "@/lib/cloudinary";
import { iaLista } from "@/lib/descripcion-ia";
import { enviosHabilitados } from "@/lib/micorreo";
import { claveVariante, esUuid, type Categoria, type Color, type Medio } from "@/lib/producto";
import { exigirAdmin } from "@/lib/sesion";
import { Editor } from "../editor";

export const metadata: Metadata = { title: "Editar producto" };

type Registro = {
  nombre: string; descripcion: string; categoria_id: string | null; visible: boolean;
  precio_minorista: number | null; precio_mayorista: number | null; precio_oferta: number | null;
  minimo_mayorista: number; destacado: boolean; peso_gramos: number | null;
  variantes: { talle: string; color: string; color_hex: string | null; disponible: boolean; orden: number }[];
  producto_medios: { cloudinary_id: string; tipo: Medio["tipo"]; orden: number }[];
};

export default async function PaginaEditar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!esUuid(id)) notFound();
  const { supabase } = await exigirAdmin();
  const [cat, prod] = await Promise.all([
    supabase.from("categorias").select("id,nombre,slug").order("orden"),
    supabase
      .from("productos")
      .select("nombre,descripcion,categoria_id,visible,precio_minorista,precio_mayorista,precio_oferta,minimo_mayorista,destacado,peso_gramos,variantes(talle,color,color_hex,disponible,orden),producto_medios(cloudinary_id,tipo,orden)")
      .eq("id", id)
      .maybeSingle(),
  ]);
  if (cat.error || prod.error) throw new Error("No se pudo leer el producto.", { cause: cat.error ?? prod.error });
  if (!prod.data) notFound();
  const p = prod.data as Registro;

  const variantes = p.variantes.sort((a, b) => a.orden - b.orden);
  const colores = new Map<string, Color>();
  for (const v of variantes) if (!colores.has(v.color)) colores.set(v.color, { nombre: v.color, hex: v.color_hex ?? "#CBD5DF" });
  const talles = [...new Set(variantes.map((v) => v.talle))];
  const hay = new Set(variantes.filter((v) => v.disponible).map((v) => claveVariante(v.color, v.talle)));
  const noHay = [...colores.keys()].flatMap((c) => talles.map((t) => claveVariante(c, t))).filter((k) => !hay.has(k));

  return (
    <Editor
      id={id} titulo={`Editar ${p.nombre}`} categorias={cat.data as Categoria[]} fotosActivas={cloudinaryListo()} iaActiva={iaLista()}
      inicial={{
        nombre: p.nombre, descripcion: p.descripcion, categoriaId: p.categoria_id ?? "",
        minorista: p.precio_minorista, mayorista: p.precio_mayorista, oferta: p.precio_oferta,
        minimoMayorista: p.minimo_mayorista, peso: enviosHabilitados() ? p.peso_gramos : undefined, visible: p.visible, destacado: p.destacado, talles, colores: [...colores.values()], noHay,
        medios: p.producto_medios.sort((a, b) => a.orden - b.orden).map(({ cloudinary_id, tipo }) => ({ cloudinary_id, tipo })),
      }}
    />
  );
}
