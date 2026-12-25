import "server-only";
import type { Transferencia } from "./configuracion";
import { lineasDestino, NOMBRE_ENTREGA, type Destino, type Entrega } from "./envio";
import { describirItem, type ItemPedido, type MedioPago } from "./pedido";
import { mostrarPrecio } from "./precios";
import { URL_SITIO } from "./sitio";

// Las cuentas de Mailgun creadas en Europa usan https://api.eu.mailgun.net.
const API = process.env.MAILGUN_API || "https://api.mailgun.net";

type Pedido = {
  id: string; numero: number; medio_pago: MedioPago; total: number; items: ItemPedido[];
  cliente_nombre: string; cliente_celular: string; cliente_email: string;
  entrega: Entrega; destino: Destino | null; envio: number;
};
type Email = { para: string; asunto: string; lineas: string[]; responderA?: string };

export const emailsListos = () => Boolean(process.env.MAILGUN_API_KEY && process.env.MAILGUN_DOMINIO && process.env.AVISOS_EMAIL);

const escapar = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function armarEmails(p: Pedido, t: Transferencia | null): { tienda: Email; cliente: Email | null } {
  const pago = p.medio_pago === "mercado_pago";
  const prendas = p.items.map((i) =>
    `${i.cantidad} x ${describirItem(i)}: ${mostrarPrecio(i.precio_unitario * i.cantidad)}${i.lista_precios === "mayorista" ? " (por mayor)" : ""}`);
  const total = [...(p.envio ? [`Envío: ${mostrarPrecio(p.envio)}`] : []), `Total: ${mostrarPrecio(p.total)}`];
  const entrega = `Entrega: ${[NOMBRE_ENTREGA[p.entrega], ...lineasDestino(p.destino)].join(", ")}`;
  const tienda: Email = {
    para: process.env.AVISOS_EMAIL ?? "",
    responderA: p.cliente_email,
    asunto: `Pedido ${p.numero}: ${mostrarPrecio(p.total)}, ${pago ? "pagado con Mercado Pago" : "espera la transferencia"}`,
    lineas: [
      pago ? "Entró un pedido y ya está pagado." : "Entró un pedido. Fijate que llegue la transferencia antes de prepararlo.",
      ...prendas, ...total, entrega,
      `Cliente: ${p.cliente_nombre}`, `Celular: ${p.cliente_celular}`, `Email: ${p.cliente_email}`,
      `Verlo en el panel: ${URL_SITIO}/panel/pedidos/${p.id}`,
    ],
  };
  let cliente: Email | null = null;
  // Los emails a clientes se activan al configurar un remitente con dominio propio.
  if (process.env.EMAIL_REMITENTE) {
    cliente = {
      para: p.cliente_email,
      asunto: pago ? `Recibimos tu pago del pedido ${p.numero}` : `Tu pedido ${p.numero}: falta la transferencia`,
      lineas: [
        `Hola, ${p.cliente_nombre}.`,
        pago ? `Recibimos tu pago. ${p.entrega === "coordinar" ? "Te escribimos por WhatsApp para coordinar la entrega." : "Te escribimos por WhatsApp cuando lo despachemos."}`
          : `Para confirmar el pedido, transferí ${mostrarPrecio(p.total)} al alias ${t?.alias}${t?.titular ? `, a nombre de ${t.titular}` : ""}, y mandanos el comprobante por WhatsApp.`,
        ...prendas, ...total,
        ...(p.entrega === "coordinar" ? [] : [entrega]),
        `Podés ver tu pedido acá: ${URL_SITIO}/pedido?id=${p.id}`,
      ],
    };
  }
  return { tienda, cliente };
}

async function mandar(e: Email, pedidoId: string) {
  const cuerpo = new FormData();
  const campos = {
    from: process.env.EMAIL_REMITENTE || `ave <postmaster@${process.env.MAILGUN_DOMINIO}>`,
    to: e.para,
    subject: e.asunto,
    text: e.lineas.join("\n"),
    html: e.lineas.map((l) => `<p>${escapar(l)}</p>`).join(""),
    "o:tracking": "no",
    // Para ubicar el pedido en los registros de Mailgun.
    "v:pedido": pedidoId,
    ...(e.responderA && { "h:Reply-To": e.responderA }),
  };
  for (const [k, v] of Object.entries(campos)) cuerpo.set(k, v);
  const r = await fetch(`${API}/v3/${process.env.MAILGUN_DOMINIO}/messages`, {
    method: "POST",
    cache: "no-store",
    headers: { authorization: `Basic ${btoa(`api:${process.env.MAILGUN_API_KEY}`)}` },
    body: cuerpo,
  });
  if (!r.ok) throw new Error(`Mailgun respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

/**
 * Falla solo si no salió el aviso a la tienda. Si falla el del cliente (por
 * ejemplo, porque escribió mal su email) se anota y no se repite el otro.
 */
export async function mandarEmails(p: Pedido, t: Transferencia | null) {
  const { tienda, cliente } = armarEmails(p, t);
  await mandar(tienda, p.id);
  if (cliente) await mandar(cliente, p.id).catch(console.error);
}
