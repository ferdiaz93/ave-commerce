import { esId } from "@/lib/pedido";
import { verPedido } from "@/lib/pedidos";

export async function GET(_request: Request, { params }: RouteContext<"/api/pedidos/[id]">) {
  const { id } = await params;
  const pedido = esId(id) ? await verPedido(id) : null;
  return Response.json(pedido, { status: pedido ? 200 : 404, headers: { "cache-control": "no-store" } });
}
