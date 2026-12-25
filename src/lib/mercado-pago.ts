import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { describirItem, type EstadoPago, type ItemPedido } from "./pedido";
import { URL_SITIO } from "./sitio";

// Checkout Pro vía Orders API: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro-orders/overview
// La dirección se puede cambiar solo para probar con un servicio simulado.
const API = process.env.MERCADO_PAGO_API || "https://api.mercadopago.com";

export type Orden = {
  id: string; status: string; status_detail: string; external_reference: string;
  total_amount: string; total_paid_amount?: string; currency?: string; checkout_url?: string;
  transactions?: { refunds?: { amount: string; status: string }[] };
};

export const mercadoPagoListo = () => Boolean(process.env.MERCADO_PAGO_ACCESS_TOKEN);
const permiso = () => ({ authorization: `Bearer ${process.env.MERCADO_PAGO_ACCESS_TOKEN}` });

export async function crearOrden(p: { id: string; numero: number; total: number; envio: number; cliente_email: string; items: ItemPedido[] }) {
  const vuelta = `${URL_SITIO}/pedido?id=${p.id}`;
  const r = await fetch(`${API}/v1/orders`, {
    method: "POST",
    cache: "no-store",
    headers: { ...permiso(), "content-type": "application/json", "x-idempotency-key": randomUUID() },
    body: JSON.stringify({
      type: "online",
      processing_mode: "manual",
      external_reference: p.id,
      description: `Pedido ${p.numero}`,
      total_amount: `${p.total}.00`,
      payer: { email: p.cliente_email },
      // El envío va como un renglón más, para que la suma coincida con el total.
      items: [
        ...p.items.map((i) => ({ title: describirItem(i).slice(0, 256), quantity: i.cantidad, unit_price: `${i.precio_unitario}.00` })),
        ...(p.envio ? [{ title: "Envío", quantity: 1, unit_price: `${p.envio}.00` }] : []),
      ],
      config: { online: { success_url: vuelta, failure_url: vuelta, pending_url: vuelta, auto_return: "all" } },
    }),
  });
  if (!r.ok) throw new Error(`Mercado Pago no creó el pago (${r.status}): ${(await r.text()).slice(0, 500)}`);
  const orden = (await r.json()) as Orden;
  if (!orden.id || !orden.checkout_url) throw new Error("Mercado Pago no devolvió el link de pago.");
  return { id: orden.id, url: orden.checkout_url };
}

/** Devuelve null si el pago no existe en esta cuenta. */
export async function traerOrden(id: string) {
  if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return null;
  const r = await fetch(`${API}/v1/orders/${id}`, { cache: "no-store", headers: permiso() });
  if (r.status === 404 || r.status === 400) return null;
  if (!r.ok) throw new Error(`Mercado Pago respondió ${r.status} al consultar un pago.`);
  return (await r.json()) as Orden;
}

/** Anula el link de pago. Devuelve cómo quedó el pago, que puede haberse hecho justo antes. */
export async function cancelarOrden(id: string) {
  const r = await fetch(`${API}/v1/orders/${id}/cancel`, {
    method: "POST", cache: "no-store", headers: { ...permiso(), "content-type": "application/json", "x-idempotency-key": randomUUID() },
  });
  if (r.ok) return (await r.json()) as Orden;
  return traerOrden(id);
}

/** Lo que volvió al cliente, en pesos, por devolución o contracargo. Null si no se puede saber. */
export function montoDevuelto(o: Orden, total: number) {
  if (o.status === "refunded" || o.status === "charged_back" || o.status_detail === "refunded") return total;
  if (o.status_detail !== "partially_refunded") return o.status === "processed" ? 0 : null;
  const suma = (o.transactions?.refunds ?? []).filter((r) => r.status === "processed").reduce((t, r) => t + Number(r.amount), 0);
  return suma > 0 ? Math.min(Math.round(suma), total) : null;
}

/** Acreditado por completo, en pesos y por el total del pedido. */
export const pagoCompleto = (o: Orden, total: number) =>
  o.status === "processed" && o.status_detail === "accredited" &&
  Number(o.total_amount) === total && Number(o.total_paid_amount) >= total &&
  (!o.currency || o.currency === "ARS");

/** El mismo link todavía sirve para pagar, incluso después de un rechazo. */
export const sePuedePagar = (o: Orden | null) => o?.status === "created" || o?.status === "action_required";

export function estadoDePago(o: Orden | null): EstadoPago {
  // Rechazado, pero Mercado Pago espera otro intento en el mismo pago.
  if (o?.status_detail === "waiting_retry") return "rechazado";
  if (sePuedePagar(o)) return "pendiente";
  if (o?.status === "processing" || o?.status === "processed") return "en_proceso";
  return "rechazado";
}

/** Comprueba que el aviso lo haya mandado Mercado Pago. */
export function firmaValida(
  { firma, pedidoId, dataId }: { firma: string | null; pedidoId: string | null; dataId: string | null },
  secreto: string,
) {
  const partes = new Map((firma ?? "").split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const ts = partes.get("ts"), recibida = Buffer.from(partes.get("v1") ?? "");
  if (!ts || !recibida.length || !dataId) return false;
  // Según la versión de la documentación, el id se firma como llega o en minúsculas.
  return [dataId, dataId.toLowerCase()].some((id) => {
    const texto = `id:${id};${pedidoId ? `request-id:${pedidoId};` : ""}ts:${ts};`;
    const esperada = Buffer.from(createHmac("sha256", secreto).update(texto).digest("hex"));
    return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
  });
}
