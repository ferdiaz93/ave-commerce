import Link from "next/link";
import { mostrarPrecio, precioPrincipal } from "@/lib/precios";
import type { Producto } from "@/lib/tienda";
import { Foto } from "./foto";

export type DatosTarjeta = Pick<Producto, "id" | "slug" | "nombre" | "minorista" | "mayorista" | "oferta" | "minimoMayorista"> & { portada?: Producto["medios"][number] };

export const paraTarjeta = (p: Producto): DatosTarjeta => ({
  id: p.id, slug: p.slug, nombre: p.nombre, minorista: p.minorista, mayorista: p.mayorista, oferta: p.oferta, minimoMayorista: p.minimoMayorista, portada: p.medios[0],
});

export function Tarjeta({ p, prioridad }: { p: DatosTarjeta; prioridad?: boolean }) {
  return (
    <Link href={`/producto/${p.slug}`} className="group flex min-w-0 flex-col gap-3">
      <Foto medio={p.portada} alt="" ancho={400} sizes="(min-width: 768px) 25vw, 50vw" prioridad={prioridad} />
      <span className="flex flex-col gap-0.5">
        <span className="break-words group-hover:underline">{p.nombre}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-[19px] leading-6 font-semibold">
          {mostrarPrecio(precioPrincipal(p))}
          {p.oferta !== null && p.minorista !== null && <s className="text-sm font-normal text-tinta-suave"><span className="sr-only">Antes </span>{mostrarPrecio(p.minorista)}</s>}
        </span>
        {p.mayorista !== null && (
          <span className="text-sm text-tinta-suave">{p.minorista === null ? `Solo por mayor, desde ${p.minimoMayorista} prendas` : `Por mayor ${mostrarPrecio(p.mayorista)}`}</span>
        )}
      </span>
    </Link>
  );
}

export const GRILLA = "grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6";
