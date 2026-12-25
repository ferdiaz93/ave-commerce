import "server-only";
import { unstable_cache } from "next/cache";
import type { Renglon } from "./carrito";
import { elegirPaquete, pesoTotal, type Cotizacion, type EntregaPedida, type Paquete } from "./envio";
import { cotizar, miCorreoListo, traerSucursales } from "./micorreo";
import { esId } from "./pedido";
import type { EnvioPedido } from "./pedidos";
import { mostrarPrecio } from "./precios";
import { base } from "./supabase/servicio";

type Ajustes = { envio_origen: string | null; paquetes: Paquete[] };

/** Si la tienda puede ofrecer envíos. Sirve para páginas en caché: se rehacen al cambiar los ajustes. */
export async function ofreceEnvios() {
  if (!miCorreoListo()) return false;
  const [a] = (await (await base("GET", "configuracion?select=envio_origen,paquetes", undefined, "minimal", {})).json()) as Ajustes[];
  return Boolean(a?.envio_origen && a.paquetes.length);
}

// La lista cambia poco y es larga: se guarda un día. Los errores no se guardan.
export const sucursalesDe = unstable_cache(traerSucursales, ["sucursales"], { revalidate: 86_400 });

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
        .then((r) => r.json() as Promise<Ajustes[]>),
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

/**
 * Vuelve a cotizar al confirmar la compra. Si el precio no es el que vio el
 * cliente, no se guarda nada: se le avisa y decide.
 */
export async function confirmarEnvio(p: EntregaPedida, renglones: Renglon[]): Promise<EnvioPedido | { error: string; opciones: Cotizacion[] }> {
  if (p.entrega === "coordinar") return { entrega: "coordinar", destino: null, envio: 0 };
  const sinEnvio = { error: "Ahora no podemos calcular el envío. Probá de nuevo en un minuto, o elegí coordinarlo por WhatsApp.", opciones: [] };
  let destino = p.entrega === "domicilio" ? p.destino : null;
  if (p.entrega === "sucursal") {
    if (!miCorreoListo()) return sinEnvio;
    try {
      const s = (await sucursalesDe(p.provincia)).find((x) => x.codigo === p.sucursal);
      if (s) destino = {
        calle: s.calle, numero: s.numero, ciudad: s.ciudad, provincia: p.provincia, codigoPostal: s.codigoPostal,
        sucursal: { codigo: s.codigo, nombre: s.nombre },
      };
    } catch (e) {
      console.error(e);
    }
  }
  // Se cobra según el lugar adonde va el paquete, no según el código postal que se escribió para averiguar.
  if (!destino) return sinEnvio;
  const opciones = await cotizarEnvio(renglones, destino.codigoPostal);
  const cotizacion = opciones.find((o) => o.entrega === p.entrega);
  if (!cotizacion) return { ...sinEnvio, opciones };
  if (cotizacion.precio !== p.envio)
    return { error: `El envío sale ${mostrarPrecio(cotizacion.precio)}. Revisá el total antes de seguir.`, opciones };
  return { entrega: p.entrega, destino, envio: cotizacion.precio };
}

function sinCotizar(motivo: string): [] {
  console.warn(`Envío a coordinar: ${motivo}.`);
  return [];
}
