import "server-only";
import { cache } from "react";
import type { ProductoCarrito } from "./carrito";
import { miniatura } from "./medios";
import type { Precios } from "./precios";
import { claveVariante, ordenarTalles, type Categoria, type Color, type Medio } from "./producto";
import { entornoSupabase } from "./supabase/entorno";

export type Producto = Precios & {
  id: string; nombre: string; slug: string; descripcion: string; destacado: boolean;
  categoria: Categoria | null;
  minimoMayorista: number;
  talles: string[]; colores: Color[];
  /** Combinaciones que hay, con la clave de claveVariante(). */
  hay: string[];
  medios: Pick<Medio, "cloudinary_id" | "tipo">[];
};

type Registro = {
  id: string; nombre: string; slug: string; descripcion: string; destacado: boolean;
  precio_minorista: number | null; precio_mayorista: number | null; precio_oferta: number | null; minimo_mayorista: number;
  categorias: (Categoria & { orden: number }) | null;
  variantes: { talle: string; color: string; color_hex: string | null; disponible: boolean; orden: number }[];
  producto_medios: { cloudinary_id: string; tipo: Medio["tipo"]; orden: number }[];
};

/**
 * Todos los productos visibles, del más nuevo al más viejo. Es una consulta
 * anónima directa: no usa cookies, así las páginas se pueden guardar en caché.
 */
export const leerTienda = cache(() => consultarTienda());

/** Lo mismo pero sin caché, para confirmar precios y talles al comprar. */
export const leerTiendaAhora = () => consultarTienda({ cache: "no-store" });

async function consultarTienda(opciones?: RequestInit) {
  const { url, clave } = entornoSupabase();
  const consulta = new URLSearchParams({
    select:
      "id,nombre,slug,descripcion,destacado,precio_minorista,precio_mayorista,precio_oferta,minimo_mayorista," +
      "categorias(id,nombre,slug,orden),variantes(talle,color,color_hex,disponible,orden),producto_medios(cloudinary_id,tipo,orden)",
    visible: "eq.true",
    order: "creado_en.desc",
  });
  const r = await fetch(`${url.replace(/\/$/, "")}/rest/v1/productos?${consulta}`, { ...opciones, headers: { apikey: clave } });
  if (!r.ok) throw new Error(`No se pudieron leer los productos (${r.status}).`);
  const registros = (await r.json()) as Registro[];

  const categorias = new Map<string, Categoria & { orden: number }>();
  const productos = registros.map((p): Producto => {
    if (p.categorias) categorias.set(p.categorias.id, p.categorias);
    const variantes = p.variantes.sort((a, b) => a.orden - b.orden);
    const colores = new Map<string, Color>();
    for (const v of variantes) if (!colores.has(v.color)) colores.set(v.color, { nombre: v.color, hex: v.color_hex ?? "#CBD5DF" });
    return {
      id: p.id, nombre: p.nombre, slug: p.slug, descripcion: p.descripcion, destacado: p.destacado, categoria: p.categorias,
      minorista: p.precio_minorista, mayorista: p.precio_mayorista, oferta: p.precio_oferta, minimoMayorista: p.minimo_mayorista,
      talles: ordenarTalles(variantes.map((v) => v.talle)),
      colores: [...colores.values()],
      hay: variantes.filter((v) => v.disponible).map((v) => claveVariante(v.color, v.talle)),
      medios: p.producto_medios.sort((a, b) => a.orden - b.orden).map(({ cloudinary_id, tipo }) => ({ cloudinary_id, tipo })),
    };
  });
  // Solo aparecen las categorías que tienen algo para mostrar.
  return { productos, categorias: [...categorias.values()].sort((a, b) => a.orden - b.orden) };
}

export const paraCarrito = (p: Producto): ProductoCarrito => ({
  id: p.id, slug: p.slug, nombre: p.nombre, foto: p.medios[0] ? miniatura(p.medios[0], 200, 256) : null,
  minorista: p.minorista, mayorista: p.mayorista, oferta: p.oferta, minimoMayorista: p.minimoMayorista, hay: p.hay,
});
