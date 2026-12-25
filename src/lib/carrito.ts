/** Reglas de precio del carrito. Sin React ni navegador, para usarlas también en el servidor. */

export type ProductoCarrito = {
  id: string;
  slug: string;
  nombre: string;
  foto: string | null;
  minorista: number;
  mayorista: number;
  oferta: number | null;
  minimoMayorista: number;
  /** Combinaciones que hay, con la clave de claveVariante(). */
  hay: string[];
};
export type Renglon = { productoId: string; color: string; talle: string; cantidad: number };

export const CANTIDAD_MAXIMA = 999;
export const mismoRenglon = (a: Omit<Renglon, "cantidad">, b: Omit<Renglon, "cantidad">) =>
  a.productoId === b.productoId && a.color === b.color && a.talle === b.talle;

type Precios = Pick<ProductoCarrito, "minorista" | "mayorista" | "oferta" | "minimoMayorista">;

/** El mínimo se cuenta por producto, sumando sus talles y colores. */
export function precioUnitario(p: Precios, cantidad: number) {
  const porMenor = p.oferta ?? p.minorista;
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
    return {
      ...g,
      unitario,
      subtotal: unitario * g.cantidad,
      esPorMayor: g.cantidad >= g.producto.minimoMayorista,
      /** Cuántas faltan para pagar menos, o null si ya se llegó o no conviene. */
      faltan: porMayor < unitario ? g.producto.minimoMayorista - g.cantidad : null,
      porMayor,
    };
  });
  return {
    productos,
    noDisponibles,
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
