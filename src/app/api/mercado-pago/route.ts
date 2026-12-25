import { firmaValida, traerOrden } from "@/lib/mercado-pago";
import { avisar, registrarPago } from "@/lib/pedidos";

/**
 * Avisos de Mercado Pago. El aviso solo dice qué pago cambió: el estado y el
 * monto se consultan siempre a Mercado Pago. Si algo falla se responde con
 * error, y Mercado Pago vuelve a intentar a los 15 minutos.
 */
export async function POST(request: Request) {
  const secreto = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
  if (!secreto) return new Response(null, { status: 503 });
  const consulta = new URL(request.url).searchParams;
  const dataId = consulta.get("data.id");
  const firma = { firma: request.headers.get("x-signature"), pedidoId: request.headers.get("x-request-id"), dataId };
  if (!dataId || !firmaValida(firma, secreto)) return new Response(null, { status: 401 });

  if (consulta.get("type") === "order") {
    const orden = await traerOrden(dataId);
    const pedido = orden && (await registrarPago(orden));
    if (pedido) await avisar(pedido);
  }
  return new Response(null, { status: 200 });
}
