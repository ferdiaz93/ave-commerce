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

/** Null en minorista o mayorista: no se vende de esa forma. Siempre hay al menos uno de los dos. */
export type Precios = { minorista: number | null; mayorista: number | null; oferta: number | null };

/** El precio que se muestra primero: por menor, o por mayor si no se vende por menor. */
export const precioPrincipal = (p: Precios) => p.oferta ?? p.minorista ?? p.mayorista ?? 0;

/** Lee lo escrito en los tres campos. Un campo vacío es válido y queda en null. */
export function leerPrecios(t: Record<keyof Precios, string>): Precios | { error: string } {
  const leer = (x: string) => (x.trim() ? leerPrecio(x) ?? undefined : null);
  const minorista = leer(t.minorista), mayorista = leer(t.mayorista), oferta = leer(t.oferta);
  if (minorista === undefined) return { error: "Revisá el precio por menor. Escribilo sin centavos, por ejemplo 38.900." };
  if (mayorista === undefined) return { error: "Revisá el precio por mayor. Escribilo sin centavos, por ejemplo 27.200." };
  if (oferta === undefined) return { error: "Revisá la oferta, o dejala vacía." };
  return { minorista, mayorista, oferta };
}

const valido = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) > 0 && (v as number) <= PRECIO_MAXIMO);

/** Explica qué precio está mal, o devuelve null si están bien. También revisa lo que llega del navegador. */
export function revisarPrecios(p: Precios) {
  if (!valido(p.minorista)) return "Revisá el precio por menor.";
  if (!valido(p.mayorista)) return "Revisá el precio por mayor.";
  if (!valido(p.oferta)) return "Revisá la oferta, o dejala vacía.";
  if (p.minorista === null && p.mayorista === null) return "Escribí al menos un precio: por menor o por mayor.";
  if (p.oferta !== null && p.minorista === null) return "La oferta es para el precio por menor. Escribí ese precio, o borrá la oferta.";
  if (p.minorista !== null && p.mayorista !== null && p.mayorista > p.minorista)
    return "El precio por mayor no puede ser más alto que el precio por menor.";
  if (p.oferta !== null && p.minorista !== null && p.oferta >= p.minorista)
    return `La oferta es de ${mostrarPrecio(p.oferta)}: tiene que ser más baja que el precio por menor.`;
  return null;
}
