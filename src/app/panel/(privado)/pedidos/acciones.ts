"use server";

import { refresh } from "next/cache";
import { cancelarOrden, estadoDePago, sePuedePagar, traerOrden } from "@/lib/mercado-pago";
import { destino, esId, type EstadoPedido, type Paso } from "@/lib/pedido";
import { avisar, registrarPago, traerPedido } from "@/lib/pedidos";
import { exigirAdmin } from "@/lib/sesion";

type Resultado = { error: string | null; aviso?: string };
const REINTENTAR = "No se pudo guardar. Revisá tu conexión y probá de nuevo.";
const CAMBIO = "Este pedido cambió mientras lo mirabas. Ya te mostramos cómo está ahora.";

/** "desde" es el estado que se veía en pantalla: evita pisar un cambio que llegó mientras tanto. */
export async function cambiarEstado(id: string, desde: EstadoPedido, paso: Paso): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  if (!esId(id)) return { error: REINTENTAR };
  try {
    const pedido = await traerPedido(id);
    const hasta = pedido && pedido.estado === desde ? destino(pedido, paso) : null;
    if (!pedido || !hasta) {
      refresh();
      return { error: CAMBIO };
    }
    // Al cancelar sin pagar, el link de Mercado Pago tampoco tiene que servir más.
    if (hasta === "cancelado" && !pedido.pagado_en && pedido.mercado_pago_id) {
      const orden = await cancelarOrden(pedido.mercado_pago_id);
      if (sePuedePagar(orden)) return { error: "Mercado Pago no pudo anular el link de pago. Probá de nuevo en un minuto." };
      if (orden && estadoDePago(orden) !== "rechazado") {
        const actual = await registrarPago(orden);
        if (actual) await avisar(actual).catch(console.error);
        refresh();
        return { error: actual?.estado === "pagado" ? "No se canceló: el cliente acaba de pagarlo." : "Mercado Pago todavía está procesando el pago. Esperá unos minutos y probá de nuevo." };
      }
    }
    const cambio: { estado: EstadoPedido; pagado_en?: string | null } = { estado: hasta };
    if (paso === "pagado") cambio.pagado_en = new Date().toISOString();
    if (hasta === "esperando_pago") cambio.pagado_en = null;
    const { data, error } = await supabase.from("pedidos").update(cambio).eq("id", id).eq("estado", desde).select("id");
    if (error) throw error;
    refresh();
    return { error: data.length ? null : CAMBIO };
  } catch (e) {
    console.error(e);
    return { error: REINTENTAR };
  }
}

export async function guardarSeguimiento(id: string, numero: string): Promise<Resultado> {
  const { supabase } = await exigirAdmin();
  const limpio = typeof numero === "string" ? numero.trim() : "";
  if (!esId(id)) return { error: REINTENTAR };
  if (limpio.length > 100) return { error: "Ese número es demasiado largo." };
  const { data, error } = await supabase.from("pedidos").update({ numero_seguimiento: limpio || null }).eq("id", id).select("id");
  if (error || !data.length) return { error: REINTENTAR };
  refresh();
  return { error: null, aviso: limpio ? "Guardaste el número de seguimiento." : "Quitaste el número de seguimiento." };
}

/** Por si un aviso de pago o de devolución de Mercado Pago no llegó. */
export async function consultarPago(id: string): Promise<Resultado> {
  await exigirAdmin();
  if (!esId(id)) return { error: REINTENTAR };
  try {
    const pedido = await traerPedido(id);
    const orden = pedido?.mercado_pago_id ? await traerOrden(pedido.mercado_pago_id) : null;
    if (!pedido || !orden) return { error: null, aviso: "Mercado Pago no tiene ningún pago de este pedido." };
    const actual = (await registrarPago(orden)) ?? pedido;
    await avisar(actual).catch(console.error);
    refresh();
    if (actual.estado !== pedido.estado || actual.devuelto !== pedido.devuelto) return { error: null, aviso: "Actualizamos el pedido con lo que dice Mercado Pago." };
    if (actual.pagado_en) return { error: null, aviso: "Está al día: no hay cambios en Mercado Pago." };
    const pago = estadoDePago(orden);
    return { error: null, aviso: pago === "en_proceso" ? "Mercado Pago todavía está procesando el pago." : pago === "rechazado" ? "El pago fue rechazado o venció. El cliente puede volver a intentarlo." : "El cliente todavía no pagó." };
  } catch (e) {
    console.error(e);
    return { error: "No pudimos consultar a Mercado Pago. Probá de nuevo en un minuto." };
  }
}
