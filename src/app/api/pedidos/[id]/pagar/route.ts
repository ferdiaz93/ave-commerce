import { demasiadosIntentos } from "@/lib/limite";
import { esId } from "@/lib/pedido";
import { linkDePago, traerPedido } from "@/lib/pedidos";

export async function POST(request: Request, { params }: RouteContext<"/api/pedidos/[id]/pagar">) {
  const { id } = await params;
  if (await demasiadosIntentos(request)) return Response.json({ url: null }, { status: 429 });
  const pedido = esId(id) ? await traerPedido(id) : null;
  if (!pedido) return Response.json({ url: null }, { status: 404 });
  return Response.json({ url: await linkDePago(pedido) });
}
