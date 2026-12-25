import "server-only";
import type { calcularCarrito } from "./carrito";
import { datosTransferencia } from "./configuracion";
import type { Destino, Entrega } from "./envio";
import { emailsListos, mandarEmails } from "./emails";
import { crearOrden, estadoDePago, montoDevuelto, pagoCompleto, sePuedePagar, traerOrden, type Orden } from "./mercado-pago";
import { esId, type EstadoPedido, type ItemPedido, type MedioPago, type PedidoNuevo, type VistaPedido } from "./pedido";
import { base } from "./supabase/servicio";

export type Pedido = {
  id: string; numero: number; estado: EstadoPedido; medio_pago: MedioPago; total: number;
  cliente_nombre: string; cliente_celular: string; cliente_email: string;
  mercado_pago_id: string | null; mercado_pago_url: string | null; avisado_en: string | null;
  pagado_en: string | null; devuelto: number; numero_seguimiento: string | null;
  entrega: Entrega; destino: Destino | null; envio: number;
  items: ItemPedido[];
};

export async function traerPedido(id: string): Promise<Pedido | null> {
  const consulta = new URLSearchParams({
    select:
      "id,numero,estado,medio_pago,total,cliente_nombre,cliente_celular,cliente_email,mercado_pago_id,mercado_pago_url,avisado_en," +
      "pagado_en,devuelto,numero_seguimiento,entrega,destino,envio," +
      "pedido_items(producto_nombre,talle,color,precio_unitario,cantidad,lista_precios)",
    id: `eq.${id}`,
  });
  const [fila] = (await (await base("GET", `pedidos?${consulta}`)).json()) as (Omit<Pedido, "items"> & { pedido_items: ItemPedido[] })[];
  if (!fila) return null;
  const { pedido_items: items, ...pedido } = fila;
  return { ...pedido, items };
}

/** Entrega ya confirmada por el servidor, con el precio de Correo. */
export type EnvioPedido = { entrega: Entrega; destino: Destino | null; envio: number };

export async function guardarPedido(p: PedidoNuevo, carrito: ReturnType<typeof calcularCarrito>, envio: EnvioPedido) {
  await base("POST", "rpc/guardar_pedido", {
    p_datos: {
      id: p.id, medio_pago: p.medio, cliente_nombre: p.nombre, cliente_celular: p.celular, cliente_email: p.email, ...envio,
      items: carrito.productos.flatMap((g) => g.renglones.map((r) => ({
        producto_id: g.producto.id, producto_nombre: g.producto.nombre, talle: r.talle, color: r.color,
        precio_unitario: g.unitario, cantidad: r.cantidad, lista_precios: g.esPorMayor ? "mayorista" : "minorista",
      }))),
    },
  });
  const pedido = await traerPedido(p.id);
  if (!pedido) throw new Error("El pedido no quedó guardado.");
  return pedido;
}

/** Manda los emails una sola vez, cuando el pedido está para atender. */
export async function avisar(p: Pedido) {
  const corresponde = p.estado === "pagado" || (p.estado === "esperando_pago" && p.medio_pago === "transferencia");
  if (p.avisado_en || !corresponde || !emailsListos()) return;
  // Se anota antes de mandar: si llegan dos avisos de pago juntos, solo uno lo consigue.
  const r = await base("PATCH", `pedidos?id=eq.${p.id}&avisado_en=is.null&select=id`, { avisado_en: new Date().toISOString() }, "representation");
  if (!((await r.json()) as unknown[]).length) return;
  try {
    await mandarEmails(p, p.medio_pago === "transferencia" ? await datosTransferencia() : null);
  } catch (e) {
    await base("PATCH", `pedidos?id=eq.${p.id}`, { avisado_en: null });
    throw e;
  }
}

/**
 * Lleva al pedido lo que dice Mercado Pago: pago acreditado por el total o
 * plata devuelta. Repetirlo no cambia nada.
 */
export async function registrarPago(orden: Orden) {
  if (!esId(orden.external_reference)) return null;
  let pedido = await traerPedido(orden.external_reference);
  if (!pedido || pedido.medio_pago !== "mercado_pago") return null;
  // Un pedido cancelado sin pagar también cuenta: si la plata entró, hay que atenderlo.
  if (orden.status === "processed" && !pedido.pagado_en && ["esperando_pago", "cancelado"].includes(pedido.estado)) {
    if (pagoCompleto(orden, pedido.total)) {
      await base("PATCH", `pedidos?id=eq.${pedido.id}&pagado_en=is.null&estado=in.(esperando_pago,cancelado)`, {
        estado: "pagado", mercado_pago_id: orden.id, pagado_en: new Date().toISOString(),
      });
      pedido = (await traerPedido(pedido.id))!;
    } else {
      console.error(`El pago ${orden.id} no coincide con el pedido ${pedido.numero}: ${orden.status_detail}, ${orden.total_paid_amount} de ${pedido.total}.`);
    }
  }
  const devuelto = montoDevuelto(orden, pedido.total);
  if (pedido.pagado_en && pedido.mercado_pago_id === orden.id && devuelto !== null && devuelto !== pedido.devuelto) {
    await base("PATCH", `pedidos?id=eq.${pedido.id}`, { devuelto });
    // Si se devolvió todo antes de entregarlo, ya no hay nada que preparar.
    if (devuelto === pedido.total) await base("PATCH", `pedidos?id=eq.${pedido.id}&estado=eq.pagado`, { estado: "cancelado" });
    pedido = (await traerPedido(pedido.id))!;
  }
  return pedido;
}

/** Link para pagar, o null si ya se pagó o el pago está en proceso. */
export async function linkDePago(pedido: Pedido) {
  if (pedido.medio_pago !== "mercado_pago" || pedido.estado !== "esperando_pago") return null;
  if (pedido.mercado_pago_id) {
    const orden = await traerOrden(pedido.mercado_pago_id);
    if (sePuedePagar(orden) && pedido.mercado_pago_url) return pedido.mercado_pago_url;
    if (estadoDePago(orden) === "en_proceso") return null;
  }
  // El primer intento, o uno nuevo porque el anterior venció o ya no acepta pagos.
  const { id, url } = await crearOrden(pedido);
  await base("PATCH", `pedidos?id=eq.${pedido.id}`, { mercado_pago_id: id, mercado_pago_url: url });
  return url;
}

/** Lo que muestra la página del pedido. Si el aviso de Mercado Pago no llegó, consulta el pago. */
export async function verPedido(id: string): Promise<VistaPedido | null> {
  let pedido = await traerPedido(id);
  if (!pedido) return null;
  let pago: VistaPedido["pago"] = null;
  try {
    if (pedido.estado === "esperando_pago" && pedido.medio_pago === "mercado_pago") {
      const orden = pedido.mercado_pago_id ? await traerOrden(pedido.mercado_pago_id) : null;
      pago = pedido.mercado_pago_id ? estadoDePago(orden) : "pendiente";
      if (orden) pedido = (await registrarPago(orden)) ?? pedido;
      if (pedido.estado !== "esperando_pago") pago = null;
    }
    await avisar(pedido);
  } catch (e) {
    // El pedido se muestra igual; el aviso de Mercado Pago o la próxima visita lo reintentan.
    console.error(e);
  }
  const esperaTransferencia = pedido.medio_pago === "transferencia" && pedido.estado === "esperando_pago";
  return {
    numero: pedido.numero, estado: pedido.estado, medio: pedido.medio_pago, total: pedido.total, envio: pedido.envio, entrega: pedido.entrega, items: pedido.items, pago,
    seguimiento: pedido.estado === "enviado" ? pedido.numero_seguimiento : null,
    transferencia: esperaTransferencia ? await datosTransferencia() : null,
  };
}
