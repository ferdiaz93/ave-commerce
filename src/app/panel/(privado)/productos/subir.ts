import type { Medio } from "@/lib/producto";
import { pedirPermisoDeSubida } from "./acciones";

const LADO_MAXIMO = 2000;
const MB = 1024 * 1024;

/** Achica la foto antes de subirla. Si el navegador no puede leerla, sube la original. */
async function comprimir(archivo: File): Promise<Blob> {
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: "from-image" });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    const ctx = lienzo.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, lienzo.width, lienzo.height);
    ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    imagen.close();
    const chica = await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/jpeg", 0.85));
    return chica && (escala < 1 || chica.size < archivo.size) ? chica : archivo;
  } catch {
    return archivo;
  }
}

/** Sube un archivo directo a Cloudinary desde el navegador. */
export async function subir(archivo: File): Promise<Medio> {
  const esVideo = archivo.type.startsWith("video/");
  const contenido = esVideo ? archivo : await comprimir(archivo);
  if (contenido.size > (esVideo ? 50 : 10) * MB) throw new Error(`${archivo.name} pesa demasiado. El máximo es ${esVideo ? "50 MB por video" : "10 MB por foto"}.`);
  const permiso = await pedirPermisoDeSubida();
  if (!permiso) throw new Error("La carga de fotos todavía no está configurada.");
  const cuerpo = new FormData();
  for (const [k, v] of Object.entries(permiso.campos)) cuerpo.append(k, String(v));
  cuerpo.append("file", contenido, archivo.name);
  const r = await fetch(permiso.url, { method: "POST", body: cuerpo });
  if (!r.ok) throw new Error(`No se pudo subir ${archivo.name}. Probá de nuevo o usá otro archivo.`);
  const j = (await r.json()) as { public_id: string; version: number; signature: string; resource_type: string };
  return { cloudinary_id: j.public_id, tipo: j.resource_type === "video" ? "video" : "foto", comprobante: { version: j.version, firma: j.signature } };
}
