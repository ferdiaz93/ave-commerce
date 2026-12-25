/** Reglas de los ajustes del panel. Sin claves, para usarlas también en el navegador. */
import type { Medio } from "./producto";

export type Ajustes = { alias: string; titular: string; titulo: string; foto: Medio | null };

export function revisarAjustes(datos: Ajustes): { ajustes: Ajustes } | { error: string } {
  const texto = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");
  const alias = texto(datos?.alias), titular = texto(datos?.titular), titulo = texto(datos?.titulo);
  if (alias && !/^[A-Za-z0-9.-]{6,20}$/.test(alias))
    return { error: "Revisá el alias: tiene entre 6 y 20 letras, números, puntos o guiones, sin espacios." };
  if (titular.length > 100) return { error: "El nombre de la cuenta es demasiado largo." };
  if (!titulo) return { error: "Escribí el título del inicio." };
  if (titulo.length > 80) return { error: "El título del inicio puede tener hasta 80 letras." };
  const foto = datos.foto && typeof datos.foto.cloudinary_id === "string" ? datos.foto : null;
  return { ajustes: { alias, titular, titulo, foto } };
}
