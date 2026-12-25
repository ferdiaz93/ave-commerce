import "server-only";
import type { calcularCarrito } from "./carrito";
import { emailsListos, mandarEmails } from "./emails";
import { crearOrden, estadoDePago, mercadoPagoListo, pagoCompleto, sePuedePagar, traerOrden, type Orden } from "./mercado-pago";
import { esId, type EstadoPedido, type ItemPedido, type MedioPago, type PedidoNuevo, type VistaPedido } from "./pedido";
import { entornoSupabase } from "./supabase/entorno";
import { datosTransferencia } from "./transferencia";

export type Pedido = {
  id: string; numero: number; estado: EstadoPedido; medio_pago: MedioPago; total: number;
  cliente_nombre: string; cliente_celular: string; cliente_email: string;
  mercado_pago_id: string | null; mercado_pago_url: string | null; avisado_en: string | null;
  items: ItemPedido[];
};

export function mediosDePago(): MedioPago[] {
  const medios: MedioPago[] = [];
  if (mercadoPagoListo()) medios.push("mercado_pago");
  if (datosTransferencia()) medios.push("transferencia");
  return medios;
}

/** Consulta con la clave secreta, que se saltea los permisos: usar solo desde el servidor. */
async function base(metodo: "GET" | "POST" | "PATCH", ruta: string, cuerpo?: unknown, devolver: "minimal" | "representation" = "minimal") {
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SECRET_KEY.");
  const r = await fetch(`${entornoSupabase().url.replace(/\/$/, "")}/rest/v1/${ruta}`, {
    method: metodo,
    cache: "no-store",
    headers: { apikey: clave, "content-type": "application/json", prefer: `return=${devolver}` },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  if (!r.ok) throw new Error(`La base respondió ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}

export async function traerPedido(id: string): Promise<Pedido | null> {
  const consulta = new URLSearchParams({
    select:
      "id,numero,estado,medio_pago,total,cliente_nombre,cliente_celular,cliente_email,mercado_pago_id,mercado_pago_url,avisado_en," +
      "pedido_items(producto_nombre,talle,color,precio_unitario,cantidad,lista_precios)",
    id: `eq.${id}`,
  });
  const [fila] = (await (await base("GET", `pedidos?${consulta}`)).json()) as (Omit<Pedido, "items"> & { pedido_items: ItemPedido[] })[];
  if (!fila) return null;
  const { pedido_items: items, ...pedido } = fila;
  return { ...pedido, items };
}

export async function guardarPedido(p: PedidoNuevo, carrito: ReturnType<typeof calcularCarrito>) {
  await base("POST", "rpc/guardar_pedido", {
    p_datos: {
      id: p.id, medio_pago: p.medio, cliente_nombre: p.nombre, cliente_celular: p.celular, cliente_email: p.email,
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
    await mandarEmails(p);
  } catch (e) {
    await base("PATCH", `pedidos?id=eq.${p.id}`, { avisado_en: null });
    throw e;
  }
}

/** Marca el pedido como pagado si Mercado Pago acreditó el total. Repetirlo no cambia nada. */
export async function registrarPago(orden: Orden) {
  if (!esId(orden.external_reference)) return null;
  let pedido = await traerPedido(orden.external_reference);
  if (!pedido || pedido.medio_pago !== "mercado_pago") return null;
  if (orden.status === "processed" && pedido.estado === "esperando_pago") {
    if (pagoCompleto(orden, pedido.total)) {
      await base("PATCH", `pedidos?id=eq.${pedido.id}&estado=eq.esperando_pago`, {
        estado: "pagado", mercado_pago_id: orden.id, pagado_en: new Date().toISOString(),
      });
      pedido = (await traerPedido(pedido.id))!;
    } else {
      console.error(`El pago ${orden.id} no coincide con el pedido ${pedido.numero}: ${orden.status_detail}, ${orden.total_paid_amount} de ${pedido.total}.`);
    }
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
  return {
    numero: pedido.numero, estado: pedido.estado, medio: pedido.medio_pago, total: pedido.total, items: pedido.items, pago,
    transferencia: pedido.medio_pago === "transferencia" && pedido.estado === "esperando_pago" ? datosTransferencia() : null,
  };
}
