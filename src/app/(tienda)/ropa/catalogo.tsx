import Link from "next/link";
import { Suspense } from "react";
import { estilos } from "@/app/estilos";
import { ordenarTalles } from "@/lib/producto";
import { leerTienda } from "@/lib/tienda";
import { paraTarjeta } from "../tarjeta";
import { Listado, ListadoConFiltros } from "./listado";

export async function Catalogo({ categoria }: { categoria: string | null }) {
  const { productos, categorias } = await leerTienda();
  const elegida = categorias.find((c) => c.slug === categoria);
  const lista = elegida ? productos.filter((p) => p.categoria?.id === elegida.id) : productos;
  const prendas = lista.map((p) => ({
    ...paraTarjeta(p),
    tallesQueHay: p.talles.filter((t) => p.hay.some((k) => (JSON.parse(k) as string[])[1] === t)),
  }));
  const datos = { prendas, talles: ordenarTalles(prendas.flatMap((p) => p.tallesQueHay)) };
  const enlaces = [{ href: "/ropa", texto: "Todo", activo: !elegida }, ...categorias.map((c) => ({ href: `/ropa/${c.slug}`, texto: c.nombre, activo: c === elegida }))];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 pt-4 pb-14 lg:px-24 lg:pt-8">
      <h1 className="text-[28px] leading-8 font-bold tracking-tight lg:text-4xl">{elegida?.nombre ?? "Toda la ropa"}</h1>
      {categorias.length > 1 && (
        <nav aria-label="Categorías" className="-mx-4 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
          <ul className="flex gap-2">
            {enlaces.map((e) => (
              <li key={e.href}><Link href={e.href} aria-current={e.activo ? "page" : undefined} className={`${estilos.ficha} ${e.activo ? estilos.fichaElegida : estilos.fichaNormal}`}>{e.texto}</Link></li>
            ))}
          </ul>
        </nav>
      )}
      <Suspense fallback={<Listado {...datos} talle={null} orden={null} />}><ListadoConFiltros {...datos} /></Suspense>
    </div>
  );
}
