import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { leerTienda } from "@/lib/tienda";
import { Catalogo } from "../catalogo";

type Props = { params: Promise<{ categoria: string }> };

export async function generateStaticParams() {
  return (await leerTienda()).categorias.map((c) => ({ categoria: c.slug }));
}

async function buscar({ params }: Props) {
  const { categoria } = await params;
  return (await leerTienda()).categorias.find((c) => c.slug === categoria) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const c = await buscar(props);
  return { title: c.nombre, description: `${c.nombre} con precio por menor y por mayor.`, alternates: { canonical: `/ropa/${c.slug}` } };
}

export default async function PaginaCategoria(props: Props) {
  return <Catalogo categoria={(await buscar(props)).slug} />;
}
