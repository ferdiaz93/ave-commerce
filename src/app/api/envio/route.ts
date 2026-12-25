import { leerRenglones } from "@/lib/carrito";
import { cotizarEnvio } from "@/lib/cotizacion";
import { esCodigoPostal } from "@/lib/envio";
import { demasiadosIntentos } from "@/lib/limite";
import { RENGLONES_MAXIMOS } from "@/lib/pedido";

/** Cuánto sale mandar el carrito a un código postal. Sin opciones, el envío se coordina. */
export async function POST(request: Request) {
  const d = (await request.json().catch(() => null)) as { codigoPostal?: unknown; renglones?: unknown } | null;
  if (!esCodigoPostal(d?.codigoPostal))
    return Response.json({ error: "Revisá el código postal: son 4 números, por ejemplo 1425." }, { status: 400 });
  const renglones = leerRenglones(JSON.stringify(d?.renglones ?? []));
  if (!renglones.length || renglones.length > RENGLONES_MAXIMOS) return Response.json({ error: "Tu carrito está vacío." }, { status: 400 });
  if (await demasiadosIntentos(request, "LIMITE_ENVIOS"))
    return Response.json({ error: "Hiciste muchas consultas seguidas. Esperá un minuto y probá de nuevo." }, { status: 429 });
  return Response.json({ opciones: await cotizarEnvio(renglones, d.codigoPostal) });
}
