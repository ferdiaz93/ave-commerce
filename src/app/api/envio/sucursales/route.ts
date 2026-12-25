import { unstable_cache } from "next/cache";
import { PROVINCIAS } from "@/lib/envio";
import { demasiadosIntentos } from "@/lib/limite";
import { miCorreoListo, traerSucursales } from "@/lib/micorreo";

// La lista cambia poco y es larga: se guarda un día. Los errores no se guardan.
const sucursales = unstable_cache(traerSucursales, ["sucursales"], { revalidate: 86_400 });

/** Sucursales de Correo en una provincia. La lista vacía significa que no se pudieron traer. */
export async function GET(request: Request) {
  const provincia = new URL(request.url).searchParams.get("provincia") ?? "";
  if (!Object.hasOwn(PROVINCIAS, provincia)) return Response.json({ error: "Elegí una provincia." }, { status: 400 });
  if (await demasiadosIntentos(request, "LIMITE_ENVIOS"))
    return Response.json({ error: "Hiciste muchas consultas seguidas. Esperá un minuto y probá de nuevo." }, { status: 429 });
  if (!miCorreoListo()) return Response.json({ sucursales: [] });
  try {
    return Response.json({ sucursales: await sucursales(provincia) });
  } catch (e) {
    console.error(e);
    return Response.json({ sucursales: [] });
  }
}
