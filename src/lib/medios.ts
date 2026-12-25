import type { Medio } from "./producto";

export const NUBE = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

/** Miniatura ya recortada y optimizada. De un video muestra el primer cuadro. */
export function miniatura(medio: Pick<Medio, "cloudinary_id" | "tipo">, ancho: number, alto: number) {
  const id = medio.cloudinary_id.split("/").map(encodeURIComponent).join("/");
  const recorte = `c_fill,w_${ancho},h_${alto},q_auto`;
  // Sin f_jpg, Cloudinary devuelve el video aunque la dirección termine en .jpg.
  return medio.tipo === "video"
    ? `https://res.cloudinary.com/${NUBE}/video/upload/so_0,${recorte},f_jpg/${id}.jpg`
    : `https://res.cloudinary.com/${NUBE}/image/upload/${recorte},f_auto/${id}`;
}
