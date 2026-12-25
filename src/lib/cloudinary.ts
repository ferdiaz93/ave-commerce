import "server-only";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { Medio } from "./producto";

function claves() {
  const nube = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const clave = process.env.CLOUDINARY_API_KEY;
  const secreto = process.env.CLOUDINARY_API_SECRET;
  return nube && clave && secreto ? { nube, clave, secreto } : null;
}

export const cloudinaryListo = () => claves() !== null;

function firmar(datos: Record<string, string | number>, secreto: string) {
  const texto = Object.keys(datos).sort().map((k) => `${k}=${datos[k]}`).join("&");
  return createHash("sha1").update(texto + secreto).digest("hex");
}

/** Permiso para que el navegador suba un archivo directo a Cloudinary. */
export function permisoDeSubida() {
  const c = claves();
  if (!c) return null;
  const datos = {
    allowed_formats: "jpg,png,webp,avif,heic,heif,mp4,mov,webm",
    public_id: `productos/${randomUUID()}`,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${c.nube}/auto/upload`,
    campos: { ...datos, api_key: c.clave, signature: firmar(datos, c.secreto) },
  };
}

/** Confirma con la firma de Cloudinary que el archivo se subió a nuestra cuenta. */
export function subidaValida(medio: Medio) {
  const c = claves();
  if (!c || !medio.comprobante) return false;
  const esperada = Buffer.from(
    firmar({ public_id: medio.cloudinary_id, version: medio.comprobante.version }, c.secreto),
  );
  const recibida = Buffer.from(String(medio.comprobante.firma));
  return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
}

export async function borrarDeCloudinary(medio: Pick<Medio, "cloudinary_id" | "tipo">) {
  const c = claves();
  if (!c) return;
  const datos = { invalidate: "true", public_id: medio.cloudinary_id, timestamp: Math.floor(Date.now() / 1000) };
  const cuerpo = new URLSearchParams({
    ...datos, timestamp: String(datos.timestamp), api_key: c.clave, signature: firmar(datos, c.secreto),
  });
  const tipo = medio.tipo === "video" ? "video" : "image";
  const r = await fetch(`https://api.cloudinary.com/v1_1/${c.nube}/${tipo}/destroy`, { method: "POST", body: cuerpo });
  if (!r.ok) throw new Error(`Cloudinary respondió ${r.status}`);
}
