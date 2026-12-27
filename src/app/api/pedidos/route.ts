import { calcularCarrito } from "@/lib/carrito";
import { mediosDePago } from "@/lib/configuracion";
import { confirmarEnvio } from "@/lib/cotizacion";
import { demasiadosIntentos } from "@/lib/limite";
import { revisarPedido } from "@/lib/pedido";
import { avisar, guardarPedido, linkDePago, traerPedido, type Pedido } from "@/lib/pedidos";
import { mostrarPrecio } from "@/lib/precios";
import { leerTiendaAhora, paraCarrito } from "@/lib/tienda";

export async function POST(request: Request) {
  const r = revisarPedido(await request.json().catch(() => null));
  if ("error" in r) return Response.json(r, { status: 400 });
  if (await demasiadosIntentos(request))
    return Response.json({ error: "Hiciste muchos intentos seguidos. Esperá un minuto y probá de nuevo." }, { status: 429 });
  if (!(await mediosDePago()).includes(r.pedido.medio))
    return Response.json({ error: "Ese medio de pago no está disponible. Elegí otro." }, { status: 400 });

  // Si es un reintento de un pedido que ya se guardó, sigue con ese aunque algo haya cambiado.
  const guardado = await traerPedido(r.pedido.id);
  if (guardado) return seguir(guardado);

  // El precio y los talles que valen son los de este momento.
  const catalogo = (await leerTiendaAhora()).productos.map(paraCarrito);
  const carrito = calcularCarrito(r.pedido.renglones, catalogo);
  if (carrito.noDisponibles.length)
    return Response.json({ error: "Una prenda se acaba de agotar. Revisá el pedido antes de seguir.", catalogo }, { status: 409 });
  if (carrito.faltaMinimo)
    return Response.json({ error: "Una prenda se vende solo por mayor y no llega al mínimo. Revisá el carrito antes de seguir.", catalogo }, { status: 409 });
  if (carrito.total !== r.pedido.total)
    return Response.json({ error: `Cambió un precio y ahora el total es ${mostrarPrecio(carrito.total)}. Revisá el pedido antes de seguir.`, catalogo }, { status: 409 });

  const envio = await confirmarEnvio(r.pedido.entrega, r.pedido.renglones);
  if ("error" in envio) return Response.json(envio, { status: 409 });

  return seguir(await guardarPedido(r.pedido, carrito, envio));
}

async function seguir(pedido: Pedido) {
  // Si falla algo de acá en adelante el pedido ya existe: se sigue desde su página.
  let url: string | null = null;
  try {
    url = await linkDePago(pedido);
    await avisar(pedido);
  } catch (e) {
    console.error(e);
  }
  return Response.json({ id: pedido.id, url });
}
