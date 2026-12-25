import type { MetadataRoute } from "next";
import { URL_SITIO } from "@/lib/sitio";
import { leerTienda } from "@/lib/tienda";

export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { productos, categorias } = await leerTienda();
  return [
    "", "/ropa", ...categorias.map((c) => `/ropa/${c.slug}`), ...productos.map((p) => `/producto/${p.slug}`),
    "/como-comprar", "/envios", "/cambios", "/guia-de-talles", "/contacto",
  ].map((ruta) => ({ url: `${URL_SITIO}${ruta}` }));
}
