/** Reglas del envío. Sin claves ni consultas, para usarlas también en el navegador. */

/** Medidas en centímetros. "hasta" es el peso máximo de las prendas, en gramos. */
export type Paquete = { nombre: string; largo: number; ancho: number; alto: number; hasta: number };
export type AjustesEnvio = { origen: string; pesos: { id: string; peso: number | null }[]; paquetes: Paquete[] };

export type Entrega = "coordinar" | "retiro" | "domicilio" | "sucursal";
export type Destino = {
  calle: string; numero: string; piso?: string; ciudad: string;
  /** Código de una letra, el que usa Correo Argentino. */
  provincia: string; codigoPostal: string;
  /** Solo si se retira en una sucursal del correo. */
  sucursal?: { codigo: string; nombre: string };
};

/** Lo que cobra el correo, en pesos. Los días son hábiles. */
export type Cotizacion = { entrega: "domicilio" | "sucursal"; precio: number; dias: { desde: number; hasta: number } | null };
export type Sucursal = { codigo: string; nombre: string; calle: string; numero: string; ciudad: string; codigoPostal: string };

export const PESO_MAXIMO = 50_000;
export const PAQUETES_MAXIMOS = 5;
// Límites de Correo Argentino: 200 cm por lado y 300 cm en total.
const LADO_MAXIMO = 200;
const SUMA_MAXIMA = 300;

export const PROVINCIAS: Record<string, string> = {
  B: "Buenos Aires", C: "Ciudad de Buenos Aires", K: "Catamarca", H: "Chaco", U: "Chubut", X: "Córdoba", W: "Corrientes",
  E: "Entre Ríos", P: "Formosa", Y: "Jujuy", L: "La Pampa", F: "La Rioja", M: "Mendoza", N: "Misiones", Q: "Neuquén",
  R: "Río Negro", A: "Salta", J: "San Juan", D: "San Luis", Z: "Santa Cruz", S: "Santa Fe", G: "Santiago del Estero",
  V: "Tierra del Fuego", T: "Tucumán",
};

/** Entiende "350" y "1.200". Devuelve null si no es un número entero mayor que cero. */
export function leerEntero(texto: string): number | null {
  const t = texto.trim();
  if (!/^(\d{1,6}|\d{1,3}\.\d{3})$/.test(t)) return null;
  return Number(t.replace(".", "")) || null;
}

const enRango = (n: unknown, maximo: number) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= maximo;
export const esPeso = (n: unknown): n is number => enRango(n, PESO_MAXIMO);

export const esCodigoPostal = (x: unknown): x is string => typeof x === "string" && /^\d{4}$/.test(x);

/** Lo que eligió el cliente. "envio" es el precio que vio, y solo sirve para comparar. */
export type EntregaPedida =
  | { entrega: "coordinar" }
  | { entrega: "domicilio"; envio: number; destino: Destino }
  | { entrega: "sucursal"; envio: number; provincia: string; sucursal: string };

/** Revisa la forma de entrega que manda el navegador. Si no manda ninguna, se coordina. */
export function revisarEntrega(datos: Record<string, unknown>): EntregaPedida | { error: string } {
  const { entrega = "coordinar", envio } = datos;
  if (entrega === "coordinar") return { entrega };
  if (entrega !== "domicilio" && entrega !== "sucursal") return { error: "Elegí cómo querés recibir el pedido." };
  if (!Number.isSafeInteger(envio) || (envio as number) <= 0) return { error: "Falta calcular el envío. Escribí tu código postal." };
  const d = (datos.direccion && typeof datos.direccion === "object" ? datos.direccion : {}) as Record<string, unknown>;
  const texto = (k: string) => (typeof d[k] === "string" ? d[k].replace(/\s+/g, " ").trim() : "");
  const provincia = texto("provincia");
  if (!Object.hasOwn(PROVINCIAS, provincia)) return { error: "Elegí la provincia." };
  if (entrega === "sucursal") {
    const sucursal = texto("sucursal");
    if (!sucursal || sucursal.length > 20) return { error: "Elegí la sucursal donde querés retirar." };
    return { entrega, envio: envio as number, provincia, sucursal };
  }
  const calle = texto("calle"), numero = texto("numero"), piso = texto("piso"), ciudad = texto("ciudad"), codigoPostal = texto("codigoPostal");
  if (!esCodigoPostal(codigoPostal)) return { error: "Revisá el código postal: son 4 números, por ejemplo 1425." };
  if (!calle || calle.length > 100) return { error: "Escribí la calle." };
  if (!numero || numero.length > 10) return { error: "Escribí el número de la casa o edificio. Si no tiene, poné S/N." };
  if (piso.length > 40) return { error: "El piso o departamento es demasiado largo." };
  if (!ciudad || ciudad.length > 80) return { error: "Escribí la ciudad o localidad." };
  return { entrega, envio: envio as number, destino: { calle, numero, ...(piso && { piso }), ciudad, provincia, codigoPostal } };
}

/** Las sucursales con el código postal más parecido, para mostrarlas primero. */
export const masCercanas = (sucursales: Sucursal[], codigoPostal: string, cuantas = 6) => {
  const lejos = (s: Sucursal) => Math.abs(Number(s.codigoPostal) - Number(codigoPostal));
  return [...sucursales].sort((a, b) => lejos(a) - lejos(b)).slice(0, cuantas);
};

/** Revisa los ajustes de envío y ordena los paquetes del más chico al más grande. */
export function revisarEnvios(d: AjustesEnvio): { ajustes: AjustesEnvio } | { error: string } {
  if (!d || !Array.isArray(d.pesos) || !Array.isArray(d.paquetes)) return { error: "No se pudieron leer los datos." };
  const origen = typeof d.origen === "string" ? d.origen.trim() : "";
  if (origen && !esCodigoPostal(origen)) return { error: "Revisá el código postal: son 4 números, por ejemplo 1425." };
  if (!d.pesos.every((p) => typeof p?.id === "string" && (p.peso === null || esPeso(p.peso))))
    return { error: "Revisá los pesos: van en gramos, por ejemplo 350." };
  if (d.paquetes.length > PAQUETES_MAXIMOS) return { error: `Podés cargar hasta ${PAQUETES_MAXIMOS} paquetes.` };

  const paquetes: Paquete[] = [];
  for (const p of d.paquetes) {
    const nombre = typeof p?.nombre === "string" ? p.nombre.trim() : "";
    if (!nombre || nombre.length > 40) return { error: "Escribí un nombre corto para cada paquete, por ejemplo Bolsa chica." };
    if (![p.largo, p.ancho, p.alto].every((n) => enRango(n, LADO_MAXIMO)))
      return { error: `Revisá las medidas de ${nombre}: van en centímetros enteros, hasta ${LADO_MAXIMO}.` };
    if (p.largo + p.ancho + p.alto > SUMA_MAXIMA)
      return { error: `${nombre} es demasiado grande para el correo: largo, ancho y alto no pueden sumar más de ${SUMA_MAXIMA} cm.` };
    if (!esPeso(p.hasta)) return { error: `Escribí hasta cuántos gramos de ropa entran en ${nombre}, con un máximo de 50.000.` };
    paquetes.push({ nombre, largo: p.largo, ancho: p.ancho, alto: p.alto, hasta: p.hasta });
  }
  if (new Set(paquetes.map((p) => p.hasta)).size !== paquetes.length)
    return { error: "Hay dos paquetes para el mismo peso. Cambiá uno, o dejá solo el que uses." };
  paquetes.sort((a, b) => a.hasta - b.hasta);
  return { ajustes: { origen, pesos: d.pesos.map(({ id, peso }) => ({ id, peso })), paquetes } };
}

/** Peso de todas las prendas, en gramos, o null si falta el de alguna. */
export function pesoTotal(prendas: { peso: number | null; cantidad: number }[]) {
  let total = 0;
  for (const p of prendas) {
    if (p.peso === null) return null;
    total += p.peso * p.cantidad;
  }
  return total;
}

/** El paquete más chico donde entra ese peso. Null: no entra en ninguno y se coordina. */
export const elegirPaquete = (gramos: number, paquetes: Paquete[]) =>
  [...paquetes].sort((a, b) => a.hasta - b.hasta).find((p) => gramos <= p.hasta) ?? null;

export const NOMBRE_ENTREGA: Record<Entrega, string> = {
  coordinar: "A coordinar por WhatsApp", retiro: "Retira en persona", domicilio: "Envío a domicilio", sucursal: "Retira en una sucursal del correo",
};

/** La dirección, en los renglones en que se escribe. */
export function lineasDestino(d: Destino | null): string[] {
  if (!d) return [];
  return [
    ...(d.sucursal ? [`Sucursal ${d.sucursal.nombre}`] : []),
    `${d.calle} ${d.numero}${d.piso ? `, ${d.piso}` : ""}`,
    `${d.codigoPostal} ${d.ciudad}, ${PROVINCIAS[d.provincia] ?? d.provincia}`,
    // De alguna sucursal puede faltar la calle o el código postal.
  ].map((l) => l.trim()).filter(Boolean);
}
