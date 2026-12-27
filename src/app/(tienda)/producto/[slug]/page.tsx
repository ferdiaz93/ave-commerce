import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { miniatura } from "@/lib/medios";
import { mostrarPrecio, precioPrincipal } from "@/lib/precios";
import { linkWhatsapp, URL_SITIO } from "@/lib/sitio";
import { leerTienda, paraCarrito } from "@/lib/tienda";
import { GRILLA, paraTarjeta, Tarjeta } from "../../tarjeta";
import { Compra } from "./compra";
import { Galeria } from "./galeria";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await leerTienda()).productos.map((p) => ({ slug: p.slug }));
}

async function buscar({ params }: Props) {
  const { slug } = await params;
  return (await leerTienda()).productos.find((p) => p.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const p = await buscar(props);
  const description = p.descripcion.replace(/\s+/g, " ").slice(0, 155) || `${p.nombre} a ${mostrarPrecio(precioPrincipal(p))}.`;
  const url = `/producto/${p.slug}`;
  return {
    title: p.nombre, description, alternates: { canonical: url },
    openGraph: { title: p.nombre, description, url, siteName: "ave", locale: "es_AR", images: p.medios[0] && [{ url: miniatura(p.medios[0], 1200, 630), width: 1200, height: 630 }] },
  };
}

export default async function PaginaProducto(props: Props) {
  const p = await buscar(props);
  const { productos } = await leerTienda();
  const otros = productos.filter((x) => x.id !== p.id);
  // Para combinar conviene otra clase de prenda; si no alcanza, se completa con la misma.
  const relacionados = [...otros.filter((x) => x.categoria?.id !== p.categoria?.id), ...otros.filter((x) => x.categoria?.id === p.categoria?.id)].slice(0, 4);

  return (
    <>
      <div className="mx-auto grid max-w-7xl md:grid-cols-2 md:gap-10 md:px-4 md:pt-4 lg:gap-16 lg:px-24">
        <Galeria nombre={p.nombre} medios={p.medios} />
        <div className="flex flex-col gap-7 px-4 pt-5 pb-10 md:px-0 md:pt-0">
          <h1 className="text-[28px] leading-8 font-bold tracking-tight break-words lg:text-4xl">{p.nombre}</h1>
          <Compra producto={paraCarrito(p)} talles={p.talles} colores={p.colores} whatsapp={linkWhatsapp(`Hola, quiero consultar por ${p.nombre}: ${URL_SITIO}/producto/${p.slug}`)} />
          {p.descripcion && (
            <section className="flex flex-col gap-2">
              <h2 className="text-[19px] leading-6 font-semibold">Cómo es</h2>
              <p className="max-w-prose break-words whitespace-pre-line">{p.descripcion}</p>
            </section>
          )}
        </div>
      </div>
      {relacionados.length > 0 && (
        <section className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pt-2 pb-12 lg:px-24 lg:pt-10">
          <h2 className="text-[28px] leading-8 font-bold tracking-tight">Para combinar</h2>
          <ul className={GRILLA}>{relacionados.map((x) => <li key={x.id}><Tarjeta p={paraTarjeta(x)} /></li>)}</ul>
        </section>
      )}
    </>
  );
}
