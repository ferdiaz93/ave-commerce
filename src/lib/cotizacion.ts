import "server-only";
import type { Renglon } from "./carrito";
import { elegirPaquete, pesoTotal, type Cotizacion, type Paquete } from "./envio";
import { cotizar, miCorreoListo } from "./micorreo";
import { esId } from "./pedido";
import { base } from "./supabase/servicio";

type Peso = { id: string; peso_gramos: number | null; categorias: { peso_gramos: number | null } | null };

/**
 * Opciones de envío para esas prendas. La lista vacía significa que no se pudo
 * cotizar: la compra sigue y el envío se coordina por WhatsApp.
 */
export async function cotizarEnvio(renglones: Renglon[], codigoPostal: string): Promise<Cotizacion[]> {
  const ids = [...new Set(renglones.map((r) => r.productoId))];
  if (!miCorreoListo() || !ids.length || !ids.every(esId)) return [];
  try {
    const [productos, [ajustes]] = await Promise.all([
      base("GET", `productos?${new URLSearchParams({ select: "id,peso_gramos,categorias(peso_gramos)", id: `in.(${ids})` })}`)
        .then((r) => r.json() as Promise<Peso[]>),
      base("GET", "configuracion?select=envio_origen,paquetes")
        .then((r) => r.json() as Promise<{ envio_origen: string | null; paquetes: Paquete[] }[]>),
    ]);
    if (!ajustes?.envio_origen) return sinCotizar("falta el código postal de origen en Ajustes");

    const pesos = new Map(productos.map((p) => [p.id, p.peso_gramos ?? p.categorias?.peso_gramos ?? null]));
    const gramos = pesoTotal(renglones.map((r) => ({ peso: pesos.get(r.productoId) ?? null, cantidad: r.cantidad })));
    if (gramos === null) return sinCotizar("alguna prenda no tiene peso");
    const paquete = elegirPaquete(gramos, ajustes.paquetes);
    if (!paquete) return sinCotizar(`${gramos} g no entran en ningún paquete`);

    return await cotizar({ origen: ajustes.envio_origen, destino: codigoPostal, gramos, paquete });
  } catch (e) {
    console.error(e);
    return [];
  }
}

function sinCotizar(motivo: string): [] {
  console.warn(`Envío a coordinar: ${motivo}.`);
  return [];
}
