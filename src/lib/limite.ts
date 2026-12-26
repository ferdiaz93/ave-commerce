import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type Cual = "LIMITE_PEDIDOS" | "LIMITE_ENVIOS" | "LIMITE_IA";
type Limite = { limit(o: { key: string }): Promise<{ success: boolean }> };

/** Frena a quien manda muchos pedidos o consultas seguidas. Fuera de Cloudflare no limita. */
export const demasiadosIntentos = (request: Request, cual: Cual = "LIMITE_PEDIDOS") =>
  superaLimite(cual, request.headers.get("cf-connecting-ip") ?? "sin-ip");

export async function superaLimite(cual: Cual, key: string) {
  try {
    const limite = (getCloudflareContext().env as Record<string, Limite | undefined>)[cual];
    if (!limite) return false;
    return !(await limite.limit({ key })).success;
  } catch {
    return false;
  }
}
