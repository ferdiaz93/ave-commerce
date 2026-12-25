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

/** Video en un tamaño razonable para el celular, en un formato que abre cualquier navegador. */
export function urlVideo(medio: Pick<Medio, "cloudinary_id">) {
  const id = medio.cloudinary_id.split("/").map(encodeURIComponent).join("/");
  return `https://res.cloudinary.com/${NUBE}/video/upload/c_limit,w_720,q_auto,vc_h264/${id}.mp4`;
}
