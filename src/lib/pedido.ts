/** Datos y reglas del pedido. Sin claves ni consultas, para usarlos también en el navegador. */
import { leerRenglones, type Renglon } from "./carrito";
import { revisarEntrega, type Entrega, type EntregaPedida } from "./envio";

export type MedioPago = "mercado_pago" | "transferencia";
export type EstadoPedido = "esperando_pago" | "pagado" | "enviado" | "entregado" | "cancelado";
/** Cómo va un pago de Mercado Pago que todavía no se acreditó. */
export type EstadoPago = "pendiente" | "en_proceso" | "rechazado";

export type ItemPedido = {
  producto_nombre: string; talle: string; color: string;
  precio_unitario: number; cantidad: number; lista_precios: "minorista" | "mayorista";
};
/** Lo que ve quien tiene el link del pedido. No incluye los datos de contacto ni la dirección. */
export type VistaPedido = {
  numero: number; estado: EstadoPedido; medio: MedioPago; total: number; items: ItemPedido[];
  /** Lo que se cobró por el envío, incluido en el total. */
  envio: number;
  entrega: Entrega;
  pago: EstadoPago | null;
  seguimiento: string | null;
  transferencia: { alias: string; titular: string | null } | null;
};
export type PedidoNuevo = {
  id: string; nombre: string; celular: string; email: string; medio: MedioPago; renglones: Renglon[];
  /** De las prendas, sin el envío. */
  total: number;
  entrega: EntregaPedida;
};

/** Cómo se llama cada estado en el panel. */
export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  esperando_pago: "Esperando pago", pagado: "Para entregar", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado",
};

export type Paso = "pagado" | "enviado" | "entregado" | "cancelado" | "volver";
/** A qué estado lleva cada paso del panel, o null si no corresponde. */
export function destino(
  p: { estado: EstadoPedido; medio_pago: MedioPago; pagado_en: string | null; total: number; devuelto: number }, paso: Paso,
): EstadoPedido | null {
  const transferencia = p.medio_pago === "transferencia";
  switch (paso) {
    // Los pagos de Mercado Pago se confirman solos, nunca a mano.
    case "pagado": return p.estado === "esperando_pago" && transferencia ? "pagado" : null;
    case "enviado": return p.estado === "pagado" ? "enviado" : null;
    case "entregado": return p.estado === "pagado" || p.estado === "enviado" ? "entregado" : null;
    case "cancelado": return p.estado === "entregado" || p.estado === "cancelado" ? null : "cancelado";
    case "volver":
      if (p.estado === "entregado") return "enviado";
      if (p.estado === "enviado") return "pagado";
      if (p.estado === "pagado") return transferencia ? "esperando_pago" : null;
      if (p.estado === "cancelado" && p.devuelto < p.total) return p.pagado_en ? "pagado" : "esperando_pago";
      return null;
    default: return null;
  }
}

/** Pasa un celular argentino, escrito como sea, al formato que usa WhatsApp. */
export function celularWhatsapp(celular: string) {
  let n = celular.replace(/\D/g, "").replace(/^00/, "");
  if (celular.trim().startsWith("+") && !n.startsWith("54")) return n;
  if (n.startsWith("54") && n.length > 11) n = n.slice(2).replace(/^9/, "");
  n = n.replace(/^0/, "");
  // "11 15 5555 0134": el 15 va después de la característica y sobra.
  if (n.length === 12) n = n.replace(/^(11|[23]\d{2}|[23]\d{3})15/, "$1");
  return n.length === 10 ? `549${n}` : n;
}

/** Mercado Pago acepta hasta 100 prendas distintas por pago. */
export const RENGLONES_MAXIMOS = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esId = (x: unknown): x is string => typeof x === "string" && UUID.test(x);

/** Revisa lo que manda el navegador. Los precios no se toman de acá: el total solo sirve para comparar. */
export function revisarPedido(datos: unknown): { pedido: PedidoNuevo } | { error: string } {
  const d = (datos && typeof datos === "object" ? datos : {}) as Record<string, unknown>;
  const texto = (k: string) => (typeof d[k] === "string" ? d[k].replace(/\s+/g, " ").trim() : "");
  const nombre = texto("nombre"), celular = texto("celular"), email = texto("email");

  if (!nombre || nombre.length > 100) return { error: "Escribí tu nombre y apellido." };
  const digitos = celular.replace(/\D/g, "").length;
  if (!/^[\d\s()+.-]+$/.test(celular) || digitos < 10 || digitos > 15)
    return { error: "Revisá el celular: tiene que incluir la característica. Por ejemplo, 11 5555 0134." };
  if (email.length > 128 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/.test(email))
    return { error: "Revisá el email: parece que está incompleto." };
  if (d.medio !== "mercado_pago" && d.medio !== "transferencia") return { error: "Elegí cómo querés pagar." };

  const renglones = leerRenglones(JSON.stringify(d.renglones ?? []));
  if (!esId(d.id) || !renglones.length || typeof d.total !== "number") return { error: "Tu carrito está vacío." };
  if (renglones.length > RENGLONES_MAXIMOS)
    return { error: `Podés comprar hasta ${RENGLONES_MAXIMOS} combinaciones distintas por pedido. Escribinos por WhatsApp si necesitás más.` };
  const entrega = revisarEntrega(d);
  if ("error" in entrega) return entrega;
  return { pedido: { id: d.id.toLowerCase(), nombre, celular, email, medio: d.medio, total: d.total, renglones, entrega } };
}

export const describirItem = (i: Pick<ItemPedido, "producto_nombre" | "color" | "talle">) =>
  `${i.producto_nombre}, ${i.color.toLowerCase()}, talle ${i.talle}`;
