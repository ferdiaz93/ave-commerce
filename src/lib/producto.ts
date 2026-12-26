import { esPeso } from "./envio";
import { PRECIO_MAXIMO, revisarPrecios } from "./precios";

export const DESCRIPCION_MAXIMA = 4000;

export type Categoria = { id: string; nombre: string; slug: string };
export type Color = { nombre: string; hex: string };
export type Medio = {
  cloudinary_id: string;
  tipo: "foto" | "video";
  /** Comprobante de Cloudinary; solo lo traen los archivos recién subidos. */
  comprobante?: { version: number; firma: string };
};
export type DatosProducto = {
  nombre: string;
  descripcion: string;
  categoriaId: string;
  minorista: number;
  mayorista: number;
  oferta: number | null;
  /** Desde cuántas prendas de este producto vale el precio por mayor. */
  minimoMayorista: number;
  /** En gramos. Null: vale el de la categoría. Sin definir, con los envíos apagados: se conserva el que tenía. */
  peso?: number | null;
  visible: boolean;
  destacado: boolean;
  talles: string[];
  colores: Color[];
  /** Combinaciones que no hay, con la clave de claveVariante(). */
  noHay: string[];
  medios: Medio[];
};

export const claveVariante = (color: string, talle: string) => JSON.stringify([color, talle]);

export function crearSlug(nombre: string) {
  return (
    nombre
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/, "") || "producto"
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const esUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const esPrecio = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) <= PRECIO_MAXIMO;
const esTexto = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
const repetidos = (l: string[]) => new Set(l.map((x) => x.toLowerCase())).size !== l.length;

/** Revisa lo que llega del navegador. Devuelve el mensaje para mostrar, o null si está bien. */
export function revisarProducto(d: DatosProducto): string | null {
  if (!d || typeof d !== "object") return "No se pudieron leer los datos.";
  if (!esTexto(d.nombre, 120) || !d.nombre.trim()) return "Escribí el nombre del producto.";
  if (!esTexto(d.descripcion, DESCRIPCION_MAXIMA)) return "La descripción es demasiado larga.";
  if (!esUuid(d.categoriaId)) return "Elegí una categoría.";
  if (!esPrecio(d.minorista)) return "Escribí el precio por menor, por ejemplo 38.900.";
  if (!esPrecio(d.mayorista)) return "Escribí el precio por mayor, por ejemplo 27.200.";
  if (d.oferta !== null && !esPrecio(d.oferta)) return "Revisá la oferta, o dejala vacía.";
  const precios = revisarPrecios(d);
  if (precios) return precios;
  if (!Number.isInteger(d.minimoMayorista) || d.minimoMayorista < 2 || d.minimoMayorista > 1000)
    return "Escribí desde cuántas prendas es por mayor, con un número de 2 en adelante.";
  if (d.peso != null && !esPeso(d.peso)) return "Revisá el peso: va en gramos, por ejemplo 350. También podés dejarlo vacío.";
  if (typeof d.visible !== "boolean" || typeof d.destacado !== "boolean") return "No se pudieron leer los datos.";

  if (!Array.isArray(d.talles) || !d.talles.length || d.talles.length > 20) return "Agregá al menos un talle.";
  if (!d.talles.every((t) => esTexto(t, 20) && t.trim())) return "Hay un talle sin nombre.";
  if (repetidos(d.talles)) return "Hay un talle repetido.";
  if (!Array.isArray(d.colores) || !d.colores.length || d.colores.length > 30) return "Agregá al menos un color.";
  if (!d.colores.every((c) => esTexto(c?.nombre, 40) && c.nombre.trim() && /^#[0-9a-f]{6}$/i.test(c.hex)))
    return "Hay un color sin nombre.";
  if (repetidos(d.colores.map((c) => c.nombre))) return "Hay un color repetido.";
  if (!Array.isArray(d.noHay) || !d.noHay.every((k) => typeof k === "string")) return "No se pudieron leer los talles.";

  if (!Array.isArray(d.medios) || d.medios.length > 20) return "Se pueden cargar hasta 20 fotos y videos.";
  if (!d.medios.every((m) => esTexto(m?.cloudinary_id, 200) && (m.tipo === "foto" || m.tipo === "video")))
    return "No se pudieron leer las fotos.";
  if (new Set(d.medios.map((m) => m.cloudinary_id)).size !== d.medios.length) return "Hay una foto repetida.";
  return null;
}

/** Arma lo que espera la función guardar_producto de la base. */
export function datosParaGuardar(d: DatosProducto) {
  const noHay = new Set(d.noHay);
  return {
    nombre: d.nombre.trim(),
    slug: crearSlug(d.nombre),
    descripcion: d.descripcion.trim(),
    categoria_id: d.categoriaId,
    precio_minorista: d.minorista,
    precio_mayorista: d.mayorista,
    precio_oferta: d.oferta,
    minimo_mayorista: d.minimoMayorista,
    peso_gramos: d.peso,
    visible: d.visible,
    destacado: d.destacado,
    variantes: d.colores.flatMap((c, i) =>
      d.talles.map((talle, j) => ({
        color: c.nombre.trim(),
        color_hex: c.hex,
        talle: talle.trim(),
        disponible: !noHay.has(claveVariante(c.nombre, talle)),
        orden: i * 100 + j,
      })),
    ),
    medios: d.medios.map((m, orden) => ({ cloudinary_id: m.cloudinary_id, tipo: m.tipo, orden })),
  };
}

const LETRAS = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
/** Primero las letras de menor a mayor, después los números y al final el resto. */
export function ordenarTalles(talles: string[]) {
  const lugar = (t: string): [number, number] => {
    const letra = LETRAS.indexOf(t.toUpperCase());
    if (letra >= 0) return [0, letra];
    return /^\d+$/.test(t) ? [1, Number(t)] : [2, 0];
  };
  return [...new Set(talles)].sort((a, b) => {
    const [x, y] = [lugar(a), lugar(b)];
    return x[0] - y[0] || x[1] - y[1] || a.localeCompare(b, "es");
  });
}
