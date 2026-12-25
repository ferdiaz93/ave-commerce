export const URL_SITIO = "https://ave-commerce.ave-commerce.workers.dev";

/** Mientras sea false, se les pide a los buscadores que no muestren la tienda. */
export const ABIERTA_A_BUSCADORES = false;

const WHATSAPP = process.env.NEXT_PUBLIC_WHATSAPP ?? "";

/** Link que abre el chat con un mensaje ya escrito, o null si falta configurar el número. */
export function linkWhatsapp(mensaje: string) {
  return WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}` : null;
}
