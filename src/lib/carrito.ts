/** Reglas de precio del carrito. Sin React ni navegador, para usarlas también en el servidor. */

import { precioPrincipal, type Precios } from "./precios";

export type ProductoCarrito = Precios & {
  id: string;
  slug: string;
  nombre: string;
  foto: string | null;
  minimoMayorista: number;
  /** Combinaciones que hay, con la clave de claveVariante(). */
  hay: string[];
};
export type Renglon = { productoId: string; color: string; talle: string; cantidad: number };

export const CANTIDAD_MAXIMA = 999;
export const mismoRenglon = (a: Omit<Renglon, "cantidad">, b: Omit<Renglon, "cantidad">) =>
  a.productoId === b.productoId && a.color === b.color && a.talle === b.talle;

/**
 * El mínimo se cuenta por producto, sumando sus talles y colores. Lo que solo se
 * vende por mayor tiene siempre ese precio, pero no se puede comprar sin llegar al mínimo.
 */
export function precioUnitario(p: Precios & { minimoMayorista: number }, cantidad: number) {
  const porMenor = p.oferta ?? p.minorista;
  if (p.mayorista === null || porMenor === null) return precioPrincipal(p);
  return cantidad >= p.minimoMayorista ? Math.min(p.mayorista, porMenor) : porMenor;
}

export function calcularCarrito(renglones: Renglon[], catalogo: ProductoCarrito[]) {
  const porId = new Map(catalogo.map((p) => [p.id, p]));
  const grupos = new Map<string, { producto: ProductoCarrito; renglones: Renglon[]; cantidad: number }>();
  const noDisponibles: { renglon: Renglon; nombre: string | null }[] = [];

  for (const r of renglones) {
    const producto = porId.get(r.productoId);
    if (!producto?.hay.includes(JSON.stringify([r.color, r.talle]))) {
      noDisponibles.push({ renglon: r, nombre: producto?.nombre ?? null });
      continue;
    }
    const g = grupos.get(producto.id) ?? { producto, renglones: [], cantidad: 0 };
    g.renglones.push(r);
    g.cantidad += r.cantidad;
    grupos.set(producto.id, g);
  }

  const productos = [...grupos.values()].map((g) => {
    const unitario = precioUnitario(g.producto, g.cantidad);
    const porMayor = precioUnitario(g.producto, g.producto.minimoMayorista);
    const { minorista, mayorista, minimoMayorista } = g.producto;
    return {
      ...g,
      unitario,
      subtotal: unitario * g.cantidad,
      esPorMayor: mayorista !== null && (minorista === null || g.cantidad >= minimoMayorista),
      /** Cuántas faltan para pagar menos, o null si ya se llegó o no conviene. */
      faltan: porMayor < unitario ? g.producto.minimoMayorista - g.cantidad : null,
      porMayor,
      /** Cuántas faltan para poder comprarlo, si solo se vende por mayor. Null si ya se puede. */
      faltanParaMinimo: minorista === null && g.cantidad < minimoMayorista ? minimoMayorista - g.cantidad : null,
    };
  });
  return {
    productos,
    noDisponibles,
    /** Hay algo que solo se vende por mayor y no llega al mínimo: así no se puede comprar. */
    faltaMinimo: productos.some((g) => g.faltanParaMinimo !== null),
    cantidad: productos.reduce((n, g) => n + g.cantidad, 0),
    total: productos.reduce((n, g) => n + g.subtotal, 0),
  };
}

/** Lee lo guardado en el navegador, que puede estar roto o ser de una versión vieja. */
export function leerRenglones(texto: string | null): Renglon[] {
  try {
    const lista: unknown = JSON.parse(texto ?? "[]");
    if (!Array.isArray(lista)) return [];
    return lista.filter(
      (r) =>
        r && typeof r.productoId === "string" && typeof r.color === "string" && typeof r.talle === "string" &&
        Number.isInteger(r.cantidad) && r.cantidad > 0 && r.cantidad <= CANTIDAD_MAXIMA,
    );
  } catch {
    return [];
  }
}
