/** Datos y reglas del pedido. Sin claves ni consultas, para usarlos también en el navegador. */
import { leerRenglones, type Renglon } from "./carrito";

export type MedioPago = "mercado_pago" | "transferencia";
export type EstadoPedido = "esperando_pago" | "pagado" | "enviado" | "entregado" | "cancelado";
/** Cómo va un pago de Mercado Pago que todavía no se acreditó. */
export type EstadoPago = "pendiente" | "en_proceso" | "rechazado";

export type ItemPedido = {
  producto_nombre: string; talle: string; color: string;
  precio_unitario: number; cantidad: number; lista_precios: "minorista" | "mayorista";
};
/** Lo que ve quien tiene el link del pedido. No incluye los datos de contacto. */
export type VistaPedido = {
  numero: number; estado: EstadoPedido; medio: MedioPago; total: number; items: ItemPedido[];
  pago: EstadoPago | null;
  transferencia: { alias: string; titular: string | null } | null;
};
export type PedidoNuevo = {
  id: string; nombre: string; celular: string; email: string; medio: MedioPago; total: number; renglones: Renglon[];
};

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
  return { pedido: { id: d.id.toLowerCase(), nombre, celular, email, medio: d.medio, total: d.total, renglones } };
}

export const describirItem = (i: Pick<ItemPedido, "producto_nombre" | "color" | "talle">) =>
  `${i.producto_nombre}, ${i.color.toLowerCase()}, talle ${i.talle}`;
