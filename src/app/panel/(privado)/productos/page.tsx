import type { Metadata } from "next";
import Link from "next/link";
import { miniatura } from "@/lib/medios";
import type { Categoria, Medio } from "@/lib/producto";
import { exigirAdmin } from "@/lib/sesion";
import { estilos } from "../../estilos";
import { FilaProducto } from "./fila";

export const metadata: Metadata = { title: "Productos" };

type Registro = {
  id: string; nombre: string; visible: boolean; categoria_id: string | null;
  precio_minorista: number; precio_mayorista: number; precio_oferta: number | null;
  producto_medios: (Pick<Medio, "cloudinary_id" | "tipo"> & { orden: number })[];
};

export default async function PaginaProductos({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { ver, guardado, ajustados } = await searchParams;
  const { supabase } = await exigirAdmin();
  const [cat, prod] = await Promise.all([
    supabase.from("categorias").select("id,nombre,slug").order("orden"),
    supabase
      .from("productos")
      .select("id,nombre,visible,categoria_id,precio_minorista,precio_mayorista,precio_oferta,producto_medios(cloudinary_id,tipo,orden)")
      .order("nombre"),
  ]);
  if (cat.error || prod.error) throw new Error("No se pudieron leer los productos.", { cause: cat.error ?? prod.error });
  const categorias = cat.data as Categoria[];
  const todos = prod.data as Registro[];

  const elegida = categorias.find((c) => c.slug === ver);
  const lista = ver === "ocultos" ? todos.filter((p) => !p.visible) : elegida ? todos.filter((p) => p.categoria_id === elegida.id) : todos;
  const nombreCategoria = new Map(categorias.map((c) => [c.id, c.nombre]));
  const recien = todos.find((p) => p.id === guardado);
  const filtros = [
    { href: "/panel/productos", texto: "Todos", activo: !elegida && ver !== "ocultos" },
    ...categorias.map((c) => ({ href: `/panel/productos?ver=${c.slug}`, texto: c.nombre, activo: c === elegida })),
    { href: "/panel/productos?ver=ocultos", texto: "Ocultos", activo: ver === "ocultos" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className={`${estilos.titulo} w-full md:w-auto md:flex-1`}>Productos</h1>
        {todos.length > 0 && <Link href="/panel/productos/precios" className={`${estilos.secundario} grow md:grow-0`}>Subir o bajar precios</Link>}
        <Link href="/panel/productos/nuevo" className={`${estilos.principal} grow md:grow-0`}>Agregar producto</Link>
      </div>
      {recien && <p role="status" className={estilos.aviso}>Guardaste {recien.nombre}.</p>}
      {typeof ajustados === "string" && /^\d+$/.test(ajustados) && (
        <p role="status" className={estilos.aviso}>{ajustados === "1" ? "Cambiaste los precios de 1 producto." : `Cambiaste los precios de ${ajustados} productos.`}</p>
      )}
      {todos.length === 0 ? (
        <p className="text-lg">Todavía no cargaste productos. Empezá con “Agregar producto”.</p>
      ) : (
        <>
          <nav aria-label="Filtrar productos" className="flex flex-wrap gap-2">
            {filtros.map((f) => (
              <Link key={f.href} href={f.href} aria-current={f.activo ? "page" : undefined} className={`${estilos.ficha} ${f.activo ? estilos.fichaElegida : estilos.fichaNormal}`}>{f.texto}</Link>
            ))}
          </nav>
          {lista.length === 0 ? (
            <p className="text-lg">{ver === "ocultos" ? "No tenés productos ocultos: todos se ven en la tienda." : "No hay productos en esta categoría."}</p>
          ) : (
            <>
              <p className="text-tinta-suave">Para cambiar un precio, tocá el número y escribí el nuevo. Se guarda solo.</p>
              <div>
                <div aria-hidden className="hidden gap-6 py-2 text-sm text-tinta-suave md:grid md:grid-cols-[1fr_140px_140px_120px_100px]">
                  <span>Producto</span><span>Por menor</span><span>Por mayor</span><span>Se ve en la tienda</span>
                </div>
                <ul>
                  {lista.map((p) => {
                    const portada = p.producto_medios.sort((a, b) => a.orden - b.orden)[0];
                    return (
                      <FilaProducto
                        key={p.id} id={p.id} nombre={p.nombre} categoria={nombreCategoria.get(p.categoria_id ?? "") ?? "Sin categoría"}
                        foto={portada ? miniatura(portada, 112, 136) : null} visible={p.visible}
                        minorista={p.precio_minorista} mayorista={p.precio_mayorista} oferta={p.precio_oferta}
                      />
                    );
                  })}
                </ul>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
