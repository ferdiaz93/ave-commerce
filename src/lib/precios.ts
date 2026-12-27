const formato = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
export const PRECIO_MAXIMO = 100_000_000;

export function mostrarPrecio(pesos: number) {
  return `$${formato.format(pesos)}`;
}

/** Entiende "38900", "38.900" y "$ 38.900". Devuelve null si no es un precio entero. */
export function leerPrecio(texto: string): number | null {
  const limpio = texto.replace(/[$\s]/g, "").replace(/,0{1,2}$/, "");
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(limpio)) return null;
  const valor = Number(limpio.replaceAll(".", ""));
  return valor > 0 && valor <= PRECIO_MAXIMO ? valor : null;
}

export type Precios = { minorista: number; mayorista: number; oferta: number | null };

/** Explica qué precio está mal, o devuelve null si están bien. */
export function revisarPrecios(p: Precios) {
  if (p.mayorista > p.minorista) return "El precio por mayor no puede ser más alto que el precio por menor.";
  if (p.oferta !== null && p.oferta >= p.minorista)
    return `La oferta es de ${mostrarPrecio(p.oferta)}: tiene que ser más baja que el precio por menor.`;
  return null;
}
