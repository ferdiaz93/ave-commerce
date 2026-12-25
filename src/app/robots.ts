import type { MetadataRoute } from "next";
import { URL_SITIO } from "@/lib/sitio";

// Que no aparezca en buscadores antes del lanzamiento lo decide el "noindex"
// del layout: para que lo respeten, tienen que poder leer las páginas.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: "/panel" }, sitemap: `${URL_SITIO}/sitemap.xml` };
}
